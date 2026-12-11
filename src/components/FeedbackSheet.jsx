import React, { useState } from 'react';
import { locationLabel } from '../data/groceryApps';

const FEEDBACK_EMAIL = 'shaunakg11@gmail.com';

// Lightweight feedback form — opens the user's mail app with the message pre-filled.
export default function FeedbackSheet({ profile, prefill = '', onClose }) {
  const [text, setText] = useState(prefill);
  const [rating, setRating] = useState(5);

  const submit = (e) => {
    e.preventDefault();
    const subject = `Sopa feedback — ${locationLabel(profile?.location)}`;
    const body = `${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}\n\n${text}\n\n— ${profile?.userName || 'A Sopa user'}`;
    window.location.href = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    onClose();
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2 className="section-title">Share your experience</h2>
        <form onSubmit={submit}>
          <div className="star-row" role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                type="button"
                key={n}
                className={`star ${n <= rating ? 'on' : ''}`}
                onClick={() => setRating(n)}
                aria-label={`${n} star${n > 1 ? 's' : ''}`}
              >★</button>
            ))}
          </div>
          <textarea
            className="textarea"
            rows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="What's working? What should we fix?"
            autoFocus
          />
          <div className="row" style={{ marginTop: 16 }}>
            <button type="button" className="btn btn-ghost btn-block" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary btn-block" disabled={!text.trim()}>Send</button>
          </div>
        </form>
      </div>
    </div>
  );
}
