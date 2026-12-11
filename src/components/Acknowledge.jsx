import React, { useEffect, useMemo } from 'react';
import { setCookAck } from '../utils/storage';
import { Wordmark } from './ui';

// Opened by the cook from the WhatsApp menu link: /ack?date=YYYYMMDD
export default function Acknowledge() {
  const date = useMemo(() => {
    const p = new URLSearchParams(window.location.search).get('date') || '';
    return /^\d{8}$/.test(p) ? p : null;
  }, []);

  useEffect(() => {
    if (date) setCookAck(date);
  }, [date]);

  const pretty = date
    ? new Date(`${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}T12:00:00`)
      .toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })
    : null;

  return (
    <div className="ack-screen">
      <Wordmark size={30} />
      <div className="ack-mark" aria-hidden>✓</div>
      <h1 className="display">{date ? 'Thanks — menu confirmed' : 'Link looks incomplete'}</h1>
      <p className="subtitle">
        {date ? `Menu for ${pretty} received. धन्यवाद 🙏` : 'Please open the link from the WhatsApp message again.'}
      </p>
    </div>
  );
}
