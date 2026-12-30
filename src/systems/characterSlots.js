import {
  CHARACTER_CLASSES,
  MAX_ASCENDANCY_POINTS,
  getClassDef,
  getAscendancyDef,
} from "./classes.js";

export const SLOT_STORAGE_KEY = "poe_character_slots_v1";
export const MAX_CHARACTER_SLOTS = 6;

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
    attributes: { ...cls.baseStats },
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

// 基礎職業不可變：若傳入的 classId 與 lockedClassId 不同則拒絕變更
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

export function createSlotRegistry(initialStateFactory, legacySave = null) {
  const slots = {};
  for (let i = 1; i <= MAX_CHARACTER_SLOTS; i += 1) {
    slots[`slot_${i}`] = null;
  }

  if (legacySave && typeof legacySave === "object") {
    const classId = CHARACTER_CLASSES[legacySave?.character?.classId]
      ? legacySave.character.classId
      : "scion";
    slots.slot_1 = {
      slotId: "slot_1",
      updatedAt: Date.now(),
      profile: normalizeCharacterProfile(legacySave.character, classId),
      state: legacySave,
    };
    return { activeSlotId: "slot_1", slots };
  }

  const firstState = typeof initialStateFactory === "function" ? initialStateFactory("scion") : {};
  slots.slot_1 = {
    slotId: "slot_1",
    updatedAt: Date.now(),
    profile: createCharacterProfile("scion", "無名流亡者"),
    state: firstState,
  };
  return { activeSlotId: "slot_1", slots };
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
