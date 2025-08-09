import zipfile
import os
from realtime.log_formatter import LogFormatter

class ZipHandler:
    def __init__(self, event_streamer, job_id, temp_dir):
        self.event_streamer = event_streamer
        self.job_id = job_id
        self.temp_dir = temp_dir
        self.log_formatter = LogFormatter()
    
    def process(self, file):
        try:
            # Validate ZIP file
            if not zipfile.is_zipfile(file):
                self.event_streamer.emit(self.job_id, {
                    'event': 'VALIDATION_FAILED',
                    'message': 'Invalid ZIP file',
                    'severity': 'ERROR'
                })
                raise ValueError("Invalid ZIP file")
            
            self.event_streamer.emit(self.job_id, {
                'event': 'VALIDATION_SUCCESS',
                'message': 'ZIP file validated successfully',
                'severity': 'SUCCESS'
            })
            
            # Extract ZIP file
            self.event_streamer.emit(self.job_id, {
                'event': 'EXTRACTION_STARTED',
                'message': 'Extracting files from ZIP',
                'severity': 'INFO'
            })
            
            with zipfile.ZipFile(file, 'r') as zip_ref:
                # Get file list for progress tracking
                file_list = zip_ref.infolist()
                total_files = len(file_list)
                
                for i, file_info in enumerate(file_list):
                    # Extract the file
                    zip_ref.extract(file_info, self.temp_dir)
                    
                    # Log each extracted file
                    self.event_streamer.emit(self.job_id, {
                        'event': 'FILE_EXTRACTED',
                        'message': f'Extracted: {file_info.filename}',
                        'severity': 'INFO',
                        'data': {
                            'filename': file_info.filename,
                            'progress': i + 1,
                            'total': total_files
                        }
                    })
            
            self.event_streamer.emit(self.job_id, {
                'event': 'EXTRACTION_COMPLETED',
                'message': 'All files extracted successfully',
                'severity': 'SUCCESS',
                'data': {
                    'total_files': total_files
                }
            })
            
        except Exception as e:
            self.event_streamer.emit(self.job_id, {
                'event': 'EXTRACTION_FAILED',
                'message': f'Extraction failed: {str(e)}',
                'severity': 'ERROR'
            })
            raise
