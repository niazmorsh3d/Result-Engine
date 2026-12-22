import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';
import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Sync initial Light/Dark class before first paint to prevent flash
try {
  const savedTheme = localStorage.getItem('result_engine_theme');
  const isDark = savedTheme !== 'light';
  document.documentElement.classList.toggle('dark', isDark);
} catch {
  document.documentElement.classList.add('dark');
}

createRoot(document.getElementById('root')!).render(<App />);

// Register service worker after initial UI paint so startup never stalls
if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
  setTimeout(() => {
    try {
      registerSW({immediate: false});
    } catch {
      // ignore in offline WebView contexts
    }
  }, 800);
}
