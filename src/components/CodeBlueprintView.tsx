import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface CodeModule {
  id: string;
  filename: string;
  title: string;
  summary: string;
  code: string;
}

const CODE_MODULES: CodeModule[] = [
  {
    id: 'chunker',
    filename: 'chunker.ts',
    title: '01. Semantic Boundary Chunker',
    summary:
      'Splits documents into overlapping chunks while respecting paragraph and sentence boundaries.',
    code: `export interface TextChunk {
  text: string;
  startOffset: number;
  endOffset: number;
}

export function chunkText(
  text: string,
  chunkSize = 800,
  chunkOverlap = 150
): TextChunk[] {
  const normalized = text.replace(/\\r\\n/g, '\\n').trim();
  if (!normalized) return [];

  const chunks: TextChunk[] = [];
  let cursor = 0;

  while (cursor < normalized.length) {
    let end = Math.min(cursor + chunkSize, normalized.length);

    if (end < normalized.length) {
      const windowStart = Math.max(cursor + Math.floor(chunkSize * 0.55), cursor);
      const slice = normalized.slice(windowStart, end);
      const splitAt =
        slice.lastIndexOf('\\n\\n') !== -1
          ? slice.lastIndexOf('\\n\\n') + 2
          : slice.lastIndexOf('. ') !== -1
            ? slice.lastIndexOf('. ') + 2
            : slice.lastIndexOf(' ') + 1;

      if (splitAt > 0) end = windowStart + splitAt;
    }

    const chunkBody = normalized.slice(cursor, end).trim();
    if (chunkBody) {
      chunks.push({ text: chunkBody, startOffset: cursor, endOffset: end });
    }

    if (end >= normalized.length) break;
    cursor = Math.max(end - chunkOverlap, cursor + 1);
  }

  return chunks;
}`,
  },
  {
    id: 'embeddings',
    filename: 'embeddings.ts',
    title: '02. Gemini Embedding 2 Client',
    summary:
      'Generates dense semantic vectors on the server using @google/genai and gemini-embedding-2.',
    code: `import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

export async function embedText(text: string): Promise<number[]> {
  const result = await ai.models.embedContent({
    model: 'gemini-embedding-2',
    contents: text,
  });

  const vector = result.embeddings?.[0]?.values;
  if (!vector?.length) {
    throw new Error('Embedding model returned an empty vector.');
  }
  return vector;
}`,
  },
  {
    id: 'vector-search',
    filename: 'vectorSearch.ts',
    title: '03. Cosine Similarity Retrieval',
    summary:
      'Ranks indexed document chunks by cosine similarity against the embedded user query.',
    code: `export interface IndexedChunk {
  id: string;
  documentTitle: string;
  text: string;
  embedding: number[];
}

export function cosineSimilarity(a: number[], b: number[]): number {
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

export function retrieveTopK(
  queryVector: number[],
  chunks: IndexedChunk[],
  topK = 5,
  minSimilarity = 0.25
) {
  return chunks
    .map((chunk) => ({
      chunk,
      similarity: cosineSimilarity(queryVector, chunk.embedding),
    }))
    .filter((entry) => entry.similarity >= minSimilarity)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, topK);
}`,
  },
  {
    id: 'rag-query',
    filename: 'ragQuery.ts',
    title: '04. Grounded Streaming Synthesis',
    summary:
      'Streams grounded answers with inline [n] citations via the Gemini Interactions API.',
    code: `import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

export async function* streamGroundedAnswer(
  query: string,
  retrievedChunks: Array<{ documentTitle: string; text: string }>
) {
  const context = retrievedChunks
    .map((c, idx) => \`[\${idx + 1}] Source: \${c.documentTitle}\\n\${c.text}\`)
    .join('\\n\\n---\\n\\n');

  const stream = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    system_instruction:
      'Answer strictly from the retrieved passages and cite claims inline with [1], [2], etc.',
    input: \`Retrieved Context:\\n\${context}\\n\\nQuestion:\\n\${query}\`,
    generation_config: { thinking_level: 'low' },
    stream: true,
    store: false,
  });

  for await (const event of stream) {
    if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
      yield event.delta.text;
    }
  }
}`,
  },
];

export function CodeBlueprintView() {
  const [activeId, setActiveId] = useState(CODE_MODULES[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeModule = CODE_MODULES.find((m) => m.id === activeId) ?? CODE_MODULES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeModule.code);
      setCopiedId(activeModule.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard access denied
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            RAG Pipeline Source Blueprint
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Modular TypeScript building blocks powering this application&apos;s chunking, vector
            embeddings, cosine retrieval, and streaming synthesis.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-4">
            {CODE_MODULES.map((mod) => {
              const selected = mod.id === activeModule.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setActiveId(mod.id)}
                  className={`w-full rounded-xl border p-4 text-left transition-colors ${
                    selected
                      ? 'border-blue-500 bg-white'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-slate-900">
                      {mod.title}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">{mod.filename}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{mod.summary}</p>
                </button>
              );
            })}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-900 lg:col-span-8">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3">
              <span className="font-mono text-xs text-slate-300">{activeModule.filename}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                {copiedId === activeModule.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Code</span>
                  </>
                )}
              </button>
            </div>
            <pre className="overflow-x-auto p-5 font-mono text-xs leading-relaxed text-slate-100">
              <code>{activeModule.code}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
