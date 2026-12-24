import { useState, useEffect } from 'react';
import { Phone, Clock, MessageSquare, ChevronRight, User, Bot, ChevronDown, ChevronUp } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getGroupedSessions, GroupedSessionsResponse, SessionResponse, UserSessionGroup } from '../../services/api';
import { TranscriptMessage } from '../../types';

interface SessionsProps {
  onViewTranscript: (call: any) => void;
}

export default function Sessions({ onViewTranscript }: SessionsProps) {
  const { user } = useAuth();
  const [groupedSessions, setGroupedSessions] = useState<GroupedSessionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedUsers, setExpandedUsers] = useState<Set<string>>(new Set());
  const [expandedAgents, setExpandedAgents] = useState<Set<string>>(new Set());
  const getUserRole = (userGroup: UserSessionGroup): string | undefined => {
    if (userGroup.user_role) return userGroup.user_role;
    // Fallback: look inside sessions for any role
    for (const agent of userGroup.agents) {
      const sessionWithRole = agent.sessions.find((s: SessionResponse) => s.user_role);
      if (sessionWithRole?.user_role) {
        return sessionWithRole.user_role;
      }
    }
    return undefined;
  };

  useEffect(() => {
    fetchGroupedSessions();
  }, []);

  const fetchGroupedSessions = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem('firebaseToken');
      if (!token) {
        throw new Error('No authentication token found. Please log in again.');
      }
      
      console.log('=== FETCHING GROUPED SESSIONS ===');
      console.log('Token exists:', !!token);
      console.log('Token preview:', token.substring(0, 20) + '...');
      console.log('User role:', user?.role);
      
      const data = await getGroupedSessions(token);
      
      // Validate response structure
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid response from server');
      }
      
      // Ensure users array exists
      if (!Array.isArray(data.users)) {
        console.warn('Response missing users array, defaulting to empty array');
        data.users = [];
      }
      
      setGroupedSessions(data);
      // Auto-expand first user
      if (data.users.length > 0) {
        setExpandedUsers(new Set([data.users[0].user_identity]));
      }
    } catch (err) {
      console.error('Error fetching grouped sessions:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to load sessions';
      setError(errorMessage);
      
      // Log more details for debugging
      if (err instanceof Error) {
        console.error('Error details:', {
          message: err.message,
          stack: err.stack
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const toggleUser = (userIdentity: string) => {
    setExpandedUsers(prev => {
      const newSet = new Set(prev);
      if (newSet.has(userIdentity)) {
        newSet.delete(userIdentity);
      } else {
        newSet.add(userIdentity);
      }
      return newSet;
    });
  };

  const toggleAgent = (agentId: string) => {
    setExpandedAgents(prev => {
      const newSet = new Set(prev);
      if (newSet.has(agentId)) {
        newSet.delete(agentId);
      } else {
        newSet.add(agentId);
      }
      return newSet;
    });
  };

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

  const getSessionPreview = (conversation: any[]) => {
    return conversation && conversation.length > 0 ? 'Session completed with conversation' : 'No conversation recorded';
  };

  const convertSessionToCallLog = (session: SessionResponse) => {
    const transcript: TranscriptMessage[] = session.conversation.map((msg, idx) => ({
      id: msg.id || `msg-${idx}`,
      role: msg.role === 'user' ? 'user' : 'assistant',
      content: msg.text,
      timestamp: session.started_at
    }));

    return {
      session_id: session.session_id,
      uid: session.session_id,
      phone_number: session.user_identity || 'Unknown',
      duration: session.duration_seconds,
      start_time: session.started_at,
      end_time: session.ended_at,
      transcript,
      summary: `Session with ${session.agent_id || 'agent'} lasting ${session.duration_hms}.`
    };
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6 sm:p-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto mb-4"></div>
          <p className="text-sm sm:text-base text-gray-600">Loading sessions...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6 sm:p-8">
        <div className="text-center">
          <p className="text-sm sm:text-base text-red-600 mb-4">{error}</p>
          <button
            onClick={fetchGroupedSessions}
            className="px-4 py-2 bg-gray-800 text-white rounded-md hover:bg-gray-900 transition-colors text-sm font-medium"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!groupedSessions || groupedSessions.users.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6 sm:p-8">
        <div className="text-center">
          <MessageSquare className="w-10 h-10 sm:w-12 sm:h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-base sm:text-lg font-medium text-gray-900 mb-2">No Sessions Found</h3>
          <p className="text-sm sm:text-base text-gray-600">No sessions are available to display.</p>
        </div>
      </div>
    );
  }

  // For regular users, show only their own sessions (already filtered by backend)
  // For developers/sales, show all users
  const canSeeAllUsers = user?.role === 'developer' || user?.role === 'sales';

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-lg shadow-sm border border-gray-100">
        <div className="p-4 sm:p-6 border-b border-gray-100">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-gray-700">
            <span className="font-semibold text-gray-900">
              {groupedSessions.total_sessions} session{groupedSessions.total_sessions !== 1 ? 's' : ''}
            </span>
            {canSeeAllUsers && (
              <span className="text-gray-600">
                across {groupedSessions.total_users} user{groupedSessions.total_users !== 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>
        
        <div className="divide-y divide-gray-100">
          {groupedSessions.users.map((userGroup) => {
            const isUserExpanded = expandedUsers.has(userGroup.user_identity);
            
            return (
              <div key={userGroup.user_identity} className="bg-white">
                {/* User Header */}
                <div
                  className="p-4 sm:p-6 hover:bg-gray-50 transition-colors cursor-pointer"
                  onClick={() => toggleUser(userGroup.user_identity)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3 sm:space-x-4 flex-1 min-w-0">
                      <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                        <User className="w-5 h-5 text-blue-600" />
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center flex-wrap gap-2">
                          <h3 className="text-sm sm:text-base font-medium text-gray-900 truncate">
                            {userGroup.user_name || userGroup.user_email || userGroup.user_identity}
                          </h3>
                          {(() => {
                            const roleLabel = getUserRole(userGroup);
                            if (!roleLabel) return null;
                            return (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-700 capitalize">
                                {roleLabel}
                              </span>
                            );
                          })()}
                        </div>
                        <p className="text-xs sm:text-sm text-gray-600">
                          {userGroup.total_sessions} session{userGroup.total_sessions !== 1 ? 's' : ''} • {userGroup.agents.length} agent{userGroup.agents.length !== 1 ? 's' : ''}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2 flex-shrink-0">
                      {isUserExpanded ? (
                        <ChevronUp className="w-5 h-5 text-gray-400" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-gray-400" />
                      )}
                    </div>
                  </div>
                </div>

                {/* Agents List (when user is expanded) */}
                {isUserExpanded && (
                  <div className="bg-gray-50 border-t border-gray-100">
                    {userGroup.agents.map((agent) => {
                      const agentKey = `${userGroup.user_identity}-${agent.agent_id}`;
                      const isAgentExpanded = expandedAgents.has(agentKey);

                      return (
                        <div key={agent.agent_id} className="border-b border-gray-200 last:border-b-0">
                          {/* Agent Header */}
                          <div
                            className="p-3 sm:p-4 hover:bg-gray-100 transition-colors cursor-pointer pl-8 sm:pl-12"
                            onClick={() => toggleAgent(agentKey)}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center space-x-3 flex-1 min-w-0">
                                <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0">
                                  <Bot className="w-4 h-4 text-purple-600" />
                                </div>
                                
                                <div className="flex-1 min-w-0">
                                  <h4 className="text-sm font-medium text-gray-900 truncate">
                                    {agent.agent_name}
                                  </h4>
                                  <p className="text-xs text-gray-600">
                                    {agent.session_count} session{agent.session_count !== 1 ? 's' : ''}
                                  </p>
                                </div>
                              </div>
                              
                              <div className="flex items-center space-x-2 flex-shrink-0">
                                {isAgentExpanded ? (
                                  <ChevronUp className="w-4 h-4 text-gray-400" />
                                ) : (
                                  <ChevronDown className="w-4 h-4 text-gray-400" />
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Sessions List (when agent is expanded) */}
                          {isAgentExpanded && (
                            <div className="bg-white pl-12 sm:pl-16">
                              {agent.sessions.map((session) => (
                                <div
                                  key={session.session_id}
                                  className="p-3 sm:p-4 hover:bg-gray-50 transition-colors cursor-pointer border-b border-gray-100 last:border-b-0"
                                  onClick={() => onViewTranscript(convertSessionToCallLog(session))}
                                >
                                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-0">
                                    <div className="flex items-start sm:items-center space-x-3 flex-1 min-w-0">
                                      <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                                        <Phone className="w-4 h-4 text-green-600" />
                                      </div>
                                      
                                      <div className="flex-1 min-w-0">
                                        <div className="flex flex-wrap items-center gap-2 mb-1">
                                          <span className="text-xs sm:text-sm font-medium text-gray-900">
                                            Session {session.session_id.slice(0, 8)}
                                          </span>
                                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                            Completed
                                          </span>
                                        </div>
                                        
                                        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:space-x-4 text-xs text-gray-600 mb-1">
                                          <div className="flex items-center space-x-1">
                                            <Clock className="w-3 h-3 flex-shrink-0" />
                                            <span>{formatDate(session.started_at)} at {formatTime(session.started_at)}</span>
                                          </div>
                                          <div className="flex items-center space-x-1">
                                            <span>Duration: {formatDuration(session.duration_seconds)}</span>
                                          </div>
                                          <div className="flex items-center space-x-1">
                                            <MessageSquare className="w-3 h-3 flex-shrink-0" />
                                            <span>{session.message_count} messages</span>
                                          </div>
                                        </div>
                                        
                                        <p className="text-xs text-gray-500">
                                          {getSessionPreview(session.conversation)}
                                        </p>
                                      </div>
                                    </div>
                                    
                                    <div className="flex items-center justify-between sm:justify-end space-x-3 sm:ml-4 flex-shrink-0">
                                      <div className="text-left sm:text-right">
                                        <div className="text-xs font-medium text-gray-900">
                                          View Transcript
                                        </div>
                                        <div className="text-xs text-gray-500">
                                          Click to analyze
                                        </div>
                                      </div>
                                      <ChevronRight className="w-4 h-4 text-gray-400 flex-shrink-0" />
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
