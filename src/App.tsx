import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { useAppDispatch, useAppSelector } from './store/hooks';
import { fetchCallData } from './store/slices/callDataSlice';
import Layout from './components/Layout';
import VisitorTimeout from './components/VisitorTimeout';
import VisitorBanner from './components/VisitorBanner';
import { useVisitorSession } from './hooks/useVisitorSession';
import { CallLog } from './types';

// Lazily load heavy screens to shrink the first-load bundle
const LoginScreen = lazy(() => import('./components/LoginScreen'));
const TranscriptPage = lazy(() => import('./components/TranscriptPage'));
const Overview = lazy(() => import('./components/sections/Overview'));
const Conversations = lazy(() => import('./components/sections/Conversations'));
const Sessions = lazy(() => import('./components/sections/Sessions'));
const Agents = lazy(() => import('./components/sections/Agents'));
const AgentConfig = lazy(() => import('./components/sections/AgentConfig'));
const KnowledgeBase = lazy(() => import('./components/sections/KnowledgeBase'));
const Properties = lazy(() => import('./components/sections/Properties'));
const Settings = lazy(() => import('./components/sections/Settings'));
const Playground = lazy(() => import('./components/sections/Playground'));
const RolesManagement = lazy(() => import('./components/sections/RolesManagement'));
const VisitorLogs = lazy(() => import('./components/sections/VisitorLogs'));

const sectionToPath: Record<string, string> = {
  overview: '/overview',
  conversations: '/conversations',
  'sessions-grouped': '/sessions',
  'sessions-dashboard': '/dashboard',
  'sessions-recent': '/sessions/recent',
  agents: '/agents',
  'agent-config': '/agent-config',
  knowledge: '/knowledge',
  properties: '/properties',
  settings: '/settings',
  playground: '/playground',
  'user-roles': '/roles',
  'viewer-logs': '/viewer-logs',
  transcript: '/transcript'
};

const getSectionFromPath = (pathname: string, fallback: string) => {
  if (pathname.startsWith('/transcript/')) {
    return 'transcript';
  }
  switch (pathname) {
    case '/overview':
      return 'overview';
    case '/conversations':
      return 'conversations';
    case '/sessions':
      return 'sessions-grouped';
    case '/dashboard':
      return 'sessions-dashboard';
    case '/sessions/recent':
      return 'sessions-recent';
    case '/agents':
      return 'agents';
    case '/agent-config':
      return 'agent-config';
    case '/knowledge':
      return 'knowledge';
    case '/properties':
      return 'properties';
    case '/settings':
      return 'settings';
    case '/playground':
      return 'playground';
    case '/roles':
      return 'user-roles';
    case '/viewer-logs':
      return 'viewer-logs';
    case '/':
      return fallback;
    default:
      return fallback;
  }
};

const getPathForSection = (sectionId: string, fallback: string) => {
  return sectionToPath[sectionId] || sectionToPath[fallback] || '/';
};

function SectionFallback() {
  return (
    <div className="min-h-[200px] flex items-center justify-center text-gray-600">
      Loading section...
    </div>
  );
}

function FullPageFallback() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-gray-600">Loading...</div>
    </div>
  );
}

function AppContent() {
  const { isAuthenticated, loading, user } = useAuth();
  const { isExpired } = useVisitorSession();
  const dispatch = useAppDispatch();
  const { lastFetched, filteredData } = useAppSelector((state) => state.callData);
  const location = useLocation();
  const navigate = useNavigate();

  const defaultSection = user?.role === 'visitor' || user?.role === 'viewer' ? 'playground' : 'agents';
  const activeSection = getSectionFromPath(location.pathname, defaultSection);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [agentIdToEdit, setAgentIdToEdit] = useState<string | null>(null);
  const [lastSection, setLastSection] = useState<string>('sessions-grouped');
  const [returnSection, setReturnSection] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedAgentId) {
      const storedAgentId = localStorage.getItem('lastSelectedAgentId');
      if (storedAgentId) {
        setSelectedAgentId(storedAgentId);
      }
    }
  }, [selectedAgentId]);

  useEffect(() => {
    if (selectedAgentId) {
      localStorage.setItem('lastSelectedAgentId', selectedAgentId);
    }
  }, [selectedAgentId]);

  // Visitor/Viewer access control
  useEffect(() => {
    const isVisitor = user?.role === 'visitor' || user?.role === 'viewer';
    const allowedSections = ['/playground', '/settings', '/transcript'];

    if (isVisitor && !allowedSections.some((allowed) => location.pathname.startsWith(allowed))) {
      navigate(getPathForSection('playground', defaultSection), { replace: true });
    }
  }, [location.pathname, user?.role, navigate, defaultSection]);

  // Fetch call data on app load if not fetched recently (within 5 minutes)
  React.useEffect(() => {
    if (isAuthenticated) {
      // Backend blocks viewers from `/api/sessions`; avoid triggering a 403 on every load.
      if (user?.role === 'viewer' || user?.role === 'visitor') {
        return;
      }
      const now = Date.now();
      const fiveMinutes = 5 * 60 * 1000;

      if (!lastFetched || (now - lastFetched) > fiveMinutes) {
        dispatch(fetchCallData());
      }
    }
  }, [isAuthenticated, dispatch, lastFetched, user?.role]);

  const handleBackFromTranscript = () => {
    const nextSection = lastSection || 'sessions-grouped';
    navigate(getPathForSection(nextSection, defaultSection));
  };

  const handleViewTranscript = (call: CallLog) => {
    setLastSection(activeSection || 'sessions-grouped');
    navigate(`/transcript/${call.session_id}`);
  };

  if (loading) {
    return <FullPageFallback />;
  }

  if (isAuthenticated && isExpired) {
    return <VisitorTimeout />;
  }

  if (!isAuthenticated) {
    return (
      <Suspense fallback={<FullPageFallback />}>
        <LoginScreen />
      </Suspense>
    );
  }

  const isVisitor = user?.role === 'visitor' || user?.role === 'viewer';

  const TranscriptRoute = () => {
    const { callId } = useParams();
    const call = filteredData.callLogs.find((c) => c.session_id === callId);

    if (!callId || !call) {
      return <Navigate to={getPathForSection('conversations', defaultSection)} replace />;
    }

    return <TranscriptPage call={call} onBack={handleBackFromTranscript} />;
  };

  return (
    <Layout
      activeSection={activeSection}
      onSectionChange={(section) => navigate(getPathForSection(section, defaultSection))}
    >
      <Suspense fallback={<SectionFallback />}>
        <Routes>
          <Route path="/" element={<Navigate to={getPathForSection(defaultSection, defaultSection)} replace />} />
          <Route
            path="/overview"
            element={
              <>
                {isVisitor && <VisitorBanner />}
                <Overview />
              </>
            }
          />
          <Route
            path="/conversations"
            element={
              <>
                {isVisitor && <VisitorBanner />}
                <Conversations onViewTranscript={handleViewTranscript} />
              </>
            }
          />
          <Route
            path="/sessions"
            element={
              <>
                {isVisitor && <VisitorBanner />}
                <Sessions onViewTranscript={handleViewTranscript} />
              </>
            }
          />
          <Route
            path="/dashboard"
            element={
              <>
                {isVisitor && <VisitorBanner />}
                <Overview />
              </>
            }
          />
          <Route
            path="/sessions/recent"
            element={
              <>
                {isVisitor && <VisitorBanner />}
                <Conversations onViewTranscript={handleViewTranscript} />
              </>
            }
          />
          <Route
            path="/agents"
            element={
              <>
                {isVisitor && <VisitorBanner />}
                <Agents
                  onNavigateToConfig={(agentId) => {
                    setSelectedAgentId(agentId);
                    navigate(getPathForSection('agent-config', defaultSection));
                  }}
                  onNavigateToPlayground={(agentId) => {
                    setSelectedAgentId(agentId);
                    navigate(getPathForSection('playground', defaultSection));
                  }}
                  agentIdToEdit={agentIdToEdit}
                  returnSectionAfterSave={returnSection}
                  onReturnAfterSave={() => {
                    if (returnSection) {
                      navigate(getPathForSection(returnSection, defaultSection));
                      setReturnSection(null);
                    }
                  }}
                  onClearReturnSection={() => setReturnSection(null)}
                  onAgentEditComplete={() => {
                    setAgentIdToEdit(null);
                  }}
                />
              </>
            }
          />
          <Route
            path="/agent-config"
            element={
              <AgentConfig
                agentId={selectedAgentId || undefined}
                onNavigateToPlayground={() => navigate(getPathForSection('playground', defaultSection))}
              />
            }
          />
          <Route path="/knowledge" element={<KnowledgeBase />} />
          <Route path="/properties" element={<Properties />} />
          <Route
            path="/settings"
            element={
              <>
                {isVisitor && <VisitorBanner />}
                <Settings />
              </>
            }
          />
          <Route
            path="/playground"
            element={
              <Playground
                agentId={selectedAgentId || undefined}
                onNavigateToConfig={(agentId) => {
                  const targetAgentId = agentId || selectedAgentId;
                  if (targetAgentId) {
                    setSelectedAgentId(targetAgentId);
                    setAgentIdToEdit(targetAgentId);
                    setReturnSection('playground');
                    // navigate(getPathForSection('agent-config', defaultSection));
                  }
                }}
              />
            }
          />
          <Route path="/roles" element={<RolesManagement />} />
          <Route path="/viewer-logs" element={<VisitorLogs />} />
          <Route path="/transcript/:callId" element={<TranscriptRoute />} />
          <Route path="*" element={<Navigate to={getPathForSection(defaultSection, defaultSection)} replace />} />
        </Routes>
      </Suspense>
      {location.pathname === '/playground' && agentIdToEdit && (
        <Agents
          agentIdToEdit={agentIdToEdit}
          returnSectionAfterSave={returnSection}
          onReturnAfterSave={() => {
            if (returnSection) {
              navigate(getPathForSection(returnSection, defaultSection));
              setReturnSection(null);
            }
          }}
          onClearReturnSection={() => setReturnSection(null)}
          onAgentEditComplete={() => {
            setAgentIdToEdit(null);
          }}
          renderOnlyModals={true}
        />
      )}
    </Layout>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
