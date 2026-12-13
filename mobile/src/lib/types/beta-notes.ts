/** Beta testers' notes (the «ملاحظة» button), as /v1/beta-notes takes and returns them. */
export type BetaNoteKind = 'LOOK' | 'WORDING' | 'BUG' | 'IDEA';

/** Where the tester tapped, as a fraction (0–1) of the screen's width and height. */
export interface BetaNotePoint {
  x: number;
  y: number;
}

export interface BetaNote {
  id: string;
  path: string;
  kind: BetaNoteKind;
  body: string;
  anchors: BetaNotePoint[];
  hasScreenshot: boolean;
  createdAt: string;
}

export interface BetaNoteDraft {
  kind: BetaNoteKind;
  body: string;
}

export interface CreateBetaNoteRequest extends BetaNoteDraft {
  deviceKey: string;
  platform: 'android' | 'ios';
  path: string;
  anchors: BetaNotePoint[];
  viewport: { width: number; height: number };
  appVersion?: string;
}
