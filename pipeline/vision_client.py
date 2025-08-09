import os
import time
from google.cloud import vision
from google.cloud.vision import Image as VisionImage
from realtime.log_formatter import LogFormatter

class GoogleVisionClient:
    def __init__(self, event_streamer, job_id):
        self.event_streamer = event_streamer
        self.job_id = job_id
        self.log_formatter = LogFormatter()
        self.client = vision.ImageAnnotatorClient()
    
    def process_images(self, image_paths):
        results = []
        total_images = len(image_paths)
        
        for i, image_path in enumerate(image_paths):
            filename = os.path.basename(image_path)
            
            self.event_streamer.emit(self.job_id, {
                'event': 'OCR_STARTED',
                'message': f'Processing image {i+1}/{total_images}: {filename}',
                'severity': 'INFO',
                'data': {
                    'filename': filename,
                    'current': i+1,
                    'total': total_images
                }
            })
            
            try:
                # Add a small delay to avoid rate limiting
                if i > 0:
                    time.sleep(0.5)
                
                with open(image_path, 'rb') as image_file:
                    content = image_file.read()
                
                image = VisionImage(content=content)
                response = self.client.text_detection(image=image)
                
                if response.error.message:
                    raise Exception(f'Google Vision API error: {response.error.message}')
                
                text = response.text_annotations[0].description if response.text_annotations else ""
                
                results.append({
                    'filename': filename,
                    'text': text
                })
                
                self.event_streamer.emit(self.job_id, {
                    'event': 'OCR_SUCCESS',
                    'message': f'Successfully processed {filename}',
                    'severity': 'SUCCESS',
                    'data': {
                        'filename': filename,
                        'text_length': len(text),
                        'progress': i+1,
                        'total': total_images
                    }
                })
                
            except Exception as e:
                self.event_streamer.emit(self.job_id, {
                    'event': 'OCR_FAILED',
                    'message': f'Failed to process {filename}: {str(e)}',
                    'severity': 'ERROR',
                    'data': {
                        'filename': filename,
                        'error': str(e)
                    }
                })
                results.append({
                    'filename': filename,
                    'text': f"[ERROR: Could not process {filename}]"
                })
        
        return results
