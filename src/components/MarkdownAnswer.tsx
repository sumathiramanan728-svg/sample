import React from 'react';

interface MarkdownAnswerProps {
  content: string;
  onCitationClick?: (citationNumber: number) => void;
  activeCitation?: number | null;
}

function renderInlineSegments(
  text: string,
  onCitationClick?: (citationNumber: number) => void,
  activeCitation?: number | null
): React.ReactNode[] {
  // Split on inline code, bold, and [n] citations
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\[\d+\])/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[13px] text-slate-800"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }

    const citationMatch = part.match(/^\[(\d+)\]$/);
    if (citationMatch) {
      const num = Number(citationMatch[1]);
      const isActive = activeCitation === num;
      return (
        <button
          key={idx}
          type="button"
          onClick={() => onCitationClick?.(num)}
          title={`Inspect retrieved source ${num}`}
          className={`mx-0.5 inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
            isActive
              ? 'bg-blue-600 text-white'
              : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
          }`}
        >
          [{num}]
        </button>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function MarkdownAnswer({
  content,
  onCitationClick,
  activeCitation,
}: MarkdownAnswerProps) {
  if (!content) return null;

  const blocks = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-slate-700">
      {blocks.map((block, blockIdx) => {
        if (block.startsWith('```') && block.endsWith('```')) {
          const firstNewline = block.indexOf('\n');
          const codeBody =
            firstNewline !== -1 ? block.slice(firstNewline + 1, -3) : block.slice(3, -3);
          return (
            <pre
              key={blockIdx}
              className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-900 p-3.5 font-mono text-xs leading-relaxed text-slate-100"
            >
              <code>{codeBody}</code>
            </pre>
          );
        }

        const lines = block.split('\n');
        const elements: React.ReactNode[] = [];
        let listBuffer: { ordered: boolean; items: string[] } | null = null;

        const flushList = (keyPrefix: string) => {
          if (!listBuffer) return;
          if (listBuffer.ordered) {
            elements.push(
              <ol key={`${keyPrefix}-ol`} className="list-decimal space-y-1.5 pl-5">
                {listBuffer.items.map((item, i) => (
                  <li key={i}>{renderInlineSegments(item, onCitationClick, activeCitation)}</li>
                ))}
              </ol>
            );
          } else {
            elements.push(
              <ul key={`${keyPrefix}-ul`} className="list-disc space-y-1.5 pl-5">
                {listBuffer.items.map((item, i) => (
                  <li key={i}>{renderInlineSegments(item, onCitationClick, activeCitation)}</li>
                ))}
              </ul>
            );
          }
          listBuffer = null;
        };

        lines.forEach((line, lineIdx) => {
          const trimmed = line.trim();
          const key = `${blockIdx}-${lineIdx}`;

          if (!trimmed) {
            flushList(key);
            return;
          }

          const headingMatch = trimmed.match(/^(#{1,3})\s+(.*)$/);
          if (headingMatch) {
            flushList(key);
            const level = headingMatch[1].length;
            const headingText = renderInlineSegments(
              headingMatch[2],
              onCitationClick,
              activeCitation
            );
            if (level === 1) {
              elements.push(
                <h3 key={key} className="font-display text-base font-semibold text-slate-900">
                  {headingText}
                </h3>
              );
            } else {
              elements.push(
                <h4 key={key} className="font-display text-sm font-semibold text-slate-900">
                  {headingText}
                </h4>
              );
            }
            return;
          }

          const ulMatch = trimmed.match(/^[-*]\s+(.*)$/);
          if (ulMatch) {
            if (!listBuffer || listBuffer.ordered) {
              flushList(key);
              listBuffer = { ordered: false, items: [] };
            }
            listBuffer.items.push(ulMatch[1]);
            return;
          }

          const olMatch = trimmed.match(/^\d+\.\s+(.*)$/);
          if (olMatch) {
            if (!listBuffer || !listBuffer.ordered) {
              flushList(key);
              listBuffer = { ordered: true, items: [] };
            }
            listBuffer.items.push(olMatch[1]);
            return;
          }

          flushList(key);
          elements.push(
            <p key={key}>{renderInlineSegments(trimmed, onCitationClick, activeCitation)}</p>
          );
        });

        flushList(`${blockIdx}-end`);
        return <React.Fragment key={blockIdx}>{elements}</React.Fragment>;
      })}
    </div>
  );
}
