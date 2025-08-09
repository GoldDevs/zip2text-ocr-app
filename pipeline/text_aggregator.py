from realtime.log_formatter import LogFormatter

class TextAggregator:
    def __init__(self, event_streamer, job_id):
        self.event_streamer = event_streamer
        self.job_id = job_id
        self.log_formatter = LogFormatter()
    
    def aggregate(self, results):
        try:
            self.event_streamer.emit(self.job_id, {
                'event': 'AGGREGATION_STARTED',
                'message': 'Aggregating text results',
                'severity': 'INFO'
            })
            
            # Sort results by filename
            results.sort(key=lambda x: [int(c) if c.isdigit() else c.lower() for c in x['filename']])
            
            # Combine text with page separators
            aggregated_text = ""
            total_chars = 0
            
            for result in results:
                if aggregated_text:
                    aggregated_text += "\n\n" + "="*50 + "\n\n"
                aggregated_text += f"--- {result['filename']} ---\n\n"
                aggregated_text += result['text']
                total_chars += len(result['text'])
            
            self.event_streamer.emit(self.job_id, {
                'event': 'AGGREGATION_COMPLETED',
                'message': 'Text aggregation completed',
                'severity': 'SUCCESS',
                'data': {
                    'text_length': total_chars,
                    'file_count': len(results)
                }
            })
            
            return aggregated_text
            
        except Exception as e:
            self.event_streamer.emit(self.job_id, {
                'event': 'AGGREGATION_FAILED',
                'message': f'Text aggregation failed: {str(e)}',
                'severity': 'ERROR'
            })
            raise
