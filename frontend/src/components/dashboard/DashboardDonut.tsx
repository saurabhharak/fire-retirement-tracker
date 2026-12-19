import { PieChart, Pie, Cell, Tooltip } from "recharts";

export interface DonutSlice {
  name: string;
  value: number;
  color: string;
}

export default function DashboardDonut({
  data,
  formatTooltip,
}: {
  data: DonutSlice[];
  formatTooltip: (value: number) => string;
}) {
  return (
    <PieChart width={130} height={130}>
      <Pie
        data={data}
        cx={60}
        cy={60}
        innerRadius={36}
        outerRadius={58}
        dataKey="value"
        strokeWidth={0}
      >
        {data.map((entry, index) => (
          <Cell key={index} fill={entry.color} />
        ))}
      </Pie>
      <Tooltip
        contentStyle={{
          backgroundColor: "#132E3D",
          border: "1px solid #1A3A5C",
          borderRadius: "8px",
          color: "#E8ECF1",
          fontSize: 12,
        }}
        formatter={(value) => [formatTooltip(Number(value)), ""]}
      />
    </PieChart>
  );
}
