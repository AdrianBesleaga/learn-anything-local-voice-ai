import { useState, useRef, useCallback, type FC } from 'react';
import { Play, RotateCcw, CheckCircle2, XCircle, Terminal } from 'lucide-react';

interface CodePlaygroundProps {
  starterCode: string;
  testCases: string;
  problemTitle: string;
}

const CodePlayground: FC<CodePlaygroundProps> = ({ starterCode, testCases, problemTitle }) => {
  const [code, setCode] = useState(starterCode);
  const [tests, setTests] = useState(testCases);
  const [output, setOutput] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [activeTab, setActiveTab] = useState<'code' | 'tests'>('code');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const testsRef = useRef<HTMLTextAreaElement>(null);

  const runCode = useCallback(() => {
    setIsRunning(true);
    setOutput([]);
    setHasError(false);

    // Small delay for visual feedback
    setTimeout(() => {
      const logs: string[] = [];
      const startTime = performance.now();

      // Override console.log to capture output
      const originalLog = console.log;
      const originalError = console.error;
      const originalWarn = console.warn;

      console.log = (...args: unknown[]) => {
        logs.push(args.map(a =>
          typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a)
        ).join(' '));
      };
      console.error = (...args: unknown[]) => {
        logs.push('❌ ' + args.map(a => String(a)).join(' '));
      };
      console.warn = (...args: unknown[]) => {
        logs.push('⚠️ ' + args.map(a => String(a)).join(' '));
      };

      try {
        // Combine user code + test cases and execute
        const fullCode = code + '\n\n' + tests;
        const fn = new Function(fullCode);
        fn();

        const elapsed = (performance.now() - startTime).toFixed(1);
        logs.push(`\n✅ Executed in ${elapsed}ms`);
      } catch (err: unknown) {
        setHasError(true);
        if (err instanceof Error) {
          logs.push(`\n❌ Error: ${err.message}`);
          if (err.stack) {
            // Extract relevant line from stack
            const lines = err.stack.split('\n');
            const evalLine = lines.find(l => l.includes('Function'));
            if (evalLine) {
              const match = evalLine.match(/<anonymous>:(\d+):(\d+)/);
              if (match) {
                logs.push(`   at line ${match[1]}, column ${match[2]}`);
              }
            }
          }
        } else {
          logs.push(`\n❌ Error: ${String(err)}`);
        }
      } finally {
        console.log = originalLog;
        console.error = originalError;
        console.warn = originalWarn;
      }

      setOutput(logs);
      setIsRunning(false);
    }, 50);
  }, [code, tests]);

  const resetCode = useCallback(() => {
    setCode(starterCode);
    setTests(testCases);
    setOutput([]);
    setHasError(false);
  }, [starterCode, testCases]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Tab key inserts 2 spaces instead of changing focus
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const value = target.value;
      const newValue = value.substring(0, start) + '  ' + value.substring(end);
      if (activeTab === 'code') {
        setCode(newValue);
      } else {
        setTests(newValue);
      }
      // Restore cursor position
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
    // Ctrl/Cmd + Enter to run
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      runCode();
    }
  };

  return (
    <div className="mt-4 rounded-xl border border-border bg-[#0d1117] overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-[#161b22]">
        <div className="flex items-center gap-3">
          <Terminal className="w-4 h-4 text-primary" />
          <span className="text-xs font-semibold text-secondary uppercase tracking-wide">Playground</span>
          <span className="text-xs text-muted-foreground">— {problemTitle}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={resetCode}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-card text-xs font-medium text-secondary hover:text-foreground hover:bg-accent transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            onClick={runCode}
            disabled={isRunning}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-green-600 hover:bg-green-500 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Play className="w-3.5 h-3.5" />
            {isRunning ? 'Running...' : 'Run (⌘↵)'}
          </button>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex border-b border-border bg-[#161b22]">
        <button
          onClick={() => setActiveTab('code')}
          className={`px-4 py-2 text-xs font-medium transition-all cursor-pointer ${
            activeTab === 'code'
              ? 'text-primary border-b-2 border-primary bg-[#0d1117]'
              : 'text-secondary hover:text-foreground'
          }`}
        >
          📝 Solution
        </button>
        <button
          onClick={() => setActiveTab('tests')}
          className={`px-4 py-2 text-xs font-medium transition-all cursor-pointer ${
            activeTab === 'tests'
              ? 'text-primary border-b-2 border-primary bg-[#0d1117]'
              : 'text-secondary hover:text-foreground'
          }`}
        >
          🧪 Test Cases
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-border">
        {/* Code editor */}
        <div className="relative">
          <textarea
            ref={activeTab === 'code' ? textareaRef : testsRef}
            className="w-full h-[350px] p-4 bg-transparent text-[#e6edf3] font-mono text-sm leading-relaxed resize-none outline-none"
            value={activeTab === 'code' ? code : tests}
            onChange={(e) => activeTab === 'code' ? setCode(e.target.value) : setTests(e.target.value)}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            style={{ tabSize: 2 }}
          />
        </div>

        {/* Output panel */}
        <div className="bg-[#0a0e14]">
          <div className="px-4 py-2 border-b border-border bg-[#111620] flex items-center gap-2">
            {output.length > 0 && !hasError && <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />}
            {hasError && <XCircle className="w-3.5 h-3.5 text-red-400" />}
            <span className="text-xs font-medium text-secondary uppercase tracking-wide">Output</span>
          </div>
          <div className="h-[350px] overflow-auto p-4">
            {output.length === 0 ? (
              <div className="text-muted-foreground text-sm italic">
                Click "Run" or press ⌘+Enter to see output...
              </div>
            ) : (
              <pre className="text-sm font-mono text-[#e6edf3] whitespace-pre-wrap leading-relaxed">
                {output.map((line, i) => (
                  <div
                    key={i}
                    className={
                      line.startsWith('❌') ? 'text-red-400' :
                      line.startsWith('✅') ? 'text-green-400' :
                      line.startsWith('⚠️') ? 'text-yellow-400' :
                      ''
                    }
                  >
                    {line}
                  </div>
                ))}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CodePlayground;
