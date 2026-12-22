// Installing and offline use. Needs a site of its own: inside a Claude artifact service workers are not allowed.
export const state = { can: false, prompt: null, installed: matchMedia('(display-mode:standalone)').matches || navigator.standalone === true };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); state.prompt = e; });
addEventListener('appinstalled', () => { state.installed = true; state.prompt = null; });
export async function install() { const p = state.prompt; state.prompt = null; if (p) { p.prompt(); if ((await p.userChoice).outcome == 'accepted') state.installed = true; } }
export async function start(say) {
  if (window.claude || !isSecureContext || !('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register('sw.js'); state.can = true;
    if (!navigator.serviceWorker.controller) say('Saving for offline use');
    await navigator.serviceWorker.ready; say('Works offline'); navigator.storage?.persist?.();
  } catch (e) { say(''); console.warn('Offline use unavailable', e); }
}
