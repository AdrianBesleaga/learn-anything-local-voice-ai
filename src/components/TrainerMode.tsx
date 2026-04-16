import { useState, useEffect, useRef, type FC } from 'react';
import { cn } from '@/lib/utils';
import { Mic, MicOff, Square, Play, Bot, User, AlertCircle, Loader2, BookOpen, GraduationCap, Radio } from 'lucide-react';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { useSpeechSynthesis } from '@/hooks/useSpeechSynthesis';
import { chatStream, buildTrainerPrompt, checkOllamaStatus, warmModel, type Message } from '@/lib/ollama';
import {
  vocabularyQuestions, grammarQuestions, phrasesQuestions, cultureQuestions
} from '@/data/loader';

const API_BASE = 'http://localhost:3001/api';

interface TopicGroup {
  id: string;
  label: string;
  icon: string;
  subtopics: string[];
}

// Build subtopics from the question categories
function getSubtopics(questions: { question: string; category: string }[]): string[] {
  const seen = new Set<string>();
  const subtopics: string[] = [];
  for (const q of questions) {
    const cat = q.category || 'General';
    if (!seen.has(cat)) {
      seen.add(cat);
      subtopics.push(cat);
    }
  }
  return subtopics;
}

const topicGroups: TopicGroup[] = [
  { id: 'vocabulary', label: '📚 Vocabulary', icon: '📚', subtopics: getSubtopics(vocabularyQuestions) },
  { id: 'grammar', label: '🧱 Grammar', icon: '🧱', subtopics: getSubtopics(grammarQuestions) },
  { id: 'phrases', label: '🗣️ Essential Phrases', icon: '🗣️', subtopics: getSubtopics(phrasesQuestions) },
  { id: 'culture', label: '🍺 Culture & Rules', icon: '🍺', subtopics: getSubtopics(cultureQuestions) },
];

interface ChatEntry {
  role: 'assistant' | 'user';
  content: string;
}

interface TopicProgress {
  learned: number;
  total: number;
}

const TrainerMode: FC = () => {
  const [status, setStatus] = useState<'setup' | 'connecting' | 'learning' | 'ended'>('setup');
  const [ollamaOk, setOllamaOk] = useState<boolean | null>(null);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>('qwen3:4b');
  const [selectedTopic, setSelectedTopic] = useState<TopicGroup | null>(null);
  const [chat, setChat] = useState<ChatEntry[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [currentAiText, setCurrentAiText] = useState('');
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [handsFree, setHandsFree] = useState(false);
  const [progress, setProgress] = useState<Record<string, TopicProgress>>({});

  const [systemLang, setSystemLang] = useState('de-DE'); // Language picker

  const chatEndRef = useRef<HTMLDivElement>(null);

  const { transcript, isListening, isSupported, error: sttError, start: startListening, stop: stopListening, startContinuous, stopContinuous, isContinuous } = useSpeechRecognition();
  const { speakStreaming, stop: stopSpeaking, isSpeaking, voices, selectedVoice, setSelectedVoice, kokoroAvailable } = useSpeechSynthesis();
  const ttsBufferRef = useRef('');

  const flushTTS = (chunk: string, force = false) => {
    if (!ttsEnabled) return;
    ttsBufferRef.current += chunk;
    const match = ttsBufferRef.current.match(/^(.*?[.?!])\s+(.*$)/s);
    if (match) {
      speakStreaming(match[1]);
      ttsBufferRef.current = match[2];
    }
    if (force && ttsBufferRef.current.trim()) {
      speakStreaming(ttsBufferRef.current.trim());
      ttsBufferRef.current = '';
    }
  };

  useEffect(() => {
    checkOllamaStatus().then((s) => {
      setOllamaOk(s.running);
      if (s.running) {
        const models = s.models || [];
        setAvailableModels(models);
        const defaultModel = models.includes('qwen3:4b') ? 'qwen3:4b' : models[0] || 'qwen3:4b';
        setSelectedModel(defaultModel);
        warmModel(defaultModel);
      }
    });
    // Load progress from backend
    fetch(`${API_BASE}/progress/stats/summary`)
      .then((r) => r.json())
      .then((stats: { _id: string; learned: number; total: number }[]) => {
        const p: Record<string, TopicProgress> = {};
        for (const s of stats) p[s._id] = { learned: s.learned, total: s.total };
        setProgress(p);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat, currentAiText]);

  const startLearning = async () => {
    if (!selectedTopic) return;
    setStatus('connecting');

    const systemPrompt = buildTrainerPrompt(selectedTopic.label, selectedTopic.subtopics);
    const initialMessages: Message[] = [{ role: 'system', content: systemPrompt }];
    setMessages(initialMessages);
    setChat([]);
    setIsAiThinking(true);
    setCurrentAiText('');

    try {
      ttsBufferRef.current = '';
      const fullResponse = await chatStream(selectedModel, initialMessages, (chunk) => {
        setCurrentAiText((prev) => prev + chunk);
        flushTTS(chunk);
      });

      flushTTS('', true);
      setMessages((prev) => [...prev, { role: 'assistant', content: fullResponse }]);
      setChat([{ role: 'assistant', content: fullResponse, timestamp: new Date() } as ChatEntry]);
      setCurrentAiText('');
      setStatus('learning');
    } catch {
      setChat([{ role: 'assistant', content: 'Failed to connect. Make sure Ollama is running.' }]);
      setStatus('setup');
    } finally {
      setIsAiThinking(false);
    }
  };

  /** Core send function — used by both manual submit and hands-free auto-submit */
  const sendMessage = async (text: string) => {
    if (!text.trim()) return;
    stopSpeaking();

    const userMsg: Message = { role: 'user', content: text.trim() };
    setChat((prev) => [...prev, { role: 'user', content: text.trim() }]);
    setMessages((prev) => [...prev, userMsg]);
    setIsAiThinking(true);
    setCurrentAiText('');

    try {
      ttsBufferRef.current = '';
      const updatedMessages = [...messages, userMsg];
      const fullResponse = await chatStream(selectedModel, updatedMessages, (chunk) => {
        setCurrentAiText((prev) => prev + chunk);
        flushTTS(chunk);
      });

      flushTTS('', true);
      setMessages((prev) => [...prev, { role: 'assistant', content: fullResponse }]);
      setChat((prev) => [...prev, { role: 'assistant', content: fullResponse }]);
      setCurrentAiText('');
    } catch {
      setChat((prev) => [...prev, { role: 'assistant', content: 'Error getting response.' }]);
    } finally {
      setIsAiThinking(false);
    }
  };

  const submitMessage = async () => {
    if (!transcript.trim()) return;
    stopListening();
    await sendMessage(transcript);
  };

  // Auto-resume continuous listening after AI finishes speaking
  useEffect(() => {
    if (handsFree && status === 'learning' && !isSpeaking && !isAiThinking && !isListening) {
      const timer = setTimeout(() => {
        startContinuous((text) => sendMessage(text));
      }, 500); // brief pause before resuming
      return () => clearTimeout(timer);
    }
  }, [handsFree, status, isSpeaking, isAiThinking, isListening]);

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold bg-gradient-to-r from-accent-green via-accent-cyan to-primary bg-clip-text text-transparent tracking-tight mb-2">
          🧠 AI Trainer
        </h1>
        <p className="text-secondary text-base max-w-xl">
          Learn through conversation. Your AI mentor explains concepts, answers questions, and adapts to your level.
        </p>
      </div>

      {status === 'setup' && (
        <div className="space-y-6 animate-in">
          {/* Status indicators */}
          <div className={cn(
            'rounded-xl border p-4 flex items-center gap-3',
            ollamaOk ? 'border-easy/30 bg-easy/5' : 'border-hard/30 bg-hard/5'
          )}>
            {ollamaOk === null ? <Loader2 className="w-5 h-5 animate-spin" /> : <div className={cn('w-3 h-3 rounded-full', ollamaOk ? 'bg-easy animate-pulse' : 'bg-hard')} />}
            <p className="text-sm font-semibold text-foreground">
              {ollamaOk === null ? 'Checking...' : ollamaOk ? `Connected` : 'Ollama not running'}
            </p>
          </div>

          {/* Topic selection */}
          <div>
            <h2 className="text-lg font-bold text-foreground mb-3">What do you want to learn?</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {topicGroups.map((topic) => (
                <button
                  key={topic.id}
                  className={cn(
                    'rounded-xl border p-5 text-left cursor-pointer transition-all font-sans',
                    selectedTopic?.id === topic.id
                      ? 'border-accent-green/40 bg-accent-green/10'
                      : 'border-border bg-card hover:border-border/50'
                  )}
                  onClick={() => setSelectedTopic(topic)}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-base font-semibold text-foreground">{topic.label}</span>
                    {progress[topic.id] && (
                      <span className="text-xs px-2 py-0.5 rounded-lg bg-easy/15 text-easy font-semibold">
                        {progress[topic.id].learned}/{progress[topic.id].total}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {topic.subtopics.slice(0, 4).map((s) => (
                      <span key={s} className="text-xs px-2 py-0.5 rounded-md bg-accent/50 text-secondary">{s}</span>
                    ))}
                    {topic.subtopics.length > 4 && (
                      <span className="text-xs px-2 py-0.5 rounded-md bg-accent/50 text-muted-foreground">+{topic.subtopics.length - 4} more</span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Model picker */}
          {availableModels.length > 0 && (
            <div>
              <h2 className="text-lg font-bold text-foreground mb-3">AI Model</h2>
              <select
                className="w-full px-4 py-3 rounded-xl border border-border bg-card text-foreground text-sm font-sans cursor-pointer outline-none focus:border-accent-green transition-colors"
                value={selectedModel}
                onChange={(e) => {
                  setSelectedModel(e.target.value);
                  warmModel(e.target.value);
                }}
              >
                {availableModels.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
          )}

          {/* Voice picker */}
          {voices.length > 0 && (
            <div>
              <h2 className="text-lg font-bold text-foreground mb-3">Tutor Voice</h2>
              <select
                className="w-full px-4 py-3 rounded-xl border border-border bg-card text-foreground text-sm font-sans cursor-pointer outline-none focus:border-primary transition-colors"
                value={selectedVoice}
                onChange={(e) => setSelectedVoice(e.target.value)}
              >
                {voices.map((v) => (
                  <option key={v.name} value={v.id}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Your Language Selection */}
          <div>
            <h2 className="text-lg font-bold text-foreground mb-3">Your Language (Microphone)</h2>
            <select
              className="w-full px-4 py-3 rounded-xl border border-border bg-card text-foreground text-sm font-sans cursor-pointer outline-none focus:border-primary transition-colors"
              value={systemLang}
              onChange={(e) => setSystemLang(e.target.value)}
            >
              <option value="de-DE">🇩🇪 German (Deutsch)</option>
              <option value="en-US">🇺🇸 English (US)</option>
              <option value="es-ES">🇪🇸 Spanish (Español)</option>
              <option value="fr-FR">🇫🇷 French (Français)</option>
            </select>
          </div>

          <div className="flex gap-4 pt-4">
          <button
            className="w-full py-4 rounded-xl bg-gradient-to-r from-accent-green to-accent-cyan text-white font-bold text-lg cursor-pointer hover:opacity-90 transition-opacity disabled:opacity-40"
            disabled={!ollamaOk || !selectedTopic}
            onClick={startLearning}
          >
            <BookOpen className="inline w-5 h-5 mr-2 -mt-0.5" />
            Start Learning
          </button>
          </div>

          {/* Quick tips */}
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-sm font-semibold text-foreground mb-2">💡 Voice commands:</p>
            <div className="grid grid-cols-2 gap-2 text-xs text-secondary">
              <span>"Explain more" — deeper detail</span>
              <span>"Give me an example" — concrete example</span>
              <span>"Next topic" — move forward</span>
              <span>"Quiz me" — test your knowledge</span>
            </div>
          </div>
        </div>
      )}

      {status === 'connecting' && (
        <div className="rounded-xl border border-border bg-card p-12 text-center animate-in">
          <Loader2 className="w-10 h-10 animate-spin text-accent-green mx-auto mb-4" />
          <p className="text-lg font-semibold text-foreground">Your mentor is preparing the lesson...</p>
        </div>
      )}

      {(status === 'learning' || status === 'ended') && (
        <div className="space-y-4">
          {/* Controls */}
          <div className="flex items-center justify-between rounded-xl border border-border bg-card p-3">
            <div className="flex items-center gap-3">
              <GraduationCap className="w-5 h-5 text-accent-green" />
              <span className="text-sm font-medium text-foreground">{selectedTopic?.label}</span>
            </div>
            {status === 'learning' ? (
              <button
                className="px-4 py-2 rounded-lg bg-accent-green/15 text-accent-green border border-accent-green/25 text-sm font-medium cursor-pointer hover:bg-accent-green/25 transition-colors"
                onClick={() => { stopListening(); stopSpeaking(); setStatus('ended'); }}
              >
                End Session
              </button>
            ) : (
              <button
                className="px-4 py-2 rounded-lg bg-primary/15 text-primary border border-primary/25 text-sm font-medium cursor-pointer hover:bg-primary/25 transition-colors"
                onClick={() => { setStatus('setup'); setChat([]); setMessages([]); }}
              >
                New Session
              </button>
            )}
          </div>

          {/* Chat */}
          <div className="rounded-xl border border-border bg-card p-4 max-h-[400px] overflow-y-auto space-y-4">
            {chat.map((entry, i) => (
              <div key={i} className={cn('flex gap-3', entry.role === 'user' && 'flex-row-reverse')}>
                <div className={cn(
                  'w-8 h-8 rounded-full flex items-center justify-center shrink-0',
                  entry.role === 'assistant' ? 'bg-accent-green/15 text-accent-green' : 'bg-primary/15 text-primary'
                )}>
                  {entry.role === 'assistant' ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}
                </div>
                <div className={cn(
                  'rounded-xl px-4 py-3 max-w-[80%] text-sm leading-relaxed',
                  entry.role === 'assistant' ? 'bg-accent/50 text-foreground' : 'bg-primary/10 text-foreground'
                )}>
                  {entry.content}
                </div>
              </div>
            ))}

            {(isAiThinking || currentAiText) && (
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-accent-green/15 text-accent-green">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="rounded-xl px-4 py-3 max-w-[80%] text-sm leading-relaxed bg-accent/50 text-foreground">
                  {currentAiText || (
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Thinking...
                    </span>
                  )}
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Voice input */}
          {status === 'learning' && (
            <div className="rounded-xl border border-border bg-card p-5">
              {/* Hands-free toggle */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Radio className={cn('w-4 h-4', handsFree ? 'text-accent-green' : 'text-muted-foreground')} />
                  <span className="text-sm font-medium text-foreground">Hands-free conversation</span>
                </div>
                <button
                  className={cn(
                    'relative w-12 h-6 rounded-full transition-colors cursor-pointer',
                    handsFree ? 'bg-accent-green' : 'bg-accent/80'
                  )}
                  onClick={() => {
                    if (handsFree) {
                      setHandsFree(false);
                      stopContinuous();
                    } else {
                      /* start auto-listening if hands-free */
                      startContinuous((silenceText) => {
                        sendMessage(silenceText);
                      }, systemLang);
                      setHandsFree(true);
                    }
                  }}
                >
                  <div className={cn(
                    'absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform shadow-sm',
                    handsFree ? 'translate-x-6' : 'translate-x-0.5'
                  )} />
                </button>
              </div>

              {handsFree && (
                <p className="text-xs text-muted-foreground mb-4 text-center">
                  {isSpeaking ? '🔊 AI is speaking...' :
                   isAiThinking ? '🤔 AI is thinking...' :
                   isListening ? '🎤 Listening — speak naturally, I\'ll detect when you\'re done' :
                   '⏳ Resuming...'}
                </p>
              )}

              {(transcript || isListening) && (
                <div className="mb-4 p-3 rounded-lg bg-accent/50 border border-border min-h-[60px]">
                  <p className="text-xs font-semibold text-muted-foreground mb-1">You:</p>
                  <p className="text-sm text-foreground leading-relaxed">
                    {transcript || <span className="text-muted-foreground italic">Listening...</span>}
                  </p>
                </div>
              )}

              {!handsFree && (
                <div className="flex items-center justify-center gap-4">
                  {!isListening ? (
                    <button
                      className="group flex items-center gap-3 px-8 py-4 rounded-2xl bg-gradient-to-r from-accent-green to-accent-cyan text-white font-bold text-base cursor-pointer hover:opacity-90 transition-all disabled:opacity-40"
                      onClick={() => startListening(systemLang)}
                      disabled={isAiThinking || isSpeaking}
                    >
                      <Mic className="w-5 h-5" />
                      Speak
                    </button>
                  ) : (
                    <>
                      <button
                        className="flex items-center gap-3 px-6 py-4 rounded-2xl bg-hard/15 text-hard border-2 border-hard/30 font-bold text-sm cursor-pointer"
                        onClick={stopListening}
                      >
                        <Square className="w-4 h-4" /> Stop
                      </button>
                      <button
                        className="flex items-center gap-3 px-8 py-4 rounded-2xl bg-easy/15 text-easy border-2 border-easy/30 font-bold text-sm cursor-pointer disabled:opacity-40"
                        onClick={submitMessage}
                        disabled={!transcript.trim()}
                      >
                        <Play className="w-4 h-4" /> Send
                      </button>
                    </>
                  )}
                </div>
              )}

              {isListening && (
                <div className="flex items-center justify-center gap-2 mt-3">
                  <div className={cn('w-2 h-2 rounded-full animate-pulse', handsFree ? 'bg-accent-green' : 'bg-accent-green')} />
                  <span className="text-xs text-muted-foreground">{handsFree ? 'Hands-free active' : 'Listening...'}</span>
                </div>
              )}
            </div>
          )}

          {status === 'ended' && (
            <div className="rounded-xl border border-accent-green/20 bg-accent-green/5 p-6 text-center animate-in">
              <p className="text-lg font-bold text-foreground mb-2">Session Complete 🎓</p>
              <p className="text-sm text-secondary">Scroll up to review. Great learning session!</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default TrainerMode;
