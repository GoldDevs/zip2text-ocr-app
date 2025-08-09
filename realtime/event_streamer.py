from flask_socketio import SocketIO
from realtime.log_formatter import LogFormatter

class EventStreamer:
    def __init__(self, socketio):
        self.socketio = socketio
        self.log_formatter = LogFormatter()
    
    def emit(self, job_id, event_data):
        formatted_event = self.log_formatter.format(event_data)
        self.socketio.emit('job_update', {
            'job_id': job_id,
            'event': formatted_event
        })
