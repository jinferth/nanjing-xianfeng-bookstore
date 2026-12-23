import http.server
import os
import sys
import socket

PORT = 8765
WEB_DIR = os.path.dirname(os.path.abspath(__file__))
os.chdir(WEB_DIR)

class CleanMimeHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.js': 'application/javascript; charset=utf-8',
        '.mjs': 'application/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.html': 'text/html; charset=utf-8',
        '.glb': 'model/gltf-binary',
        '.gltf': 'model/gltf+json',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.svg': 'image/svg+xml',
        '.json': 'application/json; charset=utf-8',
    }

    def do_GET(self):
        if 'If-Modified-Since' in self.headers:
            del self.headers['If-Modified-Since']
        if 'If-None-Match' in self.headers:
            del self.headers['If-None-Match']
        super().do_GET()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Access-Control-Allow-Origin', '*')
        super().end_headers()

    def log_message(self, format, *args):
        # Quiet clean logging without slowing down concurrent asset streaming
        pass

class ReusableThreadingServer(http.server.ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True

def is_port_in_use(port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        return s.connect_ex(('127.0.0.1', port)) == 0

if __name__ == '__main__':
    if is_port_in_use(PORT):
        print(f'Server already running on http://localhost:{PORT}', flush=True)
        sys.exit(0)
    with ReusableThreadingServer(('127.0.0.1', PORT), CleanMimeHandler) as httpd:
        print(f'Multi-threaded Nanjing Xianfeng 3D Tour server running at http://localhost:{PORT}', flush=True)
        httpd.serve_forever()
