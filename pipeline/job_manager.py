import os
import tempfile
import shutil
from pipeline.zip_handler import ZipHandler
from pipeline.image_processor import ImageProcessor
from pipeline.vision_client import GoogleVisionClient
from pipeline.text_aggregator import TextAggregator

class JobManager:
    def __init__(self, event_streamer):
        self.event_streamer = event_streamer
        self.active_jobs = {}
    
    def start_job(self, job_id, file):
        self.active_jobs[job_id] = {
            'status': 'started',
            'temp_dir': tempfile.mkdtemp()
        }
        
        self.event_streamer.emit(job_id, {
            'event': 'JOB_STARTED',
            'message': 'Processing started',
            'severity': 'INFO'
        })
        
        try:
            # Process the job
            zip_handler = ZipHandler(self.event_streamer, job_id, self.active_jobs[job_id]['temp_dir'])
            zip_handler.process(file)
            
            image_processor = ImageProcessor(self.event_streamer, job_id, self.active_jobs[job_id]['temp_dir'])
            images = image_processor.process()
            
            if not images:
                raise Exception("No valid images found in the ZIP file")
            
            vision_client = GoogleVisionClient(self.event_streamer, job_id)
            results = vision_client.process_images(images)
            
            text_aggregator = TextAggregator(self.event_streamer, job_id)
            final_text = text_aggregator.aggregate(results)
            
            self.active_jobs[job_id]['status'] = 'completed'
            self.active_jobs[job_id]['result'] = final_text
            
            self.event_streamer.emit(job_id, {
                'event': 'JOB_COMPLETED',
                'message': 'Processing completed successfully',
                'severity': 'SUCCESS',
                'data': {
                    'result': final_text,
                    'image_count': len(images)
                }
            })
            
        except Exception as e:
            self.active_jobs[job_id]['status'] = 'failed'
            self.event_streamer.emit(job_id, {
                'event': 'JOB_FAILED',
                'message': f'Processing failed: {str(e)}',
                'severity': 'ERROR'
            })
        finally:
            # Clean up temporary files
            if job_id in self.active_jobs and 'temp_dir' in self.active_jobs[job_id]:
                shutil.rmtree(self.active_jobs[job_id]['temp_dir'], ignore_errors=True)
