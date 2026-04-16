import { useState, useRef, useEffect, FC } from 'react';
import { Send, Loader2, Bot, User, BrainCircuit } from 'lucide-react';
import { cn } from '@/lib/utils';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface MentorChatProps {
  questionContext: string;
  answerContext: string;
  onClose: () => void;
}

const MentorChat: FC<MentorChatProps> = ({ questionContext, answerContext, onClose }) => {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', content: "Hi! I'm your Socratic AI mentor. I've reviewed the problem and the official solution. What part are you stuck on?" }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMsg = input.trim();
    setInput('');
    const newMessages = [...messages, { role: 'user' as const, content: userMsg }];
    setMessages(newMessages);
    setIsLoading(true);

    try {
      const res = await fetch('http://localhost:3001/api/mentor/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          // use a small, fast model if available, fallback to general if needed.
          // In a real app we'd let the user select the local model in settings.
          model: 'qwen3:4b', 
          messages: newMessages.map(m => ({ role: m.role, content: m.content })),
          questionContext,
          answerContext
        }),
      });

      if (!res.ok) throw new Error('Failed to get response form Mentor');

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let assistantMsg = '';

      // Add empty assistant message that will be streamed into
      setMessages(prev => [...prev, { role: 'assistant', content: '' }]);

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          
          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split('\n');
          
          for (const line of lines) {
            if (line.trim()) {
              try {
                const parsed = JSON.parse(line);
                if (parsed.message?.content) {
                  assistantMsg += parsed.message.content;
                  setMessages(prev => {
                    const next = [...prev];
                    next[next.length - 1].content = assistantMsg;
                    return next;
                  });
                }
              } catch (e) {
                // partial JSON chunk, ignore and continue
              }
            }
          }
        }
      }
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { role: 'assistant', content: 'Oops! I lost connection to your local AI engine.' }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[500px] w-full bg-card border-t border-border mt-4 rounded-b-3xl overflow-hidden shadow-inner">
      <div className="flex items-center justify-between p-4 border-b border-border/50 bg-sidebar/50 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <BrainCircuit className="w-5 h-5 text-accent-purple" />
          <h3 className="font-bold text-sm tracking-wide">AI Socratic Mentor</h3>
        </div>
        <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-full bg-green-500/10 text-green-500 border border-green-500/20">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                Local & Private
            </span>
            <button onClick={onClose} className="text-sm text-muted-foreground hover:text-foreground">Close</button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg, i) => (
          <div key={i} className={cn("flex gap-3", msg.role === 'user' ? "flex-row-reverse" : "")}>
            <div className={cn(
              "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
              msg.role === 'user' ? "bg-primary text-primary-foreground" : "bg-accent-purple/20 text-accent-purple border border-accent-purple/30"
            )}>
              {msg.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
            </div>
            <div className={cn(
              "px-4 py-3 rounded-2xl max-w-[85%] text-sm",
              msg.role === 'user' 
                ? "bg-primary text-primary-foreground rounded-tr-none" 
                : "bg-sidebar border border-border rounded-tl-none prose prose-sm dark:prose-invert prose-p:leading-snug prose-p:my-1"
            )}>
              {msg.role === 'user' ? (
                  msg.content
              ) : (
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex gap-3">
             <div className="w-8 h-8 rounded-full bg-accent-purple/20 text-accent-purple border border-accent-purple/30 flex items-center justify-center shrink-0">
               <Bot className="w-4 h-4" />
             </div>
             <div className="px-5 py-3 rounded-2xl bg-sidebar border border-border rounded-tl-none flex items-center gap-1">
               <div className="w-1.5 h-1.5 rounded-full bg-accent-purple animate-bounce" style={{ animationDelay: '0ms' }}></div>
               <div className="w-1.5 h-1.5 rounded-full bg-accent-purple animate-bounce" style={{ animationDelay: '150ms' }}></div>
               <div className="w-1.5 h-1.5 rounded-full bg-accent-purple animate-bounce" style={{ animationDelay: '300ms' }}></div>
             </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSubmit} className="p-4 border-t border-border/50 bg-card">
        <div className="relative flex items-center">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isLoading}
            placeholder="Type your answer, or ask for a hint..."
            className="w-full pl-4 pr-12 py-3 rounded-xl bg-sidebar border border-border focus:outline-none focus:ring-2 focus:ring-accent-purple/50 focus:border-accent-purple text-sm transition-all text-foreground"
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="absolute right-2 p-2 rounded-lg bg-accent-purple text-white disabled:opacity-50 hover:opacity-90 transition-opacity"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </div>
        <p className="text-[10px] text-center text-muted-foreground mt-2 opacity-70">
            The Mentor checks your answers against the official solution to prevent hallucination.
        </p>
      </form>
    </div>
  );
};

export default MentorChat;
