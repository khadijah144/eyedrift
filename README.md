# EYEDRIFT

EYEDRIFT is a browser demo for hands-free video scrolling. The Instagram extension is planned for a later release.

## Run locally

Run `node scripts/serve.mjs` from the project folder, then open [http://localhost:8000/web/](http://localhost:8000/web/). Camera access requires localhost or HTTPS.

Select **Start scrolling**, then **Allow camera & start**. Manual controls remain available if camera access is skipped or denied.

## Videos and deployment

Clips live in `web/videos/`. The committed `web/videos.js` playlist lets static hosts serve them without directory listings. After adding or removing clips, run `python web/make-list.py` and commit both the clips and the updated playlist.

The app supports MP4, WebM, MOV, and M4V files when the browser supports their codecs. The video frame preserves the full aspect ratio.

## Blink controls

Close your eyes for 250–899 ms and reopen them to go next. Hold them closed for at least 900 ms to go previous. Look toward the camera with both eyes open briefly to calibrate. The detector cancels a gesture if tracking is lost.

The eye button opens blink and sound settings. The arrow buttons, swipe scrolling, and keyboard arrows also work.

The MediaPipe runtime and face model are bundled in `web/vision/` and served with the site. Camera frames are processed locally and are never uploaded. Lighting, camera angle, and frame rate can affect recognition.

Run the timing and landmark simulations with `node --test web/blink-gestures.test.mjs`.
