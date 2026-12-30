import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  PiiMaskProvider,
  type PiiMaskEntry,
} from '#/shared/ui/markdown/index.ts';
import { withoutCitations } from './citations';
import { readFlowchart } from './flowchart-content';
import { FlowchartSteps } from './FlowchartSteps';
import { layoutSource } from './layout-source';

const NAME = '{{pii:PERSON_NAME_1}}';
const MASK: PiiMaskEntry = {
  id: 'mask-1',
  token: NAME,
  value: 'Elif "`] --> X["<img src=x onerror=alert(1)>Kaya',
  category: 'person_name',
  unmasked: false,
};

async function read(code: string) {
  const content = await readFlowchart(code);
  if (!content) throw new Error('Mermaid cannot read the flowchart');
  return content;
}

describe('the source Mermaid arranges', () => {
  it('contains nothing of what the model or a name could make Mermaid do', async () => {
    const content = await read(`---
title: Ablauf
config:
  securityLevel: loose
---
%%{init: {"securityLevel": "loose", "themeCSS": "@import url(https://evil.example)"}}%%
flowchart LR
  A["<img src='https://evil.example/a' onerror='alert(1)'>Antrag<br/>von ${NAME}"]:::success
  A -->|"${NAME} & [Amt]"| B{{"\`**Frist:** 1. Mai\`"}}
  X@{ img: "https://evil.example/${NAME}.png", label: "Bild" }
  subgraph G ["Gruppe <b>1</b>"]
    B
  end
  click A "javascript:alert(1)"
  click B href "https://evil.example" _self
  style B fill:#f00`);
    const [settings, ...lines] = layoutSource(
      content,
      new Map([[NAME, MASK]]),
    ).split('\n');

    expect(settings).not.toMatch(/securityLevel|themeCSS|https?:/);
    const label = String.raw`[\p{L}\p{N} ]*`;
    const known = [
      'flowchart LR',
      String.raw`s\d+@\{ shape: rounded, label: "\*\*${label}\*\*(?:<br/>${label})*" \}`,
      String.raw`s\d+ e\d+@-->(?:\|"${label}"\|)? s\d+`,
      `subgraph g0\\["${label}"\\]`,
      String.raw`s\d+`,
      'end',
    ];
    const pattern = new RegExp(`^(?:${known.join('|')})$`, 'u');
    expect(lines.filter((line) => !pattern.test(line))).toEqual([]);
    expect(
      content.steps.map(({ title, details, tone }) => [title, details, tone]),
    ).toEqual([
      ['Antrag', [`von ${NAME}`], 'success'],
      ['Frist: 1. Mai', [], undefined],
      ['Bild', [], undefined],
    ]);
  });

  it('is missing for code Mermaid cannot read', async () => {
    expect(
      await readFlowchart('flowchart TD\n  A[offen --> B'),
    ).toBeUndefined();
  });
});

describe('the flowchart in words', () => {
  it('says where every branch leads and speaks names as their category', async () => {
    const content = await read(`flowchart TD
  A["${NAME}<br/>stellt den Antrag"] --> B{"Vollständig?"}
  B -->|Ja| C["Bescheid"]
  B -->|Nein| D["Rückfrage an ${NAME}"]
  D --> B`);
    const { container } = render(
      <PiiMaskProvider masks={[{ ...MASK, value: 'Elif Kaya' }]}>
        <FlowchartSteps content={content} />
      </PiiMaskProvider>,
    );

    const items = Array.from(container.querySelectorAll('ol > li'), (item) =>
      item.textContent.trim(),
    );
    const next = 'chat.visuals.nextStep';
    expect(items).toEqual([
      'Elif Kayastellt den Antrag',
      `Vollständig?Ja: ${next} BescheidNein: ${next} Rückfrage an Elif Kaya`,
      'Bescheidchat.visuals.lastStep',
      `Rückfrage an Elif Kaya${next} Vollständig?`,
    ]);
    const names = container.querySelectorAll('[data-testid="pii-mask"]');
    expect(names).toHaveLength(3);
    names.forEach((name) => {
      expect(name.getAttribute('data-speech-text')).toBeTruthy();
    });
  });
});

it('takes citations out of the code and keeps each source once', () => {
  const source = '{{source:123e4567-e89b-12d3-a456-426614174000|Satzung S. 3}}';
  const { code, sources } = withoutCitations(
    `flowchart TD
  A["Antrag ${source}"] --> B["Frist {{legal:DE/BGB/sec_433}} ${source} {{url:https://www.example.org/a}}"]`,
  );

  expect(code).toBe(`flowchart TD
  A["Antrag "] --> B["Frist § 433 BGB  "]`);
  expect(sources).toHaveLength(2);
});
