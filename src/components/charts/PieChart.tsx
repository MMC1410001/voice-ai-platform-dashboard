import React from 'react';
import { AgentUsageData } from '../../types';

interface PieChartProps {
  data: AgentUsageData[];
  className?: string;
  totalLabel?: string;
}

const COLORS = ['#111827', '#1f2937', '#4b5563', '#6b7280', '#9ca3af', '#d1d5db'];

export default function PieChart({ data, className = '', totalLabel = 'Total Calls' }: PieChartProps) {
  const totalCalls = data.reduce((sum, item) => sum + item.totalCalls, 0);
  const circumference = 2 * Math.PI * 16;
  let dashOffset = 0;

  if (data.length === 0 || totalCalls === 0) {
    return (
      <div className={`flex flex-col items-center justify-center p-6 text-center text-sm text-gray-500 ${className}`}>
        <p>No usage data available for the selected range.</p>
      </div>
    );
  }

  return (
    <div className={`flex flex-col md:flex-row items-center gap-6 ${className}`}>
      <div className="relative w-40 h-40">
        <svg viewBox="0 0 72 72" className="transform -rotate-90">
          <circle cx="36" cy="36" r="16" fill="none" stroke="#e5e7eb" strokeWidth="32" />
          {data.map((slice, index) => {
            const value = slice.totalCalls / totalCalls;
            const sliceLength = value * circumference;
            const circle = (
              <circle
                key={slice.agentId}
                cx="36"
                cy="36"
                r="16"
                fill="none"
                stroke={COLORS[index % COLORS.length]}
                strokeWidth="32"
                strokeDasharray={`${sliceLength} ${circumference - sliceLength}`}
                strokeDashoffset={-dashOffset}
              />
            );
            dashOffset += sliceLength;
            return circle;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <p className="text-xs text-gray-500">{totalLabel}</p>
          <p className="text-lg font-semibold text-gray-900">{totalCalls}</p>
        </div>
      </div>

      <div className="flex-1 space-y-2 w-full">
        {data.map((slice, index) => {
          const percentage = ((slice.totalCalls / totalCalls) * 100).toFixed(1);
          return (
            <div key={slice.agentId} className="flex items-center justify-between text-sm">
              <div className="flex items-center space-x-2">
                <span
                  className="inline-block w-3 h-3 rounded-full"
                  style={{ backgroundColor: COLORS[index % COLORS.length] }}
                />
                <span className="font-medium text-gray-900">
                  {slice.agentName || slice.agentId}
                </span>
              </div>
              <div className="text-gray-600">
                {slice.totalCalls} calls · {percentage}%
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
