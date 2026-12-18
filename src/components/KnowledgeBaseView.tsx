import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import type { RagDocumentSummary } from '../types/rag';

interface KnowledgeBaseViewProps {
  documents: RagDocumentSummary[];
  loading: boolean;
  chunkSize: number;
  chunkOverlap: number;
  onOpenAddModal: () => void;
  onLoadSampleCorpus: () => Promise<void>;
  onIndexPending: () => Promise<void>;
  onReindexDoc: (id: string) => Promise<void>;
  onDeleteDoc: (id: string) => Promise<void>;
}

export function KnowledgeBaseView({
  documents,
  loading,
  chunkSize,
  chunkOverlap,
  onOpenAddModal,
  onLoadSampleCorpus,
  onIndexPending,
  onReindexDoc,
  onDeleteDoc,
}: KnowledgeBaseViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'indexed' | 'pending'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const pendingCount = useMemo(
    () => documents.filter((d) => d.status === 'pending').length,
    [documents]
  );

  const totalChunks = useMemo(
    () => documents.reduce((acc, d) => acc + d.chunkCount, 0),
    [documents]
  );

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((doc) => {
      if (statusFilter !== 'all' && doc.status !== statusFilter) return false;
      if (q && !doc.title.toLowerCase().includes(q) && !doc.sourceType.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [documents, search, statusFilter]);

  const handleBulkAction = async (fn: () => Promise<void>) => {
    setBulkBusy(true);
    try {
      await fn();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleDocAction = async (id: string, fn: (docId: string) => Promise<void>) => {
    setBusyId(id);
    try {
      await fn(id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Document Knowledge Base
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              <span className="font-mono tabular-nums">{documents.length} documents</span>
              <span className="mx-2" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums">{totalChunks} total chunks</span>
              <span className="mx-2" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums">
                Active chunking {chunkSize} / {chunkOverlap}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {pendingCount > 0 && (
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => handleBulkAction(onIndexPending)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${bulkBusy ? 'animate-spin' : ''}`} />
                <span>Embed {pendingCount} Pending</span>
              </button>
            )}
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => handleBulkAction(onLoadSampleCorpus)}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              Load Sample Corpus
            </button>
            <button
              type="button"
              onClick={onOpenAddModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Document</span>
            </button>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter documents by title or format..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['all', 'indexed', 'pending'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {/* Documents Table */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="divide-y divide-slate-100">
              {[1, 2, 3].map((row) => (
                <div key={row} className="flex h-11 items-center justify-between px-5">
                  <div className="h-3.5 w-64 animate-pulse rounded bg-slate-100" />
                  <div className="h-3.5 w-32 animate-pulse rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : filteredDocs.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-900">
                {documents.length === 0
                  ? 'No documents indexed yet'
                  : 'No documents match your current filter'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {documents.length === 0
                  ? 'Add a Markdown, PDF, TXT, CSV, or JSON document or load the sample engineering corpus.'
                  : 'Try clearing the search query or switching the status filter.'}
              </p>
              {documents.length === 0 && (
                <div className="mt-4 flex justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleBulkAction(onLoadSampleCorpus)}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Load Sample Corpus
                  </button>
                  <button
                    type="button"
                    onClick={onOpenAddModal}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    Add First Document
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    <th className="px-5 py-2.5 font-medium">Document</th>
                    <th className="px-4 py-2.5 font-medium">Format</th>
                    <th className="px-4 py-2.5 text-right font-medium">Chunks</th>
                    <th className="px-4 py-2.5 text-right font-medium">Characters</th>
                    <th className="px-4 py-2.5 text-right font-medium">Vector Dim</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredDocs.map((doc) => {
                    const isBusy = busyId === doc.id;
                    return (
                      <tr key={doc.id} className="h-11 hover:bg-slate-50/80">
                        <td className="max-w-xs truncate px-5 py-2 font-medium text-slate-900">
                          {doc.title}
                        </td>
                        <td className="px-4 py-2 capitalize text-slate-500">{doc.sourceType}</td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums">
                          {doc.indexedChunkCount}/{doc.chunkCount}
                        </td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums">
                          {doc.charCount.toLocaleString()}
                        </td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-500">
                          {doc.embeddingDimensions ? `${doc.embeddingDimensions}d` : '—'}
                        </td>
                        <td className="px-4 py-2">
                          {doc.status === 'indexed' && (
                            <span className="inline-flex items-center gap-1.5 text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Indexed</span>
                            </span>
                          )}
                          {doc.status === 'pending' && (
                            <span className="inline-flex items-center gap-1.5 text-amber-700">
                              <Clock3 className="h-3.5 w-3.5" />
                              <span>Pending Embedding</span>
                            </span>
                          )}
                          {doc.status === 'error' && (
                            <span className="inline-flex items-center gap-1.5 text-red-700">
                              <AlertCircle className="h-3.5 w-3.5" />
                              <span>Error</span>
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-2 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDocAction(doc.id, onReindexDoc)}
                              title={`Re-chunk (${chunkSize}/${chunkOverlap}) and re-embed`}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40"
                            >
                              <RefreshCw
                                className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`}
                              />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDocAction(doc.id, onDeleteDoc)}
                              title="Delete document"
                              className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
