import { useState, useEffect, type FC } from 'react';
import { cn } from '@/lib/utils';
import { Menu, X, Sun, Moon } from 'lucide-react';

const sections = [
  { id: 'home', label: 'Overview', icon: '🗺️' },
  { id: 'interview', label: 'Mock Conversation', icon: '🎙️' },
  { id: 'trainer', label: 'AI Tutor', icon: '🧠' },
  { id: 'vocabulary', label: 'Vocabulary', icon: '📚' },
  { id: 'grammar', label: 'Grammar', icon: '🧱' },
  { id: 'phrases', label: 'Essential Phrases', icon: '🗣️' },
  { id: 'culture', label: 'Culture & Rules', icon: '🍺' },
  { id: 'flashcards', label: 'Spaced Repetition', icon: '🔁' },
] as const;

interface SidebarProps {
  activeSection: string;
  onNavigate: (id: string) => void;
  questionCounts: Record<string, number>;
}

const Sidebar: FC<SidebarProps> = ({ activeSection, onNavigate, questionCounts }) => {
  const [collapsed, setCollapsed] = useState(true);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('theme') as 'dark' | 'light') || 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  return (
    <>
      <button
        className="fixed top-4 left-4 z-[200] w-11 h-11 rounded-xl bg-card border border-border text-foreground text-lg flex items-center justify-center cursor-pointer lg:hidden"
        onClick={() => setCollapsed(!collapsed)}
        aria-label="Toggle sidebar"
      >
        {collapsed ? <Menu className="w-5 h-5" /> : <X className="w-5 h-5" />}
      </button>

      <aside
        className={cn(
          'fixed left-0 top-0 bottom-0 w-[280px] bg-sidebar border-r border-sidebar-border flex flex-col z-[100] transition-transform duration-250 overflow-y-auto',
          collapsed && 'max-lg:-translate-x-full'
        )}
      >
        <div className="px-5 pt-6 pb-4 border-b border-sidebar-border">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🥨</span>
            <div className="flex-1 min-w-0">
              <h1 className="text-base font-bold text-foreground leading-tight">Learn German</h1>
            </div>
            <button
              className="w-9 h-9 rounded-lg bg-card border border-border flex items-center justify-center text-secondary hover:text-foreground hover:bg-accent transition-all cursor-pointer"
              onClick={toggleTheme}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <nav className="flex-1 p-3 flex flex-col gap-1">
          {sections.map((section) => (
            <button
              key={section.id}
              className={cn(
                'flex items-center gap-3 px-4 py-3 rounded-xl border-none text-sm font-medium cursor-pointer transition-all text-left w-full font-sans',
                activeSection === section.id
                  ? 'bg-sidebar-active text-sidebar-active-foreground'
                  : 'bg-transparent text-sidebar-foreground hover:bg-accent/50 hover:text-foreground'
              )}
              onClick={() => {
                onNavigate(section.id);
                if (window.innerWidth < 1024) setCollapsed(true);
              }}
            >
              <span className="text-lg w-6 text-center">{section.icon}</span>
              <span className="flex-1">{section.label}</span>
              {questionCounts[section.id] !== undefined && (
                <span className="text-[0.7rem] font-semibold px-2 py-0.5 rounded-lg bg-primary/15 text-primary">
                  {questionCounts[section.id]}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="px-5 py-4 border-t border-sidebar-border">
          <p className="text-xs text-muted-foreground text-center">💡 Click notes to expand translations</p>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
