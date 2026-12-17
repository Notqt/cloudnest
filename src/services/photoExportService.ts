import { POLAROID_FILTERS, POLAROID_TEMPLATES } from '../data/templates';
import type {
  DrawStroke,
  PhotoAdjustments,
  PlacedSticker,
  PolaroidFilterId,
  PolaroidTemplateId,
} from '../types';
import { drawStickerVector } from './stickerRenderer';

export const DEFAULT_ADJUSTMENTS: PhotoAdjustments = {
  brightness: 0,
  contrast: 0,
  exposure: 0,
  warmth: 0,
  saturation: 0,
  sharpness: 0,
  rotationDeg: 0,
  flipH: false,
  flipV: false,
  aspectRatio: 'original',
};

export interface RenderPhotoOptions {
  rawDataUrl: string;
  mode: 'regular' | 'polaroid';
  adjustments: PhotoAdjustments;
  polaroidTemplate: PolaroidTemplateId;
  polaroidFilter: PolaroidFilterId;
  caption: string;
  dateStamp: string;
  strokes: DrawStroke[];
  stickers: PlacedSticker[];
  textOverlay?: { text: string; color: string };
  maxOutputDim?: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function getTargetAspect(
  ratio: PhotoAdjustments['aspectRatio'],
  w: number,
  h: number
): number {
  switch (ratio) {
    case '1:1':
      return 1;
    case '4:3':
      return 4 / 3;
    case '3:4':
      return 3 / 4;
    case '16:9':
      return 16 / 9;
    default:
      return w / Math.max(1, h);
  }
}

export async function renderEditedPhoto(opts: RenderPhotoOptions): Promise<string> {
  const img = await loadImage(opts.rawDataUrl);
  const rot = ((opts.adjustments.rotationDeg % 360) + 360) % 360;
  const swapped = rot === 90 || rot === 270;
  const srcW = swapped ? img.height : img.width;
  const srcH = swapped ? img.width : img.height;

  // For Polaroid mode, default image well is classic square/4:4.2 if aspect is original
  const desiredAspect =
    opts.mode === 'polaroid' && opts.adjustments.aspectRatio === 'original'
      ? 1
      : getTargetAspect(opts.adjustments.aspectRatio, srcW, srcH);

  let cropW = srcW;
  let cropH = srcH;
  if (srcW / srcH > desiredAspect) {
    cropW = Math.round(srcH * desiredAspect);
  } else {
    cropH = Math.round(srcW / desiredAspect);
  }

  const maxDim = opts.maxOutputDim ?? 1280;
  const scale = Math.min(1, maxDim / Math.max(cropW, cropH));
  const imgOutW = Math.max(200, Math.round(cropW * scale));
  const imgOutH = Math.max(200, Math.round(cropH * scale));

  // Step 1: Render transformed & manually adjusted photo into an offscreen image canvas
  const imgCanvas = document.createElement('canvas');
  imgCanvas.width = imgOutW;
  imgCanvas.height = imgOutH;
  const ictx = imgCanvas.getContext('2d')!;

  const b = 100 + opts.adjustments.brightness * 0.9 + opts.adjustments.exposure * 0.7;
  const c = 100 + opts.adjustments.contrast * 0.9;
  const s = 100 + opts.adjustments.saturation * 1.1;
  const manualFilter = `brightness(${Math.max(40, b)}%) contrast(${Math.max(50, c)}%) saturate(${Math.max(0, s)}%)`;

  // IMPORTANT: Regular photos NEVER get forced filters; Polaroid photos ONLY get selected Polaroid filter
  const polFilterMeta =
    opts.mode === 'polaroid'
      ? POLAROID_FILTERS.find((f) => f.id === opts.polaroidFilter)
      : undefined;
  const combinedFilter =
    polFilterMeta && polFilterMeta.cssFilter !== 'none'
      ? `${manualFilter} ${polFilterMeta.cssFilter}`
      : manualFilter;

  ictx.save();
  ictx.filter = combinedFilter;
  ictx.translate(imgOutW / 2, imgOutH / 2);
  if (opts.adjustments.flipH) ictx.scale(-1, 1);
  if (opts.adjustments.flipV) ictx.scale(1, -1);
  ictx.rotate((rot * Math.PI) / 180);

  const drawW = img.width * scale;
  const drawH = img.height * scale;
  ictx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ictx.restore();

  // Warmth tint (manual slider only)
  if (opts.adjustments.warmth !== 0) {
    const w = opts.adjustments.warmth;
    ictx.fillStyle =
      w > 0
        ? `rgba(255, 168, 88, ${Math.min(0.28, w / 160)})`
        : `rgba(88, 152, 255, ${Math.min(0.28, Math.abs(w) / 160)})`;
    ictx.fillRect(0, 0, imgOutW, imgOutH);
  }

  // Optional Polaroid film tint & vignette (never applied on regular mode!)
  if (opts.mode === 'polaroid' && polFilterMeta) {
    if (polFilterMeta.overlayTint) {
      ictx.fillStyle = polFilterMeta.overlayTint;
      ictx.fillRect(0, 0, imgOutW, imgOutH);
    }
    if (polFilterMeta.vignetteAlpha) {
      const grad = ictx.createRadialGradient(
        imgOutW / 2,
        imgOutH / 2,
        imgOutW * 0.25,
        imgOutW / 2,
        imgOutH / 2,
        Math.max(imgOutW, imgOutH) * 0.72
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(25,10,12,${polFilterMeta.vignetteAlpha})`);
      ictx.fillStyle = grad;
      ictx.fillRect(0, 0, imgOutW, imgOutH);
    }
  }

  // Draw freehand strokes on the photo surface
  for (const stroke of opts.strokes) {
    if (stroke.points.length < 2) continue;
    ictx.save();
    ictx.strokeStyle = stroke.color;
    ictx.lineWidth = Math.max(2, stroke.width * (imgOutW / 400));
    ictx.lineCap = 'round';
    ictx.lineJoin = 'round';
    ictx.beginPath();
    stroke.points.forEach((pt, idx) => {
      const px = pt.x * imgOutW;
      const py = pt.y * imgOutH;
      if (idx === 0) ictx.moveTo(px, py);
      else ictx.lineTo(px, py);
    });
    ictx.stroke();
    ictx.restore();
  }

  // Text overlay on regular photos
  if (opts.mode === 'regular' && opts.textOverlay?.text.trim()) {
    ictx.save();
    const fontSize = Math.round(imgOutW * 0.052);
    ictx.font = `600 ${fontSize}px 'Plus Jakarta Sans', sans-serif`;
    ictx.textAlign = 'center';
    ictx.fillStyle = 'rgba(20, 8, 12, 0.45)';
    ictx.fillText(opts.textOverlay.text.trim(), imgOutW / 2 + 2, imgOutH * 0.88 + 2);
    ictx.fillStyle = opts.textOverlay.color || '#FFFDF9';
    ictx.fillText(opts.textOverlay.text.trim(), imgOutW / 2, imgOutH * 0.88);
    ictx.restore();
  }

  // Step 2: Compose final frame (Regular photo vs Authentic Polaroid frame template)
  if (opts.mode === 'regular') {
    // Draw stickers directly onto regular photo
    for (const st of opts.stickers) {
      ictx.save();
      ictx.translate(st.x * imgOutW, st.y * imgOutH);
      ictx.rotate((st.rotationDeg * Math.PI) / 180);
      drawStickerVector(ictx, st.kind, (imgOutW * 0.095) * st.scale);
      ictx.restore();
    }
    return imgCanvas.toDataURL('image/jpeg', 0.92);
  }

  // Authentic Polaroid dimensions: side & top margins ~7.5% of photo width, tall bottom chin ~28%
  const padSide = Math.round(imgOutW * 0.078);
  const padTop = Math.round(imgOutW * 0.082);
  const chinH = Math.round(imgOutW * 0.29);
  const frameW = imgOutW + padSide * 2;
  const frameH = imgOutH + padTop + chinH;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = frameW;
  outCanvas.height = frameH;
  const octx = outCanvas.getContext('2d')!;

  const tmpl =
    POLAROID_TEMPLATES.find((t) => t.id === opts.polaroidTemplate) || POLAROID_TEMPLATES[0];

  // Fill Polaroid paper background + custom template pattern
  octx.fillStyle = tmpl.frameBg;
  octx.fillRect(0, 0, frameW, frameH);
  paintPolaroidPattern(octx, frameW, frameH, padSide, padTop, imgOutW, imgOutH, tmpl);

  // Inner recessed photo shadow + crisp photo well
  octx.save();
  octx.fillStyle = 'rgba(30, 12, 16, 0.14)';
  octx.fillRect(padSide - 2, padTop - 2, imgOutW + 4, imgOutH + 4);
  octx.drawImage(imgCanvas, padSide, padTop, imgOutW, imgOutH);
  octx.strokeStyle = 'rgba(42, 18, 23, 0.14)';
  octx.lineWidth = 2;
  octx.strokeRect(padSide, padTop, imgOutW, imgOutH);
  octx.restore();

  // Handwritten Polaroid chin caption + stamp date
  const chinTop = padTop + imgOutH;
  octx.save();
  octx.fillStyle = tmpl.captionColor;
  octx.textAlign = 'center';
  const captionText = (opts.caption || '').trim() || 'Our Cloudnest Moment';
  const handSize = Math.round(frameW * 0.058);
  octx.font = `600 ${handSize}px 'Caveat', Georgia, cursive`;
  octx.fillText(captionText.slice(0, 44), frameW / 2, chinTop + chinH * 0.48);

  octx.fillStyle = tmpl.accentColor;
  const monoSize = Math.round(frameW * 0.025);
  octx.font = `500 ${monoSize}px 'JetBrains Mono', monospace`;
  octx.fillText(opts.dateStamp, frameW / 2, chinTop + chinH * 0.78);
  octx.restore();

  // Draw stickers anywhere across the whole Polaroid frame (borders + photo!)
  for (const st of opts.stickers) {
    octx.save();
    octx.translate(st.x * frameW, st.y * frameH);
    octx.rotate((st.rotationDeg * Math.PI) / 180);
    drawStickerVector(octx, st.kind, (frameW * 0.085) * st.scale);
    octx.restore();
  }

  return outCanvas.toDataURL('image/jpeg', 0.92);
}

function paintPolaroidPattern(
  ctx: CanvasRenderingContext2D,
  frameW: number,
  frameH: number,
  padSide: number,
  padTop: number,
  imgW: number,
  imgH: number,
  tmpl: (typeof POLAROID_TEMPLATES)[number]
): void {
  ctx.save();
  switch (tmpl.borderPattern) {
    case 'velvet-foil': {
      ctx.strokeStyle = tmpl.accentColor;
      ctx.lineWidth = Math.max(2, frameW * 0.005);
      ctx.strokeRect(padSide * 0.45, padSide * 0.45, frameW - padSide * 0.9, frameH - padSide * 0.9);
      break;
    }
    case 'lace': {
      ctx.fillStyle = 'rgba(181, 75, 99, 0.12)';
      const step = Math.round(frameW * 0.045);
      for (let x = 0; x <= frameW; x += step) {
        ctx.beginPath();
        ctx.arc(x, 0, step * 0.45, 0, Math.PI);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, frameH, step * 0.45, Math.PI, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(181, 75, 99, 0.35)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.strokeRect(padSide * 0.4, padSide * 0.4, frameW - padSide * 0.8, frameH - padSide * 0.8);
      ctx.setLineDash([]);
      break;
    }
    case 'gingham': {
      const sq = Math.round(frameW * 0.045);
      ctx.fillStyle = 'rgba(125, 34, 54, 0.08)';
      for (let x = 0; x < frameW; x += sq * 2) {
        ctx.fillRect(x, 0, sq, frameH);
      }
      for (let y = 0; y < frameH; y += sq * 2) {
        ctx.fillRect(0, y, frameW, sq);
      }
      break;
    }
    case 'botanical': {
      ctx.fillStyle = 'rgba(93, 112, 82, 0.16)';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.ellipse(
          padSide * 0.45 + i * 18,
          frameH - padSide * 0.65 - (i % 2) * 14,
          10,
          5,
          0.5,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(181, 75, 99, 0.18)';
      ctx.beginPath();
      ctx.arc(frameW - padSide * 0.55, padTop * 0.55, padSide * 0.28, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'postmark': {
      ctx.strokeStyle = 'rgba(139, 38, 53, 0.32)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(frameW - padSide * 1.1, padTop + imgH + frameW * 0.08, padSide * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(frameW - padSide * 1.1, padTop + imgH + frameW * 0.08, padSide * 0.52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#8B2635';
      ctx.fillRect(padSide * 0.4, padSide * 0.35, padSide * 1.1, padSide * 0.25);
      break;
    }
    case 'checker': {
      const ch = Math.max(12, Math.round(padSide * 0.36));
      ctx.fillStyle = 'rgba(152, 35, 57, 0.24)';
      for (let x = 0; x < frameW; x += ch) {
        for (let y = 0; y < frameH; y += ch) {
          if (((x / ch) + (y / ch)) % 2 === 0 && (x < padSide || x > padSide + imgW || y < padTop || y > padTop + imgH)) {
            ctx.fillRect(x, y, ch, ch);
          }
        }
      }
      break;
    }
    case 'stars': {
      ctx.fillStyle = tmpl.accentColor;
      const pts: Array<[number, number, number]> = [
        [padSide * 0.5, padTop * 0.5, 4],
        [frameW - padSide * 0.5, padTop * 0.5, 4],
        [padSide * 0.65, frameH - padSide * 0.5, 4],
        [frameW - padSide * 0.65, frameH - padSide * 0.5, 5],
      ];
      for (const [x, y, r] of pts) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    default:
      break;
  }
  ctx.restore();
}
