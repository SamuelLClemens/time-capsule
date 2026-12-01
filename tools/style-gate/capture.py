#!/usr/bin/env python3
"""Capture the style gate contact sheets with headless Chrome. Usage: python3 capture.py OUTDIR [FACE]
Serves the repository root on a free port; writes OUTDIR/*.png. Python 3.9, standard library only."""
import http.server, os, socketserver, subprocess, sys, threading, urllib.parse

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))

def main():
    out = os.path.abspath(sys.argv[1]); face = sys.argv[2] if len(sys.argv) > 2 else ""
    os.makedirs(out, exist_ok=True)
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=ROOT, **k)
        def log_message(self, *a):
            pass
    handler = Quiet
    srv = socketserver.TCPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d/tools/style-gate/gallery.html" % srv.server_address[1]
    sheets = [("home-story-375", {"w": "375"}, (1220, 2780)), ("home-story-1280", {"w": "1280"}, (3980, 2480)),
              ("titles-375", {"w": "375", "only": "titles"}, (4300, 1450)), ]
    for name, params, size in sheets:
        url = base + "?" + urllib.parse.urlencode(dict(params, face=face))
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--virtual-time-budget=8000",
                        "--window-size=%d,%d" % size, "--screenshot=" + os.path.join(out, name + ".png"), url],
                       check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        print("wrote" if os.path.exists(os.path.join(out, name + ".png")) else "FAILED", name)
    srv.shutdown()

if __name__ == "__main__":
    main()
