import React from 'react';
import { BookingsData } from '../../types';

interface BarChartProps {
  data: BookingsData[];
  className?: string;
}

export default function BarChart({ data, className = '' }: BarChartProps) {
  const maxBookings = Math.max(...data.map(d => d.bookings));
  const chartHeight = 200;
  const chartWidth = 400;
  const padding = 40;
  const barWidth = (chartWidth - padding * 2) / data.length - 10;

  return (
    <div className={`bg-white p-4 rounded-lg ${className}`}>
      <svg width="100%" height={chartHeight} viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="overflow-visible">
        {/* Y-axis labels */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = chartHeight - padding - (ratio * (chartHeight - padding * 2));
          const value = Math.round(maxBookings * ratio);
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

        {/* Bars */}
        {data.map((item, index) => {
          const x = padding + (index * (chartWidth - padding * 2) / data.length) + 5;
          const barHeight = (item.bookings / maxBookings) * (chartHeight - padding * 2);
          const y = chartHeight - padding - barHeight;
          
          return (
            <g key={index}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                fill="#6b7280"
                rx="4"
              />
              <text
                x={x + barWidth / 2}
                y={chartHeight - 10}
                textAnchor="middle"
                fontSize="12"
                fill="#6b7280"
              >
                {item.date}
              </text>
              <text
                x={x + barWidth / 2}
                y={y - 5}
                textAnchor="middle"
                fontSize="11"
                fill="#374151"
                fontWeight="500"
              >
                {item.bookings}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}