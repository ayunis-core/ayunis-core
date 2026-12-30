/** One example per kind, for the model's instructions. */
export const VISUAL_EXAMPLES = {
  card: `:::card[Wohngeldantrag]{icon=file-text}
::badge[Unterlagen fehlen]{tone=warning}
Frau Kaya hat den Antrag am 3. Mai gestellt.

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
- **Unterlagen einreichen** Innerhalb von vier Wochen.
- **Bescheid erhalten** Per Post, nach etwa sechs Wochen.
:::`,
  labelledList: `:::list{marker=label}
- Woche 1: **Bestandsaufnahme** Vorhandene Daten sichten.
- Woche 2: **Konzept** Varianten mit den Ämtern abstimmen.
:::`,
  chart: `:::chart[Anträge pro Quartal]{type=bar}
| Quartal | Wohngeld | Elterngeld |
| --- | --- | --- |
| Q1 | 1.240 | 310 |
| Q2 | 1.385 | 295 |

Wohngeld wächst, Elterngeld bleibt stabil.
:::`,
  iconCards: `:::list{marker=icon layout=cards}
- {icon=users} **Bürgerbüro** Ausweise, Meldungen und Führungszeugnisse.
- {icon=car} **Zulassungsstelle** Fahrzeuge an-, um- und abmelden.
:::`,
} as const;
