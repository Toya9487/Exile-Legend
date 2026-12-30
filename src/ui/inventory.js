import {
  getItemMods,
  getRarityMeta,
  getSlotSummary,
  getSalvageValue,
  formatModDesc,
} from "../systems/itemFormat.js";
import {
  resolveFactionArt,
  getFactionHeaderStyle,
  renderFactionEmblemHtml,
} from "../systems/factionArt.js";

function renderMiniWingSvg(color, flip = false) {
  return `
    <svg class="poe-wing-svg ${flip ? "flip" : ""}" viewBox="0 0 48 24" fill="none" aria-hidden="true">
      <path d="M46 12C35 11 26 7 15 3L19 10L6 9L14 14L3 16L16 18L24 21C32 18 39 15 46 12Z"
            fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="1.4" stroke-linejoin="round"/>
    </svg>
  `;
}

function getWeaponAvgDmg(base) {
  if (!base) return 0;
  const min = Number(base.baseMin ?? 0);
  const max = Number(base.baseMax ?? min);
  return (min + max) / 2;
}

function formatDeltaLine(label, diff, unit = "", digits = 1) {
  if (!Number.isFinite(diff) || Math.abs(diff) < 1e-6) {
    return { text: `${label}：持平`, tone: "eq" };
  }
  const sign = diff > 0 ? "+" : "";
  const val = digits === 0 ? Math.round(diff) : diff.toFixed(digits);
  return {
    text: `${label}：${sign}${val}${unit}`,
    tone: diff > 0 ? "pos" : "neg",
  };
}

function compareEquippedDelta(item, state, getArmorBonus) {
  if (!item) return { targetLabel: "無", lines: [] };

  if (item.kind === "armor") {
    const curArmor = state.armor ?? {};
    const nextArmor = item.armor ?? {};
    const curBonus = typeof getArmorBonus === "function" ? getArmorBonus(curArmor) : { lifeAdd: 0, fireResAdd: 0 };
    const nextBonus = typeof getArmorBonus === "function" ? getArmorBonus(nextArmor) : { lifeAdd: 0, fireResAdd: 0 };

    const curLife = (curArmor.life ?? 0) + (curBonus.lifeAdd ?? 0);
    const nextLife = (nextArmor.life ?? 0) + (nextBonus.lifeAdd ?? 0);
    const curRes = Math.min(0.75, (curArmor.fireRes ?? 0) + (curBonus.fireResAdd ?? 0)) * 100;
    const nextRes = Math.min(0.75, (nextArmor.fireRes ?? 0) + (nextBonus.fireResAdd ?? 0)) * 100;

    return {
      targetLabel: curArmor.name ?? "目前胸甲",
      lines: [
        formatDeltaLine("生命", nextLife - curLife, "", 0),
        formatDeltaLine("火抗", nextRes - curRes, "%", 0),
      ],
    };
  }

  const curBase = state.weaponBase ?? {};
  const nextBase = item.base ?? {};
  const curAvg = getWeaponAvgDmg(curBase);
  const nextAvg = getWeaponAvgDmg(nextBase);
  const curCrit = (curBase.baseCrit ?? 0) * 100;
  const nextCrit = (nextBase.baseCrit ?? 0) * 100;
  const curMods = (state.weaponMods ?? []).length;
  const nextMods = getItemMods(item).length;

  return {
    targetLabel: curBase.name ?? "目前武器",
    lines: [
      formatDeltaLine("平均基底傷", nextAvg - curAvg, "", 1),
      formatDeltaLine("基礎暴擊", nextCrit - curCrit, "%", 2),
      formatDeltaLine("詞綴數", nextMods - curMods, "", 0),
    ],
  };
}

export function renderInventoryView({
  state,
  invFilter,
  selectedInvIdx,
  isAltLocked,
  getArmorBonus,
  bindHoverEvents,
  onFilterChange,
  onToggleLockMode,
  onSalvageNonT1,
  onSelectItem,
  onToggleItemLock,
  onEquipItem,
  onSalvageItem,
  onSendToCraft,
}) {
  const invEl = document.getElementById("inventoryPanel");
  if (!invEl) return;

  const weaponRarity = getRarityMeta(state.weaponMods);
  const weaponFaction = resolveFactionArt(state.weaponBase, weaponRarity.key);

  const armorBonus = getArmorBonus();
  const armorRarity = getRarityMeta(state.armor?.mods ?? []);
  const armorFaction = resolveFactionArt(state.armor, armorRarity.key);
  const armorLife = Math.round((state.armor?.life ?? 0) + armorBonus.lifeAdd);
  const armorRes = Math.round(Math.min(0.75, (state.armor?.fireRes ?? 0) + armorBonus.fireResAdd) * 100);

  const filters = [
    { key: "all", label: "全部" },
    { key: "weapon", label: "武器" },
    { key: "armor", label: "胸甲" },
    { key: "t1", label: "含 T1 詞綴" },
    { key: "locked", label: "已鎖定" },
  ];

  const indexedItems = state.inventory.map((item, idx) => ({ item, idx }));
  const filtered = indexedItems.filter(({ item }) => {
    const mods = getItemMods(item);
    if (invFilter === "weapon") return item.kind !== "armor";
    if (invFilter === "armor") return item.kind === "armor";
    if (invFilter === "t1") return mods.some((m) => m.tier === 1);
    if (invFilter === "locked") return Boolean(item.locked);
    return true;
  });

  if (!filtered.some(({ idx }) => idx === selectedInvIdx)) {
    selectedInvIdx = filtered[0]?.idx ?? 0;
    onSelectItem(selectedInvIdx, false);
  }

  const cardsHtml = filtered.length
    ? filtered
        .map(({ item, idx }) => {
          const mods = getItemMods(item);
          const rarity = getRarityMeta(mods);
          const factionArt = resolveFactionArt(item, rarity.key);
          const isArmor = item.kind === "armor";
          const slotName = isArmor ? "胸甲" : "武器";
          const isSelected = idx === selectedInvIdx;
          const modLines = mods.length
            ? mods.map((m) => `<div>・${formatModDesc(m)}</div>`).join("")
            : `<div class="muted">（無詞綴）</div>`;
          const lockBadge = item.locked ? `<span class="inv-lock-badge">已鎖定</span>` : "";
          const factionBadge = factionArt.label
            ? `<span class="inv-faction-badge" style="--faction-color:${factionArt.color}">${factionArt.label}</span>`
            : "";

          return `
            <div class="inv-card rarity-${rarity.key} ${isSelected ? "selected" : ""}"
                 data-inv-card="${idx}"
                 data-faction="${factionArt.key ?? ""}"
                 data-hover-kind="inv"
                 data-hover-index="${idx}">
              <div class="inv-card-top">
                <div class="inv-card-title-wrap">
                  ${renderFactionEmblemHtml(factionArt, renderMiniWingSvg, "left")}
                  <span class="inv-card-title">${item.name}</span>
                </div>
                <div class="inv-card-badges">
                  ${factionBadge}
                  ${lockBadge}
                  <span class="inv-slot-badge">${slotName}</span>
                </div>
              </div>
              <div class="muted" style="font-size:0.78rem;">${rarity.label} · ${getSlotSummary(mods, isArmor ? "armor" : "weapon")}</div>
              <div class="inv-card-mods">${modLines}</div>
              <div class="inv-card-actions">
                <button class="poe-btn" data-equip="${idx}" type="button">裝備</button>
                <button class="poe-btn" data-craft-target="${idx}" type="button">送入工坊</button>
                <button class="poe-btn" data-lock="${idx}" type="button">${item.locked ? "解鎖" : "鎖定"}</button>
                <button class="poe-btn" data-salvage="${idx}" ${item.locked ? "disabled" : ""} type="button">拆解 (+${getSalvageValue(item)})</button>
              </div>
            </div>
          `;
        })
        .join("")
    : `<div class="muted">此篩選條件下沒有戰利品。</div>`;

  const selectedItem = state.inventory[selectedInvIdx] ?? null;
  const inspectHtml = selectedItem
    ? (() => {
        const mods = getItemMods(selectedItem);
        const rarity = getRarityMeta(mods);
        const factionArt = resolveFactionArt(selectedItem, rarity.key);
        const isArmor = selectedItem.kind === "armor";
        const delta = compareEquippedDelta(selectedItem, state, getArmorBonus);
        const deltaHtml = delta.lines
          .map((line) => {
            const cls = line.tone === "pos" ? "delta-pos" : line.tone === "neg" ? "delta-neg" : "delta-eq";
            return `<div class="${cls}">${line.text}</div>`;
          })
          .join("");
        const modsDetail = mods.length
          ? mods
              .map((m) => {
                const slotText = m.slot === "prefix" ? "前綴" : "後綴";
                const tierText = m.tier ? `T${m.tier}` : "—";
                return `<div class="mod-line ${m.tier ? `tier-${m.tier}` : ""}"><span class="mod-tag">[${slotText}·${tierText}]</span>${formatModDesc(m)}</div>`;
              })
              .join("")
          : `<div class="muted">無詞綴</div>`;

        return `
          <div class="inv-inspect-header rarity-${rarity.key} ${factionArt.isDual ? "is-dual" : ""}" style="${getFactionHeaderStyle(factionArt)}">
            <div class="poe-wings-wrap edge-to-edge">
              ${renderFactionEmblemHtml(factionArt, renderMiniWingSvg, "left")}
              <div class="poe-wings-title">
                <div>${selectedItem.name}</div>
                <div class="poe-faction-badge">${isArmor ? "胸甲" : "武器"} · ${rarity.label}${factionArt.label ? ` · ${factionArt.label}` : ""}</div>
              </div>
              ${renderFactionEmblemHtml(factionArt, renderMiniWingSvg, "right")}
            </div>
          </div>
          <div class="inv-compare-box">
            <div class="muted">與目前裝備差異（${delta.targetLabel}）</div>
            ${deltaHtml}
          </div>
          <div class="inv-card-mods">${modsDetail}</div>
          <div class="inv-card-actions">
            <button class="poe-btn primary" data-equip="${selectedInvIdx}" type="button">立即裝備</button>
            <button class="poe-btn" data-craft-target="${selectedInvIdx}" type="button">送入工坊</button>
            <button class="poe-btn" data-lock="${selectedInvIdx}" type="button">${selectedItem.locked ? "解鎖" : "鎖定"}</button>
            <button class="poe-btn" data-salvage="${selectedInvIdx}" ${selectedItem.locked ? "disabled" : ""} type="button">拆解 (+${getSalvageValue(selectedItem)})</button>
          </div>
        `;
      })()
    : `<div class="muted">選取左側戰利品以查看詳細詞綴與裝備差異。</div>`;

  invEl.innerHTML = `
    <div style="padding:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <div><strong>背包戰利品</strong>（${state.inventory.length} / 12）</div>
        <div class="inline-actions">
          <button id="toggleAltLockBtn" class="poe-btn ${isAltLocked ? "primary" : ""}" type="button">T/Roll 鎖定：${isAltLocked ? "開" : "關"}</button>
          <button id="salvageNonT1Btn" class="poe-btn" type="button">一鍵拆解無 T1</button>
        </div>
      </div>

      <div class="inv-equipped-strip">
        <div class="inv-slot-box" data-hover-kind="equippedWeapon">
          <div class="inv-slot-row">
            ${renderFactionEmblemHtml(weaponFaction, renderMiniWingSvg, "left")}
            <span class="muted">已裝備武器</span>
            ${weaponFaction.label ? `<span class="inv-faction-badge" style="--faction-color:${weaponFaction.color}">${weaponFaction.label}</span>` : ""}
          </div>
          <strong>${state.weaponBase.name}</strong>
          <span class="muted">${weaponRarity.label} · ${state.weaponMods.length} 詞綴</span>
        </div>
        <div class="inv-slot-box" data-hover-kind="equippedArmor">
          <div class="inv-slot-row">
            ${renderFactionEmblemHtml(armorFaction, renderMiniWingSvg, "left")}
            <span class="muted">已裝備胸甲</span>
            ${armorFaction.label ? `<span class="inv-faction-badge" style="--faction-color:${armorFaction.color}">${armorFaction.label}</span>` : ""}
          </div>
          <strong>${state.armor.name}</strong>
          <span class="muted">+${armorLife} 生命 · +${armorRes}% 火抗 · ${(state.armor.mods ?? []).length} 詞綴</span>
        </div>
      </div>

      <div class="inv-filter-bar">
        ${filters
          .map(
            (f) => `<button class="inv-filter-btn ${invFilter === f.key ? "active" : ""}" data-inv-filter="${f.key}" type="button">${f.label}</button>`
          )
          .join("")}
      </div>

      <div class="inv-workspace">
        <div class="inv-grid">${cardsHtml}</div>
        <div class="inv-inspect-panel">${inspectHtml}</div>
      </div>
    </div>
  `;

  invEl.querySelectorAll("[data-inv-filter]").forEach((btn) => {
    btn.addEventListener("click", () => onFilterChange(btn.dataset.invFilter));
  });
  invEl.querySelector("#toggleAltLockBtn")?.addEventListener("click", onToggleLockMode);
  invEl.querySelector("#salvageNonT1Btn")?.addEventListener("click", onSalvageNonT1);

  invEl.querySelectorAll("[data-inv-card]").forEach((card) => {
    card.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      onSelectItem(Number(card.dataset.invCard), true);
    });
  });
  invEl.querySelectorAll("[data-lock]").forEach((btn) => {
    btn.addEventListener("click", () => onToggleItemLock(Number(btn.dataset.lock)));
  });
  invEl.querySelectorAll("[data-equip]").forEach((btn) => {
    btn.addEventListener("click", () => onEquipItem(Number(btn.dataset.equip)));
  });
  invEl.querySelectorAll("[data-salvage]").forEach((btn) => {
    btn.addEventListener("click", () => onSalvageItem(Number(btn.dataset.salvage)));
  });
  invEl.querySelectorAll("[data-craft-target]").forEach((btn) => {
    btn.addEventListener("click", () => onSendToCraft(Number(btn.dataset.craftTarget)));
  });

  bindHoverEvents(invEl);
}
