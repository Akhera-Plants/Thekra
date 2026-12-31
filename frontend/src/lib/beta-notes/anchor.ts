import { ANCHOR_TEXT_MAX, BETA_NOTES_UI_ATTR, MARKABLE_SELECTOR, PRIVATE_NOTE_PATH_PREFIXES } from './constants';
import type { IAnchorBox, IBetaNoteAnchor } from './types';

const PAGE_ROOTS = new Set(['HTML', 'BODY', 'MAIN']);

/** The element a tap means: the nearest markable element around it, never the page itself or the notes UI. */
export function pickMarkable(target: EventTarget | null): Element | null {
  if (!(target instanceof Element)) return null;
  if (target.closest(`[${BETA_NOTES_UI_ATTR}]`)) return null;
  const picked = target.closest(MARKABLE_SELECTOR) ?? target;
  return PAGE_ROOTS.has(picked.tagName) ? null : picked;
}

/** A tag:nth-of-type path from the nearest id (or <body>), stable enough to find the element on the next visit. */
function selectorFor(element: Element): string {
  const parts: string[] = [];
  let node: Element | null = element;
  while (node && node.tagName !== 'BODY') {
    if (node.id) {
      parts.unshift(`#${CSS.escape(node.id)}`);
      break;
    }
    const tag = node.tagName.toLowerCase();
    const parent: Element | null = node.parentElement;
    const sameTag = parent ? Array.from(parent.children).filter((c) => c.tagName === node!.tagName) : [];
    parts.unshift(sameTag.length > 1 ? `${tag}:nth-of-type(${sameTag.indexOf(node) + 1})` : tag);
    node = parent;
  }
  return parts.join(' > ');
}

function textOf(element: Element): string {
  const raw = element instanceof HTMLElement ? element.innerText : element.textContent ?? '';
  const label = element.getAttribute('aria-label') ?? '';
  const text = (raw || label).replace(/\s+/g, ' ').trim();
  return text.length > ANCHOR_TEXT_MAX ? `${text.slice(0, ANCHOR_TEXT_MAX)}…` : text;
}

export function isPrivateNotePath(path: string): boolean {
  return PRIVATE_NOTE_PATH_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}-`) || path.startsWith(`${prefix}/`));
}

/** Where a note points on the page at `path` (without the locale); on a private page without the element's text. */
export function anchorFor(element: Element, path: string): IBetaNoteAnchor {
  return { selector: selectorFor(element), text: isPrivateNotePath(path) ? '' : textOf(element) };
}

export function resolveAnchor(anchor: IBetaNoteAnchor): Element | null {
  try {
    return document.querySelector(anchor.selector);
  } catch {
    return null;
  }
}

export function boxOf(element: Element): IAnchorBox {
  const rect = element.getBoundingClientRect();
  return {
    top: rect.top + window.scrollY,
    left: rect.left + window.scrollX,
    width: rect.width,
    height: rect.height,
  };
}
