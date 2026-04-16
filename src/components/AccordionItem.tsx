import React, { useState, useRef, useEffect, type FC } from 'react';
import { cn } from '@/lib/utils';
import { ChevronRight } from 'lucide-react';
import type { Question } from '@/data/loader';
import CodePlayground from './CodePlayground';

interface AccordionItemProps {
  item: Question;
  isExpanded: boolean;
  onToggle: () => void;
}

const difficultyStyles = {
  easy: 'bg-easy/15 text-easy border-easy/25',
  medium: 'bg-medium/15 text-medium border-medium/25',
  hard: 'bg-hard/15 text-hard border-hard/25',
} as const;

export const AccordionItem: FC<AccordionItemProps> = ({ item, isExpanded, onToggle }) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (contentRef.current) {
      setHeight(isExpanded ? contentRef.current.scrollHeight : 0);
    }
  }, [isExpanded]);

  return (
    <div
      className={cn(
        'rounded-xl border border-border bg-card mb-3 overflow-hidden transition-all duration-250',
        isExpanded && 'border-primary/20 shadow-lg shadow-black/10'
      )}
    >
      <button
        className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-accent/50 transition-colors"
        onClick={onToggle}
        aria-expanded={isExpanded}
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <ChevronRight
            className={cn(
              'w-4 h-4 text-muted-foreground shrink-0 transition-transform duration-250',
              isExpanded && 'rotate-90'
            )}
          />
          <h3 className="text-sm font-semibold text-foreground leading-snug">{item.question}</h3>
        </div>
        <div className="flex gap-2 shrink-0">
          {item.category && (
            <span className="text-[0.7rem] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary/12 text-primary border border-primary/20">
              {item.category}
            </span>
          )}
          {item.difficulty && (
            <span className={cn('text-[0.7rem] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full border', difficultyStyles[item.difficulty])}>
              {item.difficulty}
            </span>
          )}
        </div>
      </button>

      <div
        className="overflow-hidden transition-[max-height] duration-350 ease-[cubic-bezier(0.4,0,0.2,1)]"
        style={{ maxHeight: isExpanded ? `${height}px` : '0px' }}
      >
        <div ref={contentRef} className="px-5 pb-5 pl-12 text-sm text-secondary leading-relaxed">
          {/* Problem description for coding problems */}
          {item.problem && (
            <div className="mb-4 p-4 rounded-lg bg-accent/80 border border-border">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Problem</p>
              <MarkdownRenderer content={item.problem} />
            </div>
          )}

          {item.hint && (
            <div className="mb-3 p-3 rounded-lg bg-primary/5 border border-primary/10">
              <p className="text-xs font-semibold text-primary">💡 Hint: <span className="font-normal text-secondary">{item.hint}</span></p>
            </div>
          )}

          <MarkdownRenderer content={item.answer} />

          {item.tags && item.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-4 pt-3 border-t border-border">
              {item.tags.map((tag) => (
                <span key={tag} className="text-[0.7rem] text-muted-foreground bg-accent/50 px-2.5 py-0.5 rounded-full">
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {/* Interactive Code Playground for coding problems */}
          {item.solutionCode && isExpanded && (
            <CodePlayground
              starterCode={item.solutionCode}
              testCases={item.testCode || ''}
              problemTitle={item.question}
            />
          )}
        </div>
      </div>
    </div>
  );
};

// Lightweight markdown renderer
function MarkdownRenderer({ content }: { content: string }) {
  if (!content) return null;

  const renderInline = (text: string): string => {
    return text
      .replace(/\*\*(.*?)\*\*/g, '<strong class="text-foreground font-semibold">$1</strong>')
      .replace(/`([^`]+)`/g, '<code class="text-[0.82em] px-1.5 py-0.5 rounded bg-[var(--color-code-bg)] text-[var(--color-code-fg)] font-mono">$1</code>');
  };

  const parts: React.JSX.Element[] = [];
  const lines = content.split('\n');
  let inCode = false;
  let codeLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.startsWith('```')) {
      if (inCode) {
        parts.push(
          <pre key={`code-${i}`} className="rounded-lg border border-border bg-[var(--color-code-bg)] text-[var(--color-code-fg)] p-4 my-3 font-mono text-[0.82rem] leading-relaxed overflow-x-auto whitespace-pre-wrap break-words">
            <code>{codeLines.join('\n')}</code>
          </pre>
        );
        codeLines = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }

    if (inCode) { codeLines.push(line); continue; }
    if (line.trim() === '') { parts.push(<br key={`br-${i}`} />); continue; }
    if (line.startsWith('---')) {
      parts.push(<hr key={`hr-${i}`} className="border-border my-4" />);
      continue;
    }

    // Headings
    if (line.startsWith('#### ')) {
      parts.push(<h4 key={`h4-${i}`} className="text-sm font-bold text-foreground mt-4 mb-1" dangerouslySetInnerHTML={{ __html: renderInline(line.slice(5)) }} />);
      continue;
    }
    if (line.startsWith('### ')) {
      parts.push(<h3 key={`h3-${i}`} className="text-base font-bold text-foreground mt-5 mb-2 border-b border-border pb-1" dangerouslySetInnerHTML={{ __html: renderInline(line.slice(4)) }} />);
      continue;
    }
    if (line.startsWith('## ')) {
      parts.push(<h2 key={`h2-${i}`} className="text-lg font-bold text-foreground mt-6 mb-2" dangerouslySetInnerHTML={{ __html: renderInline(line.slice(3)) }} />);
      continue;
    }
    if (line.startsWith('# ')) {
      parts.push(<h1 key={`h1-${i}`} className="text-xl font-extrabold text-foreground mt-6 mb-3" dangerouslySetInnerHTML={{ __html: renderInline(line.slice(2)) }} />);
      continue;
    }

    // Table
    if (line.includes('|') && line.trim().startsWith('|')) {
      const tableLines: string[] = [];
      let j = i;
      while (j < lines.length && lines[j].includes('|') && lines[j].trim().startsWith('|')) {
        tableLines.push(lines[j]);
        j++;
      }
      if (tableLines.length >= 2) {
        const headers = tableLines[0].split('|').filter((c) => c.trim()).map((c) => c.trim());
        const rows = tableLines.slice(2).map((row) => row.split('|').filter((c) => c.trim()).map((c) => c.trim()));
        parts.push(
          <table key={`table-${i}`} className="w-full border-collapse my-3 text-[0.82rem]">
            <thead>
              <tr>{headers.map((h, hi) => <th key={hi} className="text-left p-2 bg-accent/50 border border-border text-foreground font-semibold" dangerouslySetInnerHTML={{ __html: renderInline(h) }} />)}</tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr key={ri}>{row.map((cell, ci) => <td key={ci} className="p-2 border border-border" dangerouslySetInnerHTML={{ __html: renderInline(cell) }} />)}</tr>
              ))}
            </tbody>
          </table>
        );
        i = j - 1;
        continue;
      }
    }

    // Lists
    if (line.match(/^[-*] /)) {
      parts.push(
        <div key={`li-${i}`} className="pl-4 mb-1 relative">
          <span className="absolute left-0 text-primary">•</span>
          <span dangerouslySetInnerHTML={{ __html: renderInline(line.replace(/^[-*] /, '')) }} />
        </div>
      );
      continue;
    }
    if (line.match(/^\d+\./)) {
      const num = line.match(/^(\d+)\./)?.[1];
      parts.push(
        <div key={`ol-${i}`} className="pl-5 mb-1 relative">
          <span className="absolute left-0 text-primary font-semibold text-[0.85rem]">{num}.</span>
          <span dangerouslySetInnerHTML={{ __html: renderInline(line.replace(/^\d+\.\s*/, '')) }} />
        </div>
      );
      continue;
    }

    parts.push(<p key={`p-${i}`} className="mb-1" dangerouslySetInnerHTML={{ __html: renderInline(line) }} />);
  }

  return <div>{parts}</div>;
}

export default AccordionItem;
