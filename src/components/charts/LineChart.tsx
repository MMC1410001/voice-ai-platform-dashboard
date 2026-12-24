import React from 'react';
import { CallVolumeData } from '../../types';

interface LineChartProps {
  data: CallVolumeData[];
  className?: string;
}

export default function LineChart({ data, className = '' }: LineChartProps) {
  if (data.length === 0) {
    return (
      <div className={`flex items-center justify-center p-6 text-sm text-gray-500 ${className}`}>
        No data available for the selected range.
      </div>
    );
  }

  const maxCalls = Math.max(...data.map(d => d.calls), 1);
  const chartHeight = 200;
  const chartWidth = 600;
  const padding = 40;

  const denominator = Math.max(data.length - 1, 1);
  const points = data.map((item, index) => {
    const x = (index / denominator) * (chartWidth - padding * 2) + padding;
    const y = chartHeight - padding - ((item.calls / maxCalls) * (chartHeight - padding * 2));
    return `${x},${y}`;
  }).join(' ');

  return (
    <div className={`bg-white p-4 rounded-lg ${className}`}>
      <svg width="100%" height={chartHeight} viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="overflow-visible">
        {/* Grid lines */}
        <defs>
          <pattern id="grid" width="50" height="40" patternUnits="userSpaceOnUse">
            <path d="M 50 0 L 0 0 0 40" fill="none" stroke="#f0f0f0" strokeWidth="1"/>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />

        {/* Y-axis labels */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = chartHeight - padding - (ratio * (chartHeight - padding * 2));
          const value = Math.round(maxCalls * ratio);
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
              <text
                x={padding - 10}
                y={y + 4}
                textAnchor="end"
                fontSize="12"
                fill="#6b7280"
              >
                {value}
              </text>
            </g>
          );
        })}

        {/* Line */}
        <polyline
          points={points}
          fill="none"
          stroke="#374151"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Points */}
        {data.map((item, index) => {
          const x = (index / denominator) * (chartWidth - padding * 2) + padding;
          const y = chartHeight - padding - ((item.calls / maxCalls) * (chartHeight - padding * 2));
          return (
            <circle
              key={index}
              cx={x}
              cy={y}
              r="4"
              fill="#374151"
              stroke="white"
              strokeWidth="2"
            />
          );
        })}

        {/* X-axis labels */}
        {data.map((item, index) => {
          const x = (index / denominator) * (chartWidth - padding * 2) + padding;
          return (
            <text
              key={index}
              x={x}
              y={chartHeight - 10}
              textAnchor="middle"
              fontSize="12"
              fill="#6b7280"
            >
              {item.time}
            </text>
          );
        })}
      </svg>
    </div>
  );
}
