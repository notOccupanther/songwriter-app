import { useState, useRef, useCallback } from 'react';

const SpeechRecognition =
  typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;

const ERROR_MESSAGES = {
  'not-allowed':         'Microphone access denied — allow it in your browser settings and try again.',
  'audio-capture':       'No microphone found. Check it\'s connected and not in use by another app.',
  'network':             'Speech recognition needs an internet connection (audio is processed online).',
  'service-not-allowed': 'Speech recognition blocked here. Make sure you\'re using Chrome on localhost.',
  'no-speech':           'No speech detected. Try speaking closer to the mic.',
  'aborted':             null, // user-initiated stop, no message needed
};

export function useSpeech() {
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState(null);
  const recRef = useRef(null);
  const supported = Boolean(SpeechRecognition);

  const start = useCallback((onFinal, options = {}) => {
    if (!SpeechRecognition) return;
    setError(null);

    const rec = new SpeechRecognition();
    rec.continuous = options.continuous ?? false;
    rec.interimResults = true;
    rec.lang = 'en-US';

    rec.onstart = () => setIsListening(true);
    rec.onend = () => { setIsListening(false); setInterimText(''); };

    rec.onresult = (e) => {
      let interim = '';
      let newFinal = '';
      // Only process results from e.resultIndex onwards (avoids re-processing old chunks in continuous mode)
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) newFinal += e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      setInterimText(interim);
      if (newFinal) onFinal?.(newFinal.trim());
    };

    rec.onerror = (e) => {
      setIsListening(false);
      setInterimText('');
      const msg = ERROR_MESSAGES[e.error];
      if (msg !== null) setError(msg ?? `Speech error: ${e.error}`);
    };

    recRef.current = rec;
    try {
      rec.start();
    } catch (e) {
      setError(`Could not start microphone: ${e.message}`);
    }
  }, []);

  const stop = useCallback(() => {
    recRef.current?.stop();
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return { isListening, interimText, error, clearError, supported, start, stop };
}
