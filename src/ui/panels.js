export function renderPanels(container, state, stats) {
  const modText = state.weaponMods.map((m) => m.name).join("、") || "無";
  container.innerHTML = `
    <div>武器基底：${state.weaponBase.name}｜詞綴：${modText}</div>
    <div>均傷預估：${stats.baseDamage.toFixed(1)}｜Inc：${(stats.inc * 100).toFixed(0)}%｜More：x${stats.moreProd.toFixed(2)}</div>
    <div>目標血量：${state.enemyHp} / ${state.enemyMaxHp}（火抗 ${(state.enemyFireRes * 100).toFixed(0)}%）</div>
  `;
}
