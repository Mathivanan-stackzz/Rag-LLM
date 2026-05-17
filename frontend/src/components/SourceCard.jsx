import React from 'react';

const FILE_ICON = { pdf: '📄', docx: '📝', doc: '📝', txt: '📃' };

export default function SourceCard({ source, page, file_type, content, index }) {
  const icon = FILE_ICON[file_type] || '📄';

  return (
    <div
      className="source-card"
      id={`source-card-${index}`}
      title={`Source: ${source}, Page ${page}`}
    >
      <div className="source-card-header">
        <span className="source-filename">
          {icon} {source}
        </span>
        <span className="source-page">p. {page}</span>
      </div>
      {content && (
        <p className="source-snippet">"{content.trim()}"</p>
      )}
    </div>
  );
}
