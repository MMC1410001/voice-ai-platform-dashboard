import { Clock, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { extendViewerSession } from '../services/api';

export default function VisitorTimeout() {
  const { user } = useAuth();
  const [extending, setExtending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Get visitor info from localStorage if user is logged out
  const visitorInfo = localStorage.getItem('expiredVisitorInfo');
  let parsedVisitorInfo: { email?: string; name?: string; role?: string; sessionId?: string } | null = null;
  let parsedSessionId: string | undefined;

  try {
    parsedVisitorInfo = visitorInfo ? JSON.parse(visitorInfo) : null;
    parsedSessionId = parsedVisitorInfo?.sessionId;
  } catch (err) {
    console.error('Error parsing expiredVisitorInfo:', err);
    // Handle corrupted localStorage data gracefully
    parsedVisitorInfo = null;
    parsedSessionId = undefined;
  }

  // Check if current user is developer or sales (they can extend sessions)
  const canExtendSession = user?.role === 'developer' || user?.role === 'sales';
  // Treat 'viewer' the same as legacy 'visitor' for timeout/extension UI
  const isVisitor = user?.role === 'visitor' || user?.role === 'viewer' || parsedVisitorInfo?.role === 'visitor' || parsedVisitorInfo?.role === 'viewer';

  // Get email and name from either user or stored visitor info
  const visitorEmail = user?.email || parsedVisitorInfo?.email;
  const visitorName = user?.name || parsedVisitorInfo?.name;

  const handleExtendSession = async () => {
    if (!user) {
      setError('You must be logged in to extend a session');
      return;
    }

    setExtending(true);
    setError(null);

    try {
      // Get sessionId from expiredVisitorInfo or visitorSessionId
      const sessionId =
        parsedSessionId ||
        localStorage.getItem('visitorSessionId') ||
        parsedVisitorInfo?.email ||
        visitorEmail;

      if (!sessionId) {
        throw new Error('Session ID not found');
      }

      const token = localStorage.getItem('firebaseToken');
      if (!token) {
        throw new Error('Authentication token not found');
      }

      // Call backend API to extend session
      await extendViewerSession(sessionId, 30, token);

      // Only clear flags after successful backend extension
      localStorage.removeItem('visitorSessionExpired');
      localStorage.removeItem('expiredVisitorInfo');
      localStorage.setItem('visitorSessionStart', Date.now().toString());

      // Log the extension
      const extensionLog = {
        timestamp: new Date().toISOString(),
        action: 'extended',
        extendedBy: user.email || 'Unknown',
        extendedByRole: user.role || 'Unknown',
        visitorEmail: visitorEmail,
        visitorName: visitorName,
      };

      // Store extension logs
      const existingLogs = localStorage.getItem('visitorExtensionLogs');
      const logs = existingLogs ? JSON.parse(existingLogs) : [];
      logs.push(extensionLog);
      localStorage.setItem('visitorExtensionLogs', JSON.stringify(logs));

      // Navigate to home after successful extension
      setTimeout(() => {
        window.location.href = '/';
      }, 500);
    } catch (err) {
      console.error('Error extending session:', err);
      setError(err instanceof Error ? err.message : 'Failed to extend session. Please try again.');
      setExtending(false);
    }
  };
  // Prevent navigation away from this page
  useEffect(() => {
    // Prevent back button
    const handlePopState = () => {
      window.history.pushState(null, '', window.location.href);
    };

    // Push initial state
    window.history.pushState(null, '', window.location.href);
    window.addEventListener('popstate', handlePopState);

    // Prevent page unload attempts
    const handleBeforeUnload = () => {
      // For refresh attempts, the page will reload and show timeout again due to localStorage
      return;
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8 text-center">
        <div className="mb-6">
          <Clock className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Session Expired
          </h1>
          <p className="text-gray-600">
            Your 30-minute visitor session has ended.
          </p>
        </div>

        <div className="bg-gray-50 rounded-lg p-6 mb-6">
          {canExtendSession ? (
            <>
              <p className="text-gray-700 mb-4">
                As an administrator, you can extend this session by 30 more minutes:
              </p>
              {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-sm text-red-800">{error}</p>
                </div>
              )}
              <button
                onClick={handleExtendSession}
                disabled={extending}
                className="inline-flex items-center justify-center px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed mb-4"
              >
                <RefreshCw className={`w-5 h-5 mr-2 ${extending ? 'animate-spin' : ''}`} />
                {extending ? 'Extending Session...' : 'Extend Session (+30 min)'}
              </button>
              <div className="border-t border-gray-300 pt-4 mt-4">
                <p className="text-sm text-gray-600 mb-2">Or contact the administrator:</p>
                <a
                  href="mailto:user@example.com"
                  className="inline-flex items-center justify-center px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors text-sm"
                >
                  Contact Administrator
                </a>
                <p className="text-xs text-gray-500 mt-2">
                  user@example.com
                </p>
              </div>
            </>
          ) : isVisitor ? (
            <>
              <p className="text-gray-700 mb-4">
                To continue using this application, please contact the administrator:
              </p>
              <a
                href="mailto:user@example.com"
                className="inline-flex items-center justify-center px-6 py-3 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors font-medium"
              >
                Contact Administrator
              </a>
              <p className="text-sm text-gray-500 mt-3">
                user@example.com
              </p>
            </>
          ) : (
            <>
              <p className="text-gray-700 mb-4">
                To continue using this application, please contact the administrator:
              </p>
              <a
                href="mailto:user@example.com"
                className="inline-flex items-center justify-center px-6 py-3 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors font-medium"
              >
                Contact Administrator
              </a>
              <p className="text-sm text-gray-500 mt-3">
                user@example.com
              </p>
            </>
          )}
        </div>

        <p className="text-sm text-gray-500">
          Thank you for visiting!
        </p>
        <p className="text-xs text-gray-400 mt-4">
          Please close this tab or contact the administrator to request a new session.
        </p>
      </div>
    </div>
  );
}
