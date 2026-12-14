import { useCallback, useEffect, useRef, useState } from 'react';
import { LANGUAGE_META } from '../i18n/translations.ts';
import type { LanguageCode } from '../types.ts';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  [index: number]: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: {
    [index: number]: SpeechRecognitionResultLike;
  };
}
interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export function useMediVoice(language: LanguageCode) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [lastSpokenText, setLastSpokenText] = useState<string>(LANGUAGE_META[language].welcomePrompt);
  const [transcript, setTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [availableVoicesCount, setAvailableVoicesCount] = useState(0);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const speechRecognitionSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    );

  const speechSynthesisSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!speechSynthesisSupported) return;
    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      setAvailableVoicesCount(voices.length);
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [speechSynthesisSupported]);

  const stopSpeaking = useCallback(() => {
    if (!speechSynthesisSupported) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, [speechSynthesisSupported]);

  const speak = useCallback(
    (text: string, overrideLang?: LanguageCode) => {
      const targetLang = overrideLang || language;
      setLastSpokenText(text);
      if (!speechSynthesisSupported) {
        setVoiceError('Text-to-speech is not supported in this browser.');
        return;
      }
      setVoiceError(null);
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const speechLang = LANGUAGE_META[targetLang].speechLang;
      utterance.lang = speechLang;
      utterance.rate = 0.94; // Slightly slower for elderly accessibility

      const voices = window.speechSynthesis.getVoices();
      const exactVoice =
        voices.find((v) => v.lang.toLowerCase() === speechLang.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(targetLang));
      if (exactVoice) {
        utterance.voice = exactVoice;
      }

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    },
    [language, speechSynthesisSupported]
  );

  const repeatInstructions = useCallback(() => {
    speak(lastSpokenText || LANGUAGE_META[language].welcomePrompt);
  }, [lastSpokenText, language, speak]);

  const startListening = useCallback(
    (onResult: (text: string) => void) => {
      if (!speechRecognitionSupported) {
        setVoiceError(
          'Speech recognition is not supported in this browser. Please type your concern in the input box.'
        );
        return;
      }

      setVoiceError(null);
      const Win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionInstance;
        webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
      };
      const RecognitionCtor = Win.SpeechRecognition || Win.webkitSpeechRecognition;
      if (!RecognitionCtor) return;

      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }

      const recognition = new RecognitionCtor();
      recognition.lang = LANGUAGE_META[language].speechLang;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        const spoken = event.results?.[0]?.[0]?.transcript || '';
        setTranscript(spoken);
        if (spoken.trim()) {
          onResult(spoken.trim());
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed') {
          setVoiceError('Microphone permission was denied. Please allow microphone access or type below.');
        } else if (event.error !== 'aborted') {
          setVoiceError(`Voice input could not capture audio (${event.error}). You can type instead.`);
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      try {
        recognition.start();
      } catch {
        setIsListening(false);
        setVoiceError('Could not start microphone. Please try again or type your message.');
      }
    },
    [language, speechRecognitionSupported]
  );

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setIsListening(false);
  }, []);

  return {
    isListening,
    isSpeaking,
    transcript,
    lastSpokenText,
    voiceError,
    availableVoicesCount,
    speechRecognitionSupported,
    speechSynthesisSupported,
    speak,
    repeatInstructions,
    stopSpeaking,
    startListening,
    stopListening,
    setLastSpokenText,
  };
}
