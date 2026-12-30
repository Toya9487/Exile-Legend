const KEY = "poe_text_rpg_save_v1";
export function saveState(state) {
  localStorage.setItem(KEY, JSON.stringify({ version: state.version, weaponMods: state.weaponMods }));
}
export function loadState() {
  const raw = localStorage.getItem(KEY);
  return raw ? JSON.parse(raw) : null;
}
