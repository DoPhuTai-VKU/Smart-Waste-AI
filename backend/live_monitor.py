"""Local, zero-cost conveyor-camera prototype with optional v2 model preview.

Run from backend: python live_monitor.py --source 0
"""

import argparse
import json
import threading
import time
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import cv2
import yaml
from ultralytics import YOLO

from app.categories import CATEGORIES, YOLO_CLASS_NAMES
from app.config import load_settings
from app.line_counter import Box, LineCounter


BACKEND_DIR = Path(__file__).resolve().parent
RUNS_DIR = BACKEND_DIR.parent / "runs" / "live_monitor"
V2_CONFIG = BACKEND_DIR.parent / "ai_training" / "dataset_v2_config.yaml"
V2_COLORS = {
    "plastic": "#3B82F6", "paper": "#C4A484", "cardboard": "#B7791F",
    "beverage_carton": "#8B9DA8", "metal": "#9CA3AF", "glass": "#67C5B5",
    "styrofoam": "#94A3B8", "food_scraps": "#65A30D",
}


def palette_for(names):
    """Accept only the deployed v1 classes or the reviewed v2 class order."""
    if names == YOLO_CLASS_NAMES:
        return {key: category.color_hex for key, category in CATEGORIES.items()}, "v1 · 7 class"
    if V2_CONFIG.is_file():
        v2_names = tuple(yaml.safe_load(V2_CONFIG.read_text(encoding="utf-8"))["names"])
        if names == v2_names and set(names) == set(V2_COLORS):
            return V2_COLORS, "v2 demo · 8 class"
    raise ValueError(f"Unsupported model classes: {names}")


class Monitor:
    def __init__(self, args):
        self.args = args
        self.counter = LineCounter(args.line, args.direction)
        self.condition = threading.Condition()
        self.stop = threading.Event()
        self.jpeg = None
        self.sequence = 0
        self.stats = {"source": str(args.source), "frames": 0, "fps": 0.0,
                      "visible": 0, "filtered_large": 0, "counts": {}, "total": 0,
                      "status": "starting"}
        self.run_dir = RUNS_DIR / datetime.now().strftime("%Y%m%d_%H%M%S")

    def _publish(self, frame):
        ok, encoded = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 80])
        if ok:
            with self.condition:
                self.jpeg = encoded.tobytes()
                self.sequence += 1
                self.condition.notify_all()

    def run(self):
        capture = None
        writer = None
        try:
            settings = load_settings()
            model_path = self.args.weights.resolve() if self.args.weights else settings.model_path
            if not model_path.is_file():
                raise FileNotFoundError(f"Model missing: {model_path}")
            model = YOLO(str(model_path))
            names = tuple(model.names[i] for i in range(len(model.names)))
            colors, model_version = palette_for(names)
            self.stats["model"] = model_version

            source = int(self.args.source) if self.args.source.isdecimal() else self.args.source
            capture = cv2.VideoCapture(source)
            if not capture.isOpened():
                raise RuntimeError(f"Cannot open camera/video: {self.args.source}")
            is_file = isinstance(source, str)
            started = time.monotonic()
            self.stats["status"] = "running"
            while not self.stop.is_set():
                ok, frame = capture.read()
                if not ok:
                    self.stats["status"] = "finished" if is_file else "camera disconnected"
                    break
                height, width = frame.shape[:2]
                result = model.predict(frame, conf=self.args.confidence, verbose=False)[0]
                boxes = []
                filtered_large = 0
                if result.boxes is not None:
                    for xyxy, class_id, confidence in zip(
                        result.boxes.xyxy.cpu().tolist(),
                        result.boxes.cls.cpu().tolist(),
                        result.boxes.conf.cpu().tolist(),
                    ):
                        x1, y1, x2, y2 = xyxy
                        area_fraction = max(0, x2 - x1) * max(0, y2 - y1) / (width * height)
                        if area_fraction > self.args.max_box_area:
                            filtered_large += 1
                            continue
                        boxes.append(Box(model.names[int(class_id)], float(confidence),
                                         tuple(round(v) for v in xyxy)))
                frame_number = self.stats["frames"] + 1
                visible = self.counter.update(boxes, width, frame_number)
                cv2.line(frame, (round(width * self.args.line), 0),
                         (round(width * self.args.line), height), (0, 255, 255), 2)
                for track_id, box in visible:
                    color = colors[box.label].lstrip("#")
                    bgr = tuple(int(color[i:i + 2], 16) for i in (4, 2, 0))
                    x1, y1, x2, y2 = box.xyxy
                    cv2.rectangle(frame, (x1, y1), (x2, y2), bgr, 2)
                    center_x, center_y = box.center
                    cv2.circle(frame, (round(center_x), round(center_y)), 5, bgr, -1)
                    cv2.putText(frame, f"#{track_id} {box.label} {box.confidence:.0%}",
                                (max(0, x1), max(22, y1 - 7)), cv2.FONT_HERSHEY_SIMPLEX,
                                0.55, bgr, 2)
                elapsed = max(time.monotonic() - started, 0.001)
                self.stats.update(frames=frame_number, fps=round(frame_number / elapsed, 1),
                                  visible=len(visible), filtered_large=filtered_large,
                                  counts=dict(self.counter.counts),
                                  total=sum(self.counter.counts.values()))
                cv2.putText(frame, f"Count: {self.stats['total']} | FPS: {self.stats['fps']}",
                            (12, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 4)
                cv2.putText(frame, f"Count: {self.stats['total']} | FPS: {self.stats['fps']}",
                            (12, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
                if self.args.record:
                    if writer is None:
                        self.run_dir.mkdir(parents=True, exist_ok=True)
                        fps = capture.get(cv2.CAP_PROP_FPS)
                        if fps <= 0 or fps > 120:
                            fps = 15
                        writer = cv2.VideoWriter(str(self.run_dir / "annotated.mp4"),
                                                 cv2.VideoWriter_fourcc(*"mp4v"), fps, (width, height))
                        if not writer.isOpened():
                            raise RuntimeError("Cannot create annotated.mp4")
                    writer.write(frame)
                self._publish(frame)
                if self.args.max_frames and frame_number >= self.args.max_frames:
                    self.stats["status"] = "finished"
                    break
        except Exception as exc:
            self.stats["status"] = "error"
            self.stats["error"] = str(exc)
            print(f"Monitor error: {exc}")
        finally:
            if capture is not None:
                capture.release()
            if writer is not None:
                writer.release()
            self.run_dir.mkdir(parents=True, exist_ok=True)
            summary = {**self.stats, "events": self.counter.events,
                       "line": self.args.line, "direction": self.args.direction,
                       "confidence_threshold": self.args.confidence,
                       "max_box_area": self.args.max_box_area}
            (self.run_dir / "summary.json").write_text(
                json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
            print(f"Summary: {self.run_dir / 'summary.json'}")
            with self.condition:
                self.condition.notify_all()


PAGE = """<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Smart Waste AI - Live Monitor</title>
<style>body{font:16px system-ui;background:#0f172a;color:#e2e8f0;margin:24px}main{max-width:1100px;margin:auto}img{width:100%;background:#020617;border-radius:12px}section{display:flex;gap:16px;flex-wrap:wrap}.card{background:#1e293b;padding:16px;border-radius:10px;min-width:130px}strong{font-size:26px;color:#34d399}small{color:#94a3b8}</style>
<main><h1>Smart Waste AI · Giám sát camera</h1><p><small>Chấm tròn là tâm box. Đếm khi chấm của cùng ID đi qua vạch vàng. Chạy cục bộ trên máy tính.</small></p><img src="/stream" alt="Camera stream"><h2>Thống kê</h2><section id="cards"></section><p id="status"></p></main>
<script>async function refresh(){try{const s=await (await fetch('/stats')).json();document.getElementById('status').textContent=`${s.model||'Đang tải model'} · ${s.status} · ${s.frames} frames · ${s.fps} FPS · ${s.visible} vật thể trong khung hình · ${s.filtered_large||0} box quá lớn bị bỏ qua ở frame hiện tại${s.error?' · '+s.error:''}`;document.getElementById('cards').innerHTML='<div class="card">Tổng<br><strong>'+s.total+'</strong></div>'+Object.entries(s.counts).map(([k,v])=>`<div class="card">${k}<br><strong>${v}</strong></div>`).join('')}catch(e){document.getElementById('status').textContent=String(e)}}refresh();setInterval(refresh,1000)</script></html>"""


def handler_for(monitor):
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path == "/":
                body = PAGE.encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            elif self.path == "/stats":
                body = json.dumps(monitor.stats, ensure_ascii=False).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            elif self.path == "/stream":
                self.send_response(200)
                self.send_header("Content-Type", "multipart/x-mixed-replace; boundary=frame")
                self.end_headers()
                sequence = -1
                try:
                    while not monitor.stop.is_set():
                        with monitor.condition:
                            monitor.condition.wait_for(lambda: monitor.sequence != sequence or
                                                       monitor.stats["status"] in {"finished", "error", "camera disconnected"},
                                                       timeout=2)
                            jpeg = monitor.jpeg
                            sequence = monitor.sequence
                        if jpeg is not None:
                            self.wfile.write(b"--frame\r\nContent-Type: image/jpeg\r\nContent-Length: " +
                                             str(len(jpeg)).encode() + b"\r\n\r\n" + jpeg + b"\r\n")
                        if monitor.stats["status"] in {"finished", "error", "camera disconnected"}:
                            break
                except (BrokenPipeError, ConnectionResetError):
                    pass
            else:
                self.send_error(404)

        def log_message(self, format, *args):
            pass

    return Handler


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", default="0", help="Webcam index (0) or local video path")
    parser.add_argument("--weights", type=Path, help="Preview another supported checkpoint without changing the Backend model")
    parser.add_argument("--line", type=float, default=0.5, help="Vertical line location, 0.05..0.95")
    parser.add_argument("--direction", choices=("left", "right", "both"), default="both")
    parser.add_argument("--confidence", type=float, default=None)
    parser.add_argument("--max-box-area", type=float, default=1.0,
                        help="Ignore boxes larger than this fraction of the frame area (0..1)")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--record", action="store_true", help="Save annotated.mp4")
    parser.add_argument("--max-frames", type=int, default=0, help="Stop after N frames")
    parser.add_argument("--no-server", action="store_true", help="Process video without browser monitor")
    args = parser.parse_args()
    if args.confidence is None:
        args.confidence = load_settings().confidence_threshold
    if not 0 <= args.confidence <= 1:
        parser.error("--confidence must be between 0 and 1")
    if not 0 < args.max_box_area <= 1:
        parser.error("--max-box-area must be greater than 0 and at most 1")
    if not 0.05 <= args.line <= 0.95:
        parser.error("--line must be between 0.05 and 0.95")
    monitor = Monitor(args)
    if args.no_server:
        monitor.run()
        return
    server = ThreadingHTTPServer(("127.0.0.1", args.port), handler_for(monitor))
    worker = threading.Thread(target=monitor.run, daemon=True)
    worker.start()
    print(f"Monitor: http://127.0.0.1:{args.port} (Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        monitor.stop.set()
        server.server_close()
        worker.join(timeout=10)


if __name__ == "__main__":
    main()
