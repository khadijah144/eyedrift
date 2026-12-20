# EYEDRIFT

EYEDRIFT is currently a browser demo. The Instagram connection extension is under construction.

## Run the demo

1. Open a terminal in this project folder and run `python -m http.server 8000`.
2. Open [http://localhost:8000/web/](http://localhost:8000/web/). Camera access requires localhost or HTTPS.
3. Select **Start scrolling**, then **Allow camera & start**. You can continue with manual controls if you skip or deny camera access.

The demo automatically loads MP4, WebM, MOV, and M4V clips from `web/videos/` when served by the local server above. Add or remove clips and reload the page to refresh the feed.

For static hosts that hide directory listings, run `python web/make-list.py` after changing the clips and publish the updated `web/videos.js` with the site.

Close your eyes for 250–899 ms and reopen them to go next. Hold them closed for at least 900 ms to go previous. The eye button opens the blink and sound settings. Prev and Next also work by touch, mouse, and arrow keys.

When tracking starts, look toward the camera with both eyes open briefly to calibrate. The detector checks both eyes and their landmark openings, and cancels a gesture if tracking is lost. Lighting, camera angle, and frame rate can still affect recognition.

Run the timing and landmark simulations with `node --test web/blink-gestures.test.mjs`.

Blink tracking downloads the MediaPipe runtime and face model when enabled. Camera frames are processed locally and are never uploaded.

The video player uses `object-fit: contain` so each clip keeps its full original aspect ratio on every screen. Empty space around portrait or landscape clips is intentional; the video is never cropped or stretched.
