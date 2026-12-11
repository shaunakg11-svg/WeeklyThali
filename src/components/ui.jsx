import React, { useState } from 'react';
import { foodImageUrl, pastelFor, emojiFor } from '../utils/images';
import { pastelAt } from '../data/eatingStyles';

// Food photo with a pastel emoji fallback if the image can't load.
export const FoodImage = ({ name, w = 400, h = 300, className = '', style, rounded = 12 }) => {
  const [failed, setFailed] = useState(false);
  const base = {
    borderRadius: rounded,
    background: pastelFor(name),
    overflow: 'hidden',
    flexShrink: 0,
    ...style,
  };
  if (failed) {
    return (
      <div className={`food-img food-img-fallback ${className}`} style={base} aria-hidden>
        <span>{emojiFor(name)}</span>
      </div>
    );
  }
  return (
    <div className={`food-img ${className}`} style={base}>
      <img
        src={foodImageUrl(name, w, h)}
        alt={name}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    </div>
  );
};

export const ProgressBar = ({ value }) => (
  <div className="progress-top" role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
    <div className="progress-top-fill" style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
  </div>
);

export const PastelCard = ({ index = 0, icon, label, sub, active, onClick }) => (
  <button
    type="button"
    className={`pastel-card ${active ? 'active' : ''}`}
    style={{ background: pastelAt(index) }}
    onClick={onClick}
    aria-pressed={!!active}
  >
    {active && <span className="pastel-check" aria-hidden>✓</span>}
    <span className="pastel-icon" aria-hidden>{icon}</span>
    <span className="pastel-label">{label}</span>
    {sub && <span className="pastel-sub">{sub}</span>}
  </button>
);

export const Pill = ({ active, onClick, children }) => (
  <button type="button" className={`pill ${active ? 'active' : ''}`} onClick={onClick} aria-pressed={!!active}>
    {children}
  </button>
);

export const StickyCTA = ({ children, className = '' }) => (
  <div className={`sticky-cta ${className}`}>{children}</div>
);

export const Wordmark = ({ size = 28 }) => (
  <span className="wordmark" style={{ fontSize: size }}>Sopa</span>
);
