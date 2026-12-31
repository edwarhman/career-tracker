import React, { useEffect, useRef, useState } from 'react';

const isPdfFile = (file) => {
  if (!file) return false;
  const nameMatches = typeof file.name === 'string' && file.name.toLowerCase().endsWith('.pdf');
  const typeMatches = file.type === 'application/pdf';
  return nameMatches || typeMatches;
};

const TranscriptUploadModal = ({ isOpen, onClose, onFileSelect }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const fileInputRef = useRef(null);
  const dragDepthRef = useRef(0);

  useEffect(() => {
    if (!isOpen) {
      setIsDragging(false);
      setErrorMessage('');
      dragDepthRef.current = 0;
      return;
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const processFile = (file) => {
    if (!file) return;
    if (!isPdfFile(file)) {
      setErrorMessage('Solo se aceptan archivos en formato PDF (.pdf).');
      return;
    }
    setErrorMessage('');
    onFileSelect(file);
  };

  const handleFileInputChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    processFile(file);
  };

  const handleDragEnter = (event) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);

    const file = event.dataTransfer?.files?.[0];
    processFile(file);
  };

  const openFileExplorer = () => {
    fileInputRef.current?.click();
  };

  const handleBackdropClick = (event) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      className="modal-backdrop"
      onClick={handleBackdropClick}
      data-testid="transcript-modal-backdrop"
    >
      <div
        className="modal-card glass"
        role="dialog"
        aria-modal="true"
        aria-labelledby="transcript-modal-title"
        data-testid="transcript-modal"
      >
        <div className="modal-header">
          <div>
            <h2 id="transcript-modal-title">Subir Kardex UCV</h2>
            <p className="modal-subtitle">
              Analiza tu kardex en PDF para completar tu especialidad, materias aprobadas y electivas.
            </p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Cerrar modal"
            data-testid="transcript-modal-close"
          >
            ✕
          </button>
        </div>

        <div
          className={`dropzone ${isDragging ? 'dragging' : ''}`}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={openFileExplorer}
          data-testid="transcript-dropzone"
        >
          <div className="dropzone-icon" aria-hidden="true">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <path d="M12 18v-6" />
              <polyline points="9 15 12 12 15 15" />
            </svg>
          </div>

          <p className="dropzone-title">
            {isDragging
              ? 'Suelta tu kardex PDF aquí'
              : 'Arrastra y suelta tu kardex PDF aquí'}
          </p>
          <span className="dropzone-separator">o</span>

          <button
            type="button"
            className="dropzone-btn"
            onClick={(e) => {
              e.stopPropagation();
              openFileExplorer();
            }}
            data-testid="transcript-browse-btn"
          >
            Abrir explorador de archivos
          </button>

          <p className="dropzone-hint">
            Solo archivos PDF · Procesamiento 100% determinístico y local en tu navegador
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileInputChange}
            data-testid="transcript-file-input"
            hidden
          />
        </div>

        {errorMessage && (
          <p className="dropzone-error" role="alert" data-testid="transcript-modal-error">
            {errorMessage}
          </p>
        )}
      </div>
    </div>
  );
};

export default TranscriptUploadModal;
