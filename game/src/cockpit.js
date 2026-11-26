import { clamp, font, METERS_TO_FEET, MS_TO_FPM, MS_TO_KNOTS } from './config.js';

function drawDial(ctx, cx, cy, r, label, displayVal, frac, ticks, warn) {
  const bezelGrad = ctx.createRadialGradient(cx, cy - r * 0.25, r * 0.2, cx, cy, r);
  bezelGrad.addColorStop(0, '#162c40');
  bezelGrad.addColorStop(1, '#08121d');
  ctx.fillStyle = bezelGrad;
  ctx.strokeStyle = warn ? '#ff5a4e' : '#7dd0f0';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
  ctx.stroke();

  const startA = -Math.PI * 1.10;
  const spanA = Math.PI * 1.20;
  const count = ticks.length - 1;
  for (let i = 0; i <= count * 2; i += 1) {
    const major = i % 2 === 0;
    const a = startA + (i / (count * 2)) * spanA;
    const c = Math.cos(a);
    const s = Math.sin(a);
    ctx.strokeStyle = major ? '#ffffff' : 'rgba(182,226,248,0.6)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + c * (r - 5), cy + s * (r - 5));
    ctx.lineTo(cx + c * (r - (major ? 12 : 9)), cy + s * (r - (major ? 12 : 9)));
    ctx.stroke();
    if (major) {
      ctx.fillStyle = '#ffffff';
      ctx.font = font(700, 9.5);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ticks[i / 2], cx + c * (r - 20), cy + s * (r - 20));
    }
  }

  ctx.fillStyle = '#9be8ff';
  ctx.font = font(800, 8.5);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy - r * 0.22);

  const na = startA + clamp(frac, 0, 1) * spanA;
  const nx = cx + Math.cos(na) * (r - 13);
  const ny = cy + Math.sin(na) * (r - 13);
  ctx.lineCap = 'round';
  ctx.strokeStyle = warn ? 'rgba(255,80,72,0.45)' : 'rgba(255,212,72,0.45)';
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(nx, ny);
  ctx.stroke();
  ctx.strokeStyle = warn ? '#ff6d64' : '#fff0a6';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(nx, ny);
  ctx.stroke();

  ctx.fillStyle = warn ? '#ff5a4e' : '#ffd86b';
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(5,12,20,0.9)';
  ctx.fillRect(cx - 25, cy + r * 0.30, 50, 21);
  ctx.fillStyle = warn ? '#ff8b84' : '#ffffff';
  ctx.font = font(900, 17);
  ctx.fillText(displayVal, cx, cy + r * 0.50);
}

function drawSlimBar(ctx, x, y, w, h, frac, color, topText, botText) {
  ctx.fillStyle = '#08121d';
  ctx.strokeStyle = 'rgba(126,204,236,0.45)';
  ctx.lineWidth = 1.2;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);
  const fh = h * clamp(frac, 0, 1);
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + h - fh, w - 2, fh);
  ctx.fillStyle = '#ffffff';
  ctx.font = font(800, 10.5);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(topText, x + w * 0.5, y - 9);
  ctx.fillStyle = '#8ee4ff';
  ctx.font = font(800, 9.5);
  ctx.fillText(botText, x + w * 0.5, y + h + 11);
}

export function drawCockpitFrame(ctx, width, height, plane) {
  const speedKt = plane.speed * MS_TO_KNOTS;
  const altFt = Math.max(0, plane.y * METERS_TO_FEET);
  const vsFpm = plane.vy * MS_TO_FPM;
  const panelH = Math.round(height * 0.17);
  const panelY = height - panelH;
  const cx = width * 0.5;
  const dialR = Math.round(Math.min(54, Math.max(40, height * 0.072)));

  // Slim windscreen A-pillars (no black corner wedges)
  ctx.save();
  ctx.lineCap = 'butt';
  const pillars = [
    [width * 0.145, 0, 0, height * 0.27],
    [width * 0.855, 0, width, height * 0.27],
  ];
  for (let i = 0; i < pillars.length; i += 1) {
    const [x0, y0, x1, y1] = pillars[i];
    ctx.strokeStyle = '#152230';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(180,218,242,0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x0 + (i === 0 ? 6 : -6), y0);
    ctx.lineTo(x1 + (i === 0 ? 6 : -6), y1);
    ctx.stroke();
  }
  ctx.fillStyle = '#111d2a';
  ctx.fillRect(0, 0, width, 10);
  ctx.fillStyle = 'rgba(255,216,112,0.55)';
  ctx.fillRect(0, 10, width, 1.5);
  ctx.restore();

  // Thin glareshield + sculpted center instrument hood (~17% height)
  const hoodHalf = 250;
  const hoodRise = 14;
  const panelGrad = ctx.createLinearGradient(0, panelY - hoodRise, 0, height);
  panelGrad.addColorStop(0, '#1e3040');
  panelGrad.addColorStop(0.18, '#12202e');
  panelGrad.addColorStop(1, '#070f18');
  ctx.fillStyle = panelGrad;
  ctx.beginPath();
  ctx.moveTo(0, panelY);
  ctx.lineTo(cx - hoodHalf - 28, panelY);
  ctx.lineTo(cx - hoodHalf, panelY - hoodRise);
  ctx.lineTo(cx + hoodHalf, panelY - hoodRise);
  ctx.lineTo(cx + hoodHalf + 28, panelY);
  ctx.lineTo(width, panelY);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,216,112,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, panelY);
  ctx.lineTo(cx - hoodHalf - 28, panelY);
  ctx.lineTo(cx - hoodHalf, panelY - hoodRise);
  ctx.lineTo(cx + hoodHalf, panelY - hoodRise);
  ctx.lineTo(cx + hoodHalf + 28, panelY);
  ctx.lineTo(width, panelY);
  ctx.stroke();

  const dialY = panelY + Math.round(panelH * 0.48) - 2;
  const dialSpacing = Math.round(dialR * 2.58);
  drawDial(
    ctx, cx - dialSpacing, dialY, dialR, 'ASI · KT',
    String(Math.round(speedKt)), speedKt / 200, ['0', '50', '100', '150', '200'], speedKt > 170,
  );
  drawDial(
    ctx, cx, dialY, dialR, 'ALT · FT',
    String(Math.round(altFt)), altFt / 1200, ['0', '3', '6', '9', '12'], false,
  );
  const vsSign = vsFpm >= 0 ? '+' : '';
  drawDial(
    ctx, cx + dialSpacing, dialY, dialR, 'VSI · FPM',
    `${vsSign}${Math.round(vsFpm)}`, (vsFpm + 1500) / 3000, ['-15', '-7', '0', '+7', '+15'], vsFpm < -1200,
  );

  const barW = 10;
  const barH = Math.round(panelH * 0.62);
  const barY = dialY - barH * 0.5;
  drawSlimBar(
    ctx, cx - dialSpacing - dialR - 36, barY, barW, barH, plane.fuel / 100,
    plane.fuel < 22 ? '#ff5a4e' : '#3ee69a', `${Math.round(plane.fuel)}%`, 'FUEL',
  );
  drawSlimBar(
    ctx, cx + dialSpacing + dialR + 26, barY, barW, barH, plane.throttle,
    '#f6b03c', `${Math.round(plane.throttle * 100)}%`, 'THR',
  );

  if (plane.stalling || plane.terrainWarn) {
    ctx.fillStyle = plane.stalling ? '#ff5a4e' : '#ffb03a';
    ctx.font = font(900, 15);
    ctx.textAlign = 'center';
    ctx.fillText(
      plane.stalling ? '!! STALL — NOSE DOWN, POWER UP !!' : 'PULL UP — TERRAIN',
      cx, panelY - hoodRise - 16,
    );
  }

  ctx.fillStyle = 'rgba(216,240,252,0.82)';
  ctx.font = font(700, 10);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('COCKPIT · [C] CHASE', cx + 360, height - 10);
}
