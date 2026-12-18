export type DocumentStatus = 'indexed' | 'pending' | 'error';

export interface RagDocumentSummary {
  id: string;
  title: string;
  sourceType: 'markdown' | 'text' | 'pdf' | 'json' | 'csv' | 'sample';
  charCount: number;
  chunkCount: number;
  indexedChunkCount: number;
  chunkSize: number;
  chunkOverlap: number;
  embeddingDimensions: number | null;
  status: DocumentStatus;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RagChunkPreview {
  id: string;
  documentId: string;
  documentTitle: string;
  chunkIndex: number;
  text: string;
  charCount: number;
  startOffset: number;
  endOffset: number;
  hasEmbedding: boolean;
  embeddingDimensions: number | null;
  embeddingPreview: number[];
}

export interface RetrievedSource {
  citationNumber: number;
  chunkId: string;
  documentId: string;
  documentTitle: string;
  chunkIndex: number;
  text: string;
  similarity: number;
  startOffset: number;
  endOffset: number;
}

export interface RagQueryConfig {
  topK: number;
  minSimilarity: number;
  thinkingLevel: 'low' | 'medium' | 'high';
  chunkSize: number;
  chunkOverlap: number;
}

export interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: RetrievedSource[];
  metrics?: {
    retrievalMs: number;
    generationMs?: number;
    totalMs?: number;
    chunksScanned: number;
    chunksMatched: number;
  };
  error?: string;
  isStreaming?: boolean;
  createdAt: string;
}
