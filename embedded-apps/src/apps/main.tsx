import selectedApp from '@selected-app';
import { mountApp } from '@/bootstrap/mount-app';
import { officeReady } from '@/shared/office/office';

let dispose: (() => void) | undefined;
let stopped = false;
window.addEventListener(
  'pagehide',
  () => {
    stopped = true;
    dispose?.();
  },
  { once: true },
);

async function start() {
  const container = document.getElementById('app');
  if (!container) throw new Error('Missing embedded app container');
  try {
    await officeReady();
    const host = Office.context.host;
    if (host && String(host).toLowerCase() !== selectedApp.id)
      throw new Error(`Open this app in ${selectedApp.id}`);
    if (stopped) return;
    const mounted = mountApp({ app: selectedApp, container });
    dispose = mounted.dispose;
    await mounted.ready;
  } catch (error) {
    container.textContent =
      error instanceof Error ? error.message : 'Unable to start Ayunis Core';
    container.setAttribute('role', 'alert');
  }
}
void start();
