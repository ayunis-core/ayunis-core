import { Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const nativeFindLast = Object.getOwnPropertyDescriptor(
  Array.prototype,
  'findLast',
);
let editor: Editor | undefined;

beforeEach(async () => {
  Reflect.deleteProperty(Array.prototype, 'findLast');
  vi.resetModules();
  await import('@/app/polyfills');
});

afterEach(() => {
  editor?.destroy();
  if (nativeFindLast) {
    Object.defineProperty(Array.prototype, 'findLast', nativeFindLast);
  }
});

describe('findLast polyfill', () => {
  it('lets the rich text editor apply edits in browsers without Array.prototype.findLast', () => {
    editor = new Editor({ extensions: [StarterKit], content: '<p>Hallo</p>' });

    editor.commands.focus('end');
    editor.commands.insertContent(' Welt');

    expect(editor.getHTML()).toBe('<p>Hallo Welt</p>');
  });

  it('returns the last matching element with its index', () => {
    const findLast = Reflect.get(Array.prototype, 'findLast') as (
      predicate: (value: number, index: number) => boolean,
    ) => number | undefined;

    expect(findLast.call([1, 2, 3, 4], (value) => value % 2 === 1)).toBe(3);
    expect(findLast.call([1, 2, 3], (_, index) => index === 0)).toBe(1);
    expect(findLast.call([1, 2, 3], () => false)).toBeUndefined();
  });

  it('returns the element it read, even if the predicate replaces it', () => {
    const findLast = Reflect.get(Array.prototype, 'findLast') as (
      predicate: (value: number, index: number, array: number[]) => boolean,
    ) => number | undefined;

    const found = findLast.call([1], (_, index, array) => {
      array[index] = 2;
      return true;
    });

    expect(found).toBe(1);
  });

  it('installs in browsers that lack Object.hasOwn as well', async () => {
    const nativeHasOwn = Object.getOwnPropertyDescriptor(Object, 'hasOwn');
    Reflect.deleteProperty(Array.prototype, 'findLast');
    Reflect.deleteProperty(Object, 'hasOwn');
    vi.resetModules();

    try {
      await import('@/app/polyfills');
    } finally {
      if (nativeHasOwn) Object.defineProperty(Object, 'hasOwn', nativeHasOwn);
    }

    expect(typeof Reflect.get(Array.prototype, 'findLast')).toBe('function');
  });

  it('is not enumerable, so for-in over arrays is unaffected', () => {
    expect(Object.keys(Array.prototype)).not.toContain('findLast');
  });
});
