import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { RemoteSimulator } from './simulation/RemoteSimulator';
import './style.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode><App simulator={new RemoteSimulator(import.meta.env.VITE_API_BASE || '/api')} /></StrictMode>,
);
