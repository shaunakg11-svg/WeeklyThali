import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { migrateLegacyStorage } from './utils/storage';
import './index.css';

// WeeklyThali → Sopa: move wt.* localStorage keys to sopa.* before anything reads them.
migrateLegacyStorage();

createRoot(document.getElementById('root')).render(<App />);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js').catch(() => {});
  });
}
