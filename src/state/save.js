import {
  SLOT_STORAGE_KEY,
  MAX_CHARACTER_SLOTS,
  createCharacterProfile,
  normalizeCharacterProfile,
  switchCharacterAscendancy,
  loadSlotRegistry,
  saveSlotRegistry,
} from "../systems/characterSlots.js";
import { CHARACTER_CLASSES } from "../systems/classes.js";

export const SAVE_KEY = "poe_save_v4";
export const SAVE_SCHEMA_VERSION = 1;

function cloneJson(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function toFiniteNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export function normalizeItem(rawItem, fallbackSlot = "weapon") {
  if (!rawItem || typeof rawItem !== "object") return null;

  const rawMods = Array.isArray(rawItem.mods) ? rawItem.mods : [];
  const mods = rawMods
    .filter((m) => m && typeof m === "object")
    .map((m) => ({
      ...cloneJson(m),
      slot: m.slot === "suffix" ? "suffix" : "prefix",
      tier: Math.max(1, Math.floor(toFiniteNumber(m.tier, 1))),
      value: toFiniteNumber(m.value, 0),
    }));

  return {
    ...cloneJson(rawItem),
    id:
      typeof rawItem.id === "string" && rawItem.id.trim()
        ? rawItem.id
        : `item_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    slot: typeof rawItem.slot === "string" && rawItem.slot ? rawItem.slot : fallbackSlot,
    rarity: typeof rawItem.rarity === "string" && rawItem.rarity ? rawItem.rarity : "normal",
    faction: typeof rawItem.faction === "string" && rawItem.faction ? rawItem.faction : null,
    locked: Boolean(rawItem.locked),
    mods,
  };
}

function normalizeStateItems(rawState) {
  if (!rawState || typeof rawState !== "object") return rawState;
  const next = cloneJson(rawState);

  if (Array.isArray(next.inventory)) {
    next.inventory = next.inventory
      .map((item) => normalizeItem(item, item?.slot || "weapon"))
      .filter(Boolean);
  }

  if (next.equipped && typeof next.equipped === "object") {
    const eq = {};
    for (const [slotKey, item] of Object.entries(next.equipped)) {
      eq[slotKey] = item ? normalizeItem(item, slotKey) : null;
    }
    next.equipped = eq;
  }

  return next;
}

function loadLegacySave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return normalizeStateItems(parsed);
  } catch {
    return null;
  }
}

function resolveLockedClassId(rawProfile, rawState, fallbackClassId = "scion") {
  if (rawProfile?.lockedClassId && CHARACTER_CLASSES[rawProfile.lockedClassId]) {
    return rawProfile.lockedClassId;
  }
  if (rawState?.character?.lockedClassId && CHARACTER_CLASSES[rawState.character.lockedClassId]) {
    return rawState.character.lockedClassId;
  }
  if (rawProfile?.classId && CHARACTER_CLASSES[rawProfile.classId]) {
    return rawProfile.classId;
  }
  if (rawState?.character?.classId && CHARACTER_CLASSES[rawState.character.classId]) {
    return rawState.character.classId;
  }
  return fallbackClassId;
}

function mergeCharacterProfile(existingProfile, incomingCharacter, fallbackClassId = "scion") {
  const lockedClassId = resolveLockedClassId(existingProfile, null, fallbackClassId);
  const existing = existingProfile ? normalizeCharacterProfile(existingProfile, lockedClassId) : null;
  const incoming = incomingCharacter ?? {};

  const mergedAsc = {
    ...(existing?.ascendancy ?? {}),
    ...(incoming?.ascendancy ?? {}),
  };

  const mergedBlood = {
    ...(existing?.bloodlineAscendancy ?? {}),
    ...(incoming?.bloodlineAscendancy ?? {}),
  };

  return normalizeCharacterProfile(
    {
      ...(existing ?? {}),
      ...incoming,
      name: incoming?.name ?? existing?.name ?? "流亡者",
      lockedClassId,
      classId: lockedClassId,
      createdAt: existing?.createdAt ?? incoming?.createdAt ?? Date.now(),
      ascendancy: mergedAsc,
      bloodlineAscendancy: mergedBlood,
    },
    lockedClassId
  );
}

function createEmptyRegistry() {
  const slots = {};
  for (let i = 1; i <= MAX_CHARACTER_SLOTS; i += 1) {
    slots[`slot_${i}`] = null;
  }
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    activeSlotId: null,
    slots,
  };
}

function migrateRegistry(rawRegistry) {
  const version = toFiniteNumber(rawRegistry?.schemaVersion, 0);
  let current = rawRegistry && typeof rawRegistry === "object" ? cloneJson(rawRegistry) : {};

  if (version < 1) {
    current = {
      schemaVersion: 1,
      activeSlotId: current.activeSlotId ?? null,
      slots: current.slots && typeof current.slots === "object" ? current.slots : {},
    };
  }

  current.schemaVersion = SAVE_SCHEMA_VERSION;
  return current;
}

function normalizeRegistryInMemory(rawRegistry) {
  const migrated = migrateRegistry(rawRegistry);
  const normalizedSlots = {};
  const rawSlots = migrated?.slots ?? {};

  for (let i = 1; i <= MAX_CHARACTER_SLOTS; i += 1) {
    const slotId = `slot_${i}`;
    const entry = rawSlots[slotId];
    if (entry && typeof entry === "object" && entry.state && typeof entry.state === "object") {
      const classId = resolveLockedClassId(entry.profile, entry.state, "scion");
      const profile = mergeCharacterProfile(entry.profile, entry.state.character, classId);
      const state = {
        ...normalizeStateItems(entry.state),
        character: cloneJson(profile),
      };
      normalizedSlots[slotId] = {
        slotId,
        updatedAt: toFiniteNumber(entry.updatedAt, Date.now()),
        profile,
        state,
      };
    } else {
      normalizedSlots[slotId] = null;
    }
  }

  let activeSlotId = migrated?.activeSlotId ?? null;
  if (!activeSlotId || !normalizedSlots[activeSlotId]) {
    activeSlotId = Object.keys(normalizedSlots).find((k) => Boolean(normalizedSlots[k])) ?? null;
  }

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    activeSlotId,
    slots: normalizedSlots,
  };
}

function syncLegacyMirror(registry) {
  const activeSlot = registry?.activeSlotId ? registry.slots?.[registry.activeSlotId] : null;
  if (activeSlot?.state) {
    localStorage.setItem(SAVE_KEY, JSON.stringify(activeSlot.state));
  } else {
    localStorage.removeItem(SAVE_KEY);
  }
}

export function ensureSlotRegistry(initialStateFactory = null) {
  void initialStateFactory;
  const rawRegistry = loadSlotRegistry();
  if (!rawRegistry) {
    const empty = createEmptyRegistry();
    saveSlotRegistry(empty);
    syncLegacyMirror(empty);
    return empty;
  }
  const nextRegistry = normalizeRegistryInMemory(rawRegistry);
  saveSlotRegistry(nextRegistry);
  syncLegacyMirror(nextRegistry);
  return nextRegistry;
}

export function loadState(initialStateFactory = null) {
  const reg = ensureSlotRegistry(initialStateFactory);
  const active = reg.activeSlotId ? reg.slots?.[reg.activeSlotId] : null;
  if (active?.state) return normalizeStateItems(active.state);
  return loadLegacySave();
}

export function saveState(state, slotId = null, initialStateFactory = null) {
  const reg = ensureSlotRegistry(initialStateFactory);
  const targetSlotId = slotId || reg.activeSlotId;
  if (!targetSlotId || !Object.prototype.hasOwnProperty.call(reg.slots, targetSlotId)) {
    return reg;
  }

  const existing = reg.slots?.[targetSlotId];
  const classId = resolveLockedClassId(existing?.profile, state, "scion");
  const profile = mergeCharacterProfile(existing?.profile, state?.character, classId);

  const snapshot = {
    ...(existing?.state ? normalizeStateItems(existing.state) : {}),
    ...normalizeStateItems(state ?? {}),
    level: Math.max(1, Math.floor(toFiniteNumber(state?.level ?? existing?.state?.level ?? 1, 1))),
    character: cloneJson(profile),
  };

  reg.slots[targetSlotId] = {
    slotId: targetSlotId,
    updatedAt: Date.now(),
    profile,
    state: snapshot,
  };

  if (!reg.activeSlotId || !reg.slots[reg.activeSlotId] || slotId === reg.activeSlotId || !slotId) {
    reg.activeSlotId = targetSlotId;
  }

  saveSlotRegistry(reg);
  if (reg.activeSlotId === targetSlotId) {
    localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot));
  }
  return reg;
}

export function createCharacterInSlot(slotId, classId, name, initialStateFactory) {
  const reg = ensureSlotRegistry(initialStateFactory);
  if (!Object.prototype.hasOwnProperty.call(reg.slots, slotId)) {
    return { ok: false, reason: "invalid_slot", registry: reg };
  }
  if (reg.slots[slotId]) {
    return { ok: false, reason: "slot_occupied", registry: reg };
  }

  const safeName = String(name ?? "").trim() || "流亡者";
  const profile = createCharacterProfile(classId, safeName);
  const state =
    typeof initialStateFactory === "function"
      ? normalizeStateItems(initialStateFactory(classId, safeName))
      : {};
  state.level = 1;
  state.exp = 0;
  state.passivePoints = 0;
  state.character = cloneJson(profile);

  reg.slots[slotId] = {
    slotId,
    updatedAt: Date.now(),
    profile,
    state,
  };
  reg.activeSlotId = slotId;

  saveSlotRegistry(reg);
  syncLegacyMirror(reg);
  return { ok: true, registry: reg, slot: reg.slots[slotId] };
}

export function switchActiveSlot(slotId, initialStateFactory) {
  const reg = ensureSlotRegistry(initialStateFactory);
  const slot = reg.slots?.[slotId];
  if (!slot) {
    return { ok: false, reason: "slot_empty", registry: reg };
  }

  const classId = resolveLockedClassId(slot.profile, slot.state, "scion");
  const profile = mergeCharacterProfile(slot.profile, slot.state?.character, classId);
  slot.profile = profile;
  slot.state = {
    ...normalizeStateItems(slot.state),
    character: cloneJson(profile),
  };

  reg.activeSlotId = slotId;
  saveSlotRegistry(reg);
  syncLegacyMirror(reg);
  return { ok: true, registry: reg, slot };
}

export function deleteSlot(slotId, initialStateFactory) {
  const reg = ensureSlotRegistry(initialStateFactory);
  if (!Object.prototype.hasOwnProperty.call(reg.slots, slotId)) {
    return { ok: false, reason: "invalid_slot", registry: reg };
  }

  reg.slots[slotId] = null;

  const remainingKey = Object.keys(reg.slots).find((k) => Boolean(reg.slots[k])) ?? null;
  reg.activeSlotId = remainingKey;

  saveSlotRegistry(reg);
  syncLegacyMirror(reg);
  return { ok: true, registry: reg, nextSlotId: remainingKey };
}

export function updateSlotAscendancy(slotId, ascendancyId, initialStateFactory) {
  const reg = ensureSlotRegistry(initialStateFactory);
  const slot = reg.slots?.[slotId];
  if (!slot) {
    return { ok: false, reason: "slot_empty", registry: reg };
  }

  const currentProfile = mergeCharacterProfile(slot.profile, slot.state?.character, "scion");
  const res = switchCharacterAscendancy(currentProfile, ascendancyId);
  if (!res.ok) {
    return { ok: false, reason: res.reason, registry: reg };
  }

  const nextProfile = normalizeCharacterProfile(res.profile, currentProfile.lockedClassId);
  slot.profile = nextProfile;
  slot.updatedAt = Date.now();
  slot.state = {
    ...normalizeStateItems(slot.state ?? {}),
    character: cloneJson(nextProfile),
  };
  reg.slots[slotId] = slot;

  saveSlotRegistry(reg);
  if (reg.activeSlotId === slotId) {
    localStorage.setItem(SAVE_KEY, JSON.stringify(slot.state));
  }
  return { ok: true, registry: reg, refunded: res.refunded, slot };
}

export function importSlotRegistry(parsedRegistry, initialStateFactory) {
  void initialStateFactory;
  if (!parsedRegistry || typeof parsedRegistry !== "object" || !parsedRegistry.slots) {
    return { ok: false, reason: "invalid_registry" };
  }
  const nextRegistry = normalizeRegistryInMemory(parsedRegistry);
  saveSlotRegistry(nextRegistry);
  syncLegacyMirror(nextRegistry);
  return { ok: true, registry: nextRegistry };
}

export function clearSave() {
  localStorage.removeItem(SAVE_KEY);
  localStorage.removeItem(SLOT_STORAGE_KEY);
}
