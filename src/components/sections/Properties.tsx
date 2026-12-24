import React, { useState, useRef } from 'react';
import { Upload, File, Trash2, Download, FileText, Image, FileSpreadsheet, Eye, X } from 'lucide-react';
import { CatalogFile } from '../../types';

export default function Properties() {
  const [catalogFiles, setCatalogFiles] = useState<CatalogFile[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewFile, setPreviewFile] = useState<CatalogFile | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      handleFiles(e.target.files);
    }
  };

  const handleFiles = (files: FileList) => {
    Array.from(files).forEach(file => {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        const content = e.target?.result as string;
        const newFile: CatalogFile = {
          id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
          name: file.name,
          originalName: file.name,
          type: file.type || 'application/octet-stream',
          size: file.size,
          content: content,
          uploadedAt: new Date().toISOString(),
          lastModified: new Date(file.lastModified).toISOString(),
        };
        
        setCatalogFiles(prev => [...prev, newFile]);
      };
      
      // Read file based on type
      if (file.type.startsWith('text/') || file.type === 'application/json' || file.name.endsWith('.csv')) {
        reader.readAsText(file);
      } else {
        reader.readAsDataURL(file);
      }
    });
  };

  const onButtonClick = () => {
    fileInputRef.current?.click();
  };

  const deleteFile = (id: string) => {
    setCatalogFiles(prev => prev.filter(file => file.id !== id));
  };

  const downloadFile = (file: CatalogFile) => {
    const element = document.createElement('a');
    const fileBlob = new Blob([file.content || ''], { type: file.type });
    element.href = URL.createObjectURL(fileBlob);
    element.download = file.originalName;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const handlePreviewFile = (file: CatalogFile) => {
    setPreviewFile(file);
    setShowPreviewModal(true);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getFileIcon = (type: string) => {
    if (type.startsWith('image/')) return Image;
    if (type.includes('spreadsheet') || type.includes('csv') || type.includes('excel')) return FileSpreadsheet;
    if (type.startsWith('text/') || type.includes('json')) return FileText;
    return File;
  };

  const canPreview = (file: CatalogFile) => {
    return file.type.startsWith('text/') || 
           file.type.startsWith('image/') || 
           file.type === 'application/json' ||
           file.name.endsWith('.csv');
  };

  const renderPreviewContent = (file: CatalogFile) => {
    if (file.type.startsWith('image/')) {
      return <img src={file.content} alt={file.name} className="max-w-full max-h-96 object-contain" />;
    } else if (file.type.startsWith('text/') || file.type === 'application/json' || file.name.endsWith('.csv')) {
      return (
        <pre className="bg-gray-50 p-4 rounded-lg overflow-auto max-h-96 text-sm">
          {file.content?.replace(/^data:.*,/, '') || 'No content available'}
        </pre>
      );
    }
    return <p className="text-gray-600">Preview not available for this file type.</p>;
  };

  return (
    <div className="max-w-6xl space-y-6">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
              <Upload className="w-6 h-6 text-gray-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Product Catalog</h3>
              <p className="text-sm text-gray-600">Upload files for your AI agent to reference about products and services</p>
            </div>
          </div>
          <div className="text-sm text-gray-500">
            {catalogFiles.length} file{catalogFiles.length !== 1 ? 's' : ''} uploaded
          </div>
        </div>

        {/* File Upload Area */}
        <div
          className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
            dragActive 
              ? 'border-blue-400 bg-blue-50' 
              : 'border-gray-300 hover:border-gray-400'
          }`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleChange}
            accept=".txt,.csv,.json,.pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.gif"
            className="hidden"
          />
          
          <div className="space-y-4">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto">
              <Upload className="w-8 h-8 text-gray-400" />
            </div>
            <div>
              <h4 className="text-lg font-medium text-gray-900 mb-2">
                Drop files here or click to upload
              </h4>
              <p className="text-gray-600 mb-4">
                Support for CSV, JSON, TXT, PDF, DOC, XLS, and image files
              </p>
              <button
                onClick={onButtonClick}
                className="px-6 py-3 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors font-medium"
              >
                Choose Files
              </button>
            </div>
          </div>
        </div>

        {/* Uploaded Files List */}
        {catalogFiles.length > 0 && (
          <div className="mt-8">
            <h4 className="text-lg font-medium text-gray-900 mb-4">Uploaded Files</h4>
            <div className="space-y-3">
              {catalogFiles.map((file) => {
                const FileIcon = getFileIcon(file.type);
                return (
                  <div key={file.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center border border-gray-200">
                        <FileIcon className="w-5 h-5 text-gray-600" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{file.name}</p>
                        <p className="text-sm text-gray-600">
                          {formatFileSize(file.size)} • Uploaded {new Date(file.uploadedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      {canPreview(file) && (
                        <button
                          onClick={() => handlePreviewFile(file)}
                          className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                          title="Preview file"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => downloadFile(file)}
                        className="p-2 text-gray-400 hover:text-green-600 transition-colors"
                        title="Download file"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => deleteFile(file.id)}
                        className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                        title="Delete file"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Usage Instructions */}
        <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <h5 className="font-medium text-blue-900 mb-2">How to use Product Catalog</h5>
          <ul className="text-sm text-blue-800 space-y-1">
            <li>• Upload product catalogs, price lists, and service descriptions</li>
            <li>• Supported formats: CSV, JSON, TXT, PDF, DOC, XLS, and images</li>
            <li>• Your AI agent will reference these files during customer calls</li>
            <li>• Keep files updated to ensure accurate information</li>
          </ul>
        </div>
      </div>

      {/* Preview Modal */}
      {showPreviewModal && previewFile && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] flex flex-col">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                  {React.createElement(getFileIcon(previewFile.type), { className: "w-6 h-6 text-gray-600" })}
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">{previewFile.name}</h3>
                  <p className="text-sm text-gray-600">
                    {formatFileSize(previewFile.size)} • {previewFile.type}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowPreviewModal(false)}
                className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 overflow-auto flex-1 min-h-0">
              {renderPreviewContent(previewFile)}
            </div>

            <div className="p-6 border-t border-gray-200 flex items-center justify-end space-x-3 flex-shrink-0">
              <button
                onClick={() => downloadFile(previewFile)}
                className="flex items-center space-x-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download</span>
              </button>
              <button
                onClick={() => setShowPreviewModal(false)}
                className="px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}