# EYEDRIFT

EYEDRIFT is currently a browser demo. The Instagram connection extension is under construction.

## Run the demo

1. Open a terminal in this project folder and run `python -m http.server 8000`.
2. Open [http://localhost:8000/web/](http://localhost:8000/web/). Camera access requires localhost or HTTPS.
3. Select **Start scrolling**, then **Allow camera & start**. You can continue with manual controls if you skip or deny camera access.

The demo automatically loads MP4, WebM, MOV, and M4V clips from `web/videos/` when served by the local server above. Add or remove clips and reload the page to refresh the feed. If the folder is empty or the host does not list directories, the feed plays four original abstract animations bundled in `web/demo-videos/`.

For static hosts that hide directory listings, run `python web/make-list.py` after changing your clips and publish `web/videos/` and the updated `web/videos.js` with the site. Local clips are ignored by Git by default.

The bundled animations can be regenerated with Node.js and FFmpeg with libx264 by running `node scripts/generate-demo-clips.mjs`. Set `FFMPEG_PATH` if FFmpeg is not on your PATH.

Close your eyes for 250–899 ms and reopen them to go next. Hold them closed for at least 900 ms to go previous. The eye button opens the blink and sound settings. Prev and Next also work by touch, mouse, and arrow keys.

When tracking starts, look toward the camera with both eyes open briefly to calibrate. The detector checks both eyes and their landmark openings, and cancels a gesture if tracking is lost. Lighting, camera angle, and frame rate can still affect recognition.

Run the timing and landmark simulations with `node --test web/blink-gestures.test.mjs`.

Blink tracking downloads the MediaPipe runtime and face model when enabled. Camera frames are processed locally and are never uploaded.

The video player uses `object-fit: contain` so each clip keeps its full original aspect ratio on every screen. Empty space around portrait or landscape clips is intentional; the video is never cropped or stretched.
