/**
 * Where the flowers of «سجلّي › بستان» sit in a bed (owner request 2026-12-19; the beds come from practice-core
 * `gardenBeds`). A bed is drawn as one SVG, so a tap is mapped back to its flower here.
 * - Week: one column per day, the flower in its day's column (the bed keeps the days' places under their header).
 * - Month: the flowers follow each other in date order and wrap onto as many lines as the width needs.
 * In Arabic the first place is on the right.
 */

import { FLOWER_BOX, type LocalDate } from '@thekra/practice-core';

export const WEEK_FLOWER_SCALE = 1.25;
export const MONTH_FLOWER_SCALE = 0.84;
const WEEK_ROW_HEIGHT = 40;
const MONTH_GAP_X = 2;
const MONTH_GAP_Y = 4;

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

/** The place of every flower in a bed `width` points wide. `days` (the week's seven) gives each flower its day's column. */
export function plotFlowers(flowers: readonly LocalDate[], width: number, rtl: boolean, days?: readonly LocalDate[]): FlowerPlot {
  const scale = days ? WEEK_FLOWER_SCALE : MONTH_FLOWER_SCALE;
  const w = FLOWER_BOX.width * scale;
  const h = FLOWER_BOX.height * scale;
  const place = (start: number) => (rtl ? width - start - w : start);
  if (days) {
    const column = width / days.length;
    const spots = flowers.flatMap((date) => {
      const c = days.indexOf(date);
      return c < 0 ? [] : [{ date, x: place(column * c + (column - w) / 2), y: WEEK_ROW_HEIGHT - h }];
    });
    return { spots, scale, width: w, height: h, bedHeight: WEEK_ROW_HEIGHT };
  }
  const perLine = Math.max(1, Math.floor((width + MONTH_GAP_X) / (w + MONTH_GAP_X)));
  const spots = flowers.map((date, i) => ({
    date,
    x: place((i % perLine) * (w + MONTH_GAP_X)),
    y: Math.floor(i / perLine) * (h + MONTH_GAP_Y),
  }));
  const lines = Math.max(1, Math.ceil(flowers.length / perLine));
  return { spots, scale, width: w, height: h, bedHeight: lines * h + (lines - 1) * MONTH_GAP_Y };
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
