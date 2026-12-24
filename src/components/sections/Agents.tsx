import { useState, useEffect, useRef } from 'react';
import { Plus, ExternalLink, X, Settings, Globe, Volume2, MessageCircle, Shield, Building2, Brain, Trash2, ChevronRight, ChevronLeft, Bot, CheckCircle, Edit, AlertTriangle, RefreshCw, Maximize2, Minimize2, Search } from 'lucide-react';
import { Agent, KnowledgeItem } from '../../types';
import { useAuth } from '../../contexts/AuthContext';

interface AgentsProps {
  onNavigateToPlayground?: (agentId: string) => void;
  agentIdToEdit?: string | null;
  returnSectionAfterSave?: string | null;
  onReturnAfterSave?: () => void;
  onClearReturnSection?: () => void;
  onAgentEditComplete?: () => void;
  renderOnlyModals?: boolean;
}

const API_BASE_URL = 'https://api.example.com/api';

export default function Agents({
  onNavigateToPlayground,
  agentIdToEdit,
  returnSectionAfterSave,
  onReturnAfterSave,
  onClearReturnSection,
  onAgentEditComplete,
  renderOnlyModals
}: AgentsProps) {
  const { user, loading: authLoading } = useAuth();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Check if user can manage agents (developer or sales only)
  const canManageAgents = user?.role === 'developer' || user?.role === 'sales';
  // Check if user is developer (for delete permissions)
  const isDeveloper = user?.role === 'developer';
  // Check if user is sales (for limited edit permissions)
  const isSales = user?.role === 'sales';
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);
  const [deletingAgent, setDeletingAgent] = useState<Agent | null>(null);
  const [currentStep, setCurrentStep] = useState(1);
  const [editCurrentStep, setEditCurrentStep] = useState(1);
  const [createdAgentId, setCreatedAgentId] = useState<string | null>(null);
  const [createdAgent, setCreatedAgent] = useState<Agent | null>(null);
  const [updating, setUpdating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [isEditModalFullscreen, setIsEditModalFullscreen] = useState(false);
  const [agentSearch, setAgentSearch] = useState('');
  
  // Edit mode: Knowledge Base and Product Catalog
  const [editKnowledgeItems, setEditKnowledgeItems] = useState<KnowledgeItem[]>([]);
  const [loadingEditData, setLoadingEditData] = useState(false);
  const lastOpenedAgentIdRef = useRef<string | null>(null);
  
  // Step 1: Agent Configuration
  const [formData, setFormData] = useState({
    name: '',
    description: '',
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

  // Step 2: Knowledge Base
  const [knowledgeItems, setKnowledgeItems] = useState<KnowledgeItem[]>([]);
  const [kbForm, setKbForm] = useState({ title: '', content: '' });
  const [showKbModal, setShowKbModal] = useState(false);
  const [savingKb, setSavingKb] = useState(false);
  const [editingKbItemId, setEditingKbItemId] = useState<string | null>(null);

  // Step 3: Product Catalog (legacy - commented out, kept for reference)
  /*
  const [catalogFiles, setCatalogFiles] = useState<CatalogFile[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editingCatalogFile, setEditingCatalogFile] = useState<CatalogFile | null>(null);
  const [showCatalogEditModal, setShowCatalogEditModal] = useState(false);
  const [catalogEditForm, setCatalogEditForm] = useState({ name: '', content: '' });
  */

  // Fetch agents from backend on mount and when user changes
  useEffect(() => {
    if (user) {
      fetchAgents();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.role]);

  // If auth check completed and there is no user, stop the local loading state
  useEffect(() => {
    if (!authLoading && !user) {
      // No authenticated user — clear loading and show helpful message
      setLoading(false);
      setError('Not authenticated. Please sign in to view agents.');
    }
  }, [authLoading, user]);

  // Reset ref when agentIdToEdit is cleared
  useEffect(() => {
    if (!agentIdToEdit) {
      lastOpenedAgentIdRef.current = null;
    }
  }, [agentIdToEdit]);

  // Handle opening edit modal when agentIdToEdit is provided
  useEffect(() => {
    const openEditModalForAgent = async () => {
      // Only proceed if agentIdToEdit is set and agents are loaded
      if (!agentIdToEdit || agents.length === 0) {
        return;
      }

      // Skip if we already opened the modal for this agentId
      if (lastOpenedAgentIdRef.current === agentIdToEdit) {
        return;
      }

      const agentToEdit = agents.find(agent => (agent.agentId || agent.id) === agentIdToEdit);
      if (!agentToEdit) {
        return;
      }

      const agentId = agentToEdit.agentId || agentToEdit.id;
      if (!agentId) {
        return;
      }

      // Mark this agent as opened
      lastOpenedAgentIdRef.current = agentIdToEdit;

      setEditingAgent(agentToEdit);
      setFormData({
        name: agentToEdit.name,
        description: agentToEdit.description,
        language: agentToEdit.language || 'en-IN',
        voice: agentToEdit.voice || 'en-IN-Chirp3-HD-Sulafat',
        speed: agentToEdit.speed || 1.0,
        temperature: agentToEdit.temperature || 0.0,
        basePrompt: agentToEdit.basePrompt || '',
        greeting: agentToEdit.greeting || '',
        guardrails: agentToEdit.guardrails || '',
        companyName: agentToEdit.companyName || '',
        companyProfile: agentToEdit.companyProfile || '',
      });
      
      setEditCurrentStep(1);
      setShowEditModal(true);
      setIsEditModalFullscreen(false);
      
      // Fetch existing knowledge base items
      setLoadingEditData(true);
      try {
        const kbItems = await fetchKnowledgeItems(agentId);
        setEditKnowledgeItems(kbItems);
      } catch (err) {
        console.error('Error loading edit data:', err);
        setError('Failed to load agent data');
      } finally {
        setLoadingEditData(false);
      }

      // Notify parent that we've handled the edit request
      if (onAgentEditComplete) {
        onAgentEditComplete();
      }
    };

    openEditModalForAgent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentIdToEdit, agents.length]);

  const fetchAgents = async () => {
    setLoading(true);
    setError(null);
    try {
      // Get authentication token from localStorage
      const token = localStorage.getItem('firebaseToken');
      if (!token) {
        throw new Error('Not authenticated. Please log in.');
      }

      // Backend returns agents based on user role (detected from JWT token):
      // - Visitors, Developers, Admins: All agents
      // - Regular users: Only assigned agents
      
      console.log('=== FETCHING AGENTS ===');
      console.log('User role:', user?.role);
      console.log('User email:', user?.email);
      console.log('User ID:', user?.userId);
      console.log('API URL:', `${API_BASE_URL}/agents`);
      console.log('Token exists:', !!token);
      console.log('Headers:', { Authorization: `Bearer ${token}` });
      console.log("Token", token);
      console.log('Token preview:', token.substring(0, 20) + '...');

      const response = await fetch(`${API_BASE_URL}/agents`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
      });
      
      console.log('=== RESPONSE RECEIVED ===');
      console.log('Response status:', response.status);
      console.log('Response ok:', response.ok);
      console.log('Response headers:', Object.fromEntries(response.headers.entries()));
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('=== ERROR RESPONSE ===');
        console.error('Status:', response.status);
        console.error('Body:', errorText);
        let errorMessage = `Failed to fetch agents (${response.status})`;
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.detail || errorData.message || errorMessage;
        } catch {
          errorMessage = errorText || errorMessage;
        }
        throw new Error(errorMessage);
      }
      
      const data = await response.json();
      console.log('=== AGENTS RECEIVED ===');
      console.log('Count:', data.length);
      console.log('Is array:', Array.isArray(data));
      console.log('First agent (if any):', data[0]);
      console.log('All agents:', data);
      
      if (!Array.isArray(data)) {
        console.error('ERROR: Response is not an array!', data);
        throw new Error('Invalid response format: expected array of agents');
      }
      
      const agentsWithId = data.map((agent: Agent) => ({
        ...agent,
        id: agent.agentId,
      }));
      
      console.log('=== AGENTS PROCESSED ===');
      console.log('Processed count:', agentsWithId.length);
      console.log('Setting agents state...');
      
      setAgents(agentsWithId);
      
      console.log('=== FETCH COMPLETE ===');
      console.log('Agents state should now contain', agentsWithId.length, 'agents');
    } catch (err) {
      console.error('=== FETCH ERROR ===');
      console.error('Error type:', err instanceof Error ? err.constructor.name : typeof err);
      console.error('Error message:', err instanceof Error ? err.message : String(err));
      console.error('Full error:', err);
      
      let errorMessage = 'Failed to fetch agents';
      
      if (err instanceof TypeError && err.message.includes('fetch')) {
        errorMessage = 'Network error: Unable to connect to the server. Please check your connection and ensure the API is running.';
      } else if (err instanceof Error) {
        errorMessage = err.message;
      }
      
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const languages = [
    { value: 'en-IN', label: 'English' },
    { value: 'ar-XA', label: 'Arabic' },
    { value: 'ja-JP', label: 'Japanese' },
    { value: 'hi-IN', label: 'Hindi' },
    { value: 'bn-IN', label: 'Bengali' },
    { value: 'mr-IN', label: 'Marathi' },
    { value: 'gu-IN', label: 'Gujarati' },
    { value: 'kn-IN', label: 'Kannada' },
    { value: 'ta-IN', label: 'Tamil' },
  ];

  const voices = [
    { value: 'en-IN-Chirp3-HD-Sulafat', label: 'English Female' },
    { value: 'ar-XA-Chirp3-HD-Achernar', label: 'Arabic Female' },
    { value: 'ja-JP-Chirp3-HD-Achernar', label: 'Japanese Female' },
    { value: 'hi-IN-Chirp3-HD-Sulafat', label: 'Hindi Female' },
    { value: 'bn-IN-Chirp3-HD-Sulafat', label: 'Bengali Female' },
    { value: 'mr-IN-Chirp3-HD-Autonoe', label: 'Marathi Female' },
    { value: 'gu-IN-Chirp3-HD-Sulafat', label: 'Gujarati Female' },
    { value: 'kn-IN-Wavenet-C', label: 'Kannada Female' },
    { value: 'ta-IN-Chirp3-HD-Achernar', label: 'Tamil Female' },
  ];

  const speedOptions = [
    { value: 0.7, label: 'Slow (0.7x)' },
    { value: 1.0, label: 'Normal (1.0x)' },
    { value: 1.2, label: 'Fast (1.2x)' },
  ];

  const handleLanguageChange = (language: string) => {
    let newVoice = formData.voice;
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
    setFormData({ ...formData, language, voice: newVoice });
  };

  const getAvailableVoices = () => {
    if (formData.language === 'ar-XA') {
      return voices.filter(voice => voice.value.startsWith('ar-'));
    } else if (formData.language === 'ja-JP') {
      return voices.filter(voice => voice.value.startsWith('ja-'));
    } else if (formData.language === 'hi-IN') {
      return voices.filter(voice => voice.value.startsWith('hi-'));
    } else if (formData.language === 'bn-IN') {
      return voices.filter(voice => voice.value.startsWith('bn-'));
    } else if (formData.language === 'mr-IN') {
      return voices.filter(voice => voice.value.startsWith('mr-'));
    } else if (formData.language === 'gu-IN') {
      return voices.filter(voice => voice.value.startsWith('gu-'));
    } else if (formData.language === 'kn-IN') {
      return voices.filter(voice => voice.value.startsWith('kn-'));
    } else if (formData.language === 'ta-IN') {
      return voices.filter(voice => voice.value.startsWith('ta-'));
    } else {
      return voices.filter(voice => voice.value.startsWith('en-'));
    }
  };

  // Step 1: Create Agent
  const handleCreateAgent = async () => {
    if (!formData.name.trim() || !formData.description.trim()) {
      alert('Please fill in all required fields');
      return;
    }

    setError(null);
    try {
      const token = localStorage.getItem('firebaseToken');
      const response = await fetch(`${API_BASE_URL}/agents`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : '',
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || 'Failed to create agent');
      }

      const newAgent = await response.json();
      const agentWithId = { ...newAgent, id: newAgent.agentId };
      setCreatedAgentId(newAgent.agentId);
      setCreatedAgent(agentWithId);
      setCurrentStep(2); // Move to Knowledge Base step
    } catch (err) {
      console.error('Error creating agent:', err);
      setError(err instanceof Error ? err.message : 'Failed to create agent');
    }
  };

  // Step 2: Knowledge Base
  const handleAddKnowledgeItem = async () => {
    if (!kbForm.title.trim() || !kbForm.content.trim()) {
      alert('Please fill in title and content');
      return;
    }

    // Determine if we're in create or edit mode
    const agentId = createdAgentId || (editingAgent?.agentId || editingAgent?.id);
    const isEditMode = !!editingAgent && !createdAgentId;

    if (!agentId) {
      alert('Agent ID is missing');
      return;
    }

    setSavingKb(true);
    setError(null);
    try {
      if (editingKbItemId) {
        // Update existing item
        const token = localStorage.getItem('firebaseToken');
        const response = await fetch(`${API_BASE_URL}/qdrant/documents/${editingKbItemId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': token ? `Bearer ${token}` : '',
          },
          body: JSON.stringify({
            title: kbForm.title,
            description: kbForm.content,
            agentId: agentId,
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to update knowledge item');
        }

        // Refresh the list from server for edit mode to ensure accuracy
        if (isEditMode) {
          const items = await fetchKnowledgeItems(agentId);
          setEditKnowledgeItems(items);
        } else {
          setKnowledgeItems(knowledgeItems.map(item => 
            item.id === editingKbItemId 
              ? { ...item, title: kbForm.title, content: kbForm.content }
              : item
          ));
        }
        setEditingKbItemId(null);
      } else {
        // Create new item
        const token = localStorage.getItem('firebaseToken');
        const response = await fetch(`${API_BASE_URL}/qdrant/documents`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': token ? `Bearer ${token}` : '',
          },
          body: JSON.stringify({
            title: kbForm.title,
            description: kbForm.content,
            agentId: agentId,
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to add knowledge item');
        }

        // Refresh the list from server for edit mode to ensure accuracy
        if (isEditMode) {
          const items = await fetchKnowledgeItems(agentId);
          setEditKnowledgeItems(items);
        } else {
          const data = await response.json();
          const newItem: KnowledgeItem = {
            id: data.id.toString(),
            title: kbForm.title,
            content: kbForm.content,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          setKnowledgeItems([...knowledgeItems, newItem]);
        }
      }
      
      setKbForm({ title: '', content: '' });
      setShowKbModal(false);
    } catch (err) {
      console.error('Error saving knowledge item:', err);
      setError(err instanceof Error ? err.message : 'Failed to save knowledge item');
    } finally {
      setSavingKb(false);
    }
  };

  const handleDeleteKnowledgeItem = async (id: string) => {
    const isEditMode = !!editingAgent && !createdAgentId;
    const agentId = createdAgentId || (editingAgent?.agentId || editingAgent?.id);
    
    if (!agentId) {
      alert('Agent ID is missing');
      return;
    }
    
    if (!confirm('Are you sure you want to delete this knowledge item?')) {
      return;
    }
    
    try {
      const token = localStorage.getItem('firebaseToken');
      // Include agentId as query parameter for ownership validation
      const response = await fetch(`${API_BASE_URL}/qdrant/documents/${id}?agentId=${encodeURIComponent(agentId)}`, {
        method: 'DELETE',
        headers: {
          'Authorization': token ? `Bearer ${token}` : '',
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        if (response.status === 403) {
          throw new Error('You do not have permission to delete this knowledge item');
        } else if (response.status === 404) {
          throw new Error('Knowledge item not found');
        }
        throw new Error('Failed to delete knowledge item');
      }

      // Refresh the list from server for edit mode to ensure accuracy
      if (isEditMode && agentId) {
        const items = await fetchKnowledgeItems(agentId);
        setEditKnowledgeItems(items);
      } else {
        setKnowledgeItems(knowledgeItems.filter(item => item.id !== id));
      }
    } catch (err) {
      console.error('Error deleting knowledge item:', err);
      setError(err instanceof Error ? err.message : 'Failed to delete knowledge item');
    }
  };

  // ===== Product Catalog Handlers (legacy - commented out, kept for reference) =====
  /*
  // Step 3: Product Catalog
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFiles(e.target.files);
    }
  };

  const handleFiles = async (files: FileList) => {
    // Determine if we're in create or edit mode
    const agentId = createdAgentId || (editingAgent?.agentId || editingAgent?.id);
    const isEditMode = !!editingAgent && !createdAgentId;

    if (!agentId) {
      alert('Agent ID is missing');
      return;
    }

    for (const file of Array.from(files)) {
      const reader = new FileReader();
      
      reader.onload = async (e) => {
        const content = e.target?.result as string;
        
        try {
          const token = localStorage.getItem('firebaseToken');
          const response = await fetch(`${API_BASE_URL}/product-catalog`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': token ? `Bearer ${token}` : '',
            },
            body: JSON.stringify({
              agentId: agentId,
              name: file.name,
              originalName: file.name,
              type: file.type || 'application/octet-stream',
              size: file.size,
              content: content,
            }),
          });

          if (!response.ok) {
            throw new Error('Failed to upload file');
          }

          const fileData = await response.json();
          const newFile: CatalogFile = {
            id: fileData.fileId,
            name: fileData.name,
            originalName: fileData.originalName,
            type: fileData.type,
            size: fileData.size,
            content: fileData.content,
            uploadedAt: fileData.uploadedAt,
            lastModified: fileData.lastModified,
          };
          
          // Add to appropriate state
          if (isEditMode) {
            setEditCatalogFiles([...editCatalogFiles, newFile]);
          } else {
            setCatalogFiles([...catalogFiles, newFile]);
          }
        } catch (err) {
          console.error('Error uploading file:', err);
          setError(err instanceof Error ? err.message : 'Failed to upload file');
        }
      };
      
      if (file.type.startsWith('text/') || file.type === 'application/json' || file.name.endsWith('.csv')) {
        reader.readAsText(file);
      } else {
        reader.readAsDataURL(file);
      }
    }
  };

  const handleEditCatalogFile = (file: CatalogFile) => {
    setEditingCatalogFile(file);
    setCatalogEditForm({ 
      name: file.name, 
      content: file.content || '' 
    });
    setShowCatalogEditModal(true);
  };

  const handleUpdateCatalogFile = async () => {
    // Determine if we're in create or edit mode
    const agentId = createdAgentId || (editingAgent?.agentId || editingAgent?.id);
    const isEditMode = !!editingAgent && !createdAgentId;

    if (!agentId || !editingCatalogFile) return;

    if (!catalogEditForm.name.trim()) {
      alert('File name is required');
      return;
    }

    try {
      const token = localStorage.getItem('firebaseToken');
      const response = await fetch(`${API_BASE_URL}/product-catalog/${agentId}/${editingCatalogFile.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : '',
        },
        body: JSON.stringify({
          name: catalogEditForm.name,
          content: catalogEditForm.content,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to update file');
      }

      const updatedFile = await response.json();
      
      // Update appropriate state
      if (isEditMode) {
        setEditCatalogFiles(editCatalogFiles.map(file => 
          file.id === editingCatalogFile.id 
            ? { ...file, ...updatedFile }
            : file
        ));
      } else {
        setCatalogFiles(catalogFiles.map(file => 
          file.id === editingCatalogFile.id 
            ? { ...file, ...updatedFile }
            : file
        ));
      }
      
      setShowCatalogEditModal(false);
      setEditingCatalogFile(null);
      setCatalogEditForm({ name: '', content: '' });
    } catch (err) {
      console.error('Error updating file:', err);
      setError(err instanceof Error ? err.message : 'Failed to update file');
    }
  };

  const handleDeleteCatalogFile = async (fileId: string) => {
    // Determine if we're in create or edit mode
    const agentId = createdAgentId || (editingAgent?.agentId || editingAgent?.id);
    const isEditMode = !!editingAgent && !createdAgentId;

    if (!agentId) return;

    try {
      const token = localStorage.getItem('firebaseToken');
      const response = await fetch(`${API_BASE_URL}/product-catalog/${agentId}/${fileId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': token ? `Bearer ${token}` : '',
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to delete file');
      }

      // Update appropriate state
      if (isEditMode) {
        setEditCatalogFiles(editCatalogFiles.filter(file => file.id !== fileId));
      } else {
        setCatalogFiles(catalogFiles.filter(file => file.id !== fileId));
      }
    } catch (err) {
      console.error('Error deleting file:', err);
      setError(err instanceof Error ? err.message : 'Failed to delete file');
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };
  */

  const handleLaunchAgent = (agent: Agent) => {
    const agentId = agent.agentId || agent.id;
    if (agentId && onNavigateToPlayground) {
      onNavigateToPlayground(agentId);
    }
  };

  const handleSettingsClick = (agent: Agent) => {
    // Open edit modal instead of navigating to config page
    handleEditClick(agent);
  };

  // Fetch knowledge base items for an agent
  const fetchKnowledgeItems = async (agentId: string) => {
    try {
      const token = localStorage.getItem('firebaseToken');
      // Use backend filtering with agentId query parameter for efficient server-side filtering
      const response = await fetch(`${API_BASE_URL}/qdrant/documents/all?agentId=${encodeURIComponent(agentId)}`, {
        headers: {
          'Authorization': token ? `Bearer ${token}` : '',
          'Content-Type': 'application/json',
        },
      });
      if (!response.ok) {
        throw new Error('Failed to fetch knowledge items');
      }
      const data = await response.json();
      
      // Backend already filters by agentId, so no client-side filtering needed
      // Convert to KnowledgeItem format
      const items: KnowledgeItem[] = (data.points || [])
        .map((point: any) => ({
          id: point.id.toString(),
          title: point.payload.title || '',
          content: point.payload.description || '',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }));
      
      return items;
    } catch (err) {
      console.error('Error fetching knowledge items:', err);
      return [];
    }
  };

  // Fetch product catalog files for an agent (legacy - commented out, kept for reference)
  /*
  const fetchCatalogFiles = async (agentId: string) => {
    try {
      const token = localStorage.getItem('firebaseToken');
      const response = await fetch(`${API_BASE_URL}/product-catalog/${agentId}`, {
        headers: {
          'Authorization': token ? `Bearer ${token}` : '',
          'Content-Type': 'application/json',
        },
      });
      if (!response.ok) {
        // If 404, agent has no catalog files yet
        if (response.status === 404) {
          return [];
        }
        throw new Error('Failed to fetch catalog files');
      }
      const data = await response.json();
      
      // Convert to CatalogFile format
      const files: CatalogFile[] = (data.files || data || []).map((file: any) => ({
        id: file.fileId || file.id,
        name: file.name,
        originalName: file.originalName || file.name,
        type: file.type || 'application/octet-stream',
        size: file.size || 0,
        content: file.content || '',
        uploadedAt: file.uploadedAt || new Date().toISOString(),
        lastModified: file.lastModified || file.uploadedAt || new Date().toISOString(),
      }));
      
      return files;
    } catch (err) {
      console.error('Error fetching catalog files:', err);
      return [];
    }
  };
  */

  const handleEditClick = async (agent: Agent) => {
    const agentId = agent.agentId || agent.id;
    if (!agentId) {
      alert('Agent ID is missing');
      return;
    }

    setEditingAgent(agent);
    setFormData({
      name: agent.name,
      description: agent.description,
      language: agent.language || 'en-IN',
      voice: agent.voice || 'en-IN-Chirp3-HD-Sulafat',
      speed: agent.speed || 1.0,
      temperature: agent.temperature || 0.0,
      basePrompt: agent.basePrompt || '',
      greeting: agent.greeting || '',
      guardrails: agent.guardrails || '',
      companyName: agent.companyName || '',
      companyProfile: agent.companyProfile || '',
    });
    
    setEditCurrentStep(1);
    setShowEditModal(true);
    setIsEditModalFullscreen(false); // Reset fullscreen state when opening modal
    
    // Fetch existing knowledge base items
    setLoadingEditData(true);
    try {
      const kbItems = await fetchKnowledgeItems(agentId);
      setEditKnowledgeItems(kbItems);
    } catch (err) {
      console.error('Error loading edit data:', err);
      setError('Failed to load agent data');
    } finally {
      setLoadingEditData(false);
    }
  };

  const handleUpdateAgent = async (options?: { goToKnowledge?: boolean }) => {
    if (!editingAgent) return;
    const agentId = editingAgent.agentId || editingAgent.id;
    if (!agentId) return;

    // For developers/sales, validate name and description
    // For regular users, only validate basic config fields
    if (canManageAgents) {
      if (!formData.name.trim() || !formData.description.trim()) {
        alert('Please fill in all required fields');
        return;
      }
    }

    setUpdating(true);
    setError(null);
    try {
      const token = localStorage.getItem('firebaseToken');
      
      // For regular users, only send basic configuration (Language, Voice, Speed, Temperature)
      // For developers, send full configuration
      // For sales, send only Company Name and Company Profile (plus basic config)
      const payload = canManageAgents ? (isDeveloper ? {
        name: formData.name,
        description: formData.description,
        language: formData.language,
        voice: formData.voice,
        speed: formData.speed,
        temperature: formData.temperature,
        basePrompt: formData.basePrompt,
        greeting: formData.greeting,
        guardrails: formData.guardrails,
        companyName: formData.companyName,
        companyProfile: formData.companyProfile,
      } : {
        // Admin can only edit Company Name and Company Profile, plus basic config
        language: formData.language,
        voice: formData.voice,
        speed: formData.speed,
        temperature: formData.temperature,
        companyName: formData.companyName,
        companyProfile: formData.companyProfile,
      }) : {
        language: formData.language,
        voice: formData.voice,
        speed: formData.speed,
        temperature: formData.temperature,
      };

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
        throw new Error(errorData.detail || 'Failed to update agent');
      }

      await fetchAgents(); // Refresh agents list
      if (options?.goToKnowledge) {
        setEditCurrentStep(2);
      } else {
        setShowEditModal(false);
        setEditingAgent(null);
        if (returnSectionAfterSave && onReturnAfterSave) {
          onReturnAfterSave();
        }
      }
    } catch (err) {
      console.error('Error updating agent:', err);
      setError(err instanceof Error ? err.message : 'Failed to update agent');
    } finally {
      setUpdating(false);
    }
  };

  const handleDeleteClick = (agent: Agent) => {
    setDeletingAgent(agent);
    setShowDeleteModal(true);
  };

  const handleDeleteAgent = async () => {
    if (!deletingAgent) return;
    const agentId = deletingAgent.agentId || deletingAgent.id;
    if (!agentId) return;

    setDeleting(true);
    setError(null);
    try {
      const token = localStorage.getItem('firebaseToken');
      const response = await fetch(`${API_BASE_URL}/agents/${agentId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': token ? `Bearer ${token}` : '',
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || 'Failed to delete agent');
      }

      await fetchAgents(); // Refresh agents list
      setShowDeleteModal(false);
      setDeletingAgent(null);
    } catch (err) {
      console.error('Error deleting agent:', err);
      setError(err instanceof Error ? err.message : 'Failed to delete agent');
    } finally {
      setDeleting(false);
    }
  };

  const resetFormData = () => {
    setFormData({
      name: '',
      description: '',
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
    setKnowledgeItems([]);
    setKbForm({ title: '', content: '' });
    setError(null);
  };

  const resetModal = () => {
    setShowCreateModal(false);
    setCurrentStep(1);
    setCreatedAgentId(null);
    setCreatedAgent(null);
    resetFormData();
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-6">
            {/* Agent Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Agent Name *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Acmevoice Support"
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Description *
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Describe the agent's purpose and capabilities"
                rows={3}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
              />
            </div>

            {/* Configuration Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              {/* Language Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <Globe className="w-4 h-4 inline mr-2" />
                  Language
                </label>
                <select
                  value={formData.language}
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
                  value={formData.voice}
                  onChange={(e) => {
                    const newVoice = e.target.value;
                    let newLanguage = formData.language;
                    if (newVoice.startsWith('ar-')) {
                      newLanguage = 'ar-XA';
                    } else if (newVoice.startsWith('ja-')) {
                      newLanguage = 'ja-JP';
                    } else if (newVoice.startsWith('en-')) {
                      newLanguage = 'en-IN';
                    }
                    setFormData({ ...formData, voice: newVoice, language: newLanguage });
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
                  value={formData.speed}
                  onChange={(e) => setFormData({ ...formData, speed: parseFloat(e.target.value) })}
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
                    value={formData.temperature}
                    onChange={(e) => setFormData({ ...formData, temperature: parseFloat(e.target.value) })}
                    className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
                  />
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>Deterministic (0)</span>
                    <span>Creative (0.5)</span>
                    <span>More Creative (1)</span>
                  </div>
                  <div className="text-center">
                    <span className="text-sm font-medium text-gray-700">
                      Temperature: {formData.temperature}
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

            {/* Company Information */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Building2 className="w-4 h-4 inline mr-2" />
                Company Name
              </label>
              <p className="text-sm text-gray-600 mb-3">
                The name of the company this agent represents
              </p>
              <input
                type="text"
                value={formData.companyName}
                onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent"
                placeholder="Enter company name..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Building2 className="w-4 h-4 inline mr-2" />
                Company Profile
              </label>
              <p className="text-sm text-gray-600 mb-3">
                Description of the company, its services, and values
              </p>
              <textarea
                value={formData.companyProfile}
                onChange={(e) => setFormData({ ...formData, companyProfile: e.target.value })}
                rows={4}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent resize-none"
                placeholder="Enter company profile..."
              />
            </div>

            {/* Base Prompt */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Base Prompt
              </label>
              <p className="text-sm text-gray-600 mb-3">
                Define how your AI agent should behave and respond to customers
              </p>
              <textarea
                value={formData.basePrompt}
                onChange={(e) => setFormData({ ...formData, basePrompt: e.target.value })}
                rows={6}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Enter the base prompt for your AI agent..."
              />
            </div>

            {/* Greeting */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <MessageCircle className="w-4 h-4 inline mr-2" />
                Greeting Message
              </label>
              <p className="text-sm text-gray-600 mb-3">
                The initial message your AI agent will say when answering calls
              </p>
              <textarea
                value={formData.greeting}
                onChange={(e) => setFormData({ ...formData, greeting: e.target.value })}
                rows={3}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent"
                placeholder="Enter the greeting message..."
              />
            </div>

            {/* Guardrails */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Shield className="w-4 h-4 inline mr-2" />
                Guardrails & Guidelines
              </label>
              <p className="text-sm text-gray-600 mb-3">
                Set boundaries and guidelines for what your AI agent should and shouldn't do
              </p>
              <textarea
                value={formData.guardrails}
                onChange={(e) => setFormData({ ...formData, guardrails: e.target.value })}
                rows={4}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent"
                placeholder="Enter guardrails and guidelines..."
              />
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-lg font-semibold text-gray-900">Knowledge Base</h4>
                <p className="text-sm text-gray-600">Add knowledge items for this agent</p>
              </div>
              <button
                onClick={() => setShowKbModal(true)}
                className="flex items-center space-x-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-900 transition-colors font-medium"
              >
                <Plus className="w-4 h-4" />
                <span>Add Item</span>
              </button>
            </div>

            {knowledgeItems.length === 0 ? (
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-8 text-center">
                <Brain className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">No knowledge items yet. Add your first item to get started.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {knowledgeItems.map((item) => (
                  <div key={item.id} className="border border-gray-200 rounded-lg p-4 flex items-start justify-between">
                    <div className="flex-1">
                      <h5 className="font-semibold text-gray-900 mb-2">{item.title}</h5>
                      <p className="text-gray-600 text-sm line-clamp-2">{item.content}</p>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <button
                        onClick={() => {
                          setKbForm({ title: item.title, content: item.content });
                          setEditingKbItemId(item.id);
                          setShowKbModal(true);
                        }}
                        className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                        title="Edit item"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteKnowledgeItem(item.id)}
                        className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                        title="Delete item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Knowledge Base Add Modal */}
            {showKbModal && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-2 sm:mx-0">
                  <div className="p-4 sm:p-6 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-0">
                    <h3 className="text-lg font-semibold text-gray-900">
                      {editingKbItemId ? 'Edit Knowledge Item' : 'Add Knowledge Item'}
                    </h3>
                    <button
                      onClick={() => {
                        setShowKbModal(false);
                        setEditingKbItemId(null);
                        setKbForm({ title: '', content: '' });
                      }}
                      className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="p-4 sm:p-6 space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Title *
                      </label>
                      <input
                        type="text"
                        value={kbForm.title}
                        onChange={(e) => setKbForm({ ...kbForm, title: e.target.value })}
                        placeholder="Enter title"
                        className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Content *
                      </label>
                      <textarea
                        value={kbForm.content}
                        onChange={(e) => setKbForm({ ...kbForm, content: e.target.value })}
                        placeholder="Enter content"
                        rows={6}
                        className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                      />
                    </div>
                  </div>
                  <div className="p-6 border-t border-gray-200 flex items-center justify-end space-x-3">
                    <button
                      onClick={() => {
                        setShowKbModal(false);
                        setEditingKbItemId(null);
                        setKbForm({ title: '', content: '' });
                      }}
                      className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleAddKnowledgeItem}
                      disabled={savingKb}
                      className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-900 transition-colors font-medium disabled:opacity-50"
                    >
                      {savingKb ? (editingKbItemId ? 'Updating...' : 'Adding...') : (editingKbItemId ? 'Update Item' : 'Add Item')}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );

      // Product Catalog step - COMMENTED OUT
      // case 3:
      //   return (
      //     <div className="space-y-6">
      //       <div>
      //         <h4 className="text-lg font-semibold text-gray-900 mb-2">Product Catalog</h4>
      //         <p className="text-sm text-gray-600">Upload product catalog files for this agent</p>
      //       </div>
      //       ... Product Catalog content commented out ...
      //     </div>
      //   );

      case 3:
        return (
          <div className="space-y-6">
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 sm:p-6 text-center">
              <CheckCircle className="w-16 h-16 text-green-600 mx-auto mb-4" />
              <h4 className="text-2xl font-bold text-gray-900 mb-2">Agent Created Successfully!</h4>
              <p className="text-gray-600">Your agent is ready to use</p>
            </div>

            {createdAgent && (
              <div className="bg-white border border-gray-200 rounded-lg p-4 sm:p-6">
                <h5 className="text-lg font-semibold text-gray-900 mb-4">Agent Details</h5>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium text-gray-700">Name:</span>
                    <p className="text-gray-600">{createdAgent.name}</p>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Description:</span>
                    <p className="text-gray-600">{createdAgent.description}</p>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Language:</span>
                    <p className="text-gray-600">{createdAgent.language}</p>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Voice:</span>
                    <p className="text-gray-600">{createdAgent.voice}</p>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Company:</span>
                    <p className="text-gray-600">{createdAgent.companyName || 'Not set'}</p>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Knowledge Items:</span>
                    <p className="text-gray-600">{knowledgeItems.length}</p>
                  </div>
                  {/* Catalog files section removed */}
                </div>
              </div>
            )}

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 sm:p-6">
              <div className="flex items-center space-x-3 mb-4">
                <Bot className="w-6 h-6 text-blue-600" />
                <h5 className="text-lg font-semibold text-gray-900">Playground</h5>
              </div>
              <p className="text-gray-600 text-sm mb-4">
                Your agent is now configured and ready to test. Click the button below to launch the playground and start testing your agent.
              </p>
              <button
                onClick={() => {
                  if (createdAgentId && onNavigateToPlayground) {
                    onNavigateToPlayground(createdAgentId);
                    resetModal();
                  }
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                Launch Playground
              </button>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  // Render edit modal step content
  const renderEditStepContent = () => {
    const currentKbItems = editKnowledgeItems;
  const isVisitor = user?.role === 'visitor' || user?.role === 'viewer';

    switch (editCurrentStep) {
      case 1:
        return (
          <div className="space-y-6">
            {/* Visitor Notice */}
            {isVisitor && (
              <div className="bg-orange-50 border-l-4 border-orange-400 p-4 mb-4">
                <div className="flex items-center">
                  <Settings className="w-5 h-5 text-orange-600 mr-3" />
                  <div>
                    <p className="text-sm font-medium text-orange-800">
                      Limited Configuration Access
                    </p>
                    <p className="text-xs text-orange-700 mt-0.5">
                      You can only adjust language, voice, speed, and temperature settings.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Agent Name - Only visible to developers and sales, read-only for sales */}
            {canManageAgents && (
              <div className="relative">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Agent Name *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    disabled={!isDeveloper && isSales}
                    placeholder="e.g., Acmevoice Support"
                    className={`w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                      !isDeveloper && isSales 
                        ? 'bg-gray-100 text-gray-900 cursor-not-allowed' 
                        : ''
                    }`}
                  />
                  {!isDeveloper && isSales && (
                    <div className="absolute inset-0 bg-gray-800 bg-opacity-10 rounded-lg pointer-events-none"></div>
                  )}
                </div>
              </div>
            )}

            {/* Description - Only visible to developers and sales, read-only for sales */}
            {canManageAgents && (
              <div className="relative">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description *
                </label>
                <div className="relative">
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    disabled={!isDeveloper && isSales}
                    placeholder="Describe the agent's purpose and capabilities"
                    rows={3}
                    className={`w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none ${
                      !isDeveloper && isSales 
                        ? 'bg-gray-100 text-gray-900 cursor-not-allowed' 
                        : ''
                    }`}
                  />
                  {!isDeveloper && isSales && (
                    <div className="absolute inset-0 bg-gray-800 bg-opacity-10 rounded-lg pointer-events-none"></div>
                  )}
                </div>
              </div>
            )}

            {/* Configuration Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              {/* Language Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <Globe className="w-4 h-4 inline mr-2" />
                  Language
                </label>
                <select
                  value={formData.language}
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
                  value={formData.voice}
                  onChange={(e) => {
                    const newVoice = e.target.value;
                    let newLanguage = formData.language;
                    if (newVoice.startsWith('ar-')) {
                      newLanguage = 'ar-XA';
                    } else if (newVoice.startsWith('ja-')) {
                      newLanguage = 'ja-JP';
                    } else if (newVoice.startsWith('en-')) {
                      newLanguage = 'en-IN';
                    }
                    setFormData({ ...formData, voice: newVoice, language: newLanguage });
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
                  value={formData.speed}
                  onChange={(e) => setFormData({ ...formData, speed: parseFloat(e.target.value) })}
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
                    value={formData.temperature}
                    onChange={(e) => setFormData({ ...formData, temperature: parseFloat(e.target.value) })}
                    className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
                  />
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>Deterministic (0)</span>
                    <span>Creative (0.5)</span>
                    <span>More Creative (1)</span>
                  </div>
                  <div className="text-center">
                    <span className="text-sm font-medium text-gray-700">
                      Temperature: {formData.temperature}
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

            {/* Advanced Configuration - Visible to developers and sales */}
            {canManageAgents && (
              <>
                {/* Company Information */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <Building2 className="w-4 h-4 inline mr-2" />
                    Company Name
                  </label>
                  <p className="text-sm text-gray-600 mb-3">
                    The name of the company this agent represents
                  </p>
                  <input
                    type="text"
                    value={formData.companyName}
                    onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent"
                    placeholder="Enter company name..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <Building2 className="w-4 h-4 inline mr-2" />
                    Company Profile
                  </label>
                  <p className="text-sm text-gray-600 mb-3">
                    Description of the company, its services, and values
                  </p>
                  <textarea
                    value={formData.companyProfile}
                    onChange={(e) => setFormData({ ...formData, companyProfile: e.target.value })}
                    rows={4}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent resize-none"
                    placeholder="Enter company profile..."
                  />
                </div>

                {/* Base Prompt - Read-only for sales */}
                <div className="relative">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Base Prompt
                  </label>
                  <p className="text-sm text-gray-600 mb-3">
                    Define how your AI agent should behave and respond to customers
                  </p>
                  <div className="relative">
                    <textarea
                      value={formData.basePrompt}
                      onChange={(e) => setFormData({ ...formData, basePrompt: e.target.value })}
                      disabled={!isDeveloper && isSales}
                      rows={6}
                      className={`w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none ${
                        !isDeveloper && isSales 
                          ? 'bg-gray-100 text-gray-900 cursor-not-allowed' 
                          : ''
                      }`}
                      placeholder="Enter the base prompt for your AI agent..."
                    />
                    {!isDeveloper && isSales && (
                      <div className="absolute inset-0 bg-gray-800 bg-opacity-10 rounded-lg pointer-events-none"></div>
                    )}
                  </div>
                </div>

                {/* Greeting - Read-only for sales */}
                <div className="relative">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <MessageCircle className="w-4 h-4 inline mr-2" />
                    Greeting Message
                  </label>
                  <p className="text-sm text-gray-600 mb-3">
                    The initial message your AI agent will say when answering calls
                  </p>
                  <div className="relative">
                    <textarea
                      value={formData.greeting}
                      onChange={(e) => setFormData({ ...formData, greeting: e.target.value })}
                      disabled={!isDeveloper && isSales}
                      rows={3}
                      className={`w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none ${
                        !isDeveloper && isSales 
                          ? 'bg-gray-100 text-gray-900 cursor-not-allowed' 
                          : ''
                      }`}
                      placeholder="Enter the greeting message..."
                    />
                    {!isDeveloper && isSales && (
                      <div className="absolute inset-0 bg-gray-800 bg-opacity-10 rounded-lg pointer-events-none"></div>
                    )}
                  </div>
                </div>

                {/* Guardrails - Read-only for sales */}
                <div className="relative">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <Shield className="w-4 h-4 inline mr-2" />
                    Guardrails & Guidelines
                  </label>
                  <p className="text-sm text-gray-600 mb-3">
                    Set boundaries and guidelines for what your AI agent should and shouldn't do
                  </p>
                  <div className="relative">
                    <textarea
                      value={formData.guardrails}
                      onChange={(e) => setFormData({ ...formData, guardrails: e.target.value })}
                      disabled={!isDeveloper && isSales}
                      rows={4}
                      className={`w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none ${
                        !isDeveloper && isSales 
                          ? 'bg-gray-100 text-gray-900 cursor-not-allowed' 
                          : ''
                      }`}
                      placeholder="Enter guardrails and guidelines..."
                    />
                    {!isDeveloper && isSales && (
                      <div className="absolute inset-0 bg-gray-800 bg-opacity-10 rounded-lg pointer-events-none"></div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-lg font-semibold text-gray-900">Knowledge Base</h4>
                <p className="text-sm text-gray-600">Manage knowledge items for this agent</p>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={async () => {
                    const agentId = editingAgent?.agentId || editingAgent?.id;
                    if (agentId) {
                      setLoadingEditData(true);
                      try {
                        const items = await fetchKnowledgeItems(agentId);
                        setEditKnowledgeItems(items);
                      } catch (err) {
                        console.error('Error refreshing knowledge base:', err);
                      } finally {
                        setLoadingEditData(false);
                      }
                    }
                  }}
                  className="flex items-center space-x-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
                  title="Refresh knowledge base"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Refresh</span>
                </button>
                <button
                  onClick={() => {
                    setEditingKbItemId(null);
                    setKbForm({ title: '', content: '' });
                    setShowKbModal(true);
                  }}
                  className="flex items-center space-x-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-900 transition-colors font-medium"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Item</span>
                </button>
              </div>
            </div>

            {loadingEditData ? (
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-8 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto mb-4"></div>
                <p className="text-gray-600">Loading knowledge base...</p>
              </div>
            ) : currentKbItems.length === 0 ? (
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-8 text-center">
                <Brain className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">No knowledge items yet. Add your first item to get started.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {currentKbItems.map((item: KnowledgeItem) => (
                  <div key={item.id} className="border border-gray-200 rounded-lg p-4 flex items-start justify-between">
                    <div className="flex-1">
                      <h5 className="font-semibold text-gray-900 mb-2">{item.title}</h5>
                      <p className="text-gray-600 text-sm line-clamp-2">{item.content}</p>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <button
                        onClick={() => {
                          setKbForm({ title: item.title, content: item.content });
                          setEditingKbItemId(item.id);
                          setShowKbModal(true);
                        }}
                        className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                        title="Edit item"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteKnowledgeItem(item.id)}
                        className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                        title="Delete item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );

      // Product Catalog step - COMMENTED OUT
      // case 3:
      //   return (
      //     <div className="space-y-6">
      //       <div>
      //         <h4 className="text-lg font-semibold text-gray-900 mb-2">Product Catalog</h4>
      //         <p className="text-sm text-gray-600">Manage product catalog files for this agent</p>
      //       </div>
      //       ... Product Catalog content commented out ...
      //     </div>
      //   );

      default:
        return null;
    }
  };

  if (loading && !renderOnlyModals) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading agents...</p>
        </div>
      </div>
    );
  }

  const filteredAgents = agents.filter((agent) => {
    const term = agentSearch.trim().toLowerCase();
    if (!term) return true;
    const nameMatch = agent.name?.toLowerCase().includes(term);
    const descMatch = agent.description?.toLowerCase().includes(term);
    return nameMatch || descMatch;
  });

  return (
    <div className="space-y-6">
      {!renderOnlyModals && (
        <>
          {/* Search + Create */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="w-full sm:max-w-md relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search agents by name or description"
                value={agentSearch}
                onChange={(e) => setAgentSearch(e.target.value)}
                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm sm:text-base focus:ring-2 focus:ring-gray-500 focus:border-transparent"
              />
            </div>
            <div className="flex flex-col items-end gap-1">
              {isDeveloper && (
                <button
                  onClick={() => {
                    resetFormData(); // Reset form data before opening create modal
                    setCurrentStep(1); // Reset to first step
                    setShowCreateModal(true);
                  }}
                  className="flex items-center space-x-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-900 transition-colors font-medium"
                >
                  <Plus className="w-5 h-5" />
                  <span>Create Agent</span>
                </button>
              )}
              <div className="text-base sm:text-lg font-semibold text-gray-700">
                Agents: {filteredAgents.length}
              </div>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-600 text-sm">{error}</p>
            </div>
          )}

          {/* Agents Grid */}
          {filteredAgents.length === 0 ? (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 sm:p-12 text-center">
              <p className="text-gray-600">No agents found. Try a different search or create a new agent.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {filteredAgents.map((agent) => {
                const agentId = agent.agentId || agent.id || '';
                return (
                  <div
                    key={agentId}
                    className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 sm:p-6 flex flex-col"
                  >
                    {/* Agent Header */}
                    <div className="flex items-start justify-between mb-4">
                      <h3 className="text-xl font-bold text-gray-900">{agent.name}</h3>
                      {/* Settings and Delete buttons */}
                      <div className="flex items-center space-x-1">
                        {/* Settings button - Visible to all users */}
                        <button
                          onClick={() => handleSettingsClick(agent)}
                          className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                          title="Agent Settings"
                        >
                          <Settings className="w-5 h-5" />
                        </button>
                        {/* Delete button - Only visible to developers */}
                        {isDeveloper && (
                          <button
                            onClick={() => handleDeleteClick(agent)}
                            className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                            title="Delete Agent"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Description */}
                    <p className="text-gray-600 text-sm mb-6 flex-grow">
                      {agent.description}
                    </p>

                    {/* Launch Button */}
                    <button
                      onClick={() => handleLaunchAgent(agent)}
                      className="w-full flex items-center justify-center space-x-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-900 transition-colors font-medium"
                    >
                      <span>Launch Agent</span>
                      <ExternalLink className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Multi-Step Create Agent Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[95vh] sm:max-h-[90vh] overflow-y-auto my-2 sm:my-8 mx-2 sm:mx-0">
            {/* Modal Header */}
            <div className="p-4 sm:p-6 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-0 sticky top-0 bg-white z-10">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Create New Agent</h3>
                <p className="text-sm text-gray-500 mt-1">
                  Step {currentStep} of 3: {
                    currentStep === 1 ? 'Configuration' :
                    currentStep === 2 ? 'Knowledge Base' :
                    'Playground'
                  }
                </p>
              </div>
              <button
                onClick={resetModal}
                className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Step Indicator */}
            <div className="p-4 sm:p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                {[1, 2, 3].map((step) => (
                  <div key={step} className="flex items-center flex-1">
                    <div className="flex flex-col items-center flex-1">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center font-medium ${
                          currentStep === step
                            ? 'bg-black text-white'
                            : currentStep > step
                            ? 'bg-green-500 text-white'
                            : 'bg-gray-200 text-gray-600'
                        }`}
                      >
                        {currentStep > step ? (
                          <CheckCircle className="w-6 h-6" />
                        ) : (
                          step
                        )}
                      </div>
                      <span className="text-xs text-gray-600 mt-2 text-center">
                        {
                          step === 1 ? 'Config' :
                          step === 2 ? 'Knowledge' :
                          'Playground'
                        }
                      </span>
                    </div>
                    {step < 3 && (
                      <div className={`flex-1 h-1 mx-2 ${
                        currentStep > step ? 'bg-green-500' : 'bg-gray-200'
                      }`} />
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Step Content */}
            <div className="p-4 sm:p-6">
              {renderStepContent()}
            </div>

            {/* Modal Footer */}
            <div className="p-4 sm:p-6 border-t border-gray-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-0 sticky bottom-0 bg-white">
              <button
                onClick={resetModal}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
              >
                Cancel
              </button>
              <div className="flex items-center space-x-3">
                {currentStep > 1 && (
                  <button
                    onClick={() => setCurrentStep(currentStep - 1)}
                    className="flex items-center space-x-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Previous</span>
                  </button>
                )}
                {currentStep === 1 && (
                  <button
                    onClick={handleCreateAgent}
                    disabled={!formData.name.trim() || !formData.description.trim()}
                    className="flex items-center space-x-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-900 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span>Save & Continue</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
                {currentStep === 2 && (
                  <button
                    onClick={() => {
                      setCurrentStep(3);
                      fetchAgents(); // Refresh agents list
                    }}
                    className="flex items-center space-x-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-900 transition-colors font-medium"
                  >
                    <span>Finish</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
                {currentStep === 3 && (
                  <button
                    onClick={() => {
                      if (createdAgentId && onNavigateToPlayground) {
                        onNavigateToPlayground(createdAgentId);
                        resetModal();
                      } else {
                        resetModal();
                      }
                    }}
                    className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-900 transition-colors font-medium"
                  >
                    Launch Playground
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Agent Modal */}
      {showEditModal && editingAgent && (
        <div className={`fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto ${isEditModalFullscreen ? 'p-0' : 'p-4'}`}>
          <div className={`bg-white shadow-xl overflow-y-auto ${isEditModalFullscreen ? 'w-full h-full rounded-none' : 'rounded-lg max-w-4xl w-full max-h-[90vh] my-8'}`}>
            {/* Modal Header */}
            <div className="p-4 sm:p-6 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-0 sticky top-0 bg-white z-10">
              <div className="flex items-center space-x-3">
                <Settings className="w-5 h-5 text-gray-600" />
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Edit Agent</h3>
                  <p className="text-sm text-gray-500 mt-1">
                    {canManageAgents ? (
                      <>Step {editCurrentStep} of 2: {
                        editCurrentStep === 1 ? 'Configuration' :
                        'Knowledge Base'
                      }</>
                    ) : (
                      'Configuration Settings'
                    )}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setIsEditModalFullscreen(!isEditModalFullscreen)}
                  className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                  title={isEditModalFullscreen ? 'Exit Fullscreen' : 'Expand to Fullscreen'}
                >
                  {isEditModalFullscreen ? (
                    <Minimize2 className="w-5 h-5" />
                  ) : (
                    <Maximize2 className="w-5 h-5" />
                  )}
                </button>
                <button
                  onClick={() => {
                    setShowEditModal(false);
                    setEditingAgent(null);
                    setEditCurrentStep(1);
                    setEditKnowledgeItems([]);
                    setIsEditModalFullscreen(false);
                    onClearReturnSection?.();
                  }}
                  className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Step Indicator - Only show steps 1 and 2 for developers and sales */}
            {canManageAgents ? (
              <div className="p-4 sm:p-6 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  {[1, 2].map((step) => (
                    <div key={step} className="flex items-center flex-1">
                      <div className="flex flex-col items-center flex-1 cursor-pointer" onClick={() => setEditCurrentStep(step)}>
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center font-medium transition-colors ${
                            editCurrentStep === step
                              ? 'bg-black text-white'
                              : editCurrentStep > step
                              ? 'bg-green-500 text-white'
                              : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
                          }`}
                        >
                          {editCurrentStep > step ? (
                            <CheckCircle className="w-6 h-6" />
                          ) : (
                            step
                          )}
                        </div>
                        <span className="text-xs text-gray-600 mt-2 text-center">
                          {
                            step === 1 ? 'Config' :
                            'Knowledge'
                          }
                        </span>
                      </div>
                      {step < 2 && (
                        <div 
                          className={`flex-1 h-1 mx-2 cursor-pointer transition-colors ${
                            editCurrentStep > step ? 'bg-green-500' : 'bg-gray-200'
                          }`}
                          onClick={() => {
                            // Allow clicking on the line to go to next step
                            if (editCurrentStep <= step) {
                              setEditCurrentStep(step + 1);
                            }
                          }}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              // For regular users, show a simple header instead of step indicator
              <div className="p-4 sm:p-6 border-b border-gray-200">
                <h4 className="text-lg font-semibold text-gray-900">Configuration</h4>
                <p className="text-sm text-gray-600 mt-1">Adjust language, voice, speed, and temperature settings</p>
              </div>
            )}

            {/* Step Content */}
            <div className={`p-6 ${isEditModalFullscreen ? 'max-w-7xl mx-auto' : ''}`}>
              {renderEditStepContent()}
            </div>

            {/* Modal Footer */}
            <div className="p-4 sm:p-6 border-t border-gray-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-0 sticky bottom-0 bg-white">
              <button
                onClick={() => {
                  setShowEditModal(false);
                  setEditingAgent(null);
                  setEditCurrentStep(1);
                  setEditKnowledgeItems([]);
                  setIsEditModalFullscreen(false);
                  onClearReturnSection?.();
                }}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
              >
                Cancel
              </button>
              <div className="flex items-center space-x-3">
                {editCurrentStep > 1 && (
                  <button
                    onClick={() => setEditCurrentStep(editCurrentStep - 1)}
                    className="flex items-center space-x-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Previous</span>
                  </button>
                )}
                {editCurrentStep === 1 && (
                  <>
                    <button
                      onClick={async () => {
                        // For developers/sales, validate name and description
                        // For regular users, no validation needed (only basic config)
                        if (canManageAgents) {
                          if (formData.name.trim() && formData.description.trim()) {
                            await handleUpdateAgent({ goToKnowledge: true });
                          }
                        } else {
                          await handleUpdateAgent();
                        }
                      }}
                      disabled={canManageAgents && (!formData.name.trim() || !formData.description.trim()) || updating}
                      className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {updating ? 'Saving...' : 'Save Changes'}
                    </button>
                    {/* Next button - Only show for developers and sales */}
                    {canManageAgents && (
                      <button
                        onClick={() => setEditCurrentStep(2)}
                        className="flex items-center space-x-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-900 transition-colors font-medium"
                      >
                        <span>Next: Knowledge Base</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    )}
                  </>
                )}
                {/* Step 2 - Only visible to developers and sales */}
                {canManageAgents && editCurrentStep === 2 && (
                  <button
                    onClick={() => {
                      setShowEditModal(false);
                      setEditingAgent(null);
                      setEditCurrentStep(1);
                      setEditKnowledgeItems([]);
                      setIsEditModalFullscreen(false);
                      onClearReturnSection?.();
                      fetchAgents(); // Refresh agents list
                    }}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
                  >
                    Done
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Knowledge Base Modal (used by both create and edit) */}
      {showKbModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">
                {editingKbItemId ? 'Edit Knowledge Item' : 'Add Knowledge Item'}
              </h3>
              <button
                onClick={() => {
                  setShowKbModal(false);
                  setEditingKbItemId(null);
                  setKbForm({ title: '', content: '' });
                }}
                className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Title *
                </label>
                <input
                  type="text"
                  value={kbForm.title}
                  onChange={(e) => setKbForm({ ...kbForm, title: e.target.value })}
                  placeholder="Enter title"
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Content *
                </label>
                <textarea
                  value={kbForm.content}
                  onChange={(e) => setKbForm({ ...kbForm, content: e.target.value })}
                  placeholder="Enter content"
                  rows={6}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                />
              </div>
            </div>
            <div className="p-6 border-t border-gray-200 flex items-center justify-end space-x-3">
              <button
                onClick={() => {
                  setShowKbModal(false);
                  setEditingKbItemId(null);
                  setKbForm({ title: '', content: '' });
                }}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleAddKnowledgeItem}
                disabled={savingKb}
                className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-900 transition-colors font-medium disabled:opacity-50"
              >
                {savingKb ? (editingKbItemId ? 'Updating...' : 'Adding...') : (editingKbItemId ? 'Update Item' : 'Add Item')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Catalog Edit Modal - COMMENTED OUT */}
      {/* {showCatalogEditModal && editingCatalogFile && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full">
            ... Product Catalog Edit Modal content commented out ...
          </div>
        </div>
      )} */}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && deletingAgent && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="p-4 sm:p-6 border-b border-gray-200">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Delete Agent</h3>
                  <p className="text-sm text-gray-600">This action cannot be undone</p>
                </div>
              </div>
            </div>
            <div className="p-4 sm:p-6">
              <p className="text-gray-700 mb-4">
                Are you sure you want to delete <strong>{deletingAgent.name}</strong>? This will permanently delete the agent and all its associated data including knowledge base items and product catalog files.
              </p>
            </div>
            <div className="p-6 border-t border-gray-200 flex items-center justify-end space-x-3">
              <button
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeletingAgent(null);
                }}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAgent}
                disabled={deleting}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {deleting ? 'Deleting...' : 'Delete Agent'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
