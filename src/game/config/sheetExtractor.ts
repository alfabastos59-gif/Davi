import { CrabKind } from '../../types/game';

type SkyPredicate = (r: number, g: number, b: number) => boolean;

/**
 * Flood-fills outward from all 4 border edges of a cropped sprite cell to remove
 * uniform/gradient sky-blue backgrounds AND soft pale drop shadows while strictly
 * preserving enclosed interior whites (eyes, socks, shoe soles) and dark ink outlines.
 */
function extractCellTransparent(
  source: CanvasImageSource,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  isBgPixel: SkyPredicate,
  targetW: number,
  targetH: number,
  footMarginBottom = 5,
  verticalOffset = 0,
  cssFilter?: string,
): HTMLCanvasElement | null {
  const cw = Math.max(8, Math.round(sw));
  const ch = Math.max(8, Math.round(sh));
  const work = document.createElement('canvas');
  work.width = cw;
  work.height = ch;
  const wCtx = work.getContext('2d', { willReadFrequently: true });
  if (!wCtx) return null;

  wCtx.drawImage(source, sx, sy, sw, sh, 0, 0, cw, ch);
  const imgData = wCtx.getImageData(0, 0, cw, ch);
  const data = imgData.data;

  const total = cw * ch;
  const visited = new Uint8Array(total);
  const bgMask = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const tryPush = (x: number, y: number) => {
    const idx = y * cw + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    const o = idx * 4;
    if (data[o + 3] < 20 || isBgPixel(data[o], data[o + 1], data[o + 2])) {
      bgMask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  // Seed BFS from every edge pixel of the cell
  for (let x = 0; x < cw; x++) {
    tryPush(x, 0);
    tryPush(x, ch - 1);
  }
  for (let y = 1; y < ch - 1; y++) {
    tryPush(0, y);
    tryPush(cw - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % cw;
    const y = (idx - x) / cw;
    if (x > 0) tryPush(x - 1, y);
    if (x < cw - 1) tryPush(x + 1, y);
    if (y > 0) tryPush(x, y - 1);
    if (y < ch - 1) tryPush(x, y + 1);
  }

  // Apply transparency to removed background pixels
  for (let i = 0; i < total; i++) {
    if (bgMask[i]) {
      data[i * 4 + 3] = 0;
    }
  }

  // Soft 1px de-fringe on remaining foreground pixels bordering sky (eliminates cyan JPEG halos!)
  for (let y = 1; y < ch - 1; y++) {
    for (let x = 1; x < cw - 1; x++) {
      const idx = y * cw + x;
      if (bgMask[idx]) continue;
      const touchesBg =
        bgMask[idx - 1] || bgMask[idx + 1] || bgMask[idx - cw] || bgMask[idx + cw];
      if (!touchesBg) continue;
      const o = idx * 4;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      // Bright bluish halo pixel -> soften alpha & neutralize excess blue
      if (b > r + 14 && r > 90 && g > 120) {
        data[o + 3] = Math.round(data[o + 3] * 0.28);
        data[o + 2] = Math.round((r + g) * 0.5);
      }
    }
  }

  // Compute tight bounding box of the largest connected foreground character region
  // (ignores tiny isolated noise dots or adjacent-frame edges)
  const compVisited = new Uint8Array(total);
  let bestCount = 0;
  let bestMinX = cw;
  let bestMinY = ch;
  let bestMaxX = 0;
  let bestMaxY = 0;
  const bestPixels: number[] = [];
  const tempPixels: number[] = [];

  for (let i = 0; i < total; i++) {
    if (compVisited[i] || data[i * 4 + 3] < 90) continue;
    head = 0;
    tail = 0;
    queue[tail++] = i;
    compVisited[i] = 1;
    tempPixels.length = 0;
    let minX = cw;
    let minY = ch;
    let maxX = 0;
    let maxY = 0;

    while (head < tail) {
      const cur = queue[head++];
      tempPixels.push(cur);
      const x = cur % cw;
      const y = (cur - x) / cw;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      const check = (nx: number, ny: number) => {
        const ni = ny * cw + nx;
        if (!compVisited[ni] && data[ni * 4 + 3] >= 90) {
          compVisited[ni] = 1;
          queue[tail++] = ni;
        }
      };
      if (x > 0) check(x - 1, y);
      if (x < cw - 1) check(x + 1, y);
      if (y > 0) check(x, y - 1);
      if (y < ch - 1) check(x, y + 1);
    }

    if (tempPixels.length > bestCount) {
      bestCount = tempPixels.length;
      bestMinX = minX;
      bestMinY = minY;
      bestMaxX = maxX;
      bestMaxY = maxY;
      bestPixels.length = 0;
      for (let k = 0; k < tempPixels.length; k++) bestPixels.push(tempPixels[k]);
    }
  }

  if (bestCount < 80 || bestMaxX <= bestMinX || bestMaxY <= bestMinY) {
    return null;
  }

  // Zero out isolated stray dots far outside the main character bounding box
  const pad = 2;
  const padBottom = 1;
  const bx0 = Math.max(0, bestMinX - pad);
  const by0 = Math.max(0, bestMinY - pad);
  const bx1 = Math.min(cw - 1, bestMaxX + pad);
  const by1 = Math.min(ch - 1, bestMaxY + padBottom);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      if (x < bx0 || x > bx1 || y < by0 || y > by1) {
        data[(y * cw + x) * 4 + 3] = 0;
      }
    }
  }

  wCtx.putImageData(imgData, 0, 0);

  // Blit tightly-fitted character into normalized target frame with consistent foot baseline
  const out = document.createElement('canvas');
  out.width = targetW;
  out.height = targetH;
  const oCtx = out.getContext('2d');
  if (!oCtx) return null;
  oCtx.imageSmoothingEnabled = true;
  oCtx.imageSmoothingQuality = 'high';
  if (cssFilter) {
    oCtx.filter = cssFilter;
  }

  const cropW = bx1 - bx0 + 1;
  const cropH = by1 - by0 + 1;
  const usableW = targetW - 10;
  const usableH = targetH - footMarginBottom - 8;
  const scale = Math.min(usableW / cropW, usableH / cropH);
  const drawW = cropW * scale;
  const drawH = cropH * scale;
  const dx = (targetW - drawW) / 2;
  const dy = targetH - footMarginBottom - drawH + verticalOffset;

  oCtx.drawImage(work, bx0, by0, cropW, cropH, dx, dy, drawW, drawH);
  oCtx.filter = 'none';
  return out;
}

/**
 * Background predicate tailored for Davi2_2224cd57.jpg:
 * Removes pale sky-blue gradient + soft blue-grey floor drop shadows + tiny warm beige edge smudge
 * while keeping dark outlines, warm skin, brown hair, red web shirt, white shoes, and deep royal blue shorts.
 */
function isDavi2Bg(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const sat = max === 0 ? 0 : (max - min) / max;

  // Bright pastel sky blue / near-white horizon
  if (b >= 175 && g >= 165 && r >= 115 && b >= r - 6) return true;
  // Soft pale cyan-blue gradient near top of sheet
  if (b >= 200 && g >= 185 && r >= 90 && b - r < 130 && lum > 158) return true;
  // Soft greyish-blue ground drop shadow directly beneath sneakers
  if (lum >= 122 && sat < 0.44 && b >= r + 4 && g >= r - 2) return true;
  // Faint pale beige smudge on far-left edge of row 2
  if (lum >= 218 && sat < 0.22) return true;
  // Bright green grass bar just in case it touches row 2 bottom
  if (g > 180 && g > b + 75 && r > 120) return true;

  return false;
}

/**
 * Background predicate tailored for Caranguijo_700b1d0f.png (vibrant ocean-blue sheet).
 * Removes bright cyan/azure water background & white splash/foam while preserving
 * vivid orange-red crab carapace, cream belly, claws, and dark ink borders.
 */
function isCrabSheetBg(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const sat = max === 0 ? 0 : (max - min) / max;

  // Vibrant sky/aqua blue sheet background
  if (b > r + 24 && g > r + 8 && b > 120) return true;
  // Deep-ish blue ground shadow ellipse under the crab
  if (b > r + 35 && b > 105 && r < 95) return true;
  // White/pale-blue water splash lines at outer edge
  if (lum > 195 && sat < 0.28 && b >= r - 4) return true;
  return false;
}

/**
 * Builds the 12-frame HD animated `davi_sheet` (128x160 per frame, exact 4:5 aspect ratio)
 * directly from the user's illustrated `Davi2_2224cd57.jpg` sprite sheet.
 *
 * Slot order matches existing Phaser animation keys:
 *  0,1: idle (3/4 right standing)
 *  2,3,4,5: walk/run (4 crisp running frames facing right)
 *  6: jump (high joyful jump arms up)
 *  7: fall (mid-air forward leap)
 *  8: attack (arm extended forward throwing popsicle)
 *  9: hurt (crouched recoil)
 * 10: victory (arms raised joyful leap)
 * 11: defeat (crouched down)
 */
export function buildDaviSheetFromArt(
  source: HTMLImageElement,
  row2End = 0.962,
): HTMLCanvasElement | null {
  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  if (!w || !h) return null;

  // Explicit per-row vertical bounds so row 1 hair & raised arms have generous headroom
  const rowRanges: Array<[number, number]> = [
    [0.0, 0.298],      // row 0: running / swimming kick frames
    [0.282, 0.614],    // row 1: jump / leap / crouch frames
    [0.598, row2End],  // row 2: standing idle frames (above green grass bar on Davi2, full flippers on Diver)
  ];
  const cellW = w / 4;

  const frameW = 128;
  const frameH = 160;
  const sheet = document.createElement('canvas');
  sheet.width = frameW * 12;
  sheet.height = frameH;
  const ctx = sheet.getContext('2d');
  if (!ctx) return null;

  // Source [col, row, verticalOffset] for each of the 12 animation slots
  const mapping: Array<[number, number, number]> = [
    [1, 2, 0],  // 0: idle A (3/4 standing right)
    [2, 2, 0],  // 1: idle B (3/4 gentle step right)
    [0, 0, 0],  // 2: run 1
    [1, 0, 0],  // 3: run 2
    [2, 0, 0],  // 4: run 3
    [3, 0, 0],  // 5: run 4
    [2, 1, -4], // 6: jump (high joyful leap)
    [1, 1, -2], // 7: fall (forward air pose)
    [0, 1, 0],  // 8: attack (planted forward action stance with both feet on ground)
    [3, 1, 4],  // 9: hurt (crouched recoil)
    [0, 2, 0],  // 10: victory smile (alternates with frame 6 arms raised!)
    [3, 1, 6],  // 11: defeat (crouched down)
  ];

  // Cache unique (col,row) extractions for speed
  const cache = new Map<string, HTMLCanvasElement | null>();

  for (let slot = 0; slot < mapping.length; slot++) {
    const [col, row, vOff] = mapping[slot];
    const cacheKey = `${col}_${row}_${vOff}`;
    let frameCanvas = cache.get(cacheKey);
    if (frameCanvas === undefined) {
      const [ry0, ry1] = rowRanges[row];
      const sx = col * cellW + cellW * 0.012;
      const sy = h * ry0;
      const sw = cellW * 0.976;
      const sh = h * (ry1 - ry0);
      frameCanvas = extractCellTransparent(
        source,
        sx,
        sy,
        sw,
        sh,
        isDavi2Bg,
        frameW,
        frameH,
        2,
        vOff,
      );
      cache.set(cacheKey, frameCanvas);
    }

    if (!frameCanvas) return null; // Abort cleanly so caller falls back to procedural
    ctx.drawImage(frameCanvas, slot * frameW, 0);
  }

  return sheet;
}

/**
 * Extracts the 4-frame 360° turnaround strip (`davi_turn_sheet`, 128x160 per frame)
 * directly from the bottom row (row 2) of `Davi2_2224cd57.jpg`:
 *  0: front (facing viewer / South)
 *  1: 3/4 front-right (South-East; flipX for South-West)
 *  2: side-right (East; flipX for West)
 *  3: back (facing away / North)
 */
export function buildDaviTurnaroundSheetFromArt(
  source: HTMLImageElement,
  row2End = 0.962,
): HTMLCanvasElement | null {
  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  if (!w || !h) return null;

  const cellW = w / 4;
  const ry0 = 0.598;
  const ry1 = row2End;
  const frameW = 128;
  const frameH = 160;

  const sheet = document.createElement('canvas');
  sheet.width = frameW * 4;
  sheet.height = frameH;
  const ctx = sheet.getContext('2d');
  if (!ctx) return null;

  for (let col = 0; col < 4; col++) {
    const sx = col * cellW + cellW * 0.012;
    const sy = h * ry0;
    const sw = cellW * 0.976;
    const sh = h * (ry1 - ry0);
    const frameCanvas = extractCellTransparent(
      source,
      sx,
      sy,
      sw,
      sh,
      isDavi2Bg,
      frameW,
      frameH,
      2,
      0,
    );
    if (!frameCanvas) return null;
    ctx.drawImage(frameCanvas, col * frameW, 0);
  }

  return sheet;
}

/**
 * Generates a 12-frame limb-animated walk cycle sheet (`davi_turn_walk_sheet`, 128x160 per frame)
 * directly from the 4-frame `davi_turn_sheet`:
 *   0..3 : Front walk cycle (arms & feet swing in opposition)
 *   4..7 : 3/4 Front-Right walk cycle (mirror flipX for SW)
 *   8..11: Back walk cycle (mirror flipX for NW)
 *
 * Uses alpha-gap scanning on each extracted turnaround frame to separate left/right arms
 * and left/right legs cleanly with overlapping shoulder/hip caps so no seams appear.
 */
export function buildDaviTurnWalkSheetFromArt(
  turnSheet: HTMLCanvasElement,
): HTMLCanvasElement | null {
  const frameW = 128;
  const frameH = 160;
  if (!turnSheet || turnSheet.width < frameW * 4 || turnSheet.height < frameH) return null;

  const out = document.createElement('canvas');
  out.width = frameW * 12;
  out.height = frameH;
  const outCtx = out.getContext('2d');
  if (!outCtx) return null;

  const sourceCols = [0, 1, 3]; // Front, 3/4 Front-Right, Back (East/West uses native Row 0 run cycle)

  const makeLayer = () => {
    const c = document.createElement('canvas');
    c.width = frameW;
    c.height = frameH;
    return c;
  };

  sourceCols.forEach((col, dirIdx) => {
    const base = makeLayer();
    const bCtx = base.getContext('2d', { willReadFrequently: true })!;
    bCtx.drawImage(turnSheet, col * frameW, 0, frameW, frameH, 0, 0, frameW, frameH);
    const srcImg = bCtx.getImageData(0, 0, frameW, frameH);
    const data = srcImg.data;

    // 1. Measure character bounds & horizontal center
    let minY = frameH;
    let maxY = 0;
    let minX = frameW;
    let maxX = 0;
    for (let y = 0; y < frameH; y++) {
      for (let x = 0; x < frameW; x++) {
        if (data[(y * frameW + x) * 4 + 3] > 80) {
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
        }
      }
    }
    if (maxY <= minY + 20) return;

    const charH = maxY - minY;
    const cx = Math.round((minX + maxX) * 0.5);
    const shoulderY = Math.round(minY + charH * 0.53);
    const armpitY = Math.round(minY + charH * 0.62);
    const hipY = Math.round(minY + charH * 0.76);
    const legSplitTopY = Math.round(minY + charH * 0.75);

    // 2. Find exact alpha gap between legs near ankles/knees
    let legSplitX = cx;
    let bestGapLen = -1;
    const ankleY0 = Math.round(minY + charH * 0.84);
    const ankleY1 = Math.round(minY + charH * 0.94);
    let colClearCounts = new Array<number>(frameW).fill(0);
    for (let x = Math.max(0, cx - 18); x <= Math.min(frameW - 1, cx + 18); x++) {
      let empty = 0;
      for (let y = ankleY0; y <= ankleY1; y++) {
        if (data[(y * frameW + x) * 4 + 3] < 60) empty++;
      }
      colClearCounts[x] = empty;
    }
    for (let x = Math.max(0, cx - 14); x <= Math.min(frameW - 1, cx + 14); x++) {
      if (colClearCounts[x] > bestGapLen) {
        bestGapLen = colClearCounts[x];
        legSplitX = x;
      }
    }

    // 3. Find left & right arm separation X via transparent gap in hand/shorts band
    const findArmCut = (side: 'left' | 'right'): { cutX: number; pivotX: number; hasArm: boolean } => {
      const scanY0 = Math.round(minY + charH * 0.66);
      const scanY1 = Math.round(minY + charH * 0.74);
      const searchX0 = side === 'left' ? Math.max(minX, cx - 32) : cx + 8;
      const searchX1 = side === 'left' ? cx - 8 : Math.min(maxX, cx + 32);

      let bestX = side === 'left' ? cx - 22 : cx + 22;
      let bestEmpty = -1;
      for (let x = searchX0; x <= searchX1; x++) {
        let empty = 0;
        for (let y = scanY0; y <= scanY1; y++) {
          if (data[(y * frameW + x) * 4 + 3] < 60) empty++;
        }
        if (empty > bestEmpty) {
          bestEmpty = empty;
          bestX = x;
        }
      }

      // Verify enough opaque pixels exist outside cutX to qualify as an arm
      let armPx = 0;
      for (let y = shoulderY + 3; y <= hipY + 8; y++) {
        const ax0 = side === 'left' ? 0 : bestX;
        const ax1 = side === 'left' ? bestX : frameW - 1;
        for (let x = ax0; x <= ax1; x++) {
          if (data[(y * frameW + x) * 4 + 3] > 80) armPx++;
        }
      }
      const fallbackCut = side === 'left' ? cx - 20 : cx + 20;
      const finalCut = bestEmpty >= 2 ? bestX : fallbackCut;
      const pivotX = side === 'left' ? Math.min(cx - 12, finalCut + 5) : Math.max(cx + 12, finalCut - 5);
      return { cutX: finalCut, pivotX, hasArm: armPx >= 35 };
    };

    const leftArmInfo = findArmCut('left');
    const rightArmInfo = findArmCut('right');

    // 4. Separate pixel buffers for torso, left/right arm, left/right leg
    const bodyLayer = makeLayer();
    const lArmLayer = makeLayer();
    const rArmLayer = makeLayer();
    const lLegLayer = makeLayer();
    const rLegLayer = makeLayer();

    const bodyImg = bodyLayer.getContext('2d')!.createImageData(frameW, frameH);
    const lArmImg = lArmLayer.getContext('2d')!.createImageData(frameW, frameH);
    const rArmImg = rArmLayer.getContext('2d')!.createImageData(frameW, frameH);
    const lLegImg = lLegLayer.getContext('2d')!.createImageData(frameW, frameH);
    const rLegImg = rLegLayer.getContext('2d')!.createImageData(frameW, frameH);

    const copyPx = (dst: Uint8ClampedArray, o: number) => {
      dst[o] = data[o];
      dst[o + 1] = data[o + 1];
      dst[o + 2] = data[o + 2];
      dst[o + 3] = data[o + 3];
    };

    for (let y = 0; y < frameH; y++) {
      for (let x = 0; x < frameW; x++) {
        const o = (y * frameW + x) * 4;
        if (data[o + 3] < 15) continue;

        // Legs (with 3px overlap under shorts hem so no gap opens when stepping)
        if (y >= legSplitTopY) {
          if (x < legSplitX) copyPx(lLegImg.data, o);
          else copyPx(rLegImg.data, o);
          // Keep top 4px of shorts hem on bodyLayer for seamless hip cap
          if (y < legSplitTopY + 5) copyPx(bodyImg.data, o);
          continue;
        }

        // Diagonal shoulder slope so arm cuts naturally beneath sleeve cap
        const isArmY = y >= shoulderY && y < legSplitTopY + 4;
        const slopeShift = isArmY ? Math.max(0, Math.min(8, (armpitY - y) * 0.7)) : 0;

        if (leftArmInfo.hasArm && isArmY && x < leftArmInfo.cutX - slopeShift) {
          copyPx(lArmImg.data, o);
          // Keep tiny shoulder overlap cap on bodyLayer so rotating arm never exposes a hole
          if (y < shoulderY + 7 && x > leftArmInfo.cutX - slopeShift - 5) {
            copyPx(bodyImg.data, o);
          }
        } else if (rightArmInfo.hasArm && isArmY && x > rightArmInfo.cutX + slopeShift) {
          copyPx(rArmImg.data, o);
          if (y < shoulderY + 7 && x < rightArmInfo.cutX + slopeShift + 5) {
            copyPx(bodyImg.data, o);
          }
        } else {
          copyPx(bodyImg.data, o);
        }
      }
    }

    bodyLayer.getContext('2d')!.putImageData(bodyImg, 0, 0);
    lArmLayer.getContext('2d')!.putImageData(lArmImg, 0, 0);
    rArmLayer.getContext('2d')!.putImageData(rArmImg, 0, 0);
    lLegLayer.getContext('2d')!.putImageData(lLegImg, 0, 0);
    rLegLayer.getContext('2d')!.putImageData(rLegImg, 0, 0);

    // 5. Render 4 lively walk cycle frames (Left stride, Passing up, Right stride, Passing down)
    const phases: Array<{ s: number; bobY: number; bodyTilt: number }> = [
      { s: 1, bobY: -1, bodyTilt: 0.032 },
      { s: 0, bobY: -4, bodyTilt: 0.0 },
      { s: -1, bobY: -1, bodyTilt: -0.032 },
      { s: 0, bobY: 1, bodyTilt: 0.0 },
    ];

    const lHipX = Math.max(minX + 10, legSplitX - 10);
    const rHipX = Math.min(maxX - 10, legSplitX + 10);

    const drawLeg = (layer: HTMLCanvasElement, hipX: number, liftFactor: number, bobY: number) => {
      // liftFactor > 0 = foot lifted forward; < 0 = foot planted slightly back
      const dy = liftFactor > 0 ? -9 : liftFactor < 0 ? 2 : -1;
      const sx = liftFactor > 0 ? 1.07 : liftFactor < 0 ? 0.96 : 1.0;
      const sy = liftFactor > 0 ? 0.84 : liftFactor < 0 ? 1.03 : 0.98;
      const rot = liftFactor * (hipX < legSplitX ? -0.1 : 0.1);
      outCtx.save();
      outCtx.translate(hipX, legSplitTopY + bobY + dy * 0.45);
      outCtx.rotate(rot);
      outCtx.scale(sx, sy);
      outCtx.drawImage(layer, -hipX, -legSplitTopY);
      outCtx.restore();
    };

    const drawArm = (
      layer: HTMLCanvasElement,
      pivotX: number,
      swing: number,
      side: 'left' | 'right',
      bobY: number,
    ) => {
      const rot = swing * (side === 'left' ? -0.34 : 0.34);
      const dy = swing > 0 ? -3 : swing < 0 ? 2 : 0;
      const sc = swing > 0 ? 1.07 : swing < 0 ? 0.94 : 1.0;
      outCtx.save();
      outCtx.translate(pivotX, shoulderY + 5 + bobY + dy);
      outCtx.rotate(rot);
      outCtx.scale(sc, sc);
      outCtx.drawImage(layer, -pivotX, -(shoulderY + 5));
      outCtx.restore();
    };

    phases.forEach((ph, pIdx) => {
      const ox = (dirIdx * 4 + pIdx) * frameW;
      outCtx.save();
      outCtx.beginPath();
      outCtx.rect(ox, 0, frameW, frameH);
      outCtx.clip();
      outCtx.translate(ox, 0);

      // Opposite arm/leg natural human stride:
      // Left leg forward (s>0) => Right arm forward (s>0) & Left arm back (-s<0)
      const lLegLift = ph.s;
      const rLegLift = -ph.s;
      const lArmSwing = -ph.s;
      const rArmSwing = ph.s;

      // Back-swinging arms behind torso
      if (leftArmInfo.hasArm && lArmSwing < 0) drawArm(lArmLayer, leftArmInfo.pivotX, lArmSwing, 'left', ph.bobY);
      if (rightArmInfo.hasArm && rArmSwing < 0) drawArm(rArmLayer, rightArmInfo.pivotX, rArmSwing, 'right', ph.bobY);

      // Legs (back leg first, lifted leg on top)
      if (lLegLift <= rLegLift) {
        drawLeg(lLegLayer, lHipX, lLegLift, ph.bobY);
        drawLeg(rLegLayer, rHipX, rLegLift, ph.bobY);
      } else {
        drawLeg(rLegLayer, rHipX, rLegLift, ph.bobY);
        drawLeg(lLegLayer, lHipX, lLegLift, ph.bobY);
      }

      // Body (head + torso + waist cap) with subtle bounce & shoulder rock
      outCtx.save();
      outCtx.translate(cx, hipY + ph.bobY);
      outCtx.rotate(ph.bodyTilt);
      outCtx.drawImage(bodyLayer, -cx, -hipY);
      outCtx.restore();

      // Forward/neutral arms in front of torso edge
      if (leftArmInfo.hasArm && lArmSwing >= 0) drawArm(lArmLayer, leftArmInfo.pivotX, lArmSwing, 'left', ph.bobY);
      if (rightArmInfo.hasArm && rArmSwing >= 0) drawArm(rArmLayer, rightArmInfo.pivotX, rArmSwing, 'right', ph.bobY);

      outCtx.restore();
    });
  });

  return out;
}

const CRAB_FILTERS: Record<CrabKind, string | undefined> = {
  red: undefined,
  blue: 'hue-rotate(218deg) saturate(1.22) brightness(1.02)',
  giant: 'hue-rotate(-8deg) saturate(1.18) brightness(0.9) contrast(1.08)',
  legendary: 'hue-rotate(42deg) saturate(1.45) brightness(1.14)',
  boss: 'hue-rotate(274deg) saturate(1.32) brightness(0.94) contrast(1.1)',
};

/**
 * Extracts 4 HD painted crab frames (136x108 per frame, exact 2x of 68x54)
 * from the user's illustrated `Caranguijo_700b1d0f.png` sprite sheet.
 */
export function buildCrabSheetFromArt(
  source: HTMLImageElement,
  kind: CrabKind,
): HTMLCanvasElement | null {
  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  if (!w || !h) return null;

  const frameW = 136;
  const frameH = 108;
  const sheet = document.createElement('canvas');
  sheet.width = frameW * 4;
  sheet.height = frameH;
  const ctx = sheet.getContext('2d');
  if (!ctx) return null;

  // Normalized [x0, y0, x1, y1] boxes inside Caranguijo_700b1d0f.png
  const boxes: Array<[number, number, number, number]> = [
    [0.395, 0.258, 0.558, 0.422], // 0: walk 1
    [0.558, 0.258, 0.708, 0.422], // 1: walk 2
    [0.842, 0.422, 0.992, 0.582], // 2: attack (jumping with both claws raised!)
    [0.542, 0.045, 0.684, 0.205], // 3: hurt (surprised expression!)
  ];

  const cssFilter = CRAB_FILTERS[kind];

  for (let i = 0; i < 4; i++) {
    const [x0, y0, x1, y1] = boxes[i];
    const fc = extractCellTransparent(
      source,
      w * x0,
      h * y0,
      w * (x1 - x0),
      h * (y1 - y0),
      isCrabSheetBg,
      frameW,
      frameH,
      6,
      0,
      cssFilter,
    );
    if (!fc) return null;
    ctx.drawImage(fc, i * frameW, 0);
  }

  return sheet;
}

/**
 * Background predicate tailored for Ficha_de_Personagem_do_Vendedor_de_Picol_s2_0e77eb16.jpg:
 * Strips the bright sky-blue gradient, soft azure ground shadow beneath sandals/wheels,
 * and outer white frame border while BFS edge-flood-fill keeps the black-outlined
 * royal-blue apron, blue popsicle cart, white shirt, and rainbow popsicles intact.
 */
function isVendorSheetBg(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const sat = max === 0 ? 0 : (max - min) / max;

  // Bright sky-blue / cyan backdrop
  if (b >= 170 && g >= 145 && b > r + 18) return true;
  // Soft pale cyan-blue highlight clouds & edges
  if (b >= 195 && g >= 180 && r >= 120 && b >= r - 4) return true;
  // Vivid blue drop shadow ellipse right beneath sandals and cart wheels
  if (b > r + 42 && g > r + 10 && b > 135 && lum > 78) return true;
  // Near-white outer frame border if touched at bottom/sides
  if (lum >= 225 && sat < 0.18) return true;
  return false;
}

/**
 * Extracts a 2-frame HD animated `vendor_sheet` (192x200 per frame) from the user's
 * illustrated `Ficha_de_Personagem_do_Vendedor_de_Picol_s2_0e77eb16.jpg` strip.
 * Uses Pose 2 (smiling vendor standing beside his blue popsicle cart holding up a rainbow popsicle)
 * with a gentle cheerful bounce on frame 1 so the cart stays stably grounded.
 */
export function buildVendorSheetFromArt(source: HTMLImageElement): HTMLCanvasElement | null {
  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  if (!w || !h) return null;

  const frameW = 192;
  const frameH = 200;
  const sheet = document.createElement('canvas');
  sheet.width = frameW * 2;
  sheet.height = frameH;
  const ctx = sheet.getContext('2d');
  if (!ctx) return null;

  // Pose 2 bounds: standing vendor + cart holding rainbow popsicle
  const sx = w * 0.548;
  const sy = 0;
  const sw = w * (0.778 - 0.548);
  const sh = h * 0.955;

  const baseFrame = extractCellTransparent(
    source,
    sx,
    sy,
    sw,
    sh,
    isVendorSheetBg,
    frameW,
    frameH,
    4,
    0,
  );
  if (!baseFrame) return null;

  // Frame 0: grounded standing pose
  ctx.drawImage(baseFrame, 0, 0);

  // Frame 1: subtle joyful stretch anchored at the bottom baseline (sandals & wheel stay planted)
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const baselineY = frameH - 4;
  ctx.translate(frameW + frameW / 2, baselineY);
  ctx.scale(0.985, 1.028);
  ctx.drawImage(baseFrame, -frameW / 2, -baselineY);
  ctx.restore();

  return sheet;
}

/**
 * Background predicate tailored for Sereia2_532f8c63.jpg (bright underwater ocean-blue backdrop).
 * Strips bright azure/cyan water, floating translucent water bubbles, and pale sandy floor edges
 * while strictly preserving the mermaid's dark shimmering emerald-teal tail (low luminance),
 * warm peach skin (r > b), rich brown braided hair, and vibrant orange tail fins.
 */
function isMermaidSheetBg(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const sat = max === 0 ? 0 : (max - min) / max;

  // Never touch dark emerald-teal tail, dark outlines, or brown hair
  if (lum < 95) return false;
  // Bright azure / cyan underwater background
  if (b >= 158 && g >= 122 && b > r + 20) return true;
  // Soft turquoise / aqua water gradient near the lower half
  if (b >= 140 && g >= 158 && r < 145 && b > r + 18) return true;
  // Translucent pale-blue water bubbles & edge foam
  if (lum >= 188 && sat < 0.28 && b >= r - 4) return true;
  // Pale sandy seabed tint directly beneath bottom tail fins (low saturation, NOT vibrant orange fin)
  if (lum >= 175 && sat < 0.30 && r - b < 45) return true;
  return false;
}

/**
 * Extracts a 6-frame HD animated `mermaid_sheet` (144x180 per frame, 2x of 72x90)
 * from the user's illustrated `Sereia2_532f8c63.jpg` character sheet:
 *  0: swim open eyes (top-left)
 *  1: swim gentle blink (top-right)
 *  2: caged/idle front pose calling for help (bottom-left)
 *  3: caged/idle waving hand & tail swaying (middle-center)
 *  4: celebrate waving hand (middle-center)
 *  5: celebrate lifted & slightly tilted tail flick wave (middle-center transform)
 */
export function buildMermaidSheetFromArt(source: HTMLImageElement): HTMLCanvasElement | null {
  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  if (!w || !h) return null;

  const frameW = 144;
  const frameH = 180;
  const sheet = document.createElement('canvas');
  sheet.width = frameW * 6;
  sheet.height = frameH;
  const ctx = sheet.getContext('2d');
  if (!ctx) return null;

  const extractBox = (x0: number, y0: number, x1: number, y1: number, footMargin = 8, vOff = 0) =>
    extractCellTransparent(
      source,
      w * x0,
      h * y0,
      w * (x1 - x0),
      h * (y1 - y0),
      isMermaidSheetBg,
      frameW,
      frameH,
      footMargin,
      vOff,
    );

  const swimOpen = extractBox(0.0, 0.004, 0.576, 0.244, 24, -4);
  const swimBlink = extractBox(0.578, 0.004, 0.986, 0.228, 28, -8);
  const wavePose = extractBox(0.256, 0.205, 0.670, 0.556, 10, -2);
  const frontPose = extractBox(0.218, 0.558, 0.448, 0.974, 4, 0);

  if (!wavePose || !frontPose) return null;

  // Frame 0 & 1: swimming gracefully (fallback to wavePose if top crops fail)
  ctx.drawImage(swimOpen || wavePose, 0, 0);
  ctx.drawImage(swimBlink || wavePose, frameW * 1, 0);

  // Frame 2 & 3: caged / calling for help (alternates front upright pose & lively waving pose)
  ctx.drawImage(frontPose, frameW * 2, 0);
  ctx.drawImage(wavePose, frameW * 3, 0);

  // Frame 4: joyful waving pose
  ctx.drawImage(wavePose, frameW * 4, 0);

  // Frame 5: joyful lifted + gently tilted wave so tail & hair dance smoothly
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(frameW * 5 + frameW / 2, frameH / 2 - 4);
  ctx.rotate(-0.075);
  ctx.scale(1.03, 1.03);
  ctx.drawImage(wavePose, -frameW / 2, -frameH / 2);
  ctx.restore();

  return sheet;
}

/**
 * Background predicate tailored for Ficha_de_Anima__es_do_Tobias__Polvo_das_Trevas2_3750648f.jpg:
 * Strips the bright cyan/sky-blue panel backdrop (where g > r and b > r) while strictly
 * preserving Tobias's vivid purple skin, glowing magenta/purple energy orb (where r >= g),
 * dark black-plum cloak, golden brass goggles, and pink suction cups.
 */
function isOctopusSheetBg(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const sat = max === 0 ? 0 : (max - min) / max;

  // Preserve dark outlines & plum-black cloak
  if (lum < 90) return false;
  // Never strip purple/magenta body or purple energy orb (red significantly exceeds green)
  if (r > g + 10) return false;
  // Bright cyan / sky-blue panel background
  if (b >= 145 && g >= 120 && b > r + 24 && g >= r + 10) return true;
  // Slightly deeper azure border strips between panels
  if (b >= 130 && g >= 100 && b > r + 38 && g > r + 14) return true;
  // Pale cyan-white panel divider line
  if (lum >= 205 && sat < 0.28 && b >= r - 2) return true;
  return false;
}

/**
 * Extracts a 5-frame HD animated `queen_sheet` (200x180 per frame) for Polvo Octopus Tobias
 * from `Ficha_de_Anima__es_do_Tobias__Polvo_das_Trevas2_3750648f.jpg`:
 *  0: idle menacing stance (tentacle curled up)
 *  1: attack pose charging glowing purple energy orb
 *  2: alert / magic barrier stance
 *  3: defeated low crouched pose
 *  4: hurt recoil pose (eyes squeezed shut)
 */
export function buildOctopusSheetFromArt(source: HTMLImageElement): HTMLCanvasElement | null {
  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  if (!w || !h) return null;

  const frameW = 200;
  const frameH = 180;
  const sheet = document.createElement('canvas');
  sheet.width = frameW * 5;
  sheet.height = frameH;
  const ctx = sheet.getContext('2d');
  if (!ctx) return null;

  const boxes: Array<[number, number, number, number, number]> = [
    [0.004, 0.19, 0.116, 0.96, 6],   // 0: idle menacing
    [0.112, 0.175, 0.242, 0.96, 6],  // 1: attack charging purple energy orb
    [0.432, 0.225, 0.542, 0.96, 6],  // 2: alert / barrier stance
    [0.880, 0.31, 0.995, 0.96, 6],   // 3: defeated crouched
    [0.542, 0.20, 0.664, 0.96, 6],   // 4: hurt recoil
  ];

  const extracted: Array<HTMLCanvasElement | null> = boxes.map(([x0, y0, x1, y1, footMargin]) =>
    extractCellTransparent(
      source,
      w * x0,
      h * y0,
      w * (x1 - x0),
      h * (y1 - y0),
      isOctopusSheetBg,
      frameW,
      frameH,
      footMargin,
      0,
    ),
  );

  const fallback = extracted.find((c) => c !== null);
  if (!fallback) return null;

  for (let i = 0; i < extracted.length; i++) {
    ctx.drawImage(extracted[i] || fallback, i * frameW, 0);
  }

  return sheet;
}

/**
 * Background predicate for Painel_de_Personagens_Subaqu_ticos_6146d107.png:
 * Removes bright sky-blue/cyan panel backdrop & outer white water splash foam
 * while BFS edge flood-fill preserves the black-outlined orange/blue/white angry fish.
 */
function isEvilFishBg(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const sat = max === 0 ? 0 : (max - min) / max;

  if (lum < 90) return false;
  // Keep vibrant orange fish fins/body
  if (r > b + 20) return false;
  // Bright sky-blue / cyan panel background
  if (b >= 165 && g >= 135 && b > r + 20) return true;
  // Translucent white water splash trails touching cell borders
  if (lum >= 202 && sat < 0.28 && b >= r - 4) return true;
  return false;
}

/**
 * Extracts a 4-frame HD animated enemy fish sheet (128x96 per frame)
 * from `Painel_de_Personagens_Subaqu_ticos_6146d107.png` (facing right by default):
 *  0: swimming forward angry (Movimentos top-left)
 *  1: wide open chomping bite (Movimentos top-center)
 *  2: fast darting swim (Movimentos top-right)
 *  3: surprised hurt expression (Expressões 3rd icon)
 */
export function buildEvilFishSheetFromArt(
  source: HTMLImageElement,
  cssFilter?: string,
): HTMLCanvasElement | null {
  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  if (!w || !h) return null;

  const frameW = 128;
  const frameH = 96;
  const sheet = document.createElement('canvas');
  sheet.width = frameW * 4;
  sheet.height = frameH;
  const ctx = sheet.getContext('2d');
  if (!ctx) return null;

  const boxes: Array<[number, number, number, number]> = [
    [0.492, 0.322, 0.632, 0.480], // 0: swim
    [0.642, 0.298, 0.800, 0.468], // 1: chomp attack
    [0.832, 0.312, 0.986, 0.468], // 2: dart swim
    [0.720, 0.058, 0.840, 0.254], // 3: hurt
  ];

  const extracted = boxes.map(([x0, y0, x1, y1]) =>
    extractCellTransparent(
      source,
      w * x0,
      h * y0,
      w * (x1 - x0),
      h * (y1 - y0),
      isEvilFishBg,
      frameW,
      frameH,
      8,
      0,
      cssFilter,
    ),
  );
  const fallback = extracted.find((c) => c !== null);
  if (!fallback) return null;

  for (let i = 0; i < extracted.length; i++) {
    ctx.drawImage(extracted[i] || fallback, i * frameW, 0);
  }
  return sheet;
}

/**
 * Background predicate for Minas_Submarinas_em_A__o_a3d6a9e1.png:
 * Removes bright underwater cyan/blue backdrop & diagonal sunbeam streaks
 * while BFS edge flood-fill stops cleanly at the dark ink outline of the mine.
 */
function isMineWaterBg(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const sat = max === 0 ? 0 : (max - min) / max;

  // Preserve thick dark ink outlines
  if (lum < 78) return false;
  // Preserve warm rusty orange/yellow metal, spikes & fiery explosion
  if (r > b + 16) return false;
  // Bright cyan/sky underwater backdrop & sunbeams
  if (b >= 150 && g >= 115 && b > r + 24) return true;
  // Deep uniform ocean blue behind the bottom-right explosion
  if (b >= 135 && b > r + 42 && b > g + 6) return true;
  // Soft pale caustic/sunbeam white-cyan highlights touching cell edges
  if (lum >= 205 && sat < 0.34 && b >= r - 2) return true;
  return false;
}

/**
 * Extracts HD transparent floating submarine mine (`128x128`, centered for smooth rotation)
 * and its fiery cartoon explosion (`160x160`, centered) from `Minas_Submarinas_em_A__o_a3d6a9e1.png`.
 */
export function buildSubmarineMineFromArt(
  source: HTMLImageElement,
): { mine: HTMLCanvasElement | null; explode: HTMLCanvasElement | null } {
  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  if (!w || !h) return { mine: null, explode: null };

  const extractCentered = (
    box: [number, number, number, number],
    targetSize: number,
    keepOnlyLargest: boolean,
    trimChainStub: boolean,
  ): HTMLCanvasElement | null => {
    const [x0, y0, x1, y1] = box;
    const sx = w * x0;
    const sy = h * y0;
    const sw = w * (x1 - x0);
    const sh = h * (y1 - y0);
    const cw = Math.max(16, Math.round(sw));
    const ch = Math.max(16, Math.round(sh));

    const work = document.createElement('canvas');
    work.width = cw;
    work.height = ch;
    const wCtx = work.getContext('2d', { willReadFrequently: true });
    if (!wCtx) return null;

    wCtx.drawImage(source, sx, sy, sw, sh, 0, 0, cw, ch);

    // Clip the narrow chain attachment directly below the sphere so the mine floats freely
    if (trimChainStub) {
      wCtx.clearRect(
        Math.round(cw * 0.44),
        Math.round(ch * 0.872),
        Math.round(cw * 0.17),
        ch - Math.round(ch * 0.872),
      );
    }

    const imgData = wCtx.getImageData(0, 0, cw, ch);
    const data = imgData.data;
    const total = cw * ch;
    const visited = new Uint8Array(total);
    const bgMask = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const tryPush = (x: number, y: number) => {
      const idx = y * cw + x;
      if (visited[idx]) return;
      visited[idx] = 1;
      const o = idx * 4;
      if (data[o + 3] < 20 || isMineWaterBg(data[o], data[o + 1], data[o + 2])) {
        bgMask[idx] = 1;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < cw; x++) {
      tryPush(x, 0);
      tryPush(x, ch - 1);
    }
    for (let y = 1; y < ch - 1; y++) {
      tryPush(0, y);
      tryPush(cw - 1, y);
    }

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % cw;
      const y = (idx - x) / cw;
      if (x > 0) tryPush(x - 1, y);
      if (x < cw - 1) tryPush(x + 1, y);
      if (y > 0) tryPush(x, y - 1);
      if (y < ch - 1) tryPush(x, y + 1);
    }

    for (let i = 0; i < total; i++) {
      if (bgMask[i]) data[i * 4 + 3] = 0;
    }

    // Soft 1px cyan de-fringe around dark/warm borders
    for (let y = 1; y < ch - 1; y++) {
      for (let x = 1; x < cw - 1; x++) {
        const idx = y * cw + x;
        if (bgMask[idx]) continue;
        if (!bgMask[idx - 1] && !bgMask[idx + 1] && !bgMask[idx - cw] && !bgMask[idx + cw]) continue;
        const o = idx * 4;
        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];
        if (b > r + 18 && g > 110 && r > 70) {
          data[o + 3] = Math.round(data[o + 3] * 0.25);
          data[o + 2] = Math.round((r + g) * 0.5);
        }
      }
    }

    let minX = cw;
    let minY = ch;
    let maxX = 0;
    let maxY = 0;
    let count = 0;

    if (keepOnlyLargest) {
      const compVisited = new Uint8Array(total);
      let bestPixels: number[] = [];
      const tempPixels: number[] = [];
      for (let i = 0; i < total; i++) {
        if (compVisited[i] || data[i * 4 + 3] < 90) continue;
        head = 0;
        tail = 0;
        queue[tail++] = i;
        compVisited[i] = 1;
        tempPixels.length = 0;
        let cMinX = cw;
        let cMinY = ch;
        let cMaxX = 0;
        let cMaxY = 0;

        while (head < tail) {
          const cur = queue[head++];
          tempPixels.push(cur);
          const x = cur % cw;
          const y = (cur - x) / cw;
          if (x < cMinX) cMinX = x;
          if (x > cMaxX) cMaxX = x;
          if (y < cMinY) cMinY = y;
          if (y > cMaxY) cMaxY = y;
          const pushN = (nx: number, ny: number) => {
            const ni = ny * cw + nx;
            if (!compVisited[ni] && data[ni * 4 + 3] >= 90) {
              compVisited[ni] = 1;
              queue[tail++] = ni;
            }
          };
          if (x > 0) pushN(x - 1, y);
          if (x < cw - 1) pushN(x + 1, y);
          if (y > 0) pushN(x, y - 1);
          if (y < ch - 1) pushN(x, y + 1);
        }

        if (tempPixels.length > bestPixels.length) {
          bestPixels = tempPixels.slice();
          minX = cMinX;
          minY = cMinY;
          maxX = cMaxX;
          maxY = cMaxY;
        }
      }
      count = bestPixels.length;
      if (count < 200) return null;

      const keep = new Uint8Array(total);
      for (let i = 0; i < bestPixels.length; i++) keep[bestPixels[i]] = 1;
      for (let i = 0; i < total; i++) {
        if (!keep[i]) data[i * 4 + 3] = 0;
      }
    } else {
      // Explosion frame: keep the fiery blast + nearby dark flying shards, drop tiny corner bubbles
      for (let y = 0; y < ch; y++) {
        for (let x = 0; x < cw; x++) {
          const idx = y * cw + x;
          const o = idx * 4;
          if (data[o + 3] < 80) continue;
          const r = data[o];
          const g = data[o + 1];
          const b = data[o + 2];
          if (b > r + 14 && g > 120) {
            data[o + 3] = 0;
            continue;
          }
          count++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
      if (count < 200) return null;
    }

    wCtx.putImageData(imgData, 0, 0);

    const bw = Math.max(1, maxX - minX + 1);
    const bh = Math.max(1, maxY - minY + 1);
    const pad = 6;
    const avail = targetSize - pad * 2;
    const scale = Math.min(avail / bw, avail / bh);
    const dw = bw * scale;
    const dh = bh * scale;

    const out = document.createElement('canvas');
    out.width = targetSize;
    out.height = targetSize;
    const oCtx = out.getContext('2d');
    if (!oCtx) return null;
    oCtx.imageSmoothingEnabled = true;
    oCtx.imageSmoothingQuality = 'high';
    oCtx.drawImage(
      work,
      minX,
      minY,
      bw,
      bh,
      (targetSize - dw) / 2,
      (targetSize - dh) / 2,
      dw,
      dh,
    );
    return out;
  };

  // Large hero mine on the left for maximum crispness (fallback to Idle mine top-right)
  const mine =
    extractCentered([0.052, 0.048, 0.372, 0.568], 128, true, true) ||
    extractCentered([0.635, 0.078, 0.778, 0.296], 128, true, true);

  // Fiery cartoon "Explosão" starburst on bottom-right
  const explode = extractCentered([0.798, 0.478, 0.996, 0.842], 160, false, false);

  return { mine, explode };
}

/**
 * Background predicate for Macacos_Vermelho_e_Verde_em_A__o_ac04040a.png:
 * Removes bright sky-blue/cyan cell backgrounds & outer white motion swooshes
 * while preserving the thick black-outlined red and green cartoon monkeys.
 */
function isMonkeySheetBg(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const sat = max === 0 ? 0 : (max - min) / max;

  if (lum < 78) return false;
  // Preserve red monkey fur, warm peach skin & yellow stars
  if (r > b + 20) return false;
  // Preserve vivid green monkey fur (g strongly beats both b and r)
  if (g > b + 22 && g > r + 10) return false;
  // Sky-blue / cyan cell backdrop
  if (b >= 148 && b > r + 24 && b >= g - 12) return true;
  // Outer translucent white motion/dust arcs touching cell edges
  if (lum >= 214 && sat < 0.24 && b >= r - 2) return true;
  return false;
}

/**
 * Extracts a 6-frame HD animated monkey sheet (`128x128` per frame) for `'red'` or `'green'`
 * from `Macacos_Vermelho_e_Verde_em_A__o_ac04040a.png` (facing right by default):
 *  0: Idle, 1: Walk, 2: Run, 3: Jump, 4: Attack (throw coconut), 5: Hurt
 */
export function buildMonkeySheetFromArt(
  source: HTMLImageElement,
  variant: 'red' | 'green',
): HTMLCanvasElement | null {
  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  if (!w || !h) return null;

  const frameW = 128;
  const frameH = 128;
  const sheet = document.createElement('canvas');
  sheet.width = frameW * 6;
  sheet.height = frameH;
  const ctx = sheet.getContext('2d');
  if (!ctx) return null;

  const boxes: Array<[number, number, number, number]> =
    variant === 'red'
      ? [
          [0.008, 0.495, 0.156, 0.706], // 0: Idle
          [0.160, 0.495, 0.312, 0.706], // 1: Walk
          [0.326, 0.495, 0.492, 0.706], // 2: Run
          [0.012, 0.755, 0.162, 0.985], // 3: Jump
          [0.156, 0.755, 0.358, 0.985], // 4: Attack
          [0.358, 0.755, 0.488, 0.985], // 5: Hurt
        ]
      : [
          [0.508, 0.495, 0.656, 0.706], // 0: Idle
          [0.664, 0.495, 0.818, 0.706], // 1: Walk
          [0.832, 0.495, 0.992, 0.706], // 2: Run
          [0.510, 0.755, 0.660, 0.985], // 3: Jump
          [0.654, 0.755, 0.858, 0.985], // 4: Attack
          [0.858, 0.755, 0.990, 0.985], // 5: Hurt
        ];

  const extracted = boxes.map(([x0, y0, x1, y1]) =>
    extractCellTransparent(
      source,
      w * x0,
      h * y0,
      w * (x1 - x0),
      h * (y1 - y0),
      isMonkeySheetBg,
      frameW,
      frameH,
      6,
      0,
    ),
  );

  const fallback = extracted.find((c) => c !== null);
  if (!fallback) return null;

  for (let i = 0; i < extracted.length; i++) {
    ctx.drawImage(extracted[i] || fallback, i * frameW, 0);
  }
  return sheet;
}

/**
 * Background predicate for Jetski_Vermelho_em_A__o_14a74aab.png:
 * Removes bright sky-blue, ocean waves, clouds, and outer white water splashes
 * while BFS stops sharply at the thick black ink outline of the red/white/charcoal Jetski.
 */
function isJetskiSheetBg(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const sat = max === 0 ? 0 : (max - min) / max;

  // Keep thick dark outlines and charcoal seat/hull
  if (lum < 88) return false;
  // Keep bold red Jetski body
  if (r > b + 24) return false;
  // Sky-blue & turquoise water backdrop
  if (b >= 132 && b > r + 18) return true;
  // Outer white water spray / foam / clouds touching border edges
  if (lum >= 198 && sat < 0.28 && b >= r - 4) return true;
  return false;
}

/**
 * Extracts the sleek HD transparent Red Jetski (`220x140`, facing right)
 * from `Jetski_Vermelho_em_A__o_14a74aab.png`.
 */
export function buildJetskiFromArt(source: HTMLImageElement): HTMLCanvasElement | null {
  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  if (!w || !h) return null;

  // Try huge top hero Jetski first, fallback to clean "Parado na Água" / "Idle" cell
  const candidates: Array<[number, number, number, number]> = [
    [0.242, 0.016, 0.778, 0.422],
    [0.515, 0.785, 0.742, 0.962],
    [0.012, 0.512, 0.232, 0.684],
  ];

  for (const [x0, y0, x1, y1] of candidates) {
    const cell = extractCellTransparent(
      source,
      w * x0,
      h * y0,
      w * (x1 - x0),
      h * (y1 - y0),
      isJetskiSheetBg,
      220,
      140,
      10,
      0,
    );
    if (cell) return cell;
  }
  return null;
}

/**
 * Background predicate for ocean-backdrop sheets (Buoys & Boats):
 * Removes bright sky-blue, turquoise ocean waves, clouds, and outer white splash foam
 * while BFS stops cleanly at thick black ink outlines (`lum < 84`).
 */
function isOceanSheetBg(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const sat = max === 0 ? 0 : (max - min) / max;

  if (lum < 84) return false;
  // Keep warm reds, oranges, yellows, wooden browns
  if (r > b + 20) return false;
  // Keep vivid green buoys/containers
  if (g > b + 26 && g > r + 14) return false;
  // Sky-blue & ocean turquoise backdrop
  if (b >= 130 && b > r + 16) return true;
  // Soft pale clouds & outer white foam splashes touching border edges
  if (lum >= 198 && sat < 0.28 && b >= r - 4) return true;
  return false;
}

/**
 * Extracts one of the 4 glowing Navigation Buoys (`112x140`, baseline-anchored)
 * from `Boias_de_Navega__o_em_A__o_0864d4a6.png`.
 */
export function buildBuoyFromArt(
  source: HTMLImageElement,
  color: 'red' | 'green' | 'yellow' | 'blue',
): HTMLCanvasElement | null {
  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  if (!w || !h) return null;

  const boxes: Record<'red' | 'green' | 'yellow' | 'blue', [number, number, number, number]> = {
    red: [0.042, 0.160, 0.258, 0.495],
    green: [0.282, 0.160, 0.488, 0.495],
    yellow: [0.512, 0.160, 0.712, 0.495],
    blue: [0.742, 0.160, 0.962, 0.495],
  };
  const [x0, y0, x1, y1] = boxes[color];

  return extractCellTransparent(
    source,
    w * x0,
    h * y0,
    w * (x1 - x0),
    h * (y1 - y0),
    isOceanSheetBg,
    112,
    140,
    4,
    0,
  );
}

/**
 * Extracts one of the 6 colorful cartoon boats (`200x140`, baseline-anchored)
 * from `Galeria_Colorida_de_Barcos_Cartoon_4cd8e9d8.png`.
 */
export function buildBoatFromArt(
  source: HTMLImageElement,
  kind: 'sail' | 'fish' | 'patrol' | 'pirate' | 'cargo' | 'speed',
): HTMLCanvasElement | null {
  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  if (!w || !h) return null;

  const boxes: Record<typeof kind, [number, number, number, number]> = {
    sail: [0.036, 0.074, 0.326, 0.478],
    fish: [0.340, 0.074, 0.658, 0.478],
    patrol: [0.680, 0.074, 0.978, 0.478],
    pirate: [0.024, 0.570, 0.322, 0.955],
    cargo: [0.342, 0.570, 0.652, 0.955],
    speed: [0.680, 0.570, 0.985, 0.955],
  };
  const [x0, y0, x1, y1] = boxes[kind];

  return extractCellTransparent(
    source,
    w * x0,
    h * y0,
    w * (x1 - x0),
    h * (y1 - y0),
    isOceanSheetBg,
    200,
    140,
    6,
    0,
  );
}

/**
 * Extracts the detailed metallic Underwater Scooter (`160x104`, facing right)
 * from `Scooter_Subaqu_tico_em_A__o_7e7a9ee6.png`.
 */
export function buildScooterFromArt(source: HTMLImageElement): HTMLCanvasElement | null {
  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  if (!w || !h) return null;

  // Prepare an intermediate canvas masking out the top-left title pill ("quático")
  const sx = Math.round(w * 0.184);
  const sy = Math.round(h * 0.004);
  const sw = Math.round(w * 0.422);
  const sh = Math.round(h * 0.388);
  const prep = document.createElement('canvas');
  prep.width = sw;
  prep.height = sh;
  const pCtx = prep.getContext('2d');
  if (!pCtx) return null;
  pCtx.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
  pCtx.clearRect(0, 0, Math.round(sw * 0.24), Math.round(sh * 0.22));

  const extracted = extractCellTransparent(
    prep,
    0,
    0,
    sw,
    sh,
    isOceanSheetBg,
    160,
    104,
    4,
    0,
  );
  if (!extracted) return null;

  // Flip horizontally so the handle/cord sit near Davi's hands (left) and the turbine shroud points right (+X)
  const flipped = document.createElement('canvas');
  flipped.width = extracted.width;
  flipped.height = extracted.height;
  const fCtx = flipped.getContext('2d');
  if (!fCtx) return extracted;
  fCtx.translate(flipped.width, 0);
  fCtx.scale(-1, 1);
  fCtx.drawImage(extracted, 0, 0);
  return flipped;
}

/**
 * Builds a 3-frame HD seated Jetski rider sheet (`144x136` per frame, facing right)
 * from `Davi2_2224cd57.jpg` so Davi genuinely sits on the Jetski saddle, grips the
 * handlebars, and bends his legs onto the side footwell:
 *  0: seated holding handlebars (smiling)
 *  1: seated jump/victory cheer (both arms raised)
 *  2: seated forward turbo lean (big racing grin)
 */
export function buildDaviJetskiSheetFromArt(source: HTMLImageElement): HTMLCanvasElement | null {
  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  if (!w || !h) return null;

  const cellW = w / 4;
  const rowRanges: Array<[number, number]> = [
    [0.0, 0.298],
    [0.282, 0.614],
    [0.598, 0.962],
  ];

  const extractPose = (col: number, row: number) => {
    const [ry0, ry1] = rowRanges[row];
    return extractCellTransparent(
      source,
      col * cellW + cellW * 0.012,
      h * ry0,
      cellW * 0.976,
      h * (ry1 - ry0),
      isDavi2Bg,
      128,
      160,
      2,
      0,
    );
  };

  const calmPose = extractPose(0, 1);
  const grinPose = extractPose(1, 0);
  const cheerPose = extractPose(2, 1);
  if (!calmPose && !grinPose) return null;

  const frameW = 144;
  const frameH = 136;
  const sheet = document.createElement('canvas');
  sheet.width = frameW * 3;
  sheet.height = frameH;
  const ctx = sheet.getContext('2d');
  if (!ctx) return null;

  const stripTorso = (pose: HTMLCanvasElement, keepArms: boolean): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    c.width = pose.width;
    c.height = pose.height;
    const tCtx = c.getContext('2d', { willReadFrequently: true })!;
    tCtx.drawImage(pose, 0, 0);
    // Clip off standing legs & lower shorts below waist (~y=101)
    tCtx.clearRect(0, 101, c.width, c.height - 101);
    if (!keepArms) {
      // Clip standing arms outside chest width below shoulder height so riding arms attach cleanly
      tCtx.clearRect(0, 72, 43, 32);
      tCtx.clearRect(84, 72, c.width - 84, 32);
    }
    return c;
  };

  const drawSeatedLegs = (cCtx: CanvasRenderingContext2D, hipX: number, hipY: number) => {
    const outline = '#1E1B18';
    cCtx.save();
    cCtx.lineJoin = 'round';
    cCtx.lineCap = 'round';

    // Far-side sneaker tip tucked slightly behind/underneath for depth
    cCtx.fillStyle = '#B91C1C';
    cCtx.strokeStyle = outline;
    cCtx.lineWidth = 2.4;
    cCtx.beginPath();
    cCtx.roundRect(hipX + 18, hipY + 24, 22, 11, 5);
    cCtx.fill();
    cCtx.stroke();

    // Near lower leg (warm skin calf going from knee down to ankle)
    cCtx.strokeStyle = outline;
    cCtx.lineWidth = 13;
    cCtx.beginPath();
    cCtx.moveTo(hipX + 34, hipY + 8);
    cCtx.lineTo(hipX + 27, hipY + 26);
    cCtx.stroke();
    cCtx.strokeStyle = '#F7C59F';
    cCtx.lineWidth = 8;
    cCtx.beginPath();
    cCtx.moveTo(hipX + 34, hipY + 8);
    cCtx.lineTo(hipX + 27, hipY + 26);
    cCtx.stroke();

    // Seated royal-blue shorts (hip resting flat on saddle, thigh angled forward to bent knee)
    cCtx.fillStyle = '#1D4ED8';
    cCtx.strokeStyle = outline;
    cCtx.lineWidth = 3;
    cCtx.beginPath();
    cCtx.moveTo(hipX - 15, hipY - 5);
    cCtx.quadraticCurveTo(hipX + 4, hipY - 8, hipX + 36, hipY + 2);
    cCtx.quadraticCurveTo(hipX + 41, hipY + 9, hipX + 34, hipY + 14);
    cCtx.lineTo(hipX + 6, hipY + 11);
    cCtx.quadraticCurveTo(hipX - 14, hipY + 12, hipX - 17, hipY + 4);
    cCtx.closePath();
    cCtx.fill();
    cCtx.stroke();

    // Crisp darker-blue shorts crease + side stripe
    cCtx.strokeStyle = '#1E3A8A';
    cCtx.lineWidth = 2;
    cCtx.beginPath();
    cCtx.moveTo(hipX + 6, hipY + 5);
    cCtx.lineTo(hipX + 24, hipY + 7);
    cCtx.stroke();

    // Red-and-white sneaker resting in the Jetski footwell
    cCtx.save();
    cCtx.translate(hipX + 24, hipY + 28);
    cCtx.rotate(0.08);
    // Red upper
    cCtx.fillStyle = '#DC2626';
    cCtx.strokeStyle = outline;
    cCtx.lineWidth = 2.8;
    cCtx.beginPath();
    cCtx.roundRect(-7, -6, 25, 13, 6);
    cCtx.fill();
    cCtx.stroke();
    // White ankle collar & laces patch
    cCtx.fillStyle = '#FFFFFF';
    cCtx.beginPath();
    cCtx.roundRect(-4, -5, 10, 5, 2.5);
    cCtx.fill();
    // White rubber sole & toe cap
    cCtx.fillStyle = '#FFFFFF';
    cCtx.strokeStyle = outline;
    cCtx.lineWidth = 2.4;
    cCtx.beginPath();
    cCtx.roundRect(-7, 3.5, 26, 5.5, 2.8);
    cCtx.fill();
    cCtx.stroke();
    cCtx.restore();

    cCtx.restore();
  };

  const drawHandlebarArm = (
    cCtx: CanvasRenderingContext2D,
    shX: number,
    shY: number,
    handX: number,
    handY: number,
    far: boolean,
  ) => {
    const outline = '#1E1B18';
    cCtx.save();
    cCtx.lineCap = 'round';
    cCtx.lineJoin = 'round';
    const elbowX = (shX + handX) * 0.48 + 3;
    const elbowY = (shY + handY) * 0.52 + 5;

    // Forearm (warm skin)
    cCtx.strokeStyle = outline;
    cCtx.lineWidth = 12;
    cCtx.beginPath();
    cCtx.moveTo(elbowX, elbowY);
    cCtx.lineTo(handX, handY);
    cCtx.stroke();
    cCtx.strokeStyle = far ? '#DFA87F' : '#F7C59F';
    cCtx.lineWidth = 7.2;
    cCtx.beginPath();
    cCtx.moveTo(elbowX, elbowY);
    cCtx.lineTo(handX, handY);
    cCtx.stroke();

    // Red spider-shirt upper sleeve
    cCtx.strokeStyle = outline;
    cCtx.lineWidth = 13.5;
    cCtx.beginPath();
    cCtx.moveTo(shX, shY);
    cCtx.lineTo(elbowX, elbowY);
    cCtx.stroke();
    cCtx.strokeStyle = far ? '#B91C1C' : '#DC2626';
    cCtx.lineWidth = 8.5;
    cCtx.beginPath();
    cCtx.moveTo(shX, shY);
    cCtx.lineTo(elbowX, elbowY);
    cCtx.stroke();

    // Closed cartoon fist gripping handlebar
    cCtx.fillStyle = far ? '#DFA87F' : '#F7C59F';
    cCtx.strokeStyle = outline;
    cCtx.lineWidth = 2.6;
    cCtx.beginPath();
    cCtx.arc(handX + 2, handY, 6, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.stroke();
    cCtx.restore();
  };

  const renderFrame = (
    slot: number,
    sourcePose: HTMLCanvasElement,
    leanRad: number,
    cheering: boolean,
  ) => {
    const ox = slot * frameW;
    const hipX = ox + 59;
    const hipY = 93;
    const torsoCanvas = stripTorso(sourcePose, cheering);

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (!cheering) {
      // Far arm behind torso gripping left handlebar
      drawHandlebarArm(ctx, ox + 73, 66, ox + 112, 62, true);
    }

    // Seated hips, bent thigh, shin & sneaker
    drawSeatedLegs(ctx, hipX, hipY);

    // Upper body + head leaned slightly forward from the hip
    ctx.save();
    ctx.translate(hipX - 1, hipY - 2);
    ctx.rotate(leanRad);
    const scale = 0.88;
    // Anchor waist (x=64, y=97 in 128x160) right into the seated shorts waistband
    ctx.drawImage(torsoCanvas, -64 * scale, -97 * scale, 128 * scale, 160 * scale);
    ctx.restore();

    if (!cheering) {
      // Near arm reaching forward to grip the right handlebar
      drawHandlebarArm(ctx, ox + 66 + Math.sin(leanRad) * 18, 69, ox + 115, 65, false);
    }

    ctx.restore();
  };

  renderFrame(0, calmPose || grinPose!, 0.16, false);
  renderFrame(1, cheerPose || calmPose || grinPose!, 0.08, true);
  renderFrame(2, grinPose || calmPose!, 0.25, false);

  return sheet;
}

/**
 * Builds a 3-frame HD Hang Glider (Asa Delta) + Davi sprite sheet (`224x160` per frame, facing right)
 * matching the orange/blue/white delta wing & harness from Gemini_Generated_Image_6d320167ba582455_274ee53e.jpeg
 * with Davi suspended horizontally gripping the control bar:
 *  0: Steady glide
 *  1: Turbo Boost (nose pitched up slightly + cyan-white jet wind flame behind)
 *  2: Dive / Bank (nose pitched down slightly)
 */
export function buildDaviHangGliderSheetFromArt(source: HTMLImageElement): HTMLCanvasElement | null {
  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  if (!w || !h) return null;

  const cellW = w / 4;
  const extractPose = (col: number, row0: number, row1: number) =>
    extractCellTransparent(
      source,
      col * cellW + cellW * 0.012,
      h * row0,
      cellW * 0.976,
      h * (row1 - row0),
      isDavi2Bg,
      128,
      160,
      2,
      0,
    );

  const smilePose = extractPose(1, 0.0, 0.298) || extractPose(0, 0.282, 0.614);
  if (!smilePose) return null;

  // Strip standing legs below waist (~y=99) and standing outer arms so flying limbs attach cleanly
  const torso = document.createElement('canvas');
  torso.width = smilePose.width;
  torso.height = smilePose.height;
  const tCtx = torso.getContext('2d', { willReadFrequently: true })!;
  tCtx.drawImage(smilePose, 0, 0);
  tCtx.clearRect(0, 99, torso.width, torso.height - 99);
  tCtx.clearRect(0, 70, 42, 32);
  tCtx.clearRect(86, 70, torso.width - 86, 32);

  const frameW = 224;
  const frameH = 160;
  const sheet = document.createElement('canvas');
  sheet.width = frameW * 3;
  sheet.height = frameH;
  const ctx = sheet.getContext('2d');
  if (!ctx) return null;

  const drawFrame = (slot: number, pitchRad: number, boostFlame: boolean) => {
    const ox = slot * frameW;
    ctx.save();
    ctx.translate(ox + frameW * 0.5, frameH * 0.54);
    ctx.rotate(pitchRad);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const outline = '#1E293B';

    // 1. Optional rear wind/jet booster flame when Boost is active!
    if (boostFlame) {
      const grad = ctx.createLinearGradient(-105, -22, -30, -22);
      grad.addColorStop(0, 'rgba(224, 242, 254, 0)');
      grad.addColorStop(0.45, 'rgba(56, 189, 248, 0.85)');
      grad.addColorStop(1, '#FFFFFF');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-30, -26);
      ctx.quadraticCurveTo(-78, -38, -108, -22);
      ctx.quadraticCurveTo(-76, -8, -30, -16);
      ctx.closePath();
      ctx.fill();
    }

    // 2. Rear stabilizer / booster tube on the glider keel
    ctx.fillStyle = '#64748B';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-42, -26, 38, 10, 4);
    ctx.fill();
    ctx.stroke();

    // 3. Far-side A-frame downtube behind rider
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(14, -46);
    ctx.lineTo(36, 16);
    ctx.stroke();

    // 4. Davi flying horizontally suspended in harness beneath the wing!
    ctx.save();
    // Suspension harness strap from keel to Davi's waist
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(6, -34);
    ctx.lineTo(-14, -6);
    ctx.stroke();

    // Horizontal trailing legs (blue shorts, skin calves, red & white sneakers)
    // Far leg slightly higher
    ctx.fillStyle = '#1E3A8A';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-48, -6, 28, 11, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#DFA87F';
    ctx.fillRect(-66, -4, 20, 7);
    ctx.strokeRect(-66, -4, 20, 7);
    ctx.fillStyle = '#B91C1C';
    ctx.beginPath();
    ctx.roundRect(-80, -6, 16, 11, 4);
    ctx.fill();
    ctx.stroke();

    // Near leg
    ctx.fillStyle = '#1D4ED8';
    ctx.beginPath();
    ctx.roundRect(-46, 0, 30, 12, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F7C59F';
    ctx.fillRect(-66, 2, 22, 8);
    ctx.strokeRect(-66, 2, 22, 8);
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.roundRect(-84, 0, 20, 12, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-84, 8, 20, 3.5);

    // Davi's extracted upper body + head tilted forward (~52 deg)
    ctx.save();
    ctx.translate(-14, 4);
    ctx.rotate(0.86);
    const tScale = 0.68;
    ctx.drawImage(torso, -64 * tScale, -97 * tScale, 128 * tScale, 160 * tScale);
    ctx.restore();

    // Arms reaching forward to grip the metallic control bar (x=34, y=15)
    ctx.strokeStyle = outline;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(6, -2);
    ctx.lineTo(22, 8);
    ctx.lineTo(35, 16);
    ctx.stroke();
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(6, -2);
    ctx.lineTo(20, 6);
    ctx.stroke();
    ctx.strokeStyle = '#F7C59F';
    ctx.lineWidth = 5.6;
    ctx.beginPath();
    ctx.moveTo(20, 6);
    ctx.lineTo(35, 16);
    ctx.stroke();
    ctx.fillStyle = '#F7C59F';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(36, 16, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 5. Near A-frame control bar + bottom grip bar
    ctx.strokeStyle = outline;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(16, -42);
    ctx.lineTo(36, 18);
    ctx.lineTo(-4, 18);
    ctx.stroke();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(16, -42);
    ctx.lineTo(36, 18);
    ctx.lineTo(-4, 18);
    ctx.stroke();

    // 6. Signature Orange, Royal-Blue & Cream-White Delta Sail Wing!
    // Underwing cream-white ribbed section
    ctx.fillStyle = '#FFF7ED';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-98, -22);
    ctx.lineTo(24, -66);
    ctx.lineTo(96, -28);
    ctx.lineTo(14, -38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rib lines under sail
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.35)';
    ctx.lineWidth = 2;
    [[-64, -27], [-32, -33], [0, -37], [46, -33]].forEach(([rx, ry]) => {
      ctx.beginPath();
      ctx.moveTo(22, -60);
      ctx.lineTo(rx, ry);
      ctx.stroke();
    });

    // Royal-blue inner delta chevron
    ctx.fillStyle = '#1D4ED8';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-84, -25);
    ctx.lineTo(24, -66);
    ctx.lineTo(82, -30);
    ctx.lineTo(22, -48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Vibrant orange leading-edge wing spar
    ctx.fillStyle = '#F97316';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-102, -20);
    ctx.lineTo(24, -70);
    ctx.lineTo(102, -26);
    ctx.lineTo(86, -24);
    ctx.lineTo(24, -58);
    ctx.lineTo(-88, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Kingpost mast & tension cables on top
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(14, -68);
    ctx.lineTo(10, -82);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(10, -82);
    ctx.lineTo(-82, -24);
    ctx.moveTo(10, -82);
    ctx.lineTo(88, -30);
    ctx.stroke();

    ctx.restore();
  };

  drawFrame(0, 0.0, false);
  drawFrame(1, -0.09, true);
  drawFrame(2, 0.14, false);
  return sheet;
}
