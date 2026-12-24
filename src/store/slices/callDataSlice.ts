import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { ApiCallData, AgentUsageData, BookingsData, CallLog, CallVolumeData, DashboardMetrics, TranscriptMessage } from '../../types';
import { SessionResponse, API_BASE_URL } from '../../services/api';

interface CallDataState {
  callData: ApiCallData[];
  loading: boolean;
  error: string | null;
  lastFetched: number | null;
  metrics: DashboardMetrics;
  callLogs: CallLog[];
  totalUsageMinutes: number;
  dateFilter: {
    from: string;
    to: string;
  };
  filteredData: {
    callData: ApiCallData[];
    metrics: DashboardMetrics;
    callLogs: CallLog[];
    totalUsageMinutes: number;
    callVolumeData: CallVolumeData[];
    bookingsData: BookingsData[];
    agentUsage: AgentUsageData[];
  };
}

const initialState: CallDataState = {
  callData: [],
  loading: false,
  error: null,
  lastFetched: null,
  metrics: {
    totalCalls: 0,
    bookings: 0,
    averageCallTime: 0,
    successRate: 0,
  },
  callLogs: [],
  totalUsageMinutes: 0,
  dateFilter: {
    from: '2025-01-01',
    to: new Date().toISOString().split('T')[0],
  },
  filteredData: {
    callData: [],
    metrics: {
      totalCalls: 0,
      bookings: 0,
      averageCallTime: 0,
      successRate: 0,
    },
    callLogs: [],
    totalUsageMinutes: 0,
    callVolumeData: [],
    bookingsData: [],
    agentUsage: [],
  },
};

// Async thunk for fetching call data
export const fetchCallData = createAsyncThunk(
  'callData/fetchCallData',
  async (_, { rejectWithValue }) => {
    try {
      const token = localStorage.getItem('firebaseToken');
      if (!token) {
        throw new Error('No authentication token found. Please log in again.');
      }

      // Use new sessions endpoint (replaces deprecated /api/data)
      const url = `${API_BASE_URL}/sessions?limit=200`;
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        // Surface friendly errors for common cases
        if (response.status === 404) {
          throw new Error('Sessions endpoint not found. Please update backend.');
        }
        if (response.status === 403) {
          throw new Error('Access denied. Your role cannot view transcripts.');
        }
        if (response.status === 401) {
          throw new Error('Authentication failed. Please log in again.');
        }
        const errorBody = await response.json().catch(() => ({}));
        throw new Error(errorBody.detail || 'Failed to fetch call data');
      }

      const data: SessionResponse[] = await response.json();

      // Map sessions into previous ApiCallData-like shape for downstream consumers
      const mapped: ApiCallData[] = data.map((session) => ({
        _id: session.session_id,
        session_id: session.session_id,
        user_name: session.user_name,
        room: { name: session.room_name },
        agent_identity: session.agent_id || null,
        agent_name: session.agent_name,
        language_preference: session.language_preference || 'en-IN',
        sip: {
          attributes: {
            'sip.trunkPhoneNumber': '',
            'sip.trunkID': '',
            'sip.callIDFull': '',
            'sip.phoneNumber': session.user_identity || 'Unknown',
            'sip.hostname': '',
            'sip.callStatus': '',
            'sip.callTag': '',
            'sip.ruleID': '',
            'sip.callID': '',
          },
          status: 'completed',
          phoneNumber: session.user_identity || 'Unknown',
          callID: session.session_id,
          trunkID: '',
          trunkPhoneNumber: '',
          ruleID: '',
        },
        transcript: session.conversation.map((msg) => ({
          id: msg.id || `${session.session_id}-${msg.turn}`,
          role: msg.role,
          text: Array.isArray(msg.text) ? msg.text : [msg.text],
          turn: msg.turn,
        })),
        started_at: session.started_at,
        ended_at: session.ended_at,
        duration: {
          seconds: session.duration_seconds,
          hms: session.duration_hms,
        },
      }));

      return mapped;
    } catch (error) {
      return rejectWithValue(error instanceof Error ? error.message : 'Unknown error');
    }
  }
);

// Helper functions
const calculateMetrics = (callData: ApiCallData[]): DashboardMetrics => {
  const totalCalls = callData.length;
  
  const totalDuration = callData.reduce((sum, call) => {
    return sum + call.duration.seconds;
  }, 0);

  const averageCallTime = totalCalls > 0 ? Math.round((totalDuration / totalCalls) / 60 * 10) / 10 : 0;
  const bookings = Math.floor(totalCalls * 0.3);
  const successRate = totalCalls > 0 ? Math.round((bookings / totalCalls) * 100 * 10) / 10 : 0;

  return {
    totalCalls,
    bookings,
    averageCallTime,
    successRate,
  };
};

const convertToCallLogs = (callData: ApiCallData[]): CallLog[] => {
  return callData.map(call => {
    // Convert new transcript format to old format
    const transcript: TranscriptMessage[] = call.transcript.map(item => ({
      id: item.id,
      role: item.role,
      content: item.text.join(' '),
      timestamp: call.started_at // Use call start time as base timestamp
    }));

    return {
      session_id: call.session_id,
      uid: call._id,
      phone_number: call.sip.phoneNumber,
      user_name: call.user_name,
      duration: call.duration.seconds,
      start_time: call.started_at,
      end_time: call.ended_at,
      transcript,
      summary: `Call from ${call.sip.phoneNumber} lasting ${call.duration.hms}. Status: ${call.sip.status}. Language: ${call.language_preference}.`,
      agent_id: call.agent_identity || null,
      agent_label: call.agent_name || call.agent_identity || null
    };
  });
};

const getTotalUsageMinutes = (callData: ApiCallData[]): number => {
  const totalSeconds = callData.reduce((sum, call) => {
    return sum + call.duration.seconds;
  }, 0);
  
  return Math.round(totalSeconds / 60);
};

const generateCallVolumeData = (callData: ApiCallData[]): CallVolumeData[] => {
  const hourlyData: { [hour: string]: number } = {};
  
  // Initialize all hours
  for (let i = 0; i < 24; i += 2) {
    const hour = i.toString().padStart(2, '0') + ':00';
    hourlyData[hour] = 0;
  }
  
  callData.forEach(call => {
    const startTime = new Date(call.started_at);
    const hour = Math.floor(startTime.getHours() / 2) * 2;
    const hourKey = hour.toString().padStart(2, '0') + ':00';
    hourlyData[hourKey]++;
  });
  
  return Object.entries(hourlyData).map(([time, calls]) => ({ time, calls }));
};

const generateBookingsData = (callData: ApiCallData[]): BookingsData[] => {
  const dailyData: { [day: string]: number } = {
    'Mon': 0, 'Tue': 0, 'Wed': 0, 'Thu': 0, 'Fri': 0, 'Sat': 0, 'Sun': 0
  };
  
  callData.forEach(call => {
    const startTime = new Date(call.started_at);
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dayName = dayNames[startTime.getDay()];
    // Assume 30% of calls result in bookings
    dailyData[dayName] += Math.random() > 0.7 ? 1 : 0;
  });
  
  return Object.entries(dailyData).map(([date, bookings]) => ({ date, bookings }));
};

const calculateAgentUsage = (callData: ApiCallData[]): AgentUsageData[] => {
  const usageMap = new Map<string, AgentUsageData>();

  callData.forEach((call) => {
    const key = call.agent_identity || 'Unknown';
    if (!usageMap.has(key)) {
      usageMap.set(key, {
        agentId: key,
        totalCalls: 0,
        totalMinutes: 0,
      });
    }
    const bucket = usageMap.get(key)!;
    bucket.totalCalls += 1;
    bucket.totalMinutes += call.duration.seconds / 60;
  });

  return Array.from(usageMap.values()).sort((a, b) => b.totalCalls - a.totalCalls);
};

const filterDataByDateRange = (callData: ApiCallData[], fromDate: string, toDate: string) => {
  const from = new Date(fromDate);
  const to = new Date(toDate);
  to.setHours(23, 59, 59, 999); // Include the entire end date
  
  return callData.filter(call => {
    const callDate = new Date(call.started_at);
    return callDate >= from && callDate <= to;
  });
};

const updateFilteredData = (state: CallDataState) => {
  const filteredCallData = filterDataByDateRange(state.callData, state.dateFilter.from, state.dateFilter.to);
  
  state.filteredData = {
    callData: filteredCallData,
    metrics: calculateMetrics(filteredCallData),
    callLogs: convertToCallLogs(filteredCallData),
    totalUsageMinutes: getTotalUsageMinutes(filteredCallData),
    callVolumeData: generateCallVolumeData(filteredCallData),
    bookingsData: generateBookingsData(filteredCallData),
    agentUsage: calculateAgentUsage(filteredCallData),
  };
};
const callDataSlice = createSlice({
  name: 'callData',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    setDateFilter: (state, action: PayloadAction<{ from: string; to: string }>) => {
      state.dateFilter = action.payload;
      updateFilteredData(state);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCallData.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCallData.fulfilled, (state, action: PayloadAction<ApiCallData[]>) => {
        state.loading = false;
        state.callData = action.payload;
        state.lastFetched = Date.now();
        state.metrics = calculateMetrics(action.payload);
        state.callLogs = convertToCallLogs(action.payload);
        state.totalUsageMinutes = getTotalUsageMinutes(action.payload);
        updateFilteredData(state);
      })
      .addCase(fetchCallData.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
        // Keep existing data on error
      });
  },
});

export const { clearError, setDateFilter } = callDataSlice.actions;
export default callDataSlice.reducer;
