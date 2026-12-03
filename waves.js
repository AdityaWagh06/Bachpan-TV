// Background: a flowing 3D wave mesh (lines in perspective) drawn on a fixed canvas.
(() => {
  const c = document.getElementById('waves'), g = c.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w, h, cols, rows, last = 0;
  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    w = innerWidth; h = innerHeight;
    c.width = w * dpr; c.height = h * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = w < 700 ? 48 : 90; rows = w < 700 ? 22 : 34; // fewer points on phones
  }
  function frame(t) {
    requestAnimationFrame(frame);
    if (t - last < 33) return; // ~30 fps is plenty for a slow flow
    last = t;
    draw(t / 1000);
  }
  function draw(time) {
    g.clearRect(0, 0, w, h);
    const horizon = h * 0.38, fov = h * 0.9;
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#ff8a3d'); grad.addColorStop(.5, '#e3a33f'); grad.addColorStop(1, '#8b5cf6');
    g.strokeStyle = grad;
    for (let j = rows - 1; j >= 0; j--) {          // far rows first
      const z = 1 + j * 0.28;                       // depth
      g.globalAlpha = Math.max(0, 0.8 - j / rows * 0.7);
      g.lineWidth = Math.max(0.6, 1.6 - j * 0.04);
      g.beginPath();
      for (let i = 0; i <= cols; i++) {
        const x = (i / cols - 0.5) * 9;             // world x
        const y = Math.sin(x * 0.9 + time * 0.8 + j * 0.35) * 0.35
                + Math.sin(x * 0.35 - time * 0.5 + j * 0.2) * 0.55
                + Math.cos(j * 0.45 + time * 0.6) * 0.25;
        const sx = w / 2 + (x / z) * fov * 0.5;
        const sy = horizon + ((1.6 - y) / z) * fov * 0.32;
        i ? g.lineTo(sx, sy) : g.moveTo(sx, sy);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  size();
  addEventListener('resize', () => { size(); if (still) draw(0); });
  still ? draw(0) : requestAnimationFrame(frame); // reduced motion: one still frame
})();
