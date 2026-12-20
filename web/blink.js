import { createBlinkDetector, eyeOpenings } from './blink-gestures.mjs';

export async function startBlink({ video, lib, wasm, model, onBlink = () => {}, onState = () => {} }) {
  const S = { thr: 0.5, hold: 250, long: 900, cooldown: 700, ignored: 0 };
  let stream, landmarker, raf = 0, stopped = false, useCpu = false, recoverCpu;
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
    recoverCpu = () => {
      options.baseOptions.delegate = 'CPU';
      return vision.FaceLandmarker.createFromOptions(files, options);
    };
    try {
      landmarker = await vision.FaceLandmarker.createFromOptions(files, options);
    } catch {
      useCpu = true;
      landmarker = await recoverCpu();
    }
  } catch (error) {
    stop();
    throw error;
  }
  const detector = createBlinkDetector(S);
  let lastTime = -1, recovering = false, failures = 0;
  function loop() {
    if (stopped) return;
    raf = requestAnimationFrame(loop);
    if (recovering || video.readyState < 2 || video.currentTime === lastTime) return;
    lastTime = video.currentTime;
    const time = performance.now();
    let result;
    try {
      result = landmarker.detectForVideo(video, time);
      failures = 0;
    } catch {
      if (!useCpu) {
        recovering = true;
        useCpu = true;
        landmarker.close();
        landmarker = null;
        recoverCpu().then(cpu => {
          if (stopped) cpu.close();
          else { landmarker = cpu; recovering = false; }
        }).catch(() => {
          stop();
          onState({ face: false, progress: 0, armed: false, error: 'Tracking could not start. Enable blink scrolling to retry.' });
        });
      } else if (++failures >= 3) {
        stop();
        onState({ face: false, progress: 0, armed: false, error: 'Tracking failed. Enable blink scrolling to retry.' });
      }
      return;
    }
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
