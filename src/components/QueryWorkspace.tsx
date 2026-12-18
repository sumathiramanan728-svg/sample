import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, BookOpen, RotateCcw } from 'lucide-react';
import type { ChatTurn, RagQueryConfig, RetrievedSource } from '../types/rag';
import { MarkdownAnswer } from './MarkdownAnswer';

interface QueryWorkspaceProps {
  turns: ChatTurn[];
  onSendQuery: (query: string) => Promise<void>;
  onClearChat: () => void;
  isStreaming: boolean;
  config: RagQueryConfig;
  documentCount: number;
  onOpenKnowledgeBase: () => void;
}

const STARTER_QUESTIONS = [
  'How does NorthstarDB handle durability between Quorum Sync and Local Async?',
  'What is the response SLA and post-mortem policy for a SEV-1 incident?',
  'What chunk size, overlap, and similarity threshold does the RAG pipeline recommend?',
];

export function QueryWorkspace({
  turns,
  onSendQuery,
  onClearChat,
  isStreaming,
  config,
  documentCount,
  onOpenKnowledgeBase,
}: QueryWorkspaceProps) {
  const [input, setInput] = useState('');
  const [selectedTurnId, setSelectedTurnId] = useState<string | null>(null);
  const [activeCitation, setActiveCitation] = useState<number | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const assistantTurns = turns.filter((t) => t.role === 'assistant');
  const latestAssistant = assistantTurns[assistantTurns.length - 1] ?? null;
  const inspectedTurn =
    assistantTurns.find((t) => t.id === selectedTurnId) ?? latestAssistant;

  useEffect(() => {
    if (latestAssistant) {
      setSelectedTurnId(latestAssistant.id);
    }
  }, [latestAssistant?.id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns.length, latestAssistant?.content]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    setInput('');
    setActiveCitation(null);
    await onSendQuery(trimmed);
  };

  const handleCitationClick = (turnId: string, citationNumber: number) => {
    setSelectedTurnId(turnId);
    setActiveCitation(citationNumber);
    const el = document.getElementById(`retrieved-source-${citationNumber}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const sources: RetrievedSource[] = inspectedTurn?.sources ?? [];

  return (
    <div className="grid h-full min-h-0 grid-cols-1 lg:grid-cols-12">
      {/* Main Conversational Thread */}
      <section className="flex min-h-0 flex-col border-b border-slate-200 bg-slate-50 lg:col-span-7 lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-medium text-slate-800">Grounded Synthesis</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Top-{config.topK}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Min {config.minSimilarity.toFixed(2)}</span>
          </div>
          {turns.length > 0 && (
            <button
              type="button"
              onClick={onClearChat}
              disabled={isStreaming}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Clear Thread</span>
            </button>
          )}
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {turns.length === 0 ? (
            <div className="mx-auto max-w-xl py-8">
              <h2 className="font-display text-xl font-semibold text-slate-900">
                Ask across your indexed documents
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Queries are embedded with Gemini Embedding 2, matched against your vector index
                using cosine similarity, and synthesized into streaming answers with verifiable
                citations.
              </p>

              {documentCount === 0 ? (
                <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-sm font-medium text-slate-800">
                    Your knowledge base has no documents yet.
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Upload files, paste text, or load the sample technical corpus to begin querying.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenKnowledgeBase}
                    className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    Open Knowledge Base
                  </button>
                </div>
              ) : (
                <div className="mt-6 space-y-2.5">
                  <p className="text-xs font-medium text-slate-500">Try a sample query</p>
                  {STARTER_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onSendQuery(q)}
                      disabled={isStreaming}
                      className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/30 hover:text-slate-900"
                    >
                      <span>{q}</span>
                      <ArrowUp className="ml-3 h-4 w-4 shrink-0 rotate-45 text-slate-400" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            turns.map((turn) => (
              <div key={turn.id} className="space-y-2">
                {turn.role === 'user' ? (
                  <div className="flex justify-end">
                    <div className="max-w-xl rounded-xl bg-slate-900 px-4 py-2.5 text-sm leading-relaxed text-white">
                      {turn.content}
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => {
                      setSelectedTurnId(turn.id);
                      setActiveCitation(null);
                    }}
                    className={`rounded-xl border bg-white p-5 transition-colors ${
                      inspectedTurn?.id === turn.id
                        ? 'border-blue-200'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {turn.error ? (
                      <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                        {turn.error}
                      </div>
                    ) : turn.content ? (
                      <MarkdownAnswer
                        content={turn.content}
                        activeCitation={inspectedTurn?.id === turn.id ? activeCitation : null}
                        onCitationClick={(num) => handleCitationClick(turn.id, num)}
                      />
                    ) : (
                      <div className="space-y-2">
                        <div className="h-3.5 w-3/4 animate-pulse rounded bg-slate-100" />
                        <div className="h-3.5 w-1/2 animate-pulse rounded bg-slate-100" />
                      </div>
                    )}

                    {turn.metrics && (
                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                        <span className="font-mono tabular-nums">
                          {turn.metrics.chunksMatched} / {turn.metrics.chunksScanned} chunks matched
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Retrieval {turn.metrics.retrievalMs} ms
                        </span>
                        {turn.metrics.totalMs !== undefined && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              Total {turn.metrics.totalMs} ms
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
          <div ref={chatEndRef} />
        </div>

        <form onSubmit={handleSubmit} className="border-t border-slate-200 bg-white p-4">
          <div className="flex items-end gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-2 focus-within:border-blue-600 focus-within:bg-white">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
              placeholder="Ask a question grounded in your documents..."
              className="max-h-36 flex-1 resize-none bg-transparent px-2 py-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || isStreaming}
              aria-label="Send query"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <span>{isStreaming ? 'Retrieving...' : 'Ask'}</span>
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      </section>

      {/* Retrieved Context Inspector */}
      <aside className="flex min-h-0 flex-col bg-white lg:col-span-5">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-slate-500" />
            <h3 className="font-display text-xs font-semibold text-slate-900">
              Retrieved Context Passages
            </h3>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-500">
            {sources.length} {sources.length === 1 ? 'source' : 'sources'}
          </span>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {sources.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center">
              <p className="text-sm font-medium text-slate-700">No passages selected</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Submit a query to inspect the top-ranked vector chunks, cosine similarity scores,
                and character offsets used to ground the answer.
              </p>
            </div>
          ) : (
            sources.map((source) => {
              const isHighlighted = activeCitation === source.citationNumber;
              return (
                <article
                  key={source.chunkId}
                  id={`retrieved-source-${source.citationNumber}`}
                  className={`rounded-xl border p-4 transition-colors ${
                    isHighlighted
                      ? 'border-blue-500 bg-blue-50/40'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                          [{source.citationNumber}]
                        </span>
                        <h4 className="truncate text-xs font-semibold text-slate-900">
                          {source.documentTitle}
                        </h4>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono tabular-nums">
                          Chunk #{source.chunkIndex + 1}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Chars {source.startOffset}–{source.endOffset}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                        {(source.similarity * 100).toFixed(1)}%
                      </span>
                      <div className="text-[11px] text-slate-500">cosine</div>
                    </div>
                  </div>

                  <p className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                    {source.text}
                  </p>
                </article>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
