import React, { useEffect, useState } from 'react';

const STEPS = [
  'Analyzing your preferences',
  'Building your meal plan',
  'Generating shopping list',
];

const FLOATERS = ['🥑', '🍅', '🥕', '🌶️', '🍋', '🧄', '🥦', '🍞'];

// Herbi-style transition shown for ~2.5s while a plan is generated.
export default function LoadingAnimation({ duration = 2600, headline = 'Leave it with us…' }) {
  const [done, setDone] = useState(0);

  useEffect(() => {
    const step = duration / (STEPS.length + 0.5);
    const timers = STEPS.map((_, i) => setTimeout(() => setDone(i + 1), step * (i + 1)));
    return () => timers.forEach(clearTimeout);
  }, [duration]);

  return (
    <div className="loading-screen" role="status" aria-live="polite">
      {FLOATERS.map((f, i) => (
        <span key={i} className={`floater floater-${i}`} aria-hidden>{f}</span>
      ))}

      <div className="loading-inner">
        <svg className="grocery-bag" viewBox="0 0 120 120" width="120" height="120" aria-hidden>
          <path d="M44 34c0-9 7-16 16-16s16 7 16 16" fill="none" stroke="#1a3c2b" strokeWidth="5" strokeLinecap="round" />
          <circle cx="44" cy="48" r="6" fill="#7ba05b" />
          <circle cx="58" cy="42" r="7" fill="#d97a5a" />
          <path d="M70 46c4-10 12-12 16-10-2 6-8 10-16 10z" fill="#7ba05b" />
          <rect x="22" y="44" width="76" height="62" rx="12" fill="#f3e6cf" stroke="#1a3c2b" strokeWidth="4" />
          <path d="M40 70h40" stroke="#1a3c2b" strokeWidth="4" strokeLinecap="round" opacity="0.25" />
        </svg>

        <h1 className="display loading-headline">{headline}</h1>

        <ul className="loading-checklist">
          {STEPS.map((s, i) => {
            const state = i < done ? 'done' : i === done ? 'active' : 'todo';
            return (
              <li key={s} className={`check-${state}`}>
                <span className="check-dot" aria-hidden>{state === 'done' ? '✓' : ''}</span>
                {s}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
