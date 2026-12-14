// save.js — campaign persistence in localStorage.
// Stores unlocked route, drafted relics, hero levels, difficulty and
// lifetime stats. Versioned key; corrupt or missing saves fall back to a
// fresh campaign instead of breaking the title screen.

const KEY = 'skypost-save-v1';

export function freshSave() {
  return {
    route: 0,            // next route to play (0-5); 6 = campaign complete
    relics: [],
    levels: {},          // classId -> level
    difficulty: 'normal',
    wins: 0, losses: 0, kills: 0, bestRounds: {},
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshSave();
    const data = JSON.parse(raw);
    return { ...freshSave(), ...data };
  } catch {
    return freshSave();
  }
}

export function storeSave(save) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ }
}

export function wipeSave() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  return freshSave();
}
