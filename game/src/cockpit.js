import { MS_TO_KNOTS } from './config.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function drawDial(ctx, cx, cy, r, label, value, max, unit, warn) {
  ctx.fillStyle = '#0b1520';
  ctx.strokeStyle = warn ? '#ff5a4e' : '#5fa8c9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(122, 214, 245, 0.16)';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i <= 10; i += 1) {
    const a = (-Math.PI * 0.75) + (i / 10) * Math.PI * 1.5;
    const x0 = cx + Math.cos(a) * (r - 6);
    const y0 = cy + Math.sin(a) * (r - 6);
    const x1 = cx + Math.cos(a) * (r - 12);
    const y1 = cy + Math.sin(a) * (r - 12);
    ctx.strokeStyle = '#9ad8f2';
    ctx.lineWidth = i % 5 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  const frac = clamp(value / max, 0, 1);
  const na = (-Math.PI * 0.75) + frac * Math.PI * 1.5;
  ctx.strokeStyle = warn ? '#ff5a4e' : '#ffd86b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(na) * (r - 14), cy + Math.sin(na) * (r - 14));
  ctx.stroke();
  ctx.fillStyle = '#ffd86b';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eaf7ff';
  ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.round(value)), cx, cy + r * 0.42);
  ctx.fillStyle = '#7ee4ff';
  ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${label} · ${unit}`, cx, cy - r - 9);
}

export function drawCockpitFrame(ctx, width, height, plane, world) {
  const speedKt = plane.speed * MS_TO_KNOTS;
  const altFt = plane.y * 3.28084;
  const vsFpm = plane.vy * 196.85;
  const panelH = 148;
  const panelY = height - panelH;
  const cx = width * 0.5;

  ctx.fillStyle = '#0a141f';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(96, 0);
  ctx.lineTo(196, height * 0.3);
  ctx.lineTo(0, height * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(width, 0);
  ctx.lineTo(width - 96, 0);
  ctx.lineTo(width - 196, height * 0.3);
  ctx.lineTo(width, height * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0a141f';
  ctx.fillRect(0, 0, width, 22);
  ctx.fillStyle = 'rgba(255, 216, 107, 0.85)';
  ctx.fillRect(0, 22, width, 2);

  const panelGrad = ctx.createLinearGradient(0, panelY, 0, height);
  panelGrad.addColorStop(0, '#16242f');
  panelGrad.addColorStop(0.12, '#0e1a26');
  panelGrad.addColorStop(1, '#050b12');
  ctx.fillStyle = panelGrad;
  ctx.fillRect(0, panelY, width, panelH);
  ctx.fillStyle = 'rgba(255, 216, 107, 0.7)';
  ctx.fillRect(0, panelY, width, 2);

  drawDial(ctx, cx - 132, panelY + 74, 46, 'AIRSPEED', speedKt, 200, 'KT', speedKt > 170);
  drawDial(ctx, cx, panelY + 74, 46, 'ALTITUDE', altFt, 1200, 'FT', false);
  drawDial(ctx, cx + 132, panelY + 74, 46, 'VERT SPEED', Math.abs(vsFpm), 2000, 'FPM', vsFpm < -900);

  const barW = 16;
  const barH = 92;
  const fuelY = panelY + 28;
  ctx.fillStyle = '#0b1520';
  ctx.fillRect(cx - 236, fuelY, barW, barH);
  ctx.fillStyle = plane.fuel < 22 ? '#ff5a4e' : '#42d49a';
  ctx.fillRect(cx - 236, fuelY + barH * (1 - plane.fuel / 100), barW, barH * (plane.fuel / 100));
  ctx.fillStyle = '#7ee4ff';
  ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FUEL', cx - 228, fuelY + barH + 14);
  ctx.fillText(`${Math.round(plane.fuel)}%`, cx - 228, fuelY - 8);

  ctx.fillStyle = '#0b1520';
  ctx.fillRect(cx + 220, fuelY, barW, barH);
  ctx.fillStyle = '#f4a938';
  ctx.fillRect(cx + 220, fuelY + barH * (1 - plane.throttle), barW, barH * plane.throttle);
  ctx.fillStyle = '#7ee4ff';
  ctx.fillText('THR', cx + 228, fuelY + barH + 14);
  ctx.fillText(`${Math.round(plane.throttle * 100)}%`, cx + 228, fuelY - 8);

  if (plane.stalling) {
    ctx.fillStyle = '#ff5a4e';
    ctx.font = '900 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!! STALL — NOSE DOWN, POWER UP !!', cx, panelY - 16);
  } else if (plane.terrainWarn) {
    ctx.fillStyle = '#ffb03a';
    ctx.font = '900 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PULL UP — TERRAIN', cx, panelY - 16);
  }

  ctx.fillStyle = 'rgba(214, 238, 250, 0.75)';
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('COCKPIT VIEW — PRESS C FOR CHASE', 14, height - 10);
}
