import os
from PIL import Image
from realtime.log_formatter import LogFormatter

class ImageProcessor:
    SUPPORTED_FORMATS = ('.jpg', '.jpeg', '.png', '.webp')
    
    def __init__(self, event_streamer, job_id, temp_dir):
        self.event_streamer = event_streamer
        self.job_id = job_id
        self.temp_dir = temp_dir
        self.log_formatter = LogFormatter()
    
    def process(self):
        try:
            self.event_streamer.emit(self.job_id, {
                'event': 'IMAGE_SCAN_STARTED',
                'message': 'Scanning for images',
                'severity': 'INFO'
            })
            
            image_files = []
            skipped_files = 0
            
            # Walk through all files in the temp directory
            for root, _, files in os.walk(self.temp_dir):
                for file in files:
                    file_path = os.path.join(root, file)
                    
                    if file.lower().endswith(self.SUPPORTED_FORMATS):
                        try:
                            # Verify it's a valid image
                            with Image.open(file_path) as img:
                                img.verify()
                            
                            image_files.append(file_path)
                            
                            self.event_streamer.emit(self.job_id, {
                                'event': 'IMAGE_FOUND',
                                'message': f'Found image: {file}',
                                'severity': 'INFO',
                                'data': {
                                    'filename': file,
                                    'path': file_path,
                                    'count': len(image_files)
                                }
                            })
                        except Exception as e:
                            skipped_files += 1
                            self.event_streamer.emit(self.job_id, {
                                'event': 'FILE_SKIPPED',
                                'message': f'Skipped invalid image: {file} - {str(e)}',
                                'severity': 'WARNING',
                                'data': {
                                    'filename': file,
                                    'reason': str(e)
                                }
                            })
                    else:
                        skipped_files += 1
                        self.event_streamer.emit(self.job_id, {
                            'event': 'FILE_SKIPPED',
                            'message': f'Skipped non-image file: {file}',
                            'severity': 'INFO',
                            'data': {
                                'filename': file,
                                'reason': 'Unsupported format'
                            }
                        })
            
            # Sort images naturally
            image_files.sort(key=lambda x: [int(c) if c.isdigit() else c.lower() for c in os.path.basename(x)])
            
            self.event_streamer.emit(self.job_id, {
                'event': 'IMAGE_SCAN_COMPLETED',
                'message': f'Found {len(image_files)} images, skipped {skipped_files} files',
                'severity': 'SUCCESS',
                'data': {
                    'image_count': len(image_files),
                    'skipped_count': skipped_files
                }
            })
            
            return image_files
            
        except Exception as e:
            self.event_streamer.emit(self.job_id, {
                'event': 'IMAGE_SCAN_FAILED',
                'message': f'Image scan failed: {str(e)}',
                'severity': 'ERROR'
            })
            raise
