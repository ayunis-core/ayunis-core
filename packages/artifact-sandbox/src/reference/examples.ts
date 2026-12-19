export const DASHBOARD_EXAMPLE = `import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, XAxis } from 'recharts';
import { Clock, Users } from 'lucide-react';
import {
  Card, CardContent, CardHeader, CardTitle, ChartContainer, ChartTooltip, ChartTooltipContent,
  KpiCard, Progress, Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
  Tabs, TabsContent, TabsList, TabsTrigger,
} from '@ayunis/ui';

const months = [
  { month: 'Jan', mitte: 1240, nord: 860 },
  { month: 'Feb', mitte: 1310, nord: 905 },
  { month: 'Mar', mitte: 1180, nord: 990 },
];
const config = {
  mitte: { label: 'Mitte', color: 'var(--chart-1)' },
  nord: { label: 'Nord', color: 'var(--chart-2)' },
};
const sum = (key) => months.reduce((total, m) => total + m[key], 0);

export default function App() {
  const [site, setSite] = useState('all');
  const sites = site === 'all' ? ['mitte', 'nord'] : [site];
  const total = sites.reduce((t, key) => t + sum(key), 0);
  return (
    <div className="space-y-4 p-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl">Citizens' office</h1>
        <Select value={site} onValueChange={setSite}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sites</SelectItem>
            <SelectItem value="mitte">Mitte</SelectItem>
            <SelectItem value="nord">Nord</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <KpiCard title="Visits" value={total.toLocaleString()} change="+6 %" trend="up" icon={Users} />
        <KpiCard title="Avg. wait" value="12 min" change="-4 min" trend="down" tone="positive" icon={Clock} />
      </div>
      <Tabs defaultValue="months">
        <TabsList>
          <TabsTrigger value="months">Per month</TabsTrigger>
          <TabsTrigger value="sites">Per site</TabsTrigger>
        </TabsList>
        <Card>
          <CardHeader><CardTitle>Visits</CardTitle></CardHeader>
          <CardContent>
            <TabsContent value="months">
              <ChartContainer config={config} className="h-64 w-full">
                <BarChart data={months}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="month" tickLine={false} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  {sites.map((key) => (
                    <Bar key={key} dataKey={key} stackId="v" fill={\`var(--color-\${key})\`} />
                  ))}
                </BarChart>
              </ChartContainer>
            </TabsContent>
            <TabsContent value="sites" className="space-y-3 text-sm">
              {sites.map((key) => (
                <div key={key}>
                  {config[key].label}: {sum(key)}
                  <Progress value={(sum(key) / total) * 100} />
                </div>
              ))}
            </TabsContent>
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
