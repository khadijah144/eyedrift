import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlinkDetector, eyeOpenings } from './blink-gestures.mjs';

function session() {
  const settings = { thr: .5, hold: 250, long: 900, cooldown: 700, ignored: 0 };
  const detector = createBlinkDetector(settings);
  const events = [];
  let time = 0;
  const open = { face: true, left: .05, right: .06, leftOpen: .25, rightOpen: .26 };
  const closed = { face: true, left: .85, right: .86, leftOpen: .06, rightOpen: .06 };
  function frame(values) {
    const state = detector.update({ time, ...values });
    time += 33;
    if (state.event) events.push(state.event);
    return state;
  }
  function run(values, frames) { for (let i = 0; i < frames; i++) frame(values); }
  run(open, 18);
  return { settings, events, open, closed, frame, run, skip(ms) { time += ms; } };
}

test('quick natural blinks do not navigate', () => {
  const s = session();
  s.run(s.closed, 4); s.run(s.open, 8);
  assert.deepEqual(s.events, []);
  assert.equal(s.settings.ignored, 1);
});
test('a deliberate blink navigates once on reopening', () => {
  const s = session();
  s.run(s.closed, 11);
  assert.deepEqual(s.events, []);
  s.run(s.open, 8);
  assert.equal(s.events.length, 1);
  assert.equal(s.events[0].type, 'next');
  assert.ok(s.events[0].held >= 250 && s.events[0].held < 900);
});
test('a long hold navigates once even if the eyes stay shut', () => {
  const s = session();
  s.run(s.closed, 60); s.run(s.open, 10);
  assert.deepEqual(s.events.map(e => e.type), ['prev']);
});
test('one closed eye and blendshape spikes do not navigate', () => {
  const s = session();
  s.run({ ...s.closed, right: .1, rightOpen: .26 }, 40);
  s.frame(s.closed); s.run(s.open, 10);
  s.run({ ...s.closed, leftOpen: .25, rightOpen: .26 }, 40);
  s.run(s.open, 8);
  assert.deepEqual(s.events, []);
});
test('lost faces and stalled frames cancel an in-progress gesture', () => {
  const s = session();
  s.run(s.closed, 12); s.frame({ face: false }); s.run(s.open, 8);
  s.run(s.closed, 12); s.skip(500); s.run(s.open, 8);
  assert.deepEqual(s.events, []);
});
test('cooldown suppresses a second gesture until rearmed', () => {
  const s = session();
  s.run(s.closed, 10); s.run(s.open, 4);
  s.run(s.closed, 10); s.run(s.open, 8);
  assert.deepEqual(s.events.map(e => e.type), ['next']);
});
test('landmark openings account for image dimensions', () => {
  const points = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }));
  points[362] = { x: .1, y: .5 }; points[263] = { x: .3, y: .5 };
  points[385] = points[387] = { x: .2, y: .45 };
  points[380] = points[373] = { x: .2, y: .55 };
  assert.ok(Math.abs(eyeOpenings(points, 320, 240).leftOpen - .375) < 1e-9);
});

test('calibration tolerates noisy frames and slower cameras', () => {
  const detector = createBlinkDetector({ thr: .5, hold: 250, long: 900, cooldown: 700 });
  const events = [];
  let time = 0;
  function frame(left, right, aperture) {
    const state = detector.update({ time, face: true, left, right, leftOpen: aperture, rightOpen: aperture });
    time += 125;
    if (state.event) events.push(state.event.type);
    return state;
  }
  for (let i = 0; i < 12; i++) frame(i === 3 ? .45 : .08, .08, .25);
  for (let i = 0; i < 4; i++) frame(.8, .82, .08);
  for (let i = 0; i < 4; i++) frame(.08, .08, .25);
  assert.deepEqual(events, ['next']);
});
