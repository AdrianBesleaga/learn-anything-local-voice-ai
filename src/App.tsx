import { useState, type FC } from 'react';
import Sidebar from './components/Sidebar';
import QuestionPage from './components/QuestionPage';
import InterviewSimulator from './components/InterviewSimulator';
import TrainerMode from './components/TrainerMode';
import FlashcardsMode from './components/FlashcardsMode';
import {
  vocabularyQuestions, vocabularyCategories,
  grammarQuestions, grammarCategories,
  phrasesQuestions, phrasesCategories,
  cultureQuestions, cultureCategories,
  allQuestions,
} from './data/loader';

const HomePage: FC<{ onNavigate: (id: string) => void }> = ({ onNavigate }) => {
  const cards = [
    { id: 'vocabulary', icon: '📚', title: 'Vocabulary', desc: `${vocabularyQuestions.length} words and their structures`, color: 'var(--color-accent-green)' },
    { id: 'grammar', icon: '🧱', title: 'Grammar', desc: `${grammarQuestions.length} grammar patterns`, color: 'var(--color-accent-cyan)' },
    { id: 'phrases', icon: '🗣️', title: 'Phrases', desc: `${phrasesQuestions.length} sentences for real life`, color: 'var(--color-accent-orange)' },
    { id: 'culture', icon: '🍺', title: 'Culture', desc: `${cultureQuestions.length} cultural notes`, color: 'var(--color-accent-blue)' },
    { id: 'interview', icon: '🎙️', title: 'Mock Conversation', desc: 'Practice speaking with a dynamic AI tutor', color: 'var(--color-accent-pink)' },
    { id: 'flashcards', icon: '🔁', title: 'Spaced Repetition', desc: 'Retain everything with SM-2 flashcards', color: 'var(--color-accent-blue)' },
    { id: 'trainer', icon: '🧠', title: 'AI Language Tutor', desc: 'Converse in German and get corrected', color: 'var(--color-accent-purple)' },
  ];

  return (
    <div>
      <div className="mb-10">
        <h1 className="text-3xl font-extrabold bg-gradient-to-r from-primary via-accent-cyan to-accent-green bg-clip-text text-transparent tracking-tight mb-2">
          Guten Tag!
        </h1>
        <p className="text-secondary text-base max-w-xl">
          Your interactive center for mastering beginner level German.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Cards', value: allQuestions.length },
          { label: 'Topic Categories', value: cards.length - 2 },
          { label: 'CEFR Levels', value: 'A1 - B1' },
          { label: 'Fluency', value: '∞' },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-border bg-card p-5">
            <div className="text-2xl font-extrabold bg-gradient-to-r from-primary via-accent-cyan to-accent-green bg-clip-text text-transparent">{s.value}</div>
            <div className="text-sm text-secondary font-medium">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3 mb-5 mt-12">
        <span className="text-2xl">🚀</span>
        <h2 className="text-xl font-bold text-foreground">Quick Navigation</h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((card, i) => (
          <button
            key={card.id}
            className="rounded-xl border border-border bg-card p-6 text-left cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/10 hover:border-border/50 animate-in font-sans"
            style={{ animationDelay: `${i * 0.08}s` }}
            onClick={() => onNavigate(card.id)}
          >
            <div className="text-3xl mb-3">{card.icon}</div>
            <h3 className="text-base font-bold mb-1" style={{ color: card.color }}>{card.title}</h3>
            <p className="text-sm text-secondary">{card.desc}</p>
          </button>
        ))}
      </div>
    </div>
  );
};

const App: FC = () => {
  const [activeSection, setActiveSection] = useState('home');

  const questionCounts: Record<string, number> = {
    vocabulary: vocabularyQuestions.length,
    grammar: grammarQuestions.length,
    phrases: phrasesQuestions.length,
    culture: cultureQuestions.length,
  };

  const renderSection = () => {
    switch (activeSection) {
      case 'home':
        return <HomePage onNavigate={setActiveSection} />;
      case 'interview':
        return <InterviewSimulator />;
      case 'trainer':
        return <TrainerMode />;
      case 'flashcards':
        return <FlashcardsMode />;
      case 'vocabulary':
        return <QuestionPage title="Vocabulary" description="Learn essential German words, including their specific genders and plurals." icon="📚" questions={vocabularyQuestions} categories={vocabularyCategories} />;
      case 'grammar':
        return <QuestionPage title="Grammar" description="Understand the sentence structure, cases, and rules of the language." icon="🧱" questions={grammarQuestions} categories={grammarCategories} />;
      case 'phrases':
        return <QuestionPage title="Phrases" description="Real-life conversational sentences to help you navigate everyday scenarios." icon="🗣️" questions={phrasesQuestions} categories={phrasesCategories} />;
      case 'culture':
        return <QuestionPage title="Culture & Rules" description="Cultural insights to sound more natural when interacting in German." icon="🍺" questions={cultureQuestions} categories={cultureCategories} />;
      default:
        return <HomePage onNavigate={setActiveSection} />;
    }
  };

  return (
    <div className="flex w-full min-h-screen">
      <Sidebar activeSection={activeSection} onNavigate={setActiveSection} questionCounts={questionCounts} />
      <main className="flex-1 ml-0 lg:ml-[280px] px-5 py-10 md:px-12 min-h-screen relative">
        <div className="fixed top-[-50%] right-[-20%] w-[600px] h-[600px] bg-[radial-gradient(circle,var(--color-primary)_0%,transparent_70%)] opacity-10 pointer-events-none z-0" />
        <div className="fixed bottom-[-30%] left-[20%] w-[500px] h-[500px] bg-[radial-gradient(circle,var(--color-accent-green)_0%,transparent_70%)] opacity-10 pointer-events-none z-0" />
        <div className="relative z-[1]">
          {renderSection()}
        </div>
      </main>
    </div>
  );
};

export default App;
