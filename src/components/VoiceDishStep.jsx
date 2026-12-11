import React, { useEffect, useRef, useState } from 'react';
import { hasKey, transcribeAudio, extractDishesFromTranscript } from '../utils/groq';

const MAX_SECONDS = 30;
const DAY_MAP = { monday: 'Mon', tuesday: 'Tue', wednesday: 'Wed', thursday: 'Thu', friday: 'Fri', saturday: 'Sat', sunday: 'Sun' };

const SpeechRec = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
const canRecord = () => typeof window !== 'undefined' && !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

// Voice capture → transcript → dish matching. Calls onResult({ transcript, matchedNames, dayPreferences, eatOutDays }).
export default function VoiceDishStep({ dishNames, langHint = 'en-IN', onResult, matchedCount, onSkip }) {
  const [phase, setPhase] = useState('idle'); // idle | recording | thinking | done | error
  const [seconds, setSeconds] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [typed, setTyped] = useState('');
  const [error, setError] = useState('');
  const [showType, setShowType] = useState(false);

  const recRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const speechRef = useRef(null);
  const liveTextRef = useRef('');

  useEffect(() => () => {
    clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    try { speechRef.current?.abort(); } catch {}
  }, []);

  const analyse = async (text) => {
    const t = (text || '').trim();
    if (!t) {
      setPhase('error');
      setError("We didn't catch anything. Try again, or type it below.");
      setShowType(true);
      return;
    }
    setTranscript(t);
    setPhase('thinking');
    const r = await extractDishesFromTranscript(t, dishNames);
    const dayPreferences = {};
    Object.entries(r.day_preferences || {}).forEach(([d, names]) => { if (DAY_MAP[d]) dayPreferences[DAY_MAP[d]] = names; });
    onResult({
      transcript: t,
      matchedNames: r.enabled_dish_names,
      dayPreferences,
      eatOutDays: (r.eat_out_days || []).map((d) => DAY_MAP[d]).filter(Boolean),
    });
    setPhase('done');
  };

  const startTimer = (onLimit) => {
    setSeconds(0);
    const started = Date.now();
    timerRef.current = setInterval(() => {
      const s = Math.floor((Date.now() - started) / 1000);
      setSeconds(s);
      if (s >= MAX_SECONDS) onLimit();
    }, 250);
  };

  // Path A: record audio → Groq Whisper (handles Hinglish and Indian languages well).
  const startWhisper = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    streamRef.current = stream;
    chunksRef.current = [];
    const rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => { if (e.data.size) chunksRef.current.push(e.data); };
    rec.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
      setPhase('thinking');
      try {
        await analyse(await transcribeAudio(blob));
      } catch {
        setPhase('error');
        setError("Couldn't transcribe that. Try again, or type it below.");
        setShowType(true);
      }
    };
    recRef.current = rec;
    rec.start();
    setPhase('recording');
    startTimer(() => stop());
  };

  // Path B: browser speech recognition (no key needed; Chrome/Safari).
  const startBrowser = () => {
    const sr = new SpeechRec();
    sr.lang = langHint;
    sr.continuous = true;
    sr.interimResults = true;
    liveTextRef.current = '';
    sr.onresult = (e) => {
      let finalText = '';
      for (let i = 0; i < e.results.length; i++) finalText += `${e.results[i][0].transcript} `;
      liveTextRef.current = finalText;
      setTranscript(finalText);
    };
    sr.onerror = (e) => {
      if (e.error === 'not-allowed') {
        setPhase('error');
        setError('Microphone permission was denied.');
        setShowType(true);
      }
    };
    sr.onend = () => {
      clearInterval(timerRef.current);
      if (speechRef.current === sr) analyse(liveTextRef.current);
    };
    speechRef.current = sr;
    sr.start();
    setPhase('recording');
    startTimer(() => stop());
  };

  const start = async () => {
    setError('');
    setTranscript('');
    try {
      if (hasKey() && canRecord()) await startWhisper();
      else if (SpeechRec) startBrowser();
      else {
        setShowType(true);
        setError("Voice isn't supported in this browser — type it instead.");
      }
    } catch {
      setPhase('error');
      setError('Microphone permission was denied. You can type it instead.');
      setShowType(true);
    }
  };

  function stop() {
    clearInterval(timerRef.current);
    if (recRef.current && recRef.current.state === 'recording') recRef.current.stop();
    if (speechRef.current) { try { speechRef.current.stop(); } catch {} }
    recRef.current = null;
  }

  const recording = phase === 'recording';
  const progress = Math.min(1, seconds / MAX_SECONDS);

  return (
    <div className="voice-step">
      {phase !== 'done' && (
        <>
          <button
            type="button"
            className={`mic-btn ${recording ? 'recording' : ''}`}
            onClick={recording ? stop : start}
            disabled={phase === 'thinking'}
            aria-label={recording ? 'Stop recording' : 'Start recording'}
            style={{ '--p': progress }}
          >
            <span className="mic-ring" aria-hidden />
            <svg viewBox="0 0 24 24" width="44" height="44" aria-hidden>
              {recording
                ? <rect x="7" y="7" width="10" height="10" rx="2" fill="#fff" />
                : <path fill="#fff" d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2z" />}
            </svg>
          </button>
          <div className="mic-caption">
            {phase === 'thinking' ? (<><span className="spinner" />Matching dishes…</>)
              : recording ? `Listening… ${MAX_SECONDS - seconds}s` : 'Tap to talk'}
          </div>
          {recording && transcript && <p className="live-transcript">“{transcript}”</p>}
          <p className="fineprint center voice-example">
            e.g. “Weekdays it's eggs and toast, dal chawal or rajma for lunch, pasta some nights. Friday is pizza, Sunday poha. We eat out Saturday.”
          </p>
        </>
      )}

      {error && <p className="error-text center">{error}</p>}

      {phase === 'done' && (
        <div className="match-result">
          <div className="match-count">We matched {matchedCount} dish{matchedCount === 1 ? '' : 'es'} from what you said</div>
          <p className="fineprint">“{transcript}”</p>
          <button className="link-btn" onClick={() => { setPhase('idle'); setTranscript(''); }}>Record again</button>
        </div>
      )}

      {(showType || phase === 'error') && phase !== 'done' && (
        <div style={{ marginTop: 12 }}>
          <textarea
            className="textarea"
            rows={4}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="eggs on weekdays, poha on Sundays, pizza Fridays, dal chawal for dinner…"
          />
          <button className="btn btn-secondary btn-block" onClick={() => analyse(typed)} disabled={!typed.trim()} style={{ marginTop: 8 }}>
            Match dishes
          </button>
        </div>
      )}

      {phase !== 'done' && (
        <div className="voice-links">
          {!showType && <button className="link-btn" onClick={() => setShowType(true)}>Type instead</button>}
          <button className="link-btn" onClick={onSkip}>Skip and select manually</button>
        </div>
      )}
    </div>
  );
}
