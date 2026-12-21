import { JETS } from './data';
import { BossId, JetId } from './types';

function drawAfterburner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  length: number,
  color: string,
  time: number,
  phaseOffset = 0
) {
  const flicker = 0.85 + 0.25 * Math.sin(time * 48 + phaseOffset) + 0.1 * Math.cos(time * 83 + phaseOffset);
  const len = length * flicker;

  const outer = ctx.createLinearGradient(x, y, x, y + len);
  outer.addColorStop(0, '#FFFFFF');
  outer.addColorStop(0.28, color);
  outer.addColorStop(0.75, 'rgba(249, 115, 22, 0.55)');
  outer.addColorStop(1, 'rgba(249, 115, 22, 0)');

  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.moveTo(x - width * 0.5, y);
  ctx.quadraticCurveTo(x - width * 0.45, y + len * 0.55, x, y + len);
  ctx.quadraticCurveTo(x + width * 0.45, y + len * 0.55, x + width * 0.5, y);
  ctx.closePath();
  ctx.fill();
}

export function drawPlayerJet(
  ctx: CanvasRenderingContext2D,
  jetId: JetId,
  x: number,
  y: number,
  scale: number,
  bank: number, // -1..1
  time: number,
  thrust: number, // 0..1.4
  shadow = true,
  cloakAlpha = 1
) {
  const spec = JETS[jetId];
  const { primary, secondary, accent, canopy, afterburner } = spec.colors;

  if (shadow) {
    ctx.save();
    ctx.translate(x + 26 * scale + bank * 8 * scale, y + 34 * scale);
    ctx.scale(scale * (1 - Math.abs(bank) * 0.16), scale);
    ctx.globalAlpha = 0.28 * cloakAlpha;
    ctx.fillStyle = '#020617';
    drawJetSilhouetteOnly(ctx, jetId);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(bank * 0.08);
  ctx.scale(scale * (1 - Math.abs(bank) * 0.14), scale);
  ctx.globalAlpha = cloakAlpha;

  const burnerLen = 16 + thrust * 18;

  if (jetId === 'f22') {
    // Dual rectangular afterburners
    drawAfterburner(ctx, -6, 22, 6.2, burnerLen, afterburner, time, 0);
    drawAfterburner(ctx, 6, 22, 6.2, burnerLen, afterburner, time, 1.4);

    // Main stealth diamond wings & fuselage
    const bodyGrad = ctx.createLinearGradient(-28, 0, 28, 0);
    bodyGrad.addColorStop(0, secondary);
    bodyGrad.addColorStop(0.5, primary);
    bodyGrad.addColorStop(1, secondary);

    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1.2;

    // Wings
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(27, 11);
    ctx.lineTo(26, 17);
    ctx.lineTo(11, 14);
    ctx.lineTo(-11, 14);
    ctx.lineTo(-26, 17);
    ctx.lineTo(-27, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Horizontal tails
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(7, 14);
    ctx.lineTo(19, 24);
    ctx.lineTo(17, 27);
    ctx.lineTo(6, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-7, 14);
    ctx.lineTo(-19, 24);
    ctx.lineTo(-17, 27);
    ctx.lineTo(-6, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Center chiseled fuselage
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(0, -31);
    ctx.lineTo(5, -16);
    ctx.lineTo(11, -6);
    ctx.lineTo(11, 21);
    ctx.lineTo(3, 24);
    ctx.lineTo(0, 20);
    ctx.lineTo(-3, 24);
    ctx.lineTo(-11, 21);
    ctx.lineTo(-11, -6);
    ctx.lineTo(-5, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Stealth sawtooth panel lines
    ctx.strokeStyle = 'rgba(15,23,42,0.55)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-18, 9);
    ctx.lineTo(-10, 4);
    ctx.moveTo(18, 9);
    ctx.lineTo(10, 4);
    ctx.moveTo(-6, 14);
    ctx.lineTo(0, 8);
    ctx.lineTo(6, 14);
    ctx.stroke();

    // Canted twin vertical tails
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(-7, 8);
    ctx.lineTo(-13, 23);
    ctx.lineTo(-9, 23);
    ctx.lineTo(-5, 11);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(7, 8);
    ctx.lineTo(13, 23);
    ctx.lineTo(9, 23);
    ctx.lineTo(5, 11);
    ctx.closePath();
    ctx.fill();

    // Accent stripes
    ctx.fillStyle = accent;
    ctx.fillRect(-19, 12, 5, 2.2);
    ctx.fillRect(14, 12, 5, 2.2);

    // Exhaust nozzles
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-9, 20, 5.5, 4);
    ctx.fillRect(3.5, 20, 5.5, 4);

    // Gold-tinted stealth canopy
    const cGrad = ctx.createLinearGradient(-3, -18, 3, -4);
    cGrad.addColorStop(0, '#FEF08A');
    cGrad.addColorStop(0.5, canopy);
    cGrad.addColorStop(1, '#78350F');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.ellipse(0, -11, 3.3, 8.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  } else if (jetId === 'su57') {
    // Wide twin-engine afterburners
    drawAfterburner(ctx, -8.5, 23, 6.4, burnerLen * 1.05, afterburner, time, 0.3);
    drawAfterburner(ctx, 8.5, 23, 6.4, burnerLen * 1.05, afterburner, time, 2.1);

    const bodyGrad = ctx.createLinearGradient(-30, 0, 30, 0);
    bodyGrad.addColorStop(0, secondary);
    bodyGrad.addColorStop(0.45, primary);
    bodyGrad.addColorStop(1, secondary);

    // Swept main wings
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(29, 10);
    ctx.lineTo(28, 17);
    ctx.lineTo(13, 15);
    ctx.lineTo(-13, 15);
    ctx.lineTo(-28, 17);
    ctx.lineTo(-29, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // All-moving horizontal stabilators
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(10, 15);
    ctx.lineTo(21, 23);
    ctx.lineTo(19, 26);
    ctx.lineTo(10, 23);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-10, 15);
    ctx.lineTo(-21, 23);
    ctx.lineTo(-19, 26);
    ctx.lineTo(-10, 23);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wide blended fuselage + sting tail
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(0, -32);
    ctx.lineTo(5, -18);
    ctx.lineTo(13, -7);
    ctx.lineTo(13, 22);
    ctx.lineTo(4, 22);
    ctx.lineTo(0, 28);
    ctx.lineTo(-4, 22);
    ctx.lineTo(-13, 22);
    ctx.lineTo(-13, -7);
    ctx.lineTo(-5, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Digital splinter camo blocks
    ctx.fillStyle = '#0F172A';
    ctx.globalAlpha = cloakAlpha * 0.25;
    ctx.beginPath();
    ctx.moveTo(-19, 4);
    ctx.lineTo(-8, 1);
    ctx.lineTo(-10, 13);
    ctx.lineTo(-22, 12);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(9, -2);
    ctx.lineTo(17, 5);
    ctx.lineTo(11, 14);
    ctx.lineTo(5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = cloakAlpha;

    // Crimson tactical wing marks
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-21, 9);
    ctx.lineTo(-15, 9);
    ctx.lineTo(-17, 13);
    ctx.lineTo(-23, 13);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(21, 9);
    ctx.lineTo(15, 9);
    ctx.lineTo(17, 13);
    ctx.lineTo(23, 13);
    ctx.closePath();
    ctx.fill();

    // Twin engine pods & nozzles
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-11.5, 19, 6, 5);
    ctx.fillRect(5.5, 19, 6, 5);

    // Bubble-stealth canopy
    const cGrad = ctx.createLinearGradient(0, -19, 0, -2);
    cGrad.addColorStop(0, '#E0F2FE');
    cGrad.addColorStop(0.55, canopy);
    cGrad.addColorStop(1, '#1E3A8A');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.ellipse(0, -11, 3.2, 8.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Canted vertical fins
    ctx.fillStyle = '#334155';
    ctx.fillRect(-11, 10, 2.6, 12);
    ctx.fillRect(8.4, 10, 2.6, 12);
  } else if (jetId === 'f16') {
    // Single roaring engine
    drawAfterburner(ctx, 0, 23, 7.6, burnerLen * 1.15, afterburner, time, 0.7);

    const bodyGrad = ctx.createLinearGradient(-22, 0, 22, 0);
    bodyGrad.addColorStop(0, secondary);
    bodyGrad.addColorStop(0.5, primary);
    bodyGrad.addColorStop(1, secondary);

    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1.2;

    // Wingtip Sidewinder rails
    ctx.fillStyle = accent;
    ctx.fillRect(-24.5, 4, 2.2, 13);
    ctx.fillRect(22.3, 4, 2.2, 13);

    // Swept Falcon wings
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(23, 9);
    ctx.lineTo(23, 14.5);
    ctx.lineTo(7, 13.5);
    ctx.lineTo(-7, 13.5);
    ctx.lineTo(-23, 14.5);
    ctx.lineTo(-23, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Horizontal tailplanes
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(4, 15);
    ctx.lineTo(13, 21);
    ctx.lineTo(12, 24.5);
    ctx.lineTo(3, 22.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-4, 15);
    ctx.lineTo(-13, 21);
    ctx.lineTo(-12, 24.5);
    ctx.lineTo(-3, 22.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sleek single-engine fuselage + LERX strakes
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(0, -31);
    ctx.lineTo(4.2, -16);
    ctx.lineTo(6.8, -5);
    ctx.lineTo(6.2, 22);
    ctx.lineTo(-6.2, 22);
    ctx.lineTo(-6.8, -5);
    ctx.lineTo(-4.2, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pitot probe on nose
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -31);
    ctx.lineTo(0, -36);
    ctx.stroke();

    // Accent racing stripe
    ctx.fillStyle = accent;
    ctx.fillRect(-16, 10, 4.5, 2.2);
    ctx.fillRect(11.5, 10, 4.5, 2.2);

    // Exhaust nozzle
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(-4.2, 20);
    ctx.lineTo(4.2, 20);
    ctx.lineTo(3.5, 24.5);
    ctx.lineTo(-3.5, 24.5);
    ctx.closePath();
    ctx.fill();

    // Single bubble canopy
    const cGrad = ctx.createLinearGradient(0, -20, 0, -3);
    cGrad.addColorStop(0, '#E0F2FE');
    cGrad.addColorStop(0.5, canopy);
    cGrad.addColorStop(1, '#0C4A6E');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.ellipse(0, -11.5, 3.0, 8.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Center vertical tail fin
    ctx.fillStyle = '#475569';
    ctx.fillRect(-1.2, 10, 2.4, 13);
  } else {
    // Eurofighter Typhoon (Delta + Forward Canards)
    drawAfterburner(ctx, -4.4, 23, 5.4, burnerLen, afterburner, time, 0.2);
    drawAfterburner(ctx, 4.4, 23, 5.4, burnerLen, afterburner, time, 1.9);

    const bodyGrad = ctx.createLinearGradient(-28, 0, 28, 0);
    bodyGrad.addColorStop(0, secondary);
    bodyGrad.addColorStop(0.5, primary);
    bodyGrad.addColorStop(1, secondary);

    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 1.2;

    // Iconic forward canards
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(-3.5, -19);
    ctx.lineTo(-12.5, -13);
    ctx.lineTo(-11.5, -10.5);
    ctx.lineTo(-4, -12.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(3.5, -19);
    ctx.lineTo(12.5, -13);
    ctx.lineTo(11.5, -10.5);
    ctx.lineTo(4, -12.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Large cropped delta wing
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(27.5, 13);
    ctx.lineTo(26.5, 18.5);
    ctx.lineTo(6.5, 19);
    ctx.lineTo(-6.5, 19);
    ctx.lineTo(-26.5, 18.5);
    ctx.lineTo(-27.5, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wingtip electronic pods
    ctx.fillStyle = '#3F3F46';
    ctx.fillRect(-28, 11, 2.2, 10);
    ctx.fillRect(25.8, 11, 2.2, 10);

    // Center slender fuselage
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(4.2, -16);
    ctx.lineTo(7.4, -3);
    ctx.lineTo(7.5, 22);
    ctx.lineTo(-7.5, 22);
    ctx.lineTo(-7.4, -3);
    ctx.lineTo(-4.2, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Emerald RAF squadron trim
    ctx.fillStyle = accent;
    ctx.fillRect(-19, 14.5, 5.5, 2.4);
    ctx.fillRect(13.5, 14.5, 5.5, 2.4);

    // Twin nozzles
    ctx.fillStyle = '#09090B';
    ctx.fillRect(-6.8, 20, 4.6, 4.2);
    ctx.fillRect(2.2, 20, 4.6, 4.2);

    // Canopy
    const cGrad = ctx.createLinearGradient(0, -19, 0, -2);
    cGrad.addColorStop(0, '#CFFAFE');
    cGrad.addColorStop(0.55, canopy);
    cGrad.addColorStop(1, '#164E63');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.ellipse(0, -10.5, 3.0, 8.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Tall central fin
    ctx.fillStyle = '#3F3F46';
    ctx.fillRect(-1.3, 8, 2.6, 15);
  }

  // Subtle wingtip specular highlight
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(-1.2, -14, 1.1, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tiny center hitbox indicator (glowing cockpit dot for precision shmup dodging)
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(0, 0, 2.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawJetSilhouetteOnly(ctx: CanvasRenderingContext2D, jetId: JetId) {
  ctx.beginPath();
  if (jetId === 'f22') {
    ctx.moveTo(0, -31);
    ctx.lineTo(10, -8);
    ctx.lineTo(27, 11);
    ctx.lineTo(26, 17);
    ctx.lineTo(11, 14);
    ctx.lineTo(19, 24);
    ctx.lineTo(6, 22);
    ctx.lineTo(0, 20);
    ctx.lineTo(-6, 22);
    ctx.lineTo(-19, 24);
    ctx.lineTo(-11, 14);
    ctx.lineTo(-26, 17);
    ctx.lineTo(-27, 11);
    ctx.lineTo(-10, -8);
  } else if (jetId === 'su57') {
    ctx.moveTo(0, -32);
    ctx.lineTo(12, -8);
    ctx.lineTo(29, 10);
    ctx.lineTo(28, 17);
    ctx.lineTo(13, 15);
    ctx.lineTo(21, 23);
    ctx.lineTo(10, 23);
    ctx.lineTo(0, 28);
    ctx.lineTo(-10, 23);
    ctx.lineTo(-21, 23);
    ctx.lineTo(-13, 15);
    ctx.lineTo(-28, 17);
    ctx.lineTo(-29, 10);
    ctx.lineTo(-12, -8);
  } else if (jetId === 'f16') {
    ctx.moveTo(0, -31);
    ctx.lineTo(7, -6);
    ctx.lineTo(23, 9);
    ctx.lineTo(23, 14.5);
    ctx.lineTo(6, 14);
    ctx.lineTo(13, 21);
    ctx.lineTo(4, 23);
    ctx.lineTo(-4, 23);
    ctx.lineTo(-13, 21);
    ctx.lineTo(-6, 14);
    ctx.lineTo(-23, 14.5);
    ctx.lineTo(-23, 9);
    ctx.lineTo(-7, -6);
  } else {
    ctx.moveTo(0, -30);
    ctx.lineTo(12, -13);
    ctx.lineTo(8, -6);
    ctx.lineTo(27.5, 13);
    ctx.lineTo(26.5, 18.5);
    ctx.lineTo(7, 22);
    ctx.lineTo(-7, 22);
    ctx.lineTo(-26.5, 18.5);
    ctx.lineTo(-27.5, 13);
    ctx.lineTo(-8, -6);
    ctx.lineTo(-12, -13);
  }
  ctx.closePath();
  ctx.fill();
}

export function drawWingmanDrone(
  ctx: CanvasRenderingContext2D,
  jetId: JetId,
  x: number,
  y: number,
  time: number
) {
  const spec = JETS[jetId];
  ctx.save();
  ctx.translate(x, y);
  // Mini stealth UCAV drone
  drawAfterburner(ctx, 0, 9, 3.2, 8 + Math.sin(time * 40) * 2, spec.colors.afterburner, time);
  ctx.fillStyle = spec.colors.primary;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(12, 7);
  ctx.lineTo(5, 9);
  ctx.lineTo(0, 6);
  ctx.lineTo(-5, 9);
  ctx.lineTo(-12, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = spec.colors.accent;
  ctx.beginPath();
  ctx.arc(0, -1, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export type EnemyKind = 'drone' | 'interceptor' | 'gunship' | 'bomber_sm' | 'carrier' | 'boat';

export function drawEnemy(
  ctx: CanvasRenderingContext2D,
  kind: EnemyKind,
  x: number,
  y: number,
  angle: number,
  time: number,
  flash: number,
  hpRatio: number
) {
  // Shadow for air units
  if (kind !== 'boat') {
    ctx.save();
    ctx.translate(x + 16, y + 20);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(2,6,23,0.28)';
    ctx.beginPath();
    if (kind === 'gunship') {
      ctx.ellipse(0, 0, 26, 22, 0, 0, Math.PI * 2);
    } else if (kind === 'bomber_sm' || kind === 'carrier') {
      ctx.ellipse(0, 0, 28, 18, 0, 0, Math.PI * 2);
    } else {
      ctx.ellipse(0, 0, 14, 14, 0, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  if (kind === 'drone') {
    // Sleek red-tipped delta combat drone pointing down
    ctx.fillStyle = flash > 0 ? '#FFFFFF' : '#334155';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 15);
    ctx.lineTo(14, -7);
    ctx.lineTo(5, -11);
    ctx.lineTo(0, -7);
    ctx.lineTo(-5, -11);
    ctx.lineTo(-14, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(0, 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'interceptor') {
    // Enemy twin-tail swept fighter pointing down
    ctx.fillStyle = flash > 0 ? '#FFFFFF' : '#475569';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 20);
    ctx.lineTo(6, 5);
    ctx.lineTo(19, -4);
    ctx.lineTo(18, -10);
    ctx.lineTo(7, -8);
    ctx.lineTo(10, -18);
    ctx.lineTo(3, -15);
    ctx.lineTo(-3, -15);
    ctx.lineTo(-10, -18);
    ctx.lineTo(-7, -8);
    ctx.lineTo(-18, -10);
    ctx.lineTo(-19, -4);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Red tactical stripes
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(-15, -7, 4, 2.4);
    ctx.fillRect(11, -7, 4, 2.4);

    // Tinted canopy
    ctx.fillStyle = '#FCA5A5';
    ctx.beginPath();
    ctx.ellipse(0, 6, 2.4, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'gunship') {
    // Heavy twin-rotor attack gunship
    ctx.fillStyle = flash > 0 ? '#FFFFFF' : '#3F4A3C';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.5;

    // Stub wings
    ctx.beginPath();
    ctx.moveTo(-34, -4);
    ctx.lineTo(34, -4);
    ctx.lineTo(30, 8);
    ctx.lineTo(-30, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Armored hull
    ctx.fillStyle = flash > 0 ? '#FFFFFF' : '#576452';
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Red stripe
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-26, 0, 8, 3);
    ctx.fillRect(18, 0, 8, 3);

    // Cockpit
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.ellipse(0, 11, 5.5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Twin spinning rotors
    [-22, 22].forEach((rx, idx) => {
      ctx.save();
      ctx.translate(rx, 2);
      ctx.rotate(time * (idx === 0 ? 18 : -18));
      ctx.strokeStyle = 'rgba(226,232,240,0.45)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(16, 0);
      ctx.moveTo(0, -16);
      ctx.lineTo(0, 16);
      ctx.stroke();
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  } else if (kind === 'bomber_sm') {
    // Medium twin-engine enemy bomber
    ctx.fillStyle = flash > 0 ? '#FFFFFF' : '#52525B';
    ctx.strokeStyle = '#09090B';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 22);
    ctx.lineTo(9, 6);
    ctx.lineTo(36, -6);
    ctx.lineTo(34, -14);
    ctx.lineTo(10, -12);
    ctx.lineTo(14, -22);
    ctx.lineTo(-14, -22);
    ctx.lineTo(-10, -12);
    ctx.lineTo(-34, -14);
    ctx.lineTo(-36, -6);
    ctx.lineTo(-9, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#B91C1C';
    ctx.fillRect(-26, -10, 7, 3);
    ctx.fillRect(19, -10, 7, 3);

    ctx.fillStyle = '#18181B';
    ctx.fillRect(-19, -11, 5, 10);
    ctx.fillRect(14, -11, 5, 10);
    ctx.fillStyle = '#FCD34D';
    ctx.beginPath();
    ctx.ellipse(0, 11, 4.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'carrier') {
    // Gold/amber supply transport chopper (drops powerups!)
    ctx.fillStyle = flash > 0 ? '#FFFFFF' : '#D97706';
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-13, -18, 26, 36, 9);
    ctx.fill();
    ctx.stroke();

    // High-vis supply stripes
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(-12, -5, 24, 5);
    ctx.fillRect(-12, 4, 24, 3);

    // Rotor disc
    ctx.save();
    ctx.rotate(time * 16);
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.lineTo(26, 0);
    ctx.moveTo(0, -26);
    ctx.lineTo(0, 26);
    ctx.stroke();
    ctx.restore();
  } else if (kind === 'boat') {
    // Naval missile frigate with wake
    ctx.fillStyle = 'rgba(226,232,240,0.35)';
    ctx.beginPath();
    ctx.moveTo(-12, -26);
    ctx.lineTo(-18, -50);
    ctx.lineTo(18, -50);
    ctx.lineTo(12, -26);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = flash > 0 ? '#FFFFFF' : '#334155';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 28);
    ctx.lineTo(11, 10);
    ctx.lineTo(12, -24);
    ctx.lineTo(-12, -24);
    ctx.lineTo(-11, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Superstructure & missile turret
    ctx.fillStyle = '#64748B';
    ctx.fillRect(-7, -14, 14, 18);
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(0, 10, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mini HP bar for tough non-drone enemies when damaged
  if (kind !== 'drone' && hpRatio < 0.99 && hpRatio > 0) {
    ctx.rotate(-angle);
    const bw = kind === 'gunship' || kind === 'bomber_sm' ? 42 : 26;
    const by = kind === 'boat' ? -34 : -26;
    ctx.fillStyle = 'rgba(15,23,42,0.7)';
    ctx.fillRect(-bw / 2, by, bw, 4);
    ctx.fillStyle = hpRatio > 0.45 ? '#F59E0B' : '#EF4444';
    ctx.fillRect(-bw / 2 + 0.5, by + 0.5, (bw - 1) * hpRatio, 3);
  }

  ctx.restore();
}

export interface BossDrawPart {
  id: string;
  ox: number;
  oy: number;
  alive: boolean;
  hpRatio: number;
  flash: number;
}

export function drawBoss(
  ctx: CanvasRenderingContext2D,
  bossId: BossId,
  x: number,
  y: number,
  time: number,
  phase: number,
  flash: number,
  cloakAlpha: number, // for B-2
  wingSweep: number, // 0..1 for Tu-160
  parts: BossDrawPart[],
  scale = 1
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Drop shadow offset
  ctx.save();
  ctx.translate(32, 42);
  ctx.globalAlpha = 0.32 * cloakAlpha;
  ctx.fillStyle = '#020617';
  if (bossId === 'b52') {
    ctx.beginPath();
    ctx.moveTo(0, 76);
    ctx.lineTo(24, 16);
    ctx.lineTo(188, -42);
    ctx.lineTo(182, -62);
    ctx.lineTo(20, -24);
    ctx.lineTo(64, -76);
    ctx.lineTo(54, -84);
    ctx.lineTo(0, -68);
    ctx.lineTo(-54, -84);
    ctx.lineTo(-64, -76);
    ctx.lineTo(-20, -24);
    ctx.lineTo(-182, -62);
    ctx.lineTo(-188, -42);
    ctx.lineTo(-24, 16);
    ctx.closePath();
    ctx.fill();
  } else if (bossId === 'b2') {
    ctx.beginPath();
    ctx.moveTo(0, 56);
    ctx.lineTo(164, -46);
    ctx.lineTo(100, -48);
    ctx.lineTo(64, -22);
    ctx.lineTo(0, -52);
    ctx.lineTo(-64, -22);
    ctx.lineTo(-100, -48);
    ctx.lineTo(-164, -46);
    ctx.closePath();
    ctx.fill();
  } else {
    const tipX = 176 - wingSweep * 62;
    const tipY = -30 - wingSweep * 44;
    ctx.beginPath();
    ctx.moveTo(0, 82);
    ctx.lineTo(22, 10);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(tipX - 18, tipY - 16);
    ctx.lineTo(20, -28);
    ctx.lineTo(60, -70);
    ctx.lineTo(0, -58);
    ctx.lineTo(-60, -70);
    ctx.lineTo(-20, -28);
    ctx.lineTo(-tipX + 18, tipY - 16);
    ctx.lineTo(-tipX, tipY);
    ctx.lineTo(-22, 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.globalAlpha = cloakAlpha;

  if (bossId === 'b52') {
    drawB52(ctx, time, phase, flash, parts);
  } else if (bossId === 'b2') {
    drawB2(ctx, time, phase, flash);
  } else {
    drawTu160(ctx, time, phase, flash, wingSweep, parts);
  }

  ctx.restore();
}

function drawB52(
  ctx: CanvasRenderingContext2D,
  time: number,
  phase: number,
  flash: number,
  parts: BossDrawPart[]
) {
  const hullGrad = ctx.createLinearGradient(-180, 0, 180, 0);
  hullGrad.addColorStop(0, flash > 0 ? '#FFFFFF' : '#3E4852');
  hullGrad.addColorStop(0.5, flash > 0 ? '#FFFFFF' : '#64707C');
  hullGrad.addColorStop(1, flash > 0 ? '#FFFFFF' : '#3E4852');

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2;

  // Massive swept wings
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.lineTo(186, -42);
  ctx.lineTo(180, -60);
  ctx.lineTo(16, -24);
  ctx.lineTo(-16, -24);
  ctx.lineTo(-180, -60);
  ctx.lineTo(-186, -42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wingtip external fuel tanks
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.roundRect(-162, -56, 10, 32, 5);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(152, -56, 10, 32, 5);
  ctx.fill();
  ctx.stroke();

  // Huge tailplane
  ctx.fillStyle = flash > 0 ? '#FFFFFF' : '#4B5563';
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.lineTo(62, -80);
  ctx.lineTo(54, -92);
  ctx.lineTo(0, -76);
  ctx.lineTo(-54, -92);
  ctx.lineTo(-62, -80);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Long cylindrical Stratofortress fuselage
  const fuseGrad = ctx.createLinearGradient(-20, 0, 20, 0);
  fuseGrad.addColorStop(0, flash > 0 ? '#FFFFFF' : '#374151');
  fuseGrad.addColorStop(0.5, flash > 0 ? '#FFFFFF' : '#717F8C');
  fuseGrad.addColorStop(1, flash > 0 ? '#FFFFFF' : '#374151');
  ctx.fillStyle = fuseGrad;
  ctx.beginPath();
  ctx.moveTo(0, 74);
  ctx.quadraticCurveTo(16, 62, 16, 36);
  ctx.lineTo(15, -72);
  ctx.lineTo(0, -88);
  ctx.lineTo(-15, -72);
  ctx.lineTo(-16, 36);
  ctx.quadraticCurveTo(-16, 62, 0, 74);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Panel lines & markings
  ctx.strokeStyle = 'rgba(15,23,42,0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-16, 18);
  ctx.lineTo(16, 18);
  ctx.moveTo(-15, -16);
  ctx.lineTo(15, -16);
  ctx.moveTo(-15, -48);
  ctx.lineTo(15, -48);
  ctx.moveTo(-140, -44);
  ctx.lineTo(-20, -14);
  ctx.moveTo(140, -44);
  ctx.lineTo(20, -14);
  ctx.stroke();

  // Squadron warning bands
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-130, -42, 14, 5);
  ctx.fillRect(116, -42, 14, 5);
  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.arc(0, -2, 6.5, 0, Math.PI * 2);
  ctx.fill();

  // Cockpit slit windows
  ctx.fillStyle = phase >= 2 ? '#EF4444' : '#38BDF8';
  ctx.beginPath();
  ctx.moveTo(-9, 44);
  ctx.lineTo(-2, 49);
  ctx.lineTo(-2, 45);
  ctx.lineTo(-8, 41);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(9, 44);
  ctx.lineTo(2, 49);
  ctx.lineTo(2, 45);
  ctx.lineTo(8, 41);
  ctx.closePath();
  ctx.fill();

  // Dorsal vertical fin ridge
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(-3, -86, 6, 42);

  // Destructible twin-engine pods (4 pods = 8 engines!)
  for (const p of parts) {
    ctx.save();
    ctx.translate(p.ox, p.oy);
    if (p.alive) {
      // Glowing jet exhaust pointing upward (rear of bomber)
      drawAfterburner(ctx, -5, -24, 4.5, 14 + Math.sin(time * 36 + p.ox) * 3, '#FB923C', time);
      drawAfterburner(ctx, 5, -24, 4.5, 14 + Math.cos(time * 36 + p.ox) * 3, '#FB923C', time);

      ctx.fillStyle = p.flash > 0 ? '#FFFFFF' : '#334155';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-13, -16, 26, 30, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-9, 8, 6, 6);
      ctx.fillRect(3, 8, 6, 6);

      // Pod turret glow
      ctx.fillStyle = p.hpRatio < 0.45 ? '#EF4444' : '#F59E0B';
      ctx.beginPath();
      ctx.arc(0, -1, 4, 0, Math.PI * 2);
      ctx.fill();

      // Mini pod HP bar
      ctx.fillStyle = 'rgba(15,23,42,0.8)';
      ctx.fillRect(-14, 18, 28, 3.5);
      ctx.fillStyle = p.hpRatio > 0.4 ? '#F59E0B' : '#EF4444';
      ctx.fillRect(-13.5, 18.5, 27 * p.hpRatio, 2.5);
    } else {
      // Charred destroyed nacelle socket
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#451A03';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawB2(
  ctx: CanvasRenderingContext2D,
  time: number,
  phase: number,
  flash: number
) {
  ctx.strokeStyle = phase >= 2 ? '#F59E0B' : '#475569';
  ctx.lineWidth = 1.8;

  const wingGrad = ctx.createLinearGradient(-164, -40, 164, 40);
  if (flash > 0) {
    wingGrad.addColorStop(0, '#FFFFFF');
    wingGrad.addColorStop(1, '#CBD5E1');
  } else {
    wingGrad.addColorStop(0, '#0F172A');
    wingGrad.addColorStop(0.32, '#1E293B');
    wingGrad.addColorStop(0.5, '#334155');
    wingGrad.addColorStop(0.68, '#1E293B');
    wingGrad.addColorStop(1, '#0F172A');
  }

  // Iconic serrated flying wing W-profile
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(0, 56); // sharp nose
  ctx.lineTo(166, -40); // right wingtip
  ctx.lineTo(152, -52);
  ctx.lineTo(116, -24);
  ctx.lineTo(74, -50);
  ctx.lineTo(34, -22);
  ctx.lineTo(0, -48);
  ctx.lineTo(-34, -22);
  ctx.lineTo(-74, -50);
  ctx.lineTo(-116, -24);
  ctx.lineTo(-152, -52);
  ctx.lineTo(-166, -40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Faceted RAM stealth shading ridges
  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, 56);
  ctx.lineTo(0, -48);
  ctx.moveTo(0, 26);
  ctx.lineTo(116, -24);
  ctx.moveTo(0, 26);
  ctx.lineTo(-116, -24);
  ctx.moveTo(0, 0);
  ctx.lineTo(74, -50);
  ctx.moveTo(0, 0);
  ctx.lineTo(-74, -50);
  ctx.stroke();

  // Recessed dorsal engine intakes
  ctx.fillStyle = '#020617';
  ctx.beginPath();
  ctx.moveTo(-48, 8);
  ctx.lineTo(-22, 16);
  ctx.lineTo(-26, -12);
  ctx.lineTo(-50, -16);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(48, 8);
  ctx.lineTo(22, 16);
  ctx.lineTo(26, -12);
  ctx.lineTo(50, -16);
  ctx.closePath();
  ctx.fill();

  // Recessed stealth exhaust heat glow
  const glow = 0.55 + 0.35 * Math.sin(time * 24);
  ctx.fillStyle = `rgba(56, 189, 248, ${glow * 0.6})`;
  ctx.fillRect(-44, -22, 16, 4);
  ctx.fillRect(28, -22, 16, 4);

  // Opening ventral payload bays in phase 2
  if (phase >= 2) {
    ctx.fillStyle = '#450A0A';
    ctx.fillRect(-20, -6, 14, 24);
    ctx.fillRect(6, -6, 14, 24);
    ctx.fillStyle = `rgba(239, 68, 68, ${0.65 + 0.3 * Math.sin(time * 16)})`;
    ctx.beginPath();
    ctx.arc(-13, 6, 4.5, 0, Math.PI * 2);
    ctx.arc(13, 6, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faceted stealth cockpit slits
  ctx.fillStyle = phase >= 2 ? '#EF4444' : '#93C5FD';
  ctx.beginPath();
  ctx.moveTo(-14, 24);
  ctx.lineTo(-2, 34);
  ctx.lineTo(-2, 27);
  ctx.lineTo(-10, 20);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, 24);
  ctx.lineTo(2, 34);
  ctx.lineTo(2, 27);
  ctx.lineTo(10, 20);
  ctx.closePath();
  ctx.fill();

  // Thin leading-edge warning chevrons
  ctx.strokeStyle = phase >= 2 ? 'rgba(239,68,68,0.65)' : 'rgba(56,189,248,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-152, -32);
  ctx.lineTo(0, 52);
  ctx.lineTo(152, -32);
  ctx.stroke();
}

function drawTu160(
  ctx: CanvasRenderingContext2D,
  time: number,
  phase: number,
  flash: number,
  wingSweep: number, // 0 = extended wide, 1 = supersonic delta swept back
  parts: BossDrawPart[]
) {
  const tipX = 178 - wingSweep * 66;
  const tipY = -28 - wingSweep * 48;

  const whiteGrad = ctx.createLinearGradient(-170, 0, 170, 0);
  whiteGrad.addColorStop(0, flash > 0 ? '#FFFFFF' : '#CBD5E1');
  whiteGrad.addColorStop(0.5, flash > 0 ? '#FFFFFF' : '#F8FAFC');
  whiteGrad.addColorStop(1, flash > 0 ? '#FFFFFF' : '#CBD5E1');

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.9;

  // Variable-sweep "White Swan" main wings
  ctx.fillStyle = whiteGrad;
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(tipX - 18, tipY - 17);
  ctx.lineTo(18, -28);
  ctx.lineTo(-18, -28);
  ctx.lineTo(-tipX + 18, tipY - 17);
  ctx.lineTo(-tipX, tipY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Red tactical wingtip trim
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.moveTo(tipX - 10, tipY - 4);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(tipX - 18, tipY - 17);
  ctx.lineTo(tipX - 24, tipY - 12);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-tipX + 10, tipY - 4);
  ctx.lineTo(-tipX, tipY);
  ctx.lineTo(-tipX + 18, tipY - 17);
  ctx.lineTo(-tipX + 24, tipY - 12);
  ctx.closePath();
  ctx.fill();

  // Swept horizontal tailplane
  ctx.fillStyle = flash > 0 ? '#FFFFFF' : '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.lineTo(62, -74);
  ctx.lineTo(54, -86);
  ctx.lineTo(0, -70);
  ctx.lineTo(-54, -86);
  ctx.lineTo(-62, -74);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Supersonic blended fuselage + needle nosecone
  ctx.fillStyle = whiteGrad;
  ctx.beginPath();
  ctx.moveTo(0, 88); // needle nose
  ctx.lineTo(6, 62);
  ctx.lineTo(16, 36);
  ctx.lineTo(18, -22);
  ctx.lineTo(15, -78);
  ctx.lineTo(0, -86);
  ctx.lineTo(-15, -78);
  ctx.lineTo(-18, -22);
  ctx.lineTo(-16, 36);
  ctx.lineTo(-6, 62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wing glove fairing lines
  ctx.strokeStyle = 'rgba(15,23,42,0.4)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-18, 12);
  ctx.lineTo(-34, -22);
  ctx.moveTo(18, 12);
  ctx.lineTo(34, -22);
  ctx.stroke();

  // Dorsal spine & tail fin stripe
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.moveTo(0, -44);
  ctx.lineTo(3.5, -84);
  ctx.lineTo(-3.5, -84);
  ctx.closePath();
  ctx.fill();

  // Center cruise-missile rotary bay glow
  ctx.fillStyle = phase >= 2 ? '#EF4444' : '#F59E0B';
  ctx.beginPath();
  ctx.arc(0, 2, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, 2, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Nosecone dielectric tip
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(0, 88);
  ctx.lineTo(4.2, 68);
  ctx.lineTo(-4.2, 68);
  ctx.closePath();
  ctx.fill();

  // Swept cockpit glass
  ctx.fillStyle = phase >= 3 ? '#EF4444' : '#0284C7';
  ctx.beginPath();
  ctx.moveTo(-8, 48);
  ctx.lineTo(-1.5, 55);
  ctx.lineTo(-1.5, 48);
  ctx.lineTo(-7, 43);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(8, 48);
  ctx.lineTo(1.5, 55);
  ctx.lineTo(1.5, 48);
  ctx.lineTo(7, 43);
  ctx.closePath();
  ctx.fill();

  // Destructible twin supersonic engine pods (left & right nacelles)
  for (const p of parts) {
    ctx.save();
    ctx.translate(p.ox, p.oy);
    if (p.alive) {
      const len = 18 + wingSweep * 24;
      drawAfterburner(ctx, -6, -24, 6.2, len + Math.sin(time * 42 + p.ox) * 4, '#38BDF8', time);
      drawAfterburner(ctx, 6, -24, 6.2, len + Math.cos(time * 42 + p.ox) * 4, '#38BDF8', time);

      ctx.fillStyle = p.flash > 0 ? '#FFFFFF' : '#94A3B8';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-15, -18, 30, 38, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-10, 12, 8, 8);
      ctx.fillRect(2, 12, 8, 8);

      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-14, -4, 28, 3.5);

      ctx.fillStyle = 'rgba(15,23,42,0.8)';
      ctx.fillRect(-15, 23, 30, 3.5);
      ctx.fillStyle = p.hpRatio > 0.4 ? '#F59E0B' : '#EF4444';
      ctx.fillRect(-14.5, 23.5, 29 * p.hpRatio, 2.5);
    } else {
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7C2D12';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
