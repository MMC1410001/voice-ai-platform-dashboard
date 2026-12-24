import React, { useState, useEffect, useRef } from 'react';
import { Brain, Plus, Edit, Trash2, Save, X, Upload, Link, FileText, Loader2, RefreshCw, AlertTriangle } from 'lucide-react';
import { KnowledgeItem } from '../../types';

interface QdrantPoint {
  id: number;
  payload: {
    title: string;
    description: string;
  };
}

interface QdrantResponse {
  points: QdrantPoint[];
}

export default function KnowledgeBase() {
  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [modalType, setModalType] = useState<'add' | 'edit'>('add');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [inputType, setInputType] = useState<'text' | 'file' | 'url'>('text');
  const [editForm, setEditForm] = useState<Partial<KnowledgeItem>>({});
  const [fileProcessing, setFileProcessing] = useState(false);
  const pdfToTextModule = useRef<((file: File) => Promise<string>) | null>(null);

  // Load knowledge base from API
  const loadKnowledgeBase = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('https://api.example.com/api/qdrant/documents/all');
      if (!response.ok) {
        throw new Error('Failed to load knowledge base');
      }
      const data: QdrantResponse = await response.json();
      
      // Convert Qdrant points to KnowledgeItem format
      const knowledgeItems: KnowledgeItem[] = data.points.map(point => ({
        id: point.id.toString(),
        title: point.payload.title,
        content: point.payload.description,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }));
      
      setItems(knowledgeItems);
    } catch (error) {
      console.error('Error loading knowledge base:', error);
      setError(error instanceof Error ? error.message : 'Failed to load knowledge base');
    } finally {
      setLoading(false);
    }
  };

  // Load data on component mount
  useEffect(() => {
    loadKnowledgeBase();
  }, []);

  const openAddModal = () => {
    setModalType('add');
    setShowModal(true);
    setInputType('text');
    setEditForm({ title: '', content: '' });
  };

  const openEditModal = (item: KnowledgeItem) => {
    setModalType('edit');
    setEditingId(item.id);
    setShowModal(true);
    setInputType('text');
    setEditForm(item);
  };

  const closeModal = () => {
    setShowModal(false);
    setModalType('add');
    setEditingId(null);
    setInputType('text');
    setEditForm({});
    setError(null);
  };

  const openDeleteModal = (id: string) => {
    setDeleteItemId(id);
    setShowDeleteModal(true);
  };

  const closeDeleteModal = () => {
    setDeleteItemId(null);
    setShowDeleteModal(false);
  };

  const getPdfToText = async () => {
    if (pdfToTextModule.current) {
      return pdfToTextModule.current;
    }

    // Load the PDF parser only when needed so the initial bundle stays small
    const mod = await import('react-pdftotext');
    const fn = mod.default || (mod as unknown as (file: File) => Promise<string>);
    pdfToTextModule.current = fn;
    return fn;
  };

  const extractTextFromPDF = async (file: File): Promise<string> => {
    try {
      const pdfToText = await getPdfToText();
      const text = await pdfToText(file);
      
      if (!text.trim()) {
        throw new Error('No text content found in PDF');
      }
      
      return text.trim();
    } catch (error) {
      console.error('PDF extraction error:', error);
      throw new Error('Failed to extract text from PDF');
    }
  };

  const saveItem = async () => {
    if (!editForm.title || !editForm.content) {
      setError('Title and content are required');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const payload = {
        title: editForm.title,
        description: editForm.content,
      };

      if (modalType === 'add') {
        // Send POST request to add new item
        const response = await fetch('https://api.example.com/api/qdrant/documents', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          throw new Error('Failed to add knowledge item');
        }
      } else if (modalType === 'edit' && editingId) {
        // Send PUT request to update existing item
        const response = await fetch(`https://api.example.com/api/qdrant/documents/${editingId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          throw new Error('Failed to update knowledge item');
        }
      }
      
      // Reload the knowledge base to get the updated list
      await loadKnowledgeBase();
      closeModal();
    } catch (error) {
      console.error('Error saving knowledge item:', error);
      setError(error instanceof Error ? error.message : 'Failed to save knowledge item');
    } finally {
      setSaving(false);
    }
  };

  const deleteItem = async () => {
    if (!deleteItemId) return;

    setSaving(true);
    setError(null);

    try {
      const response = await fetch(`https://api.example.com/api/qdrant/documents/${deleteItemId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete knowledge item');
      }

      // Reload the knowledge base to get the updated list
      await loadKnowledgeBase();
      closeDeleteModal();
    } catch (error) {
      console.error('Error deleting knowledge item:', error);
      setError(error instanceof Error ? error.message : 'Failed to delete knowledge item');
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setFileProcessing(true);
    setError(null);

    try {
      let content = '';
      
      if (file.type === 'application/pdf') {
        // Extract text from PDF
        content = await extractTextFromPDF(file);
      } else {
        // For text files, read the content directly
        content = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve(e.target?.result as string);
          reader.onerror = () => reject(new Error('Failed to read file'));
          reader.readAsText(file);
        });
      }

      setEditForm(prev => ({ 
        ...prev, 
        title: prev.title || file.name.replace(/\.[^/.]+$/, ''), // Remove file extension
        content: content 
      }));
    } catch (error) {
      console.error('Error processing file:', error);
      setError(error instanceof Error ? error.message : 'Failed to process file');
    } finally {
      setFileProcessing(false);
    }
  };

  const handleUrlFetch = async () => {
    const url = editForm.content || '';
    if (!url) {
      setError('Please enter a valid URL');
      return;
    }

    setFileProcessing(true);
    setError(null);

    try {
      // In a real implementation, you'd fetch the URL content server-side
      // For now, we'll create a placeholder
      const urlContent = `Content fetched from: ${url}\n\nNote: URL content extraction would be processed server-side in a production environment. The actual webpage content would be extracted and returned here.`;
      
      setEditForm(prev => ({ 
        ...prev, 
        title: prev.title || `Content from ${new URL(url).hostname}`,
        content: urlContent
      }));
    } catch (error) {
      console.error('Error fetching URL:', error);
      setError('Failed to fetch URL content');
    } finally {
      setFileProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl">
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <Loader2 className="w-8 h-8 text-gray-600 animate-spin mx-auto mb-4" />
              <p className="text-gray-600">Loading knowledge base...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
              <Brain className="w-6 h-6 text-gray-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Knowledge Base</h3>
              <p className="text-sm text-gray-600">Manage information your AI agent can reference during calls</p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={loadKnowledgeBase}
              disabled={loading}
              className="flex items-center space-x-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              onClick={openAddModal}
              className="flex items-center space-x-2 px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Item</span>
            </button>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-600 text-sm">{error}</p>
          </div>
        )}

        {/* Knowledge Items */}
        <div className="space-y-4">
          {items.length === 0 ? (
            <div className="text-center py-12">
              <Brain className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Knowledge Items</h3>
              <p className="text-gray-600 mb-4">Start building your AI agent's knowledge base</p>
              <button
                onClick={openAddModal}
                className="flex items-center space-x-2 px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors mx-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Add First Item</span>
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="border border-gray-200 rounded-lg p-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-semibold text-gray-900">{item.title}</h4>
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => openEditModal(item)}
                        className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
                        title="Edit item"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openDeleteModal(item.id)}
                        className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                        title="Delete item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-gray-600 leading-relaxed">{item.content}</p>
                  <p className="text-xs text-gray-400 mt-2">
                    ID: {item.id}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900">
                {modalType === 'add' ? 'Add New Knowledge Item' : 'Edit Knowledge Item'}
              </h3>
            </div>

            <div className="p-6 overflow-y-auto flex-1 min-h-0">
              {/* Input Type Selection */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-3">Input Type</label>
                <div className="flex space-x-4">
                  <button
                    onClick={() => setInputType('text')}
                    className={`flex items-center space-x-2 px-4 py-2 rounded-lg border transition-colors ${
                      inputType === 'text' 
                        ? 'bg-gray-100 border-gray-300 text-gray-900' 
                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <FileText className="w-4 h-4" />
                    <span>Text</span>
                  </button>
                  <button
                    onClick={() => setInputType('file')}
                    className={`flex items-center space-x-2 px-4 py-2 rounded-lg border transition-colors ${
                      inputType === 'file' 
                        ? 'bg-gray-100 border-gray-300 text-gray-900' 
                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <Upload className="w-4 h-4" />
                    <span>File Upload</span>
                  </button>
                  <button
                    onClick={() => setInputType('url')}
                    className={`flex items-center space-x-2 px-4 py-2 rounded-lg border transition-colors ${
                      inputType === 'url' 
                        ? 'bg-gray-100 border-gray-300 text-gray-900' 
                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <Link className="w-4 h-4" />
                    <span>URL</span>
                  </button>
                </div>
              </div>

              {/* Title Input */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Title</label>
                <input
                  type="text"
                  placeholder="Enter title"
                  value={editForm.title || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, title: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent"
                />
              </div>

              {/* Content Input based on type */}
              {inputType === 'text' && (
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Content</label>
                  <textarea
                    placeholder="Enter content"
                    value={editForm.content || ''}
                    onChange={(e) => setEditForm(prev => ({ ...prev, content: e.target.value }))}
                    rows={6}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent"
                  />
                </div>
              )}

              {inputType === 'file' && (
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Upload File</label>
                  <input
                    type="file"
                    accept=".txt,.md,.doc,.docx,.pdf"
                    onChange={handleFileUpload}
                    disabled={fileProcessing}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent disabled:opacity-50"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Supported formats: TXT, MD, DOC, DOCX, PDF
                  </p>
                  
                  {fileProcessing && (
                    <div className="mt-3 flex items-center space-x-2 text-sm text-blue-600">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Processing file...</span>
                    </div>
                  )}
                  
                  {editForm.content && !fileProcessing && (
                    <div className="mt-3">
                      <label className="block text-sm font-medium text-gray-700 mb-2">Extracted Content</label>
                      <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg max-h-32 overflow-y-auto">
                        <pre className="text-sm text-gray-700 whitespace-pre-wrap">{editForm.content}</pre>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {inputType === 'url' && (
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">URL</label>
                  <div className="flex space-x-2">
                    <input
                      type="url"
                      placeholder="Enter URL"
                      value={editForm.content || ''}
                      onChange={(e) => setEditForm(prev => ({ ...prev, content: e.target.value }))}
                      className="flex-1 p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent"
                    />
                    <button
                      onClick={handleUrlFetch}
                      disabled={fileProcessing}
                      className="px-4 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50"
                    >
                      {fileProcessing ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        'Fetch'
                      )}
                    </button>
                  </div>
                  
                  {editForm.content && inputType === 'url' && !editForm.content.startsWith('http') && (
                    <div className="mt-3">
                      <label className="block text-sm font-medium text-gray-700 mb-2">Fetched Content</label>
                      <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg max-h-32 overflow-y-auto">
                        <pre className="text-sm text-gray-700 whitespace-pre-wrap">{editForm.content}</pre>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Error in modal */}
              {error && (
                <div className="mb-4 bg-red-50 border border-red-200 rounded-lg p-3">
                  <p className="text-red-600 text-sm">{error}</p>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-gray-200 flex items-center justify-end space-x-3 flex-shrink-0">
              <button
                onClick={closeModal}
                disabled={saving || fileProcessing}
                className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={saveItem}
                disabled={saving || fileProcessing || !editForm.title || !editForm.content}
                className="flex items-center space-x-2 px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Confirm Delete</h3>
                  <p className="text-sm text-gray-600">This action cannot be undone</p>
                </div>
              </div>
              
              <p className="text-gray-700 mb-6">
                Are you sure you want to delete this knowledge base item? This will permanently remove it from your AI agent's knowledge.
              </p>

              <div className="flex items-center justify-end space-x-3">
                <button
                  onClick={closeDeleteModal}
                  disabled={saving}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={deleteItem}
                  disabled={saving}
                  className="flex items-center space-x-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      <span>Delete</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
