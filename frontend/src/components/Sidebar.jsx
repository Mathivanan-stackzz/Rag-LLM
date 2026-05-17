import React from 'react';
import axios from 'axios';

const FILE_ICONS = {
  pdf:  { icon: '📄', cls: 'pdf' },
  docx: { icon: '📝', cls: 'docx' },
  doc:  { icon: '📝', cls: 'docx' },
  txt:  { icon: '📃', cls: 'txt' },
};

export default function Sidebar({
  documents,
  activeDoc,
  onSelectDoc,
  onDocDeleted,
  onToast,
}) {
  const handleDelete = async (e, filename) => {
    e.stopPropagation();
    try {
      await axios.delete(`/api/documents/${encodeURIComponent(filename)}`);
      onToast(`"${filename}" removed`, 'info');
      onDocDeleted(filename);
    } catch (err) {
      onToast(err.response?.data?.detail || 'Delete failed', 'error');
    }
  };

  return (
    <div className="doc-list">
      {documents.length === 0 ? (
        <div className="doc-list-empty">
          <div style={{ fontSize: '32px', marginBottom: '10px' }}>🗂️</div>
          No documents yet.
          <br />Upload one above to get started.
        </div>
      ) : (
        documents.map((doc) => {
          const ext = doc.file_type || doc.filename?.split('.').pop() || 'txt';
          const { icon, cls } = FILE_ICONS[ext] || { icon: '📄', cls: 'txt' };
          const isActive = activeDoc === doc.filename;

          return (
            <div
              key={doc.filename}
              id={`doc-${doc.filename.replace(/\W/g, '_')}`}
              className={`doc-item ${isActive ? 'active' : ''}`}
              onClick={() => onSelectDoc(isActive ? null : doc.filename)}
              title={isActive ? 'Click to deselect (search all docs)' : `Filter to: ${doc.filename}`}
            >
              <div className={`doc-icon ${cls}`}>{icon}</div>
              <div className="doc-info">
                <div className="doc-name">{doc.filename}</div>
                <div className="doc-meta">
                  {doc.chunk_count} chunk{doc.chunk_count !== 1 ? 's' : ''} · .{ext.toUpperCase()}
                </div>
              </div>
              <button
                className="doc-delete"
                onClick={(e) => handleDelete(e, doc.filename)}
                title="Remove document"
                aria-label={`Delete ${doc.filename}`}
              >
                ×
              </button>
            </div>
          );
        })
      )}
    </div>
  );
}
