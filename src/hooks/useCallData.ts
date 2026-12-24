import { useState, useEffect } from 'react';
import { ApiCallData, DashboardMetrics, CallLog } from '../types';

export function useCallData() {
  const [callData, setCallData] = useState<ApiCallData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchCallData = async () => {
      try {
        setLoading(true);
        const response = await fetch('https://api.example.com/api/data');
        if (!response.ok) {
          throw new Error('Failed to fetch call data');
        }
        const data: ApiCallData[] = await response.json();
        setCallData(data);
        setError(null);
      } catch (err) {
        console.error('Error fetching call data:', err);
        setError(err instanceof Error ? err.message : 'Unknown error');
        // Fallback to empty array on error
        setCallData([]);
      } finally {
        setLoading(false);
      }
    };

    fetchCallData();
  }, []);

  // Calculate metrics from API data
  const calculateMetrics = (): DashboardMetrics => {
    const totalCalls = callData.length;
    
    // Calculate total duration from all calls
    const totalDuration = callData.reduce((sum, call) => {
      return sum + call.duration.seconds;
    }, 0);

    // Calculate average call time in minutes
    const averageCallTime = totalCalls > 0 ? Math.round((totalDuration / totalCalls) / 60 * 10) / 10 : 0;

    // Mock bookings and success rate for now
    const bookings = Math.floor(totalCalls * 0.3); // Assume 30% conversion rate
    const successRate = totalCalls > 0 ? Math.round((bookings / totalCalls) * 100 * 10) / 10 : 0;

    return {
      totalCalls,
      bookings,
      averageCallTime,
      successRate,
    };
  };

  // Convert API data to CallLog format for transcriptions
  const convertToCallLogs = (): CallLog[] => {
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
        duration: call.duration.seconds,
        start_time: call.started_at,
        end_time: call.ended_at,
        transcript,
        summary: `Call from ${call.sip.phoneNumber} lasting ${call.duration.hms}. Status: ${call.sip.status}. Language: ${call.language_preference}.`
      };
    });
  };

  // Calculate total duration for usage summary (in minutes)
  const getTotalUsageMinutes = (): number => {
    const totalSeconds = callData.reduce((sum, call) => {
      return sum + call.duration.seconds;
    }, 0);
    
    return Math.round(totalSeconds / 60);
  };

  return {
    callData,
    loading,
    error,
    metrics: calculateMetrics(),
    callLogs: convertToCallLogs(),
    totalUsageMinutes: getTotalUsageMinutes(),
  };
}