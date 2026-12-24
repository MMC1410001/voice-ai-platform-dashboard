import React from 'react';

interface MultiLineChartProps {
  data: {
    labels: string[];
    series: { label: string; color: string; data: number[] }[];
  };
  className?: string;
}

export default function MultiLineChart({ data, className = '' }: MultiLineChartProps) {
  const { labels, series } = data;

  if (!labels.length || !series.length) {
    return (
      <div className={`flex items-center justify-center p-6 text-sm text-gray-500 ${className}`}>
        Not enough usage data to visualize.
      </div>
    );
  }

  const chartHeight = 220;
  const chartWidth = 600;
  const padding = 40;
  const maxValue = Math.max(...series.flatMap((s) => s.data), 1);

  const getPoint = (value: number, index: number) => {
    const x = (index / (labels.length - 1 || 1)) * (chartWidth - padding * 2) + padding;
    const y = chartHeight - padding - ((value / maxValue) * (chartHeight - padding * 2));
    return { x, y };
  };

  return (
    <div className={`bg-white rounded-lg ${className}`}>
      <svg width="100%" height={chartHeight} viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="overflow-visible">
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = chartHeight - padding - (ratio * (chartHeight - padding * 2));
          const value = Math.round(maxValue * ratio);
          return (
            <g key={ratio}>
              <line
                x1={padding}
                y1={y}
                x2={chartWidth - padding}
                y2={y}
                stroke="#e5e7eb"
                strokeWidth="1"
                strokeDasharray="2,2"
              />
              <text x={padding - 10} y={y + 4} textAnchor="end" fontSize="12" fill="#6b7280">
                {value}
              </text>
            </g>
          );
        })}

        {series.map((serie) => {
          const points = serie.data.map((value, index) => {
            const { x, y } = getPoint(value, index);
            return `${x},${y}`;
          });
          return (
            <polyline
              key={serie.label}
              points={points.join(' ')}
              fill="none"
              stroke={serie.color}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        })}

        {series.map((serie) =>
          serie.data.map((value, index) => {
            const { x, y } = getPoint(value, index);
            return (
              <circle
                key={`${serie.label}-${index}`}
                cx={x}
                cy={y}
                r="3"
                fill="#fff"
                stroke={serie.color}
                strokeWidth="2"
              />
            );
          })
        )}

        {labels.map((label, index) => {
          const x = (index / (labels.length - 1 || 1)) * (chartWidth - padding * 2) + padding;
          return (
            <text key={label} x={x} y={chartHeight - 10} textAnchor="middle" fontSize="12" fill="#6b7280">
              {label}
            </text>
          );
        })}
      </svg>

      <div className="flex flex-wrap gap-3 mt-4 px-4 pb-2 text-xs text-gray-700">
        {series.map((serie) => (
          <div key={serie.label} className="flex items-center space-x-2">
            <span className="inline-block w-3 h-3 rounded-full" style={{ backgroundColor: serie.color }} />
            <span>{serie.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

