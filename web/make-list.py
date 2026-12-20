from pathlib import Path
from urllib.parse import quote
import json

ROOT = Path(__file__).resolve().parent
videos = ROOT / "videos"
videos.mkdir(exist_ok=True)
extensions = {".mp4", ".webm", ".mov", ".m4v"}
names = sorted(p.name for p in videos.iterdir() if p.is_file() and p.suffix.lower() in extensions)
encoded = [quote(name) for name in names]
(ROOT / "videos.js").write_text("window.VIDEOS=" + json.dumps(encoded) + ";\n", encoding="utf-8")
print(f"Wrote videos.js with {len(names)} video(s).")
