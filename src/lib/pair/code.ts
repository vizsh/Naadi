// The pairing code arrives in the address (`/lab?pair=<id>.<key>`, from the shed screen's QR code).
// It is read when this module loads: the app shell imports it, so that happens before the setup bar
// rewrites the address (which also takes the key out of the browser's history).
export const PAIR_CODE_KEY = 'naadi-pair-code';
if (typeof window !== 'undefined') {
  const code = new URLSearchParams(window.location.search).get('pair');
  if (code) try { sessionStorage.setItem(PAIR_CODE_KEY, code); } catch { /* private mode: pairing lasts this page only */ }
}
export function pairCode(): string | null {
  try { return sessionStorage.getItem(PAIR_CODE_KEY); } catch { return null; }
}
export function forgetPairCode() {
  try { sessionStorage.removeItem(PAIR_CODE_KEY); } catch { /* none */ }
}
