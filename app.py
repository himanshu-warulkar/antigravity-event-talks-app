import os
import requests
import feedparser
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/releases")
def get_releases():
    try:
        # Fetch the feed with a timeout
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
        
        # Parse Atom feed
        feed = feedparser.parse(response.content)
        
        items = []
        for entry in feed.entries:
            date_str = entry.get("title", "")
            link = entry.get("link", "")
            
            # Extract content html
            content_html = ""
            if "content" in entry:
                content_html = entry.content[0].value
            elif "summary" in entry:
                content_html = entry.summary
                
            if not content_html:
                continue
                
            soup = BeautifulSoup(content_html, "html.parser")
            
            # Find all h3 headers, which mark different sections (Feature, Issue, Announcement, Deprecation)
            sections = soup.find_all("h3")
            
            if not sections:
                # If there are no h3 headers, treat the entire block as a General release note
                content_text = soup.get_text(separator=" ").strip()
                # Clean up multiple whitespaces
                content_text = " ".join(content_text.split())
                
                items.append({
                    "id": f"{date_str.replace(' ', '_')}_General_0",
                    "date": date_str,
                    "type": "General",
                    "content_html": str(soup),
                    "content_text": content_text,
                    "link": link
                })
            else:
                for idx, h3 in enumerate(sections):
                    item_type = h3.get_text().strip()
                    
                    # Gather all sibling elements until the next h3 tag
                    sibling_html = []
                    sibling_text = []
                    curr = h3.next_sibling
                    while curr and curr.name != "h3":
                        if curr.name:
                            sibling_html.append(str(curr))
                            sibling_text.append(curr.get_text().strip())
                        elif isinstance(curr, str):
                            stripped = curr.strip()
                            if stripped:
                                sibling_html.append(stripped)
                                sibling_text.append(stripped)
                        curr = curr.next_sibling
                    
                    html_content = "".join(sibling_html).strip()
                    text_content = " ".join(sibling_text).strip()
                    text_content = " ".join(text_content.split()) # clean spaces
                    
                    # Create a unique ID
                    unique_id = f"{date_str.replace(' ', '_')}_{item_type.replace(' ', '_')}_{idx}"
                    
                    items.append({
                        "id": unique_id,
                        "date": date_str,
                        "type": item_type,
                        "content_html": html_content,
                        "content_text": text_content,
                        "link": link
                    })
                    
        return jsonify({"success": True, "releases": items})
        
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

if __name__ == "__main__":
    # Get port from environment or default to 5000
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)
