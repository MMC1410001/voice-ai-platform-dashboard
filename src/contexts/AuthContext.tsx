/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, ReactNode, useEffect, useRef } from 'react';
import { signInWithPopup, signOut as firebaseSignOut, onAuthStateChanged } from 'firebase/auth';
import { auth, googleProvider } from '../config/firebase';
import { authenticateWithGoogle } from '../services/api';
import { User } from '../types';

// Normalize backend role strings so variations like "visitor/viewer" or casing differences
// are treated consistently across the app.
const normalizeRole = (role?: string) => {
  const lower = (role ?? '').toLowerCase();
  if (lower === 'visitor/viewer' || lower === 'viewer/visitor') return 'viewer';
  if (lower === 'visitor' || lower === 'viewer') return lower;
  return lower as User['role'];
};

const clearViewerSessionStorage = () => {
  localStorage.removeItem('visitorSessionId');
  localStorage.removeItem('visitorSessionStart');
  localStorage.removeItem('visitorSessionExpired');
  localStorage.removeItem('expiredVisitorInfo');
};

interface AuthContextType {
  user: User | null;
  login: () => Promise<boolean>;
  signInWithGoogle: () => Promise<boolean>;
  logout: () => void;
  isAuthenticated: boolean;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Visitor log shape used in localStorage visitorExtensionLogs
interface VisitorLog {
  timestamp?: string;
  action?: string;
  visitorEmail?: string;
  visitorName?: string;
  createdBy?: string;
  createdByRole?: string;
  [key: string]: string | undefined;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const lastAuthEventRef = useRef<{ uid: string; timestamp: number } | null>(null);
  const refreshTimerRef = useRef<number | null>(null);
  // We persist the backend auth token in localStorage under 'firebaseToken'
  // for compatibility with existing code that reads that key directly.

  // Check authentication state on mount
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const now = Date.now();
        const lastEvent = lastAuthEventRef.current;
        if (lastEvent && lastEvent.uid === firebaseUser.uid && (now - lastEvent.timestamp) < 2000) {
          console.log('[Auth] Skipping duplicate auth event for uid:', firebaseUser.uid);
          return;
        }
        lastAuthEventRef.current = { uid: firebaseUser.uid, timestamp: now };
        try {
          // Get Firebase ID token (used to exchange for backend token)
          const idToken = await firebaseUser.getIdToken();

          // Authenticate with backend and get user role + backend token
          const authResponse = await authenticateWithGoogle(idToken);
          const userData = authResponse.user;
          const normalizedRole = normalizeRole(userData.role);
          
          console.log('🔐 [AUTH] Login response from backend:', {
            email: userData.email,
            role: userData.role,
            userId: userData.userId,
            fullResponse: authResponse
          });

          // The backend returns its own token which must be used for subsequent
          // API requests. Store that token in localStorage under the existing
          // key so other parts of the app continue to read it.
          const backendToken = authResponse && authResponse.token ? authResponse.token : undefined;
          if (backendToken) {
            localStorage.setItem('firebaseToken', backendToken);
          }

          // Reset viewer storage on every viewer/visitor login to avoid stale session data
          if (normalizedRole === 'visitor' || normalizedRole === 'viewer') {
            console.log('👁️ [VIEWER] Clearing previous viewer session storage');
            clearViewerSessionStorage();
          }

          // After successful authentication, userId should always be present
          if (!userData.userId) {
            throw new Error('Authentication failed: No user ID returned');
          }

          // Convert to User type
          let sessionStartTime: number | undefined = undefined;
          // Backend may return role 'viewer' for anonymous/viewer sessions.
          // Treat 'viewer' same as legacy 'visitor' in the frontend so timers/logs work.
          if (normalizedRole === 'visitor' || normalizedRole === 'viewer') {
            // Check backend session status to see if session was extended or is still valid
            try {
              const { getViewerSessionInfo } = await import('../services/api');
              const sessionInfo = await getViewerSessionInfo(backendToken || '');
              
              console.log('🔍 [VIEWER] Backend session info:', {
                sessionId: sessionInfo.sessionId,
                status: sessionInfo.status,
                timeRemaining: sessionInfo.timeRemaining,
                extended: sessionInfo.extended,
                expiresAt: sessionInfo.expiresAt,
                createdAt: sessionInfo.createdAt
              });
              
              // If session is valid (not expired), clear expired flags
              if (sessionInfo.status !== 'expired' && sessionInfo.timeRemaining > 0) {
                console.log('✅ [VIEWER] Session is valid, clearing expired flags');
                localStorage.removeItem('visitorSessionExpired');
                localStorage.removeItem('expiredVisitorInfo');
                
                // Sync session start time with backend
                if (sessionInfo.createdAt) {
                  const createdAt = new Date(sessionInfo.createdAt).getTime();
                  sessionStartTime = createdAt;
                  localStorage.setItem('visitorSessionStart', sessionStartTime.toString());
                  // Store backend session id to keep frontend in sync
                  if (sessionInfo.sessionId) {
                    localStorage.setItem('visitorSessionId', sessionInfo.sessionId);
                  }
                  console.log('⏱️ [VIEWER] Synced session start time from backend:', new Date(sessionStartTime).toLocaleString());
                } else {
                  // Fallback to current time if createdAt is not available
                  sessionStartTime = Date.now();
                  localStorage.setItem('visitorSessionStart', sessionStartTime.toString());
                }
              } else {
                // Session is expired - backend will create new one, so clear expired flags
                console.log('⏰ [VIEWER] Session is expired, backend will handle new session');
                localStorage.removeItem('visitorSessionExpired');
                localStorage.removeItem('expiredVisitorInfo');
                
                // Use backend session creation time if available
                if (sessionInfo.createdAt) {
                  const createdAt = new Date(sessionInfo.createdAt).getTime();
                  sessionStartTime = createdAt;
                  localStorage.setItem('visitorSessionStart', sessionStartTime.toString());
                  if (sessionInfo.sessionId) {
                    localStorage.setItem('visitorSessionId', sessionInfo.sessionId);
                  }
                } else {
                  sessionStartTime = Date.now();
                  localStorage.setItem('visitorSessionStart', sessionStartTime.toString());
                }
              }
            } catch (error) {
              // Backend check failed - fallback to client-side logic
              console.warn('⚠️ [VIEWER] Failed to check backend session, using client-side logic:', error);
              
              const wasExpired = localStorage.getItem('visitorSessionExpired');
              const storedStart = localStorage.getItem('visitorSessionStart');
              
              // Validate stored session start time is not too old (> 30 minutes)
              const VISITOR_DURATION = 30 * 60 * 1000; // 30 minutes
              let shouldCreateNewSession = wasExpired === 'true';
              
              if (storedStart && !shouldCreateNewSession) {
                const storedTime = parseInt(storedStart, 10);
                const elapsed = Date.now() - storedTime;
                if (elapsed > VISITOR_DURATION) {
                  shouldCreateNewSession = true;
                  console.log('⏱️ [VIEWER] Stored session is too old, creating new session');
                }
              }
              
              if (shouldCreateNewSession || !storedStart) {
                // Clear expired flags and create new session
                localStorage.removeItem('visitorSessionExpired');
                localStorage.removeItem('expiredVisitorInfo');
                sessionStartTime = Date.now();
                localStorage.setItem('visitorSessionStart', sessionStartTime.toString());
                // Fallback: use userId as session identifier when backend session is unavailable
                if (userData.userId) {
                  localStorage.setItem('visitorSessionId', userData.userId);
                }
                console.log('⏱️ [VIEWER] NEW session started at:', new Date(sessionStartTime).toLocaleString());
              } else {
                // Reuse existing valid session
                sessionStartTime = parseInt(storedStart, 10);
                // Keep existing visitorSessionId; if missing, fallback to userId
                if (!localStorage.getItem('visitorSessionId') && userData.userId) {
                  localStorage.setItem('visitorSessionId', userData.userId);
                }
                console.log('⏱️ [VIEWER] Existing session found, started at:', new Date(sessionStartTime).toLocaleString());
              }
            }
            
            // Log visitor login/creation on auth state change
            const existingLogs = localStorage.getItem('visitorExtensionLogs');
            const logs: VisitorLog[] = existingLogs ? JSON.parse(existingLogs) as VisitorLog[] : [];
            
            // Check if this is a first-time login (no previous logs for this email)
            const hasExistingLogs = logs.some((log) => log.visitorEmail === userData.email);
            
            if (!hasExistingLogs) {
              // First-time login - log as created
              logs.push({
                timestamp: new Date().toISOString(),
                action: 'created',
                visitorEmail: userData.email,
                visitorName: userData.name,
                createdBy: 'First-time login',
                createdByRole: 'system',
              });
              localStorage.setItem('visitorExtensionLogs', JSON.stringify(logs));
              console.log('📝 [VIEWER] First-time login logged');
            } else {
              console.log('📝 [VIEWER] Returning viewer - existing logs found');
            }
          }

          const appUser: User = {
            id: userData.userId,
            userId: userData.userId,
            name: userData.name,
            email: userData.email,
            photoURL: firebaseUser.photoURL || undefined,
            role: normalizedRole,
            assignedAgents: userData.assignedAgents || [],
            plan: 'premium', // Default plan
            minutesRemaining: 1250,
            monthlyLimit: 2000,
            sessionStartTime,
          };

          setUser(appUser);

          if (refreshTimerRef.current) {
            window.clearInterval(refreshTimerRef.current);
          }
          refreshTimerRef.current = window.setInterval(async () => {
            try {
              const refreshedIdToken = await firebaseUser.getIdToken(true);
              const refreshedAuth = await authenticateWithGoogle(refreshedIdToken);
              const refreshedToken = refreshedAuth?.token;
              if (refreshedToken) {
                localStorage.setItem('firebaseToken', refreshedToken);
              }
            } catch (refreshError) {
              console.warn('[Auth] Failed to refresh backend token:', refreshError);
            }
          }, 10 * 60 * 1000);
        } catch (error) {
          console.error('Error authenticating with backend:', error);
          // Sign out from Firebase if backend auth fails
          await firebaseSignOut(auth);
          localStorage.removeItem('firebaseToken');
          setUser(null);
        }
      } else {
        lastAuthEventRef.current = null;
        localStorage.removeItem('firebaseToken');
        setUser(null);
        if (refreshTimerRef.current) {
          window.clearInterval(refreshTimerRef.current);
          refreshTimerRef.current = null;
        }
  }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async (): Promise<boolean> => {
    try {
      setLoading(true);
      await signInWithPopup(auth, googleProvider);
      // onAuthStateChanged handles backend authentication + state updates
      return true;
    } catch (error) {
      console.error('Google Sign-In error:', error);
      setLoading(false);
      return false;
    }
  };

  // Legacy login signature kept for compatibility but no credentials are used.
  const login = async (): Promise<boolean> => signInWithGoogle();

  const logout = async () => {
    try {
      await firebaseSignOut(auth);
      localStorage.removeItem('firebaseToken');
      localStorage.removeItem('visitorSessionStart');
      localStorage.removeItem('visitorSessionId');
      // Keep visitorSessionExpired and expiredVisitorInfo to show timeout page
      setUser(null);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      login,
      signInWithGoogle,
      logout,
      isAuthenticated: !!user,
      loading,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
