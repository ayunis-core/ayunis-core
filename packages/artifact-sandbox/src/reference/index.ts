import {
  DASHBOARD_EXAMPLE,
  DASHBOARD_EXAMPLE_DATA,
  DIAGRAM_EXAMPLE,
  type ReferenceDataset,
} from './examples';

export {
  DECK_EXAMPLE,
  DECK_REFERENCE,
  type DeckReferenceExample,
} from './deck';
export type { ReferenceDataset } from './examples';

/** The modules a JSX artifact may import; the runtime resolves exactly these. */
export const ALLOWED_MODULES = [
  'react',
  'recharts',
  'lucide-react',
  '@xyflow/react',
  '@ayunis/ui',
] as const;

export type AllowedModule = (typeof ALLOWED_MODULES)[number];

/** The modules a deck's slide may import. */
export const DECK_ALLOWED_MODULES = [
  ...ALLOWED_MODULES,
  '@ayunis/slides',
] as const;

export type DeckAllowedModule = (typeof DECK_ALLOWED_MODULES)[number];

export interface ReferenceExample {
  readonly source: string;
  /** The datasets the example reads, as the app would deliver them. */
  readonly datasets: readonly ReferenceDataset[];
}

export const REFERENCE_EXAMPLES: Readonly<Record<string, ReferenceExample>> = {
  dashboard: { source: DASHBOARD_EXAMPLE, datasets: [DASHBOARD_EXAMPLE_DATA] },
  diagram: { source: DIAGRAM_EXAMPLE, datasets: [] },
};

/** How to write a JSX artifact, for the model's system prompt. */
export const JSX_ARTIFACT_REFERENCE = `<jsx_artifact_reference>
A JSX artifact is one React module whose \`export default\` component fills the artifact panel. The panel follows the app's light or dark mode.

Only these imports exist (no other packages, CSS, fonts, images or network):
- react
- recharts: charts, inside ChartContainer
- lucide-react: icons
- @xyflow/react (React Flow 12): diagrams users can pan, zoom and drag; never set nodesDraggable={false}, and use onNodeClick for details. CSS is loaded; give its parent a height, e.g. h-screen.
- @ayunis/ui: the Ayunis kit

Style with Tailwind and the theme tokens (bg-background, bg-card, bg-muted, text-foreground, text-muted-foreground, bg-primary, text-primary, border, text-destructive) and chart colors var(--chart-1) to var(--chart-5). Don't hard-code colors (no hex values or palette classes like blue-500); tokens switch with dark mode.

Kit:
- Card, CardHeader, CardTitle, CardDescription, CardAction, CardContent, CardFooter
- KpiCard: title, value, change ("+12 %"), trend up|down|flat, tone positive|negative|neutral (default from trend; set it when a rise is bad), description, icon (lucide)
- Badge variant default|secondary|outline|destructive
- Button variant default|outline|secondary|ghost|destructive, size default|sm|lg|icon
- Tabs defaultValue|value+onValueChange; TabsList, TabsTrigger value, TabsContent value
- Select value+onValueChange; SelectTrigger, SelectValue placeholder, SelectContent, SelectItem value
- Table, TableHeader, TableBody, TableFooter, TableRow, TableHead align, TableCell, TableCaption
- Progress value 0-100; Separator; Tooltip, TooltipTrigger asChild, TooltipContent
- useData(name) reads a dataset bound with the datasets parameter: { status: 'loading' | 'ready' | 'unavailable', columns, rows }, each row an object keyed by column name, e.g. row['Wartezeit (min)']. columns and rows stay empty until status is 'ready'; a deleted or inaccessible dataset is 'unavailable'. Never hard-code bound values; derive KPIs, chart data and filter options from rows.
- DataState data={dataset} (or data={[a, b]}) className="h-64": renders its children when the data is ready and a placeholder while it loads or is unavailable; wrap each part that uses a dataset, so the rest keeps working. KpiCard data={dataset} does the same for one tile.
- ChartContainer config={{ key: { label, color: 'var(--chart-1)' } }} className="h-64 w-full" around one recharts chart; each series uses var(--color-<its config key>). ChartTooltip content={<ChartTooltipContent />}, ChartLegend content={<ChartLegendContent />}

For a single chart, use bar_chart, line_chart or pie_chart instead; for a static flowchart, create_diagram (Mermaid).

Dashboard example:
\`\`\`jsx
${DASHBOARD_EXAMPLE}
\`\`\`

Diagram example:
\`\`\`jsx
${DIAGRAM_EXAMPLE}
\`\`\`
</jsx_artifact_reference>`;
