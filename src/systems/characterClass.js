import {
  CHARACTER_CLASSES,
  ASCENDANCY_TREES,
  getClassDef,
  getAscendancyDef,
} from "../data/classes.js";

export function createDefaultCharacterState(classId = "scion") {
  const cls = getClassDef(classId);
  return {
    classId: cls.id,
    className: cls.name,
    attributes: { ...cls.baseStats },
    ascendancy: {
      id: null,
      name: null,
      points: 0,
      allocatedNodes: [],
    },
  };
}

export function normalizeCharacterState(raw = {}) {
  const cls = getClassDef(raw?.classId);
  const base = createDefaultCharacterState(cls.id);
  const rawAttr = raw?.attributes ?? {};
  const rawAsc = raw?.ascendancy ?? {};
  const ascDef = rawAsc.id ? getAscendancyDef(cls.id, rawAsc.id) : null;

  return {
    classId: cls.id,
    className: cls.name,
    attributes: {
      str: Number.isFinite(Number(rawAttr.str)) ? Number(rawAttr.str) : base.attributes.str,
      dex: Number.isFinite(Number(rawAttr.dex)) ? Number(rawAttr.dex) : base.attributes.dex,
      int: Number.isFinite(Number(rawAttr.int)) ? Number(rawAttr.int) : base.attributes.int,
    },
    ascendancy: {
      id: ascDef ? ascDef.id : null,
      name: ascDef ? ascDef.name : null,
      points: Math.max(0, Math.round(Number(rawAsc.points ?? 0))),
      allocatedNodes: Array.isArray(rawAsc.allocatedNodes)
        ? [...new Set(rawAsc.allocatedNodes.filter(Boolean))]
        : [],
    },
  };
}

export function applyClassSelection(state, classId) {
  if (!CHARACTER_CLASSES[classId]) {
    return { ok: false, reason: "invalid_class" };
  }
  const cls = getClassDef(classId);
  state.character = {
    classId: cls.id,
    className: cls.name,
    attributes: { ...cls.baseStats },
    ascendancy: {
      id: null,
      name: null,
      points: 0,
      allocatedNodes: [],
    },
  };
  return { ok: true, classDef: cls };
}

export function selectAscendancy(state, ascendancyId) {
  const charState = normalizeCharacterState(state.character);
  const ascDef = getAscendancyDef(charState.classId, ascendancyId);
  if (!ascDef) {
    return { ok: false, reason: "invalid_ascendancy" };
  }

  // 若切換不同昇華，退回已分配的昇華天賦點數
  const refunded =
    charState.ascendancy.id && charState.ascendancy.id !== ascDef.id
      ? charState.ascendancy.allocatedNodes.length
      : 0;

  state.character = {
    ...charState,
    ascendancy: {
      id: ascDef.id,
      name: ascDef.name,
      points: charState.ascendancy.points + refunded,
      allocatedNodes:
        charState.ascendancy.id === ascDef.id ? charState.ascendancy.allocatedNodes : [],
    },
  };

  return { ok: true, ascendancy: ascDef, refunded };
}

export function grantAscendancyPoints(state, amount = 2, maxPoints = 8) {
  const charState = normalizeCharacterState(state.character);
  const used = charState.ascendancy.allocatedNodes.length;
  const currentTotal = used + charState.ascendancy.points;
  const nextTotal = Math.min(maxPoints, Math.max(currentTotal, currentTotal + Math.round(amount)));
  charState.ascendancy.points = Math.max(0, nextTotal - used);
  state.character = charState;
  return charState.ascendancy.points;
}

export function unlockAscendancyNode(state, nodeId, ascTrees = ASCENDANCY_TREES) {
  const charState = normalizeCharacterState(state.character);
  const ascId = charState.ascendancy.id;
  if (!ascId) return { ok: false, reason: "no_ascendancy" };
  if (charState.ascendancy.points <= 0) return { ok: false, reason: "no_points" };

  const tree = ascTrees[ascId] ?? { nodes: [] };
  const node = (tree.nodes ?? []).find((n) => n.id === nodeId);
  if (!node) return { ok: false, reason: "node_not_found" };

  const allocated = new Set(charState.ascendancy.allocatedNodes);
  if (allocated.has(nodeId)) return { ok: false, reason: "already_allocated" };

  const prereqs = Array.isArray(node.links) ? node.links : [];
  const isRoot = prereqs.length === 0 || prereqs.includes("start");
  const connected = isRoot || prereqs.some((id) => allocated.has(id));
  if (!connected) return { ok: false, reason: "not_connected" };

  allocated.add(nodeId);
  state.character = {
    ...charState,
    ascendancy: {
      ...charState.ascendancy,
      points: charState.ascendancy.points - 1,
      allocatedNodes: [...allocated],
    },
  };
  return { ok: true, node };
}

export function resetAscendancyNodes(state) {
  const charState = normalizeCharacterState(state.character);
  const refunded = charState.ascendancy.allocatedNodes.length;
  state.character = {
    ...charState,
    ascendancy: {
      ...charState.ascendancy,
      points: charState.ascendancy.points + refunded,
      allocatedNodes: [],
    },
  };
  return { ok: true, refunded };
}
