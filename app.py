import os
import uuid
from flask import Flask, render_template, request, jsonify
from flask_socketio import SocketIO
from pipeline.job_manager import JobManager
from realtime.event_streamer import EventStreamer

app = Flask(__name__)
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'dev-secret-key')
socketio = SocketIO(app, cors_allowed_origins="*")

# Initialize components
event_streamer = EventStreamer(socketio)
job_manager = JobManager(event_streamer)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/upload', methods=['POST'])
def upload():
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
    
    if not file.filename.endswith('.zip'):
        return jsonify({'error': 'Only ZIP files are supported'}), 400
    
    job_id = str(uuid.uuid4())
    job_manager.start_job(job_id, file)
    
    return jsonify({'job_id': job_id}), 202

if __name__ == '__main__':
    socketio.run(app, debug=True)
