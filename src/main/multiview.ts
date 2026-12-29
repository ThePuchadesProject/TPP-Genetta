import type { MultiViewLayout, MultiViewSlotRect } from '../shared/types.js';

export const VALID_MULTIVIEW_LAYOUTS = new Set<MultiViewLayout>([
  'single',
  'split-h',
  'split-h-16x9',
  'split-v',
  'focus-side',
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
    case 'split-v':
      return 2;
    case 'focus-side':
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
