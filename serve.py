#!/usr/bin/env python3
"""Serves this folder on localhost for trying Murmur out: python3 serve.py [port]. Add --plain to leave out the headers threads need, as GitHub Pages does."""
import http.server, os, sys
os.chdir(os.path.dirname(os.path.abspath(__file__)))
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.wasm': 'application/wasm', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json'}
    def end_headers(self):
        if '--plain' not in sys.argv: self.send_header('Cross-Origin-Opener-Policy', 'same-origin'); self.send_header('Cross-Origin-Embedder-Policy', 'require-corp')
        self.send_header('Cache-Control', 'no-cache'); super().end_headers()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', int(next((a for a in sys.argv[1:] if a.isdigit()), 8123))), H).serve_forever()
