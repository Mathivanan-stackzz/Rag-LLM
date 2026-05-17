"""
vector_store.py
Manages a persistent ChromaDB vector store with Google Gemini embeddings.
Compatible with ChromaDB >= 1.0 and langchain-chroma >= 0.2
"""

from typing import List, Dict, Any, Optional
import chromadb
from langchain_chroma import Chroma
from langchain_google_genai import GoogleGenerativeAIEmbeddings
from langchain_core.documents import Document

from config import GOOGLE_API_KEY, EMBEDDING_MODEL, CHROMA_DIR, TOP_K_RESULTS


# ── Singleton embedding model ──────────────────────────────────────────────
_embeddings: Optional[GoogleGenerativeAIEmbeddings] = None


def get_embeddings() -> GoogleGenerativeAIEmbeddings:
    global _embeddings
    if _embeddings is None:
        _embeddings = GoogleGenerativeAIEmbeddings(
            model=EMBEDDING_MODEL,
            google_api_key=GOOGLE_API_KEY,
        )
    return _embeddings


# ── Singleton Chroma client ────────────────────────────────────────────────
_chroma_client: Optional[chromadb.PersistentClient] = None


def get_chroma_client() -> chromadb.PersistentClient:
    global _chroma_client
    if _chroma_client is None:
        _chroma_client = chromadb.PersistentClient(path=CHROMA_DIR)
    return _chroma_client


COLLECTION_NAME = "rag_documents"


def get_vector_store() -> Chroma:
    """Return the LangChain Chroma wrapper backed by our persistent client."""
    return Chroma(
        client=get_chroma_client(),
        collection_name=COLLECTION_NAME,
        embedding_function=get_embeddings(),
    )


def add_documents(chunks: List[Document]) -> int:
    """Embed and store document chunks. Returns number of chunks stored."""
    vs = get_vector_store()
    vs.add_documents(chunks)
    return len(chunks)


def similarity_search(query: str, k: int = TOP_K_RESULTS) -> List[Document]:
    """Retrieve top-k relevant chunks for a query."""
    vs = get_vector_store()
    return vs.similarity_search(query, k=k)


def delete_document(filename: str) -> int:
    """
    Remove all chunks whose metadata 'source' matches the given filename.
    Returns the number of deleted chunks.
    """
    client = get_chroma_client()
    try:
        collection = client.get_collection(COLLECTION_NAME)
    except Exception:
        return 0

    # ChromaDB 1.x: use where filter in get()
    results = collection.get(where={"source": {"$eq": filename}})
    ids_to_delete = results.get("ids", [])

    if ids_to_delete:
        collection.delete(ids=ids_to_delete)

    return len(ids_to_delete)


def list_documents() -> List[Dict[str, Any]]:
    """
    Return a list of unique documents stored in the vector store,
    with their chunk count and file type metadata.
    """
    client = get_chroma_client()
    try:
        collection = client.get_collection(COLLECTION_NAME)
    except Exception:
        return []

    results = collection.get(include=["metadatas"])
    metadatas = results.get("metadatas", []) or []

    seen: Dict[str, Dict[str, Any]] = {}
    for meta in metadatas:
        if meta is None:
            continue
        src = meta.get("source", "unknown")
        if src not in seen:
            seen[src] = {
                "filename": src,
                "file_type": meta.get("file_type", "unknown"),
                "chunk_count": 0,
            }
        seen[src]["chunk_count"] += 1

    return list(seen.values())


def get_document_count() -> int:
    """Return total number of chunks in the store."""
    client = get_chroma_client()
    try:
        collection = client.get_collection(COLLECTION_NAME)
        return collection.count()
    except Exception:
        return 0
