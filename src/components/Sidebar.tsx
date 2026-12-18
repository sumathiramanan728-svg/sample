import {
  Code2,
  Database,
  Layers,
  MessageSquareText,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { RagQueryConfig } from '../types/rag';

export type WorkspaceView = 'query' | 'knowledge' | 'vectors' | 'code';

interface SidebarProps {
  activeView: WorkspaceView;
  onSelectView: (view: WorkspaceView) => void;
  config: RagQueryConfig;
  onUpdateConfig: (next: RagQueryConfig) => void;
  documentCount: number;
  chunkCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: WorkspaceView;
  label: string;
  icon: typeof MessageSquareText;
}> = [
  { id: 'query', label: 'Query & Chat', icon: MessageSquareText },
  { id: 'knowledge', label: 'Knowledge Base', icon: Database },
  { id: 'vectors', label: 'Vector Inspector', icon: Layers },
  { id: 'code', label: 'Source Code', icon: Code2 },
];

export function Sidebar({
  activeView,
  onSelectView,
  config,
  onUpdateConfig,
  documentCount,
  chunkCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const sidebarBody = (
    <div className="flex h-full w-64 flex-col border-r border-slate-200 bg-white">
      <div className="flex h-14 items-center justify-between border-b border-slate-200 px-5">
        <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Strata RAG
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="space-y-1 p-3" aria-label="Workspace navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectView(item.id);
                onCloseMobile();
              }}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                active
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="mx-3 border-t border-slate-200 pt-4">
        <div className="mb-3 flex items-center gap-2 px-2 text-xs font-semibold text-slate-500">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Retrieval Parameters</span>
        </div>

        <div className="space-y-4 px-2">
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label htmlFor="top-k-range" className="font-medium text-slate-700">
                Top-K Chunks
              </label>
              <span className="font-mono tabular-nums text-slate-600">{config.topK}</span>
            </div>
            <input
              id="top-k-range"
              type="range"
              min={1}
              max={10}
              step={1}
              value={config.topK}
              onChange={(e) => onUpdateConfig({ ...config, topK: Number(e.target.value) })}
              className="h-1.5 w-full cursor-pointer accent-blue-600"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label htmlFor="similarity-range" className="font-medium text-slate-700">
                Min Similarity
              </label>
              <span className="font-mono tabular-nums text-slate-600">
                {config.minSimilarity.toFixed(2)}
              </span>
            </div>
            <input
              id="similarity-range"
              type="range"
              min={0}
              max={0.75}
              step={0.05}
              value={config.minSimilarity}
              onChange={(e) =>
                onUpdateConfig({ ...config, minSimilarity: Number(e.target.value) })
              }
              className="h-1.5 w-full cursor-pointer accent-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="chunk-size-select"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Chunk Size
            </label>
            <select
              id="chunk-size-select"
              value={config.chunkSize}
              onChange={(e) => onUpdateConfig({ ...config, chunkSize: Number(e.target.value) })}
              className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value={400}>400 chars (Granular)</option>
              <option value={800}>800 chars (Balanced)</option>
              <option value={1400}>1,400 chars (Broad)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="chunk-overlap-select"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Chunk Overlap
            </label>
            <select
              id="chunk-overlap-select"
              value={config.chunkOverlap}
              onChange={(e) =>
                onUpdateConfig({ ...config, chunkOverlap: Number(e.target.value) })
              }
              className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value={0}>0 chars (None)</option>
              <option value={150}>150 chars (Standard)</option>
              <option value={250}>250 chars (High)</option>
            </select>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-700">
              Synthesis Reasoning
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
              {(['low', 'medium', 'high'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => onUpdateConfig({ ...config, thinkingLevel: level })}
                  className={`rounded-md py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                    config.thinkingLevel === level
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-auto border-t border-slate-200 px-5 py-3.5 text-xs text-slate-500">
        <div className="flex items-center justify-between tabular-nums">
          <span>Corpus Index</span>
          <span className="font-mono text-slate-700">
            {documentCount} docs · {chunkCount} chunks
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden h-full shrink-0 lg:block">{sidebarBody}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/30"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 h-full">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
