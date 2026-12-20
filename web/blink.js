import { createBlinkDetector, eyeOpenings } from './blink-gestures.mjs';

export async function startBlink({ video, lib, wasm, model, onBlink = () => {}, onState = () => {} }) {
  const S = { thr: 0.5, hold: 250, long: 900, cooldown: 700, ignored: 0 };
  let stream, landmarker, raf = 0, stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    stream?.getTracks().forEach(track => track.stop());
    landmarker?.close();
    video.srcObject = null;
  }
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera requires localhost or HTTPS.');
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { width: { ideal: 320 }, height: { ideal: 240 }, facingMode: 'user' }
    });
    video.srcObject = stream;
    video.muted = true;
    await video.play();
    const vision = await import(lib);
    const files = await vision.FilesetResolver.forVisionTasks(wasm);
    const options = {
      baseOptions: { modelAssetPath: model, delegate: 'GPU' },
      runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true,
      minFaceDetectionConfidence: .6, minFacePresenceConfidence: .6, minTrackingConfidence: .6
    };
    try {
      landmarker = await vision.FaceLandmarker.createFromOptions(files, options);
    } catch {
      options.baseOptions.delegate = 'CPU';
      landmarker = await vision.FaceLandmarker.createFromOptions(files, options);
    }
  } catch (error) {
    stop();
    throw error;
  }
  const detector = createBlinkDetector(S);
  let lastTime = -1;
  function loop() {
    if (stopped) return;
    raf = requestAnimationFrame(loop);
    if (video.readyState < 2 || video.currentTime === lastTime) return;
    lastTime = video.currentTime;
    const time = performance.now();
    let result;
    try { result = landmarker.detectForVideo(video, time); }
    catch { result = null; }
    const categories = result?.faceBlendshapes?.[0]?.categories;
    const landmarks = result?.faceLandmarks?.[0];
    const left = categories?.find(item => item.categoryName === 'eyeBlinkLeft')?.score;
    const right = categories?.find(item => item.categoryName === 'eyeBlinkRight')?.score;
    const openings = eyeOpenings(landmarks, video.videoWidth, video.videoHeight);
    const state = detector.update({
      time, face: !!landmarks && Number.isFinite(left) && Number.isFinite(right),
      left, right, ...openings
    });
    if (state.event) onBlink(state.event.type, state.event.held);
    onState(state);
  }
  raf = requestAnimationFrame(loop);
  return { S, stop };
}
