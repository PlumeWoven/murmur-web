#!/usr/bin/env python3
"""Two versions of Murmur on one address, for renew.js: python3 renew.py port old new. /test/to-new and /test/to-down change what is served, /test/to-old starts over."""
import http.server, os, sys
now = 'old'
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.wasm': 'application/wasm', '.js': 'text/javascript'}
    def translate_path(self, path): self.directory = sys.argv[3 if now == 'new' else 2]; return super().translate_path(path)
    def do_GET(self):
        global now
        if self.path.startswith('/test/to-'): now = self.path[9:]; self.send_response(204); self.end_headers(); return
        if now == 'down': self.send_error(503); return
        super().do_GET()
    def end_headers(self): self.send_header('Cache-Control', 'no-cache'); super().end_headers()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1])), H).serve_forever()
