import type { StickerKind } from '../types';

/**
 * Draws crisp coquette / pet / vintage / food vector stickers centered at (0, 0)
 * in a local coordinate space of roughly [-48..48] x [-48..48].
 * Used both for export rendering and HTML5 canvas preview chips so sticker art is never duplicated.
 */
export function drawStickerVector(
  ctx: CanvasRenderingContext2D,
  kind: StickerKind,
  radius = 44
): void {
  const s = radius / 44;
  ctx.save();
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (kind) {
    case 'satin-bow': {
      // Left & right ribbon loops
      ctx.fillStyle = '#8A2239';
      ctx.strokeStyle = '#4B101E';
      ctx.lineWidth = 2.2;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.bezierCurveTo(dir * 16, -24, dir * 38, -20, dir * 34, -2);
        ctx.bezierCurveTo(dir * 32, 14, dir * 12, 8, 0, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Hanging tails
        ctx.beginPath();
        ctx.moveTo(dir * 2, 4);
        ctx.lineTo(dir * 22, 30);
        ctx.lineTo(dir * 12, 26);
        ctx.lineTo(dir * 8, 34);
        ctx.lineTo(0, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Center knot
      ctx.fillStyle = '#B54B63';
      ctx.beginPath();
      ctx.roundRect(-7, -7, 14, 14, 5);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'pearl-heart': {
      ctx.fillStyle = '#6B1D2F';
      ctx.strokeStyle = '#FFFDF9';
      ctx.lineWidth = 3;
      drawHeartPath(ctx, 0, 4, 28);
      ctx.fill();
      ctx.stroke();
      // Pearls around rim
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const px = Math.cos(a) * 28;
        const py = Math.sin(a) * 26;
        ctx.fillStyle = '#FFF8F0';
        ctx.strokeStyle = '#D2BFA9';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'lace-doily': {
      ctx.fillStyle = '#FBF0F2';
      ctx.strokeStyle = '#C88D99';
      ctx.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 24, Math.sin(a) * 24, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9E3750';
      drawHeartPath(ctx, 0, 2, 13);
      ctx.fill();
      break;
    }

    case 'sparkle-stars': {
      ctx.fillStyle = '#C49A52';
      ctx.strokeStyle = '#6B1D2F';
      ctx.lineWidth = 1.6;
      drawFourPointStar(ctx, -6, -4, 18);
      ctx.fill();
      ctx.stroke();
      drawFourPointStar(ctx, 18, -18, 9);
      ctx.fill();
      drawFourPointStar(ctx, 16, 16, 11);
      ctx.fill();
      break;
    }

    case 'cherries': {
      ctx.strokeStyle = '#4B6B43';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-14, 10);
      ctx.quadraticCurveTo(-4, -18, 4, -28);
      ctx.quadraticCurveTo(10, -14, 16, 12);
      ctx.stroke();
      // Leaf
      ctx.fillStyle = '#688F59';
      ctx.beginPath();
      ctx.ellipse(12, -24, 10, 5, -0.4, 0, Math.PI * 2);
      ctx.fill();
      // Two cherries
      for (const [cx, cy] of [
        [-14, 16],
        [15, 18],
      ]) {
        ctx.fillStyle = '#8F1D34';
        ctx.strokeStyle = '#4B101E';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,245,245,0.75)';
        ctx.beginPath();
        ctx.arc(cx - 4, cy - 4, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'strawberry': {
      ctx.fillStyle = '#C4314B';
      ctx.strokeStyle = '#5E1122';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 30);
      ctx.bezierCurveTo(-24, 16, -24, -14, 0, -14);
      ctx.bezierCurveTo(24, -14, 24, 16, 0, 30);
      ctx.fill();
      ctx.stroke();
      // Seeds
      ctx.fillStyle = '#F7DEC1';
      for (const [sx, sy] of [
        [-7, -2],
        [6, -1],
        [0, 7],
        [-6, 14],
        [6, 15],
      ]) {
        ctx.beginPath();
        ctx.arc(sx, sy, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      // Calyx leaves
      ctx.fillStyle = '#5B8049';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.ellipse(i * 6, -16, 7, 4, i * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'coffee-cup': {
      ctx.fillStyle = '#FFF7EE';
      ctx.strokeStyle = '#5B3A29';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(16, 4, 9, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-18, -8, 34, 24, [3, 3, 14, 14]);
      ctx.fill();
      ctx.stroke();
      // Coffee top
      ctx.fillStyle = '#8C583A';
      ctx.beginPath();
      ctx.ellipse(-1, -8, 15, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Saucer
      ctx.fillStyle = '#F2E1CE';
      ctx.beginPath();
      ctx.ellipse(-1, 18, 24, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Mini heart latte art
      ctx.fillStyle = '#FFFDF9';
      drawHeartPath(ctx, -1, -7, 4);
      ctx.fill();
      break;
    }

    case 'cloud-paw': {
      // Cloud's fluffy white-grey Shih Tzu paw + pink ribbon
      drawPawPad(ctx, '#F9F7F4', '#9E9A96', '#F098A6');
      ctx.fillStyle = '#F07188';
      ctx.beginPath();
      ctx.arc(18, -22, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'penggay-paw': {
      // Penggay's black-tan dapple dachshund paw + burgundy pad
      drawPawPad(ctx, '#3A2E2B', '#C98A4B', '#B54B63');
      break;
    }

    case 'pressed-rose': {
      ctx.strokeStyle = '#5A7548';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(0, 32);
      ctx.stroke();
      ctx.fillStyle = '#6C8B56';
      ctx.beginPath();
      ctx.ellipse(-10, 14, 9, 4.5, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(10, 18, 9, 4.5, 0.5, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.fillStyle = i % 2 === 0 ? '#9E2B44' : '#B94D65';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 10, -14 + Math.sin(a) * 9, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#6B1D2F';
      ctx.beginPath();
      ctx.arc(0, -14, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'wax-seal': {
      ctx.fillStyle = '#6B1D2F';
      ctx.strokeStyle = '#450E1B';
      ctx.lineWidth = 2;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 19, Math.sin(a) * 19, 10, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#E2BA78';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#E2BA78';
      drawHeartPath(ctx, 0, 2, 10);
      ctx.fill();
      break;
    }

    case 'love-stamp': {
      ctx.fillStyle = '#FAF2E4';
      ctx.strokeStyle = '#7E2135';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-26, -22, 52, 44, 4);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.roundRect(-21, -17, 42, 34, 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#7E2135';
      drawHeartPath(ctx, 0, -2, 11);
      ctx.fill();
      ctx.font = '700 8px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('CLOUDNEST', 0, 14);
      break;
    }

    case 'butterfly': {
      ctx.fillStyle = '#D99BA8';
      ctx.strokeStyle = '#6B1D2F';
      ctx.lineWidth = 1.8;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(dir * 16, -8, 16, 12, dir * -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F3CFD7';
        ctx.beginPath();
        ctx.ellipse(dir * 12, 10, 11, 9, dir * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#D99BA8';
      }
      ctx.fillStyle = '#4B101E';
      ctx.beginPath();
      ctx.roundRect(-2.5, -16, 5, 32, 3);
      ctx.fill();
      break;
    }

    case 'date-night-tag': {
      ctx.fillStyle = '#6B1D2F';
      ctx.strokeStyle = '#DFB66F';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-34, -14, 68, 28, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFF8F0';
      ctx.font = 'italic 700 12px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('date night', 0, 1);
      break;
    }
  }

  ctx.restore();
}

function drawHeartPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.72);
  ctx.bezierCurveTo(cx - size * 1.1, cy - size * 0.1, cx - size * 0.55, cy - size * 0.95, cx, cy - size * 0.32);
  ctx.bezierCurveTo(cx + size * 0.55, cy - size * 0.95, cx + size * 1.1, cy - size * 0.1, cx, cy + size * 0.72);
  ctx.closePath();
}

function drawFourPointStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.34;
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawPawPad(
  ctx: CanvasRenderingContext2D,
  furColor: string,
  outlineColor: string,
  padColor: string
): void {
  ctx.fillStyle = furColor;
  ctx.strokeStyle = outlineColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 8, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const toes: Array<[number, number]> = [
    [-19, -12],
    [-7, -22],
    [7, -22],
    [19, -12],
  ];
  for (const [tx, ty] of toes) {
    ctx.fillStyle = furColor;
    ctx.beginPath();
    ctx.ellipse(tx, ty, 7, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = padColor;
    ctx.beginPath();
    ctx.ellipse(tx, ty, 4, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = padColor;
  ctx.beginPath();
  ctx.ellipse(0, 10, 12, 10, 0, 0, Math.PI * 2);
  ctx.fill();
}
