"""Serves this folder on your own computer only: http://localhost:8541"""
import os
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

class Handler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"  # keep connections open; closing early cut off the large three.js file
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()
    def log_message(self, *args):
        pass

class Server(ThreadingHTTPServer):
    request_queue_size = 64  # the default of 5 drops connections when a page loads many files at once

Handler.extensions_map = {**Handler.extensions_map, ".js": "text/javascript"}  # Windows can map .js wrongly
os.chdir(os.path.dirname(os.path.abspath(__file__)))
print("Creami 3D is running at http://localhost:8541 (close this window to stop)")
Server(("127.0.0.1", 8541), Handler).serve_forever()
