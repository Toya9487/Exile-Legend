export const SAVE_KEY = "poe_idle_save_v4";

export function saveState(state) {
  try {
    const payload = {
      weaponBase: state.weaponBase,
      weaponMods: state.weaponMods,
      armor: {
        ...(state.armor ?? {}),
        locked: Boolean(state.armor?.locked),
        mods: Array.isArray(state.armor?.mods) ? state.armor.mods : [],
      },
      inventory: (state.inventory ?? []).map((item) => ({
        ...item,
        locked: Boolean(item?.locked),
      })),
      passivePoints: state.passivePoints,
      allocatedPassives: state.allocatedPassives,
      turnCount: state.turnCount,
      kills: state.kills,
      level: state.level,
      fatigue: state.fatigue,
      exp: state.exp,
      expNext: state.expNext,
      baseMaxHp: state.baseMaxHp,
      playerHp: state.playerHp,
      mana: state.mana,
      maxMana: state.maxMana,
      currentTier: state.currentTier,
      currencies: state.currencies,
      dailyChecks: state.dailyChecks,
      dungeons: state.dungeons,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    if (Array.isArray(parsed.inventory)) {
      parsed.inventory = parsed.inventory.map((item) => ({
        ...item,
        locked: Boolean(item?.locked),
      }));
    }
    if (parsed.armor && typeof parsed.armor === "object") {
      parsed.armor = {
        ...parsed.armor,
        locked: Boolean(parsed.armor.locked),
        mods: Array.isArray(parsed.armor.mods) ? parsed.armor.mods : [],
      };
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore storage errors
  }
}
