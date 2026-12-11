// @vitest-environment jsdom
import type { ArtifactResponseDto } from '@/shared/api/schemas';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  parseProposalReference,
  resolveProposal,
} from '@/features/word-document/tools/document-proposal/proposal';

const artifactId = 'c2d12e67-8ecc-48f6-8c8f-c50b0a15fea7';
const reference = { artifactId, version: 1 };

const artifact = {
  id: artifactId,
  title: 'Report',
  type: 'document',
  threadId: 'thread-1',
  currentVersionNumber: 2,
  versions: [
    { artifactId, versionNumber: 1, content: '<h2>First draft</h2>' },
    { artifactId, versionNumber: 2, content: '<h2>Second draft</h2>' },
  ],
} as ArtifactResponseDto;

describe('Word document proposals', () => {
  it('accepts a structured, versioned reference', () => {
    expect(parseProposalReference(JSON.stringify(reference))).toEqual(
      reference,
    );
    for (const result of [
      undefined,
      `Artifact ID: ${artifactId}, version: 1`,
      JSON.stringify({ ...reference, version: 0 }),
      JSON.stringify({ ...reference, version: '1' }),
      JSON.stringify({ ...reference, artifactId: '../other' }),
    ]) {
      expect(parseProposalReference(result)).toBeUndefined();
    }
  });

  it('renders the referenced history version rather than the latest draft', () => {
    const proposal = resolveProposal(reference, 'thread-1', artifact);
    const markup = renderToStaticMarkup(<>{proposal?.preview.content}</>);
    expect(markup).toBe('<h2>First draft</h2>');
  });

  it('rejects missing versions and mismatched artifacts', () => {
    const variants: ArtifactResponseDto[] = [
      { ...artifact, id: 'other' },
      { ...artifact, threadId: 'other' },
      { ...artifact, type: 'diagram' },
      { ...artifact, versions: artifact.versions?.slice(1) },
      { ...artifact, versions: undefined },
    ];
    for (const candidate of variants) {
      expect(resolveProposal(reference, 'thread-1', candidate)).toBeUndefined();
    }
    expect(resolveProposal(reference, 'thread-1', undefined)).toBeUndefined();
  });

  it('renders structure without loading resources, navigating or running markup', () => {
    const content =
      '<h2 onclick="alert(1)">Report</h2><ol><li><em>Item</em><ul><li>Nested</li></ul></li></ol>' +
      '<table><tr><th>Title</th><td><strong>Value</strong></td></tr></table>' +
      '<script>doNotShow()</script><img src="https://example.com/image">' +
      '<a href="https://example.com">Label</a>';
    const proposal = resolveProposal(reference, 'thread-1', {
      ...artifact,
      versions: [{ ...artifact.versions![0], content }],
    });
    const markup = renderToStaticMarkup(<>{proposal?.preview.content}</>);
    expect(markup).toContain(
      '<ol><li><em>Item</em><ul><li>Nested</li></ul></li></ol>',
    );
    expect(markup).toContain('<th>Title</th><td><strong>Value</strong></td>');
    expect(markup).toContain('Label');
    expect(markup).not.toMatch(
      /onclick|script|doNotShow|img|href|example\.com/,
    );
  });

  it('shows text inside the extra formatting stored by Core', () => {
    const proposal = resolveProposal(reference, 'thread-1', {
      ...artifact,
      versions: [
        {
          ...artifact.versions![0],
          content:
            '<p><mark>Note</mark> H<sub>2</sub>O at 2<sup>2</sup> ' +
            '<del>yesterday</del><strike>tomorrow</strike></p>' +
            '<details><summary>Method</summary><p>Measure twice.</p></details>',
        },
      ],
    });
    const markup = renderToStaticMarkup(<>{proposal?.preview.content}</>);
    expect(markup).toContain(
      '<mark>Note</mark> H<sub>2</sub>O at 2<sup>2</sup>',
    );
    expect(markup).toContain('<del>yesterday</del><s>tomorrow</s>');
    expect(markup).toContain('<div><p>Method</p><p>Measure twice.</p></div>');
  });

  it('bounds displayed content and indicates omissions', () => {
    for (const content of [
      '<p>' + 'x'.repeat(7_000) + '</p>',
      '<p>Short paragraph</p>'.repeat(500),
    ]) {
      const proposal = resolveProposal(reference, 'thread-1', {
        ...artifact,
        versions: [{ ...artifact.versions![0], content }],
      });
      expect(proposal?.preview.truncated).toBe(true);
      expect(
        renderToStaticMarkup(<>{proposal?.preview.content}</>).length,
      ).toBeLessThan(content.length);
    }
  });
});
