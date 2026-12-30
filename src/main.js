import { DB } from "../data/manifest.js";
import { createInitialState } from "./state/store.js";
import { saveState, loadState } from "./state/save.js";
import { rollWeaponMods, rerollWeaponSuffixes } from "./systems/crafting.js";
import { computeStats } from "./systems/stats.js";
import { resolveAttack } from "./systems/combat.js";
import { createTriggerBus } from "./systems/triggers.js";
import { renderLog } from "./ui/log.js";

const MAP_TIERS = {
  t1: { name: "第一階：(空格)", maxHp: 220, fireRes: 0.25, damage: 12, rewardPoints: 1 },
  t2: { name: "第二階：(空格)", maxHp: 520, fireRes: 0.45, damage: 24, rewardPoints: 2 },
  t3: { name: "第三階：(空格)", maxHp: 1100, fireRes: 0.65, damage: 42, rewardPoints: 3 },
};

const TIER_LABELS = { 1: "第一階", 2: "第二階", 3: "第三階" };

const state = createInitialState(DB);
state.turnCount = 0;
state.kills = 0;
state.exp = 0;
state.expNext = 100;
state.mana = 50;
state.maxMana = 50;
state.currentTier = "t1";
state.enemyName = MAP_TIERS.t1.name;

let passiveTree = { nodes: [] };

const saved = loadState();
if (saved) {
  if (Array.isArray(saved.weaponMods)) state.weaponMods = saved.weaponMods;
  if (typeof saved.passivePoints === "number") state.passivePoints = saved.passivePoints;
  if (Array.isArray(saved.allocatedPassives)) state.allocatedPassives = saved.allocatedPassives;
  if (typeof saved.turnCount === "number") state.turnCount = saved.turnCount;
}

const triggerBus = createTriggerBus(2);
triggerBus.on(
  "OnCrit",
  ({ stats, recordHit }) => {
    const procDamage = stats.baseDamage * (1 + stats.inc) * 0.6;
    recordHit("暴擊時施放：火球術", procDamage);
  },
  { id: "coc_fireball", cooldownTurns: 2 }
);

const combatEl = document.getElementById("combatPanel");
const tooltipEl = document.getElementById("itemTooltip");
const passiveEl = document.getElementById("passivePanel");
const logEl = document.getElementById("logPanel");
const tierSelectEl = document.getElementById("tierSelect");
const zoneTitleEl = document.getElementById("zoneTitle");

function applyMapTier(tierKey) {
  const tier = MAP_TIERS[tierKey] ?? MAP_TIERS.t1;
  state.currentTier = tierKey;
  state.enemyName = tier.name;
  state.enemyMaxHp = tier.maxHp;
  state.enemyHp = tier.maxHp;
  state.enemyFireRes = tier.fireRes;
  state.enemyDamage = tier.damage;
}

applyMapTier(state.currentTier);

tierSelectEl.addEventListener("change", (e) => {
  applyMapTier(e.target.value);
  state.logs.unshift(`進入區域：${state.enemyName}`);
  refresh();
});

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-pane").forEach((c) => c.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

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

function formatModDesc(mod) {
  if (mod.flatMin || mod.flatMax) return `附加 ${mod.flatMin ?? 0} 至 ${mod.flatMax ?? 0} 點額外火焰傷害`;
  if (mod.inc) return `增加 ${Math.round(mod.inc * 100)}% 火焰傷害`;
  if (mod.more) return `更多 ${Math.round(mod.more * 100)}% 火焰傷害`;
  if (mod.flatCrit) return `+${(mod.flatCrit * 100).toFixed(1)}% 額外基礎暴擊率`;
  if (mod.critInc) return `增加 ${Math.round(mod.critInc * 100)}% 暴擊率`;
  if (mod.critMultiFlat) return `+${Math.round(mod.critMultiFlat * 100)}% 額外暴擊傷害加成`;
  if (mod.firePen) return `傷害穿透 ${Math.round(mod.firePen * 100)}% 火焰抗性`;
  return mod.name;
}

function renderBars() {
  const hpPct = Math.max(0, Math.min(100, (state.playerHp / state.playerMaxHp) * 100));
  const manaPct = Math.max(0, Math.min(100, (state.mana / state.maxMana) * 100));
  const expPct = Math.max(0, Math.min(100, (state.exp / state.expNext) * 100));

  document.getElementById("hpFill").style.width = `${hpPct}%`;
  document.getElementById("manaFill").style.width = `${manaPct}%`;
  document.getElementById("expFill").style.width = `${expPct}%`;

  document.getElementById("hpText").textContent = `${state.playerHp} / ${state.playerMaxHp}`;
  document.getElementById("manaText").textContent = `${state.mana} / ${state.maxMana}`;
  document.getElementById("expText").textContent = `${state.exp} / ${state.expNext}`;
}

function renderItemTooltip() {
  const base = state.weaponBase;
  const prefixes = state.weaponMods.filter((m) => m.slot === "prefix");
  const suffixes = state.weaponMods.filter((m) => m.slot === "suffix");

  const renderLines = (list, slotLabel) =>
    list.length
      ? list
          .map((m) => {
            const tierText = m.tier ? `・${TIER_LABELS[m.tier] ?? `第${m.tier}階`}` : "";
            return `<div class="mod-line"><span class="mod-tag">[${slotLabel}${tierText}]</span>${formatModDesc(m)}</div>`;
          })
          .join("")
      : "";

  tooltipEl.innerHTML = `
    <div class="tooltip-header">${base.name}</div>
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
  zoneTitleEl.textContent = state.enemyName;
  combatEl.innerHTML = `
    <div style="padding:14px;">
      <div><strong>${state.enemyName}</strong>｜擊殺數：<span class="stat-val">${state.kills}</span>｜生命：<span class="stat-val">${state.enemyHp} / ${state.enemyMaxHp}</span>｜火焰抗性：${Math.round(state.enemyFireRes * 100)}%</div>
      <div style="margin-top:6px;">
        平均基礎傷害：<span class="stat-val">${stats.baseDamage.toFixed(1)}</span>｜
        增加傷害：<span class="stat-val">+${Math.round(stats.inc * 100)}%</span>｜
        更多傷害倍率：<span class="stat-val">${stats.moreProd.toFixed(2)} 倍</span>｜
        暴擊率：<span class="stat-val">${(stats.critChance * 100).toFixed(1)}%</span>｜
        暴擊傷害加成：<span class="stat-val">${Math.round(stats.critMulti * 100)}%</span>｜
        火焰穿透：<span class="stat-val">${Math.round(stats.firePen * 100)}%</span>
      </div>
    </div>
  `;
}

function renderPassivePanel(passiveInc) {
  const names = (passiveTree.nodes ?? [])
    .filter((n) => state.allocatedPassives.includes(n.id))
    .map((n) => n.name);
  const nextNames = getAvailableNodes().map((n) => n.name);

  passiveEl.innerHTML = `
    <div style="padding:14px;">
      <div>剩餘天賦點數：<span class="stat-val">${state.passivePoints}</span>｜天賦增加傷害：<span class="stat-val">+${Math.round(passiveInc * 100)}%</span></div>
      <div>已點亮節點：${names.join(" → ") || "無"}</div>
      <div>可連線點亮：${nextNames.join("、") || "無"}</div>
    </div>
  `;
}

function refresh() {
  const baseStats = computeStats(state);
  const passiveInc = getPassiveInc();
  const stats = { ...baseStats, inc: baseStats.inc + passiveInc };

  renderBars();
  renderCombatPanel(stats);
  renderItemTooltip();
  renderPassivePanel(passiveInc);
  renderLog(logEl, state.logs);
}

function handleAttack() {
  state.turnCount += 1;
  const baseStats = computeStats(state);
  const stats = { ...baseStats, inc: baseStats.inc + getPassiveInc() };
  const { mitigated, defeated, isCrit, effectiveRes, extraHits, enemyCounter, playerDown } =
    resolveAttack(state, stats, triggerBus);
  const critTag = isCrit ? "【暴擊】" : "【命中】";
  const resText = `${Math.round(effectiveRes * 100)}%`;
  const procText = extraHits.length
    ? `｜觸發 ${extraHits.map((h) => `${h.label}（造成 ${h.mitigated} 點傷害）`).join("、")}`
    : "";

  let statusText = "";
  if (defeated) {
    const reward = MAP_TIERS[state.currentTier]?.rewardPoints ?? 1;
    state.kills += 1;
    state.passivePoints += reward;
    state.exp = (state.exp + 25) % state.expNext;
    statusText = `（擊殺 ${state.enemyName}，獲得 ${reward} 點天賦點數並回復 20% 生命）`;
  } else {
    statusText = `｜目標反擊造成 ${enemyCounter} 點傷害${playerDown ? "（流亡者倒地，已重置生命）" : ""}`;
  }

  state.logs.unshift(
    `第 ${state.turnCount} 回合 ${critTag} 造成 ${mitigated} 點火焰傷害（有效火焰抗性 ${resText}）${procText}${statusText}`
  );
  refresh();
}

document.getElementById("attackBtn").addEventListener("click", handleAttack);
document.getElementById("quickAttackTile").addEventListener("click", handleAttack);

document.getElementById("craftBtn").addEventListener("click", () => {
  state.weaponMods = rollWeaponMods(DB);
  state.logs.unshift(`使用改造石重骰武器：${state.weaponMods.map((m) => m.name).join("、")}`);
  refresh();
});

document.getElementById("rerollSuffixBtn").addEventListener("click", () => {
  state.weaponMods = rerollWeaponSuffixes(DB, state.weaponMods);
  state.logs.unshift("使用塑界後綴石：保留前綴詞綴並重骰後綴詞綴。");
  refresh();
});

document.getElementById("passiveBtn").addEventListener("click", () => {
  if (state.passivePoints <= 0) {
    state.logs.unshift("沒有剩餘天賦點數可供分配。");
    refresh();
    return;
  }
  const candidates = getAvailableNodes();
  if (candidates.length === 0) {
    state.logs.unshift("目前沒有可連線點亮的天賦節點。");
    refresh();
    return;
  }
  const picked = candidates[0];
  state.allocatedPassives.push(picked.id);
  state.passivePoints -= 1;
  state.logs.unshift(`點亮天賦節點：${picked.name}（剩餘 ${state.passivePoints} 點）`);
  refresh();
});

document.getElementById("saveBtn").addEventListener("click", () => {
  saveState(state);
  state.logs.unshift("已將武器詞綴、天賦點數與回合進度儲存至本機紀錄。");
  refresh();
});

async function init() {
  try {
    const res = await fetch("./data/passives/tree.json");
    if (res.ok) passiveTree = await res.json();
  } catch {
    state.logs.unshift("天賦樹資料載入失敗，暫以空白天賦表運作。");
  }
  refresh();
}

init();
