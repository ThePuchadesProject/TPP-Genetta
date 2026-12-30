import type { MultiViewLayout, MultiViewSlotRect } from '../shared/types.js';

export const VALID_MULTIVIEW_LAYOUTS = new Set<MultiViewLayout>([
  'single',
  'split-h',
  'split-h-16x9',
  'split-h-70-30',
  'split-h-30-70',
  'split-h-16x9-70-30',
  'split-h-16x9-30-70',
  'split-v',
  'split-v-70-30',
  'triple-cols',
  'triple-16x9',
  'focus-side',
  'focus-bottom',
  'quad',
]);

export function getSlotCountForLayout(
  layout: MultiViewLayout,
  openTabCount: number,
): number {
  switch (layout) {
    case 'single':
      return 1;
    case 'split-h':
    case 'split-h-16x9':
    case 'split-h-70-30':
    case 'split-h-30-70':
    case 'split-h-16x9-70-30':
    case 'split-h-16x9-30-70':
    case 'split-v':
    case 'split-v-70-30':
      return 2;
    case 'triple-cols':
    case 'triple-16x9':
      return 3;
    case 'focus-side':
    case 'focus-bottom':
      return Math.max(2, Math.min(4, openTabCount));
    case 'quad':
      return 4;
  }
}

function clampDim(val: number): number {
  return Math.max(0, Math.floor(val));
}

export function computeMultiViewRects(
  layout: MultiViewLayout,
  stageX: number,
  stageY: number,
  stageW: number,
  stageH: number,
  rawGap: number,
  slotTabIds: Array<string | null>,
): MultiViewSlotRect[] {
  const x0 = Math.floor(stageX);
  const y0 = Math.floor(stageY);
  const w0 = clampDim(stageW);
  const h0 = clampDim(stageH);
  const gap = Math.max(0, Math.floor(rawGap));

  if (layout === 'single') {
    return [
      {
        slotIndex: 0,
        tabId: slotTabIds[0] ?? null,
        x: x0,
        y: y0,
        width: w0,
        height: h0,
      },
    ];
  }

  if (layout === 'split-h') {
    const cellW = clampDim((w0 - gap * 3) / 2);
    const cellH = clampDim(h0 - gap * 2);
    const rightW = clampDim(w0 - gap * 3 - cellW);
    return [
      {
        slotIndex: 0,
        tabId: slotTabIds[0] ?? null,
        x: x0 + gap,
        y: y0 + gap,
        width: cellW,
        height: cellH,
      },
      {
        slotIndex: 1,
        tabId: slotTabIds[1] ?? null,
        x: x0 + gap * 2 + cellW,
        y: y0 + gap,
        width: rightW,
        height: cellH,
      },
    ];
  }

  if (layout === 'split-h-16x9') {
    const cellW = clampDim((w0 - gap * 3) / 2);
    const maxH = clampDim(h0 - gap * 2);
    const cellH = Math.min(maxH, Math.round((cellW * 9) / 16));
    const centeredY = y0 + Math.floor((h0 - cellH) / 2);
    const rightW = clampDim(w0 - gap * 3 - cellW);
    return [
      {
        slotIndex: 0,
        tabId: slotTabIds[0] ?? null,
        x: x0 + gap,
        y: centeredY,
        width: cellW,
        height: cellH,
      },
      {
        slotIndex: 1,
        tabId: slotTabIds[1] ?? null,
        x: x0 + gap * 2 + cellW,
        y: centeredY,
        width: rightW,
        height: cellH,
      },
    ];
  }

  if (layout === 'split-h-70-30' || layout === 'split-h-30-70') {
    const ratio = layout === 'split-h-70-30' ? 0.7 : 0.3;
    const availW = clampDim(w0 - gap * 3);
    const leftW = clampDim(availW * ratio);
    const rightW = clampDim(availW - leftW);
    const cellH = clampDim(h0 - gap * 2);
    return [
      {
        slotIndex: 0,
        tabId: slotTabIds[0] ?? null,
        x: x0 + gap,
        y: y0 + gap,
        width: leftW,
        height: cellH,
      },
      {
        slotIndex: 1,
        tabId: slotTabIds[1] ?? null,
        x: x0 + gap * 2 + leftW,
        y: y0 + gap,
        width: rightW,
        height: cellH,
      },
    ];
  }

  if (layout === 'split-h-16x9-70-30' || layout === 'split-h-16x9-30-70') {
    const ratio = layout === 'split-h-16x9-70-30' ? 0.7 : 0.3;
    const availW = clampDim(w0 - gap * 3);
    const leftW = clampDim(availW * ratio);
    const rightW = clampDim(availW - leftW);
    const maxH = clampDim(h0 - gap * 2);
    const leftH = Math.min(maxH, Math.round((leftW * 9) / 16));
    const rightH = Math.min(maxH, Math.round((rightW * 9) / 16));
    const leftY = y0 + Math.floor((h0 - leftH) / 2);
    const rightY = y0 + Math.floor((h0 - rightH) / 2);
    return [
      {
        slotIndex: 0,
        tabId: slotTabIds[0] ?? null,
        x: x0 + gap,
        y: leftY,
        width: leftW,
        height: leftH,
      },
      {
        slotIndex: 1,
        tabId: slotTabIds[1] ?? null,
        x: x0 + gap * 2 + leftW,
        y: rightY,
        width: rightW,
        height: rightH,
      },
    ];
  }

  if (layout === 'triple-cols') {
    const availW = clampDim(w0 - gap * 4);
    const colW = Math.floor(availW / 3);
    const lastW = clampDim(availW - colW * 2);
    const cellH = clampDim(h0 - gap * 2);
    return [
      {
        slotIndex: 0,
        tabId: slotTabIds[0] ?? null,
        x: x0 + gap,
        y: y0 + gap,
        width: colW,
        height: cellH,
      },
      {
        slotIndex: 1,
        tabId: slotTabIds[1] ?? null,
        x: x0 + gap * 2 + colW,
        y: y0 + gap,
        width: colW,
        height: cellH,
      },
      {
        slotIndex: 2,
        tabId: slotTabIds[2] ?? null,
        x: x0 + gap * 3 + colW * 2,
        y: y0 + gap,
        width: lastW,
        height: cellH,
      },
    ];
  }

  if (layout === 'triple-16x9') {
    const wByWidth = (w0 - gap * 3) / 2;
    const maxRowH = (h0 - gap * 3) / 2;
    const wByHeight = (maxRowH * 16) / 9;
    const paneW = clampDim(Math.min(wByWidth, wByHeight));
    const paneH = clampDim(Math.round((paneW * 9) / 16));
    const totalH = paneH * 2 + gap;
    const startY = y0 + Math.floor((h0 - totalH) / 2);
    const topX = x0 + Math.floor((w0 - paneW) / 2);
    const botRowW = paneW * 2 + gap;
    const botStartX = x0 + Math.floor((w0 - botRowW) / 2);
    return [
      {
        slotIndex: 0,
        tabId: slotTabIds[0] ?? null,
        x: topX,
        y: startY,
        width: paneW,
        height: paneH,
      },
      {
        slotIndex: 1,
        tabId: slotTabIds[1] ?? null,
        x: botStartX,
        y: startY + paneH + gap,
        width: paneW,
        height: paneH,
      },
      {
        slotIndex: 2,
        tabId: slotTabIds[2] ?? null,
        x: botStartX + paneW + gap,
        y: startY + paneH + gap,
        width: paneW,
        height: paneH,
      },
    ];
  }

  if (layout === 'split-v') {
    const cellW = clampDim(w0 - gap * 2);
    const cellH = clampDim((h0 - gap * 3) / 2);
    const botH = clampDim(h0 - gap * 3 - cellH);
    return [
      {
        slotIndex: 0,
        tabId: slotTabIds[0] ?? null,
        x: x0 + gap,
        y: y0 + gap,
        width: cellW,
        height: cellH,
      },
      {
        slotIndex: 1,
        tabId: slotTabIds[1] ?? null,
        x: x0 + gap,
        y: y0 + gap * 2 + cellH,
        width: cellW,
        height: botH,
      },
    ];
  }

  if (layout === 'split-v-70-30') {
    const cellW = clampDim(w0 - gap * 2);
    const availH = clampDim(h0 - gap * 3);
    const topH = clampDim(availH * 0.7);
    const botH = clampDim(availH - topH);
    return [
      {
        slotIndex: 0,
        tabId: slotTabIds[0] ?? null,
        x: x0 + gap,
        y: y0 + gap,
        width: cellW,
        height: topH,
      },
      {
        slotIndex: 1,
        tabId: slotTabIds[1] ?? null,
        x: x0 + gap,
        y: y0 + gap * 2 + topH,
        width: cellW,
        height: botH,
      },
    ];
  }

  if (layout === 'focus-bottom') {
    const totalSlots = Math.max(2, Math.min(4, slotTabIds.length || 2));
    const sideCount = totalSlots - 1;
    const mainW = clampDim(w0 - gap * 2);
    const availH = clampDim(h0 - gap * 3);
    const mainH = clampDim(availH * 0.68);
    const botH = clampDim(availH - mainH);
    const rects: MultiViewSlotRect[] = [
      {
        slotIndex: 0,
        tabId: slotTabIds[0] ?? null,
        x: x0 + gap,
        y: y0 + gap,
        width: mainW,
        height: mainH,
      },
    ];

    const sideTotalW = clampDim(w0 - gap * (sideCount + 1));
    const baseSideW = Math.floor(sideTotalW / sideCount);
    let curX = x0 + gap;
    for (let i = 0; i < sideCount; i++) {
      const w = i === sideCount - 1 ? clampDim(sideTotalW - baseSideW * i) : baseSideW;
      rects.push({
        slotIndex: i + 1,
        tabId: slotTabIds[i + 1] ?? null,
        x: curX,
        y: y0 + gap * 2 + mainH,
        width: w,
        height: botH,
      });
      curX += w + gap;
    }
    return rects;
  }

  if (layout === 'focus-side') {
    const totalSlots = Math.max(2, Math.min(4, slotTabIds.length || 2));
    const sideCount = totalSlots - 1;
    const availW = clampDim(w0 - gap * 3);
    const mainW = clampDim(availW * 0.68);
    const sideW = clampDim(availW - mainW);
    const mainH = clampDim(h0 - gap * 2);
    const rects: MultiViewSlotRect[] = [
      {
        slotIndex: 0,
        tabId: slotTabIds[0] ?? null,
        x: x0 + gap,
        y: y0 + gap,
        width: mainW,
        height: mainH,
      },
    ];

    const sideTotalH = clampDim(h0 - gap * (sideCount + 1));
    const baseSideH = Math.floor(sideTotalH / sideCount);
    let curY = y0 + gap;
    for (let i = 0; i < sideCount; i++) {
      const h = i === sideCount - 1 ? clampDim(sideTotalH - baseSideH * i) : baseSideH;
      rects.push({
        slotIndex: i + 1,
        tabId: slotTabIds[i + 1] ?? null,
        x: x0 + gap * 2 + mainW,
        y: curY,
        width: sideW,
        height: h,
      });
      curY += h + gap;
    }
    return rects;
  }

  // quad (2x2)
  const cellW = clampDim((w0 - gap * 3) / 2);
  const rightW = clampDim(w0 - gap * 3 - cellW);
  const cellH = clampDim((h0 - gap * 3) / 2);
  const botH = clampDim(h0 - gap * 3 - cellH);
  return [
    {
      slotIndex: 0,
      tabId: slotTabIds[0] ?? null,
      x: x0 + gap,
      y: y0 + gap,
      width: cellW,
      height: cellH,
    },
    {
      slotIndex: 1,
      tabId: slotTabIds[1] ?? null,
      x: x0 + gap * 2 + cellW,
      y: y0 + gap,
      width: rightW,
      height: cellH,
    },
    {
      slotIndex: 2,
      tabId: slotTabIds[2] ?? null,
      x: x0 + gap,
      y: y0 + gap * 2 + cellH,
      width: cellW,
      height: botH,
    },
    {
      slotIndex: 3,
      tabId: slotTabIds[3] ?? null,
      x: x0 + gap * 2 + cellW,
      y: y0 + gap * 2 + cellH,
      width: rightW,
      height: botH,
    },
  ];
}
