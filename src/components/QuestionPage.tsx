import { useState, useMemo, type FC } from 'react';
import { Search } from 'lucide-react';
import { AccordionItem } from './AccordionItem';
import type { Question } from '@/data/loader';

interface QuestionPageProps {
  title: string;
  description: string;
  icon: string;
  questions: Question[];
  categories: string[];
}

const QuestionPage: FC<QuestionPageProps> = ({ title, description, icon, questions, categories }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return questions.filter((q) => {
      const query = searchQuery.toLowerCase();
      const matchesSearch = !query ||
        q.question.toLowerCase().includes(query) ||
        q.answer.toLowerCase().includes(query) ||
        q.tags?.some((t) => t.toLowerCase().includes(query));
      const matchesCategory = activeCategory === 'all' || q.category === activeCategory;
      return matchesSearch && matchesCategory;
    });
  }, [questions, searchQuery, activeCategory]);

  const stats = useMemo(() => ({
    total: questions.length,
    easy: questions.filter((q) => q.difficulty === 'easy').length,
    medium: questions.filter((q) => q.difficulty === 'medium').length,
    hard: questions.filter((q) => q.difficulty === 'hard').length,
  }), [questions]);

  return (
    <div>
      {/* Header */}
      <div className="mb-10">
        <h1 className="text-3xl font-extrabold bg-gradient-to-r from-primary via-accent-purple to-accent-pink bg-clip-text text-transparent tracking-tight mb-2">
          {icon} {title}
        </h1>
        <p className="text-secondary text-base max-w-xl">{description}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total', value: stats.total },
          { label: 'Easy', value: stats.easy },
          { label: 'Medium', value: stats.medium },
          { label: 'Hard', value: stats.hard },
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
          placeholder="Search questions, answers, or tags..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Category filter */}
      {categories.length > 1 && (
        <div className="flex flex-wrap gap-2 mb-6">
          <button
            className={`px-4 py-1.5 rounded-full border text-xs font-medium transition-all cursor-pointer ${
              activeCategory === 'all'
                ? 'bg-primary/15 border-primary/30 text-primary'
                : 'border-border bg-card text-secondary hover:bg-accent hover:text-foreground'
            }`}
            onClick={() => setActiveCategory('all')}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              className={`px-4 py-1.5 rounded-full border text-xs font-medium transition-all cursor-pointer ${
                activeCategory === cat
                  ? 'bg-primary/15 border-primary/30 text-primary'
                  : 'border-border bg-card text-secondary hover:bg-accent hover:text-foreground'
              }`}
              onClick={() => setActiveCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Questions */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-10 text-center">
          <p className="text-muted-foreground">No questions match your search.</p>
        </div>
      ) : (
        filtered.map((q) => (
          <AccordionItem
            key={q.id}
            item={q}
            isExpanded={expandedId === q.id}
            onToggle={() => setExpandedId(expandedId === q.id ? null : q.id)}
          />
        ))
      )}
    </div>
  );
};

export default QuestionPage;
