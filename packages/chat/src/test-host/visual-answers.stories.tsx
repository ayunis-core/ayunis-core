import { createInstance } from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import { VISUAL_EXAMPLES } from '@ayunis/visual-answers';
import { cn } from '@ayunis/ui/lib/cn';
import { compactChatTranslationResources } from '#/i18n.ts';
import {
  Markdown,
  PiiMaskProvider,
  SourceCitationProvider,
  type PiiMaskEntry,
} from '#/markdown.ts';
import { MessageRequestContext } from '#/shared/model/message-request.ts';

/*
 * Every visual of an answer as the chat shows it, light and dark, at chat
 * width and at 360 px. They run in the design system's Storybook.
 */

const i18n = createInstance();
void i18n.use(initReactI18next).init({
  lng: 'de',
  resources: compactChatTranslationResources,
  defaultNS: 'chat',
});

const MASKS: PiiMaskEntry[] = [
  {
    id: 'story-mask',
    token: '{{pii:PERSON_NAME_1}}',
    value: 'Elif Kaya',
    category: 'person_name',
    unmasked: false,
  },
];

const TONES = `:::card[Alle Töne]
::badge[Entwurf]
::badge[In Prüfung]{tone=info}
::badge[Bewilligt]{tone=success}
::badge[Unterlagen fehlen]{tone=warning}
::badge[Abgelehnt]{tone=danger}

:::

:::list{layout=cards}
- {icon=circle-check tone=success} **Vorteil** Keine Wartezeit.
- {icon=triangle-alert tone=warning} **Zu beachten** Frist bis 31. März.
- {icon=circle-x tone=danger} **Nachteil** Nur mit Online-Ausweis.
- {icon=info tone=neutral} **Hinweis** Gilt nicht für Vereine.
:::`;

const INLINE_CONTENT = `:::card[Antrag von {{pii:PERSON_NAME_1}}]{icon=user}
::badge[Mitarbeiter:innen]{tone=info}
Termin um 10:30 Uhr, siehe {{source:123e4567-e89b-12d3-a456-426614174000|Wohngeldsatzung S. 3}} und {{url:https://www.gesetze-im-internet.de/wogg/}}.

| Unterlage | Frist |
| --- | --- |
| Einkommensnachweis | 4 Wochen |
| Donaudampfschifffahrtsgesellschaftskapitänspatent | 2 Wochen |

1. Erst lesen
2. Dann **unterschreiben**
:::`;

const CHECKLISTS = `:::card[Umzug von {{pii:PERSON_NAME_1}}]{icon=house}
::progress[Vorbereitung]
- [x] Wohnungsgeberbestätigung
- [ ] Personalausweis von {{pii:PERSON_NAME_1}}
- [ ] Alle weiteren Unterlagen, die das Bürgerbüro für die Ummeldung im Einzelfall verlangt

  Nur auf Nachfrage.
::button[Termin vorbereiten]
::button[Fehlende Unterlagen für {{pii:PERSON_NAME_1}} einzeln erklären]
:::

:::columns
::column[Antragsteller:in]
::progress[Fertig]
- [x] Antrag
- [x] Ausweis
::button[Weiter]
::column[Sachbearbeitung]
::progress[Fertig]
- [ ] Prüfung
- [ ] Bescheid
::button[Bescheid entwerfen]
:::`;

const SOURCE = '{{source:123e4567-e89b-12d3-a456-426614174000|Haushalt S. 3}}';

const CHARTS = `:::chart[Anträge pro Quartal]{type=bar}
| Quartal | Wohngeld | Öl | Äl |
| --- | --- | --- | --- |
| Q1 | 1.240 | 310 | 420 |
| Q2 | 1.385 | 295 | – |

Wohngeld wächst, siehe {{url:https://www.gesetze-im-internet.de/wogg/}}.
:::

:::chart[Einwohner je Betreuer:in, geprüft von {{pii:PERSON_NAME_1}}]{type=line}
| Jahr | {{pii:PERSON_NAME_1}} | Durchschnitt |
| --- | --- | --- |
| 2023 | 18.200 ${SOURCE} | 17.900 |
| 2024 | 18.450 ${SOURCE} | 18.010 |
| 2025 | 19.100 | 18.300 |
:::

:::chart[Ausgaben nach Bereich in Mio. €]{type=pie}
| Bereich | Ausgaben |
| --- | --- |
| Personal | 45,5 |
| Soziales | 25 |
| Öffentliche Ordnung | 15 |
| Übriges | 5 |
:::

:::chart[Besucher pro Monat]{type=bar}
| Monat | Besucher |
| --- | --- |
${['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'].map((month, index) => `| ${month} | ${400 + index * 25} |`).join('\n')}
:::

:::chart[Ohne Zahlen]{type=bar}
| Amt | Zuständig |
| --- | --- |
| Bürgerbüro | Ausweise |
:::`;

const SCHEDULES = `${VISUAL_EXAMPLES.schedule}

:::schedule[Stellen von {{pii:PERSON_NAME_1}}]
| | Q1 2026 | Q2 2026 | Q3 2026 | Q4 2026 |
| --- | --- | --- | --- | --- |
| Antrag ${SOURCE} | {{pii:PERSON_NAME_1}} prüft ${SOURCE} | | Bescheid | Bescheid |
| Haushaltskonsolidierungskonzept | | {{pii:PERSON_NAME_1}} | {{pii:PERSON_NAME_1}} | |
| Laufende Beratung | x | x | x | x |
:::

:::schedule[Jahresplanung]
| Maßnahme | Jan | Feb | Mär | Apr | Mai | Jun | Jul | Aug | Sep | Okt | Nov | Dez |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Haushalt | Entwurf | Entwurf | Beratung | Beratung | Beschluss | | | | | | | |
| Straßenbau | | | | Bauphase | Bauphase | Bauphase | Bauphase | Bauphase | Bauphase | | | |
:::`;

const LONG_WORDS = `:::schedule[Neubau]
| Schritt | Januar | Februar | März | April |
| --- | --- | --- | --- | --- |
| Bestandsaufnahme | Bestandsaufnahme | | | |
| Haushaltskonsolidierungskonzept | | Beschluss | | |
| Vergabe | | | **Ausschreibung** nach [VgV](https://example.org) | Genehmigungsverfahren |
:::

:::schedule[Jahresplanung]
| Schritt | Jan | Feb | Mär | Apr | Mai | Jun | Jul | Aug |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Rathaus | Beschluss | | | x | x | x | | |
| Grundstücksverkehrsgenehmigung | | Ausschreibung | | | | | | Abnahme |
:::

\`\`\`mermaid
flowchart TD
  A["Grundstücksverkehrsgenehmigungszuständigkeit klären<br/>Haushaltskonsolidierungskonzept beachten"] --> B{"Bestandsaufnahme vollständig?"}
  B -->|"Ausschreibungsverfahren"| C(["Veröffentlichung"])
\`\`\`

:::list{marker=label}
- Haushaltskonsolidierung: **Bestandsaufnahme** Vorhandene Daten sichten.
- Woche 2: **Haushaltskonsolidierungskonzeptentwurf** Varianten abstimmen.
:::

:::card[Grundstücksverkehrsgenehmigungszuständigkeitsübertragungsverordnung]{icon=file-text}
Text
:::`;

const FLOWCHARTS = `${VISUAL_EXAMPLES.flowchart}

\`\`\`mermaid
---
title: Prüfung durch {{pii:PERSON_NAME_1}}
---
graph LR
  A[Antrag von {{pii:PERSON_NAME_1}} geht ein<br/>1. Online & per Post {{source:123e4567-e89b-12d3-a456-426614174000|Haushalt S. 3}}] --> B{Vollständig?}
  B -->|"{{pii:PERSON_NAME_1}} sagt ja"| C[Bewilligen]
  B -. nein .-> D[Ablehnen]
  subgraph amt [Fachamt Soziales]
    C --> E((Ende))
    D --> E
  end
  style C fill:#d4edda,stroke:#28a745,color:#155724
  classDef rot fill:lightcoral
  class D rot
  style A fill:#e1f5fe
\`\`\`

\`\`\`mermaid
flowchart TD
  A[Kaputt --> B
\`\`\``;

const ANSWER = `So läuft ein Wohngeldantrag bei Ihnen ab:

${VISUAL_EXAMPLES.numberedList}

Diese Unterlagen liegen schon vor:

${VISUAL_EXAMPLES.card}

Den Antrag können Sie auf zwei Wegen stellen:

${VISUAL_EXAMPLES.columns}

Bei Fragen hilft das Bürgerbüro.`;

function Chat({
  children,
  narrow,
  isStreaming,
}: Readonly<{ children: string; narrow?: boolean; isStreaming?: boolean }>) {
  const messageRequest = {
    canSend: !isStreaming,
    send: (text: string) => window.alert(text),
  };
  return (
    <I18nextProvider i18n={i18n}>
      <PiiMaskProvider masks={MASKS} onUnmaskRequest={() => undefined}>
        <SourceCitationProvider onCitationClick={() => undefined}>
          <MessageRequestContext.Provider value={messageRequest}>
            <div className="flex flex-wrap items-start gap-4">
              {['', 'dark'].map((theme) => (
                <div
                  key={theme}
                  className={cn(
                    'theme-core bg-background p-4 text-foreground',
                    theme,
                    narrow ? 'w-[360px]' : 'w-[768px]',
                  )}
                >
                  <Markdown
                    isStreaming={isStreaming}
                    renderLegalReferences
                    renderSourceCitations
                    renderUrlReferences
                    renderVisuals
                  >
                    {children}
                  </Markdown>
                </div>
              ))}
            </div>
          </MessageRequestContext.Provider>
        </SourceCitationProvider>
      </PiiMaskProvider>
    </I18nextProvider>
  );
}

export default {
  title: 'Chat/Visual answers',
  component: Chat,
  parameters: { layout: 'fullscreen' },
  argTypes: { narrow: { control: 'boolean' } },
};

export const Answer = { args: { children: ANSWER } };
export const AnswerNarrow = { args: { children: ANSWER, narrow: true } };
export const Card = { args: { children: VISUAL_EXAMPLES.card } };
export const Checklists = { args: { children: CHECKLISTS } };
export const ChecklistsNarrow = {
  args: { children: CHECKLISTS, narrow: true },
};
export const Charts = { args: { children: CHARTS } };
export const ChartsNarrow = { args: { children: CHARTS, narrow: true } };
export const ChartPending = {
  args: { children: VISUAL_EXAMPLES.chart.slice(0, 80), isStreaming: true },
};
export const Schedules = { args: { children: SCHEDULES } };
export const SchedulesNarrow = { args: { children: SCHEDULES, narrow: true } };
export const LongWords = { args: { children: LONG_WORDS } };
export const LongWordsNarrow = { args: { children: LONG_WORDS, narrow: true } };
export const SchedulePending = {
  args: { children: VISUAL_EXAMPLES.schedule.slice(0, 80), isStreaming: true },
};
export const Flowcharts = { args: { children: FLOWCHARTS } };
export const FlowchartsNarrow = {
  args: { children: FLOWCHARTS, narrow: true },
};
export const FlowchartPending = {
  args: { children: VISUAL_EXAMPLES.flowchart.slice(0, 80), isStreaming: true },
};
export const Columns = { args: { children: VISUAL_EXAMPLES.columns } };
export const NumberedList = {
  args: { children: VISUAL_EXAMPLES.numberedList },
};
export const LabelledList = {
  args: { children: VISUAL_EXAMPLES.labelledList },
};
export const IconRows = {
  args: {
    children: VISUAL_EXAMPLES.iconCards.replace(' layout=cards', ''),
  },
};
export const IconCards = { args: { children: VISUAL_EXAMPLES.iconCards } };
export const Tones = { args: { children: TONES } };
export const InlineContent = { args: { children: INLINE_CONTENT } };
export const InlineContentNarrow = {
  args: { children: INLINE_CONTENT, narrow: true },
};

/** Drag `characters` to see the answer at any point of its stream. */
export const Streaming = {
  args: { characters: 330 },
  argTypes: {
    characters: { control: { type: 'range', min: 0, max: ANSWER.length } },
  },
  render: ({
    characters,
    narrow,
  }: Readonly<{ characters: number; narrow?: boolean }>) => (
    <Chat narrow={narrow} isStreaming={characters < ANSWER.length}>
      {ANSWER.slice(0, characters)}
    </Chat>
  ),
};
