"""
main.py
FastAPI application — REST API for the RAG LLM system.

Endpoints:
  POST /upload          — Upload & ingest a document
  GET  /documents       — List all indexed documents
  DELETE /documents/{filename} — Remove a document
  POST /chat            — Ask a question
  GET  /health          — Health check
"""

import os
import shutil
import uuid
from typing import Optional

from fastapi import FastAPI, File, UploadFile, HTTPException, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from config import UPLOAD_DIR
import document_loader
import vector_store as vs
import rag_engine


# ── App ───────────────────────────────────────────────────────────────────
app = FastAPI(
    title="RAG LLM API",
    description="Retrieval-Augmented Generation API powered by Google Gemini",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Schemas ───────────────────────────────────────────────────────────────
class ChatRequest(BaseModel):
    question: str
    document_filter: Optional[str] = None  # restrict to one doc if set


class ChatResponse(BaseModel):
    answer: str
    sources: list


# ── Routes ────────────────────────────────────────────────────────────────

@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "total_chunks": vs.get_document_count(),
        "documents": len(vs.list_documents()),
    }


@app.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    """
    Upload a PDF, DOCX, or TXT file.
    The file is saved to disk, parsed into chunks, and embedded into ChromaDB.
    """
    allowed_extensions = {".pdf", ".docx", ".doc", ".txt"}
    ext = os.path.splitext(file.filename)[1].lower()

    if ext not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: PDF, DOCX, TXT",
        )

    # Save the file (use a unique prefix to avoid collisions)
    unique_name = f"{uuid.uuid4().hex[:8]}_{file.filename}"
    file_path = os.path.join(UPLOAD_DIR, unique_name)

    try:
        with open(file_path, "wb") as f:
            shutil.copyfileobj(file.file, f)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save file: {e}")

    # Parse and embed
    try:
        chunks = document_loader.load_and_chunk(file_path)
        if not chunks:
            raise HTTPException(
                status_code=422, detail="No text could be extracted from the file."
            )

        # Override source metadata to use the original filename for display
        for chunk in chunks:
            chunk.metadata["source"] = file.filename
            chunk.metadata["stored_path"] = file_path

        stored = vs.add_documents(chunks)

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ingestion failed: {e}")

    return {
        "message": "Document uploaded and indexed successfully.",
        "filename": file.filename,
        "chunks_indexed": stored,
        "file_type": ext.lstrip("."),
    }


@app.get("/documents")
def list_documents():
    """Return all indexed documents with chunk counts."""
    docs = vs.list_documents()
    return {"documents": docs, "total": len(docs)}


@app.delete("/documents/{filename}")
def delete_document(filename: str):
    """Remove a document and all its chunks from the vector store."""
    deleted = vs.delete_document(filename)
    if deleted == 0:
        raise HTTPException(
            status_code=404,
            detail=f"No document found with filename '{filename}'",
        )
    return {
        "message": f"Deleted '{filename}' ({deleted} chunks removed).",
        "filename": filename,
        "chunks_deleted": deleted,
    }


@app.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest):
    """
    Answer a question using the RAG pipeline.
    Optionally filter retrieval to a single document.
    """
    if not request.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    if vs.get_document_count() == 0:
        raise HTTPException(
            status_code=422,
            detail="No documents indexed yet. Please upload a document first.",
        )

    try:
        result = rag_engine.answer_question(
            question=request.question,
            session_filter=request.document_filter,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"RAG pipeline error: {e}")

    return ChatResponse(answer=result["answer"], sources=result["sources"])
