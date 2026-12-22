/**
 * Where the flowers of «سجلّي › بستان العادات» sit in a bed (owner request 2026-12-19; the beds come from practice-core
 * `gardenBeds`). A bed is drawn as one SVG, so a tap is mapped back to its flower here. The month's flowers follow each
 * other in date order and wrap onto as many lines as the width needs; in Arabic the first place is on the right.
 */

import { FLOWER_BOX, type LocalDate } from '@thekra/practice-core';

export const FLOWER_SCALE = 0.84;
const GAP_X = 2;
const GAP_Y = 4;

export interface FlowerSpot {
  date: LocalDate;
  /** The flower box's top-left, in the bed's own points. */
  x: number;
  y: number;
}

export interface FlowerPlot {
  spots: FlowerSpot[];
  scale: number;
  /** The flower box at this scale. */
  width: number;
  height: number;
  /** The bed's height. */
  bedHeight: number;
}

/** The place of every flower in a bed `width` points wide. */
export function plotFlowers(flowers: readonly LocalDate[], width: number, rtl: boolean): FlowerPlot {
  const w = FLOWER_BOX.width * FLOWER_SCALE;
  const h = FLOWER_BOX.height * FLOWER_SCALE;
  const perLine = Math.max(1, Math.floor((width + GAP_X) / (w + GAP_X)));
  const spots = flowers.map((date, i) => {
    const start = (i % perLine) * (w + GAP_X);
    return { date, x: rtl ? width - start - w : start, y: Math.floor(i / perLine) * (h + GAP_Y) };
  });
  const lines = Math.max(1, Math.ceil(flowers.length / perLine));
  return { spots, scale: FLOWER_SCALE, width: w, height: h, bedHeight: lines * h + (lines - 1) * GAP_Y };
}

/**
 * The flower a tap at (x, y) means: the nearest one whose box, grown by half a box each side, holds the point (a small
 * flower stays easy to hit); a tap on bare ground means the latest flower. Null for a bed without flowers.
 */
export function flowerAt(plot: FlowerPlot, x: number, y: number): LocalDate | null {
  let best: FlowerSpot | null = null;
  let bestDistance = Infinity;
  for (const spot of plot.spots) {
    const dx = Math.abs(x - (spot.x + plot.width / 2));
    const dy = Math.abs(y - (spot.y + plot.height / 2));
    if (dx > plot.width || dy > plot.height) continue;
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      best = spot;
      bestDistance = distance;
    }
  }
  return best?.date ?? plot.spots[plot.spots.length - 1]?.date ?? null;
}
