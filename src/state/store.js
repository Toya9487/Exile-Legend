import {
  CHARACTER_CLASSES,
  MAX_ASCENDANCY_POINTS,
  getClassDef,
  getAscendancyDef,
} from "../systems/rules.js";

export const SAVE_KEY = "poe_save_v4";
export const SLOT_STORAGE_KEY = "poe_character_slots_v1";
export const MAX_CHARACTER_SLOTS = 6;

export const DEFAULT_ARMOR = Object.freeze({
  name: "破舊鎖甲",
  life: 25,
  fireRes: 0.1,
  mods: [],
});

export const DEFAULT_CURRENCIES = Object.freeze({
  chaos: 12,
  alteration: 25,
  suffixOrb: 8,
  exalted: 1,
  alchemy: 18,
});

export const DEFAULT_CHARGES = Object.freeze({
  endurance: 0,
  frenzy: 0,
  power: 0,
  blood: 0,
  inspiration: 0,
});

export const DEFAULT_DAILY_CHECKS = Object.freeze([
  { title: "每日簽到", status: "可領取", done: false },
  { title: "異界契約", status: "生效中", done: true },
  { title: "行動冷卻", status: "可以行動", done: true },
  { title: "昇華祭壇", status: "已解鎖", done: true },
  { title: "委託進度", status: "4 / 50", done: false },
]);

export const DEFAULT_DUNGEONS = Object.freeze([
  { name: "古樹之森", left: 1 },
  { name: "寒冰之地", left: 1 },
  { name: "黑暗迴廊", left: 1 },
  { name: "惡夢迷宮", left: 1 },
  { name: "裂界核心", left: 1 },
]);

function cloneJson(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function toSafeAttr(val, fallback) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export function createInitialState(db) {
  const defaultBase = db?.items?.bases?.[0] ?? {
    id: "wand_base",
    name: "枯木法杖",
    baseMin: 10,
    baseMax: 16,
    baseCrit: 0.06,
  };

  return {
    schemaVersion: 4,
    turnCount: 0,
    kills: 0,
    level: 1,
    fatigue: 0,
    exp: 0,
    expNext: 100,
    baseMaxHp: 100,
    playerMaxHp: 125,
    playerHp: 125,
    mana: 50,
    maxMana: 50,
    isDualWield: false,
    charges: { ...DEFAULT_CHARGES },
    igniteTurns: 0,
    igniteDps: 0,
    currentTier: "t1",
    enemyName: "第一階：暮光木樁",
    enemyMaxHp: 220,
    enemyHp: 220,
    enemyFireRes: 0.25,
    enemyDamage: 12,
    weaponBase: { ...defaultBase },
    weaponMods: [],
    armor: { ...DEFAULT_ARMOR, mods: [] },
    inventory: [],
    passivePoints: 0,
    allocatedPassives: ["start"],
    currencies: { ...DEFAULT_CURRENCIES },
    dailyChecks: DEFAULT_DAILY_CHECKS.map((d) => ({ ...d })),
    dungeons: DEFAULT_DUNGEONS.map((dg) => ({ ...dg })),
    logs: [],
  };
}

export function createEmptyBloodlineState() {
  return {
    unlocked: false,
    id: null,
    name: null,
    points: 0,
    earnedPoints: 0,
    allocatedNodes: [],
  };
}

export function createCharacterProfile(classId = "scion", name = "無名流亡者") {
  const cls = getClassDef(classId);
  return {
    name: String(name || "無名流亡者").trim().slice(0, 24) || "無名流亡者",
    lockedClassId: cls.id,
    classId: cls.id,
    className: cls.name,
    createdAt: Date.now(),
    attributes: { ...cls.baseStats },
    ascendancy: {
      id: null,
      name: null,
      maxPoints: MAX_ASCENDANCY_POINTS,
      earnedPoints: 0,
      points: 0,
      allocatedNodes: [],
      claimedTrials: [],
    },
    bloodlineAscendancy: createEmptyBloodlineState(),
  };
}

export function normalizeCharacterProfile(raw = {}, fallbackClassId = "scion") {
  const lockedClassId = CHARACTER_CLASSES[raw?.lockedClassId]
    ? raw.lockedClassId
    : CHARACTER_CLASSES[raw?.classId]
      ? raw.classId
      : fallbackClassId;
  const cls = getClassDef(lockedClassId);

  const rawAttr = raw?.attributes ?? {};
  const attributes = {
    str: toSafeAttr(rawAttr.str, cls.baseStats.str),
    dex: toSafeAttr(rawAttr.dex, cls.baseStats.dex),
    int: toSafeAttr(rawAttr.int, cls.baseStats.int),
  };

  const rawAsc = raw?.ascendancy ?? {};
  const ascDef = rawAsc.id ? getAscendancyDef(cls.id, rawAsc.id) : null;
  const allocatedNodes = Array.isArray(rawAsc.allocatedNodes)
    ? [...new Set(rawAsc.allocatedNodes.filter(Boolean))]
    : [];
  const points = Math.max(0, Math.round(Number(rawAsc.points ?? 0)));
  const earnedPoints = Math.min(
    MAX_ASCENDANCY_POINTS,
    Math.max(
      allocatedNodes.length + points,
      Math.max(0, Math.round(Number(rawAsc.earnedPoints ?? 0)))
    )
  );

  const rawBlood = raw?.bloodlineAscendancy ?? {};

  return {
    name: String(raw?.name || "無名流亡者").trim().slice(0, 24) || "無名流亡者",
    lockedClassId: cls.id,
    classId: cls.id,
    className: cls.name,
    createdAt: Number.isFinite(Number(raw?.createdAt)) ? Number(raw.createdAt) : Date.now(),
    attributes,
    ascendancy: {
      id: ascDef ? ascDef.id : null,
      name: ascDef ? ascDef.name : null,
      maxPoints: MAX_ASCENDANCY_POINTS,
      earnedPoints,
      points: Math.max(0, Math.min(MAX_ASCENDANCY_POINTS - allocatedNodes.length, points)),
      allocatedNodes,
      claimedTrials: Array.isArray(rawAsc.claimedTrials)
        ? [...new Set(rawAsc.claimedTrials.filter(Boolean))]
        : [],
    },
    bloodlineAscendancy: {
      unlocked: Boolean(rawBlood.unlocked),
      id: typeof rawBlood.id === "string" && rawBlood.id ? rawBlood.id : null,
      name: typeof rawBlood.name === "string" && rawBlood.name ? rawBlood.name : null,
      points: Math.max(0, Math.round(Number(rawBlood.points ?? 0))),
      earnedPoints: Math.max(0, Math.round(Number(rawBlood.earnedPoints ?? 0))),
      allocatedNodes: Array.isArray(rawBlood.allocatedNodes)
        ? [...new Set(rawBlood.allocatedNodes.filter(Boolean))]
        : [],
    },
  };
}

export function switchCharacterAscendancy(profile, ascendancyId) {
  const normalized = normalizeCharacterProfile(profile);
  const ascDef = getAscendancyDef(normalized.lockedClassId, ascendancyId);
  if (!ascDef) {
    return { ok: false, reason: "invalid_ascendancy_for_class", profile: normalized };
  }

  const isSame = normalized.ascendancy.id === ascDef.id;
  const refunded = isSame ? 0 : normalized.ascendancy.allocatedNodes.length;

  const nextProfile = {
    ...normalized,
    ascendancy: {
      ...normalized.ascendancy,
      id: ascDef.id,
      name: ascDef.name,
      points: isSame ? normalized.ascendancy.points : normalized.ascendancy.points + refunded,
      allocatedNodes: isSame ? normalized.ascendancy.allocatedNodes : [],
    },
  };

  return { ok: true, profile: nextProfile, refunded };
}

export function loadSlotRegistry(storage = globalThis.localStorage) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(SLOT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !parsed.slots) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSlotRegistry(registry, storage = globalThis.localStorage) {
  if (!storage || !registry) return;
  storage.setItem(SLOT_STORAGE_KEY, JSON.stringify(registry));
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
  return { activeSlotId: null, slots };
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

  return { activeSlotId, slots: normalizedSlots };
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

