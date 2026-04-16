import { useState, useEffect, useRef, type FC } from 'react';
import { cn } from '@/lib/utils';
import { Mic, MicOff, Volume2, VolumeX, Play, Square, Bot, User, AlertCircle, Loader2 } from 'lucide-react';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { useSpeechSynthesis } from '@/hooks/useSpeechSynthesis';
import { chatStream, buildSystemPrompt, checkOllamaStatus, warmModel, type Message } from '@/lib/ollama';
import {
  vocabularyQuestions, grammarQuestions, phrasesQuestions, cultureQuestions
} from '@/data/loader';

const topics = [
  { id: 'vocabulary', label: '📚 Vocabulary Practice', questions: vocabularyQuestions },
  { id: 'grammar', label: '🧱 Grammar Drills', questions: grammarQuestions },
  { id: 'phrases', label: '🗣️ Everyday Phrases', questions: phrasesQuestions },
  { id: 'culture', label: '🍺 Cultural Scenarios', questions: cultureQuestions },
  { id: 'mixed', label: '🎲 Mixed Practice', questions: [...vocabularyQuestions, ...grammarQuestions, ...phrasesQuestions, ...cultureQuestions] },
];

interface ChatEntry {
  role: 'assistant' | 'user';
  content: string;
  timestamp: Date;
}

const InterviewSimulator: FC = () => {
  const [status, setStatus] = useState<'setup' | 'connecting' | 'interview' | 'ended'>('setup');
  const [ollamaOk, setOllamaOk] = useState<boolean | null>(null);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>('qwen3:4b');
  const [selectedTopic, setSelectedTopic] = useState('mixed');
  const [chat, setChat] = useState<ChatEntry[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [currentAiText, setCurrentAiText] = useState('');
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [questionCount, setQuestionCount] = useState(0);
  const [systemLang, setSystemLang] = useState('de-DE');

  const chatEndRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const { transcript, isListening, isSupported, error: sttError, start: startListening, stop: stopListening } = useSpeechRecognition();
  const { speak, speakStreaming, stop: stopSpeaking, isSpeaking, voices, selectedVoice, setSelectedVoice, kokoroAvailable } = useSpeechSynthesis();
  const ttsBufferRef = useRef('');

  /** Flush complete sentences from the buffer to TTS */
  const flushTTS = (chunk: string, force = false) => {
    if (!ttsEnabled) return;
    ttsBufferRef.current += chunk;
    // Look for sentence boundaries
    const match = ttsBufferRef.current.match(/^(.*?[.?!])\s+(.*$)/s);
    if (match) {
      speakStreaming(match[1]); // speak completed sentence
      ttsBufferRef.current = match[2]; // keep remainder
    }
    if (force && ttsBufferRef.current.trim()) {
      speakStreaming(ttsBufferRef.current.trim());
      ttsBufferRef.current = '';
    }
  };

  // Check Ollama on mount + pre-warm model
  useEffect(() => {
    checkOllamaStatus().then((s) => {
      setOllamaOk(s.running);
      if (s.running) {
        const models = s.models || [];
        setAvailableModels(models);
        const defaultModel = models.includes('qwen3:4b') ? 'qwen3:4b' : models[0] || 'qwen3:4b';
        setSelectedModel(defaultModel);
        warmModel(defaultModel); // Pre-load into GPU while user picks topic
      }
    });
  }, []);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat, currentAiText]);

  // Start interview
  const startInterview = async () => {
    setStatus('connecting');
    const topic = topics.find((t) => t.id === selectedTopic)!;
    const shuffled = [...topic.questions].sort(() => Math.random() - 0.5);
    const systemMsg = buildSystemPrompt(topic.label, shuffled);

    const initialMessages: Message[] = [{ role: 'system', content: systemMsg }];
    setMessages(initialMessages);
    setChat([]);
    setQuestionCount(0);

    setIsAiThinking(true);
    setCurrentAiText('');

    try {
      ttsBufferRef.current = '';
      const fullResponse = await chatStream(selectedModel, initialMessages, (chunk) => {
        setCurrentAiText((prev) => prev + chunk);
        flushTTS(chunk);
      });

      flushTTS('', true); // flush remaining buffer
      const assistantMsg: Message = { role: 'assistant', content: fullResponse };
      setMessages((prev) => [...prev, assistantMsg]);
      setChat((prev) => [...prev, { role: 'assistant', content: fullResponse, timestamp: new Date() }]);
      setCurrentAiText('');
      setQuestionCount(1);
      setStatus('interview');
    } catch (err) {
      setChat([{ role: 'assistant', content: '❌ Failed to connect to Ollama. Make sure it\'s running.', timestamp: new Date() }]);
      setStatus('setup');
    } finally {
      setIsAiThinking(false);
    }
  };

  // Submit user answer
  const submitAnswer = async () => {
    if (!transcript.trim()) return;

    stopListening();
    stopSpeaking();

    const userText = transcript.trim();
    const userMsg: Message = { role: 'user', content: userText };

    setChat((prev) => [...prev, { role: 'user', content: userText, timestamp: new Date() }]);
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

      flushTTS('', true); // flush remaining
      const assistantMsg: Message = { role: 'assistant', content: fullResponse };
      setMessages((prev) => [...prev, assistantMsg]);
      setChat((prev) => [...prev, { role: 'assistant', content: fullResponse, timestamp: new Date() }]);
      setCurrentAiText('');
      setQuestionCount((q) => q + 1);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setChat((prev) => [...prev, { role: 'assistant', content: '❌ Error getting response. Is Ollama still running?', timestamp: new Date() }]);
      }
    } finally {
      setIsAiThinking(false);
    }
  };

  // End interview
  const endInterview = () => {
    abortRef.current?.abort();
    stopListening();
    stopSpeaking();
    setStatus('ended');
  };

  // Restart
  const restart = () => {
    setStatus('setup');
    setChat([]);
    setMessages([]);
    setCurrentAiText('');
    setQuestionCount(0);
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold bg-gradient-to-r from-primary via-accent-cyan to-accent-green bg-clip-text text-transparent tracking-tight mb-2">
          🎙️ Mock Conversation
        </h1>
        <p className="text-secondary text-base max-w-xl">
          Practice speaking German with a local AI tutor. Speak your answers out loud to train your pronunciation and fluency.
        </p>
      </div>

      {/* Setup Screen */}
      {status === 'setup' && (
        <div className="space-y-6 animate-in">
          {/* Ollama Check */}
          <div className={cn(
            'rounded-xl border p-4 flex items-center gap-3',
            ollamaOk === true ? 'border-easy/30 bg-easy/5' : ollamaOk === false ? 'border-hard/30 bg-hard/5' : 'border-border bg-card'
          )}>
            {ollamaOk === null && <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />}
            {ollamaOk === true && <div className="w-3 h-3 rounded-full bg-easy animate-pulse" />}
            {ollamaOk === false && <AlertCircle className="w-5 h-5 text-hard" />}
            <div>
              <p className="text-sm font-semibold text-foreground">
                {ollamaOk === null ? 'Checking Ollama...' : ollamaOk ? `Ollama connected` : 'Ollama not running'}
              </p>
              {ollamaOk === false && (
                <p className="text-xs text-muted-foreground mt-1">Run <code className="px-1.5 py-0.5 rounded bg-card text-xs font-mono">ollama serve</code> in terminal</p>
              )}
            </div>
          </div>

          {/* Kokoro TTS Check */}
          <div className={cn(
            'rounded-xl border p-4 flex items-center gap-3',
            kokoroAvailable ? 'border-easy/30 bg-easy/5' : 'border-medium/30 bg-medium/5'
          )}>
            <div className={cn('w-3 h-3 rounded-full', kokoroAvailable ? 'bg-easy animate-pulse' : 'bg-medium')} />
            <div>
              <p className="text-sm font-semibold text-foreground">
                {kokoroAvailable ? '🎙️ Kokoro TTS — natural voice active' : '🔇 Kokoro TTS not running — using browser voice'}
              </p>
              {!kokoroAvailable && (
                <p className="text-xs text-muted-foreground mt-1">
                  Run <code className="px-1.5 py-0.5 rounded bg-card text-xs font-mono">cd tts-server && source .venv/bin/activate && python server.py</code>
                </p>
              )}
            </div>
          </div>

          {/* Browser check */}
          {!isSupported && (
            <div className="rounded-xl border border-medium/30 bg-medium/5 p-4 flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-medium" />
              <p className="text-sm text-foreground">Speech recognition not available. <strong>Open this in Chrome</strong> for voice support.</p>
            </div>
          )}

          {/* Topic Selection */}
          <div>
            <h2 className="text-lg font-bold text-foreground mb-3">Choose Conversation Topic</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {topics.map((topic) => (
                <button
                  key={topic.id}
                  className={cn(
                    'rounded-xl border p-4 text-left cursor-pointer transition-all font-sans',
                    selectedTopic === topic.id
                      ? 'border-primary/40 bg-primary/10'
                      : 'border-border bg-card hover:border-border/50'
                  )}
                  onClick={() => setSelectedTopic(topic.id)}
                >
                  <span className="text-base font-semibold text-foreground">{topic.label}</span>
                  <span className="text-xs text-muted-foreground ml-2">({topic.questions.length} questions)</span>
                </button>
              ))}
            </div>
          </div>

          {/* Model Selection */}
          {availableModels.length > 0 && (
            <div>
              <h2 className="text-lg font-bold text-foreground mb-3">AI Model</h2>
              <select
                className="w-full px-4 py-3 rounded-xl border border-border bg-card text-foreground text-sm font-sans cursor-pointer outline-none focus:border-primary transition-colors"
                value={selectedModel}
                onChange={(e) => {
                  setSelectedModel(e.target.value);
                  warmModel(e.target.value);
                }}
              >
                {availableModels.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Voice Selection */}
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
              <p className="text-xs text-muted-foreground mt-2">
                💡 For better voices: <strong>System Settings → Accessibility → Spoken Content → System Voice → Manage Voices</strong> — download &quot;Premium&quot; or &quot;Enhanced&quot; voices
              </p>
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

          {/* Start Button */}
          <button
            className="w-full py-4 rounded-xl bg-gradient-to-r from-primary to-accent-purple text-white font-bold text-lg cursor-pointer hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
            disabled={!ollamaOk}
            onClick={startInterview}
          >
            🎤 Start Conversation
          </button>
        </div>
      )}

      {/* Connecting */}
      {status === 'connecting' && (
        <div className="rounded-xl border border-border bg-card p-12 text-center animate-in">
          <Loader2 className="w-10 h-10 animate-spin text-primary mx-auto mb-4" />
          <p className="text-lg font-semibold text-foreground">Setting up your conversation...</p>
          <p className="text-sm text-muted-foreground mt-1">The AI tutor is preparing the first question</p>
        </div>
      )}

      {/* Interview Session */}
      {(status === 'interview' || status === 'ended') && (
        <div className="space-y-4">
          {/* Controls bar */}
          <div className="flex items-center justify-between rounded-xl border border-border bg-card p-3">
            <div className="flex items-center gap-3">
              <span className="text-sm text-muted-foreground">Q{questionCount}</span>
              <button
                className="p-2 rounded-lg border border-border hover:bg-accent transition-colors cursor-pointer"
                onClick={() => setTtsEnabled(!ttsEnabled)}
                title={ttsEnabled ? 'Mute AI voice' : 'Unmute AI voice'}
              >
                {ttsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
            </div>
            {status === 'interview' ? (
              <button
                className="px-4 py-2 rounded-lg bg-hard/15 text-hard border border-hard/25 text-sm font-medium cursor-pointer hover:bg-hard/25 transition-colors"
                onClick={endInterview}
              >
                End Conversation
              </button>
            ) : (
              <button
                className="px-4 py-2 rounded-lg bg-primary/15 text-primary border border-primary/25 text-sm font-medium cursor-pointer hover:bg-primary/25 transition-colors"
                onClick={restart}
              >
                New Conversation
              </button>
            )}
          </div>

          {/* Chat log */}
          <div className="rounded-xl border border-border bg-card p-4 max-h-[400px] overflow-y-auto space-y-4">
            {chat.map((entry, i) => (
              <div key={i} className={cn('flex gap-3', entry.role === 'user' && 'flex-row-reverse')}>
                <div className={cn(
                  'w-8 h-8 rounded-full flex items-center justify-center shrink-0',
                  entry.role === 'assistant' ? 'bg-primary/15 text-primary' : 'bg-easy/15 text-easy'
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

            {/* AI streaming response */}
            {(isAiThinking || currentAiText) && (
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-primary/15 text-primary">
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

          {/* Voice Input Panel */}
          {status === 'interview' && (
            <div className="rounded-xl border border-border bg-card p-5">
              {/* Transcript preview */}
              {(transcript || isListening) && (
                <div className="mb-4 p-3 rounded-lg bg-accent/50 border border-border min-h-[60px]">
                  <p className="text-xs font-semibold text-muted-foreground mb-1">Your answer:</p>
                  <p className="text-sm text-foreground leading-relaxed">
                    {transcript || <span className="text-muted-foreground italic">Listening...</span>}
                  </p>
                </div>
              )}

              {/* Voice Controls */}
              <div className="flex items-center justify-center gap-4">
                {!isListening ? (
                  <button
                    className="group flex items-center gap-3 px-8 py-4 rounded-2xl bg-gradient-to-r from-primary to-accent-purple text-white font-bold text-base cursor-pointer hover:opacity-90 transition-all disabled:opacity-40"
                    onClick={() => startListening(systemLang)}
                    disabled={isAiThinking || isSpeaking}
                  >
                    <Mic className="w-5 h-5 group-hover:scale-110 transition-transform" />
                    Record Answer
                  </button>
                ) : (
                  <>
                    <button
                      className="flex items-center gap-3 px-6 py-4 rounded-2xl bg-hard/15 text-hard border-2 border-hard/30 font-bold text-sm cursor-pointer hover:bg-hard/25 transition-all"
                      onClick={() => { stopListening(); }}
                    >
                      <Square className="w-4 h-4" />
                      Stop
                    </button>
                    <button
                      className="flex items-center gap-3 px-8 py-4 rounded-2xl bg-easy/15 text-easy border-2 border-easy/30 font-bold text-sm cursor-pointer hover:bg-easy/25 transition-all disabled:opacity-40"
                      onClick={submitAnswer}
                      disabled={!transcript.trim()}
                    >
                      <Play className="w-4 h-4" />
                      Submit
                    </button>
                  </>
                )}
              </div>

              {/* Mic indicator */}
              {isListening && (
                <div className="flex items-center justify-center gap-2 mt-3">
                  <div className="w-2 h-2 rounded-full bg-hard animate-pulse" />
                  <span className="text-xs text-muted-foreground">Recording... Speak clearly</span>
                </div>
              )}

              {sttError && (
                <p className="text-xs text-hard text-center mt-2">{sttError}</p>
              )}
            </div>
          )}

          {/* End summary */}
          {status === 'ended' && (
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-6 text-center animate-in">
              <p className="text-lg font-bold text-foreground mb-2">Conversation Complete ✅</p>
              <p className="text-sm text-secondary mb-1">
                You answered {questionCount - 1} question{questionCount - 1 !== 1 ? 's' : ''} on {topics.find((t) => t.id === selectedTopic)?.label}
              </p>
              <p className="text-xs text-muted-foreground">Scroll up to review the conversation. Practice makes perfect!</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default InterviewSimulator;
