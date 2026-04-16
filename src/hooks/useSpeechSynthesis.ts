import { useState, useCallback, useEffect, useRef } from 'react';

export interface TTSVoice {
  id: string;
  name: string;
  lang: string;
}

interface SpeechSynthesisResult {
  speak: (text: string) => void;
  speakStreaming: (text: string) => void;
  stop: () => void;
  isSpeaking: boolean;
  voices: TTSVoice[];
  selectedVoice: string;
  setSelectedVoice: (id: string) => void;
  kokoroAvailable: boolean;
}

function stripMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' code example ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/#{1,6}\s+/g, '')
    .replace(/^[-*]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/[✅⚠️❌🎙️🧠💡]/g, '')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, ' ')
    .trim();
}

const KOKORO_VOICES: TTSVoice[] = [
  { id: 'af_bella', name: '🎙️ Kokoro Bella', lang: 'en-US' },
  { id: 'af_sarah', name: '🎙️ Kokoro Sarah', lang: 'en-US' },
  { id: 'am_adam', name: '🎙️ Kokoro Adam', lang: 'en-US' },
  { id: 'am_michael', name: '🎙️ Kokoro Michael', lang: 'en-US' },
];

export function useSpeechSynthesis(): SpeechSynthesisResult {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [browserVoices, setBrowserVoices] = useState<TTSVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState('');
  const [kokoroAvailable, setKokoroAvailable] = useState(false);
  
  const voices = kokoroAvailable ? KOKORO_VOICES : browserVoices;

  // Make sure we don't have a stranded native voice selected if Kokoro overtakes the list
  useEffect(() => {
    if (kokoroAvailable && selectedVoice && !KOKORO_VOICES.find(v => v.id === selectedVoice)) {
      setSelectedVoice('af_bella');
    }
  }, [kokoroAvailable, selectedVoice]);

  const currentAudioQueue = useRef<HTMLAudioElement[]>([]);
  const currentPlayingAudio = useRef<HTMLAudioElement | null>(null);

  // Check Kokoro availability
  useEffect(() => {
    fetch('http://localhost:3001/api/status')
      .then(res => res.json())
      .then(data => {
        if (data.server === 'ok') {
          // Assume Kokoro is available if server is up for now
          setKokoroAvailable(true);
        }
      })
      .catch(() => {
        setKokoroAvailable(false);
      });
  }, []);

  // Load native macOS/Browser voices
  useEffect(() => {
    const loadVoices = () => {
      const sysVoices = window.speechSynthesis.getVoices();
      if (sysVoices.length > 0) {
        setBrowserVoices(sysVoices.map((v) => ({ id: v.name, name: v.name, lang: v.lang })));
        
        // Prefer German voices natively
        const germanVoices = sysVoices.filter(v => v.lang.startsWith('de'));
        const defaultFallback = germanVoices.length > 0 ? germanVoices[0].name : sysVoices[0]?.name;
        
        const saved = localStorage.getItem('tts-voice');
        const defaultVoice = saved && sysVoices.find((v) => v.name === saved)
          ? saved 
          : (defaultFallback || '');
        
        setSelectedVoice(defaultVoice);
      }
    };
    
    // Chrome/Safari requires this event to catch delayed voice loading
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }, []);

  // Save selection
  useEffect(() => {
    if (selectedVoice) localStorage.setItem('tts-voice', selectedVoice);
  }, [selectedVoice]);

  const fallbackQueueSpeech = useCallback((clean: string, cancelFirst: boolean) => {
    if (cancelFirst) window.speechSynthesis.cancel();
    
    const utt = new SpeechSynthesisUtterance(clean);
    utt.voice = window.speechSynthesis.getVoices().find(v => v.name === selectedVoice) || null;
    utt.lang = utt.voice?.lang || 'de-DE';
    
    utt.onstart = () => setIsSpeaking(true);
    utt.onend = () => {
      if (!window.speechSynthesis.pending) setIsSpeaking(false);
    };
    utt.onerror = () => {
      if (!window.speechSynthesis.pending) setIsSpeaking(false);
    };
    
    window.speechSynthesis.speak(utt);
  }, [selectedVoice]);

  const playNextKokoro = useCallback(() => {
    if (currentAudioQueue.current.length > 0) {
      const next = currentAudioQueue.current.shift();
      if (next) {
        currentPlayingAudio.current = next;
        next.play().catch(e => {
            console.error('Kokoro play error', e);
            setKokoroAvailable(false);
            setIsSpeaking(false);
        });
      }
    } else {
      currentPlayingAudio.current = null;
      setIsSpeaking(false);
    }
  }, []);

  /** Core speech function using Kokoro (if available) or Web Speech API queue */
  const queueSpeech = useCallback((text: string, cancelFirst: boolean) => {
    const clean = stripMarkdown(text);
    if (!clean) return;
    
    if (cancelFirst) {
      window.speechSynthesis.cancel();
      if (currentPlayingAudio.current) {
        currentPlayingAudio.current.pause();
        currentPlayingAudio.current.currentTime = 0;
        currentPlayingAudio.current = null;
      }
      currentAudioQueue.current = [];
    }
    
    if (kokoroAvailable) {
      const voiceId = selectedVoice || 'af_bella';
      const url = `http://localhost:3001/api/tts?text=${encodeURIComponent(clean)}&voice=${encodeURIComponent(voiceId)}`;
      const audio = new Audio(url);
      
      audio.onplay = () => setIsSpeaking(true);
      audio.onended = () => playNextKokoro();
      audio.onerror = () => {
        console.warn('Kokoro TTS failed, falling back...');
        setKokoroAvailable(false);
        fallbackQueueSpeech(clean, cancelFirst);
      };

      if (!currentPlayingAudio.current) {
        currentPlayingAudio.current = audio;
        audio.play().catch((e) => {
          console.warn('Audio play failed, falling back', e);
          setKokoroAvailable(false);
          fallbackQueueSpeech(clean, cancelFirst);
        });
      } else {
        currentAudioQueue.current.push(audio);
      }
    } else {
      fallbackQueueSpeech(clean, cancelFirst);
    }
  }, [kokoroAvailable, selectedVoice, fallbackQueueSpeech, playNextKokoro]);

  /** Speak a single chunk, interrupting anything currently playing */
  const speak = useCallback((text: string) => queueSpeech(text, true), [queueSpeech]);
  
  /** Add to queue without interrupting */
  const speakStreaming = useCallback((text: string) => queueSpeech(text, false), [queueSpeech]);

  const stop = useCallback(() => {
    window.speechSynthesis.cancel();
    if (currentPlayingAudio.current) {
      currentPlayingAudio.current.pause();
      currentPlayingAudio.current = null;
    }
    currentAudioQueue.current = [];
    setIsSpeaking(false);
  }, []);

  return { // Return states
    speak, 
    speakStreaming, 
    stop, 
    isSpeaking, 
    voices, 
    selectedVoice, 
    setSelectedVoice, 
    kokoroAvailable
  };
}
