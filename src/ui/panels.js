function toSafeNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function formatModSummary(mod) {
  if (!mod || typeof mod !== "object") return "";
  const parts = [];
  if (mod.flatMin || mod.flatMax) {
    parts.push(`+${toSafeNumber(mod.flatMin)}-${toSafeNumber(mod.flatMax)}點傷`);
  }
  if (mod.lifeAdd) parts.push(`+${Math.round(toSafeNumber(mod.lifeAdd))}生命`);
  if (mod.fireResAdd) parts.push(`+${Math.round(toSafeNumber(mod.fireResAdd) * 100)}%火抗`);
  if (mod.regenAdd) parts.push(`+${Math.round(toSafeNumber(mod.regenAdd))}回血`);
  if (mod.inc) parts.push(`+${Math.round(toSafeNumber(mod.inc) * 100)}% inc`);
  if (mod.more) parts.push(`+${Math.round(toSafeNumber(mod.more) * 100)}% more`);
  if (mod.flatCrit) parts.push(`+${(toSafeNumber(mod.flatCrit) * 100).toFixed(1)}%基礎暴率`);
  if (mod.critInc) parts.push(`+${Math.round(toSafeNumber(mod.critInc) * 100)}%暴率inc`);
  if (mod.critMultiFlat) parts.push(`+${Math.round(toSafeNumber(mod.critMultiFlat) * 100)}%暴傷`);
  if (mod.firePen) parts.push(`+${Math.round(toSafeNumber(mod.firePen) * 100)}%火穿`);
  return parts.length ? `${mod.name}（${parts.join(", ")}）` : String(mod.name ?? "");
}

export function renderPanels(container, state, stats) {
  if (!container) return;
  const s = state ?? {};
  const st = stats ?? {};
  const mods = Array.isArray(s.weaponMods) ? s.weaponMods : [];
  const modText = mods.map(formatModSummary).filter(Boolean).join("、") || "無";

  const baseDamage = toSafeNumber(st.baseDamage);
  const incPct = Math.round(toSafeNumber(st.inc) * 100);
  const moreProd = toSafeNumber(st.moreProd, 1);
  const critPct = (toSafeNumber(st.critChance) * 100).toFixed(1);
  const critMultiPct = Math.round(toSafeNumber(st.critMulti) * 100);
  const firePenPct = Math.round(toSafeNumber(st.firePen) * 100);

  const enemyHp = Math.round(toSafeNumber(s.enemyHp));
  const enemyMaxHp = Math.max(1, Math.round(toSafeNumber(s.enemyMaxHp, 1)));
  const enemyFireResPct = Math.round(toSafeNumber(s.enemyFireRes) * 100);

  container.innerHTML = `
    <div>武器基底：${s.weaponBase?.name ?? "無"}｜詞綴：${modText}</div>
    <div>均傷預估：${baseDamage.toFixed(1)}｜Inc：${incPct}%｜More：x${moreProd.toFixed(2)}</div>
    <div>暴率：${critPct}%｜暴傷：${critMultiPct}%｜火穿：${firePenPct}%</div>
    <div>目標血量：${enemyHp} / ${enemyMaxHp}（火抗 ${enemyFireResPct}%）</div>
  `;
}
