import time
from datetime import datetime

class LogFormatter:
    def format(self, event_data):
        return {
            'timestamp': datetime.now().isoformat(),
            'event': event_data.get('event', 'UNKNOWN'),
            'message': event_data.get('message', ''),
            'severity': event_data.get('severity', 'INFO'),
            'data': {k: v for k, v in event_data.items() if k not in ['event', 'message', 'severity']}
        }
