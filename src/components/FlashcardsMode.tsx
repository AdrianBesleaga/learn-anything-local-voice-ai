import { useState, useEffect, type FC } from 'react';
import { cn } from '@/lib/utils';
import { allQuestions, type Question } from '@/data/loader';
import { Brain, RotateCcw, Loader2, Play, CheckCircle2, MessageSquareText } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import MentorChat from './MentorChat';

const API_BASE = 'http://localhost:3001/api';

interface ProgressData {
  topic: string;
  questionId: string;
  status: string;
  nextReviewDate?: string;
  interval?: number;
  repetition?: number;
  easeFactor?: number;
}

const FlashcardsMode: FC = () => {
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState<ProgressData[]>([]);
  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [dueCards, setDueCards] = useState<Question[]>([]);
  const [mode, setMode] = useState<'setup' | 'learning' | 'done'>('setup');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showMentor, setShowMentor] = useState(false);

  useEffect(() => {
    fetchProgress();
  }, []);

  const fetchProgress = async () => {
    try {
      const res = await fetch(`${API_BASE}/progress`);
      const data: ProgressData[] = await res.json();
      setProgress(data);
      calculateDueCards(data);
    } catch (err) {
      console.error('Failed to fetch progress:', err);
      // Fallback empty progress so it still works offline
      calculateDueCards([]);
    } finally {
      setLoading(false);
    }
  };

  const calculateDueCards = (progressData: ProgressData[]) => {
    const now = new Date();
    const map = new Map<string, ProgressData>();
    progressData.forEach(p => map.set(`${p.topic}-${p.questionId}`, p));

    const due: Question[] = [];
    
    // Mix questions from all topics
    for (const q of allQuestions) {
      // the loader.ts parses json from `{topic}/*.json` but the category inside is different.
      // actually topic in backend is usually mapped from parent folder.
      // allQuestions has no direct "topic" field corresponding to directory. Wait, it has "id" and we can imply.
      // we'll just use "general" or use the category as topic if not defined.
      // Wait, in Progress.ts `topic: { type: String, required: true }`. Let's just use `q.category` as topic.
      const topic = q.category || 'general';
      const key = `${topic}-${q.id}`;
      const p = map.get(key);

      if (!p) {
        // Never studied
        due.push(q);
      } else if (p.nextReviewDate && new Date(p.nextReviewDate) <= now) {
        // Due for review
        due.push(q);
      }
    }

    // Shuffle due cards randomly
    const shuffled = due.sort(() => 0.5 - Math.random());
    // Limit to 20 for a session
    setDueCards(shuffled.slice(0, 20));
  };

  const startSession = () => {
    if (dueCards.length > 0) {
      setMode('learning');
      setActiveCardIndex(0);
      setIsFlipped(false);
    } else {
      setMode('done');
    }
  };

  const handleGrade = async (grade: number) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    
    const currentQ = dueCards[activeCardIndex];
    const topic = currentQ.category || 'general';
    
    try {
      await fetch(`${API_BASE}/progress/${encodeURIComponent(topic)}/${encodeURIComponent(currentQ.id)}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ grade, subtopic: currentQ.category })
      });
    } catch (e) {
      console.error("Failed to post grade", e);
    }

    setIsSubmitting(false);
    setIsFlipped(false);
    setShowMentor(false);

    // Give the flip animation time before switching content
    setTimeout(() => {
      if (activeCardIndex + 1 < dueCards.length) {
        setActiveCardIndex(prev => prev + 1);
      } else {
        setMode('done');
      }
    }, 150);
  };

  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto pb-12">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold bg-gradient-to-r from-accent-purple via-accent-pink to-primary bg-clip-text text-transparent tracking-tight mb-2">
          🧠 Spaced Repetition (Flashcards)
        </h1>
        <p className="text-secondary text-base max-w-xl">
          Supercharge your memory with our SM-2 algorithm. We predict when you're about to forget and quiz you right before.
        </p>
      </div>

      {mode === 'setup' && (
        <div className="flex flex-col items-center justify-center p-12 mt-10 rounded-3xl border border-border bg-card animate-in">
          <Brain className="w-20 h-20 text-accent-purple mb-6 opacity-80" />
          <h2 className="text-2xl font-bold text-foreground mb-2">Ready to learn?</h2>
          <p className="text-secondary mb-8 text-center max-w-md">
            You have {dueCards.length} cards due for review right now.
          </p>
          
          <button
            onClick={startSession}
            disabled={dueCards.length === 0}
            className="flex items-center gap-3 px-8 py-4 rounded-xl bg-gradient-to-r from-accent-purple to-primary text-white font-bold text-lg hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer shadow-lg shadow-primary/20"
          >
            <Play className="w-5 h-5 fill-current" />
            Start Session
          </button>
        </div>
      )}

      {mode === 'learning' && dueCards[activeCardIndex] && (
        <div className="flex flex-col items-center animate-in">
          <div className="w-full flex justify-between items-center mb-6 text-sm font-semibold text-secondary">
            <span>Card {activeCardIndex + 1} of {dueCards.length}</span>
            <span className="px-3 py-1 rounded-full bg-primary/10 text-primary">
              {dueCards[activeCardIndex].category}
            </span>
          </div>

          {/* 3D Flashcard Container */}
          <div className="relative w-full max-w-2xl aspect-[3/2] perspective-[1000px] group cursor-pointer" onClick={() => setIsFlipped(!isFlipped)}>
            <div className={cn(
              "w-full h-full duration-500 preserve-3d relative",
              isFlipped ? "rotate-y-180" : ""
            )}>
              {/* Front side */}
              <div className="absolute inset-0 backface-hidden flex flex-col p-8 rounded-3xl bg-card border border-border shadow-xl overflow-y-auto w-full group-hover:border-primary/30 transition-colors">
                <h3 className="text-2xl font-bold text-foreground mb-4 pb-4 border-b border-border/50 shrink-0 text-center">
                  {dueCards[activeCardIndex].question}
                </h3>
                
                {dueCards[activeCardIndex].problem && (
                  <div className="prose prose-sm dark:prose-invert max-w-none w-full text-left flex-1">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {dueCards[activeCardIndex].problem}
                    </ReactMarkdown>
                  </div>
                )}

                {!dueCards[activeCardIndex].problem && (
                  <div className="flex-1 flex items-center justify-center">
                    <p className="text-secondary opacity-70">Focus on recalling the approach and solution.</p>
                  </div>
                )}
                
                <p className="text-muted-foreground mt-4 shrink-0 animate-pulse opacity-70 flex items-center justify-center gap-2">
                  <RotateCcw className="w-4 h-4" /> Tap to flip for answer
                </p>
              </div>

              {/* Back side */}
              <div className="absolute inset-0 backface-hidden rotate-y-180 flex flex-col p-8 rounded-3xl bg-sidebar border border-accent-purple/30 shadow-2xl overflow-y-auto w-full">
                <div className="flex justify-between items-center mb-2 pb-2 border-b border-border/50 shrink-0">
                  <h4 className="text-xs font-bold text-accent-purple uppercase tracking-wider">Answer</h4>
                  <p className="text-xs text-muted-foreground flex items-center gap-1 opacity-70"><RotateCcw className="w-3 h-3" /> Tap to flip back</p>
                </div>
                <div className="prose prose-sm dark:prose-invert max-w-none w-full text-left flex-1">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {dueCards[activeCardIndex].answer}
                  </ReactMarkdown>
                </div>
              </div>
            </div>
          </div>

          {/* AI Mentor Trigger Button (visible when looking at answer) */}
          {isFlipped && !showMentor && (
            <div className="mt-6 flex justify-center animate-in fade-in zoom-in duration-300">
               <button 
                 onClick={(e) => { e.stopPropagation(); setShowMentor(true); }}
                 className="flex items-center gap-2 px-6 py-3 rounded-xl bg-sidebar border border-accent-purple/30 text-accent-purple font-semibold shadow-lg hover:bg-accent-purple/10 transition-colors"
               >
                 <MessageSquareText className="w-5 h-5" />
                 Ask AI Mentor
               </button>
            </div>
          )}

          {/* AI Mentor Chat Interface */}
          {showMentor && (
            <div className="w-full max-w-2xl mt-2 animate-in slide-in-from-top-4 fade-in duration-300">
               <MentorChat 
                  questionContext={dueCards[activeCardIndex].problem || dueCards[activeCardIndex].question} 
                  answerContext={dueCards[activeCardIndex].answer} 
                  onClose={() => setShowMentor(false)}
               />
            </div>
          )}

          {/* Grading Buttons */}
          <div className={cn(
            "mt-8 flex gap-4 transition-all duration-500 transform",
            isFlipped ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"
          )}>
            <button
              onClick={(e) => { e.stopPropagation(); handleGrade(1); }}
              disabled={isSubmitting}
              className="flex flex-col items-center px-6 py-3 rounded-xl border border-destructive/20 bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors w-24 cursor-pointer"
            >
              <span className="font-bold text-lg mb-1">Again</span>
              <span className="text-xs opacity-70">&lt; 1m</span>
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); handleGrade(2); }}
              disabled={isSubmitting}
              className="flex flex-col items-center px-6 py-3 rounded-xl border border-accent-orange/20 bg-accent-orange/10 text-accent-orange hover:bg-accent-orange/20 transition-colors w-24 cursor-pointer"
            >
              <span className="font-bold text-lg mb-1">Hard</span>
              <span className="text-xs opacity-70">Day 1</span>
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); handleGrade(3); }}
              disabled={isSubmitting}
              className="flex flex-col items-center px-6 py-3 rounded-xl border border-primary/20 bg-primary/10 text-primary hover:bg-primary/20 transition-colors w-24 cursor-pointer"
            >
              <span className="font-bold text-lg mb-1">Good</span>
              <span className="text-xs opacity-70">2-3 Days</span>
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); handleGrade(4); }}
              disabled={isSubmitting}
              className="flex flex-col items-center px-6 py-3 rounded-xl border border-easy/20 bg-easy/10 text-easy hover:bg-easy/20 transition-colors w-24 cursor-pointer"
            >
              <span className="font-bold text-lg mb-1">Easy</span>
              <span className="text-xs opacity-70">+4 Days</span>
            </button>
          </div>
        </div>
      )}

      {mode === 'done' && (
        <div className="flex flex-col items-center justify-center p-12 mt-10 rounded-3xl border border-easy/30 bg-easy/5 animate-in text-center">
          <CheckCircle2 className="w-20 h-20 text-easy mb-6" />
          <h2 className="text-3xl font-bold text-foreground mb-4">You're all caught up!</h2>
          <p className="text-secondary max-w-md mb-8 leading-relaxed">
            Excellent work today. You have reviewed all your due cards. Take a break and come back later.
          </p>
          <button
            onClick={() => {
              setMode('setup');
              fetchProgress(); // Re-fetch to see if anything else is due
            }}
            className="px-6 py-3 rounded-xl bg-card border border-border text-foreground font-semibold hover:bg-accent transition-colors cursor-pointer"
          >
            Back to Overview
          </button>
        </div>
      )}
    </div>
  );
};

export default FlashcardsMode;
