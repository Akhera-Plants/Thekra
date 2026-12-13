export type TBetaNoteKind = 'LOOK' | 'WORDING' | 'BUG' | 'IDEA';
export type TBetaNoteStatus = 'NEW' | 'IN_PROGRESS' | 'DONE' | 'DEFERRED';
export type TBetaNotePlatform = 'web' | 'android' | 'ios';

/** Where a note points: a CSS path from <body> and the element's text when it was marked, to find it again. */
export interface IBetaNoteAnchor {
  selector: string;
  text: string;
}

/** A note as the server returns it to its writer (GET /beta-notes). */
export interface IBetaNote {
  id: string;
  platform: TBetaNotePlatform;
  /** The page path without the locale, e.g. «/practice». */
  path: string;
  kind: TBetaNoteKind;
  anchors: IBetaNoteAnchor[];
  body: string;
  status: TBetaNoteStatus;
  hasScreenshot: boolean;
  createdAt: string;
  updatedAt: string;
}

/** POST /beta-notes. */
export interface ICreateBetaNoteRequest extends IBetaNoteDraft {
  deviceKey: string;
  platform: TBetaNotePlatform;
  path: string;
  anchors: IBetaNoteAnchor[];
  viewport: { width: number; height: number };
}

/** PATCH /beta-notes/:id. */
export interface IUpdateBetaNoteRequest extends IBetaNoteDraft {
  deviceKey: string;
}

/** A web anchor (selector and text) or an app anchor (a point on the screen, 0–1 of its width and height). */
export interface IAdminBetaNoteAnchor {
  selector?: string;
  text?: string;
  x?: number;
  y?: number;
}

/** A note on the desk (GET /admin/beta-notes): the writer's note plus what only the owner sees. */
export interface IAdminBetaNote extends Omit<IBetaNote, 'anchors'> {
  anchors: IAdminBetaNoteAnchor[];
  viewport: { width: number; height: number } | null;
  appVersion: string | null;
  ownerNote: string | null;
  userId: string | null;
  /** The first characters of the device key, to group one tester's notes. */
  device: string;
}

export interface IAdminBetaNotesQuery {
  status?: TBetaNoteStatus;
  page?: number;
}

export interface IBetaNoteDraft {
  kind: TBetaNoteKind;
  body: string;
}

/** A marked element's box in document coordinates (so it scrolls with the page). */
export interface IAnchorBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** A pin placed on the page for one marked element of a note. */
export interface IPlacedPin {
  key: string;
  number: number;
  box: IAnchorBox;
  isActive: boolean;
  onOpen: () => void;
}
