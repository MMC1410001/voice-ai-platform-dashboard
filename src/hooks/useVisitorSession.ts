import { useEffect, useState, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getViewerSessionInfo, ViewerSessionInfo } from '../services/api';

const normalizeViewerRole = (role?: string) => {
  const lower = (role ?? '').toLowerCase();
  if (lower === 'visitor/viewer' || lower === 'viewer/visitor') return 'viewer';
  if (lower === 'visitor' || lower === 'viewer') return lower;
  return lower;
};

// Compute a best-effort expiry when backend fields are missing.
const deriveExpiryMs = (sessionInfo: Partial<ViewerSessionInfo>) => {
  const now = Date.now();
  const fromExpiresAt = sessionInfo.expiresAt ? new Date(sessionInfo.expiresAt).getTime() : null;
  if (fromExpiresAt && !Number.isNaN(fromExpiresAt)) return fromExpiresAt;

  // Fall back: use createdAt + totalDuration if available
  const createdAt = sessionInfo.createdAt ? new Date(sessionInfo.createdAt).getTime() : null;
  if (createdAt && sessionInfo.totalDuration) {
    return createdAt + sessionInfo.totalDuration * 1000;
  }

  // Last resort: assume 30 minutes from now
  return now + 30 * 60 * 1000;
};

// Persist details for the timeout screen, including sessionId so admins can extend
const storeExpiredVisitorInfo = (
  user: { email?: string | null; name?: string | null; role?: string | null } | null | undefined,
  sessionId?: string | null
) => {
  const resolvedSessionId = sessionId || localStorage.getItem('visitorSessionId');
  localStorage.setItem(
    'expiredVisitorInfo',
    JSON.stringify({
      email: user?.email ?? undefined,
      name: user?.name ?? undefined,
      role: user?.role ?? undefined,
      sessionId: resolvedSessionId ?? undefined,
    })
  );
};

export function useVisitorSession() {
  const { user } = useAuth();
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const [isExpired, setIsExpired] = useState(false);
  const backendSessionRef = useRef<ViewerSessionInfo | null>(null);
  const sessionInitializedRef = useRef(false);

  // Check localStorage on mount and when user changes
  useEffect(() => {
    const wasExpired = localStorage.getItem('visitorSessionExpired');
    const role = normalizeViewerRole(user?.role);
    const isViewerRole = ['viewer', 'visitor'].includes(role);

    if (wasExpired === 'true' && isViewerRole) {
      // Only mark expired for actual viewer/visitor accounts
      setIsExpired(true);
      setTimeRemaining(0);
    } else if (wasExpired === 'true' && user && !isViewerRole) {
      // If a non-viewer logs in and a stale flag exists, clean it up
      localStorage.removeItem('visitorSessionExpired');
      localStorage.removeItem('expiredVisitorInfo');
      setIsExpired(false);
      setTimeRemaining(null);
    } else if (!wasExpired) {
      // No flag → ensure clean state
      setIsExpired(false);
    }
  }, [user]);

  useEffect(() => {
    // Diagnostic logs to help debug why timer may not render
    console.log('[useVisitorSession] effect run, user:', user);
    console.log('[useVisitorSession] localStorage:', {
      visitorSessionId: localStorage.getItem('visitorSessionId'),
      visitorSessionStart: localStorage.getItem('visitorSessionStart'),
      firebaseToken: !!localStorage.getItem('firebaseToken'),
      visitorSessionExpired: localStorage.getItem('visitorSessionExpired'),
    });

    const role = normalizeViewerRole(user?.role);
    const isViewerRole = ['viewer', 'visitor'].includes(role);

    // If not a visitor/viewer, don't manage a session
    if (!isViewerRole) {
      console.log('[useVisitorSession] user is not visitor/viewer, skipping timer');
      setTimeRemaining(null);
      setIsExpired(false);
      // Ensure any stale viewer flags from previous sessions don't affect dev/sales logins
      localStorage.removeItem('visitorSessionExpired');
      localStorage.removeItem('expiredVisitorInfo');
      sessionInitializedRef.current = false;
      return;
    }

    // If session was previously marked expired, check backend first before forcing logout
    const wasExpired = localStorage.getItem('visitorSessionExpired');
    if (wasExpired === 'true') {
      // Don't immediately logout - check backend first in case session was extended
      console.log('[useVisitorSession] Session marked expired, will check backend before logout');
    }

    const checkBackendSession = async () => {
      try {
        const token = localStorage.getItem('firebaseToken');
        if (!token) {
          console.log('[useVisitorSession] No token, using client-side timer only');
          return null;
        }

        // Try to get session info from backend
        const sessionInfo = await getViewerSessionInfo(token);
        console.log('[useVisitorSession] Backend session info:', sessionInfo);

        backendSessionRef.current = sessionInfo;
        sessionInitializedRef.current = true;

        // Derive expiry/time remaining defensively in case backend omits fields
        const expiresAtMs = deriveExpiryMs(sessionInfo);
        const now = Date.now();
        const derivedRemaining = expiresAtMs - now;
        const timeRemaining = typeof sessionInfo.timeRemaining === 'number'
          ? sessionInfo.timeRemaining * 1000 // backend might return seconds
          : derivedRemaining;
        const normalizedStatus = (sessionInfo.status || '').toLowerCase();
        const sessionId = sessionInfo.sessionId || sessionInfo.userId || localStorage.getItem('visitorSessionId') || undefined;

        // If backend clearly says expired, honor it
        if (normalizedStatus === 'expired' || timeRemaining <= 0) {
          setIsExpired(true);
          setTimeRemaining(0);
          localStorage.setItem('visitorSessionExpired', 'true');
          storeExpiredVisitorInfo(user, sessionId);
          return null;
        }

        // Backend session is valid - sync frontend with backend, clear expired flag
        localStorage.removeItem('visitorSessionExpired');
        localStorage.removeItem('expiredVisitorInfo');

        // Session is valid - update frontend state
        setIsExpired(false);
        setTimeRemaining(timeRemaining);

        // Update localStorage to sync with backend
        // Calculate session start time from expiresAt and totalDuration
        const totalDurationMs = (sessionInfo.totalDuration ?? 30 * 60) * 1000;
        const sessionStartTime = expiresAtMs - totalDurationMs;
        localStorage.setItem('visitorSessionStart', sessionStartTime.toString());
        // Use backend sessionId to avoid stale ids from previous logins
        if (sessionId) {
          localStorage.setItem('visitorSessionId', sessionId);
        }

        console.log('[useVisitorSession] Session synced with backend:', {
          expiresAt: new Date(expiresAtMs).toISOString(),
          timeRemaining,
          status: sessionInfo.status,
          extended: sessionInfo.extended
        });

        return sessionInfo;
      } catch (err) {
        // If backend explicitly says expired, mark as expired
        const message = err instanceof Error ? err.message.toLowerCase() : '';
        if (message.includes('expired')) {
          setIsExpired(true);
          setTimeRemaining(0);
          localStorage.setItem('visitorSessionExpired', 'true');
          storeExpiredVisitorInfo(user, backendSessionRef.current?.sessionId);
          // Do NOT force global logout; rely on timeout screen instead
          // to avoid kicking out users when sessions are later extended.
          return null;
        }

        // Backend check failed for another reason - fallback to client-side timer
        console.warn('[useVisitorSession] Backend check failed, using client-side timer:', err);
        return null;
      }
    };

    const checkClientSideSession = () => {
      // Fallback to client-side timer if backend check fails
      const storedStart = localStorage.getItem('visitorSessionStart');
      let startTime: number;

      if (storedStart) {
        startTime = parseInt(storedStart, 10);
      } else {
        startTime = Date.now();
        localStorage.setItem('visitorSessionStart', startTime.toString());
      }

      const VISITOR_DURATION = 30 * 60 * 1000; // 30 minutes
      const elapsedLocal = Date.now() - startTime;
      const remainingLocal = VISITOR_DURATION - elapsedLocal;

      if (remainingLocal <= 0) {
        setIsExpired(true);
        setTimeRemaining(0);
        localStorage.setItem('visitorSessionExpired', 'true');
        storeExpiredVisitorInfo(user, backendSessionRef.current?.sessionId);

        // Do NOT force global logout; rely on timeout screen instead
        // This prevents unexpected logouts when admins extend sessions.
      } else {
        setIsExpired(false);
        setTimeRemaining(remainingLocal);
      }
    };

    const checkSession = async () => {
      // First try backend, then fallback to client-side
      const backendSession = await checkBackendSession();

      // If backend check failed or returned null, use client-side timer
      if (!backendSession) {
        // Only use client-side if backend explicitly said expired or check failed
        // Don't override if backend said session is valid
        if (!backendSessionRef.current || backendSessionRef.current.status === 'expired') {
          checkClientSideSession();
        }
      }
    };

    // Run once immediately
    checkSession();

    // Check backend every 10 seconds (to detect extensions)
    const backendCheckInterval = setInterval(checkSession, 10000);

    // Update UI every 1 second using backend session if available, otherwise client-side
    const uiUpdateInterval = setInterval(() => {
      const backendSession = backendSessionRef.current;

      if (backendSession && backendSession.status !== 'expired' && backendSession.timeRemaining > 0) {
        // Use backend session time
        const expiresAt = new Date(backendSession.expiresAt).getTime();
        const now = Date.now();
        const remaining = expiresAt - now;

        if (remaining <= 0) {
          setIsExpired(true);
          setTimeRemaining(0);
          localStorage.setItem('visitorSessionExpired', 'true');
          storeExpiredVisitorInfo(user, backendSessionRef.current?.sessionId);

          // Do NOT force global logout; rely on timeout screen instead
        } else {
          setTimeRemaining(remaining);
        }
      } else {
        // Fallback to client-side timer
        const storedStart = localStorage.getItem('visitorSessionStart');
        if (storedStart) {
          const startTime = parseInt(storedStart, 10);
          const VISITOR_DURATION = 30 * 60 * 1000;
          const elapsedLocal = Date.now() - startTime;
          const remainingLocal = VISITOR_DURATION - elapsedLocal;

          if (remainingLocal <= 0) {
            setIsExpired(true);
            setTimeRemaining(0);
            localStorage.setItem('visitorSessionExpired', 'true');
            storeExpiredVisitorInfo(user, backendSessionRef.current?.sessionId);

            // Do NOT force global logout; rely on timeout screen instead
          } else {
            setTimeRemaining(remainingLocal);
          }
        }
      }
    }, 1000);

    return () => {
      clearInterval(backendCheckInterval);
      clearInterval(uiUpdateInterval);
      backendSessionRef.current = null;
    };
  }, [user]);

  return { timeRemaining, isExpired };
}
