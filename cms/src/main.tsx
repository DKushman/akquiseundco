import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App, { SyncProvider } from './App';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TooltipProvider>
      <SyncProvider>
        <App />
      </SyncProvider>
      <Toaster richColors closeButton />
    </TooltipProvider>
  </StrictMode>,
);
