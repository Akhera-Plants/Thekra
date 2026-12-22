import { describe, expect, it } from 'vitest';
import { anchorFor, isPrivateNotePath } from '@/lib/beta-notes/anchor';

/** A <p> straight under <body>; enough for the selector walk without a DOM. */
function paragraph(): Element {
  const element = { id: '', tagName: 'P' } as unknown as { parentElement: unknown };
  element.parentElement = { id: '', tagName: 'BODY', children: [element] };
  return element as unknown as Element;
}

describe('beta notes anchors on «تخفّف» pages (W1-15)', () => {
  it('knows the leave-sin and «توباتي» pages by prefix, and nothing else', () => {
    for (const path of ['/practice/leave-sin', '/practice/leave-sin/program', '/practice/leave-sin-moment', '/practice/tawba', '/practice/tawba/x']) {
      expect(isPrivateNotePath(path)).toBe(true);
    }
    for (const path of ['/practice/habits', '/sins/ghiba', '/practice/leave', '/practice/tawbah']) expect(isPrivateNotePath(path)).toBe(false);
  });

  it('keeps only the selector on a private page, never the element text', () => {
    expect(anchorFor(paragraph(), '/practice/leave-sin/program')).toEqual({ selector: 'p', text: '' });
  });
});
