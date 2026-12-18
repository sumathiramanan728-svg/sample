import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { SAMPLE_DOCUMENTS } from './sampleCorpus.ts';
import type {
  DocumentStatus,
  RagChunkPreview,
  RagDocumentSummary,
  RetrievedSource,
} from '../src/types/rag.ts';

interface StoredDocument {
  id: string;
  title: string;
  sourceType: 'markdown' | 'text' | 'pdf' | 'json' | 'csv' | 'sample';
  rawText: string;
  charCount: number;
  chunkSize: number;
  chunkOverlap: number;
  status: DocumentStatus;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

interface StoredChunk {
  id: string;
  documentId: string;
  documentTitle: string;
  chunkIndex: number;
  text: string;
  startOffset: number;
  endOffset: number;
  embedding: number[] | null;
}

interface RagStoreData {
  documents: StoredDocument[];
  chunks: StoredChunk[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'rag-store.json');

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function formatGeminiError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
    return 'Gemini API authentication failed. Please verify GEMINI_API_KEY in Settings > Secrets.';
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return 'Gemini API rate limit or quota reached. Please wait a moment and try again.';
  }
  return message;
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('ECONNRESET') ||
        msg.includes('fetch failed');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      const delayMs = 400 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

export function chunkText(
  text: string,
  chunkSize = 800,
  chunkOverlap = 150
): Array<{ text: string; startOffset: number; endOffset: number }> {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const safeSize = Math.max(200, Math.min(4000, chunkSize));
  const safeOverlap = Math.max(0, Math.min(Math.floor(safeSize * 0.45), chunkOverlap));

  const chunks: Array<{ text: string; startOffset: number; endOffset: number }> = [];
  let cursor = 0;

  while (cursor < normalized.length) {
    let end = Math.min(cursor + safeSize, normalized.length);

    if (end < normalized.length) {
      const windowStart = Math.max(cursor + Math.floor(safeSize * 0.55), cursor);
      const slice = normalized.slice(windowStart, end);

      const paragraphBreak = slice.lastIndexOf('\n\n');
      const lineBreak = slice.lastIndexOf('\n');
      const sentenceBreak = Math.max(
        slice.lastIndexOf('. '),
        slice.lastIndexOf('? '),
        slice.lastIndexOf('! ')
      );
      const spaceBreak = slice.lastIndexOf(' ');

      if (paragraphBreak !== -1) {
        end = windowStart + paragraphBreak + 2;
      } else if (sentenceBreak !== -1) {
        end = windowStart + sentenceBreak + 2;
      } else if (lineBreak !== -1) {
        end = windowStart + lineBreak + 1;
      } else if (spaceBreak !== -1) {
        end = windowStart + spaceBreak + 1;
      }
    }

    const chunkBody = normalized.slice(cursor, end).trim();
    if (chunkBody.length > 0) {
      chunks.push({
        text: chunkBody,
        startOffset: cursor,
        endOffset: end,
      });
    }

    if (end >= normalized.length) {
      break;
    }

    const nextCursor = end - safeOverlap;
    cursor = nextCursor > cursor ? nextCursor : end;
  }

  return chunks;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export async function embedText(text: string): Promise<number[]> {
  const ai = createGeminiClient();
  const result = await withRetry(() =>
    ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: text,
    })
  );
  const values = result.embeddings?.[0]?.values;
  if (!values || values.length === 0) {
    throw new Error('Embedding model returned an empty vector.');
  }
  return values;
}

export async function embedTextsBatch(texts: string[], concurrency = 4): Promise<number[][]> {
  const results: number[][] = new Array(texts.length);
  let index = 0;

  async function worker() {
    while (index < texts.length) {
      const current = index++;
      results[current] = await embedText(texts[current]);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, texts.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

export async function extractPdfTextWithGemini(base64Data: string): Promise<string> {
  const ai = createGeminiClient();
  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: [
        {
          type: 'document',
          mime_type: 'application/pdf',
          data: base64Data,
        },
        {
          type: 'text',
          text: 'Extract all readable text from this PDF document accurately, preserving headings, paragraphs, lists, and tables as clean Markdown. Output only the extracted document content.',
        },
      ],
      generation_config: { thinking_level: 'low' },
      store: false,
    })
  );
  const extracted = interaction.output_text?.trim();
  if (!extracted) {
    throw new Error('No readable text could be extracted from the uploaded PDF.');
  }
  return extracted;
}

class RagStore {
  private data: RagStoreData = { documents: [], chunks: [] };

  constructor() {
    this.loadFromDisk();
  }

  private loadFromDisk() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, 'utf-8');
        const parsed = JSON.parse(raw) as RagStoreData;
        if (Array.isArray(parsed.documents) && Array.isArray(parsed.chunks)) {
          this.data = parsed;
          return;
        }
      }
    } catch {
      // Fall back to seeding fresh store if store file is missing or unreadable
    }

    // Seed initial sample corpus as unembedded chunks ready to index on first query or manual index
    this.seedInitialDocumentsWithoutApi();
  }

  private saveToDisk() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data), 'utf-8');
    fs.renameSync(tmpPath, STORE_PATH);
  }

  private seedInitialDocumentsWithoutApi() {
    const now = new Date().toISOString();
    const docs: StoredDocument[] = [];
    const chunks: StoredChunk[] = [];

    for (const sample of SAMPLE_DOCUMENTS) {
      const docId = crypto.randomUUID();
      const split = chunkText(sample.content, 800, 150);
      docs.push({
        id: docId,
        title: sample.title,
        sourceType: sample.sourceType,
        rawText: sample.content,
        charCount: sample.content.length,
        chunkSize: 800,
        chunkOverlap: 150,
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      });

      split.forEach((c, idx) => {
        chunks.push({
          id: crypto.randomUUID(),
          documentId: docId,
          documentTitle: sample.title,
          chunkIndex: idx,
          text: c.text,
          startOffset: c.startOffset,
          endOffset: c.endOffset,
          embedding: null,
        });
      });
    }

    this.data = { documents: docs, chunks };
    this.saveToDisk();
  }

  getDocumentSummaries(): RagDocumentSummary[] {
    return this.data.documents.map((doc) => {
      const docChunks = this.data.chunks.filter((c) => c.documentId === doc.id);
      const indexedChunks = docChunks.filter((c) => Array.isArray(c.embedding) && c.embedding.length > 0);
      const firstDim = indexedChunks[0]?.embedding?.length ?? null;
      return {
        id: doc.id,
        title: doc.title,
        sourceType: doc.sourceType,
        charCount: doc.charCount,
        chunkCount: docChunks.length,
        indexedChunkCount: indexedChunks.length,
        chunkSize: doc.chunkSize,
        chunkOverlap: doc.chunkOverlap,
        embeddingDimensions: firstDim,
        status:
          doc.status === 'error'
            ? 'error'
            : docChunks.length > 0 && indexedChunks.length === docChunks.length
              ? 'indexed'
              : 'pending',
        errorMessage: doc.errorMessage,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
      };
    });
  }

  getChunkPreviews(documentId?: string): RagChunkPreview[] {
    const filtered = documentId
      ? this.data.chunks.filter((c) => c.documentId === documentId)
      : this.data.chunks;

    return filtered.map((c) => ({
      id: c.id,
      documentId: c.documentId,
      documentTitle: c.documentTitle,
      chunkIndex: c.chunkIndex,
      text: c.text,
      charCount: c.text.length,
      startOffset: c.startOffset,
      endOffset: c.endOffset,
      hasEmbedding: Array.isArray(c.embedding) && c.embedding.length > 0,
      embeddingDimensions: c.embedding?.length ?? null,
      embeddingPreview: c.embedding ? c.embedding.slice(0, 8) : [],
    }));
  }

  async ensureAllPendingEmbedded(): Promise<number> {
    const pendingChunks = this.data.chunks.filter(
      (c) => !Array.isArray(c.embedding) || c.embedding.length === 0
    );
    if (pendingChunks.length === 0) return 0;

    const vectors = await embedTextsBatch(
      pendingChunks.map((c) => c.text),
      4
    );

    const affectedDocIds = new Set<string>();
    pendingChunks.forEach((chunk, idx) => {
      chunk.embedding = vectors[idx];
      affectedDocIds.add(chunk.documentId);
    });

    const now = new Date().toISOString();
    for (const doc of this.data.documents) {
      if (affectedDocIds.has(doc.id)) {
        doc.status = 'indexed';
        doc.errorMessage = undefined;
        doc.updatedAt = now;
      }
    }

    this.saveToDisk();
    return pendingChunks.length;
  }

  async ingestDocument(params: {
    title: string;
    sourceType: 'markdown' | 'text' | 'pdf' | 'json' | 'csv' | 'sample';
    text?: string;
    pdfBase64?: string;
    chunkSize?: number;
    chunkOverlap?: number;
  }): Promise<RagDocumentSummary> {
    const chunkSize = params.chunkSize ?? 800;
    const chunkOverlap = params.chunkOverlap ?? 150;

    let rawText = params.text?.trim() ?? '';
    if (params.sourceType === 'pdf' && params.pdfBase64) {
      rawText = await extractPdfTextWithGemini(params.pdfBase64);
    }

    if (!rawText) {
      throw new Error('Document content cannot be empty.');
    }

    const splitChunks = chunkText(rawText, chunkSize, chunkOverlap);
    if (splitChunks.length === 0) {
      throw new Error('Document produced zero text chunks.');
    }

    const embeddings = await embedTextsBatch(
      splitChunks.map((c) => c.text),
      4
    );

    const docId = crypto.randomUUID();
    const now = new Date().toISOString();

    const newDoc: StoredDocument = {
      id: docId,
      title: params.title.trim() || 'Untitled Document',
      sourceType: params.sourceType,
      rawText,
      charCount: rawText.length,
      chunkSize,
      chunkOverlap,
      status: 'indexed',
      createdAt: now,
      updatedAt: now,
    };

    const newChunks: StoredChunk[] = splitChunks.map((c, idx) => ({
      id: crypto.randomUUID(),
      documentId: docId,
      documentTitle: newDoc.title,
      chunkIndex: idx,
      text: c.text,
      startOffset: c.startOffset,
      endOffset: c.endOffset,
      embedding: embeddings[idx],
    }));

    this.data.documents.unshift(newDoc);
    this.data.chunks.push(...newChunks);
    this.saveToDisk();

    return this.getDocumentSummaries().find((d) => d.id === docId)!;
  }

  async reindexDocument(
    docId: string,
    chunkSize = 800,
    chunkOverlap = 150
  ): Promise<RagDocumentSummary> {
    const doc = this.data.documents.find((d) => d.id === docId);
    if (!doc) {
      throw new Error('Document not found.');
    }

    const splitChunks = chunkText(doc.rawText, chunkSize, chunkOverlap);
    const embeddings = await embedTextsBatch(
      splitChunks.map((c) => c.text),
      4
    );

    this.data.chunks = this.data.chunks.filter((c) => c.documentId !== docId);

    const newChunks: StoredChunk[] = splitChunks.map((c, idx) => ({
      id: crypto.randomUUID(),
      documentId: doc.id,
      documentTitle: doc.title,
      chunkIndex: idx,
      text: c.text,
      startOffset: c.startOffset,
      endOffset: c.endOffset,
      embedding: embeddings[idx],
    }));

    doc.chunkSize = chunkSize;
    doc.chunkOverlap = chunkOverlap;
    doc.status = 'indexed';
    doc.errorMessage = undefined;
    doc.updatedAt = new Date().toISOString();

    this.data.chunks.push(...newChunks);
    this.saveToDisk();

    return this.getDocumentSummaries().find((d) => d.id === docId)!;
  }

  async loadSampleCorpus(chunkSize = 800, chunkOverlap = 150): Promise<RagDocumentSummary[]> {
    // Avoid duplicating existing sample docs with identical titles
    const existingTitles = new Set(this.data.documents.map((d) => d.title));
    const missingSamples = SAMPLE_DOCUMENTS.filter((s) => !existingTitles.has(s.title));

    if (missingSamples.length === 0) {
      await this.ensureAllPendingEmbedded();
      return this.getDocumentSummaries();
    }

    for (const sample of missingSamples) {
      await this.ingestDocument({
        title: sample.title,
        sourceType: 'sample',
        text: sample.content,
        chunkSize,
        chunkOverlap,
      });
    }

    return this.getDocumentSummaries();
  }

  deleteDocument(docId: string): boolean {
    const before = this.data.documents.length;
    this.data.documents = this.data.documents.filter((d) => d.id !== docId);
    this.data.chunks = this.data.chunks.filter((c) => c.documentId !== docId);
    if (this.data.documents.length !== before) {
      this.saveToDisk();
      return true;
    }
    return false;
  }

  async retrieveRelevantChunks(params: {
    query: string;
    topK: number;
    minSimilarity: number;
    documentId?: string;
  }): Promise<{
    sources: RetrievedSource[];
    chunksScanned: number;
    retrievalMs: number;
  }> {
    const start = Date.now();
    await this.ensureAllPendingEmbedded();

    const candidateChunks = params.documentId
      ? this.data.chunks.filter((c) => c.documentId === params.documentId)
      : this.data.chunks;

    const indexedChunks = candidateChunks.filter(
      (c) => Array.isArray(c.embedding) && c.embedding.length > 0
    );

    if (indexedChunks.length === 0) {
      return {
        sources: [],
        chunksScanned: 0,
        retrievalMs: Date.now() - start,
      };
    }

    const queryEmbedding = await embedText(params.query);

    const scored = indexedChunks
      .map((chunk) => ({
        chunk,
        similarity: cosineSimilarity(queryEmbedding, chunk.embedding!),
      }))
      .sort((a, b) => b.similarity - a.similarity);

    const filtered = scored
      .filter((item) => item.similarity >= params.minSimilarity)
      .slice(0, params.topK);

    const sources: RetrievedSource[] = filtered.map((item, idx) => ({
      citationNumber: idx + 1,
      chunkId: item.chunk.id,
      documentId: item.chunk.documentId,
      documentTitle: item.chunk.documentTitle,
      chunkIndex: item.chunk.chunkIndex,
      text: item.chunk.text,
      similarity: Number(item.similarity.toFixed(4)),
      startOffset: item.chunk.startOffset,
      endOffset: item.chunk.endOffset,
    }));

    return {
      sources,
      chunksScanned: indexedChunks.length,
      retrievalMs: Date.now() - start,
    };
  }

  async streamRagAnswer(params: {
    query: string;
    sources: RetrievedSource[];
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    thinkingLevel: 'low' | 'medium' | 'high';
    onDelta: (text: string) => void;
  }): Promise<void> {
    const ai = createGeminiClient();

    const contextBlocks =
      params.sources.length > 0
        ? params.sources
            .map(
              (s) =>
                `[${s.citationNumber}] Source: "${s.documentTitle}" (Chunk #${s.chunkIndex + 1}, Similarity: ${s.similarity.toFixed(3)})\n${s.text}`
            )
            .join('\n\n---\n\n')
        : 'NO MATCHING CONTEXT PASSAGES WERE RETRIEVED FROM THE KNOWLEDGE BASE.';

    const historyText =
      params.history && params.history.length > 0
        ? params.history
            .slice(-4)
            .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
            .join('\n')
        : '';

    const systemInstruction = `You are Strata RAG, a precise Retrieval-Augmented Generation assistant.
Answer the user's question strictly using the retrieved context passages provided below.
Rules:
1. Cite every factual claim inline using the bracketed citation number matching the passage, e.g. [1] or [2][3].
2. Do not invent facts, metrics, or policies not present in the retrieved passages.
3. If the retrieved passages do not contain enough information to answer, clearly state what is missing rather than guessing.
4. Structure your answer clearly with concise paragraphs or bullet points in Markdown.`;

    const promptInput = [
      historyText ? `Recent conversation:\n${historyText}\n` : '',
      `Retrieved Knowledge Base Context:\n${contextBlocks}`,
      `\nUser Question:\n${params.query}`,
    ]
      .filter(Boolean)
      .join('\n');

    const stream = await withRetry(() =>
      ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: promptInput,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: params.thinkingLevel },
        stream: true,
        store: false,
      })
    );

    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
        params.onDelta(event.delta.text);
      }
    }
  }
}

export const ragStore = new RagStore();
export { formatGeminiError };
