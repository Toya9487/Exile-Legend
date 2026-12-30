import { DB } from "../data/manifest.js";
import { isCurrencyImplemented } from "../data/items/currencies.js";
import { MAP_TIERS, MAP_TIER_ORDER, FACTION_KEYS, ARMOR_POOL } from "../data/mapTiers.js";
import {
  CHARACTER_CLASS_LIST,
  ASCENDANCY_TREES,
  MAX_ASCENDANCY_POINTS,
  BASE_RULES,
  MAX_LEVEL,
  getClassDef,
  getRequiredExpForNextLevel,
  computeEffectiveKillExp,
} from "./systems/rules.js";
import {
  DEFAULT_ARMOR,
  DEFAULT_CHARGES,
  DEFAULT_DAILY_CHECKS,
  DEFAULT_DUNGEONS,
  MAX_CHARACTER_SLOTS,
  SAVE_KEY,
  createInitialState,
  createCharacterProfile,
  normalizeCharacterProfile,
  saveState,
  loadState,
  clearSave,
  ensureSlotRegistry,
  createCharacterInSlot,
  switchActiveSlot,
  deleteSlot,
  updateSlotAscendancy,
  importSlotRegistry,
} from "./state/store.js";
import { computeStats } from "./systems/stats.js";
import { resolveAttack, createTriggerBus } from "./systems/combat.js";
import {
  TIER_LABELS,
  rollWeaponMods,
  rerollWeaponSuffixes,
  rerollWeaponPrefixes,
  exaltWeaponMod,
  rollArmorMods,
  rerollArmorSuffixes,
  rerollArmorPrefixes,
  exaltArmorMod,
  applyCurrencyCraft,
  inferItemRarity,
  getItemMods,
  getRarityMeta,
  getSlotSummary,
  getSalvageValue,
  formatModDesc,
  formatRollRangeText,
} from "./systems/crafting.js";
import {
  renderWingSvg,
  resolveFactionArt,
  getFactionHeaderStyle,
  renderFactionEmblemHtml,
  createHoverTooltipController,
} from "./ui/tooltip.js";
import { renderInventoryView } from "./ui/inventory.js";
import { renderCharacterLobby } from "./ui/lobby.js";
import { renderLog } from "./ui/log.js";
if (typeof document !== "undefined" && !document.querySelector('link[data-term-glossary-css]')) {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = new URL("./ui/termGlossary.css", import.meta.url).href;
  link.dataset.termGlossaryCss = "true";
  document.head.appendChild(link);
}
import { bindTermPeekPopovers } from "./ui/termGlossary.js";

const SUFFIX_ORB_IMPLEMENTED = isCurrencyImplemented("reroll_suffix");
const SUFFIX_ORB_DISABLED_REASON = "塑界後綴石尚未實裝，暫不開放兌換與使用。";

function resolveClassId(inputClassId) {
  const raw = String(inputClassId ?? "").trim();
  if (raw && CHARACTER_CLASS_LIST.some((c) => c.id === raw)) return raw;
  const lower = raw.toLowerCase();
  const matched = CHARACTER_CLASS_LIST.find(
    (c) => String(c.id).toLowerCase() === lower || c.name === raw
  );
  return matched?.id ?? CHARACTER_CLASS_LIST[0]?.id ?? "scion";
}

function buildFreshState(classId = "scion", name = "流亡者") {
  const resolvedClassId = resolveClassId(classId);
  const s = createInitialState(DB);
  s.level = 1;
  s.exp = 0;
  s.passivePoints = 0;
  s.isDualWield = false;
  s.charges = { ...DEFAULT_CHARGES };
  s.armor = { ...DEFAULT_ARMOR, ...(ARMOR_POOL[0] ?? {}), mods: [], locked: false, faction: null };
  s.character = createCharacterProfile(resolvedClassId, name);
  s.chatMessages = [
    { author: "奧瑞亞旅人", text: "高階地圖火抗會逼近上限，記得先洗出穿透或補天賦。", time: "剛剛" },
    { author: "塑界學徒", text: "保留前綴再洗後綴真的比較省通貨。", time: "1 分鐘前" },
  ];
  return s;
}

function normalizeRegistryEmpty(reg) {
  const base = reg && typeof reg === "object" ? reg : { slots: {}, activeSlotId: null };
  const slots = base.slots && typeof base.slots === "object" ? base.slots : {};
  const activeSlotId = slots[base.activeSlotId]
    ? base.activeSlotId
    : (Object.keys(slots).find((k) => Boolean(slots[k])) ?? null);
  return { ...base, slots, activeSlotId };
}

function hasActiveCharacter() {
  return Boolean(slotRegistry?.activeSlotId && slotRegistry?.slots?.[slotRegistry.activeSlotId]);
}

let slotRegistry = normalizeRegistryEmpty(ensureSlotRegistry(buildFreshState));
let state = buildFreshState(
  slotRegistry.slots[slotRegistry.activeSlotId]?.profile?.lockedClassId ?? "scion",
  slotRegistry.slots[slotRegistry.activeSlotId]?.profile?.name ?? "流亡者"
);

let passiveTree = { nodes: [], links: [] };
let autoTimer = null;
let craftTarget = "weapon";
let isAttacking = false;
let invFilter = "all";
let selectedInvIdx = 0;
let pendingCreateSlotId = null;
let isLobbyOpen = true;
let hasEnteredGameOnce = false;

let isAltHeld = false;
let isAltLocked = false;

let combatSession = {
  startedAt: Date.now(),
  totalDamage: 0,
  sessionKills: 0,
  sessionExp: 0,
};

function resetCombatSession() {
  combatSession = {
    startedAt: Date.now(),
    totalDamage: 0,
    sessionKills: 0,
    sessionExp: 0,
  };
}

function syncExpRequirement() {
  const maxLv = Number.isFinite(MAX_LEVEL) ? MAX_LEVEL : 100;
  state.level = Math.max(1, Math.min(maxLv, Math.round(state.level ?? 1)));
  const need = getRequiredExpForNextLevel(state.level);
  state.expNext = state.level >= maxLv ? 0 : Math.max(0, Number(need ?? 0));
  if (state.level >= maxLv) state.exp = 0;
}

function applySavedData(saved, lockedClassId = null) {
  const targetClass = resolveClassId(
    lockedClassId ?? saved?.character?.lockedClassId ?? saved?.character?.classId ?? "scion"
  );
  const fresh = buildFreshState(targetClass, saved?.character?.name ?? "流亡者");
  Object.assign(state, fresh);
  if (!saved || typeof saved !== "object") {
    state.level = 1;
    syncExpRequirement();
    return;
  }
  if (saved.weaponBase && typeof saved.weaponBase === "object") {
    state.weaponBase = { ...state.weaponBase, ...saved.weaponBase };
  }
  if (Array.isArray(saved.weaponMods)) state.weaponMods = saved.weaponMods;
  if (saved.armor && typeof saved.armor === "object") {
    state.armor = { ...DEFAULT_ARMOR, ...(ARMOR_POOL[0] ?? {}), mods: [], locked: false, faction: null, ...saved.armor };
  }
  if (Array.isArray(saved.inventory)) {
    state.inventory = saved.inventory.map((item) => ({
      ...item,
      locked: Boolean(item?.locked),
      faction: item?.faction ?? null,
    }));
  }
  if (typeof saved.passivePoints === "number") state.passivePoints = saved.passivePoints;
  if (Array.isArray(saved.allocatedPassives)) state.allocatedPassives = saved.allocatedPassives;
  if (typeof saved.turnCount === "number") state.turnCount = saved.turnCount;
  if (typeof saved.kills === "number") state.kills = saved.kills;
  if (typeof saved.level === "number") state.level = saved.level;
  if (typeof saved.fatigue === "number") state.fatigue = saved.fatigue;
  if (typeof saved.exp === "number") state.exp = saved.exp;
  if (typeof saved.expNext === "number") state.expNext = saved.expNext;
  if (typeof saved.baseMaxHp === "number") state.baseMaxHp = saved.baseMaxHp;
  if (typeof saved.playerHp === "number") state.playerHp = saved.playerHp;
  if (typeof saved.mana === "number") state.mana = saved.mana;
  if (typeof saved.maxMana === "number") state.maxMana = saved.maxMana;
  if (typeof saved.isDualWield === "boolean") state.isDualWield = saved.isDualWield;
  if (saved.charges && typeof saved.charges === "object") {
    state.charges = { ...DEFAULT_CHARGES, ...saved.charges };
  }
  if (typeof saved.currentTier === "string" && MAP_TIERS[saved.currentTier]) {
    state.currentTier = saved.currentTier;
  }
  if (saved.currencies && typeof saved.currencies === "object") {
    state.currencies = { ...state.currencies, ...saved.currencies };
  }
  if (Array.isArray(saved.dailyChecks)) state.dailyChecks = saved.dailyChecks;
  if (Array.isArray(saved.dungeons)) state.dungeons = saved.dungeons;
  if (Array.isArray(saved.logs)) state.logs = saved.logs;
  if (Array.isArray(saved.chatMessages)) state.chatMessages = saved.chatMessages;

  state.character = normalizeCharacterProfile(saved.character, targetClass);
  syncExpRequirement();
}

const initialSlot = slotRegistry.activeSlotId ? slotRegistry.slots[slotRegistry.activeSlotId] : null;
if (initialSlot) {
  applySavedData(
    initialSlot.state ?? loadState(buildFreshState),
    initialSlot.profile?.lockedClassId ?? "scion"
  );
} else {
  applySavedData(null, "scion");
}

const triggerBus = createTriggerBus(2);
triggerBus.on(
  "OnCrit",
  ({ stats, recordHit }) => {
    const cocEnabled = document.getElementById("linkCocFireball")?.checked ?? true;
    if (!cocEnabled) return;
    const procDamage = stats.baseDamage * (1 + stats.inc) * 0.6;
    recordHit("暴擊時施放：火球術", procDamage);
    state.igniteTurns = 2;
    state.igniteDps = Math.max(8, Math.round(stats.baseDamage * (1 + stats.inc) * 0.35));
  },
  { id: "coc_fireball", cooldownTurns: 2 }
);

const selectScreenEl = document.getElementById("characterSelectScreen");
const selectBodyEl = document.getElementById("characterSelectBody");
const gameShellEl = document.getElementById("gameShell");
const enterGameBtn = document.getElementById("enterGameBtn");
const openSelectFromGameBtn = document.getElementById("openSelectFromGameBtn");

const combatEl = document.getElementById("combatPanel");
const tooltipEl = document.getElementById("itemTooltip");
const passiveEl = document.getElementById("passivePanel");
const characterSlotBarEl = document.getElementById("characterSlotBar");
const characterEl = document.getElementById("characterPanel");
const logEl = document.getElementById("logPanel");
const tierSelectEl = document.getElementById("tierSelect");
const zoneTitleEl = document.getElementById("zoneTitle");
const chatFeedEl = document.getElementById("chatFeed");
const autoAttackBtn = document.getElementById("autoAttackBtn");
const buySuffixOrbBtn = document.getElementById("buySuffixOrbBtn");
const rerollSuffixBtn = document.getElementById("rerollSuffixBtn");

function syncCurrencyUiState() {
  if (buySuffixOrbBtn) {
    buySuffixOrbBtn.disabled = !SUFFIX_ORB_IMPLEMENTED;
    buySuffixOrbBtn.setAttribute("aria-disabled", String(!SUFFIX_ORB_IMPLEMENTED));
    buySuffixOrbBtn.classList.toggle("is-unimplemented", !SUFFIX_ORB_IMPLEMENTED);
    buySuffixOrbBtn.title = SUFFIX_ORB_IMPLEMENTED ? "" : SUFFIX_ORB_DISABLED_REASON;
    if (!SUFFIX_ORB_IMPLEMENTED && !buySuffixOrbBtn.dataset.origLabel) {
      buySuffixOrbBtn.dataset.origLabel = buySuffixOrbBtn.textContent?.trim() || "兌換塑界後綴石";
    }
    if (!SUFFIX_ORB_IMPLEMENTED) {
      buySuffixOrbBtn.textContent = `${buySuffixOrbBtn.dataset.origLabel}（未實裝）`;
    }
  }
  if (rerollSuffixBtn) {
    rerollSuffixBtn.title = SUFFIX_ORB_IMPLEMENTED ? "" : SUFFIX_ORB_DISABLED_REASON;
    rerollSuffixBtn.classList.toggle("is-unimplemented", !SUFFIX_ORB_IMPLEMENTED);
  }
}

function isDetailShown() {
  return Boolean(isAltHeld || isAltLocked);
}

const hoverTooltip = createHoverTooltipController({
  db: DB,
  getState: () => state,
  getArmorBonus,
  getShowDetail: isDetailShown,
  getIsAltLocked: () => isAltLocked,
  getIsLobbyOpen: () => isLobbyOpen,
  getItemMods,
  getRarityMeta,
  formatModDesc,
  formatRollRangeText,
  maxFireResFallback: BASE_RULES.caps.maxFireRes,
});

function syncEnterGameButton() {
  if (!enterGameBtn) return;
  const ready = hasActiveCharacter();
  enterGameBtn.disabled = !ready;
  enterGameBtn.title = ready ? "" : "請先建立流亡者或匯入存檔";
}

function syncModifierState(nextModifierHeld) {
  const changed = Boolean(nextModifierHeld) !== isAltHeld;
  isAltHeld = Boolean(nextModifierHeld);
  if (changed) {
    renderItemTooltip();
    hoverTooltip.render();
  }
}

function isTypingInField(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

window.addEventListener("mousemove", (e) => {
  hoverTooltip.updatePointer(e.clientX, e.clientY);
  const modifierHeld = Boolean(e.altKey || e.shiftKey);
  if (hoverTooltip.getHoveredTarget() && modifierHeld !== isAltHeld) {
    syncModifierState(modifierHeld);
  }
});

window.addEventListener(
  "keydown",
  (e) => {
    if (isTypingInField(e.target)) return;
    const isAltKey = e.key === "Alt" || e.code === "AltLeft" || e.code === "AltRight";
    const isShiftKey = e.key === "Shift" || e.code === "ShiftLeft" || e.code === "ShiftRight";
    if (!isAltKey && !isShiftKey) return;
    if (hoverTooltip.getHoveredTarget() && isAltKey) e.preventDefault();
    syncModifierState(true);
  },
  { passive: false }
);

window.addEventListener(
  "keyup",
  (e) => {
    const isAltKey = e.key === "Alt" || e.code === "AltLeft" || e.code === "AltRight";
    const isShiftKey = e.key === "Shift" || e.code === "ShiftLeft" || e.code === "ShiftRight";
    if (!isAltKey && !isShiftKey) return;
    if (hoverTooltip.getHoveredTarget() && isAltKey) e.preventDefault();
    syncModifierState(Boolean(e.altKey || e.shiftKey));
  },
  { passive: false }
);

window.addEventListener("blur", () => {
  isAltHeld = false;
  hoverTooltip.clearHover();
  renderItemTooltip();
});

function applyMapTier(tierKey) {
  const tier = MAP_TIERS[tierKey] ?? MAP_TIERS.t1;
  state.currentTier = tierKey;
  state.enemyName = tier.name;
  state.enemyLevel = tier.level;
  state.enemyMaxHp = tier.maxHp;
  state.enemyHp = tier.maxHp;
  state.enemyFireRes = tier.fireRes;
  state.enemyDamage = tier.damage;
  if (tierSelectEl) tierSelectEl.value = tierKey;
}

applyMapTier(state.currentTier);

function updateAutoButton() {
  if (!autoAttackBtn) return;
  const active = Boolean(autoTimer);
  autoAttackBtn.textContent = active ? "自動戰鬥：開" : "自動戰鬥：關";
  autoAttackBtn.classList.toggle("primary", active);
}

function stopAutoAttack(reasonLog) {
  if (!autoTimer) return;
  clearInterval(autoTimer);
  autoTimer = null;
  if (reasonLog) state.logs.unshift(reasonLog);
  updateAutoButton();
}

function toggleAutoAttack() {
  if (autoTimer) {
    stopAutoAttack("已關閉自動戰鬥。");
    refresh();
    return;
  }
  autoTimer = setInterval(() => handleAttack(), 800);
  state.logs.unshift("已啟動自動戰鬥（每 0.8 秒揮擊一次）。");
  updateAutoButton();
  refresh();
}

function switchTab(tabKey) {
  hoverTooltip.clearHover();
  document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabKey));
  document.querySelectorAll(".tab-pane").forEach((c) => c.classList.toggle("active", c.id === `tab-${tabKey}`));
}

function setLobbyOpen(open) {
  const nextOpen = open ? true : !hasActiveCharacter();
  isLobbyOpen = Boolean(nextOpen);
  if (selectScreenEl) selectScreenEl.hidden = !isLobbyOpen;
  if (gameShellEl) gameShellEl.hidden = isLobbyOpen;
  if (openSelectFromGameBtn) openSelectFromGameBtn.hidden = !hasEnteredGameOnce;
  syncEnterGameButton();
  if (isLobbyOpen) {
    stopAutoAttack();
    hoverTooltip.clearHover();
    renderCharacterSelectScreen();
  }
}

function exportSaveBackup() {
  if (hasActiveCharacter()) {
    slotRegistry = normalizeRegistryEmpty(saveState(state, slotRegistry.activeSlotId, buildFreshState));
  }
  const raw = localStorage.getItem(SAVE_KEY) ?? JSON.stringify(slotRegistry, null, 2);
  const blob = new Blob([raw], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "poe-save-v4.json";
  a.click();
  URL.revokeObjectURL(url);
  state.logs.unshift("已匯出角色槽備份（poe-save-v4.json）。");
  refresh();
}

async function importSaveFromFile(file) {
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") throw new Error("invalid");
    stopAutoAttack();
    triggerBus.resetCooldowns?.();
    resetCombatSession();

    if (parsed.slots && parsed.activeSlotId) {
      const regRes = importSlotRegistry(parsed, buildFreshState);
      if (!regRes.ok) throw new Error("invalid_registry");
      slotRegistry = normalizeRegistryEmpty(regRes.registry);
      const active = slotRegistry.activeSlotId ? slotRegistry.slots[slotRegistry.activeSlotId] : null;
      applySavedData(active?.state, active?.profile?.lockedClassId);
      applyMapTier(state.currentTier);
      state.logs.unshift(`已從「${file.name}」還原多槽備份（目前：${slotRegistry.activeSlotId}）。`);
    } else if (hasActiveCharacter()) {
      const lockedClassId =
        slotRegistry.slots[slotRegistry.activeSlotId]?.profile?.lockedClassId ?? "scion";
      applySavedData(parsed, lockedClassId);
      slotRegistry = normalizeRegistryEmpty(saveState(state, slotRegistry.activeSlotId, buildFreshState));
      applyMapTier(state.currentTier);
      state.logs.unshift(`已從「${file.name}」匯入至 ${slotRegistry.activeSlotId}（保留原槽位基礎職業鎖定）。`);
    } else {
      throw new Error("no_active_slot");
    }
  } catch {
    state.logs.unshift("匯入失敗：存檔 JSON 格式無效或缺少角色槽。");
  } finally {
    pendingCreateSlotId = null;
    refresh();
  }
}

function renderCharacterSelectScreen() {
  syncEnterGameButton();
  renderCharacterLobby({
    container: selectBodyEl,
    slotRegistry,
    maxSlots: MAX_CHARACTER_SLOTS,
    pendingCreateSlotId,
    classList: CHARACTER_CLASS_LIST,
    maxAscendancyPoints: MAX_ASCENDANCY_POINTS,
    getClassDef,
    normalizeProfile: normalizeCharacterProfile,
    onSelectSlot: (targetId) => {
      if (hasActiveCharacter()) {
        slotRegistry = normalizeRegistryEmpty(saveState(state, slotRegistry.activeSlotId, buildFreshState));
      }
      const res = switchActiveSlot(targetId, buildFreshState);
      if (!res.ok) return;
      slotRegistry = normalizeRegistryEmpty(res.registry);
      resetCombatSession();
      applySavedData(res.slot.state, res.slot.profile.lockedClassId);
      applyMapTier(state.currentTier);
      refresh();
    },
    onOpenCreate: (slotId) => {
      pendingCreateSlotId = slotId;
      renderCharacterSelectScreen();
    },
    onCancelCreate: () => {
      if (!hasActiveCharacter()) return;
      pendingCreateSlotId = null;
      renderCharacterSelectScreen();
    },
    onConfirmCreate: (targetSlot, nameVal, classVal) => {
      const normalizedClassId = resolveClassId(classVal);
      pendingCreateSlotId = null;
      if (hasActiveCharacter()) {
        slotRegistry = normalizeRegistryEmpty(saveState(state, slotRegistry.activeSlotId, buildFreshState));
      }
      const res = createCharacterInSlot(targetSlot, normalizedClassId, nameVal, buildFreshState);
      if (!res.ok) return;
      slotRegistry = normalizeRegistryEmpty(res.registry);
      resetCombatSession();
      applySavedData(res.slot.state, res.slot.profile.lockedClassId);
      applyMapTier(state.currentTier);
      state.logs.unshift(`已在 ${targetSlot} 建立 Lv.1「${res.slot.profile.name}」（${res.slot.profile.className}）。`);
      refresh();
    },
    onDeleteSlot: (targetId) => {
      const res = deleteSlot(targetId, buildFreshState);
      if (!res.ok) return;
      slotRegistry = normalizeRegistryEmpty(res.registry);
      const nextSlot = slotRegistry.activeSlotId ? slotRegistry.slots[slotRegistry.activeSlotId] : null;
      resetCombatSession();
      if (nextSlot) {
        applySavedData(nextSlot.state, nextSlot.profile.lockedClassId);
      } else {
        applySavedData(null, "scion");
        hasEnteredGameOnce = false;
        setLobbyOpen(true);
      }
      applyMapTier(state.currentTier);
      refresh();
    },
    onSaveAll: () => {
      if (!hasActiveCharacter()) return;
      slotRegistry = normalizeRegistryEmpty(saveState(state, slotRegistry.activeSlotId, buildFreshState));
      state.logs.unshift(`已將進度儲存至 ${slotRegistry.activeSlotId}。`);
      refresh();
    },
    onExportSave: exportSaveBackup,
    onImportSaveFile: importSaveFromFile,
  });
}

enterGameBtn?.addEventListener("click", () => {
  if (!hasActiveCharacter()) return;
  hasEnteredGameOnce = true;
  setLobbyOpen(false);
  refresh();
});
openSelectFromGameBtn?.addEventListener("click", () => setLobbyOpen(true));
document.getElementById("openCharacterLobbyBtn")?.addEventListener("click", () => setLobbyOpen(true));

tierSelectEl?.addEventListener("change", (e) => {
  stopAutoAttack();
  applyMapTier(e.target.value);
  state.logs.unshift(`進入區域：${state.enemyName}（Lv.${state.enemyLevel}）`);
  refresh();
});

document.querySelectorAll(".tab-btn").forEach((btn) => btn.addEventListener("click", () => switchTab(btn.dataset.tab)));
document.getElementById("linkConcEffect")?.addEventListener("change", () => refresh());
document.getElementById("linkCocFireball")?.addEventListener("change", () => refresh());
autoAttackBtn?.addEventListener("click", toggleAutoAttack);

function getPassiveInc() {
  const allocated = new Set(state.allocatedPassives ?? []);
  return (passiveTree.nodes ?? [])
    .filter((n) => allocated.has(n.id))
    .reduce((sum, n) => sum + (n.inc ?? 0), 0);
}

function getAvailableNodes() {
  const allocated = new Set(state.allocatedPassives ?? []);
  return (passiveTree.nodes ?? []).filter((node) => {
    if (allocated.has(node.id)) return false;
    return (node.links ?? []).some((id) => allocated.has(id));
  });
}

function getArmorBonus(armorObj = state.armor) {
  let lifeAdd = 0;
  let fireResAdd = 0;
  let regenAdd = 0;
  for (const mod of armorObj?.mods ?? []) {
    if (typeof mod.lifeAdd === "number") lifeAdd += mod.lifeAdd;
    if (typeof mod.fireResAdd === "number") fireResAdd += mod.fireResAdd;
    if (typeof mod.regenAdd === "number") regenAdd += mod.regenAdd;
  }
  return { lifeAdd, fireResAdd, regenAdd };
}

function getCurrentStats() {
  const concEnabled = document.getElementById("linkConcEffect")?.checked ?? true;
  const armorBonus = getArmorBonus();
  const baseCap = BASE_RULES.caps.maxFireRes;
  const effectiveArmor = {
    ...state.armor,
    life: (state.armor?.life ?? 0) + armorBonus.lifeAdd,
    fireRes: Math.min(baseCap, (state.armor?.fireRes ?? 0) + armorBonus.fireResAdd),
  };

  const stats = computeStats(
    { ...state, baseMaxMana: 50, armor: effectiveArmor },
    { passiveInc: getPassiveInc(), linkMore: concEnabled ? 1.25 : 1 }
  );
  state.caps = stats.caps;
  state.effectiveArmorFireRes = Math.min(stats.caps.maxFireRes ?? baseCap, effectiveArmor.fireRes);
  state.armorRegen = armorBonus.regenAdd;
  state.playerMaxHp = Math.round(stats.maxHp);
  state.maxMana = Math.max(50, Math.round(stats.maxMana ?? 50));
  if (state.playerHp > state.playerMaxHp) state.playerHp = state.playerMaxHp;
  if (state.mana > state.maxMana) state.mana = state.maxMana;
  return stats;
}

function grantExp(amount) {
  const maxLv = Number.isFinite(MAX_LEVEL) ? MAX_LEVEL : 100;
  if (state.level >= maxLv) {
    state.exp = 0;
    state.expNext = 0;
    return;
  }
  state.exp += Math.max(0, Math.round(amount));
  let leveled = 0;
  while (state.level < maxLv) {
    const need = Number(getRequiredExpForNextLevel(state.level) ?? 0);
    if (!Number.isFinite(need) || need <= 0 || state.exp < need) break;
    state.exp -= need;
    state.level += 1;
    state.passivePoints += BASE_RULES.perLevel.passivePoints;
    leveled += 1;
  }
  syncExpRequirement();
  if (leveled > 0) {
    const stats = getCurrentStats();
    state.playerHp = state.playerMaxHp;
    state.mana = stats.maxMana ?? state.maxMana;
    const lifeGain = leveled * BASE_RULES.perLevel.maxLife;
    const manaGain = leveled * BASE_RULES.perLevel.maxMana;
    const accGain = leveled * BASE_RULES.perLevel.accuracy;
    state.logs.unshift(
      `等級提升至 Lv.${state.level}（+${leveled * BASE_RULES.perLevel.passivePoints} 天賦點、+${lifeGain} 生命、+${manaGain} 魔力、+${accGain} 命中率，已回滿）`
    );
  }
}

function allocateNodeById(nodeId) {
  if (state.passivePoints <= 0) {
    state.logs.unshift("沒有剩餘天賦點數可供分配。");
    refresh();
    return;
  }
  const target = getAvailableNodes().find((n) => n.id === nodeId);
  if (!target) {
    state.logs.unshift("該天賦節點尚未連線或已點亮。");
    refresh();
    return;
  }
  state.allocatedPassives.push(target.id);
  state.passivePoints -= 1;
  state.logs.unshift(`點亮天賦節點：${target.name}（剩餘 ${state.passivePoints} 點）`);
  refresh();
}

function rollDroppedWeapon() {
  const base = DB?.items?.bases?.[0] ?? {
    id: "wand_base",
    name: "枯木法杖",
    baseMin: 10,
    baseMax: 16,
    baseCrit: 0.06,
  };
  const faction =
    Math.random() < 0.45 ? FACTION_KEYS[Math.floor(Math.random() * FACTION_KEYS.length)] : null;
  return {
    uid: `wp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    kind: "weapon",
    name: `${base.name}（戰利品）`,
    base: { ...base },
    mods: rollWeaponMods(DB, base),
    locked: false,
    faction,
  };
}

function rollDroppedArmor() {
  const pool = ARMOR_POOL.slice(1);
  const picked = pool[Math.floor(Math.random() * pool.length)] ?? ARMOR_POOL[1];
  const faction =
    Math.random() < 0.45 ? FACTION_KEYS[Math.floor(Math.random() * FACTION_KEYS.length)] : null;
  return {
    uid: `ar_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    kind: "armor",
    name: picked.name,
    armor: { ...picked, mods: rollArmorMods(DB, picked) },
    locked: false,
    faction,
  };
}


const CURRENCY_REASON_TEXT = Object.freeze({
  corrupted: "??????????????",
  not_normal: "?????????????????",
  not_magic: "??????????",
  not_rare: "??????????",
  full: "?????????????",
  no_pool: "????????????",
  unsupported_currency: "????????",
});

function getCurrencyCount(currencyId) {
  const c = state.currencies ?? {};
  switch (currencyId) {
    case "alteration":
      return Number(c.alteration ?? 0);
    case "transmutation":
      return Number(c.transmutation ?? c.alteration ?? 0);
    case "augmentation":
      return Number(c.augmentation ?? 0);
    case "orb_of_alchemy":
      return Number(c.orbOfAlchemy ?? c.alchemy ?? 0);
    case "chaos_orb":
      return Number(c.chaosOrb ?? c.chaos ?? 0);
    case "exalted_orb":
      return Number(c.exaltedOrb ?? c.exalted ?? 0);
    default:
      return Number(c[currencyId] ?? 0);
  }
}

function consumeCurrencyCount(currencyId, amount = 1) {
  const c = state.currencies;
  switch (currencyId) {
    case "alteration":
      c.alteration = Math.max(0, Number(c.alteration ?? 0) - amount);
      break;
    case "transmutation":
      if (typeof c.transmutation === "number") c.transmutation = Math.max(0, c.transmutation - amount);
      else c.alteration = Math.max(0, Number(c.alteration ?? 0) - amount);
      break;
    case "augmentation":
      c.augmentation = Math.max(0, Number(c.augmentation ?? 0) - amount);
      break;
    case "orb_of_alchemy":
      if (typeof c.orbOfAlchemy === "number") c.orbOfAlchemy = Math.max(0, c.orbOfAlchemy - amount);
      else c.alchemy = Math.max(0, Number(c.alchemy ?? 0) - amount);
      break;
    case "chaos_orb":
      if (typeof c.chaosOrb === "number") c.chaosOrb = Math.max(0, c.chaosOrb - amount);
      else c.chaos = Math.max(0, Number(c.chaos ?? 0) - amount);
      break;
    default:
      c[currencyId] = Math.max(0, Number(c[currencyId] ?? 0) - amount);
  }
}

function applyCraftToCurrentTarget(currencyId, label) {
  if (!isCurrencyImplemented(currencyId)) {
    state.logs.unshift(`${label}????????????`);
    refresh();
    return;
  }
  if (getCurrencyCount(currencyId) <= 0) {
    state.logs.unshift(`${label}???`);
    refresh();
    return;
  }

  const currentItem =
    craftTarget === "armor"
      ? {
          kind: "armor",
          name: state.armor?.name ?? "??",
          rarity: inferItemRarity({ kind: "armor", armor: state.armor, rarity: state.armor?.rarity }),
          corrupted: Boolean(state.armor?.corrupted),
          locked: Boolean(state.armor?.locked),
          armor: { ...(state.armor ?? {}), mods: [...(state.armor?.mods ?? [])] },
        }
      : {
          kind: "weapon",
          name: state.weaponBase?.name ?? "??",
          base: { ...(state.weaponBase ?? {}) },
          rarity: inferItemRarity({ kind: "weapon", mods: state.weaponMods, rarity: state.weaponRarity }),
          corrupted: Boolean(state.weaponCorrupted),
          locked: false,
          mods: [...(state.weaponMods ?? [])],
        };

  const res = applyCurrencyCraft(DB, currentItem, currencyId);
  if (!res.ok) {
    state.logs.unshift(CURRENCY_REASON_TEXT[res.reason] ?? `????${label}?${res.reason}??`);
    refresh();
    return;
  }

  consumeCurrencyCount(currencyId, 1);
  if (craftTarget === "armor") {
    state.armor = { ...state.armor, ...(res.item.armor ?? {}), rarity: res.item.rarity };
  } else {
    state.weaponBase = { ...state.weaponBase, ...(res.item.base ?? {}) };
    state.weaponMods = res.item.mods ?? [];
    state.weaponRarity = res.item.rarity;
  }
  state.logs.unshift(`??${label}?????????${res.item.rarity}??`);
  refresh();
}

function renderCurrencies() {
  const c = state.currencies;
  const el = document.getElementById("currencyStrip");
  if (!el) return;
  const suffixOrbLabel = SUFFIX_ORB_IMPLEMENTED
    ? `塑界後綴石 ${c.suffixOrb ?? 0}`
    : `塑界後綴石 ${c.suffixOrb ?? 0}（未實裝）`;
  el.innerHTML = `
    <span class="cur-pill">混沌石 ${c.chaos}</span>
    <span class="cur-pill">改造石 ${c.alteration}</span>
    <span class="cur-pill ${SUFFIX_ORB_IMPLEMENTED ? "" : "is-unimplemented"}" title="${SUFFIX_ORB_IMPLEMENTED ? "" : SUFFIX_ORB_DISABLED_REASON}">${suffixOrbLabel}</span>
    <span class="cur-pill">點金石 ${c.alchemy}</span>
    <span class="cur-pill">崇高石 ${c.exalted}</span>
  `;
}

function renderDailyAndDungeons() {
  const dailyEl = document.getElementById("dailyGrid");
  if (dailyEl) {
    dailyEl.innerHTML = state.dailyChecks
      .map(
        (d, idx) =>
          `<div class="strip-cell clickable" data-daily="${idx}"><div>${d.title}</div><div class="${d.done ? "accent" : "muted"}">${d.status}</div></div>`
      )
      .join("");
    dailyEl.querySelectorAll("[data-daily]").forEach((el) => {
      el.addEventListener("click", () => {
        const item = state.dailyChecks[Number(el.dataset.daily)];
        if (item && !item.done) {
          item.done = true;
          item.status = "已完成";
          state.currencies.chaos += 2;
          grantExp(Math.round((state.expNext || 500) * 0.05));
          state.logs.unshift(`完成「${item.title}」，獲得 2 枚混沌石與每日經驗。`);
          refresh();
        }
      });
    });
  }

  const dungeonEl = document.getElementById("dungeonGrid");
  if (dungeonEl) {
    dungeonEl.innerHTML = state.dungeons
      .map(
        (dg, idx) =>
          `<div class="strip-cell clickable" data-dungeon="${idx}"><span>${dg.name}</span><span class="${dg.left > 0 ? "accent" : "muted"}">${dg.left} 次</span></div>`
      )
      .join("");
    dungeonEl.querySelectorAll("[data-dungeon]").forEach((el) => {
      el.addEventListener("click", () => {
        const dg = state.dungeons[Number(el.dataset.dungeon)];
        if (dg && dg.left > 0) {
          dg.left -= 1;
          grantExp(Math.round((state.expNext || 500) * 0.12));
          state.logs.unshift(`挑戰副本「${dg.name}」，剩餘 ${dg.left} 次。`);
          refresh();
        }
      });
    });
  }
}

function renderActionTiles() {
  const grid = document.getElementById("actionGrid");
  if (!grid) return;
  const tiles = [
    {
      title: "重置每日／副本",
      desc: "恢復今日進度與次數",
      onClick: () => {
        state.dailyChecks = DEFAULT_DAILY_CHECKS.map((d) => ({ ...d }));
        state.dungeons = DEFAULT_DUNGEONS.map((dg) => ({ ...dg }));
        state.logs.unshift("已重置每日進度與副本剩餘次數。");
        refresh();
      },
    },
    { title: "世界首領", desc: "切換第十階領主", onClick: () => { stopAutoAttack(); applyMapTier("t10"); refresh(); } },
    { title: "傷害測試", desc: "立即揮擊一次", onClick: () => handleAttack() },
    { title: "工坊做裝", desc: "前往洗詞綴", onClick: () => switchTab("crafting") },
    { title: "天賦昇華", desc: "前往分配節點", onClick: () => switchTab("passives") },
    { title: "背包戰利品", desc: "裝備或拆解裝備", onClick: () => switchTab("inventory") },
    {
      title: "休息",
      desc: "回復 30% 生命",
      onClick: () => {
        state.playerHp = Math.min(state.playerMaxHp, Math.round(state.playerHp + state.playerMaxHp * 0.3));
        refresh();
      },
    },
    { title: "冥想", desc: "回復魔力", onClick: () => { state.mana = state.maxMana; refresh(); } },
    { title: "酒館", desc: "清除疲勞", onClick: () => { state.fatigue = 0; refresh(); } },
    { title: "復活", desc: "補滿生命與魔力", onClick: () => { state.playerHp = state.playerMaxHp; state.mana = state.maxMana; refresh(); } },
  ];
  grid.innerHTML = tiles
    .map(
      (t, i) =>
        `<button class="tile-btn poe-panel" data-tile="${i}" type="button"><strong>${t.title}</strong><span>${t.desc}</span></button>`
    )
    .join("");
  grid.querySelectorAll("[data-tile]").forEach((btn) =>
    btn.addEventListener("click", () => tiles[Number(btn.dataset.tile)].onClick())
  );
}

function renderBars() {
  syncExpRequirement();
  const maxLv = Number.isFinite(MAX_LEVEL) ? MAX_LEVEL : 100;
  const char = normalizeCharacterProfile(state.character);
  const nameEl = document.getElementById("charNameDisplay");
  if (nameEl) nameEl.textContent = char.name;

  const metaEl = document.getElementById("charMetaSub");
  if (metaEl) {
    const ascLabel = char.ascendancy.name ? `・${char.ascendancy.name}` : "";
    metaEl.textContent = `等級 ${state.level}・${char.className}${ascLabel}・疲勞 ${state.fatigue}`;
  }

  const hpNow = Math.round(state.playerHp);
  const hpMax = Math.max(1, Math.round(state.playerMaxHp));
  const hpPct = Math.max(0, Math.min(100, (hpNow / hpMax) * 100));
  const manaPct = Math.max(0, Math.min(100, (state.mana / Math.max(1, state.maxMana)) * 100));
  const isMaxLevel = state.level >= maxLv;
  const expPct = isMaxLevel ? 100 : Math.max(0, Math.min(100, (state.exp / Math.max(1, state.expNext)) * 100));

  const hpFill = document.getElementById("hpFill");
  const manaFill = document.getElementById("manaFill");
  const expFill = document.getElementById("expFill");
  if (hpFill) hpFill.style.width = `${hpPct}%`;
  if (manaFill) manaFill.style.width = `${manaPct}%`;
  if (expFill) expFill.style.width = `${expPct}%`;

  const hpText = document.getElementById("hpText");
  const manaText = document.getElementById("manaText");
  const expText = document.getElementById("expText");
  if (hpText) hpText.textContent = `${hpNow} / ${hpMax}`;
  if (manaText) manaText.textContent = `${state.mana} / ${state.maxMana}`;
  if (expText) expText.textContent = isMaxLevel ? "MAX" : `${state.exp} / ${state.expNext}`;
}

function ensureCraftSwitch() {
  const craftingSection = document.getElementById("tab-crafting");
  if (!craftingSection || document.getElementById("craftTargetBar")) return;
  const bar = document.createElement("div");
  bar.id = "craftTargetBar";
  bar.className = "inline-actions";
  bar.style.marginBottom = "8px";
  bar.innerHTML = `
    <button id="craftTargetWeaponBtn" class="poe-btn primary" type="button">打造目標：武器</button>
    <button id="craftTargetArmorBtn" class="poe-btn" type="button">打造目標：胸甲</button>
  `;
  craftingSection.prepend(bar);
  document.getElementById("craftTargetWeaponBtn")?.addEventListener("click", () => {
    craftTarget = "weapon";
    refresh();
  });
  document.getElementById("craftTargetArmorBtn")?.addEventListener("click", () => {
    craftTarget = "armor";
    refresh();
  });
}

function renderItemTooltip() {
  if (!tooltipEl) return;
  ensureCraftSwitch();
  document.getElementById("craftTargetWeaponBtn")?.classList.toggle("primary", craftTarget === "weapon");
  document.getElementById("craftTargetArmorBtn")?.classList.toggle("primary", craftTarget === "armor");
  const showDetail = isDetailShown();
  const maxFireResCap = state.caps?.maxFireRes ?? BASE_RULES.caps.maxFireRes;
  const wingRenderer = (color, flip) => renderWingSvg(color, flip, true);

  if (craftTarget === "armor") {
    const armor = state.armor;
    const mods = armor.mods ?? [];
    const rarity = getRarityMeta(mods);
    const factionArt = resolveFactionArt(armor, rarity.key);
    const headerStyle = getFactionHeaderStyle(factionArt);
    const prefixes = mods.filter((m) => m.slot === "prefix");
    const suffixes = mods.filter((m) => m.slot === "suffix");
    const bonus = getArmorBonus();
    const renderLines = (list, slotLabel) =>
      list
        .map((m) => {
          const tierText = m.tier ? `・${TIER_LABELS[m.tier] ?? `T${m.tier}`}` : "";
          const tierClass = m.tier ? `tier-${m.tier}` : "";
          const altRoll = showDetail
            ? `<div class="poe-hover-mod-detail">${formatRollRangeText(DB, m)}</div>`
            : "";
          return `<div class="mod-line ${tierClass}"><span class="mod-tag">[${slotLabel}${tierText}]</span>${formatModDesc(m)}${altRoll}</div>`;
        })
        .join("");

    tooltipEl.innerHTML = `
      <div class="tooltip-header rarity-${rarity.key} ${factionArt.key ? "has-faction" : ""} ${factionArt.isDual ? "is-dual" : ""}" style="${headerStyle}">
        <div class="poe-wings-wrap edge-to-edge">
          ${renderFactionEmblemHtml(factionArt, wingRenderer, "left")}
          <div class="poe-wings-title">${armor.name}</div>
          ${renderFactionEmblemHtml(factionArt, wingRenderer, "right")}
        </div>
      </div>
      <div class="tooltip-meta">${rarity.label} · ${getSlotSummary(mods, "armor")}${factionArt.label ? ` · ${factionArt.label}` : ""}</div>
      <div class="tooltip-section">
        <div>基底生命：<span class="stat-val">+${Math.round(armor.life + bonus.lifeAdd)}</span></div>
        <div>火焰抗性：<span class="stat-val">+${Math.round(Math.min(maxFireResCap, (armor.fireRes ?? 0) + bonus.fireResAdd) * 100)}%</span></div>
      </div>
      <div class="tooltip-section">
        ${renderLines(prefixes, "前綴") || ""}
        ${renderLines(suffixes, "後綴") || ""}
        ${!mods.length ? `<div style="color:#666">（尚未附加詞綴）</div>` : ""}
      </div>
    `;
    return;
  }

  const base = state.weaponBase;
  const rarity = getRarityMeta(state.weaponMods);
  const factionArt = resolveFactionArt(base, rarity.key);
  const headerStyle = getFactionHeaderStyle(factionArt);
  const prefixes = state.weaponMods.filter((m) => m.slot === "prefix");
  const suffixes = state.weaponMods.filter((m) => m.slot === "suffix");
  const renderLines = (list, slotLabel) =>
    list.length
      ? list
          .map((m) => {
            const tierText = m.tier ? `・${TIER_LABELS[m.tier] ?? `T${m.tier}`}` : "";
            const tierClass = m.tier ? `tier-${m.tier}` : "";
            const altRoll = showDetail
              ? `<div class="poe-hover-mod-detail">${formatRollRangeText(DB, m)}</div>`
              : "";
            return `<div class="mod-line ${tierClass}"><span class="mod-tag">[${slotLabel}${tierText}]</span>${formatModDesc(m)}${altRoll}</div>`;
          })
          .join("")
      : "";

  tooltipEl.innerHTML = `
    <div class="tooltip-header rarity-${rarity.key} ${factionArt.key ? "has-faction" : ""} ${factionArt.isDual ? "is-dual" : ""}" style="${headerStyle}">
      <div class="poe-wings-wrap edge-to-edge">
        ${renderFactionEmblemHtml(factionArt, wingRenderer, "left")}
        <div class="poe-wings-title">${base.name}</div>
        ${renderFactionEmblemHtml(factionArt, wingRenderer, "right")}
      </div>
    </div>
    <div class="tooltip-meta">${rarity.label} · ${getSlotSummary(state.weaponMods, "weapon")}${factionArt.label ? ` · ${factionArt.label}` : ""}</div>
    <div class="tooltip-section">
      <div>武器傷害：<span class="stat-val">${base.baseMin} 至 ${base.baseMax}</span></div>
      <div>基礎暴擊率：<span class="stat-val">${(base.baseCrit * 100).toFixed(2)}%</span></div>
    </div>
    <div class="tooltip-section">
      ${renderLines(prefixes, "前綴") || ""}
      ${renderLines(suffixes, "後綴") || ""}
      ${!state.weaponMods.length ? `<div style="color:#666">（尚未附加詞綴）</div>` : ""}
    </div>
  `;
}

function renderCombatPanel(stats) {
  if (!combatEl) return;
  if (zoneTitleEl) zoneTitleEl.textContent = state.enemyName;
  const enemyPct = Math.max(0, Math.min(100, (state.enemyHp / Math.max(1, state.enemyMaxHp)) * 100));
  const igniteText =
    state.igniteTurns > 0 ? `｜點燃剩餘 ${state.igniteTurns} 回合（每秒 ${Math.round(state.igniteDps)}）` : "";
  const cocEnabled = document.getElementById("linkCocFireball")?.checked ?? true;
  const cdLeft = triggerBus.getCooldown?.("coc_fireball") ?? 0;
  const cocStatus = !cocEnabled ? "已停用" : cdLeft > 0 ? `冷卻剩餘 ${cdLeft} 回合` : "就緒";

  const elapsedSec = Math.max(1, (Date.now() - combatSession.startedAt) / 1000);
  const avgDps = combatSession.totalDamage / elapsedSec;
  const expPerHour = Math.round((combatSession.sessionExp / elapsedSec) * 3600);

  combatEl.innerHTML = `
    <div style="padding:14px;">
      <div><strong>${state.enemyName}</strong>（Lv.${state.enemyLevel ?? 6}）｜擊殺數：<span class="stat-val">${state.kills}</span>｜生命：<span class="stat-val">${Math.round(state.enemyHp)} / ${Math.round(state.enemyMaxHp)}</span>｜火焰抗性：${Math.round(state.enemyFireRes * 100)}%${igniteText}</div>
      <div class="enemy-hp-track"><div class="enemy-hp-fill" style="width:${enemyPct}%"></div></div>
      <div style="margin-top:6px;">
        平均基礎傷害：<span class="stat-val">${stats.baseDamage.toFixed(1)}</span>｜
        增加傷害：<span class="stat-val">+${Math.round(stats.inc * 100)}%</span>｜
        更多傷害倍率：<span class="stat-val">${stats.moreProd.toFixed(2)} 倍</span>｜
        暴擊率：<span class="stat-val">${(stats.critChance * 100).toFixed(1)}%</span>｜
        暴擊傷害加成：<span class="stat-val">${Math.round(stats.critMulti * 100)}%</span>｜
        火焰穿透：<span class="stat-val">${Math.round(stats.firePen * 100)}%</span>｜
        命中：<span class="stat-val">${Math.round(stats.accuracy)}</span>｜
        火抗上限：<span class="stat-val">${Math.round((stats.caps?.maxFireRes ?? 0.75) * 100)}%</span>｜
        火球連線：${cocStatus}
      </div>
      <div style="margin-top:6px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;color:#b5aa99;">
        <span>本次階段擊殺：<span class="stat-val">${combatSession.sessionKills}</span></span>
        <span>平均 DPS：<span class="stat-val">${avgDps.toFixed(1)}</span></span>
        <span>預估每小時經驗：<span class="stat-val">${expPerHour.toLocaleString()}</span></span>
        <button id="resetCombatStatsBtn" class="poe-btn" type="button" style="padding:4px 10px;font-size:0.82rem;">重置統計</button>
      </div>
    </div>
  `;
  document.getElementById("resetCombatStatsBtn")?.addEventListener("click", () => {
    resetCombatSession();
    state.logs.unshift("已重置本次戰鬥統計（擊殺、DPS、每小時經驗）。");
    refresh();
  });
}

function renderCharacterSlotsAndPanel(stats) {
  const char = normalizeCharacterProfile(state.character);
  state.character = char;
  const classDef = getClassDef(char.lockedClassId);

  if (characterSlotBarEl) {
    characterSlotBarEl.innerHTML = "";
    characterSlotBarEl.hidden = true;
    characterSlotBarEl.classList.remove("poe-panel");
  }

  if (!characterEl) return;
  const maxLv = Number.isFinite(MAX_LEVEL) ? MAX_LEVEL : 100;
  const armorFireRes = Math.round((state.effectiveArmorFireRes ?? state.armor?.fireRes ?? 0) * 100);
  const armorLife = Math.round((state.armor?.life ?? 0) + getArmorBonus().lifeAdd);

  const ascButtons = classDef.ascendancies
    .map((asc) => {
      const active = char.ascendancy.id === asc.id;
      return `<button class="poe-btn ${active ? "primary" : ""}" data-select-asc="${asc.id}" type="button">${asc.name}${active ? "（目前）" : ""}</button>`;
    })
    .join("");

  const ascTree = ASCENDANCY_TREES[char.ascendancy.id] ?? { nodes: [] };
  const ascNodesHtml = (ascTree.nodes ?? []).length
    ? ascTree.nodes
        .map((n) => {
          const allocated = char.ascendancy.allocatedNodes.includes(n.id);
          return `<button class="poe-btn ${allocated ? "primary" : ""}" data-asc-node="${n.id}" ${allocated ? "disabled" : ""} type="button">${n.name}</button>`;
        })
        .join("")
    : `<span class="muted">昇華天賦節點尚未填入（已預留 ${char.ascendancy.id ?? "未選昇華"} 樹結構）。</span>`;

  characterEl.innerHTML = `
    <h3 style="margin:0 0 10px;color:#e2c078;">流亡者面板（${slotRegistry.activeSlotId ?? "未選取"}）</h3>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;">
      <div class="poe-panel" style="padding:12px;">
        <div><strong>基礎職業（不可變）：</strong>${classDef.name}</div>
        <div>等級：Lv.${state.level} / ${maxLv}</div>
        <div>初始屬性：力量 ${char.attributes.str}・敏捷 ${char.attributes.dex}・智慧 ${char.attributes.int}</div>
        <div>武器：${state.weaponBase.name}（${state.weaponMods.length} 詞綴）</div>
        <div>胸甲：${state.armor.name}（+${armorLife} 生命、+${armorFireRes}% 火抗、${(state.armor.mods ?? []).length} 詞綴）</div>
      </div>
      <div class="poe-panel" style="padding:12px;">
        <div><strong>戰鬥數值</strong></div>
        <div>平均基礎傷害：${stats.baseDamage.toFixed(1)}</div>
        <div>增加傷害：+${Math.round(stats.inc * 100)}%</div>
        <div>更多傷害倍率：${stats.moreProd.toFixed(2)} 倍</div>
        <div>暴擊率：${(stats.critChance * 100).toFixed(1)}%</div>
        <div>暴擊傷害加成：${Math.round(stats.critMulti * 100)}%</div>
        <div>火焰穿透：${Math.round(stats.firePen * 100)}%</div>
        <div>命中值：${Math.round(stats.accuracy)}｜閃避值：${Math.round(stats.evasion)}</div>
      </div>
    </div>

    <div class="poe-panel" style="padding:12px;margin-top:12px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <strong>昇華職業（3 選 1 可更換）</strong>
        <span class="muted">昇華點數：可用 ${char.ascendancy.points} / 已取得 ${char.ascendancy.earnedPoints} / 上限 ${MAX_ASCENDANCY_POINTS}</span>
      </div>
      <div class="inline-actions" style="margin-top:8px;">${ascButtons}</div>
      <div class="inline-actions" style="margin-top:8px;">
        <button id="grantAscPointBtn" class="poe-btn" type="button">測試發放 +2 昇華點</button>
        <button id="resetAscNodesBtn" class="poe-btn" type="button">重置昇華天賦</button>
      </div>
      <div class="inline-actions" style="margin-top:10px;">${ascNodesHtml}</div>
    </div>

    <div class="poe-panel" style="padding:12px;margin-top:12px;">
      <strong>血裔昇華（預留空槽）</strong>
      <div class="muted" style="margin-top:4px;">
        狀態：${char.bloodlineAscendancy.unlocked ? "已解鎖" : "尚未解鎖"}・路線：${char.bloodlineAscendancy.name ?? "無"}・點數：${char.bloodlineAscendancy.points}
      </div>
    </div>
  `;

  characterEl.querySelectorAll("[data-select-asc]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!hasActiveCharacter()) return;
      const ascId = btn.dataset.selectAsc;
      const res = updateSlotAscendancy(slotRegistry.activeSlotId, ascId, buildFreshState);
      if (!res.ok) {
        state.logs.unshift(`無法切換昇華（${res.reason}）。`);
        refresh();
        return;
      }
      slotRegistry = normalizeRegistryEmpty(res.registry);
      state.character = normalizeCharacterProfile(res.slot.profile, res.slot.profile.lockedClassId);
      state.logs.unshift(
        `已切換昇華為「${state.character.ascendancy.name}」${res.refunded ? `（退還 ${res.refunded} 點）` : ""}。`
      );
      refresh();
    });
  });

  characterEl.querySelectorAll("[data-asc-node]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!hasActiveCharacter()) return;
      const nodeId = btn.dataset.ascNode;
      const asc = state.character.ascendancy;
      if (!nodeId || asc.points <= 0 || asc.allocatedNodes.includes(nodeId)) return;

      asc.points -= 1;
      asc.allocatedNodes.push(nodeId);

      const nextStats = getCurrentStats();
      state.maxMana = Math.max(50, Math.round(nextStats.maxMana ?? 50));
      state.mana = Math.min(state.maxMana, state.mana);

      state.logs.unshift(`已點亮昇華天賦：${nodeId}（剩餘 ${asc.points} 點）。`);
      slotRegistry = normalizeRegistryEmpty(saveState(state, slotRegistry.activeSlotId, buildFreshState));
      refresh();
    });
  });

  characterEl.querySelector("#grantAscPointBtn")?.addEventListener("click", () => {
    if (!hasActiveCharacter()) return;
    const asc = state.character.ascendancy;
    const nextEarned = Math.min(MAX_ASCENDANCY_POINTS, asc.earnedPoints + 2);
    const delta = nextEarned - asc.earnedPoints;
    asc.earnedPoints = nextEarned;
    asc.points += delta;
    state.logs.unshift(
      delta > 0
        ? `發放 +${delta} 昇華點數（目前已取得 ${nextEarned}/${MAX_ASCENDANCY_POINTS}）。`
        : "昇華點數已達上限 8 點。"
    );
    slotRegistry = normalizeRegistryEmpty(saveState(state, slotRegistry.activeSlotId, buildFreshState));
    refresh();
  });

  characterEl.querySelector("#resetAscNodesBtn")?.addEventListener("click", () => {
    if (!hasActiveCharacter()) return;
    const asc = state.character.ascendancy;
    const refunded = asc.allocatedNodes.length;
    asc.points += refunded;
    asc.allocatedNodes = [];
    state.logs.unshift(`已重置昇華天賦，退還 ${refunded} 點昇華點數（不影響等級天賦）。`);
    slotRegistry = normalizeRegistryEmpty(saveState(state, slotRegistry.activeSlotId, buildFreshState));
    refresh();
  });
}

function renderPassivePanel(passiveInc) {
  if (!passiveEl) return;
  const allocatedSet = new Set(state.allocatedPassives ?? []);
  const available = getAvailableNodes();
  const nodeButtons = (passiveTree.nodes ?? [])
    .map((n) => {
      const isAllocated = allocatedSet.has(n.id);
      const isAvailable = available.some((a) => a.id === n.id);
      const stateLabel = isAllocated ? "已點亮" : isAvailable ? "可點亮" : "未連線";
      const disabled = !isAvailable || state.passivePoints <= 0 ? "disabled" : "";
      return `<button class="poe-btn" data-node="${n.id}" ${disabled} type="button">${n.name}（${stateLabel}）</button>`;
    })
    .join("");

  passiveEl.innerHTML = `
    <div style="padding:14px;display:flex;flex-direction:column;gap:10px;">
      <div>剩餘等級天賦點數：<span class="stat-val">${state.passivePoints}</span>｜天賦增加傷害：<span class="stat-val">+${Math.round(passiveInc * 100)}%</span></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">${nodeButtons || `<span class="muted">空白天賦樹（nodes: []），可於 data/passives/tree.json 擴充節點。</span>`}</div>
    </div>
  `;
  passiveEl.querySelectorAll("[data-node]").forEach((btn) =>
    btn.addEventListener("click", () => allocateNodeById(btn.dataset.node))
  );
}

function renderInventory() {
  renderInventoryView({
    state,
    invFilter,
    selectedInvIdx,
    isAltLocked,
    getArmorBonus,
    bindHoverEvents: hoverTooltip.bindHoverEvents,
    onFilterChange: (nextFilter) => {
      invFilter = nextFilter;
      refresh();
    },
    onToggleLockMode: () => {
      isAltLocked = !isAltLocked;
      renderItemTooltip();
      hoverTooltip.render();
      refresh();
    },
    onSalvageNonT1: () => {
      const kept = [];
      let gained = 0;
      let salvagedCount = 0;
      let skippedLocked = 0;
      for (const item of state.inventory) {
        if (item.locked) {
          kept.push(item);
          skippedLocked += 1;
          continue;
        }
        const hasT1 = getItemMods(item).some((m) => m.tier === 1);
        if (hasT1) kept.push(item);
        else {
          gained += getSalvageValue(item);
          salvagedCount += 1;
        }
      }
      if (!salvagedCount) {
        state.logs.unshift(
          skippedLocked ? `已跳過 ${skippedLocked} 件鎖定裝備，未拆解任何物品。` : "背包內所有裝備都包含 T1 詞綴。"
        );
      } else {
        state.inventory = kept;
        state.currencies.alteration += gained;
        state.logs.unshift(
          `已拆解 ${salvagedCount} 件無 T1 裝備，獲得 ${gained} 枚改造石${skippedLocked ? `（跳過 ${skippedLocked} 件鎖定）` : ""}。`
        );
      }
      selectedInvIdx = 0;
      hoverTooltip.clearHover();
      refresh();
    },
    onSelectItem: (idx, shouldRefresh) => {
      selectedInvIdx = idx;
      if (shouldRefresh) refresh();
    },
    onToggleItemLock: (idx) => {
      const item = state.inventory[idx];
      if (!item) return;
      item.locked = !item.locked;
      state.logs.unshift(`${item.locked ? "已鎖定" : "已解鎖"}「${item.name}」。`);
      refresh();
    },
    onEquipItem: (idx) => {
      const picked = state.inventory[idx];
      if (!picked) return;
      if (picked.kind === "armor") {
        const oldArmor = {
          uid: `ar_${Date.now()}_old`,
          kind: "armor",
          name: state.armor.name,
          armor: { ...state.armor, mods: [...(state.armor.mods ?? [])] },
          locked: Boolean(state.armor.locked),
          faction: state.armor?.faction ?? null,
          factions: state.armor?.factions ?? null,
        };
        state.armor = {
          ...picked.armor,
          mods: [...(picked.armor.mods ?? [])],
          locked: Boolean(picked.locked),
          faction: picked.faction ?? null,
          factions: picked.factions ?? null,
        };
        state.inventory[idx] = oldArmor;
        state.logs.unshift(`已裝備胸甲「${picked.name}」，原胸甲已放入背包。`);
      } else {
        const oldWeapon = {
          uid: `wp_${Date.now()}_old`,
          kind: "weapon",
          name: state.weaponBase.name,
          base: { ...state.weaponBase },
          mods: [...state.weaponMods],
          locked: false,
          faction: state.weaponBase?.faction ?? null,
          factions: state.weaponBase?.factions ?? null,
        };
        state.weaponBase = {
          ...picked.base,
          faction: picked.faction ?? picked.base?.faction ?? null,
          factions: picked.factions ?? picked.base?.factions ?? null,
        };
        state.weaponMods = picked.mods;
        state.inventory[idx] = oldWeapon;
        state.logs.unshift(`已裝備武器「${picked.name}」，原武器已放入背包。`);
      }
      hoverTooltip.clearHover();
      refresh();
    },
    onSalvageItem: (idx) => {
      const picked = state.inventory[idx];
      if (!picked || picked.locked) return;
      const gained = getSalvageValue(picked);
      state.inventory.splice(idx, 1);
      state.currencies.alteration += gained;
      state.logs.unshift(`拆解「${picked.name}」，獲得 ${gained} 枚改造石。`);
      selectedInvIdx = 0;
      hoverTooltip.clearHover();
      refresh();
    },
    onSendToCraft: (idx) => {
      const picked = state.inventory[idx];
      if (!picked) return;
      if (picked.kind === "armor") {
        craftTarget = "armor";
        state.armor = {
          ...picked.armor,
          mods: [...(picked.armor.mods ?? [])],
          locked: Boolean(picked.locked),
          faction: picked.faction ?? null,
          factions: picked.factions ?? null,
        };
      } else {
        craftTarget = "weapon";
        state.weaponBase = {
          ...picked.base,
          faction: picked.faction ?? picked.base?.faction ?? null,
          factions: picked.factions ?? picked.base?.factions ?? null,
        };
        state.weaponMods = [...(picked.mods ?? [])];
      }
      state.logs.unshift(`已將「${picked.name}」送入工坊作為打造目標。`);
      switchTab("crafting");
      refresh();
    },
  });
}

function renderChat() {
  if (!chatFeedEl) return;
  chatFeedEl.innerHTML = state.chatMessages
    .map(
      (m) =>
        `<div><span class="chat-msg-author">${m.author}</span> <span class="muted">(${m.time})</span><div>${m.text}</div></div>`
    )
    .join("");
}

function refresh() {
  const stats = getCurrentStats();
  syncCurrencyUiState();
  renderCurrencies();
  renderDailyAndDungeons();
  renderActionTiles();
  renderBars();
  renderCombatPanel(stats);
  renderCharacterSlotsAndPanel(stats);
  renderItemTooltip();
  renderPassivePanel(getPassiveInc());
  renderInventory();
  renderChat();
  if (logEl) renderLog(logEl, state.logs);
  hoverTooltip.render();
  if (isLobbyOpen) renderCharacterSelectScreen();
  syncEnterGameButton();
}

function handleAttack() {
  if (isAttacking || !hasActiveCharacter()) return;
  isAttacking = true;
  try {
    state.turnCount += 1;
    state.mana = Math.max(0, state.mana - 5);

    const stats = getCurrentStats();
    if (state.armorRegen > 0 && state.playerHp < state.playerMaxHp) {
      state.playerHp = Math.min(state.playerMaxHp, Math.round(state.playerHp + state.armorRegen));
    }

    let igniteText = "";
    if (state.igniteTurns > 0 && state.igniteDps > 0) {
      state.enemyHp = Math.max(1, state.enemyHp - state.igniteDps);
      state.igniteTurns -= 1;
      igniteText = `｜點燃灼燒 ${Math.round(state.igniteDps)} 點`;
    }

    const combatState = {
      ...state,
      armor: { ...state.armor, fireRes: state.effectiveArmorFireRes ?? state.armor?.fireRes ?? 0 },
    };

    const { mitigated, defeated, isCrit, effectiveRes, extraHits, enemyCounter, playerDown } =
      resolveAttack(combatState, stats, triggerBus);
    state.enemyHp = combatState.enemyHp;
    state.playerHp = Math.round(combatState.playerHp);
    state.mana = combatState.mana;
    state.igniteTurns = combatState.igniteTurns;
    state.igniteDps = combatState.igniteDps;

    const extraTotal = extraHits.reduce((sum, h) => sum + (h.mitigated ?? 0), 0);
    combatSession.totalDamage += mitigated + extraTotal;

    const critTag = isCrit ? "【暴擊】" : "【命中】";
    const resText = `${Math.round(effectiveRes * 100)}%`;
    const procText = extraHits.length
      ? `｜觸發 ${extraHits.map((h) => `${h.label}（造成 ${Math.round(h.mitigated)} 點傷害）`).join("、")}`
      : "";

    let statusText = "";
    if (defeated) {
      const tier = MAP_TIERS[state.currentTier] ?? MAP_TIERS.t1;
      const reward = tier.rewardPoints ?? 1;
      const gainedExp = computeEffectiveKillExp(tier.baseExp ?? 180, state.level, tier.level ?? 6, 2);

      state.kills += 1;
      state.passivePoints += reward;
      state.currencies.chaos += reward;
      combatSession.sessionKills += 1;
      combatSession.sessionExp += gainedExp;
      grantExp(gainedExp);

      if (state.inventory.length < 12) {
        const drop = Math.random() < 0.35 ? rollDroppedArmor() : rollDroppedWeapon();
        state.inventory.unshift(drop);
      }
      let autoSaveNote = "";
      if (state.kills % 3 === 0) {
        slotRegistry = normalizeRegistryEmpty(saveState(state, slotRegistry.activeSlotId, buildFreshState));
        autoSaveNote = "・已自動存檔";
      }
      statusText = `（擊殺 ${state.enemyName}，+${gainedExp} 經驗、+${reward} 天賦點、+${reward} 混沌石與戰利品${autoSaveNote}）`;
    } else {
      statusText = `｜目標反擊造成 ${Math.round(enemyCounter)} 點傷害${playerDown ? "（流亡者倒地，已重置生命）" : ""}`;
      if (playerDown) stopAutoAttack("流亡者倒地，已自動停止掛機。");
    }

    state.logs.unshift(
      `第 ${state.turnCount} 回合 ${critTag} 造成 ${Math.round(mitigated)} 點火焰傷害（有效火焰抗性 ${resText}）${igniteText}${procText}${statusText}`
    );
    refresh();
  } catch (err) {
    stopAutoAttack("戰鬥發生例外，已自動停止掛機。");
    state.logs.unshift(`戰鬥錯誤：${err?.message ?? String(err)}`);
    refresh();
  } finally {
    isAttacking = false;
  }
}

document.getElementById("attackBtn")?.addEventListener("click", handleAttack);
document.getElementById("teleportBtn")?.addEventListener("click", () => {
  stopAutoAttack();
  const idx = MAP_TIER_ORDER.indexOf(state.currentTier);
  const next = MAP_TIER_ORDER[(idx + 1) % MAP_TIER_ORDER.length];
  applyMapTier(next);
  state.logs.unshift(`傳送至 ${state.enemyName}`);
  refresh();
});

document.getElementById("craftBtn")?.addEventListener("click", () => {
  if (state.currencies.alteration <= 0) {
    state.logs.unshift("改造石不足。");
    refresh();
    return;
  }
  state.currencies.alteration -= 1;
  if (craftTarget === "armor") {
    state.armor.mods = rollArmorMods(DB, state.armor);
    state.logs.unshift(`使用改造石重骰胸甲：${state.armor.mods.map((m) => m.name).join("、")}`);
  } else {
    state.weaponMods = rollWeaponMods(DB, state.weaponBase);
    state.logs.unshift(`使用改造石重骰武器：${state.weaponMods.map((m) => m.name).join("、")}`);
  }
  refresh();
});

rerollSuffixBtn?.addEventListener("click", () => {
  if (!SUFFIX_ORB_IMPLEMENTED) {
    state.logs.unshift(SUFFIX_ORB_DISABLED_REASON);
    refresh();
    return;
  }
  if ((state.currencies.suffixOrb ?? 0) <= 0) {
    state.logs.unshift("塑界後綴石不足。");
    refresh();
    return;
  }
  state.currencies.suffixOrb -= 1;
  if (craftTarget === "armor") {
    state.armor.mods = rerollArmorSuffixes(DB, state.armor.mods ?? [], state.armor);
    state.logs.unshift("使用塑界後綴石：保留胸甲前綴並重骰後綴。");
  } else {
    state.weaponMods = rerollWeaponSuffixes(DB, state.weaponMods, state.weaponBase);
    state.logs.unshift("使用塑界後綴石：保留武器前綴並重骰後綴。");
  }
  refresh();
});

document.getElementById("rerollPrefixBtn")?.addEventListener("click", () => {
  if (state.currencies.alchemy <= 0) {
    state.logs.unshift("點金石不足。");
    refresh();
    return;
  }
  state.currencies.alchemy -= 1;
  if (craftTarget === "armor") {
    state.armor.mods = rerollArmorPrefixes(DB, state.armor.mods ?? [], state.armor);
    state.logs.unshift("使用點金石：保留胸甲後綴並重骰前綴。");
  } else {
    state.weaponMods = rerollWeaponPrefixes(DB, state.weaponMods, state.weaponBase);
    state.logs.unshift("使用點金石：保留武器後綴並重骰前綴。");
  }
  refresh();
});


document.getElementById("transmuteBtn")?.addEventListener("click", () => applyCraftToCurrentTarget("transmutation", "???"));
document.getElementById("augmentBtn")?.addEventListener("click", () => applyCraftToCurrentTarget("augmentation", "???"));
document.getElementById("alchemyBtn")?.addEventListener("click", () => applyCraftToCurrentTarget("orb_of_alchemy", "???"));
document.getElementById("chaosCraftBtn")?.addEventListener("click", () => applyCraftToCurrentTarget("chaos_orb", "???"));

document.getElementById("exaltBtn")?.addEventListener("click", () => {
  if (state.currencies.exalted <= 0) {
    state.logs.unshift("崇高石不足。");
    refresh();
    return;
  }
  const res =
    craftTarget === "armor"
      ? exaltArmorMod(DB, state.armor.mods ?? [], state.armor)
      : exaltWeaponMod(DB, state.weaponMods, state.weaponBase);
  if (!res.ok) {
    state.logs.unshift("詞綴已滿，無法再使用崇高石增幅。");
    refresh();
    return;
  }
  if (craftTarget === "armor") {
    state.armor.mods = res.mods;
    state.logs.unshift("使用崇高石為胸甲增幅一條新詞綴。");
  } else {
    state.weaponMods = res.mods;
    state.logs.unshift("使用崇高石為武器增幅一條新詞綴。");
  }
  state.currencies.exalted -= 1;
  refresh();
});

document.getElementById("passiveBtn")?.addEventListener("click", () => {
  const candidates = getAvailableNodes();
  if (!candidates.length) {
    state.logs.unshift("目前沒有可連線點亮的天賦節點。");
    refresh();
    return;
  }
  allocateNodeById(candidates[0].id);
});

document.getElementById("resetPassiveBtn")?.addEventListener("click", () => {
  const refundable = Math.max(0, state.allocatedPassives.length - 1);
  state.allocatedPassives = ["start"];
  state.passivePoints += refundable;
  state.logs.unshift(`已重置天賦，退還 ${refundable} 點天賦點數。`);
  refresh();
});

document.getElementById("rollDropBtn")?.addEventListener("click", () => {
  const drop = Math.random() < 0.35 ? rollDroppedArmor() : rollDroppedWeapon();
  state.inventory.unshift(drop);
  selectedInvIdx = 0;
  state.logs.unshift(`戰利品掉落：獲得「${drop.name}」。`);
  refresh();
});

document.getElementById("salvageAllBtn")?.addEventListener("click", () => {
  if (!state.inventory.length) {
    state.logs.unshift("背包內沒有可拆解的裝備。");
    refresh();
    return;
  }
  const kept = [];
  let gained = 0;
  let salvagedCount = 0;
  for (const item of state.inventory) {
    if (item.locked) kept.push(item);
    else {
      gained += getSalvageValue(item);
      salvagedCount += 1;
    }
  }
  state.inventory = kept;
  state.currencies.alteration += gained;
  selectedInvIdx = 0;
  state.logs.unshift(
    `已拆解 ${salvagedCount} 件裝備，獲得 ${gained} 枚改造石${kept.length ? `（保留 ${kept.length} 件鎖定）` : ""}。`
  );
  refresh();
});

document.getElementById("buyAltBtn")?.addEventListener("click", () => {
  if (state.currencies.chaos < 3) {
    state.logs.unshift("混沌石不足 3 枚。");
    refresh();
    return;
  }
  state.currencies.chaos -= 3;
  state.currencies.alteration += 5;
  state.logs.unshift("於市集兌換獲得 5 枚改造石。");
  refresh();
});

buySuffixOrbBtn?.addEventListener("click", () => {
  if (!SUFFIX_ORB_IMPLEMENTED) {
    state.logs.unshift(SUFFIX_ORB_DISABLED_REASON);
    refresh();
    return;
  }
  if (state.currencies.chaos < 3) {
    state.logs.unshift("混沌石不足 3 枚。");
    refresh();
    return;
  }
  state.currencies.chaos -= 3;
  state.currencies.suffixOrb = (state.currencies.suffixOrb ?? 0) + 3;
  state.logs.unshift("於市集兌換獲得 3 枚塑界後綴石。");
  refresh();
});

document.getElementById("saveBtn")?.addEventListener("click", () => {
  if (!hasActiveCharacter()) return;
  slotRegistry = normalizeRegistryEmpty(saveState(state, slotRegistry.activeSlotId, buildFreshState));
  state.logs.unshift(`已將進度儲存至 ${slotRegistry.activeSlotId}。`);
  refresh();
});

document.getElementById("resetSaveBtn")?.addEventListener("click", () => {
  stopAutoAttack();
  triggerBus.resetCooldowns?.();
  resetCombatSession();
  clearSave();
  slotRegistry = normalizeRegistryEmpty(ensureSlotRegistry(buildFreshState));
  const first = slotRegistry.activeSlotId ? slotRegistry.slots[slotRegistry.activeSlotId] : null;
  if (first) {
    applySavedData(first.state, first.profile.lockedClassId);
  } else {
    applySavedData(null, "scion");
    hasEnteredGameOnce = false;
  }
  applyMapTier(state.currentTier);
  state.logs.unshift("已清除全部存檔槽，請建立新角色。");
  setLobbyOpen(true);
  refresh();
});

document.getElementById("exportSaveBtn")?.addEventListener("click", exportSaveBackup);

const importSaveFileEl = document.getElementById("importSaveFile");
document.getElementById("importSaveBtn")?.addEventListener("click", () => importSaveFileEl?.click());
importSaveFileEl?.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  await importSaveFromFile(file);
  e.target.value = "";
});

document.getElementById("chatForm")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("chatInput");
  const text = input?.value.trim();
  if (!text) return;
  state.chatMessages.push({ author: state.character?.name || "流亡者", text, time: "剛剛" });
  input.value = "";
  renderChat();
  if (chatFeedEl) chatFeedEl.scrollTop = chatFeedEl.scrollHeight;
});

document.getElementById("scrollChatBtn")?.addEventListener("click", () => {
  if (chatFeedEl) chatFeedEl.scrollTop = chatFeedEl.scrollHeight;
});

async function init() {
  bindTermPeekPopovers(document);
  syncCurrencyUiState();
  try {
    const res = await fetch("./data/passives/tree.json");
    if (res.ok) passiveTree = await res.json();
  } catch {
    state.logs.unshift("天賦樹資料載入失敗，暫以空白天賦表運作。");
  }
  updateAutoButton();
  refresh();
  setLobbyOpen(true);
}

init();
