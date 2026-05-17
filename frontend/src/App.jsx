import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import FileUpload from './components/FileUpload';
import Sidebar from './components/Sidebar';
import ChatWindow from './components/ChatWindow';

// ── Toast hook ─────────────────────────────────────────────────────────────
function useToast() {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'info') => {
    const id = Date.now();
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  return { toasts, addToast };
}

// ── Toast icons ────────────────────────────────────────────────────────────
const TOAST_ICONS = { success: '✅', error: '❌', info: 'ℹ️' };

// ── Main App ───────────────────────────────────────────────────────────────
export default function App() {
  const [documents, setDocuments]   = useState([]);
  const [messages, setMessages]     = useState([]);
  const [activeDoc, setActiveDoc]   = useState(null);
  const [question, setQuestion]     = useState('');
  const [isLoading, setIsLoading]   = useState(false);
  const [totalChunks, setTotalChunks] = useState(0);
  const textareaRef = useRef(null);
  const { toasts, addToast } = useToast();

  // ── Fetch document list ──────────────────────────────────────────────────
  const fetchDocuments = useCallback(async () => {
    try {
      const [docsRes, healthRes] = await Promise.all([
        axios.get('/api/documents'),
        axios.get('/api/health'),
      ]);
      setDocuments(docsRes.data.documents || []);
      setTotalChunks(healthRes.data.total_chunks || 0);
    } catch (_) {
      // Silently handle if backend isn't up yet
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  // ── Auto-resize textarea ─────────────────────────────────────────────────
  const handleQuestionChange = (e) => {
    setQuestion(e.target.value);
    const el = textareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = Math.min(el.scrollHeight, 120) + 'px';
    }
  };

  // ── Send question ────────────────────────────────────────────────────────
  const handleSend = useCallback(async () => {
    const q = question.trim();
    if (!q || isLoading) return;

    if (documents.length === 0) {
      addToast('Please upload a document first!', 'error');
      return;
    }

    setQuestion('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    setIsLoading(true);

    try {
      const { data } = await axios.post('/api/chat', {
        question: q,
        document_filter: activeDoc || null,
      });

      setMessages((prev) => [
        ...prev,
        { question: q, answer: data.answer, sources: data.sources },
      ]);
    } catch (err) {
      const detail = err.response?.data?.detail || 'Something went wrong. Please try again.';
      addToast(detail, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [question, isLoading, documents, activeDoc, addToast]);

  // ── Keyboard shortcut ────────────────────────────────────────────────────
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // ── Doc deleted ──────────────────────────────────────────────────────────
  const handleDocDeleted = useCallback((filename) => {
    setDocuments((prev) => prev.filter((d) => d.filename !== filename));
    if (activeDoc === filename) setActiveDoc(null);
    fetchDocuments();
  }, [activeDoc, fetchDocuments]);

  return (
    <>
      {/* ── Header ── */}
      <header className="header">
        <div className="header-logo">
          <div className="logo-icon">🧠</div>
          <div>
            <div className="logo-text">RAG LLM</div>
            <div className="logo-subtitle">Document Intelligence</div>
          </div>
        </div>

        <div className="header-stats">
          <div className="stat-badge">
            <span className="dot" />
            {documents.length} doc{documents.length !== 1 ? 's' : ''}
          </div>
          <div className="stat-badge">
            🔷 {totalChunks.toLocaleString()} chunks
          </div>
          <div className="stat-badge" style={{ color: '#8b85ff' }}>
            ✨ Gemini 1.5 Flash
          </div>
        </div>
      </header>

      {/* ── Body ── */}
      <div className="app-body">

        {/* ── Sidebar ── */}
        <aside className="sidebar">
          <div className="sidebar-header">
            <span className="sidebar-title">Documents</span>
            <span className="doc-count-badge">{documents.length}</span>
          </div>

          <FileUpload
            onUploadSuccess={fetchDocuments}
            onToast={addToast}
          />

          {/* Active filter pill */}
          {activeDoc && (
            <div className="filter-pill">
              <span>🔍 Filtering: {activeDoc}</span>
              <button className="filter-clear" onClick={() => setActiveDoc(null)} title="Clear filter">×</button>
            </div>
          )}

          <Sidebar
            documents={documents}
            activeDoc={activeDoc}
            onSelectDoc={setActiveDoc}
            onDocDeleted={handleDocDeleted}
            onToast={addToast}
          />
        </aside>

        {/* ── Chat Area ── */}
        <main className="chat-area">
          <ChatWindow messages={messages} isLoading={isLoading} />

          {/* ── Input ── */}
          <div className="input-area">
            {activeDoc && (
              <div style={{
                fontSize: '12px',
                color: 'var(--accent-2)',
                marginBottom: '8px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}>
                🔍 Searching only in <strong>{activeDoc}</strong>
                <button
                  onClick={() => setActiveDoc(null)}
                  style={{
                    background: 'none', border: 'none', color: 'var(--text-muted)',
                    cursor: 'pointer', fontSize: '14px', padding: '0 2px',
                  }}
                >×</button>
              </div>
            )}

            <div className="input-wrapper">
              <textarea
                ref={textareaRef}
                id="chat-input"
                className="chat-input"
                placeholder={
                  documents.length === 0
                    ? 'Upload a document to start asking questions…'
                    : activeDoc
                    ? `Ask about "${activeDoc}"…`
                    : 'Ask anything about your documents…'
                }
                value={question}
                onChange={handleQuestionChange}
                onKeyDown={handleKeyDown}
                rows={1}
                disabled={isLoading}
              />
              <button
                id="send-btn"
                className="send-btn"
                onClick={handleSend}
                disabled={!question.trim() || isLoading || documents.length === 0}
                title="Send (Enter)"
              >
                {isLoading ? '⏳' : '➤'}
              </button>
            </div>
            <div className="input-hint">
              Press <kbd style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '4px', padding: '1px 5px', fontSize: '10px' }}>Enter</kbd> to send · <kbd style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '4px', padding: '1px 5px', fontSize: '10px' }}>Shift+Enter</kbd> for new line
            </div>
          </div>
        </main>
      </div>

      {/* ── Toast Notifications ── */}
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            <span>{TOAST_ICONS[t.type]}</span>
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </>
  );
}
