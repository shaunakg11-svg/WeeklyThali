import React, { useState } from 'react';
import { planPrice, paywallSubline, savingsLine } from '../utils/currency';
import { locationLabel } from '../data/groceryApps';
import { trialStatus } from '../utils/trial';
import { Wordmark } from './ui';

const PAYMENT_EMAIL = 'shaunakg11@gmail.com';

// Single paid tier (Plus). Until Stripe/Razorpay is wired, the CTA sends a payment request email.
export default function Paywall({ profile, onClose, reason }) {
  const [period, setPeriod] = useState('annual');
  const [student, setStudent] = useState(false);
  const [email, setEmail] = useState(profile?.email || '');
  const loc = profile?.location || 'india';
  const price = planPrice(loc, period, student);
  const monthly = planPrice(loc, 'monthly', student);
  const annual = planPrice(loc, 'annual', student);
  const status = trialStatus();
  const ended = reason === 'locked' || status.locked;
  const validEmail = /^\S+@\S+\.\S+$/.test(email.trim());

  const startPlus = () => {
    const periodLabel = period === 'annual' ? 'Annual' : 'Monthly';
    const subject = `Sopa payment request — ${locationLabel(loc)} ${periodLabel} ${email.trim()}`;
    const body = [
      `Hi! I'd like to start Sopa Plus.`,
      '',
      `Plan: ${periodLabel} — ${price.label}${student ? ' (student 50% off)' : ''}`,
      `Location: ${locationLabel(loc)}`,
      `Email: ${email.trim()}`,
      `Name: ${profile?.userName || ''}`,
      student ? '\nI\'ll reply with proof of student status.' : '',
    ].join('\n');
    window.location.href = `mailto:${PAYMENT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <div className="paywall" role="dialog" aria-modal="true" aria-label="Sopa Plus">
      <div className="paywall-inner">
        <div className="paywall-top">
          <Wordmark size={22} />
          {onClose && <button className="recipe-close paywall-close" onClick={onClose} aria-label="Close">×</button>}
        </div>

        <h1 className="display">{ended ? 'Your trial ended' : 'Sopa Plus'}</h1>
        <p className="subtitle">{paywallSubline(loc)}</p>

        <div className="savings-banner">{savingsLine(loc)}</div>

        <div className="period-toggle" role="radiogroup" aria-label="Billing period">
          <button
            role="radio"
            aria-checked={period === 'annual'}
            className={`period-option ${period === 'annual' ? 'active' : ''}`}
            onClick={() => setPeriod('annual')}
          >
            <span className="period-save">Save {annual.savingsPct}%</span>
            <span className="period-name">Annual</span>
            <span className="period-price">{annual.label}</span>
            <span className="period-sub">{annual.perMonthLabel}</span>
          </button>
          <button
            role="radio"
            aria-checked={period === 'monthly'}
            className={`period-option ${period === 'monthly' ? 'active' : ''}`}
            onClick={() => setPeriod('monthly')}
          >
            <span className="period-name">Monthly</span>
            <span className="period-price">{monthly.label}</span>
            <span className="period-sub">cancel anytime</span>
          </button>
        </div>

        <label className="check-row">
          <input type="checkbox" checked={student} onChange={(e) => setStudent(e.target.checked)} />
          <span>I'm a student — 50% off</span>
        </label>

        <ul className="plus-list">
          <li>Unlimited weekly & daily plans</li>
          <li>Cook WhatsApp — text, voice note & printable PDF</li>
          <li>One-tap grocery lists for your local stores</li>
          <li>Learns your regulars, calendar-aware eat-out nights</li>
        </ul>

        <label className="label" htmlFor="pw-email">Your email</label>
        <input
          id="pw-email"
          className="input"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
        />

        <button className="btn-cta" onClick={startPlus} disabled={!validEmail}>
          Start Plus — {price.label}
        </button>
        <p className="fineprint center">
          Online checkout is coming soon. For now this emails us a payment request and we'll send you a
          {loc === 'india' ? ' UPI / Razorpay' : ' secure payment'} link.
        </p>
      </div>
    </div>
  );
}
