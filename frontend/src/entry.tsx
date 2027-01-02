import { createRoot } from 'react-dom/client';
import { Landing } from './Landing';

const root = document.getElementById('root')!;
if ((location.pathname === '/' && !location.search) || location.pathname === '/overview') {
  createRoot(root).render(<Landing/>);
} else {
  // Older Pocket links point at the root. Keep them on the wallet's own address so a reload stays in the wallet.
  if (location.pathname === '/') history.replaceState(history.state, '', `/app${location.search}${location.hash}`);
  document.title = 'QuotaCell App';
  const message = document.getElementById('startup-message')!;
  const retry = document.getElementById('startup-retry') as HTMLButtonElement;
  message.textContent = 'Opening QuotaCell…';
  void import('./main').catch(() => {
    message.textContent = 'QuotaCell could not load.';
    root.querySelector('.startup-loading')?.classList.add('startup-failed');
    retry.hidden = false;
    retry.onclick = () => location.reload();
  });
}
