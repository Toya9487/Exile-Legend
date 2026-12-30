const SAVE_KEY = "poe_text_rpg_save_v1";

export function saveState(state) {
  const payload = {
    weaponMods: state.weaponMods,
    passivePoints: state.passivePoints ?? 0,
    allocatedPassives: state.allocatedPassives ?? ["start"],
    turnCount: state.turnCount ?? 0,
  };
  localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
}

export function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
