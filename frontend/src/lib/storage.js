import { getSeedData } from '../data/demo.js';

const STORAGE_KEY = 'heroes_crm_state_v1';

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const state = JSON.parse(raw);
      if (state && ['deals', 'companies', 'contacts', 'tasks', 'inbox', 'notifications'].every(key => Array.isArray(state[key]))) {
        return state;
      }
    }
  } catch {
    // Storage may be unavailable or contain invalid JSON.
  }
  return getSeedData();
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Keep the demo usable in memory when storage is unavailable or full.
  }
}
