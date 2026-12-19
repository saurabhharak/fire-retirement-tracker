import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { formatIndian, formatRupees } from "../../lib/formatIndian";

export interface GrowthChartPoint {
  year: number;
  equity: number;
  debtGoldCash: number;
}

export default function GrowthChart({
  data,
  retirementChartYear,
}: {
  data: GrowthChartPoint[];
  retirementChartYear: number;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="colorEquity" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#00895E" stopOpacity={0.6} />
            <stop offset="95%" stopColor="#00895E" stopOpacity={0.05} />
          </linearGradient>
          <linearGradient id="colorDebt" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#1A3A5C" stopOpacity={0.6} />
            <stop offset="95%" stopColor="#1A3A5C" stopOpacity={0.05} />
          </linearGradient>
        </defs>
        <XAxis
          dataKey="year"
          stroke="#E8ECF140"
          tick={{ fill: "#E8ECF160", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          width={44}
          stroke="#E8ECF140"
          tick={{ fill: "#E8ECF160", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v: number) =>
            v >= 10000000
              ? `${(v / 10000000).toFixed(1)}Cr`
              : v >= 100000
              ? `${(v / 100000).toFixed(0)}L`
              : formatIndian(v)
          }
        />
        <Tooltip
          contentStyle={{
            backgroundColor: "#132E3D",
            border: "1px solid #1A3A5C",
            borderRadius: "8px",
            color: "#E8ECF1",
          }}
          formatter={(value, name) => [
            formatRupees(Number(value)),
            String(name) === "equity" ? "Equity" : "Debt+Metals+Cash",
          ]}
          labelFormatter={(label) => `Year ${label}`}
        />
        <ReferenceLine
          x={retirementChartYear}
          stroke="#D4A843"
          strokeDasharray="4 4"
          strokeWidth={2}
          label={{
            value: `FIRE (${retirementChartYear})`,
            position: "top",
            fill: "#D4A843",
            fontSize: 11,
            fontWeight: "bold",
          }}
        />
        <Area
          type="monotone"
          dataKey="debtGoldCash"
          stackId="1"
          stroke="#1A3A5C"
          fill="url(#colorDebt)"
        />
        <Area
          type="monotone"
          dataKey="equity"
          stackId="1"
          stroke="#00895E"
          fill="url(#colorEquity)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
