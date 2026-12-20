// Browsers often display SVG favicons as a still image. Update a PNG during each blink.
export function animateEyeFavicon(landing) {
  const icon = document.querySelector('link[rel="icon"]');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!icon || !ctx) return;
  function draw(scale) {
    ctx.clearRect(0, 0, 64, 64);
    ctx.fillStyle = '#070d20';
    ctx.beginPath();
    ctx.roundRect(2, 2, 60, 60, 12);
    ctx.fill();
    ctx.save();
    ctx.translate(32, 32);
    ctx.scale(1, scale);
    ctx.translate(-32, -32);
    ctx.strokeStyle = ctx.fillStyle = '#82e1ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(7, 32);
    ctx.quadraticCurveTo(18, 17, 32, 17);
    ctx.quadraticCurveTo(46, 17, 57, 32);
    ctx.quadraticCurveTo(46, 47, 32, 47);
    ctx.quadraticCurveTo(18, 47, 7, 32);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(32, 32, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(32, 32, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    icon.type = 'image/png';
    icon.href = canvas.toDataURL('image/png');
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  function blink() {
    if (document.hidden || landing.hidden) return;
    const start = performance.now();
    function frame(now) {
      const t = Math.min(1, (now - start) / 320);
      draw(Math.max(.05, Math.abs(2 * t - 1)));
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  draw(1);
  setTimeout(() => { blink(); setInterval(blink, 4800); }, 3552);
}
