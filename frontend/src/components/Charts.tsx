import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const AXIS = { stroke: "#6b7280", fontSize: 11 };
const GRID = "#1f2937";

const tooltipStyle = {
  background: "#111827",
  border: "1px solid #1f2937",
  borderRadius: 8,
  fontSize: 12,
  color: "#e5e7eb",
} as const;

/** Histórico de scores (0–100) ao longo das reuniões. */
export function ScoresChart({ scores }: { scores: number[] }) {
  // Backend devolve do mais recente p/ o mais antigo; exibimos cronológico.
  const data = scores
    .slice()
    .reverse()
    .map((v, i) => ({ i: i + 1, score: v }));
  return (
    <ResponsiveContainer width="100%" height={120}>
      <AreaChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: -24 }}>
        <defs>
          <linearGradient id="gScore" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0ea5e9" stopOpacity={0.5} />
            <stop offset="100%" stopColor="#0ea5e9" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="i" tick={AXIS} axisLine={{ stroke: GRID }} tickLine={false} />
        <YAxis domain={[0, 100]} tick={AXIS} axisLine={false} tickLine={false} width={36} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}/100`, "Score"]} />
        <Area
          type="monotone"
          dataKey="score"
          stroke="#0ea5e9"
          strokeWidth={2}
          fill="url(#gScore)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Tendência de sentimento (0–100%) ao longo do tempo. */
export function SentimentTrendChart({
  points,
}: {
  points: { score: number; clima: string; ts: number }[];
}) {
  const data = points
    .slice()
    .reverse()
    .map((p, i) => ({
      i: i + 1,
      pct: Math.round((p.score ?? 0.5) * 100),
      clima: p.clima ?? "",
    }));
  return (
    <ResponsiveContainer width="100%" height={120}>
      <LineChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: -24 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="i" tick={AXIS} axisLine={{ stroke: GRID }} tickLine={false} />
        <YAxis domain={[0, 100]} tick={AXIS} axisLine={false} tickLine={false} width={36} />
        <Tooltip
          contentStyle={tooltipStyle}
          formatter={(v, _n, p) => [`${v}% · ${p?.payload?.clima ?? ""}`, "Sentimento"]}
        />
        <Line type="monotone" dataKey="pct" stroke="#10b981" strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
