import { Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { afterEach, describe, expect, it } from 'vitest';

let editor: Editor | undefined;

afterEach(() => editor?.destroy());

function startOfText(doc: Editor['state']['doc'], text: string): number {
  let position = -1;
  doc.descendants((node, pos) => {
    if (node.isText && node.text === text) position = pos;
  });
  return position;
}

describe('Enter over a selection that ends at the start of another block', () => {
  // @tiptap/core < 3.32 checked the split against the document before the
  // selection was deleted and threw a TransformError (AppSignal #851).
  it.each([
    ['a heading', '<p>First</p><h1>Next</h1>'],
    ['a list item', '<p>First</p><ul><li><p>Next</p></li></ul>'],
    ['a paragraph after a rule', '<p>First</p><hr><p>Next</p>'],
  ])('does not throw for a paragraph selected up to %s', (_name, content) => {
    editor = new Editor({ extensions: [StarterKit], content });
    editor.commands.setTextSelection({
      from: startOfText(editor.state.doc, 'First'),
      to: startOfText(editor.state.doc, 'Next'),
    });

    expect(() => editor?.commands.keyboardShortcut('Enter')).not.toThrow();
  });
});
