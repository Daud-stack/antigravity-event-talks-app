import os
from flask import Flask, jsonify, render_template, request
import requests
import feedparser
from datetime import datetime

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def format_date(date_str):
    if not date_str:
        return ""
    try:
        # Google Atom feed dates are usually in ISO format (e.g. 2026-06-15T00:00:00Z)
        # We can parse them and format them to a nicer human-readable string
        iso_dt = date_str.replace('Z', '+00:00')
        dt = datetime.fromisoformat(iso_dt)
        return dt.strftime("%B %d, %Y")
    except Exception:
        # Fallback to returning original string if parsing fails
        return date_str

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
        
        feed = feedparser.parse(response.text)
        
        notes = []
        for entry in feed.entries:
            # Extract content. Usually in a list under 'content'
            content_list = entry.get('content', [])
            if content_list:
                content = content_list[0].get('value', '')
            else:
                content = entry.get('summary', '')
                
            updated = entry.get('updated', entry.get('published', ''))
            
            notes.append({
                'id': entry.get('id', ''),
                'title': entry.get('title', 'BigQuery Update'),
                'content': content,
                'updated': updated,
                'formatted_date': format_date(updated),
                'link': entry.get('link', FEED_URL)
            })
            
        return jsonify({
            'success': True,
            'notes': notes,
            'title': feed.feed.get('title', 'BigQuery Release Notes')
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    # Default to port 5000 or any custom port
    port = int(os.environ.get('PORT', 5000))
    app.run(debug=True, host='0.0.0.0', port=port)
