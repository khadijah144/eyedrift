// Generate the original abstract clips bundled with the deployed demo.
// Requires Node.js and FFmpeg with libx264. Set FFMPEG_PATH if it is not on PATH.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'web', 'demo-videos');
const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
const width = 400, height = 720, fps = 24, frames = 120;
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const palettes = [
  [[7, 23, 33], [17, 69, 79], [44, 139, 139], [255, 156, 127], [255, 231, 194]],
  [[12, 26, 38], [29, 62, 87], [69, 126, 146], [226, 135, 132], [255, 221, 179]],
  [[14, 26, 31], [21, 77, 75], [54, 150, 131], [241, 142, 101], [255, 225, 165]],
  [[18, 23, 39], [48, 55, 91], [92, 111, 148], [242, 143, 139], [255, 224, 191]]
];

function color(palette, value, data, offset) {
  const n = clamp(value) * (palette.length - 1);
  const i = Math.min(palette.length - 2, Math.floor(n)), f = n - i;
  for (let c = 0; c < 3; c++) data[offset + c] = mix(palette[i][c], palette[i + 1][c], f);
}

function orbit(x, y, t) {
  const cx = x - .07 * Math.sin(t), cy = y - .1 * Math.cos(t);
  const r = Math.hypot(cx, cy), sphere = .57;
  let v = .12 + .15 * Math.exp(-2.2 * r) + .025 * Math.cos(18 * r - t);
  const angle = -.42 + .18 * Math.sin(t), ca = Math.cos(angle), sa = Math.sin(angle);
  const u = cx * ca - cy * sa, w = cx * sa + cy * ca;
  const ring = Math.hypot(u / 1.05, w / .29);
  const rings = (1 - smooth(.015, .045, Math.abs(ring - 1))) +
    .55 * (1 - smooth(.01, .035, Math.abs(ring - 1.13)));
  if (w < 0) v += .34 * rings;
  if (r < sphere) {
    const z = Math.sqrt(sphere * sphere - r * r) / sphere;
    const light = clamp(.35 - .48 * cx / sphere - .35 * cy / sphere + .5 * z);
    const bands = .045 * Math.sin(35 * cy + 5 * Math.sin(5 * cx + t));
    v = .24 + .52 * light + bands;
    v += .12 * Math.pow(clamp(1 - z), 3);
  }
  if (w >= 0) v += .34 * rings;
  return v;
}
function silk(x, y, t) {
  const wave = y * 5 + 2.4 * Math.sin(x * 2.2 + t) + 1.1 * Math.cos(x * 3 - t);
  const ridge = Math.pow(.5 + .5 * Math.cos(wave), 5);
  const thread = Math.pow(.5 + .5 * Math.cos(wave * 8 + 2 * Math.sin(x * 4 + t)), 18);
  return .22 + .16 * Math.sin(wave * .5 + .5) + .46 * ridge + .08 * thread;
}
function echo(x, y, t) {
  const dx = x - .2 * Math.cos(t), dy = y + .22 * Math.sin(t);
  const r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  const wave = .5 + .5 * Math.cos(25 * r - 2 * t);
  const fine = Math.pow(.5 + .5 * Math.cos(40 * a + 3 * t), 16);
  return .13 + .47 * Math.pow(wave, 5) * Math.exp(-.4 * r) +
    .16 * fine * Math.exp(-.7 * r) + .22 * Math.exp(-6 * r * r);
}
function prism(x, y, t) {
  const a = .4 + .35 * Math.sin(t), c = Math.cos(a), s = Math.sin(a);
  const u = x * c - y * s, v = x * s + y * c;
  const d = Math.max(Math.abs(u) * .85 + Math.abs(v) * .55, Math.abs(v) * .72);
  const band = Math.pow(.5 + .5 * Math.cos(24 * d - 2 * t), 10);
  const grid = Math.pow(.5 + .5 * Math.cos(18 * u), 24) * .055;
  return .17 + .29 * Math.exp(-1.5 * d) + .4 * band * Math.exp(-.35 * d) + grid;
}

for (const [scene, render] of [orbit, silk, echo, prism].entries()) {
  await mkdir(output, { recursive: true });
  const name = ['orbit', 'silk', 'echo', 'prism'][scene];
  const target = path.join(output, 'demo-' + name + '.mp4');
  const child = spawn(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'rawvideo', '-pixel_format', 'rgb24', '-video_size', width + 'x' + height,
    '-framerate', String(fps), '-i', 'pipe:0', '-an', '-c:v', 'libx264',
    '-preset', 'medium', '-crf', '22', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', target],
    { stdio: ['pipe', 'ignore', 'inherit'] });
  const finished = once(child, 'close');
  const pixels = Buffer.allocUnsafe(width * height * 3);
  for (let frame = 0; frame < frames; frame++) {
    const t = frame / frames * Math.PI * 2;
    let offset = 0;
    for (let row = 0; row < height; row++) {
      const y = (row / height - .5) * 3.6;
      for (let col = 0; col < width; col++) {
        const x = (col / width - .5) * 2;
        const vignette = .055 * (x * x + y * y);
        const grain = (((col * 73 + row * 151 + frame * 19) & 255) / 255 - .5) * .016;
        color(palettes[scene], render(x, y, t) - vignette + grain, pixels, offset);
        offset += 3;
      }
    }
    if (!child.stdin.write(Buffer.from(pixels))) await once(child.stdin, 'drain');
  }
  child.stdin.end();
  const [code] = await finished;
  if (code !== 0) throw new Error('FFmpeg failed for ' + name);
  console.log('Created ' + target);
}
