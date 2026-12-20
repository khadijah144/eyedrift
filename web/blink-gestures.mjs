// Detect gestures from timestamped, bilateral eye measurements.
export function createBlinkDetector(settings) {
  let baseline = null, samples = [], phase = 'waiting', openSince = null;
  let closedAt = 0, openedAt = 0, frames = 0, uncertainAt = null;
  let lastTime = null, lostAt = null, cooldownUntil = 0;

  function resetGesture() {
    phase = 'waiting';
    openSince = uncertainAt = null;
    closedAt = openedAt = frames = 0;
  }
  function median(values) {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  }
  function update({ time, face, left = 0, right = 0, leftOpen = 0, rightOpen = 0 }) {
    const result = { face, open: 1 - Math.max(0, Math.min(1, (left + right) / 2)),
      progress: 0, armed: false, calibrating: !baseline, ignored: settings.ignored || 0, event: null };
    if (lastTime !== null && (time <= lastTime || time - lastTime > 220)) resetGesture();
    lastTime = time;
    if (!face || ![left, right, leftOpen, rightOpen].every(Number.isFinite)) {
      if (lostAt === null) lostAt = time;
      if (time - lostAt > 1500) { baseline = null; samples = []; }
      resetGesture();
      result.face = false;
      result.calibrating = !baseline;
      return result;
    }
    lostAt = null;

    // Learn the user's open-eye size before accepting any gesture.
    if (!baseline) {
      if (left < .22 && right < .22 && leftOpen > .04 && rightOpen > .04) {
        samples.push({ time, leftOpen, rightOpen });
        if (samples.length >= 8 && time - samples[0].time >= 200) {
          baseline = {
            left: median(samples.map(s => s.leftOpen)),
            right: median(samples.map(s => s.rightOpen))
          };
          samples = [];
        }
      } else samples = [];
      result.calibrating = !baseline;
      return result;
    }
    result.calibrating = false;
    const threshold = settings.thr;
    const closed = left >= threshold && right >= threshold &&
      leftOpen <= baseline.left * .82 && rightOpen <= baseline.right * .82;
    const open = left <= threshold * .65 && right <= threshold * .65 &&
      leftOpen >= baseline.left * .78 && rightOpen >= baseline.right * .78;
    const sustained = left >= threshold * .8 && right >= threshold * .8 &&
      leftOpen <= baseline.left * .9 && rightOpen <= baseline.right * .9;

    if (phase === 'waiting') {
      if (open) {
        if (openSince === null) openSince = time;
        if (time - openSince >= 100 && time >= cooldownUntil) phase = 'ready';
      } else openSince = null;
    } else if (phase === 'ready') {
      if (closed) { phase = 'closing'; closedAt = time; frames = 1; }
    } else if (phase === 'closing') {
      if (closed) {
        frames++;
        if (frames >= 2 && time - closedAt >= 35) phase = 'closed';
      } else if (!sustained || time - closedAt > 140) resetGesture();
    } else if (phase === 'closed') {
      if (open) {
        phase = 'opening'; openedAt = time; frames = 1; uncertainAt = null;
      } else if (!sustained) {
        if (uncertainAt === null) uncertainAt = time;
        if (time - uncertainAt > 100) resetGesture();
      } else {
        uncertainAt = null;
        if (time - closedAt >= settings.long) {
          result.event = { type: 'prev', held: time - closedAt };
          cooldownUntil = time + settings.cooldown;
          resetGesture();
        }
      }
    } else if (phase === 'opening') {
      if (open) {
        frames++;
        if (frames >= 2 && time - openedAt >= 40) {
          const held = openedAt - closedAt;
          if (held >= settings.hold && held < settings.long && time >= cooldownUntil) {
            result.event = { type: 'next', held };
            cooldownUntil = time + settings.cooldown;
          } else if (held < settings.hold) {
            settings.ignored = (settings.ignored || 0) + 1;
          }
          resetGesture();
          openSince = time;
        }
      } else if (sustained) {
        phase = 'closed';
        openedAt = 0;
      } else resetGesture();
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

// Convert landmark distances to pixel coordinates to account for camera aspect ratio.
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
