import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { STATUS_META, PRIORITY_META } from '@/lib/constants';
import type { Analytics } from '@/lib/types';
import { EmptyState } from '@/components/ui';
import { BarChart3 } from 'lucide-react';

// Validated categorical order (dataviz validator: CVD + normal-vision PASS in light mode).
export const SERIES = { primary: '#2452DB', secondary: '#14B8A6', tertiary: '#F59E0B' };
const AXIS = { fontSize: 11.5, fill: '#64748B' };
const GRID = '#EEF1F5';

function TooltipBox({ active, payload, label, unit }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string; unit?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-pop">
      {label && <div className="mb-1 font-semibold text-ink">{label}</div>}
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2 text-ink-soft">
          <span className="h-2 w-2 rounded-sm" style={{ background: p.color }} />
          <span>{p.name}</span>
          <span className="ml-auto pl-4 font-semibold text-ink">
            {p.value}
            {unit}
          </span>
        </div>
      ))}
    </div>
  );
}

const legendFmt = (v: string) => <span className="text-xs text-ink-soft">{v}</span>;

export function TrendChart({ data, height = 260 }: { data: Analytics['monthly']; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="gCreated" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={SERIES.primary} stopOpacity={0.18} />
            <stop offset="1" stopColor={SERIES.primary} stopOpacity={0} />
          </linearGradient>
          <linearGradient id="gResolved" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={SERIES.secondary} stopOpacity={0.16} />
            <stop offset="1" stopColor={SERIES.secondary} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="month" tick={AXIS} axisLine={false} tickLine={false} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} allowDecimals={false} />
        <Tooltip content={<TooltipBox />} cursor={{ stroke: '#CBD5E1', strokeDasharray: 4 }} />
        <Legend iconType="circle" iconSize={8} formatter={legendFmt} wrapperStyle={{ paddingTop: 8 }} />
        <Area type="monotone" dataKey="created" name="Raised" stroke={SERIES.primary} strokeWidth={2} fill="url(#gCreated)" dot={{ r: 3, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 5 }} />
        <Area type="monotone" dataKey="resolved" name="Resolved" stroke={SERIES.secondary} strokeWidth={2} fill="url(#gResolved)" dot={{ r: 3, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 5 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function CategoryChart({ data, height = 280 }: { data: Analytics['byCategory']; height?: number }) {
  const rows = data.filter((d) => d.count > 0);
  if (!rows.length) return <EmptyState icon={BarChart3} title="No complaints yet" />;
  return (
    <ResponsiveContainer width="100%" height={Math.max(height, rows.length * 30)}>
      <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 24, left: 8, bottom: 0 }} barCategoryGap={6}>
        <CartesianGrid stroke={GRID} horizontal={false} />
        <XAxis type="number" tick={AXIS} axisLine={false} tickLine={false} allowDecimals={false} />
        <YAxis type="category" dataKey="category" tick={{ ...AXIS, fill: '#334155' }} width={150} axisLine={false} tickLine={false} />
        <Tooltip content={<TooltipBox />} cursor={{ fill: '#F1F5F9' }} />
        <Bar dataKey="count" name="Complaints" fill={SERIES.primary} radius={[0, 4, 4, 0]} maxBarSize={18} label={{ position: 'right', fontSize: 11, fill: '#475569' }} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function StatusDonut({ data, height = 240 }: { data: Analytics['byStatus']; height?: number }) {
  const rows = data.filter((d) => d.count > 0).map((d) => ({ name: STATUS_META[d.status].label, value: d.count, color: STATUS_META[d.status].color }));
  const total = rows.reduce((s, r) => s + r.value, 0);
  if (!total) return <EmptyState icon={BarChart3} title="No complaints yet" />;
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative w-full max-w-[220px]" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows} dataKey="value" nameKey="name" innerRadius="64%" outerRadius="92%" paddingAngle={1.5} stroke="#fff" strokeWidth={2}>
              {rows.map((r) => (
                <Cell key={r.name} fill={r.color} />
              ))}
            </Pie>
            <Tooltip content={<TooltipBox />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="font-display text-2xl font-bold text-ink">{total}</div>
            <div className="text-[11px] text-ink-mute">complaints</div>
          </div>
        </div>
      </div>
      <ul className="grid w-full flex-1 grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: r.color }} />
            <span className="min-w-0 flex-1 truncate text-ink-soft">{r.name}</span>
            <span className="font-semibold text-ink">{r.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function WorkloadChart({ data, height = 260 }: { data: Analytics['technicianWorkload']; height?: number }) {
  if (!data.length) return <EmptyState icon={BarChart3} title="No technicians" />;
  const rows = data.map((d) => ({ ...d, label: d.name.split(' ')[0] + (d.society ? ` (${d.society})` : '') }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={rows} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} interval={0} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} allowDecimals={false} />
        <Tooltip content={<TooltipBox />} cursor={{ fill: '#F1F5F9' }} />
        <Legend iconType="circle" iconSize={8} formatter={legendFmt} wrapperStyle={{ paddingTop: 8 }} />
        <Bar dataKey="active" name="Active jobs" stackId="a" fill={SERIES.tertiary} stroke="#fff" strokeWidth={1} maxBarSize={36} />
        <Bar dataKey="completed" name="Completed" stackId="a" fill={SERIES.primary} stroke="#fff" strokeWidth={1} radius={[4, 4, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SocietyCompareChart({ data, height = 260 }: { data: Analytics['societyComparison']; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barGap={2} barCategoryGap="30%">
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="name" tick={AXIS} axisLine={false} tickLine={false} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} allowDecimals={false} />
        <Tooltip content={<TooltipBox />} cursor={{ fill: '#F1F5F9' }} />
        <Legend iconType="circle" iconSize={8} formatter={legendFmt} wrapperStyle={{ paddingTop: 8 }} />
        <Bar dataKey="total" name="Total" fill={SERIES.primary} radius={[4, 4, 0, 0]} maxBarSize={34} />
        <Bar dataKey="resolved" name="Resolved" fill={SERIES.secondary} radius={[4, 4, 0, 0]} maxBarSize={34} />
        <Bar dataKey="open" name="Open" fill={SERIES.tertiary} radius={[4, 4, 0, 0]} maxBarSize={34} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ResolutionChart({ data, height = 260 }: { data: Analytics['resolutionByCategory']; height?: number }) {
  if (!data.length) return <EmptyState icon={BarChart3} title="No resolved complaints yet" />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 16, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="category" tick={{ ...AXIS, fontSize: 10.5 }} axisLine={false} tickLine={false} interval={0} tickFormatter={(v: string) => v.split(' ')[0]} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} unit="h" />
        <Tooltip content={<TooltipBox unit=" h" />} cursor={{ fill: '#F1F5F9' }} />
        <Bar dataKey="hours" name="Avg. resolution" fill={SERIES.primary} radius={[4, 4, 0, 0]} maxBarSize={30} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function PriorityBars({ data }: { data: Analytics['byPriority'] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div className="space-y-3">
      {data.map((d) => (
        <div key={d.priority}>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-medium text-ink-soft">{PRIORITY_META[d.priority].label}</span>
            <span className="text-ink-mute">
              <span className="font-semibold text-ink">{d.count}</span> total · {d.open} open
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full" style={{ width: `${(d.count / max) * 100}%`, background: PRIORITY_META[d.priority].color }} />
          </div>
        </div>
      ))}
    </div>
  );
}
