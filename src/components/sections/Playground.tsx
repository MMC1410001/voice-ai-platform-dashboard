import { useEffect, useState } from 'react';
import {
  ControlBar,
  LiveKitRoom,
  RoomAudioRenderer,
  useConnectionState,
  LayoutContextProvider, // 👈 add this
} from '@livekit/components-react';
import '@livekit/components-styles';
import { ConnectionState } from 'livekit-client';
import { Video, Wifi, UserPlus, Settings } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { auth } from '../../config/firebase';
// import { RefreshCw } from 'lucide-react'; // Commented out - for future use with Sync Configuration

const joinRoomServerUrl = 'wss://generic-jas-tkfug0ir.livekit.cloud';

// Suppress 401 errors from LiveKit REST API calls (these are optional and don't affect functionality)
// These calls are made by the client library for region optimization and token validation
// but fail because the frontend doesn't have API keys (which is correct for security)
if (typeof window !== 'undefined') {
  const originalFetch = window.fetch;
  window.fetch = async (...args) => {
    const url = args[0] as string;
    // Ignore 401 errors from LiveKit REST API endpoints
    if (typeof url === 'string' && url.includes('livekit.cloud')) {
      try {
        const response = await originalFetch(...args);
        // If it's a 401 from LiveKit REST API, log as warning instead of error
        if (response.status === 401 && (
          url.includes('/settings/regions') || 
          url.includes('/validate') ||
          url.includes('/twirp')
        )) {
          console.warn(`[LiveKit] Optional REST API call failed (expected): ${url} - This does not affect functionality.`);
          return response; // Return the response anyway, let the client handle it
        }
        return response;
      } catch (error) {
        // If it's a network error for these endpoints, log as warning
        if (url.includes('/settings/regions') || url.includes('/validate')) {
          console.warn(`[LiveKit] Optional REST API call failed (expected): ${url}`);
          // Return a mock 401 response to prevent unhandled errors
          return new Response(JSON.stringify({ error: 'Unauthorized' }), {
            status: 401,
            statusText: 'Unauthorized',
            headers: { 'Content-Type': 'application/json' },
          });
        }
        throw error;
      }
    }
    return originalFetch(...args);
  };
}

interface PlaygroundProps {
  agentId?: string;
  onNavigateToConfig?: (agentId?: string) => void;
}

export default function Playground({ agentId, onNavigateToConfig }: PlaygroundProps) {
  const { user } = useAuth();
  const [token, setToken] = useState<string>('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [currentRoom, setCurrentRoom] = useState<string>('');
  const [config, setConfig] = useState<any>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [agentInfo, setAgentInfo] = useState<any>(null);
  // const [syncing, setSyncing] = useState(false);
  // const [syncError, setSyncError] = useState<string | null>(null);
  // const [syncSuccess, setSyncSuccess] = useState(false);

  // Load agent configuration if agentId is provided
  useEffect(() => {
    const loadAgentConfig = async () => {
      if (agentId) {
        try {
          const token = localStorage.getItem('firebaseToken');
          const response = await fetch(`https://api.example.com/api/agents/${agentId}`, {
            headers: {
              'Authorization': token ? `Bearer ${token}` : '',
              'Content-Type': 'application/json',
            },
          });
          if (response.ok) {
            const data = await response.json();
            setAgentInfo(data);
            // Use agent config for playground
            setConfig({
              language: data.language || 'en-IN',
              voice: data.voice || 'en-IN-Chirp3-HD-Sulafat',
              speed: data.speed || 1.0,
              temperature: data.temperature || 0.0,
              basePrompt: data.basePrompt || '',
              greeting: data.greeting || '',
              guardrails: data.guardrails || '',
            });
            setLoadingConfig(false);
            return;
          }
        } catch (error) {
          console.error('Failed to load agent configuration:', error);
        }
      }
      
      // Fallback to default config only when we have an agentId (endpoint requires it)
      try {
        if (agentId) {
          const token = localStorage.getItem('firebaseToken');
          const response = await fetch(`https://api.example.com/config?agentId=${encodeURIComponent(agentId)}`, {
            headers: {
              'Authorization': token ? `Bearer ${token}` : '',
              'Content-Type': 'application/json',
            },
          });
          if (response.ok) {
            const data = await response.json();
            setConfig(data);
          }
        }
      } catch (error) {
        console.error('Failed to load configuration:', error);
      } finally {
        setLoadingConfig(false);
      }
    };
    loadAgentConfig();
  }, [agentId]);

  const syncRuntimeConfig = async () => {
    if (!agentId || !config) return;
    const payload = {
      language: config.language,
      voice: config.voice,
      speed: config.speed,
      temperature: config.temperature,
      greeting: config.greeting,
      prompt: config.basePrompt ?? config.prompt,
      guardrails: config.guardrails,
    };

    try {
      const token = localStorage.getItem('firebaseToken');
      const response = await fetch(
        `https://api.example.com/config?agentId=${encodeURIComponent(agentId)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(payload),
        }
      );
      if (!response.ok) {
        console.warn('Runtime config sync failed:', response.status, response.statusText);
      }
    } catch (error) {
      console.warn('Runtime config sync failed:', error);
    }
  };

  const joinRoom = async () => {
    if (token || isConnecting) return;
    setIsConnecting(true);
    setConnectionError(null);
    try {
      await syncRuntimeConfig();
      // Get user role - default to 'user' if not available
      const userRole = user?.role || 'user';
      const isViewer = userRole === 'viewer' || userRole === 'visitor';
      const firebaseUser = auth.currentUser;
      if (!firebaseUser) {
        throw new Error('Not authenticated. Please log in.');
      }
      const email = firebaseUser.email || '';
      let name = firebaseUser.displayName || '';
      const uid = firebaseUser.uid;
      if (!email) {
        throw new Error('Email not available for authenticated user.');
      }
      if (!name) {
        const local = email.split('@')[0];
        name = local
          .split(/[._-]/)
          .filter(Boolean)
          .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
          .join(' ');
      }
      let identity: string | undefined = undefined;
      if (isViewer) {
        const uuid = crypto.randomUUID();
        identity = `viewer-${uuid}`;
      } else {
        identity = uid;
      }
      const params = new URLSearchParams();
      if (agentId) {
        params.append('agentId', agentId);
      }
      if (userRole) {
        params.append('userRole', userRole);
      }
      if (identity) {
        params.append('identity', identity);
      }
      params.append('email', email);
      params.append('name', name);
      console.log('Token request params:', { agentId, email, name, userRole });
      
      const tokenUrl = `https://api.example.com/getToken?${params.toString()}`;
      
      const response = await fetch(tokenUrl);
      if (!response.ok) throw new Error(`Failed to get room credentials: ${response.status} ${response.statusText}`);
      const data = await response.json();
      setCurrentRoom(data.room);
      setToken(data.token);
    } catch (error) {
      console.error('Failed to join room:', error);
      setConnectionError(error instanceof Error ? error.message : 'Failed to join room');
    } finally {
      setIsConnecting(false);
    }
  };

  const disconnectFromRoom = () => {
    setToken('');
    setCurrentRoom('');
  };

  // Sync Configuration - Commented out for future use
  // const syncConfiguration = async () => {
  //   setSyncing(true);
  //   setSyncError(null);
  //   setSyncSuccess(false);
  //   
  //   try {
  //     // First get the current config from generic-acmevoice
  //     const getResponse = await fetch('https://api.example.com/config');
  //     if (!getResponse.ok) {
  //       throw new Error('Failed to get current configuration');
  //     }
  //     const currentConfig = await getResponse.json();
  //
  //     const payload = {
  //       language: currentConfig.language,
  //       voice: currentConfig.voice,
  //       speed: currentConfig.speed,
  //       temperature: currentConfig.temperature,
  //       knowledge_base: null,
  //       greeting: currentConfig.greeting,
  //       prompt: currentConfig.prompt,
  //       guardrails: currentConfig.guardrails
  //     };
  //
  //     // Send to acmevoice-realestate endpoint for syncing
  //     const response = await fetch('https://api.example.com/config', {
  //       method: 'POST',
  //       headers: {
  //         'Content-Type': 'application/json',
  //       },
  //       body: JSON.stringify(payload),
  //     });
  //
  //     if (!response.ok) {
  //       throw new Error('Failed to sync configuration');
  //     }
  //
  //     setSyncSuccess(true);
  //     setTimeout(() => setSyncSuccess(false), 3000);
  //   } catch (error) {
  //     console.error('Error syncing configuration:', error);
  //     setSyncError(error instanceof Error ? error.message : 'Failed to sync configuration');
  //   } finally {
  //     setSyncing(false);
  //   }
  // };

  if (!token) {
    return (
      <div className="max-w-4xl w-full px-4 sm:px-6 space-y-4 sm:space-y-6 mx-auto">
        <div className="bg-white p-4 sm:p-6 rounded-lg shadow-sm border border-gray-100">
          <div className="flex items-center space-x-3 mb-4 sm:mb-6">
            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
              <Video className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-semibold text-gray-900">LiveKit Playground</h3>
              <p className="text-xs sm:text-sm text-gray-600">Test Voice functionality with LiveKit</p>
            </div>
          </div>
          <div className="flex items-center justify-center py-6 sm:py-8 md:py-16">
            <div className="text-center w-full max-w-md mx-auto px-2 sm:px-4">
              <h4 className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900 mb-2 sm:mb-3">Connect with Acmevoice AI</h4>
              <p className="text-xs sm:text-sm md:text-base text-gray-600 mb-4 sm:mb-6 md:mb-8 px-2">
                Test our AI-powered Assistant. Acmevoice is ready to help you.
              </p>

              {/* Configuration Management Buttons */}
              {/* Sync Configuration - Commented out for future use */}
              {/* <div className="flex items-center justify-center space-x-4 mb-8">
                <button
                  onClick={syncConfiguration}
                  disabled={syncing}
                  className="flex items-center space-x-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-5 h-5 ${syncing ? 'animate-spin' : ''}`} />
                  <span>{syncing ? 'Syncing...' : 'Sync Configuration'}</span>
                </button>
              </div> */}

              {/* Change Configuration button - Visible to all users */}
              {onNavigateToConfig && (
                <div className="flex items-center justify-center mb-4 sm:mb-6 md:mb-8">
                  <button
                    onClick={() => onNavigateToConfig(agentId)}
                    className="w-full sm:w-auto flex items-center justify-center space-x-2 px-4 sm:px-6 py-2.5 sm:py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors text-sm sm:text-base"
                  >
                    <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
                    <span>Change Configuration</span>
                  </button>
                </div>
              )}

              {/* Sync Status Messages - Commented out for future use */}
              {/* {syncSuccess && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6 max-w-md mx-auto">
                  <p className="text-green-600 text-sm font-medium">Configuration synced successfully!</p>
                </div>
              )}

              {syncError && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 max-w-md mx-auto">
                  <p className="text-red-600 text-sm">{syncError}</p>
                </div>
              )} */}

              {connectionError && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 sm:p-4 mb-4 sm:mb-6 w-full">
                  <p className="text-red-600 text-xs sm:text-sm text-center">{connectionError}</p>
                </div>
              )}

              <button
                onClick={joinRoom}
                disabled={isConnecting}
                className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 sm:space-x-3 px-5 sm:px-6 md:px-8 py-2.5 sm:py-3 md:py-4 bg-blue-600 text-white rounded-full hover:bg-blue-700 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl transform hover:scale-105 text-sm sm:text-base md:text-lg font-medium"
              >
                {isConnecting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6 border-b-2 border-white"></div>
                    <span>Connecting to Acmevoice...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6" />
                    <span>Visit Playground</span>
                  </>
                )}
              </button>

              <div className="mt-6 sm:mt-8 md:mt-12 p-3 sm:p-4 md:p-6 bg-gray-50 rounded-xl w-full">
                <div className="flex items-center justify-center space-x-2 mb-3 sm:mb-4">
                  <Wifi className="w-4 h-4 sm:w-5 sm:h-5 text-gray-600" />
                  <span className="text-xs sm:text-sm font-semibold text-gray-700">Connection Details</span>
                </div>
                {loadingConfig ? (
                  <div className="text-center py-4">
                    <div className="animate-spin rounded-full h-5 w-5 sm:h-6 sm:w-6 border-b-2 border-gray-600 mx-auto"></div>
                    <p className="text-xs text-gray-500 mt-2">Loading configuration...</p>
                  </div>
                ) : (
                  <div className="space-y-2 sm:space-y-2.5 md:space-y-3">
                    <div className="bg-white rounded-lg p-3 sm:p-3.5 md:p-4">
                      <div className="text-xs sm:text-sm text-gray-500 mb-1 font-medium">AI Agent</div>
                      <div className="text-sm sm:text-base text-blue-600 font-semibold break-words">
                        {agentInfo?.name || 
                         (config?.voice?.includes('ar-') ? 'Acmevoice (Arabic)' : 
                          config?.voice?.includes('ja-') ? 'Acmevoice (Japanese)' : 
                          'Acmevoice (English)')}
                      </div>
                    </div>
                    <div className="bg-white rounded-lg p-3 sm:p-3.5 md:p-4">
                      <div className="text-xs sm:text-sm text-gray-500 mb-1 font-medium">Server</div>
                      <div className="text-xs sm:text-sm text-gray-700 break-all font-mono">
                        {joinRoomServerUrl.replace('wss://', '')}
                      </div>
                    </div>
                    <div className="bg-white rounded-lg p-3 sm:p-3.5 md:p-4">
                      <div className="text-xs sm:text-sm text-gray-500 mb-1 font-medium">Language</div>
                      <div className="text-sm sm:text-base text-purple-600 font-medium">
                        {config?.language === 'ar-XA' ? 'Arabic' : 
                         config?.language === 'ja-JP' ? 'Japanese' : 
                         'English'}
                      </div>
                    </div>
                    <div className="bg-white rounded-lg p-3 sm:p-3.5 md:p-4">
                      <div className="text-xs sm:text-sm text-gray-500 mb-1 font-medium">Voice</div>
                      <div className="text-xs sm:text-sm text-indigo-600 break-all font-mono">
                        {config?.voice || 'Default'}
                      </div>
                    </div>
                    <div className="bg-white rounded-lg p-3 sm:p-3.5 md:p-4">
                      <div className="text-xs sm:text-sm text-gray-500 mb-1 font-medium">Speed</div>
                      <div className="text-sm sm:text-base text-orange-600 font-medium">
                        {config?.speed ? `${config.speed}x` : '1.0x'}
                      </div>
                    </div>
                    {/* Features - Commented out for future use */}
                    {/* <div className="bg-white rounded-lg p-3 sm:p-3.5 md:p-4">
                      <div className="text-xs sm:text-sm text-gray-500 mb-1 font-medium">Features</div>
                      <div className="text-sm sm:text-base text-green-600">Video • Audio • AI Chat</div>
                    </div> */}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-full h-full w-full">
      <div className="bg-white p-3 sm:p-4 rounded-lg shadow-sm border border-gray-100 mb-3 sm:mb-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-0">
          <div className="flex items-center space-x-2 sm:space-x-3 flex-1 min-w-0">
            <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
              <Video className="w-4 h-4 sm:w-5 sm:h-5 text-green-600" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-base sm:text-lg font-semibold text-gray-900 truncate">
                {agentInfo ? `${agentInfo.name} - Playground` : 'LiveKit Conference'}
              </h3>
              <p className="text-xs sm:text-sm text-gray-600 truncate">
                {currentRoom ? `Connected to ${currentRoom}` : agentInfo ? `Testing ${agentInfo.name}` : 'Ready to connect'}
              </p>
            </div>
          </div>
          {token && (
            <button
              onClick={disconnectFromRoom}
              className="w-full sm:w-auto px-3 sm:px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-xs sm:text-sm whitespace-nowrap"
            >
              Leave Room
            </button>
          )}
        </div>
        {agentInfo && (
          <div className="mt-3 sm:mt-4 pt-3 sm:pt-4 border-t border-gray-200">
            <p className="text-xs sm:text-sm text-gray-600 break-words">
              <span className="font-medium">Agent:</span> {agentInfo.name} • 
              <span className="font-medium ml-1 sm:ml-2">Description:</span> {agentInfo.description}
            </p>
          </div>
        )}
      </div>

      <LiveKitRoom
        video={false}
        audio={true}
        token={token}
        serverUrl={joinRoomServerUrl}
        data-lk-theme="default"
        style={{ height: 'calc(100vh - 180px)' }}
        className="sm:[&>div]:h-[calc(100vh-200px)]"
        onDisconnected={disconnectFromRoom}
        connect // 👈 ensure auto-connect
      >
        <LiveKitRoomContent />
      </LiveKitRoom>
    </div>
  );
}

function LiveKitRoomContent() {
  const connectionState = useConnectionState();

  if (connectionState !== ConnectionState.Connected) {
    return (
      <div className="h-full bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Connecting to room...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden relative">
      {/* Provide a layout context for ControlBar and any layout-aware components */}
      <LayoutContextProvider>
        <CallInterface />
        <RoomAudioRenderer />
        <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 z-10">
          <ControlBar
            controls={{
              camera: false,
              screenShare: false,
              microphone: true,
              chat: false,
              leave: true,
            }}
          />
        </div>
      </LayoutContextProvider>
    </div>
  );
}

function CallInterface() {
  const [isAISpeaking, setIsAISpeaking] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setIsAISpeaking((prev) => !prev);
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex items-center justify-center h-full bg-gradient-to-br from-gray-50 to-gray-100 relative pb-16 sm:pb-20">
      <div className="absolute inset-0 opacity-5">
        <div className="absolute top-1/4 left-1/4 w-24 h-24 sm:w-32 sm:h-32 bg-blue-500 rounded-full blur-3xl"></div>
        <div className="absolute bottom-1/4 right-1/4 w-16 h-16 sm:w-24 sm:h-24 bg-purple-500 rounded-full blur-3xl"></div>
      </div>

      <div className="relative">
        <div
          className={`absolute inset-0 rounded-full border-4 transition-all duration-1000 ${
            isAISpeaking ? 'border-blue-400 scale-110 opacity-60' : 'border-gray-300 scale-100 opacity-30'
          }`}
          style={{ 
            width: 'clamp(200px, 70vw, 280px)', 
            height: 'clamp(200px, 70vw, 280px)', 
            left: 'clamp(-30px, -10vw, -40px)', 
            top: 'clamp(-30px, -10vw, -40px)' 
          }}
        ></div>

        <div
          className={`absolute inset-0 rounded-full border-2 transition-all duration-700 ${
            isAISpeaking ? 'border-blue-500 scale-105 opacity-80' : 'border-gray-400 scale-100 opacity-50'
          }`}
          style={{ 
            width: 'clamp(180px, 60vw, 240px)', 
            height: 'clamp(180px, 60vw, 240px)', 
            left: 'clamp(-15px, -5vw, -20px)', 
            top: 'clamp(-15px, -5vw, -20px)' 
          }}
        ></div>

        <div
          className={`w-32 h-32 sm:w-40 sm:h-40 md:w-48 md:h-48 rounded-full flex items-center justify-center transition-all duration-500 relative overflow-hidden ${
            isAISpeaking ? 'bg-gradient-to-br from-blue-400 to-blue-600 shadow-2xl scale-105' : 'bg-gradient-to-br from-gray-400 to-gray-600 shadow-lg scale-100'
          }`}
        >
          <div className={`relative z-10 transition-all duration-300 ${isAISpeaking ? 'scale-90' : 'scale-100'}`}>
            <div className="w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm">
              <div className="flex items-end space-x-1 sm:space-x-1.5">
                {[...Array(5)].map((_, i) => (
                  <span
                    key={i}
                    className="block w-1 sm:w-1.5 bg-white/90 rounded-full"
                    style={{
                      height: `${14 + i * 4}px`,
                      transformOrigin: 'bottom',
                      animation: isAISpeaking ? 'wave 1.1s ease-in-out infinite' : 'none',
                      animationDelay: `${i * 0.12}s`,
                      transform: isAISpeaking ? undefined : 'scaleY(0.65)',
                      opacity: isAISpeaking ? 1 : 0.75,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute top-3 left-3 sm:top-6 sm:left-6">
        <div className="bg-white/90 backdrop-blur-sm rounded-lg p-2 sm:p-3 shadow-lg">
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 sm:w-3 sm:h-3 bg-green-500 rounded-full animate-pulse"></div>
            <span className="text-xs sm:text-sm font-medium text-gray-700">Connected to Acmevoice AI</span>
          </div>
        </div>
      </div>
    </div>
  );
}
