import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import type { RagChunkPreview, RagDocumentSummary, RetrievedSource } from '../types/rag';

interface VectorInspectorViewProps {
  documents: RagDocumentSummary[];
  topK: number;
}

export function VectorInspectorView({ documents, topK }: VectorInspectorViewProps) {
  const [chunks, setChunks] = useState<RagChunkPreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDocId, setSelectedDocId] = useState('');
  const [testQuery, setTestQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<RetrievedSource[] | null>(null);
  const [searchMeta, setSearchMeta] = useState<{
    retrievalMs: number;
    chunksScanned: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadChunks = async (docId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = docId ? `?documentId=${encodeURIComponent(docId)}` : '';
      const res = await fetch(`/api/chunks${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load chunks.');
      setChunks(data.chunks ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load chunks.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadChunks(selectedDocId || undefined);
  }, [selectedDocId, documents.length]);

  const handleSemanticSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = testQuery.trim();
    if (!q) {
      setSearchResults(null);
      setSearchMeta(null);
      return;
    }

    setSearching(true);
    setError(null);
    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          topK,
          minSimilarity: 0,
          documentId: selectedDocId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Semantic search failed.');
      setSearchResults(data.sources ?? []);
      setSearchMeta({
        retrievalMs: data.retrievalMs,
        chunksScanned: data.chunksScanned,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Semantic search failed.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Vector & Chunk Inspector
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Inspect segmented passages, embedding dimensions, and raw cosine similarity rankings
            without running LLM synthesis.
          </p>
        </div>

        {/* Semantic Probe Form */}
        <form
          onSubmit={handleSemanticSearch}
          className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4"
        >
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={testQuery}
              onChange={(e) => setTestQuery(e.target.value)}
              placeholder="Run a raw vector similarity query (e.g. Raft election timeout)..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={selectedDocId}
            onChange={(e) => setSelectedDocId(e.target.value)}
            aria-label="Filter by document"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="">All Documents</option>
            {documents.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>

          <button
            type="submit"
            disabled={searching}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
          >
            {searching ? 'Scoring...' : 'Test Vector Search'}
          </button>

          {searchResults !== null && (
            <button
              type="button"
              onClick={() => {
                setTestQuery('');
                setSearchResults(null);
                setSearchMeta(null);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Reset
            </button>
          )}
        </form>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {error}
          </div>
        )}

        {searchResults !== null ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                Ranked Top-{searchResults.length} cosine matches
                {searchMeta ? ` across ${searchMeta.chunksScanned} indexed chunks` : ''}
              </span>
              {searchMeta && (
                <span className="font-mono tabular-nums">{searchMeta.retrievalMs} ms</span>
              )}
            </div>

            {searchResults.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                No indexed chunks matched your query.
              </div>
            ) : (
              searchResults.map((hit) => (
                <article
                  key={hit.chunkId}
                  className="rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-blue-700 tabular-nums">
                        #{hit.citationNumber}
                      </span>
                      <span className="truncate font-semibold text-slate-900">
                        {hit.documentTitle}
                      </span>
                      <span aria-hidden="true" className="text-slate-400">
                        ·
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums shrink-0">
                        Chunk {hit.chunkIndex + 1}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-semibold tabular-nums text-slate-900 shrink-0">
                      {hit.similarity.toFixed(4)} cosine
                    </span>
                  </div>
                  <p className="mt-2.5 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                    {hit.text}
                  </p>
                </article>
              ))
            )}
          </div>
        ) : loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white p-4"
              />
            ))}
          </div>
        ) : chunks.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
            No chunks stored for the selected filter.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              Showing {chunks.length} chunks
            </div>
            {chunks.map((chunk) => (
              <article
                key={chunk.id}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-semibold text-slate-900">
                      {chunk.documentTitle}
                    </span>
                    <span aria-hidden="true" className="text-slate-400">
                      ·
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      Chunk #{chunk.chunkIndex + 1}
                    </span>
                    <span aria-hidden="true" className="text-slate-400">
                      ·
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {chunk.charCount} chars
                    </span>
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-slate-500">
                    {chunk.hasEmbedding
                      ? `${chunk.embeddingDimensions}d vector`
                      : 'Pending embedding'}
                  </div>
                </div>

                <p className="mt-2.5 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                  {chunk.text}
                </p>

                {chunk.embeddingPreview.length > 0 && (
                  <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-600 tabular-nums overflow-x-auto">
                    [{chunk.embeddingPreview.map((v) => v.toFixed(5)).join(', ')}, ...]
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
