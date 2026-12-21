import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface AccuracyTrendPoint {
  session: string;
  paper1: number | null;
  paper2: number | null;
}

export function AccuracyTrendChart({ data }: { data: AccuracyTrendPoint[] }) {
  return (
    <div className="h-64 w-full min-w-0 overflow-hidden">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" strokeOpacity={0.35} />
          <XAxis
            dataKey="session"
            tick={{ fontSize: 12, fill: '#64748b' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 12, fill: '#64748b' }}
            axisLine={false}
            tickLine={false}
            unit="%"
          />
          <Tooltip
            contentStyle={{
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Line
            type="monotone"
            dataKey="paper1"
            name="Paper 1 Accuracy %"
            stroke="#3B82F6"
            strokeWidth={2.25}
            connectNulls
            dot={{ r: 3.5 }}
            activeDot={{ r: 5 }}
          />
          <Line
            type="monotone"
            dataKey="paper2"
            name="Paper 2 Accuracy %"
            stroke="#4F46E5"
            strokeWidth={2.25}
            connectNulls
            dot={{ r: 3.5 }}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
