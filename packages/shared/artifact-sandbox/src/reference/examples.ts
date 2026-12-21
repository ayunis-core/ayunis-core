/** A dataset an example reads, as the app would deliver it. */
export interface ReferenceDataset {
  readonly name: string;
  readonly columns: readonly string[];
  readonly rows: readonly (readonly (string | number)[])[];
}

/** The dataset the dashboard example reads; the tests render the example with it. */
export const DASHBOARD_EXAMPLE_DATA = {
  name: 'visits',
  columns: ['month', 'site', 'visits', 'waitMinutes'],
  rows: [
    ['Jan', 'Mitte', 1240, 14],
    ['Jan', 'Nord', 860, 9],
    ['Feb', 'Mitte', 1310, 12],
    ['Feb', 'Nord', 905, 11],
  ],
} as const;

export const DASHBOARD_EXAMPLE = `import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, XAxis } from 'recharts';
import { Clock, Users } from 'lucide-react';
import {
  Card, CardContent, CardHeader, CardTitle, ChartContainer, ChartTooltip, ChartTooltipContent,
  DataState, KpiCard, Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
  Tabs, TabsContent, TabsList, TabsTrigger, useData,
} from '@ayunis/ui';

// Bound dataset "visits" with the columns month, site, visits, waitMinutes.
const config = { visits: { label: 'Visits', color: 'var(--chart-1)' } };

export default function App() {
  const visits = useData('visits');
  const [site, setSite] = useState('all');
  const sites = [...new Set(visits.rows.map((r) => r.site))];
  const rows = visits.rows.filter((r) => site === 'all' || r.site === site);
  const months = [...new Set(rows.map((r) => r.month))].map((month) => ({
    month,
    visits: rows.filter((r) => r.month === month).reduce((t, r) => t + r.visits, 0),
  }));
  const total = rows.reduce((t, r) => t + r.visits, 0);
  const wait = rows.length ? rows.reduce((t, r) => t + r.waitMinutes, 0) / rows.length : 0;
  return (
    <div className="space-y-4 p-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl">Citizens' office</h1>
        <Select value={site} onValueChange={setSite}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sites</SelectItem>
            {sites.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <KpiCard data={visits} title="Visits" value={total.toLocaleString()} icon={Users} />
        <KpiCard data={visits} title="Avg. wait" value={\`\${wait.toFixed(1)} min\`} icon={Clock} />
      </div>
      <Tabs defaultValue="months">
        <TabsList>
          <TabsTrigger value="months">Per month</TabsTrigger>
          <TabsTrigger value="rows">Rows</TabsTrigger>
        </TabsList>
        <Card>
          <CardHeader><CardTitle>Visits</CardTitle></CardHeader>
          <CardContent>
            <DataState data={visits} className="h-64">
              <TabsContent value="months">
                <ChartContainer config={config} className="h-64 w-full">
                  <BarChart data={months}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="month" tickLine={false} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar dataKey="visits" fill="var(--color-visits)" />
                  </BarChart>
                </ChartContainer>
              </TabsContent>
              <TabsContent value="rows">
                <Table>
                  <TableHeader>
                    <TableRow>{visits.columns.map((c) => <TableHead key={c}>{c}</TableHead>)}</TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((r, i) => (
                      <TableRow key={i}>{visits.columns.map((c) => <TableCell key={c}>{r[c]}</TableCell>)}</TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TabsContent>
            </DataState>
          </CardContent>
        </Card>
      </Tabs>
    </div>
  );
}`;

export const DIAGRAM_EXAMPLE = `import { useState } from 'react';
import { Background, Controls, ReactFlow, useEdgesState, useNodesState } from '@xyflow/react';
import { Badge, Card, CardContent, CardHeader, CardTitle } from '@ayunis/ui';

const steps = [
  { id: 'apply', label: 'Application received', owner: 'Front office', days: 1 },
  { id: 'check', label: 'Completeness check', owner: 'Case worker', days: 5 },
  { id: 'decide', label: 'Decision', owner: 'Head of department', days: 10 },
];
const initialNodes = steps.map((s, i) => ({ id: s.id, position: { x: i * 220, y: 0 }, data: { label: s.label } }));
const initialEdges = steps.slice(1).map((s, i) => ({ id: s.id, source: steps[i].id, target: s.id }));

export default function App() {
  const [nodes, , onNodesChange] = useNodesState(initialNodes);
  const [edges, , onEdgesChange] = useEdgesState(initialEdges);
  const [selectedId, setSelectedId] = useState(null);
  const step = steps.find((s) => s.id === selectedId);
  return (
    <div className="flex h-screen">
      <div className="flex-1">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={(_, node) => setSelectedId(node.id)}
          fitView
        >
          <Background />
          <Controls />
        </ReactFlow>
      </div>
      {step && (
        <Card className="m-4 w-72 self-start">
          <CardHeader><CardTitle>{step.label}</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>{step.owner}</p>
            <Badge variant="secondary">{step.days} days</Badge>
          </CardContent>
        </Card>
      )}
    </div>
  );
}`;
