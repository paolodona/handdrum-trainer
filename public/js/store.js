const KEY = 'soft-hands-v1';
const defaults = { ready: false, mirror: false, turned: true, listen: false, voice: false, notes: true, pulse: false, ramp: false, route: {}, done: {}, last: null, mic: null };
let state = { ...defaults };
try { state = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* start fresh */ }
export const store = state;
export function save(patch = {}) {
  Object.assign(state, patch);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode */ }
}
