"""開發用:讓同一個 Wi-Fi 的 iPad 連進來試玩。關掉快取,改完重新整理就是新的。

區網網址是 http,瀏覽器不開放 service worker,所以離線功能要等部署到 https 才測得到。
"""
import functools
import http.server
import pathlib
import sys

APP = pathlib.Path(__file__).resolve().parent.parent / "app"
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8001


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


print(f"http://<這台 Mac 的 IP>:{PORT}  (查 IP:ipconfig getifaddr en0)", flush=True)
http.server.ThreadingHTTPServer(("", PORT), functools.partial(Handler, directory=str(APP))).serve_forever()
