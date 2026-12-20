// Detect bilateral blinks using blendshapes, with eye geometry as a sanity check.
export function createBlinkDetector(settings) {
  let baseline = null, samples = [], phase = 'waiting', openSince = null;
  let closedAt = 0, openedAt = 0, frames = 0, lastTime = null;
  let lostAt = null, cooldownUntil = 0;
  const reset = () => { phase = 'waiting'; openSince = null; frames = 0; };
  const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

  function update({ time, face, left = 0, right = 0, leftOpen = 0, rightOpen = 0 }) {
    const result = { face, open: 1 - Math.max(0, Math.min(1, (left + right) / 2)),
      progress: 0, armed: false, calibrating: !baseline, ignored: settings.ignored || 0, event: null };
    // A long gap cannot be counted as time spent with eyes closed.
    if (lastTime !== null && (time <= lastTime || time - lastTime > 500)) reset();
    lastTime = time;
    if (!face || ![left, right, leftOpen, rightOpen].every(Number.isFinite)) {
      if (lostAt === null) lostAt = time;
      if (time - lostAt > 1500) { baseline = null; samples = []; }
      reset();
      return { ...result, face: false, calibrating: !baseline };
    }
    lostAt = null;
    if (!baseline) {
      // Collect confident open frames across a short window. A noisy frame
      // should not restart calibration on slower cameras.
      samples = samples.filter(s => time - s.time < 2000);
      if (left < .4 && right < .4 && leftOpen > .04 && rightOpen > .04) {
        samples.push({ time, leftOpen, rightOpen });
      }
      if (samples.length >= 5 && time - samples[0].time >= 150) {
        baseline = { left: median(samples.map(s => s.leftOpen)), right: median(samples.map(s => s.rightOpen)) };
        samples = [];
      }
      return { ...result, calibrating: !baseline };
    }
    result.calibrating = false;
    const threshold = settings.thr;
    const closed = left >= threshold && right >= threshold &&
      leftOpen <= baseline.left * .95 && rightOpen <= baseline.right * .95;
    const open = left <= threshold * .8 && right <= threshold * .8;
    const sustained = left >= threshold * .75 && right >= threshold * .75 &&
      leftOpen <= baseline.left && rightOpen <= baseline.right;

    if (phase === 'waiting') {
      if (open) {
        if (openSince === null) openSince = time;
        if (time - openSince >= 80 && time >= cooldownUntil) phase = 'ready';
      } else openSince = null;
    } else if (phase === 'ready') {
      if (closed) { phase = 'closing'; closedAt = time; frames = 1; }
    } else if (phase === 'closing') {
      if (closed) {
        frames++;
        if (frames >= 2 && time - closedAt >= 35) phase = 'closed';
      } else if (!sustained || time - closedAt > 200) reset();
    } else if (phase === 'closed') {
      if (open) { phase = 'opening'; openedAt = time; frames = 1; }
      else if (!sustained) reset();
      else if (time - closedAt >= settings.long) {
        result.event = { type: 'prev', held: time - closedAt };
        cooldownUntil = time + settings.cooldown;
        reset();
      }
    } else if (phase === 'opening') {
      if (open) {
        frames++;
        if (frames >= 2 && time - openedAt >= 40) {
          const held = openedAt - closedAt;
          if (held >= settings.hold && held < settings.long && time >= cooldownUntil) {
            result.event = { type: 'next', held };
            cooldownUntil = time + settings.cooldown;
          } else if (held < settings.hold) settings.ignored = (settings.ignored || 0) + 1;
          reset();
          openSince = time;
        }
      } else if (sustained) phase = 'closed';
      else reset();
    }
    if (phase === 'closed' || phase === 'opening') {
      const held = (phase === 'opening' ? openedAt : time) - closedAt;
      result.progress = Math.max(0, Math.min(1, held / settings.hold));
      result.armed = held >= settings.hold;
    }
    result.ignored = settings.ignored || 0;
    return result;
  }
  return { update };
}

export function eyeOpenings(landmarks, width, height) {
  function distance(a, b) {
    const p = landmarks?.[a], q = landmarks?.[b];
    return p && q ? Math.hypot((p.x - q.x) * width, (p.y - q.y) * height) : NaN;
  }
  function opening(corners, pairs) {
    const span = distance(...corners);
    return span > 0 ? pairs.reduce((sum, pair) => sum + distance(...pair), 0) / pairs.length / span : NaN;
  }
  return {
    leftOpen: opening([362, 263], [[385, 380], [387, 373]]),
    rightOpen: opening([33, 133], [[160, 144], [158, 153]])
  };
}
