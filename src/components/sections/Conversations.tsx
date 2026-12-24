import { useMemo, useState, useEffect } from 'react';
import { Phone, Clock, MessageSquare, ChevronRight } from 'lucide-react';
import { useAppSelector } from '../../store/hooks';
import { CallLog } from '../../types';

interface ConversationsProps {
  onViewTranscript: (call: CallLog) => void;
}

export default function Conversations({ onViewTranscript }: ConversationsProps) {
  const { filteredData, error } = useAppSelector((state) => state.callData);
  const [filterType, setFilterType] = useState<'user' | 'agent'>('user');
  const [selectedFilterValue, setSelectedFilterValue] = useState<string>('all');

  useEffect(() => {
    setSelectedFilterValue('all');
  }, [filterType]);

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatDate = (timestamp: string) => {
    return new Date(timestamp).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getCallPreview = (transcript: any[]) => {
    // Don't show transcript content, just indicate if transcript exists
    return transcript && transcript.length > 0 ? 'Call completed with conversation' : 'No conversation recorded';
  };

  if (error) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6 sm:p-8">
        <div className="text-center space-y-2">
          <MessageSquare className="w-10 h-10 sm:w-12 sm:h-12 text-red-500 mx-auto mb-2" />
          <h3 className="text-base sm:text-lg font-semibold text-gray-900">Unable to load transcripts</h3>
          <p className="text-sm sm:text-base text-gray-600">{error}</p>
        </div>
      </div>
    );
  }

  if (!filteredData.callLogs || filteredData.callLogs.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6 sm:p-8">
        <div className="text-center">
          <MessageSquare className="w-10 h-10 sm:w-12 sm:h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-base sm:text-lg font-medium text-gray-900 mb-2">No Conversations Found</h3>
          <p className="text-sm sm:text-base text-gray-600">No call conversations are available to display.</p>
        </div>
      </div>
    );
  }

  // Sort calls by start_time in descending order (latest first)
  const sortedCallLogs = useMemo(() => {
    return [...filteredData.callLogs].sort((a, b) => {
      return new Date(b.start_time).getTime() - new Date(a.start_time).getTime();
    });
  }, [filteredData.callLogs]);

  const userOptions = useMemo(() => {
    const map = new Map<string, string>();
    sortedCallLogs.forEach((call) => {
      const key = call.phone_number || call.uid;
      const label = call.user_name || call.phone_number || 'Unknown User';
      if (!map.has(key)) {
        map.set(key, label);
      }
    });
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [sortedCallLogs]);

  const agentOptions = useMemo(() => {
    const map = new Map<string, string>();
    sortedCallLogs.forEach((call) => {
      const key = call.agent_id || 'unknown-agent';
      const label = call.agent_label || call.agent_id || 'Unknown Agent';
      if (!map.has(key)) {
        map.set(key, label);
      }
    });
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [sortedCallLogs]);

  const filteredCallLogs = useMemo(() => {
    if (selectedFilterValue === 'all') {
      return sortedCallLogs;
    }

    return sortedCallLogs.filter((call) => {
      if (filterType === 'user') {
        const key = call.phone_number || call.uid;
        return key === selectedFilterValue;
      }
      const key = call.agent_id || 'unknown-agent';
      return key === selectedFilterValue;
    });
  }, [sortedCallLogs, filterType, selectedFilterValue]);

  const activeFilterOptions = filterType === 'user' ? userOptions : agentOptions;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-lg shadow-sm border border-gray-100">
        <div className="p-4 sm:p-6 border-b border-gray-100">
          <div className="flex flex-col gap-4">
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-gray-900">Recent Conversations</h2>
              <p className="text-xs sm:text-sm text-gray-600 mt-1">
                {filteredCallLogs.length} conversation{filteredCallLogs.length !== 1 ? 's' : ''} found
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center space-x-2 text-xs sm:text-sm text-gray-600">
                <span className="font-medium">Filter by:</span>
                <div className="inline-flex rounded-md border border-gray-200">
                  <button
                    type="button"
                    className={`px-3 py-1 text-xs sm:text-sm rounded-l-md ${filterType === 'user' ? 'bg-gray-900 text-white' : 'text-gray-700'}`}
                    onClick={() => setFilterType('user')}
                  >
                    Users
                  </button>
                  <button
                    type="button"
                    className={`px-3 py-1 text-xs sm:text-sm rounded-r-md ${filterType === 'agent' ? 'bg-gray-900 text-white' : 'text-gray-700'}`}
                    onClick={() => setFilterType('agent')}
                  >
                    Agents
                  </button>
                </div>
              </div>
              <div className="flex items-center space-x-2 text-xs sm:text-sm text-gray-600">
                <label className="font-medium">
                  {filterType === 'user' ? 'User' : 'Agent'}
                </label>
                <select
                  value={selectedFilterValue}
                  onChange={(e) => setSelectedFilterValue(e.target.value)}
                  className="border border-gray-200 rounded-md px-3 py-1 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-200"
                >
                  <option value="all">
                    {filterType === 'user' ? 'All Users' : 'All Agents'}
                  </option>
                  {activeFilterOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
        
        <div className="divide-y divide-gray-100">
          {filteredCallLogs.length === 0 && (
            <div className="p-6 text-center text-sm text-gray-500">
              No conversations match the selected {filterType}.
            </div>
          )}
          {filteredCallLogs.map((call) => (
            <div
              key={call.session_id}
              className="p-4 sm:p-6 hover:bg-gray-50 transition-colors cursor-pointer"
              onClick={() => onViewTranscript(call)}
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-0">
                <div className="flex items-start sm:items-center space-x-3 sm:space-x-4 flex-1 min-w-0">
                  <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <Phone className="w-5 h-5 text-blue-600" />
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <h3 className="text-sm font-medium text-gray-900 break-all sm:break-normal">
                        {filterType === 'user' ? (call.user_name || call.phone_number) : (call.agent_label || call.agent_id)}
                      </h3>
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 whitespace-nowrap">
                        Completed
                      </span>
                    </div>
                    
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:space-x-4 text-xs sm:text-sm text-gray-600 mb-2">
                      <div className="flex items-center space-x-1">
                        <Clock className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                        <span className="break-words">{formatDate(call.start_time)} at {formatTime(call.start_time)}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <span>Duration: {formatDuration(call.duration)}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <MessageSquare className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                        <span>{call.transcript.length} messages</span>
                      </div>
                      <div className="text-xs sm:text-sm text-gray-600">
                        Agent: {call.agent_label || call.agent_id || 'Unknown Agent'}
                      </div>
                    </div>
                    
                    <p className="text-xs sm:text-sm text-gray-500 break-words">
                      {getCallPreview(call.transcript)}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center justify-between sm:justify-end space-x-3 sm:ml-4 flex-shrink-0">
                  <div className="text-left sm:text-right">
                    <div className="text-xs sm:text-sm font-medium text-gray-900">
                      View Transcript
                    </div>
                    <div className="text-xs text-gray-500">
                      Click to analyze
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-gray-400 flex-shrink-0" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
