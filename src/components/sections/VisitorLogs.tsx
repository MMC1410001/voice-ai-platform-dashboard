import { useState, useEffect, useCallback } from 'react';
import { Clock, RefreshCw, Search, Filter } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { extendViewerSession } from '../../services/api';

const API_BASE_URL = 'https://api.example.com/api';

interface ViewerSession {
  sessionId: string;
  source: string;
  agentId: string;
  createdAt: string;
  expiresAt: string;
  timeRemaining: number;
  extended: boolean;
  totalDuration: number;
  status: string;
  userId?: string;
  userEmail?: string;
  userName?: string;
  name?: string;
}

export default function VisitorLogs() {
  const { user: currentUser } = useAuth();
  const [sessions, setSessions] = useState<ViewerSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  type StatusFilterType = 'all' | 'active' | 'expired' | 'extended';
  const [statusFilter, setStatusFilter] = useState<StatusFilterType>('all');

  // Check if user can view logs (developer or sales only)
  const canViewLogs = currentUser?.role === 'developer' || currentUser?.role === 'sales';

  const fetchSessions = useCallback(async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('firebaseToken');
      if (!token) {
        console.error('Not authenticated');
        return;
      }

      const response = await fetch(`${API_BASE_URL}/viewer/sessions`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        
        // Remove duplicates, keeping the most recent/extended session
        console.log('API Response from /viewer/sessions:', data);
        const sessionMap = new Map<string, ViewerSession>();
        
        data.forEach((session: ViewerSession) => {
          const existing = sessionMap.get(session.sessionId);
          
          // Keep this session if:
          // 1. No existing session with this ID
          // 2. This session is extended and existing is not
          // 3. This session has more time remaining
          if (!existing || 
              (session.extended && !existing.extended) ||
              (session.timeRemaining > existing.timeRemaining)) {
            sessionMap.set(session.sessionId, session);
          }
        });
        
        const uniqueSessions = Array.from(sessionMap.values()).map((session) => {
            // Use backend status if available and valid, otherwise calculate
            const now = Date.now();
            const expiresAt = new Date(session.expiresAt).getTime();
            
            // Always check if expired based on time (backend might not have updated status yet)
            if (session.timeRemaining <= 0 || now >= expiresAt) {
              session.status = 'expired';
            } else if (session.status === 'extended' || session.extended) {
              // Backend says it was extended - keep extended status
              session.status = 'extended';
            } else if (!session.status || session.status === 'active') {
              // Active session
              session.status = 'active';
            }
            // If backend already set status to 'extended' or 'expired', keep it
            
            // Calculate actual duration in seconds
            if (session.createdAt && session.expiresAt) {
              const created = new Date(session.createdAt).getTime();
              const expires = new Date(session.expiresAt).getTime();
              const durationSeconds = Math.floor((expires - created) / 1000);
              
              console.log('Session status:', {
                sessionId: session.sessionId,
                created: session.createdAt,
                expires: session.expiresAt,
                duration: durationSeconds,
                extended: session.extended,
                status: session.status,
                timeRemaining: session.timeRemaining
              });
              
              session.totalDuration = durationSeconds;
            }
          return session;
        });
        
        setSessions(uniqueSessions);
      } else {
        console.error('Failed to fetch viewer sessions');
      }
    } catch (err: unknown) {
      // safe logging for unknown error type
      const msg = err instanceof Error ? err.message : String(err);
      console.error('Error fetching viewer sessions:', msg);
    } finally {
      setLoading(false);
    }
  }, []);



  useEffect(() => {
    if (canViewLogs) {
      fetchSessions();
      // Auto-refresh every 10 seconds to keep status updated
      const interval = setInterval(fetchSessions, 10000);
      return () => clearInterval(interval);
    }
  }, [canViewLogs, fetchSessions]);

  // Listen for messages from browser extensions or injected scripts.
  // Extension should post a window message after it creates/updates a viewer session so the UI can refresh:
  // window.postMessage({ source: 'viewer-extension', type: 'viewer-session-changed', sessionId: '...' }, '*');
  useEffect(() => {
    const handler = (ev: MessageEvent) => {
      try {
        const data = ev.data;
        if (!data || typeof data !== 'object') return;

        // Accept messages from the extension indicating session changes
        if (
          data.source === 'viewer-extension' &&
          (data.type === 'viewer-session-changed' || data.type === 'viewer-session-created' || data.type === 'viewer-session-extended')
        ) {
          // Refresh sessions so the new/updated session shows up in the logs
          fetchSessions();
        }
      } catch {
        // ignore malformed messages
      }
    };

    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [fetchSessions]);

  const formatTimestamp = (timestamp: string | number | undefined) => {
    try {
      // Handle empty or undefined timestamps
      if (!timestamp) {
        return 'N/A';
      }
      
      // Parse the timestamp - handle both ISO strings and numeric formats
      let date: Date;
      
      // If timestamp is a number (milliseconds), use it directly
      if (typeof timestamp === 'number') {
        date = new Date(timestamp);
      } else if (typeof timestamp === 'string') {
        // If string is numeric, parse as milliseconds
        if (/^\d+$/.test(timestamp)) {
          date = new Date(parseInt(timestamp, 10));
        } else {
          // Parse as ISO string or other date format
          date = new Date(timestamp);
        }
      } else {
        return 'Invalid Date';
      }
      
      // Check if date is valid
      if (isNaN(date.getTime())) {
        console.error('Invalid timestamp:', timestamp);
        return 'Invalid Date';
      }
      
      // Format in Indian Standard Time (IST) - Asia/Kolkata
      // Using en-IN locale for Indian number/date formatting
      return date.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata', // IST timezone (UTC+5:30)
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true, // 12-hour format with AM/PM
      });
    } catch (error) {
      console.error('Error formatting timestamp:', timestamp, error);
      return 'Invalid Date';
    }
  };

  const handleExtendSession = async (sessionId: string, minutes: number) => {
    try {
      const token = localStorage.getItem('firebaseToken');
      if (!token) {
        alert('Not authenticated');
        return;
      }

      // Use centralized API function for consistency
      const updatedSession = await extendViewerSession(sessionId, minutes, token);
      
      // Check if session was successfully extended
      if (updatedSession) {
        alert(`Session extended by ${minutes} minutes successfully! The user can now log in again.`);
      } else {
        alert(`Session extended by ${minutes} minutes successfully!`);
      }
      
      // Refresh the list to show updated status
      await fetchSessions();
    } catch (err) {
      console.error('Error extending session:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      alert(`Failed to extend session: ${errorMessage}`);
    }
  };

  if (!canViewLogs) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Clock className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">You don't have permission to view viewer logs.</p>
        </div>
      </div>
    );
  }

  const filteredSessions = sessions.filter((session) => {
    const matchesSearch =
      (session.sessionId && session.sessionId.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (session.agentId && session.agentId.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (session.source && session.source.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (session.userEmail && session.userEmail.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (session.userName && session.userName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (session.name && session.name.toLowerCase().includes(searchTerm.toLowerCase()));
    
    let matchesStatus = statusFilter === 'all';
    if (!matchesStatus) {
      if (statusFilter === 'extended') {
        matchesStatus = session.extended === true;
      } else {
        matchesStatus = session.status === statusFilter;
      }
    }
    
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header actions only (avoid duplicate title) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-0">
        <div className="hidden sm:block" aria-hidden />
        <button
          onClick={fetchSessions}
          disabled={loading}
          className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 items-stretch sm:items-center">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 sm:w-5 sm:h-5" />
          <input
            type="text"
            placeholder="Search by email, session ID, or agent..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 sm:pl-10 pr-4 py-2 text-sm sm:text-base border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="text-gray-400 w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilterType)}
            className="flex-1 sm:flex-none px-3 sm:px-4 py-2 text-sm sm:text-base border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="extended">Extended</option>
            <option value="expired">Expired</option>
          </select>
        </div>
      </div>

      {/* List View - Desktop Table / Mobile Cards */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        {/* Desktop Table View */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Email ID
                </th>
                <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Name
                </th>
                <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Created Date
                </th>
                <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredSessions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 sm:px-6 py-8 text-center">
                    <Clock className="w-10 h-10 sm:w-12 sm:h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-sm sm:text-base text-gray-600">
                      {sessions.length === 0 ? 'No viewer sessions found' : 'No sessions match your filters'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredSessions.map((session) => (
                  <tr key={session.sessionId} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 sm:px-6 py-4 text-sm text-gray-900 break-words">
                      {session.userEmail || session.sessionId || 'N/A'}
                    </td>
                    <td className="px-4 sm:px-6 py-4 text-sm text-gray-900">{session.userName || session.name || 'N/A'}</td>
                    <td className="px-4 sm:px-6 py-4">
                      <span className={`inline-flex px-2 sm:px-3 py-1 rounded-full text-xs font-medium ${
                        session.status === 'expired' 
                          ? 'bg-red-100 text-red-800' 
                          : session.status === 'extended'
                          ? 'bg-blue-100 text-blue-800' 
                          : session.status === 'active'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {session.status === 'expired' 
                          ? 'Expired' 
                          : session.status === 'extended'
                          ? 'Extended' 
                          : session.status === 'active'
                          ? 'Active'
                          : session.status.charAt(0).toUpperCase() + session.status.slice(1)}
                      </span>
                    </td>
                    <td className="px-4 sm:px-6 py-4 text-sm text-gray-600 whitespace-nowrap">{formatTimestamp(session.createdAt)}</td>
                    <td className="px-4 sm:px-6 py-4">
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleExtendSession(session.sessionId, 15)}
                          className="px-2 sm:px-3 py-1 text-xs rounded transition-colors bg-blue-600 text-white hover:bg-blue-700"
                          title="Extend session by 15 minutes (works for expired sessions too)"
                        >
                          +15 min
                        </button>
                        <button
                          onClick={() => handleExtendSession(session.sessionId, 30)}
                          className="px-2 sm:px-3 py-1 text-xs rounded transition-colors bg-green-600 text-white hover:bg-green-700"
                          title="Extend session by 30 minutes (works for expired sessions too)"
                        >
                          +30 min
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="lg:hidden divide-y divide-gray-200">
          {filteredSessions.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <Clock className="w-10 h-10 sm:w-12 sm:h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-sm sm:text-base text-gray-600">
                {sessions.length === 0 ? 'No viewer sessions found' : 'No sessions match your filters'}
              </p>
            </div>
          ) : (
            filteredSessions.map((session) => (
              <div key={session.sessionId} className="p-4 hover:bg-gray-50 transition-colors">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-gray-500 mb-1">Email ID</div>
                      <div className="text-sm font-medium text-gray-900 break-words">
                      {session.userEmail || session.sessionId || 'N/A'}
                      </div>
                    </div>
                    <div className="flex-shrink-0">
                      <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                        session.status === 'expired' 
                          ? 'bg-red-100 text-red-800' 
                          : session.status === 'extended'
                          ? 'bg-blue-100 text-blue-800' 
                          : session.status === 'active'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {session.status === 'expired' 
                          ? 'Expired' 
                          : session.status === 'extended'
                          ? 'Extended' 
                          : session.status === 'active'
                          ? 'Active'
                          : session.status.charAt(0).toUpperCase() + session.status.slice(1)}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-gray-500 mb-1">Name</div>
                    <div className="text-sm text-gray-900">{session.userName || session.name || 'N/A'}</div>
                  </div>

                  <div>
                    <div className="text-xs text-gray-500 mb-1">Created Date</div>
                    <div className="text-sm text-gray-600">{formatTimestamp(session.createdAt)}</div>
                  </div>

                  <div>
                    <div className="text-xs text-gray-500 mb-2">Actions</div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleExtendSession(session.sessionId, 15)}
                        className="flex-1 px-3 py-2 text-xs rounded transition-colors bg-blue-600 text-white hover:bg-blue-700 font-medium"
                        title="Extend session by 15 minutes (works for expired sessions too)"
                      >
                        +15 min
                      </button>
                      <button
                        onClick={() => handleExtendSession(session.sessionId, 30)}
                        className="flex-1 px-3 py-2 text-xs rounded transition-colors bg-green-600 text-white hover:bg-green-700 font-medium"
                        title="Extend session by 30 minutes (works for expired sessions too)"
                      >
                        +30 min
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
