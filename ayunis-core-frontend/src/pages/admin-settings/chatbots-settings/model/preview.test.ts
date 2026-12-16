import { describe, expect, it } from 'vitest';
import { exampleChatbots } from './chatbots';
import { sourceFor } from './test-chat';
import { websiteCollection } from './resources';
import { contrast } from './appearance';

describe('Ayunisbot preview', () => {
  const service = exampleChatbots[0];
  const [site, office] = service.collections;
  const offline = { collections: [office] };
  it('only credits active sources with available documents', () => {
    expect(sourceFor(offline, 'hours')).toBe(
      'Öffnungszeiten und Ansprechpartner.docx',
    );
    expect(sourceFor({ ...offline, collections: [] }, 'hours')).toBeUndefined();
    for (const change of [{ active: false }, { documents: [] }]) {
      const collections = [{ ...office, ...change }];
      expect(sourceFor({ ...offline, collections }, 'hours')).toBeUndefined();
    }
  });
  it('never assigns sample answers to an arbitrary website', () => {
    expect(sourceFor(service, 'appointment')).toBe(site.description);
    expect(
      sourceFor(
        { collections: [websiteCollection('https://other.example')] },
        'appointment',
      ),
    ).toBeUndefined();
    expect(sourceFor(service, 'tourism')).toBeUndefined();
  });
  it('selects a legible foreground across dark and light brand colors', () => {
    expect(contrast('#ffffff')).toEqual({ text: '#000000', ratio: 21 });
    expect(contrast('#000000')).toEqual({ text: '#ffffff', ratio: 21 });
    expect(contrast('#5f55a6').text).toBe('#ffffff');
    expect(contrast('#777777').ratio).toBeGreaterThan(4.5);
  });
});
