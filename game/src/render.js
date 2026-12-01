// Emberfall render: everything the player sees, drawn on one canvas. The world is drawn in
// y-order (things lower on the screen in front), then the night lighting pass cuts warm holes
// of light around the player, the torch and every fire. No images: all art is vector shapes.
import { CONFIG } from './config.js';
import { daylight } from './world.js';
import { clamp } from './random.js';

let lightCanvas = null;

export function draw(G) {
  const ctx = G.ctx;
  const cam = camera(G);
  ctx.clearRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  drawGround(G, ctx, cam);
  drawStream(G, ctx, cam);
  // Entities in y-order so nearer things overlap farther ones.
  const drawables = [];
  for (const t of G.world.trees) if (!t.spent) drawables.push({ y: t.y, f: () => drawTree(G, ctx, cam, t) });
  for (const r of G.world.rocks) if (!r.spent) drawables.push({ y: r.y, f: () => drawRock(G, ctx, cam, r) });
  for (const b of G.world.bushes) if (!b.spent) drawables.push({ y: b.y, f: () => drawBush(G, ctx, cam, b) });
  for (const b of G.world.berries) if (!b.taken) drawables.push({ y: b.y, f: () => drawBerries(G, ctx, cam, b) });
  for (const m of G.world.mushrooms) if (!m.taken) drawables.push({ y: m.y, f: () => drawMushroom(G, ctx, cam, m) });
  for (const d of G.deer) drawables.push({ y: d.y, f: () => drawDeer(G, ctx, cam, d) });
  for (const w of G.wolves) drawables.push({ y: w.y, f: () => drawWolf(G, ctx, cam, w) });
  drawables.push({ y: G.player.y, f: () => drawPlayer(G, ctx, cam) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();
  drawShelterAndFires(G, ctx, cam, true);
  drawFloaters(G, ctx, cam);
  drawRain(G, ctx, cam);
  drawLighting(G, ctx, cam);
}

export function camera(G) {
  const x = clamp(G.player.x - CONFIG.viewW / 2, 0, CONFIG.worldW - CONFIG.viewW);
  const y = clamp(G.player.y - CONFIG.viewH / 2, 0, CONFIG.worldH - CONFIG.viewH);
  return { x, y };
}

function sx(cam, x) { return x - cam.x; }
function sy(cam, y) { return y - cam.y; }

function drawGround(G, ctx, cam) {
  ctx.fillStyle = '#4a7c3a';
  ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  // Grass patches and dirt in the clearing.
  const rng = G.groundRng;
  ctx.fillStyle = '#3f6d31';
  for (let i = 0; i < 90; i++) {
    const gx = rng.x[i] - cam.x, gy = rng.y[i] - cam.y;
    if (gx < -30 || gx > CONFIG.viewW + 30 || gy < -30 || gy > CONFIG.viewH + 30) continue;
    ctx.beginPath();
    ctx.ellipse(gx, gy, rng.r[i], rng.r[i] * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#6b5233';
  ctx.beginPath();
  ctx.ellipse(sx(cam, G.world.clearing.x), sy(cam, G.world.clearing.y), 175, 120, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a5f3c';
  ctx.beginPath();
  ctx.ellipse(sx(cam, G.world.clearing.x), sy(cam, G.world.clearing.y), 130, 88, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawStream(G, ctx, cam) {
  // One continuous river: a wide dark-blue stroke through the stream points, then a lighter
  // inner stroke, so it reads as water instead of a string of bubbles.
  const pts = G.world.stream
    .map((s) => ({ x: sx(cam, s.x), y: sy(cam, s.y), w: s.w }))
    .filter((p) => p.y > -80 && p.y < CONFIG.viewH + 80);
  if (pts.length < 2) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#3d7ea6';
  ctx.lineWidth = 62;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.strokeStyle = '#5aa3c7';
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.moveTo(pts[0].x - 4, pts[0].y);
  for (const p of pts.slice(1)) ctx.lineTo(p.x - 4, p.y);
  ctx.stroke();
}

function drawTree(G, ctx, cam, t) {
  const x = sx(cam, t.x), y = sy(cam, t.y);
  if (x < -80 || x > CONFIG.viewW + 80 || y < -120 || y > CONFIG.viewH + 80) return;
  const s = t.s;
  const sway = Math.sin(G.time * 0.9 + t.sway) * 3;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x, y + 4, 26 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d4126';
  ctx.fillRect(x - 4 * s, y - 26 * s, 8 * s, 30 * s);
  const layers = [[-34, 26], [-24, 20], [-13, 14]];
  const greens = ['#1f5c2e', '#267238', '#2f8a44'];
  layers.forEach(([dy, w], i) => {
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.moveTo(x + sway * (i + 1) * 0.3 - w * s, y + dy * s);
    ctx.lineTo(x + sway * (i + 1) * 0.3, y + (dy - 34) * s);
    ctx.lineTo(x + sway * (i + 1) * 0.3 + w * s, y + dy * s);
    ctx.closePath(); ctx.fill();
  });
  if (t.hits > 0) {
    ctx.fillStyle = '#d8c26a';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('×'.repeat(t.hits), x, y - 78 * s);
  }
}

function drawRock(G, ctx, cam, r) {
  const x = sx(cam, r.x), y = sy(cam, r.y);
  if (x < -60 || x > CONFIG.viewW + 60 || y < -60 || y > CONFIG.viewH + 60) return;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x, y + 4, 24 * r.s, 8 * r.s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8b8d90';
  ctx.beginPath();
  ctx.moveTo(x - 24 * r.s, y); ctx.lineTo(x - 12 * r.s, y - 20 * r.s);
  ctx.lineTo(x + 10 * r.s, y - 24 * r.s); ctx.lineTo(x + 24 * r.s, y - 4 * r.s);
  ctx.lineTo(x + 16 * r.s, y + 6); ctx.lineTo(x - 14 * r.s, y + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a9adb2';
  ctx.beginPath();
  ctx.moveTo(x - 12 * r.s, y - 20 * r.s); ctx.lineTo(x + 10 * r.s, y - 24 * r.s);
  ctx.lineTo(x + 4 * r.s, y - 8 * r.s); ctx.lineTo(x - 8 * r.s, y - 6 * r.s);
  ctx.closePath(); ctx.fill();
}

function drawBush(G, ctx, cam, b) {
  const x = sx(cam, b.x), y = sy(cam, b.y);
  if (x < -60 || x > CONFIG.viewW + 60 || y < -60 || y > CONFIG.viewH + 60) return;
  ctx.fillStyle = '#2c6b34';
  for (const [dx, dy, r] of [[-10, 0, 13], [8, -4, 15], [0, -12, 14], [12, 4, 11], [-2, 6, 12]]) {
    ctx.beginPath(); ctx.arc(x + dx * b.s, y + dy * b.s, r * b.s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#3f9150';
  ctx.beginPath(); ctx.arc(x - 4 * b.s, y - 8 * b.s, 7 * b.s, 0, Math.PI * 2); ctx.fill();
}

function drawBerries(G, ctx, cam, b) {
  const x = sx(cam, b.x), y = sy(cam, b.y);
  ctx.fillStyle = '#2c6b34';
  ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c0392b';
  for (const [dx, dy] of [[-6, -3], [4, -6], [7, 3], [-2, 5]]) {
    ctx.beginPath(); ctx.arc(x + dx, y + dy, 3.4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawMushroom(G, ctx, cam, m) {
  const x = sx(cam, m.x), y = sy(cam, m.y);
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(x - 2, y - 2, 4, 8);
  ctx.fillStyle = '#c0392b';
  ctx.beginPath(); ctx.arc(x, y - 2, 8, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x - 3, y - 5, 1.6, 0, Math.PI * 2); ctx.arc(x + 3, y - 6, 1.4, 0, Math.PI * 2); ctx.fill();
}

function drawShelterAndFires(G, ctx, cam, front) {
  if (!front) return;
  if (G.shelter) {
    const x = sx(cam, G.shelter.x), y = sy(cam, G.shelter.y);
    ctx.fillStyle = '#6b4a2a';
    ctx.beginPath();
    ctx.moveTo(x - 52, y + 18); ctx.lineTo(x, y - 42); ctx.lineTo(x + 52, y + 18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a6a3e';
    ctx.beginPath();
    ctx.moveTo(x - 40, y + 14); ctx.lineTo(x, y - 32); ctx.lineTo(x + 40, y + 14);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a67c52';
    ctx.fillRect(x - 26, y + 12, 52, 8);
  }
  for (const f of G.fires) {
    const x = sx(cam, f.x), y = sy(cam, f.y);
    if (x < -220 || x > CONFIG.viewW + 220 || y < -220 || y > CONFIG.viewH + 220) continue;
    const flick = Math.sin(G.time * 9 + f.x) * 0.5 + Math.sin(G.time * 13.7) * 0.5;
    const scale = f.signal ? 1.7 : 1;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(x, y + 8, 34 * scale, 10 * scale, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5d4126';
    ctx.lineWidth = 6 * scale;
    ctx.beginPath(); ctx.moveTo(x - 18 * scale, y + 4); ctx.lineTo(x + 18 * scale, y - 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 18 * scale, y + 4); ctx.lineTo(x - 18 * scale, y - 4); ctx.stroke();
    const h = (34 + flick * 5) * scale;
    ctx.fillStyle = '#e25822';
    ctx.beginPath();
    ctx.moveTo(x - 13 * scale, y); ctx.quadraticCurveTo(x - 8 * scale, y - h, x, y - h - 8 * scale);
    ctx.quadraticCurveTo(x + 8 * scale, y - h, x + 13 * scale, y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f7b731';
    ctx.beginPath();
    ctx.moveTo(x - 7 * scale, y); ctx.quadraticCurveTo(x - 4 * scale, y - h * 0.55, x, y - h * 0.62);
    ctx.quadraticCurveTo(x + 4 * scale, y - h * 0.55, x + 7 * scale, y);
    ctx.closePath(); ctx.fill();
    if (f.signal) {
      // Smoke column rising from the signal fire.
      for (let i = 0; i < 6; i++) {
        const sy2 = y - 60 - i * 34 - ((G.time * 22 + i * 40) % 34);
        const sx2 = x + Math.sin(G.time * 0.7 + i) * 12 + i * 6;
        ctx.fillStyle = `rgba(220,220,220,${0.5 - i * 0.07})`;
        ctx.beginPath(); ctx.arc(sx2, sy2, 13 + i * 4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawDeer(G, ctx, cam, d) {
  const x = sx(cam, d.x), y = sy(cam, d.y);
  if (x < -60 || x > CONFIG.viewW + 60 || y < -60 || y > CONFIG.viewH + 60) return;
  const flash = d.flash > 0;
  ctx.fillStyle = flash ? '#fff' : '#b98a56';
  ctx.beginPath(); ctx.ellipse(x, y - 16, 24, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 22, y - 30, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = flash ? '#fff' : '#8a6a3e';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + 20, y - 38); ctx.lineTo(x + 16, y - 50); ctx.moveTo(x + 24, y - 38); ctx.lineTo(x + 28, y - 50); ctx.stroke();
  ctx.strokeStyle = flash ? '#fff' : '#b98a56';
  ctx.lineWidth = 4;
  for (const dx of [-14, -6, 8, 16]) {
    ctx.beginPath(); ctx.moveTo(x + dx, y - 6); ctx.lineTo(x + dx, y + 8); ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.ellipse(x - 8, y - 20, 5, 7, 0, 0, Math.PI * 2); ctx.fill();
}

function drawWolf(G, ctx, cam, w) {
  const x = sx(cam, w.x), y = sy(cam, w.y);
  if (x < -70 || x > CONFIG.viewW + 70 || y < -70 || y > CONFIG.viewH + 70) return;
  const flash = w.flash > 0;
  const dir = Math.sign(Math.cos(w.angle)) || 1;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(x, y + 8, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = flash ? '#fff' : '#6d7278';
  ctx.beginPath(); ctx.ellipse(x, y - 10, 26, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 24 * dir, y - 18, 10, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 18 * dir, y - 26); ctx.lineTo(x + 16 * dir, y - 36); ctx.lineTo(x + 24 * dir, y - 27);
  ctx.moveTo(x + 28 * dir, y - 27); ctx.lineTo(x + 30 * dir, y - 37); ctx.lineTo(x + 33 * dir, y - 26);
  ctx.fill();
  ctx.strokeStyle = flash ? '#fff' : '#6d7278';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x - 24, y - 12); ctx.quadraticCurveTo(x - 40, y - 22, x - 36, y - 30); ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath(); ctx.arc(x + 27 * dir, y - 20, 2.4, 0, Math.PI * 2); ctx.fill();
  // Health bar over a hurt wolf.
  if (w.hp < CONFIG.wolfHealth) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 20, y - 46, 40, 5);
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(x - 20, y - 46, 40 * (w.hp / CONFIG.wolfHealth), 5);
  }
}

function drawPlayer(G, ctx, cam) {
  const p = G.player;
  const x = sx(cam, p.x), y = sy(cam, p.y);
  const bob = p.moving ? Math.sin(G.time * 11) * 2.5 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y + 12, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak.
  ctx.fillStyle = '#7a4a21';
  ctx.beginPath();
  ctx.moveTo(x - 15, y + 12 + bob * 0.3);
  ctx.quadraticCurveTo(x - 17, y - 12, x, y - 20 + bob);
  ctx.quadraticCurveTo(x + 17, y - 12, x + 15, y + 12 + bob * 0.3);
  ctx.closePath(); ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#5d3617';
  ctx.beginPath(); ctx.arc(x, y - 20 + bob, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath(); ctx.arc(x + p.face * 3, y - 19 + bob, 6.5, 0, Math.PI * 2); ctx.fill();
  // Tool in hand, swinging when the player attacks.
  const swingA = p.swing > 0 ? Math.sin((1 - p.swing / 0.28) * Math.PI) * 1.5 : 0;
  const armA = -0.5 - swingA;
  const hx = x + p.face * 16, hy = y - 6 + bob;
  ctx.strokeStyle = '#3d2a16';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(armA) * 20 * p.face, hy + Math.sin(armA) * 20); ctx.stroke();
  if (p.tool === 'axe') {
    ctx.strokeStyle = '#8a6a3e';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 14 * p.face, hy - 18); ctx.stroke();
    ctx.fillStyle = '#b9c1c9';
    ctx.beginPath(); ctx.moveTo(hx + 14 * p.face, hy - 18); ctx.lineTo(hx + 24 * p.face, hy - 12); ctx.lineTo(hx + 14 * p.face, hy - 6); ctx.closePath(); ctx.fill();
  } else if (p.tool === 'spear') {
    ctx.strokeStyle = '#8a6a3e';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx - 10 * p.face, hy + 8); ctx.lineTo(hx + 26 * p.face, hy - 16); ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath(); ctx.moveTo(hx + 26 * p.face, hy - 16); ctx.lineTo(hx + 36 * p.face, hy - 10); ctx.lineTo(hx + 26 * p.face, hy - 6); ctx.closePath(); ctx.fill();
  } else if (p.tool === 'torch') {
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 8 * p.face, hy - 20); ctx.stroke();
    ctx.fillStyle = '#f7b731';
    ctx.beginPath(); ctx.arc(hx + 8 * p.face, hy - 24, 6 + Math.sin(G.time * 10) * 1.5, 0, Math.PI * 2); ctx.fill();
  }
  // Swing arc.
  if (p.swing > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y - 4, 42, -0.4 - swingA * 0.4, 1.2 - swingA * 0.4); ctx.stroke();
  }
}

function drawFloaters(G, ctx, cam) {
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  for (const f of G.floaters) {
    ctx.globalAlpha = Math.max(0, f.t);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, sx(cam, f.x), sy(cam, f.y) - (1 - f.t) * 26);
  }
  ctx.globalAlpha = 1;
}

function drawRain(G, ctx, cam) {
  if (!G.world.rain) return;
  ctx.strokeStyle = 'rgba(180,200,220,0.45)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 60; i++) {
    const x = ((i * 173 + G.time * 320) % (CONFIG.viewW + 40)) - 20;
    const y = (i * 97 + G.time * 520) % (CONFIG.viewH + 40) - 20;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 16); ctx.stroke();
  }
}

function drawLighting(G, ctx, cam) {
  const dl = daylight(G.timeOfDay);
  const darkness = clamp(1 - dl, 0, 1) * 0.82;
  if (darkness <= 0.02 && !G.world.rain) return;
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = CONFIG.viewW;
    lightCanvas.height = CONFIG.viewH;
  }
  const lctx = lightCanvas.getContext('2d');
  lctx.clearRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  lctx.fillStyle = `rgba(6,10,26,${darkness})`;
  lctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  lctx.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, strength = 1) => {
    const g = lctx.createRadialGradient(x, y, 8, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${0.92 * strength})`);
    g.addColorStop(0.7, `rgba(0,0,0,${0.55 * strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath(); lctx.arc(x, y, r, 0, Math.PI * 2); lctx.fill();
  };
  const px = sx(cam, G.player.x), py = sy(cam, G.player.y);
  hole(px, py, G.player.tool === 'torch' && G.player.hasTorch ? CONFIG.torchRadius + 40 : 120, 0.85);
  for (const f of G.fires) {
    hole(sx(cam, f.x), sy(cam, f.y), (f.signal ? 320 : CONFIG.fireRadius) * (1 + Math.sin(G.time * 7 + f.x) * 0.04));
  }
  lctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(lightCanvas, 0, 0);
}
