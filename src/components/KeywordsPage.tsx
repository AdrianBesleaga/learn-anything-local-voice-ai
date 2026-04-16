import { useState, useMemo, type FC } from 'react';
import { Search, ChevronDown, ChevronRight, BookOpen } from 'lucide-react';
import { allQuestions, type Question } from '@/data/loader';
import ReactMarkdown from 'react-markdown';

interface KeywordEntry {
  keyword: string;
  category: string;
  questionId: string;
  questionTitle: string;
  color: string;
}

const CATEGORY_COLORS: Record<string, string> = {
  'System Design': '#a855f7',
  'Databases': '#f59e0b',
  'Java & Spring': '#f97316',
  'Frontend Architecture': '#06b6d4',
  'Cloud Native & Infrastructure': '#22c55e',
  'AI & Machine Learning': '#ec4899',
  'Solutions Architecture': '#8b5cf6',
  'Engineering Practices': '#14b8a6',
  'Behavioral': '#f472b6',
  'OOP': '#6366f1',
  'Coding': '#22d3ee',
};

function getCategoryColor(cat: string): string {
  for (const [key, color] of Object.entries(CATEGORY_COLORS)) {
    if (cat.toLowerCase().includes(key.toLowerCase())) return color;
  }
  return '#6366f1';
}

// Extract keywords from flashcard tags and titles
function extractKeywords(questions: Question[]): KeywordEntry[] {
  const entries: KeywordEntry[] = [];
  const seen = new Set<string>();

  for (const q of questions) {
    // Extract from tags
    for (const tag of (q.tags || [])) {
      const kw = tag.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      const key = kw.toLowerCase();
      if (!seen.has(key) && kw.length > 1) {
        seen.add(key);
        entries.push({
          keyword: kw,
          category: q.category,
          questionId: q.id,
          questionTitle: q.question,
          color: getCategoryColor(q.category),
        });
      }
    }

    // Extract key terms from question title (capitalized multi-word terms)
    const titleTerms = q.question.match(/[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)*/g) || [];
    for (const term of titleTerms) {
      const key = term.toLowerCase();
      if (!seen.has(key) && term.length > 3 && !['What', 'How', 'When', 'Explain', 'Describe', 'Compare', 'Walk', 'Tell'].includes(term.split(' ')[0])) {
        seen.add(key);
        entries.push({
          keyword: term,
          category: q.category,
          questionId: q.id,
          questionTitle: q.question,
          color: getCategoryColor(q.category),
        });
      }
    }
  }

  return entries.sort((a, b) => a.keyword.localeCompare(b.keyword));
}

const KeywordsPage: FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedKeyword, setExpandedKeyword] = useState<string | null>(null);
  const [activeGroup, setActiveGroup] = useState<string>('all');

  const keywords = useMemo(() => extractKeywords(allQuestions), []);

  const groups = useMemo(() => {
    const map = new Map<string, KeywordEntry[]>();
    for (const kw of keywords) {
      const group = kw.category;
      if (!map.has(group)) map.set(group, []);
      map.get(group)!.push(kw);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [keywords]);

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase();
    let result = keywords;
    if (q) {
      result = result.filter(kw =>
        kw.keyword.toLowerCase().includes(q) ||
        kw.questionTitle.toLowerCase().includes(q) ||
        kw.category.toLowerCase().includes(q)
      );
    }
    if (activeGroup !== 'all') {
      result = result.filter(kw => kw.category === activeGroup);
    }
    return result;
  }, [keywords, searchQuery, activeGroup]);

  // Group filtered keywords alphabetically
  const alphabetGroups = useMemo(() => {
    const map = new Map<string, KeywordEntry[]>();
    for (const kw of filtered) {
      const letter = kw.keyword[0].toUpperCase();
      if (!map.has(letter)) map.set(letter, []);
      map.get(letter)!.push(kw);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered]);

  const selectedQuestion = useMemo(() => {
    if (!expandedKeyword) return null;
    const kw = keywords.find(k => k.keyword === expandedKeyword);
    if (!kw) return null;
    return allQuestions.find(q => q.id === kw.questionId) || null;
  }, [expandedKeyword, keywords]);

  const categoryNames = useMemo(() =>
    [...new Set(keywords.map(k => k.category))].sort(),
  [keywords]);

  return (
    <div>
      {/* Header */}
      <div className="mb-10">
        <h1 className="text-3xl font-extrabold bg-gradient-to-r from-primary via-accent-purple to-accent-pink bg-clip-text text-transparent tracking-tight mb-2">
          🔑 Must-Know Keywords
        </h1>
        <p className="text-secondary text-base max-w-xl">
          {keywords.length} essential terms you must know for your interviews. Click any keyword to see the learning material.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Keywords', value: keywords.length },
          { label: 'Categories', value: categoryNames.length },
          { label: 'Linked Cards', value: new Set(keywords.map(k => k.questionId)).size },
          { label: 'Showing', value: filtered.length },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-border bg-card p-5">
            <div className="text-2xl font-extrabold bg-gradient-to-r from-primary via-accent-purple to-accent-pink bg-clip-text text-transparent">{s.value}</div>
            <div className="text-sm text-secondary font-medium">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="relative mb-6">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
        <input
          className="w-full pl-12 pr-5 py-3.5 rounded-xl border border-border bg-card text-foreground font-sans text-sm outline-none transition-all focus:border-primary focus:ring-2 focus:ring-primary/15 placeholder:text-muted-foreground"
          type="text"
          placeholder="Search keywords (e.g., CAP, SOLID, Docker, React hooks...)"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Category filter */}
      <div className="flex flex-wrap gap-2 mb-8">
        <button
          className={`px-4 py-1.5 rounded-full border text-xs font-medium transition-all cursor-pointer ${
            activeGroup === 'all'
              ? 'bg-primary/15 border-primary/30 text-primary'
              : 'border-border bg-card text-secondary hover:bg-accent hover:text-foreground'
          }`}
          onClick={() => setActiveGroup('all')}
        >
          All ({keywords.length})
        </button>
        {groups.map(([group, items]) => (
          <button
            key={group}
            className={`px-4 py-1.5 rounded-full border text-xs font-medium transition-all cursor-pointer ${
              activeGroup === group
                ? 'bg-primary/15 border-primary/30 text-primary'
                : 'border-border bg-card text-secondary hover:bg-accent hover:text-foreground'
            }`}
            onClick={() => setActiveGroup(group)}
          >
            {group} ({items.length})
          </button>
        ))}
      </div>

      {/* Keyword grid grouped by letter */}
      {alphabetGroups.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-10 text-center">
          <p className="text-muted-foreground">No keywords match your search.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {alphabetGroups.map(([letter, kwsInLetter]) => (
            <div key={letter}>
              <div className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3 ml-1">{letter}</div>
              <div className="flex flex-wrap gap-2">
                {kwsInLetter.map((kw) => (
                  <button
                    key={kw.keyword}
                    onClick={() => setExpandedKeyword(expandedKeyword === kw.keyword ? null : kw.keyword)}
                    className="group relative cursor-pointer transition-all"
                  >
                    <span
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-sm font-medium transition-all ${
                        expandedKeyword === kw.keyword
                          ? 'border-primary/50 bg-primary/10 text-primary shadow-md shadow-primary/10'
                          : 'border-border bg-card text-foreground hover:border-primary/30 hover:bg-primary/5'
                      }`}
                    >
                      {expandedKeyword === kw.keyword ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5 opacity-40" />}
                      {kw.keyword}
                      <span
                        className="w-2 h-2 rounded-full opacity-60"
                        style={{ backgroundColor: kw.color }}
                      />
                    </span>
                  </button>
                ))}
              </div>

              {/* Expanded keyword detail — show inline after the letter group if the selected keyword is in this letter */}
              {kwsInLetter.some(k => k.keyword === expandedKeyword) && selectedQuestion && (
                <div className="mt-4 rounded-xl border border-primary/20 bg-card overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="px-6 py-4 border-b border-border bg-primary/5">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                      <BookOpen className="w-4 h-4" />
                      <span>{selectedQuestion.category}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary">{selectedQuestion.difficulty}</span>
                    </div>
                    <h3 className="text-lg font-bold text-foreground">{selectedQuestion.question}</h3>
                  </div>
                  <div className="px-6 py-5 prose prose-invert prose-sm max-w-none
                    prose-headings:text-foreground prose-p:text-secondary prose-strong:text-foreground
                    prose-code:text-primary prose-code:bg-primary/10 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded
                    prose-pre:bg-[#1a1a2e] prose-pre:border prose-pre:border-border prose-pre:rounded-xl
                    prose-table:border-collapse prose-th:border prose-th:border-border prose-th:px-3 prose-th:py-2 prose-th:bg-card
                    prose-td:border prose-td:border-border prose-td:px-3 prose-td:py-2
                    prose-a:text-primary prose-li:text-secondary">
                    <ReactMarkdown>{selectedQuestion.answer}</ReactMarkdown>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default KeywordsPage;
