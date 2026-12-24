import { auth } from '../config/firebase';

export const API_BASE_URL = 'https://api.example.com/api';

const getStoredToken = (): string | null => localStorage.getItem('firebaseToken');

const refreshBackendToken = async (): Promise<string | null> => {
  const firebaseUser = auth.currentUser;
  if (!firebaseUser) return null;
  const idToken = await firebaseUser.getIdToken(true);
  const authResponse = await authenticateWithGoogle(idToken);
  const newToken = authResponse?.token || null;
  if (newToken) {
    localStorage.setItem('firebaseToken', newToken);
  }
  return newToken;
};

const authorizedFetch = async (url: string, options: RequestInit): Promise<Response> => {
  const baseHeaders = options.headers ? { ...(options.headers as Record<string, string>) } : {};
  const hasAuthHeader = Object.keys(baseHeaders).some((key) => key.toLowerCase() === 'authorization');
  const token = getStoredToken();
  const headers = hasAuthHeader
    ? baseHeaders
    : { ...baseHeaders, Authorization: token ? `Bearer ${token}` : '' };

  const response = await authorizedFetch(url, {
    ...options,
    headers,
  });

  if (response.status !== 401) {
    return response;
  }

  const refreshedToken = await refreshBackendToken();
  if (!refreshedToken) {
    return response;
  }

  return fetch(url, {
    ...options,
    headers: {
      ...baseHeaders,
      Authorization: `Bearer ${refreshedToken}`,
    },
  });
};

export interface UserResponse {
  userId: string | null;
  email: string;
  name: string;
  // backend may return 'viewer' for anonymous/viewer sessions
  role: 'developer' | 'sales' | 'user' | 'visitor' | 'viewer';
  assignedAgents: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  user: UserResponse;
  token: string;
}

export interface UserCreate {
  email: string;
  name: string;
  role: 'developer' | 'sales' | 'user' | 'visitor' | 'viewer';
  assignedAgents?: string[];
}

export interface UserUpdate {
  name?: string;
  role?: 'developer' | 'sales' | 'user' | 'visitor' | 'viewer';
  assignedAgents?: string[];
}

// Authentication
export async function authenticateWithGoogle(idToken: string): Promise<AuthResponse> {
  const response = await fetch(`${API_BASE_URL}/roles/auth/google`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ idToken }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Authentication failed' }));
    throw new Error(error.detail || 'Authentication failed');
  }

  return response.json();
}

export async function getCurrentUser(token: string): Promise<UserResponse> {
  const response = await authorizedFetch(`${API_BASE_URL}/roles/users/me`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Failed to get user' }));
    throw new Error(error.detail || 'Failed to get user');
  }

  return response.json();
}

// User Management
export async function getUsers(token: string): Promise<UserResponse[]> {
  const response = await authorizedFetch(`${API_BASE_URL}/roles/users`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Failed to get users' }));
    throw new Error(error.detail || 'Failed to get users');
  }

  return response.json();
}

export async function getUser(userId: string, token: string): Promise<UserResponse> {
  const response = await authorizedFetch(`${API_BASE_URL}/roles/users/${userId}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Failed to get user' }));
    throw new Error(error.detail || 'Failed to get user');
  }

  return response.json();
}

export async function updateUser(
  identifier: string, // userId or email
  userData: UserUpdate,
  token: string
): Promise<UserResponse> {
  const response = await authorizedFetch(`${API_BASE_URL}/roles/users/${encodeURIComponent(identifier)}`, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(userData),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Failed to update user' }));
    throw new Error(error.detail || 'Failed to update user');
  }

  return response.json();
}

export async function createUser(
  userData: UserCreate,
  token: string
): Promise<UserResponse> {
  const response = await authorizedFetch(`${API_BASE_URL}/roles/users`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(userData),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Failed to create user' }));
    throw new Error(error.detail || 'Failed to create user');
  }

  return response.json();
}

export async function deleteUser(identifier: string, token: string): Promise<void> {
  const response = await authorizedFetch(`${API_BASE_URL}/roles/users/${encodeURIComponent(identifier)}`, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Failed to delete user' }));
    throw new Error(error.detail || 'Failed to delete user');
  }
}

// Viewer Session Management
export interface ViewerSessionInfo {
  sessionId: string;
  userId?: string;
  name?: string;
  source?: string;
  agentId?: string;
  createdAt: string;
  expiresAt: string;
  timeRemaining: number;
  extended: boolean;
  totalDuration: number;
  status: string;
}

export async function getViewerSessionInfo(token: string): Promise<ViewerSessionInfo> {
  const response = await authorizedFetch(`${API_BASE_URL}/viewer/session/me`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Failed to get session info' }));
    throw new Error(error.detail || 'Failed to get session info');
  }

  return response.json();
}

export async function extendViewerSession(
  sessionId: string,
  minutes: number,
  token: string
): Promise<ViewerSessionInfo> {
  const encodedSessionId = encodeURIComponent(sessionId);
  const response = await authorizedFetch(`${API_BASE_URL}/viewer/session/${encodedSessionId}/extend`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ minutes }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Failed to extend session' }));
    throw new Error(error.detail || 'Failed to extend session');
  }

  return response.json();
}

// Sessions/Transcripts Management
export interface ConversationMessage {
  id?: string;
  role: 'user' | 'assistant';
  text: string;
  turn: number;
}

export interface SessionResponse {
  session_id: string;
  room_name: string;
  user_identity: string;
  conversation: ConversationMessage[];
  started_at: string;
  ended_at: string;
  duration_seconds: number;
  duration_hms: string;
  message_count: number;
  timestamp: string;
  agent_id?: string;
  agent_name?: string;
  user_role?: string;
  is_viewer: boolean;
  language_preference?: string;
  user_email?: string;
  user_name?: string;
}

export interface AgentSessionSummary {
  agent_id: string;
  agent_name: string;
  session_count: number;
  sessions: SessionResponse[];
}

export interface UserSessionGroup {
  user_email?: string;
  user_name?: string;
  user_identity: string;
  user_role?: string;
  total_sessions: number;
  agents: AgentSessionSummary[];
}

export interface GroupedSessionsResponse {
  users: UserSessionGroup[];
  total_users: number;
  total_sessions: number;
  total_usage_minutes?: number;
}

export async function getGroupedSessions(
  token: string,
  limit: number = 100,
  agentId?: string
): Promise<GroupedSessionsResponse> {
  const params = new URLSearchParams();
  params.append('limit', limit.toString());
  if (agentId) {
    params.append('agentId', agentId);
  }

  const url = `${API_BASE_URL}/sessions/grouped?${params.toString()}`;
  console.log('Calling grouped sessions API:', url);
  console.log('API_BASE_URL:', API_BASE_URL);
  console.log('Full URL:', url);

  const response = await authorizedFetch(url, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });

  console.log('Response status:', response.status);
  console.log('Response ok:', response.ok);
  console.log('Response headers:', Object.fromEntries(response.headers.entries()));

  if (!response.ok) {
    let errorDetail = 'Failed to get grouped sessions';
    let errorData: any = null;
    try {
      errorData = await response.json();
      errorDetail = errorData.detail || errorData.message || errorDetail;
      console.error('Error response data:', errorData);
    } catch (e) {
      // If response is not JSON, use status text
      errorDetail = response.statusText || errorDetail;
      console.error('Error response is not JSON. Status text:', response.statusText);
    }
    
    // Handle specific status codes
    if (response.status === 404) {
      console.error('404 Error - Endpoint not found. URL was:', url);
      throw new Error(`Sessions endpoint not found (404). URL: ${url}. Please check API configuration and ensure the backend server is running with the latest code.`);
    } else if (response.status === 403) {
      throw new Error('Access denied. You do not have permission to view sessions.');
    } else if (response.status === 401) {
      throw new Error('Authentication failed. Please log in again.');
    }
    
    throw new Error(errorDetail);
  }

  const data = await response.json();
  console.log('Successfully fetched grouped sessions:', data);
  return data;
}
