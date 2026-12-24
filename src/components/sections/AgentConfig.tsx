import React, { useState } from 'react';
import { Bot, Save, Volume2, Globe, MessageCircle, Shield, RefreshCw, Building2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface AgentConfigProps {
  agentId?: string;
  onNavigateToPlayground?: () => void;
}

const API_BASE_URL = 'https://api.example.com/api';

export default function AgentConfig({ agentId, onNavigateToPlayground }: AgentConfigProps) {
  const { user } = useAuth();
  const [agentName, setAgentName] = useState<string>('');
  const [config, setConfig] = useState({
    language: 'en-IN',
    voice: 'en-IN-Chirp3-HD-Sulafat',
    speed: 1.0,
    temperature: 0.0,
    basePrompt: '',
    greeting: '',
    guardrails: '',
    companyName: '',
    companyProfile: '',
  });

  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Check if user can manage full agent configuration (developer or sales only)
  // Regular users can only modify Language, Voice, Speed, and Temperature
  const canManageFullConfig = user?.role === 'developer' || user?.role === 'sales';

  // Load configuration from API on component mount or when agentId changes
  React.useEffect(() => {
    if (agentId) {
      loadConfiguration();
    }
  }, [agentId]);

  const loadConfiguration = async () => {
    if (!agentId) {
      setError('No agent ID provided');
      return;
    }

    setLoadingConfig(true);
    setError(null);
    try {
      const token = localStorage.getItem('firebaseToken');
      const response = await fetch(`${API_BASE_URL}/agents/${agentId}`, {
        headers: {
          'Authorization': token ? `Bearer ${token}` : '',
          'Content-Type': 'application/json',
        },
      });
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('Agent not found');
        }
        if (response.status === 403) {
          throw new Error('Access denied. You do not have permission to access this agent.');
        }
        throw new Error('Failed to load configuration');
      }
      const data = await response.json();
      
      setAgentName(data.name || '');
      setConfig({
        language: data.language || 'en-IN',
        voice: data.voice || 'en-IN-Chirp3-HD-Sulafat',
        speed: data.speed || 1.0,
        temperature: data.temperature || 0.0,
        basePrompt: data.basePrompt || '',
        greeting: data.greeting || '',
        guardrails: data.guardrails || '',
        companyName: data.companyName || '',
        companyProfile: data.companyProfile || '',
      });
    } catch (error) {
      console.error('Error loading configuration:', error);
      setError(error instanceof Error ? error.message : 'Failed to load configuration');
    } finally {
      setLoadingConfig(false);
    }
  };

  const languages = [
    { value: 'en-IN', label: 'English (Indian)' },
    { value: 'ar-XA', label: 'Arabic (Saudi Arabia)' },
    { value: 'ja-JP', label: 'Japanese (Japan)' },
    { value: 'hi-IN', label: 'Hindi (India)' },
    { value: 'bn-IN', label: 'Bengali (India)' },
    { value: 'mr-IN', label: 'Marathi (India)' },
    { value: 'gu-IN', label: 'Gujarati (India)' },
    { value: 'kn-IN', label: 'Kannada (India)' },
    { value: 'ta-IN', label: 'Tamil (India)' },
  ];

  const voices = [
    { value: 'en-IN-Chirp3-HD-Sulafat', label: 'English Female (Chirp3 HD Sulafat)' },
    { value: 'ar-XA-Chirp3-HD-Achernar', label: 'Arabic Female (Chirp3 HD Achernar)' },
    { value: 'ja-JP-Chirp3-HD-Achernar', label: 'Japanese Female (Chirp3 HD Achernar)' },
    { value: 'hi-IN-Chirp3-HD-Sulafat', label: 'Hindi Female (Chirp3 HD Sulafat)' },
    { value: 'bn-IN-Chirp3-HD-Sulafat', label: 'Bengali Female (Chirp3 HD Sulafat)' },
    { value: 'mr-IN-Chirp3-HD-Autonoe', label: 'Marathi Female (Chirp3 HD Autonoe)' },
    { value: 'gu-IN-Chirp3-HD-Sulafat', label: 'Gujarati Female (Chirp3 HD Sulafat)' },
    { value: 'kn-IN-Wavenet-C', label: 'Kannada Female (Wavenet C)' },
    { value: 'ta-IN-Chirp3-HD-Achernar', label: 'Tamil Female (Chirp3 HD Achernar)' },
  ];

  // Auto-sync voice when language changes
  const handleLanguageChange = (language: string) => {
    let newVoice = config.voice;
    
    if (language === 'ar-XA') {
      newVoice = 'ar-XA-Chirp3-HD-Achernar';
    } else if (language === 'ja-JP') {
      newVoice = 'ja-JP-Chirp3-HD-Achernar';
    } else if (language === 'en-IN') {
      newVoice = 'en-IN-Chirp3-HD-Sulafat';
    } else if (language === 'hi-IN') {
      newVoice = 'hi-IN-Chirp3-HD-Sulafat';
    } else if (language === 'bn-IN') {
      newVoice = 'bn-IN-Chirp3-HD-Sulafat';
    } else if (language === 'mr-IN') {
      newVoice = 'mr-IN-Chirp3-HD-Autonoe';
    } else if (language === 'gu-IN') {
      newVoice = 'gu-IN-Chirp3-HD-Sulafat';
    } else if (language === 'kn-IN') {
      newVoice = 'kn-IN-Wavenet-C';
    } else if (language === 'ta-IN') {
      newVoice = 'ta-IN-Chirp3-HD-Achernar';
    }
    
    setConfig(prev => ({ 
      ...prev, 
      language,
      voice: newVoice
    }));
  };

  // Filter voices based on selected language
  const getAvailableVoices = () => {
    if (config.language === 'ar-XA') {
      return voices.filter(voice => voice.value.startsWith('ar-'));
    } else if (config.language === 'ja-JP') {
      return voices.filter(voice => voice.value.startsWith('ja-'));
    } else if (config.language === 'hi-IN') {
      return voices.filter(voice => voice.value.startsWith('hi-'));
    } else if (config.language === 'bn-IN') {
      return voices.filter(voice => voice.value.startsWith('bn-'));
    } else if (config.language === 'mr-IN') {
      return voices.filter(voice => voice.value.startsWith('mr-'));
    } else if (config.language === 'gu-IN') {
      return voices.filter(voice => voice.value.startsWith('gu-'));
    } else if (config.language === 'kn-IN') {
      return voices.filter(voice => voice.value.startsWith('kn-'));
    } else if (config.language === 'ta-IN') {
      return voices.filter(voice => voice.value.startsWith('ta-'));
    } else {
      return voices.filter(voice => voice.value.startsWith('en-'));
    }
  };

  const speedOptions = [
    { value: 0.7, label: 'Slow (0.7x)' },
    { value: 1.0, label: 'Normal (1.0x)' },
    { value: 1.2, label: 'Fast (1.2x)' },
  ];

  const getTemperatureLabel = (value: number) => {
    if (value === 0) return 'Deterministic';
    if (value === 0.5) return 'Creative';
    if (value === 1) return 'More Creative';
    return `Custom (${value})`;
  };

  const saveConfiguration = async () => {
    if (!agentId) {
      setError('No agent ID provided');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      // For regular users, only send basic configuration (Language, Voice, Speed, Temperature)
      // For developers/sales, send full configuration
      const payload = canManageFullConfig ? {
        language: config.language,
        voice: config.voice,
        speed: config.speed,
        temperature: config.temperature,
        basePrompt: config.basePrompt,
        greeting: config.greeting,
        guardrails: config.guardrails,
        companyName: config.companyName,
        companyProfile: config.companyProfile,
      } : {
        language: config.language,
        voice: config.voice,
        speed: config.speed,
        temperature: config.temperature,
      };

      const token = localStorage.getItem('firebaseToken');
      const response = await fetch(`${API_BASE_URL}/agents/${agentId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : '',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || 'Failed to save configuration');
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (error) {
      console.error('Error saving configuration:', error);
      setError(error instanceof Error ? error.message : 'Failed to save configuration');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAndNavigate = async () => {
    await saveConfiguration();
    if (!error && onNavigateToPlayground) {
      setTimeout(() => {
        onNavigateToPlayground();
      }, 1000); // Small delay to show the "Saved!" message
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
        <div className="flex items-center space-x-3 mb-6">
          <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
            <Bot className="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">
              {agentName ? `Agent Configuration: ${agentName}` : 'Agent Configuration'}
            </h3>
            <p className="text-sm text-gray-600">Customize your AI voice agent's behavior and personality</p>
          </div>
          <div className="flex-1"></div>
          {/* Refresh button - Only visible to developers and sales */}
          {canManageFullConfig && (
            <button
              onClick={loadConfiguration}
              disabled={loadingConfig}
              className="flex items-center space-x-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loadingConfig ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          )}
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-600 text-sm">{error}</p>
          </div>
        )}

        {/* Loading State */}
        {loadingConfig && (
          <div className="mb-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-blue-600 text-sm">Loading configuration...</p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {/* Language Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Globe className="w-4 h-4 inline mr-2" />
              Language
            </label>
            <select
              value={config.language}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {languages.map((lang) => (
                <option key={lang.value} value={lang.value}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          {/* Voice Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Volume2 className="w-4 h-4 inline mr-2" />
              Voice
            </label>
            <select
              value={config.voice}
              onChange={(e) => {
                const newVoice = e.target.value;
                let newLanguage = config.language;
                
                // Auto-sync language when voice changes
                if (newVoice.startsWith('ar-')) {
                  newLanguage = 'ar-XA';
                } else if (newVoice.startsWith('ja-')) {
                  newLanguage = 'ja-JP';
                } else if (newVoice.startsWith('hi-')) {
                  newLanguage = 'hi-IN';
                } else if (newVoice.startsWith('bn-')) {
                  newLanguage = 'bn-IN';
                } else if (newVoice.startsWith('mr-')) {
                  newLanguage = 'mr-IN';
                } else if (newVoice.startsWith('gu-')) {
                  newLanguage = 'gu-IN';
                } else if (newVoice.startsWith('kn-')) {
                  newLanguage = 'kn-IN';
                } else if (newVoice.startsWith('ta-')) {
                  newLanguage = 'ta-IN';
                } else if (newVoice.startsWith('en-')) {
                  newLanguage = 'en-IN';
                }
                
                setConfig(prev => ({ ...prev, voice: newVoice, language: newLanguage }));
              }}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {getAvailableVoices().map((voice) => (
                <option key={voice.value} value={voice.value}>
                  {voice.label}
                </option>
              ))}
            </select>
          </div>

          {/* Speed Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Speed
            </label>
            <select
              value={config.speed}
              onChange={(e) => setConfig(prev => ({ ...prev, speed: parseFloat(e.target.value) }))}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {speedOptions.map((speed) => (
                <option key={speed.value} value={speed.value}>
                  {speed.label}
                </option>
              ))}
            </select>
          </div>

          {/* Temperature Slider */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Temperature
            </label>
            <div className="space-y-2">
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={config.temperature}
                onChange={(e) => setConfig(prev => ({ ...prev, temperature: parseFloat(e.target.value) }))}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
              />
              <div className="flex justify-between text-xs text-gray-500">
                <span>Deterministic (0)</span>
                <span>Creative (0.5)</span>
                <span>More Creative (1)</span>
              </div>
              <div className="text-center">
                <span className="text-sm font-medium text-gray-700">
                  Temperature: {config.temperature}
                </span>
              </div>
            </div>
          </div>
          
          {/* Temperature Description */}
          <div className="mt-3 p-3 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600 mb-2">
              <strong>Temperature Controls:</strong>
            </p>
            <ul className="text-xs text-gray-500 space-y-1">
              <li>• <strong>Deterministic (0):</strong> Consistent, predictable responses with minimal variation</li>
              <li>• <strong>Creative (0.5):</strong> Balanced responses with some variation and creativity</li>
              <li>• <strong>More Creative (1):</strong> Highly varied and creative responses with maximum randomness</li>
            </ul>
          </div>
        </div>

        {/* Advanced Configuration - Only visible to developers and sales */}
        {canManageFullConfig && (
          <>
            {/* Company Information */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Building2 className="w-4 h-4 inline mr-2" />
                Company Name
              </label>
              <p className="text-sm text-gray-600 mb-3">
                The name of the company this agent represents
              </p>
              <input
                type="text"
                value={config.companyName}
                onChange={(e) => setConfig(prev => ({ ...prev, companyName: e.target.value }))}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent"
                placeholder="Enter company name..."
              />
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Building2 className="w-4 h-4 inline mr-2" />
                Company Profile
              </label>
              <p className="text-sm text-gray-600 mb-3">
                Description of the company, its services, and values
              </p>
              <textarea
                value={config.companyProfile}
                onChange={(e) => setConfig(prev => ({ ...prev, companyProfile: e.target.value }))}
                rows={4}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent resize-none"
                placeholder="Enter company profile..."
              />
            </div>

            {/* Base Prompt */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Base Prompt
              </label>
              <p className="text-sm text-gray-600 mb-3">
                Define how your AI agent should behave and respond to customers
              </p>
              <textarea
                value={config.basePrompt}
                onChange={(e) => setConfig(prev => ({ ...prev, basePrompt: e.target.value }))}
                rows={6}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Enter the base prompt for your AI agent..."
              />
            </div>

            {/* Greeting */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <MessageCircle className="w-4 h-4 inline mr-2" />
                Greeting Message
              </label>
              <p className="text-sm text-gray-600 mb-3">
                The initial message your AI agent will say when answering calls
              </p>
              <textarea
                value={config.greeting}
                onChange={(e) => setConfig(prev => ({ ...prev, greeting: e.target.value }))}
                rows={3}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent"
                placeholder="Enter the greeting message..."
              />
            </div>

            {/* Guardrails */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Shield className="w-4 h-4 inline mr-2" />
                Guardrails & Guidelines
              </label>
              <p className="text-sm text-gray-600 mb-3">
                Set boundaries and guidelines for what your AI agent should and shouldn't do
              </p>
              <textarea
                value={config.guardrails}
                onChange={(e) => setConfig(prev => ({ ...prev, guardrails: e.target.value }))}
                rows={4}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent"
                placeholder="Enter guardrails and guidelines..."
              />
            </div>
          </>
        )}

        {/* Save Button */}
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-600">
            Configuration is saved per user account and applies to all future calls
          </div>
          <button
            onClick={handleSaveAndNavigate}
            disabled={loading}
            className={`flex items-center space-x-2 px-6 py-3 rounded-lg font-medium transition-colors ${
              saved
                ? 'bg-gray-100 text-gray-700' 
                : loading
                ? 'bg-gray-400 text-white cursor-not-allowed'
                : 'bg-gray-800 text-white hover:bg-gray-900'
            } disabled:opacity-50`}
          >
            <Save className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>
              {saved ? 'Saved! Going to Playground...' : loading ? 'Saving...' : 'Save & Go to Playground'}
            </span>
          </button>
        </div>
      </div>

      {/* Preview Section - Only visible to developers and sales */}
      {canManageFullConfig && (
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Configuration Preview</h3>
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="font-medium text-gray-700">Language:</span>
                <p className="text-gray-600">{languages.find(l => l.value === config.language)?.label}</p>
              </div>
              <div>
                <span className="font-medium text-gray-700">Voice:</span>
                <p className="text-gray-600">{voices.find(v => v.value === config.voice)?.label}</p>
              </div>
              <div>
                <span className="font-medium text-gray-700">Prompt Length:</span>
                <p className="text-gray-600">{config.basePrompt.length} characters</p>
              </div>
              <div>
                <span className="font-medium text-gray-700">Speed:</span>
                <p className="text-gray-600">{speedOptions.find(s => s.value === config.speed)?.label}</p>
              </div>
              <div>
                <span className="font-medium text-gray-700">Temperature:</span>
                <p className="text-gray-600">{getTemperatureLabel(config.temperature)}</p>
              </div>
              <div>
                <span className="font-medium text-gray-700">Greeting Length:</span>
                <p className="text-gray-600">{config.greeting.length} characters</p>
              </div>
              <div>
                <span className="font-medium text-gray-700">Guardrails Length:</span>
                <p className="text-gray-600">{config.guardrails.length} characters</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}