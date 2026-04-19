import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Legend,
  Tooltip,
} from "recharts";

const COLORS = ["#34d399", "#f87171", "#60a5fa", "#fbbf24", "#a78bfa"];

export type Slice = { name: string; value: number };

type Props = { data: Slice[] };

export function AllocationChart({ data }: Props) {
  const filtered = data.filter((d) => d.value > 0);
  if (filtered.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-600 text-slate-500">
        Upload a CSV or add cash to see allocation.
      </div>
    );
  }

  return (
    <div className="h-80 w-full overflow-visible">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart margin={{ top: 20, right: 30, bottom: 10, left: 30 }}>
          <Pie
            data={filtered}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            outerRadius={80}
            label={({ percent }) =>
              `${((percent ?? 0) * 100).toFixed(0)}%`
            }
            labelLine={true}
          >
            {filtered.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="#0c0f14" />
            ))}
          </Pie>
          <Tooltip
            formatter={(v: number) =>
              `$${v.toLocaleString(undefined, { maximumFractionDigits: 0 })}`
            }
            contentStyle={{
              background: "#1a2029",
              border: "1px solid #334155",
              borderRadius: "8px",
            }}
          />
          <Legend
            wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
