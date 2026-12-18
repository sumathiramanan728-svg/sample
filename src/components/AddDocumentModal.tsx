import React, { useState } from 'react';
import { FileText, Upload, X } from 'lucide-react';

interface AddDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  chunkSize: number;
  chunkOverlap: number;
  onSuccess: () => Promise<void>;
}

export function AddDocumentModal({
  isOpen,
  onClose,
  chunkSize,
  chunkOverlap,
  onSuccess,
}: AddDocumentModalProps) {
  const [mode, setMode] = useState<'paste' | 'upload'>('upload');
  const [title, setTitle] = useState('');
  const [textContent, setTextContent] = useState('');
  const [sourceType, setSourceType] = useState<'markdown' | 'text' | 'pdf' | 'json' | 'csv'>(
    'markdown'
  );
  const [pdfBase64, setPdfBase64] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const resetForm = () => {
    setTitle('');
    setTextContent('');
    setPdfBase64(null);
    setFileName(null);
    setError(null);
  };

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setFileName(file.name);
    if (!title.trim()) {
      setTitle(file.name);
    }

    const lower = file.name.toLowerCase();
    if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
      setSourceType('pdf');
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const base64 = result.includes(',') ? result.split(',')[1] : result;
        setPdfBase64(base64);
        setTextContent('');
      };
      reader.onerror = () => setError('Failed to read the selected PDF file.');
      reader.readAsDataURL(file);
      return;
    }

    if (lower.endsWith('.md')) setSourceType('markdown');
    else if (lower.endsWith('.json')) setSourceType('json');
    else if (lower.endsWith('.csv')) setSourceType('csv');
    else setSourceType('text');

    try {
      const text = await file.text();
      setPdfBase64(null);
      setTextContent(text);
    } catch {
      setError('Could not read file contents as UTF-8 text.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('Please enter a document title.');
      return;
    }
    if (sourceType === 'pdf' && !pdfBase64) {
      setError('Please select a PDF file to ingest.');
      return;
    }
    if (sourceType !== 'pdf' && !textContent.trim()) {
      setError('Please provide document text or upload a file.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          sourceType,
          text: sourceType === 'pdf' ? undefined : textContent,
          pdfBase64: sourceType === 'pdf' ? pdfBase64 : undefined,
          chunkSize,
          chunkOverlap,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to index document.');
      }
      await onSuccess();
      resetForm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to index document.');
    } finally {
      setSubmitting(false);
    }
  };

  const estimatedChunks =
    textContent.trim().length > 0
      ? Math.max(1, Math.ceil(textContent.trim().length / Math.max(200, chunkSize - chunkOverlap)))
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-doc-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="add-doc-title" className="font-display text-base font-semibold text-slate-900">
            Ingest Document to Knowledge Base
          </h2>
          <button
            type="button"
            onClick={() => {
              resetForm();
              onClose();
            }}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode('upload')}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                mode === 'upload'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Upload File
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('paste');
                if (sourceType === 'pdf') setSourceType('markdown');
                setPdfBase64(null);
              }}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                mode === 'paste'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Paste Text
            </button>
          </div>

          <div>
            <label htmlFor="doc-title-input" className="mb-1.5 block text-xs font-medium text-slate-700">
              Document Title
            </label>
            <input
              id="doc-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Q4 Product Architecture Spec.md"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {mode === 'upload' ? (
            <div>
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-7 text-center transition-colors hover:border-blue-400 hover:bg-blue-50/30">
                <Upload className="mb-2 h-5 w-5 text-slate-400" />
                <span className="text-sm font-medium text-slate-700">
                  {fileName ? fileName : 'Select a .md, .txt, .pdf, .csv, or .json file'}
                </span>
                <span className="mt-1 text-xs text-slate-500">
                  PDFs are parsed cleanly and split into {chunkSize}-character chunks
                </span>
                <input
                  type="file"
                  accept=".txt,.md,.markdown,.csv,.json,.pdf,application/pdf,text/plain,text/markdown"
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files?.[0])}
                />
              </label>
            </div>
          ) : (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="doc-content-input"
                  className="text-xs font-medium text-slate-700"
                >
                  Document Content
                </label>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  {textContent.length.toLocaleString()} chars
                </span>
              </div>
              <textarea
                id="doc-content-input"
                rows={7}
                value={textContent}
                onChange={(e) => setTextContent(e.target.value)}
                placeholder="Paste documentation, notes, policies, or articles here..."
                className="w-full rounded-lg border border-slate-200 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
          )}

          {fileName && mode === 'upload' && sourceType !== 'pdf' && textContent && (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <FileText className="h-4 w-4 text-slate-400 shrink-0" />
              <span className="truncate">{fileName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums shrink-0">
                {textContent.length.toLocaleString()} chars
              </span>
              {estimatedChunks !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums shrink-0">
                    ~{estimatedChunks} chunks
                  </span>
                </>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-slate-200 pt-4">
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              Chunk {chunkSize} / Overlap {chunkOverlap}
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  onClose();
                }}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
              >
                {submitting ? 'Chunking & Embedding...' : 'Index Document'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
