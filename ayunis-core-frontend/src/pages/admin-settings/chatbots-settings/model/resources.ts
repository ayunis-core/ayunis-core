import { z } from 'zod';
import type { KnowledgeBaseDocumentResponseDto } from '@ayunis/api-client/schemas';

const resource = z.object({
  id: z.string(),
  name: z.string(),
  active: z.boolean(),
});
export const collectionSchema = resource.extend({
  description: z.string(),
  documents: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      createdAt: z.string(),
      url: z.string().optional(),
    }),
  ),
});
export const skillSchema = resource.extend({
  shortDescription: z.string(),
  instructions: z.string(),
  pinned: z.boolean(),
});

export type Collection = z.infer<typeof collectionSchema>;
export type Skill = z.infer<typeof skillSchema>;

export function localDocument(name: string, url?: string) {
  return {
    id: crypto.randomUUID(),
    name,
    createdAt: new Date().toISOString(),
    url,
  };
}

export function asDocument(
  document: Collection['documents'][number],
): KnowledgeBaseDocumentResponseDto {
  return {
    ...document,
    updatedAt: document.createdAt,
    createdBy: 'user',
    status: 'ready',
    type: 'text',
    textType: document.url ? 'web' : 'file',
  };
}

export function websiteCollection(url: string): Collection {
  const name = new URL(url).hostname;
  return {
    id: url,
    name,
    description: url,
    active: true,
    documents: [localDocument(name, url)],
  };
}

export const office: Collection = {
  id: 'office',
  name: 'Öffnungszeiten und Gebühren',
  description:
    'Öffnungszeiten, Ansprechpartner und die aktuelle Gebührensatzung.',
  active: true,
  documents: [localDocument('Öffnungszeiten und Ansprechpartner.docx')],
};

export const serviceSkills: Skill[] = [
  {
    id: 'simple',
    name: 'Leichte Sprache',
    active: true,
    pinned: false,
    shortDescription:
      'Wenn jemand um einfache Sprache bittet oder erkennbar Mühe mit der Sprache hat.',
    instructions:
      'Antworte in Leichter Sprache. Nutze kurze Sätze, einen Gedanken pro Satz und keine Fremdwörter.',
  },
  {
    id: 'appointment',
    name: 'Termin anbieten',
    active: true,
    pinned: false,
    shortDescription: 'Wenn ein Anliegen einen Besuch im Bürgerbüro braucht.',
    instructions:
      'Weise auf die Online-Terminvergabe unter www.musterstadt.de/termin hin.',
  },
  {
    id: 'legal',
    name: 'Keine Rechtsberatung',
    active: true,
    pinned: false,
    shortDescription: 'Wenn nach einem rechtlichen Einzelfall gefragt wird.',
    instructions:
      'Gib keine verbindliche Rechtsauskunft. Verweise auf das zuständige Amt.',
  },
];
