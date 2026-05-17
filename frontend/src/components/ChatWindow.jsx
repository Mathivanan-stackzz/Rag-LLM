import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import SourceCard from './SourceCard';

export default function ChatWindow({ messages, isLoading }) {
  const bottomRef = useRef(null);
  const [expandedSources, setExpandedSources] = useState({});

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const toggleSources = (idx) => {
    setExpandedSources((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  if (messages.length === 0 && !isLoading) {
    return (
      <div className="welcome-screen">
        <div className="welcome-orb">🧠</div>
        <h1 className="welcome-title">Document Intelligence</h1>
        <p className="welcome-sub">
          Upload your documents and ask questions in natural language.
          Powered by Google Gemini and semantic search.
        </p>
        <div className="welcome-steps">
          <div className="step-chip">
            <span className="step-num">1</span>
            Upload PDF, DOCX, or TXT
          </div>
          <div className="step-chip">
            <span className="step-num">2</span>
            Ask any question
          </div>
          <div className="step-chip">
            <span className="step-num">3</span>
            Get grounded answers + sources
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="messages-container" id="messages-container">
      {messages.map((msg, idx) => (
        <div key={idx} className="message-group" id={`msg-group-${idx}`}>
          {/* User message */}
          <div className="message user" id={`msg-user-${idx}`}>
            <div className="avatar user-avatar">👤</div>
            <div className="bubble user-bubble">{msg.question}</div>
          </div>

          {/* AI message */}
          <div className="message ai" id={`msg-ai-${idx}`}>
            <div className="avatar ai-avatar">🤖</div>
            <div className="bubble ai-bubble">
              <ReactMarkdown>{msg.answer}</ReactMarkdown>

              {/* Source citations */}
              {msg.sources && msg.sources.length > 0 && (
                <div className="sources-section">
                  <div
                    className="sources-label"
                    style={{ cursor: 'pointer', userSelect: 'none' }}
                    onClick={() => toggleSources(idx)}
                    id={`sources-toggle-${idx}`}
                  >
                    <span>📚</span>
                    <span>
                      {msg.sources.length} Source{msg.sources.length !== 1 ? 's' : ''}
                    </span>
                    <span style={{ marginLeft: 'auto', fontSize: '14px' }}>
                      {expandedSources[idx] ? '▲' : '▼'}
                    </span>
                  </div>

                  {expandedSources[idx] && (
                    <div className="source-cards">
                      {msg.sources.map((src, si) => (
                        <SourceCard key={si} index={`${idx}-${si}`} {...src} />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      ))}

      {/* Typing indicator */}
      {isLoading && (
        <div className="message ai" id="msg-loading">
          <div className="avatar ai-avatar">🤖</div>
          <div className="bubble ai-bubble">
            <div className="typing-indicator">
              <div className="typing-dot" />
              <div className="typing-dot" />
              <div className="typing-dot" />
            </div>
          </div>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
