import { useState, useRef, useCallback } from 'react';

const SILENCE_TIMEOUT_MS = 1800;

interface SpeechRecognitionResult {
  transcript: string;
  isListening: boolean;
  isSupported: boolean;
  error: string | null;
  start: (lang?: string) => void;
  stop: () => void;
  startContinuous: (onSilence: (text: string) => void, lang?: string) => void;
  stopContinuous: () => void;
  isContinuous: boolean;
}

interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

export function useSpeechRecognition(): SpeechRecognitionResult {
  const [transcript, setTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isContinuous, setIsContinuous] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onSilenceRef = useRef<((text: string) => void) | null>(null);
  const continuousRef = useRef(false);
  const finalTranscriptRef = useRef('');
  const langRef = useRef('en-US');

  const SpeechRecognition =
    (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const isSupported = !!SpeechRecognition;

  const clearTimers = () => {
    if (silenceTimerRef.current) { clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null; }
  };

  const start = useCallback((lang: string = 'en-US') => {
    if (!SpeechRecognition) {
      setError('Speech recognition not supported. Use Chrome.');
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = lang;
    let finalT = '';

    recognition.onstart = () => { setIsListening(true); setError(null); setTranscript(''); finalT = ''; };
    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) finalT += event.results[i][0].transcript + ' ';
        else interim += event.results[i][0].transcript;
      }
      setTranscript(finalT + interim);
    };
    recognition.onerror = (e: any) => { if (e.error !== 'aborted') setError(`Speech error: ${e.error}`); setIsListening(false); };
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
  }, [SpeechRecognition]);

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setIsListening(false);
  }, []);

  const startContinuous = useCallback((onSilence: (text: string) => void, lang: string = 'en-US') => {
    if (!SpeechRecognition) return;
    onSilenceRef.current = onSilence;
    langRef.current = lang;
    continuousRef.current = true;
    setIsContinuous(true);

    const launch = () => {
      if (!continuousRef.current) return;
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = langRef.current;
      finalTranscriptRef.current = '';

      recognition.onstart = () => { setIsListening(true); setError(null); setTranscript(''); };
      recognition.onresult = (event: SpeechRecognitionEvent) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) finalTranscriptRef.current += event.results[i][0].transcript + ' ';
          else interim += event.results[i][0].transcript;
        }
        const text = finalTranscriptRef.current + interim;
        setTranscript(text);

        clearTimers();
        if (text.trim()) {
          silenceTimerRef.current = setTimeout(() => {
            const final = finalTranscriptRef.current.trim() || text.trim();
            if (final && onSilenceRef.current) { recognition.stop(); onSilenceRef.current(final); }
          }, SILENCE_TIMEOUT_MS);
        }
      };
      recognition.onerror = (e: any) => {
        if (e.error === 'no-speech' || e.error === 'aborted') {
          if (continuousRef.current) setTimeout(launch, 200);
          return;
        }
        setError(`Speech error: ${e.error}`); setIsListening(false);
      };
      recognition.onend = () => {
        setIsListening(false);
        if (continuousRef.current && !finalTranscriptRef.current.trim()) setTimeout(launch, 200);
      };
      recognitionRef.current = recognition;
      recognition.start();
    };
    launch();
  }, [SpeechRecognition]);

  const stopContinuous = useCallback(() => {
    continuousRef.current = false;
    onSilenceRef.current = null;
    clearTimers();
    setIsContinuous(false);
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setIsListening(false);
    setTranscript('');
  }, []);

  return {
    transcript, isListening, isSupported, error, isContinuous,
    start, stop, startContinuous, stopContinuous,
  };
}
