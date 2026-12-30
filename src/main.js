import { DB } from "../data/manifest.js";
import { createInitialState } from "./state/store.js";
import { saveState, loadState } from "./state/save.js";
import { rollWeaponMods } from "./systems/crafting.js";
import { computeStats } from "./systems/stats.js";
import { resolveAttack } from "./systems/combat.js";
import { renderPanels } from "./ui/panels.js";
import { renderLog } from "./ui/log.js";

const state = createInitialState(DB);
const saved = loadState();
if (Array.isArray(saved?.weaponMods)) state.weaponMods = saved.weaponMods;

const panelsEl = document.getElementById("panels");
const logEl = document.getElementById("logPanel");

function refresh() {
  const stats = computeStats(state);
  renderPanels(panelsEl, state, stats);
  renderLog(logEl, state.logs);
}

document.getElementById("craftBtn").addEventListener("click", () => {
  state.weaponMods = rollWeaponMods(DB);
  state.logs.unshift(`重骰武器：${state.weaponMods.map((m) => m.name).join(" + ")}`);
  refresh();
});

document.getElementById("attackBtn").addEventListener("click", () => {
  const stats = computeStats(state);
  const { mitigated, defeated } = resolveAttack(state, stats);
  state.logs.unshift(`造成 ${mitigated} 傷害${defeated ? "（木樁已重置）" : ""}`);
  refresh();
});

document.getElementById("saveBtn").addEventListener("click", () => {
  saveState(state);
  state.logs.unshift("已儲存詞綴設定至 LocalStorage。");
  refresh();
});

refresh();
