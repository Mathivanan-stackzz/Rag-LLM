import React, { useCallback, useState } from 'react';
import axios from 'axios';

const FILE_TYPE_ICONS = {
  pdf: '📄',
  docx: '📝',
  doc: '📝',
  txt: '📃',
};

const FILE_ACCEPT = '.pdf,.docx,.doc,.txt';

export default function FileUpload({ onUploadSuccess, onToast }) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const handleFile = useCallback(async (file) => {
    if (!file) return;

    const ext = file.name.split('.').pop().toLowerCase();
    if (!['pdf', 'docx', 'doc', 'txt'].includes(ext)) {
      onToast(`Unsupported file type: .${ext}`, 'error');
      return;
    }

    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const { data } = await axios.post('/api/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      onToast(`✓ "${data.filename}" indexed (${data.chunks_indexed} chunks)`, 'success');
      onUploadSuccess();
    } catch (err) {
      const msg = err.response?.data?.detail || 'Upload failed. Please try again.';
      onToast(msg, 'error');
    } finally {
      setIsUploading(false);
    }
  }, [onUploadSuccess, onToast]);

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleFile(file);
  }, [handleFile]);

  const onInputChange = (e) => handleFile(e.target.files?.[0]);

  return (
    <div style={{ padding: '0 0 4px' }}>
      <label
        id="upload-zone"
        className={`upload-zone ${isDragging ? 'drag-over' : ''} ${isUploading ? 'uploading' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        style={{ display: 'block' }}
      >
        <input
          type="file"
          accept={FILE_ACCEPT}
          className="hidden"
          onChange={onInputChange}
          disabled={isUploading}
          id="file-input"
        />
        <span className="upload-icon">
          {isUploading ? '⏳' : isDragging ? '📂' : '☁️'}
        </span>
        <div className="upload-text">
          {isUploading ? 'Uploading & indexing…' : 'Drop a file or click to browse'}
        </div>
        <div className="upload-hint">PDF · DOCX · TXT</div>
      </label>

      {isUploading && (
        <div className="upload-progress">
          <div className="upload-progress-bar" />
        </div>
      )}
    </div>
  );
}
