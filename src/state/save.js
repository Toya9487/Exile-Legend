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

function cloneJson(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function loadLegacySave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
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
    activeSlotId: null,
    slots,
  };
}

function normalizeRegistryInMemory(rawRegistry) {
  const normalizedSlots = {};
  const rawSlots = rawRegistry?.slots ?? {};

  for (let i = 1; i <= MAX_CHARACTER_SLOTS; i += 1) {
    const slotId = `slot_${i}`;
    const entry = rawSlots[slotId];
    if (entry && typeof entry === "object" && entry.state && typeof entry.state === "object") {
      const classId = resolveLockedClassId(entry.profile, entry.state, "scion");
      const profile = mergeCharacterProfile(entry.profile, entry.state.character, classId);
      const state = {
        ...cloneJson(entry.state),
        character: cloneJson(profile),
      };
      normalizedSlots[slotId] = {
        slotId,
        updatedAt: Number.isFinite(Number(entry.updatedAt)) ? Number(entry.updatedAt) : Date.now(),
        profile,
        state,
      };
    } else {
      normalizedSlots[slotId] = null;
    }
  }

  let activeSlotId = rawRegistry?.activeSlotId ?? null;
  if (!activeSlotId || !normalizedSlots[activeSlotId]) {
    activeSlotId = Object.keys(normalizedSlots).find((k) => Boolean(normalizedSlots[k])) ?? null;
  }

  return {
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
  if (active?.state) return cloneJson(active.state);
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
    ...(existing?.state ? cloneJson(existing.state) : {}),
    ...cloneJson(state ?? {}),
    level: Math.max(1, Number(state?.level ?? existing?.state?.level ?? 1) || 1),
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
      ? cloneJson(initialStateFactory(classId, safeName))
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
    ...cloneJson(slot.state),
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
    ...cloneJson(slot.state ?? {}),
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
