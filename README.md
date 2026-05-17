# 🧠 RAG LLM — Document Intelligence

A full-stack Retrieval-Augmented Generation (RAG) application powered by **Google Gemini** and **ChromaDB**. Upload documents and ask natural language questions — answers are grounded in your content with source citations.

## ✨ Features

- **Multi-format support** — PDF, DOCX, DOC, TXT
- **Persistent vector store** — ChromaDB stores embeddings locally
- **Per-document filtering** — restrict queries to one document
- **Source citations** — see which chunk answered your question
- **Beautiful dark UI** — glassmorphism, animations, responsive layout

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React + Vite |
| Backend | FastAPI (Python) |
| RAG Framework | LangChain |
| Vector DB | ChromaDB |
| LLM | Google Gemini 1.5 Flash |
| Embeddings | Google text-embedding-004 |

## 🚀 Quick Start

### 1. Clone & Configure

```bash
# Copy env file and add your Gemini API key
cp backend/.env.example backend/.env
# Edit backend/.env → set GOOGLE_API_KEY=your_key_here
```

Get a free Gemini API key at: https://aistudio.google.com/app/apikey

### 2. Start the Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 3. Start the Frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

## 📁 Project Structure

```
RAG/
├── backend/
│   ├── main.py              # FastAPI server
│   ├── rag_engine.py        # LangChain RAG pipeline
│   ├── document_loader.py   # PDF/DOCX/TXT parsing
│   ├── vector_store.py      # ChromaDB wrapper
│   ├── config.py            # Settings
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── App.jsx
│       └── components/
│           ├── ChatWindow.jsx
│           ├── FileUpload.jsx
│           ├── Sidebar.jsx
│           └── SourceCard.jsx
├── uploads/                 # Uploaded files (auto-created)
└── chroma_db/               # Vector store (auto-created)
```

## 🔌 API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Server status + stats |
| `POST` | `/upload` | Upload & index a document |
| `GET` | `/documents` | List all indexed documents |
| `DELETE` | `/documents/{filename}` | Remove a document |
| `POST` | `/chat` | Ask a question (RAG) |
