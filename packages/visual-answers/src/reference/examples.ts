/** One example per kind, for the model's instructions. */
export const VISUAL_EXAMPLES = {
  card: `:::card[Wohngeldantrag]{icon=file-text}
::badge[Unterlagen fehlen]{tone=warning}
::progress[Vollständigkeit]
- [x] Einkommensnachweis
- [ ] Mietvertrag

::button[Antrag prüfen]
:::`,
  columns: `:::columns
::column[Online]{icon=laptop}
Rund um die Uhr, mit Online-Ausweis.

::column[Vor Ort]{icon=building}
Mit Termin im Bürgerbüro.
:::`,
  numberedList: `:::list[So läuft der Antrag]{marker=number}
- **Antrag stellen** Online oder im Bürgerbüro.
- **Bescheid erhalten** Per Post, nach etwa sechs Wochen.
:::`,
  labelledList: `:::list{marker=label}
- Woche 1: **Bestandsaufnahme** Vorhandene Daten sichten.
:::`,
  iconCards: `:::list{marker=icon layout=cards}
- {icon=users} **Bürgerbüro** Ausweise und Meldungen.
:::`,
  chart: `:::chart[Anträge pro Quartal]{type=bar}
| Quartal | Wohngeld | Elterngeld |
| --- | --- | --- |
| Q1 | 1.240 | 310 |
| Q2 | 1.385 | 295 |

Wohngeld wächst.
:::`,
  schedule: `:::schedule[Einführung der E-Akte]
| Aufgabe | Woche 1 | Woche 2 | Woche 3 |
| --- | --- | --- | --- |
| **Vorbereitung** | | | |
| Bestandsaufnahme | Akten sichten | Akten sichten | |
| **Einführung** | | | |
| Schulung | | Bürgeramt | Bauamt |
| Hotline | | | x |
:::`,
  flowchart: `\`\`\`mermaid
flowchart TD
  A["Antrag eingegangen<br/>Online oder per Post"] --> B{"Unterlagen vollständig?"}
  B -->|Ja| C(["Bescheid"]):::success
  B -->|Nein| D["Unterlagen nachfordern<br/>Frist: vier Wochen"]:::warning
  D --> B
\`\`\``,
} as const;
