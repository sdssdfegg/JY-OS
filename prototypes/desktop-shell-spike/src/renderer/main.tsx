import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { runSelfTest } from './selftest';

const root = document.getElementById('root');
if (root) createRoot(root).render(<App />);

if (new URLSearchParams(location.search).get('selftest') === '1') {
  void runSelfTest(window.spike);
}
