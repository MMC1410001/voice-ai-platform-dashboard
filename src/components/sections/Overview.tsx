import React, { useEffect, useMemo, useState } from 'react';
import { Phone, Calendar, Clock, TrendingUp, CalendarDays } from 'lucide-react';
import { useAppSelector, useAppDispatch } from '../../store/hooks';
import { fetchCallData, setDateFilter } from '../../store/slices/callDataSlice';
import LineChart from '../charts/LineChart';
import BarChart from '../charts/BarChart';
import PieChart from '../charts/PieChart';
import MultiLineChart from '../charts/MultiLineChart';
import { API_BASE_URL } from '../../services/api';

export default function Overview() {
  const dispatch = useAppDispatch();
  const { 
    filteredData: { metrics, callVolumeData, bookingsData, agentUsage, callData }, 
    loading, 
    error, 
    dateFilter 
  } = useAppSelector((state) => state.callData);
  const [selectedAgent, setSelectedAgent] = useState<string>('all');
  const [agentNames, setAgentNames] = useState<Record<string, string>>({});

  const handleRefresh = () => {
    dispatch(fetchCallData());
  };

  const handleDateFilterChange = (field: 'from' | 'to', value: string) => {
    dispatch(setDateFilter({
      ...dateFilter,
      [field]: value
    }));
  };

  const applyDateFilter = () => {
    // Filter is applied automatically when dateFilter changes
    // This function can be used for additional actions if needed
  };

  useEffect(() => {
    let isMounted = true;
    const token = localStorage.getItem('firebaseToken');
    if (!token) {
      return;
    }

    const loadAgents = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/agents`, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });
        if (!response.ok) {
          throw new Error(`Failed to fetch agents (${response.status})`);
        }
        const agents = await response.json();
        if (!Array.isArray(agents)) {
          return;
        }
        const nameMap: Record<string, string> = {};
        agents.forEach((agent) => {
          const id = agent.agentId || agent.id;
          if (id) {
            nameMap[id] = agent.name || id;
          }
        });
        if (isMounted) {
          setAgentNames(nameMap);
        }
      } catch (err) {
        console.error('Failed to load agent names:', err);
      }
    };

    loadAgents();

    return () => {
      isMounted = false;
    };
  }, []);

  const usageTrendData = useMemo(() => {
    const targetCalls = selectedAgent === 'all'
      ? callData
      : callData.filter((call) => call.agent_identity === selectedAgent);

    if (targetCalls.length === 0) return [];

    const dayBuckets = new Map<string, number>();
    targetCalls.forEach((call) => {
      const dayKey = call.started_at.slice(0, 10); // YYYY-MM-DD
      const minutes = call.duration.seconds / 60;
      dayBuckets.set(dayKey, (dayBuckets.get(dayKey) || 0) + minutes);
    });

    return Array.from(dayBuckets.entries())
      .sort((a, b) => new Date(a[0]).getTime() - new Date(b[0]).getTime())
      .map(([day, minutes]) => ({
        time: new Date(day).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
        calls: Number(minutes.toFixed(1)),
      }));
  }, [callData, selectedAgent]);

  const agentUsageWithNames = useMemo(
    () =>
      agentUsage.map((agent) => ({
        ...agent,
        agentName: agentNames[agent.agentId] || agent.agentId,
      })),
    [agentUsage, agentNames]
  );

  const multiAgentTrendData = useMemo(() => {
    if (callData.length === 0) {
      return { labels: [] as string[], series: [] as { label: string; color: string; data: number[] }[] };
    }

    const palette = ['#111827', '#1f2937', '#6b7280', '#9ca3af', '#d1d5db', '#4b5563'];
    const daySet = new Set<string>();
    const agentDayMap = new Map<string, Map<string, number>>();

    callData.forEach((call) => {
      const day = call.started_at.slice(0, 10);
      daySet.add(day);
      const agentKey = call.agent_identity || 'Unknown';
      if (!agentDayMap.has(agentKey)) {
        agentDayMap.set(agentKey, new Map());
      }
      const dayMap = agentDayMap.get(agentKey)!;
      dayMap.set(day, (dayMap.get(day) || 0) + call.duration.seconds / 60);
    });

    const sortedDays = Array.from(daySet).sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
    const labels = sortedDays.map((day) =>
      new Date(day).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })
    );

    const rankedAgents = Array.from(agentDayMap.entries())
      .map(([agentId, values]) => {
        const total = Array.from(values.values()).reduce((sum, val) => sum + val, 0);
        return { agentId, values, total };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, palette.length);

    const series = rankedAgents.map((entry, index) => ({
      label: agentNames[entry.agentId] || entry.agentId,
      color: palette[index % palette.length],
      data: sortedDays.map((day) => Number((entry.values.get(day) || 0).toFixed(1))),
    }));

    return { labels, series };
  }, [callData, agentNames]);
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading call data...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4 sm:p-6">
        <h3 className="text-red-800 font-medium mb-2 text-sm sm:text-base">Error Loading Data</h3>
        <p className="text-red-600 text-xs sm:text-sm">{error}</p>
        <p className="text-red-600 text-xs sm:text-sm mt-2">Make sure the API server is running on api.cc.acmevoice.in/api/data</p>
      </div>
    );
  }

  const metricsData = [
    {
      title: 'Total Calls',
      value: metrics.totalCalls.toLocaleString(),
      icon: Phone,
      color: 'bg-gray-600'
    },
    {
      title: 'Bookings',
      value: metrics.bookings.toString(),
      icon: Calendar,
      color: 'bg-gray-700'
    },
    {
      title: 'Avg Call Time',
      value: `${metrics.averageCallTime} min`,
      icon: Clock,
      color: 'bg-gray-800'
    },
    {
      title: 'Success Rate',
      value: `${metrics.successRate}%`,
      icon: TrendingUp,
      color: 'bg-gray-900'
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Date Range Filter */}
      <div className="bg-white p-4 sm:p-6 rounded-lg shadow-sm border border-gray-100">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center space-x-3">
            <CalendarDays className="w-5 h-5 text-gray-600" />
            <h3 className="text-base sm:text-lg font-semibold text-gray-900">Date Range</h3>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:space-x-4 sm:gap-0">
            <div className="flex items-center space-x-2">
              <label className="text-xs sm:text-sm font-medium text-gray-700 whitespace-nowrap">From:</label>
              <input
                type="date"
                value={dateFilter.from}
                onChange={(e) => handleDateFilterChange('from', e.target.value)}
                className="flex-1 sm:flex-none px-2 sm:px-3 py-2 border border-gray-300 rounded-md text-xs sm:text-sm focus:ring-2 focus:ring-gray-500 focus:border-transparent"
              />
            </div>
            <div className="flex items-center space-x-2">
              <label className="text-xs sm:text-sm font-medium text-gray-700 whitespace-nowrap">To:</label>
              <input
                type="date"
                value={dateFilter.to}
                onChange={(e) => handleDateFilterChange('to', e.target.value)}
                className="flex-1 sm:flex-none px-2 sm:px-3 py-2 border border-gray-300 rounded-md text-xs sm:text-sm focus:ring-2 focus:ring-gray-500 focus:border-transparent"
              />
            </div>
            <button 
              onClick={applyDateFilter}
              className="px-3 sm:px-4 py-2 bg-gray-800 text-white rounded-md hover:bg-gray-900 transition-colors text-xs sm:text-sm font-medium"
            >
              Apply Filter
            </button>
            <button 
              onClick={handleRefresh}
              className="px-3 sm:px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors text-xs sm:text-sm font-medium"
            >
              Refresh Data
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {metricsData.map((metric) => {
          const Icon = metric.icon;
          return (
            <div key={metric.title} className="bg-white p-4 sm:p-6 rounded-lg shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs sm:text-sm text-gray-600 mb-1">{metric.title}</p>
                  <p className="text-xl sm:text-2xl font-bold text-gray-900">{metric.value}</p>
                </div>
                <div className={`w-10 h-10 sm:w-12 sm:h-12 ${metric.color} rounded-lg flex items-center justify-center flex-shrink-0`}>
                  <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <div className="bg-white p-4 sm:p-6 rounded-lg shadow-sm border border-gray-100">
          <div className="mb-4">
            <h3 className="text-base sm:text-lg font-semibold text-gray-900">Call Volume (24h)</h3>
            <p className="text-xs sm:text-sm text-gray-600">Number of calls throughout the day</p>
          </div>
          <div className="overflow-x-auto">
            <LineChart data={callVolumeData} />
          </div>
        </div>

        <div className="bg-white p-4 sm:p-6 rounded-lg shadow-sm border border-gray-100">
          <div className="mb-4">
            <h3 className="text-base sm:text-lg font-semibold text-gray-900">Weekly Bookings</h3>
            <p className="text-xs sm:text-sm text-gray-600">Appointments scheduled per day</p>
          </div>
          <div className="overflow-x-auto">
            <BarChart data={bookingsData} />
          </div>
        </div>
      </div>

      {/* Agent Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <div className="bg-white p-4 sm:p-6 rounded-lg shadow-sm border border-gray-100">
          <div className="mb-4">
            <h3 className="text-base sm:text-lg font-semibold text-gray-900">Agent Usage Distribution</h3>
            <p className="text-xs sm:text-sm text-gray-600">Share of conversations handled by each agent</p>
          </div>
          <PieChart data={agentUsageWithNames} totalLabel="Calls" />
        </div>

        <div className="bg-white p-4 sm:p-6 rounded-lg shadow-sm border border-gray-100">
          <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-base sm:text-lg font-semibold text-gray-900">Usage Over Time</h3>
              <p className="text-xs sm:text-sm text-gray-600">Daily minutes spent with your agents</p>
            </div>
            <select
              value={selectedAgent}
              onChange={(event) => setSelectedAgent(event.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md text-xs sm:text-sm focus:ring-2 focus:ring-gray-500 focus:border-transparent"
            >
              <option value="all">All Agents</option>
              {agentUsageWithNames.map((agent) => (
                <option key={agent.agentId} value={agent.agentId}>
                  {agent.agentName}
                </option>
              ))}
            </select>
          </div>
          {selectedAgent === 'all' ? (
            <MultiLineChart data={multiAgentTrendData} />
          ) : (
            <LineChart data={usageTrendData} />
          )}
        </div>
      </div>
    </div>
  );
}
