import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AuthGate } from './components/auth/AuthGate.tsx';
import './index.css';
import { applyInitialTheme } from './lib/theme.ts';

applyInitialTheme();

createRoot(document.getElementById('root')!).render(
  <AuthGate>
    <App />
  </AuthGate>
);
