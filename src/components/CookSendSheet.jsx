import React, { useEffect, useMemo, useState } from 'react';
import { prepareCookText, openWhatsAppText, markCookSent } from '../utils/cook';
import {
  DELIVERY_METHODS, getDeliveryMethods, makeVoiceNote, makeMenuPdf,
  speak, stopSpeaking, shareOrDownload, canShareFile, browserVoiceAvailable,
} from '../utils/cookDelivery';
import { transliterateMessage } from '../utils/groq';

const fmt12 = (hhmm) => {
  const [h, m] = String(hhmm || '08:00').split(':').map(Number);
  const d = new Date();
  d.setHours(h || 8, m || 0, 0, 0);
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
};

// Prepares every enabled delivery format, then offers one button per format
// (each share needs its own tap — browsers require a fresh gesture per share).
export default function CookSendSheet({
  profile, day, tomorrow, onClose, onSent, preview = false, only = null,
}) {
  const methods = only ? [only] : getDeliveryMethods();
  const cookName = profile?.cook?.name || 'your cook';
  const language = profile?.cook?.language || 'English';

  const [text, setText] = useState(null);
  const [translit, setTranslit] = useState(null);
  const [voice, setVoice] = useState(null);
  const [pdf, setPdf] = useState(null);
  const [err, setErr] = useState({});
  const [status, setStatus] = useState('');

  useEffect(() => {
    let alive = true;
    const fail = (k, e) => alive && setErr((x) => ({ ...x, [k]: e?.message || 'Failed' }));
    if (methods.includes('text')) {
      prepareCookText(profile, day).then(async (t) => {
        if (!alive) return;
        setText(t);
        if (preview && language !== 'English') {
          const tr = await transliterateMessage(t, language);
          if (alive) setTranslit(tr);
        }
      }).catch((e) => fail('text', e));
    }
    if (methods.includes('voice')) makeVoiceNote(profile, day, tomorrow).then((v) => alive && setVoice(v)).catch((e) => fail('voice', e));
    if (methods.includes('pdf')) makeMenuPdf(profile, day, tomorrow).then((f) => alive && setPdf(f)).catch((e) => fail('pdf', e));
    return () => { alive = false; stopSpeaking(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const voiceUrl = useMemo(() => (voice?.file ? URL.createObjectURL(voice.file) : null), [voice]);
  const pdfUrl = useMemo(() => (pdf ? URL.createObjectURL(pdf) : null), [pdf]);
  useEffect(() => () => { if (voiceUrl) URL.revokeObjectURL(voiceUrl); }, [voiceUrl]);
  useEffect(() => () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl); }, [pdfUrl]);

  const sent = (what) => {
    markCookSent();
    setStatus(what);
    onSent && onSent();
  };

  const sendText = () => {
    openWhatsAppText(profile, text);
    sent('Opened WhatsApp with the message.');
  };

  const shareVoice = async () => {
    const r = await shareOrDownload(voice.file, `Menu for ${cookName}`);
    if (r !== 'cancelled') sent(r === 'shared' ? 'Voice note shared.' : 'Voice note downloaded — attach it in WhatsApp.');
  };

  const sharePdf = async () => {
    const r = await shareOrDownload(pdf, `Menu for ${cookName}`);
    if (r !== 'cancelled') sent(r === 'shared' ? 'PDF shared.' : 'PDF downloaded — print it or attach it in WhatsApp.');
  };

  const label = (id) => DELIVERY_METHODS.find((m) => m.id === id);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2 className="section-title">{preview ? 'Preview for ' : "Today's menu for "}{cookName}</h2>
        {preview && (
          <p className="subtitle" style={{ marginTop: -4 }}>
            This is what gets sent to {cookName} at {fmt12(profile?.cook?.sendTime)}.
          </p>
        )}

        {methods.includes('text') && (
          <div className="deliver-block">
            <div className="deliver-head">{label('text').icon} {label('text').label} · {language}</div>
            {err.text ? <p className="error-text">{err.text}</p> : !text ? (
              <p className="fineprint"><span className="spinner" />Translating…</p>
            ) : (
              <>
                <pre className="wa-bubble">{text}</pre>
                {preview && language !== 'English' && (
                  translit === null ? <p className="fineprint"><span className="spinner" />Checking the translation…</p> : (
                    <>
                      {translit.transliteration && (
                        <>
                          <div className="deliver-sub">Transliteration</div>
                          <pre className="translit">{translit.transliteration}</pre>
                        </>
                      )}
                      {translit.english && (
                        <>
                          <div className="deliver-sub">In English</div>
                          <pre className="translit">{translit.english}</pre>
                        </>
                      )}
                      {!translit.transliteration && !translit.english && (
                        <p className="fineprint">Couldn't generate a transliteration (AI unavailable).</p>
                      )}
                    </>
                  )
                )}
                <button className="btn btn-primary btn-block" onClick={sendText}>Send text on WhatsApp</button>
              </>
            )}
          </div>
        )}

        {methods.includes('voice') && (
          <div className="deliver-block">
            <div className="deliver-head">{label('voice').icon} {label('voice').label}</div>
            {err.voice ? <p className="error-text">{err.voice}</p> : !voice ? (
              <p className="fineprint"><span className="spinner" />Preparing voice note…</p>
            ) : voice.file ? (
              <>
                <audio controls src={voiceUrl} className="voice-player" />
                <button className="btn btn-primary btn-block" onClick={shareVoice}>
                  {canShareFile(voice.file) ? 'Share voice note to WhatsApp' : 'Download voice note'}
                </button>
              </>
            ) : (
              <>
                <button className="btn btn-secondary btn-block" onClick={() => speak(voice.text, voice.lang)}>▶ Play in {voice.language}</button>
                <p className="fineprint">
                  {browserVoiceAvailable(voice.lang)
                    ? `Sopa can read this aloud in ${voice.language} on your phone, but browsers can't save that speech as an audio file. To send it, hold WhatsApp's mic button while it plays, or send the text/PDF.`
                    : `This device has no ${voice.language} voice installed. Add one in your phone's text-to-speech settings, or send the text/PDF.`}
                </p>
              </>
            )}
          </div>
        )}

        {methods.includes('pdf') && (
          <div className="deliver-block">
            <div className="deliver-head">{label('pdf').icon} {label('pdf').label}</div>
            {err.pdf ? <p className="error-text">{err.pdf}</p> : !pdf ? (
              <p className="fineprint"><span className="spinner" />Building the PDF…</p>
            ) : (
              <div className="row">
                <a className="btn btn-ghost btn-block" href={pdfUrl} target="_blank" rel="noopener noreferrer">Open</a>
                <button className="btn btn-primary btn-block" onClick={sharePdf}>
                  {canShareFile(pdf) ? 'Share PDF' : 'Download PDF'}
                </button>
              </div>
            )}
          </div>
        )}

        {status && <p className="fineprint" style={{ color: 'var(--forest)' }}>✓ {status}</p>}
        <button className="btn btn-ghost btn-block" onClick={onClose} style={{ marginTop: 10 }}>Done</button>
      </div>
    </div>
  );
}
