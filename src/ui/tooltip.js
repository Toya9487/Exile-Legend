const BASE_PATH = "./assets/factions/";

export const FACTION_ART = Object.freeze({
  crusader: {
    label: "聖戰軍王",
    src: `${BASE_PATH}crusader-symbol.webp`,
    color: "#e06c75",
    bgColor: "#5e1c26",
    flipRight: false,
  },
  elder: {
    label: "異界尊師",
    src: `${BASE_PATH}elder-symbol.webp`,
    color: "#8c9eff",
    bgColor: "#242c5c",
    flipRight: false,
  },
  hunter: {
    label: "狩獵者",
    src: `${BASE_PATH}hunter-symbol.webp`,
    color: "#98c379",
    bgColor: "#274720",
    flipRight: false,
  },
  redeemer: {
    label: "救贖者",
    src: `${BASE_PATH}redeemer-symbol.webp`,
    color: "#b8c4d8",
    bgColor: "#394457",
    flipRight: false,
  },
  shaper: {
    label: "塑界者",
    src: `${BASE_PATH}shaper-symbol.webp`,
    color: "#e05252",
    bgColor: "#5c1619",
    flipRight: false,
  },
  warlord: {
    label: "總督軍",
    src: `${BASE_PATH}warlord-symbol.webp`,
    color: "#e5c07b",
    bgColor: "#5e4314",
    flipRight: false,
  },
});

export function renderWingSvg(color, flip = false, detailed = false) {
  const shaft = detailed
    ? `<path d="M42 12H16" stroke="${color}" stroke-width="1.1" stroke-opacity="0.75"/>`
    : "";
  return `
    <svg class="poe-wing-svg ${flip ? "flip" : ""}" viewBox="0 0 48 24" fill="none" aria-hidden="true">
      <path d="M46 12C35 11 26 7 15 3L19 10L6 9L14 14L3 16L16 18L24 21C32 18 39 15 46 12Z"
            fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="1.4" stroke-linejoin="round"/>
      ${shaft}
    </svg>
  `;
}

export function resolveFactionKeys(itemOrFaction) {
  if (!itemOrFaction) return [];
  if (Array.isArray(itemOrFaction)) {
    return [...new Set(itemOrFaction.filter((k) => Boolean(FACTION_ART[k])))].slice(0, 2);
  }
  if (typeof itemOrFaction === "string") {
    return FACTION_ART[itemOrFaction] ? [itemOrFaction] : [];
  }

  const rawList = Array.isArray(itemOrFaction.factions)
    ? itemOrFaction.factions
    : [itemOrFaction.faction ?? itemOrFaction.influence].filter(Boolean);

  return [...new Set(rawList.filter((k) => Boolean(FACTION_ART[k])))].slice(0, 2);
}

export function resolveFactionArt(itemOrFaction, fallbackRarityKey = "rare") {
  const keys = resolveFactionKeys(itemOrFaction);
  const primaryKey = keys[0] ?? null;
  const secondaryKey = keys[1] ?? null;

  const rarityColors = {
    normal: { color: "#c7c2b8", bgColor: "#2a2825" },
    magic: { color: "#7fa4ff", bgColor: "#1a2f52" },
    rare: { color: "#e8c86b", bgColor: "#4a3b12" },
    exalted: { color: "#ffcf66", bgColor: "#5e380e" },
  };
  const fallback = rarityColors[fallbackRarityKey] ?? rarityColors.rare;

  if (keys.length === 0) {
    return {
      key: null,
      keys: [],
      isDual: false,
      label: null,
      leftArt: null,
      rightArt: null,
      color: fallback.color,
      bgColor: fallback.bgColor,
      backgroundCss: fallback.bgColor,
      borderColor: fallback.color,
      flipRight: true,
    };
  }

  const leftArt = { key: primaryKey, ...FACTION_ART[primaryKey] };
  const rightArt = secondaryKey
    ? { key: secondaryKey, ...FACTION_ART[secondaryKey] }
    : leftArt;

  const isDual = Boolean(secondaryKey && secondaryKey !== primaryKey);
  const label = isDual ? `${leftArt.label} × ${rightArt.label}` : leftArt.label;
  const backgroundCss = isDual
    ? `linear-gradient(90deg, ${leftArt.bgColor} 0%, ${leftArt.bgColor} 32%, ${rightArt.bgColor} 68%, ${rightArt.bgColor} 100%)`
    : leftArt.bgColor;

  return {
    key: primaryKey,
    keys,
    isDual,
    label,
    leftArt,
    rightArt,
    color: leftArt.color,
    bgColor: leftArt.bgColor,
    backgroundCss,
    borderColor: isDual ? rightArt.color : leftArt.color,
    flipRight: isDual ? Boolean(rightArt.flipRight) : Boolean(leftArt.flipRight),
  };
}

export function getFactionHeaderStyle(art) {
  if (!art) return "";
  const bg = art.backgroundCss ?? art.bgColor ?? "#1d1711";
  return `background:${bg};--faction-left:${art.leftArt?.color ?? art.color};--faction-right:${art.rightArt?.color ?? art.color};`;
}

export function renderFactionEmblemHtml(art, renderFallbackWing, side = "left") {
  const isRight = side === "right";
  const sideArt = isRight ? art?.rightArt : art?.leftArt;
  const color = sideArt?.color ?? art?.color ?? "#e8c86b";
  const flip = isRight ? Boolean(sideArt?.flipRight ?? art?.flipRight) : false;

  const fallbackHtml =
    typeof renderFallbackWing === "function"
      ? renderFallbackWing(color, flip)
      : renderWingSvg(color, flip, false);

  if (sideArt?.src) {
    return `
      <span class="poe-faction-slot ${isRight ? "is-right" : "is-left"}">
        <img
          class="poe-faction-img ${flip ? "flip" : ""}"
          src="${sideArt.src}"
          alt="${sideArt.label ?? "勢力標誌"}"
          loading="lazy"
          onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline-flex';"
        />
        <span class="poe-faction-fallback" style="display:none;">${fallbackHtml}</span>
      </span>
    `;
  }

  return `<span class="poe-faction-slot ${isRight ? "is-right" : "is-left"}">${fallbackHtml}</span>`;
}

function ensureHoverTooltipEl() {
  let el = document.getElementById("poeHoverTooltip");
  if (!el) {
    el = document.createElement("div");
    el.id = "poeHoverTooltip";
    el.className = "poe-hover-tooltip";
    document.body.appendChild(el);
  }
  return el;
}

function positionHoverTooltip(el, pointerPos) {
  const rect = el.getBoundingClientRect();
  const pad = 14;
  let left = pointerPos.x + 18;
  let top = pointerPos.y + 18;
  if (left + rect.width > window.innerWidth - pad) {
    left = Math.max(pad, pointerPos.x - rect.width - 18);
  }
  if (top + rect.height > window.innerHeight - pad) {
    top = Math.max(pad, pointerPos.y - rect.height - 18);
  }
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
}

export function createHoverTooltipController({
  db,
  getState,
  getArmorBonus,
  getShowDetail,
  getIsAltLocked,
  getIsLobbyOpen,
  getItemMods,
  getRarityMeta,
  formatModDesc,
  formatRollRangeText,
  maxFireResFallback = 0.75,
}) {
  let hoveredTarget = null;
  let pointerPos = { x: 0, y: 0 };

  function resolveHoveredItem() {
    const state = getState();
    if (!hoveredTarget || !state) return null;
    if (hoveredTarget.kind === "equippedWeapon") {
      return {
        kind: "weapon",
        name: state.weaponBase.name,
        base: state.weaponBase,
        mods: state.weaponMods ?? [],
        faction: state.weaponBase?.faction ?? null,
        factions: state.weaponBase?.factions ?? null,
      };
    }
    if (hoveredTarget.kind === "equippedArmor") {
      return {
        kind: "armor",
        name: state.armor.name,
        armor: state.armor,
        faction: state.armor?.faction ?? null,
        factions: state.armor?.factions ?? null,
      };
    }
    if (hoveredTarget.kind === "inv") {
      return state.inventory[hoveredTarget.index] ?? null;
    }
    return null;
  }

  function render() {
    const el = ensureHoverTooltipEl();
    const state = getState();
    const item = resolveHoveredItem();
    if (!item || !state || getIsLobbyOpen()) {
      el.classList.remove("visible");
      return;
    }

    const showDetail = Boolean(getShowDetail());
    const isAltLocked = Boolean(getIsAltLocked());
    const isArmor = item.kind === "armor";
    const mods = getItemMods(item);
    const rarity = getRarityMeta(mods);
    const slotLabel = isArmor ? "胸甲" : "武器";
    const factionArt = resolveFactionArt(item, rarity.key);
    const headerStyle = getFactionHeaderStyle(factionArt);
    const subTitle = factionArt.label
      ? `${slotLabel} · ${rarity.label} · ${factionArt.label}`
      : `${slotLabel} · ${rarity.label}`;
    const maxFireResCap = state.caps?.maxFireRes ?? maxFireResFallback;

    const statsHtml = isArmor
      ? (() => {
          const bonus = getArmorBonus(item.armor);
          const life = Math.round((item.armor?.life ?? 0) + bonus.lifeAdd);
          const res = Math.round(
            Math.min(maxFireResCap, (item.armor?.fireRes ?? 0) + bonus.fireResAdd) * 100
          );
          return `<div><span class="poe-hover-stat-label">最大生命：</span><span class="poe-hover-stat-val">+${life}</span></div>
                  <div><span class="poe-hover-stat-label">火焰抗性：</span><span class="poe-hover-stat-val">+${res}%</span></div>`;
        })()
      : `<div><span class="poe-hover-stat-label">武器傷害：</span><span class="poe-hover-stat-val">${item.base?.baseMin ?? 0} 至 ${item.base?.baseMax ?? 0}</span></div>
         <div><span class="poe-hover-stat-label">基礎暴擊率：</span><span class="poe-hover-stat-val">${((item.base?.baseCrit ?? 0) * 100).toFixed(2)}%</span></div>`;

    const modsHtml = mods.length
      ? mods
          .map((m) => {
            const slotText = m.slot === "prefix" ? "前綴" : "後綴";
            const tierText = m.tier ? `T${m.tier}` : "—";
            const detail = showDetail
              ? `<div class="poe-hover-mod-detail">[${slotText} · ${tierText}] ${m.name ?? ""} · ${formatRollRangeText(db, m)}</div>`
              : "";
            return `<div class="poe-hover-mod">${formatModDesc(m)}${detail}</div>`;
          })
          .join("")
      : `<div class="muted">無詞綴</div>`;

    const footerText = isAltLocked
      ? "已鎖定顯示 T 數與 Roll 區間（再按一次鎖定鈕解除）"
      : showDetail
        ? "已顯示 T 數與 Roll 區間（放開按鍵隱藏）"
        : "按住 Alt / Shift 或開啟「T/Roll 鎖定」查看階級與區間";

    const wingRenderer = (color, flip) => renderWingSvg(color, flip, true);

    el.innerHTML = `
      <div class="poe-hover-header rarity-${rarity.key} ${factionArt.key ? "has-faction" : ""} ${factionArt.isDual ? "is-dual" : ""}" style="${headerStyle}">
        <div class="poe-wings-wrap edge-to-edge">
          ${renderFactionEmblemHtml(factionArt, wingRenderer, "left")}
          <div class="poe-wings-title">
            <div>${item.name}</div>
            <div class="poe-faction-badge">${subTitle}</div>
          </div>
          ${renderFactionEmblemHtml(factionArt, wingRenderer, "right")}
        </div>
      </div>
      <div class="poe-hover-section">${statsHtml}</div>
      <div class="poe-hover-section">${modsHtml}</div>
      <div class="poe-hover-footer">${footerText}</div>
    `;

    el.classList.add("visible");
    positionHoverTooltip(el, pointerPos);
  }

  function bindHoverEvents(root) {
    root?.querySelectorAll("[data-hover-kind]").forEach((el) => {
      const kind = el.dataset.hoverKind;
      const index = el.dataset.hoverIndex !== undefined ? Number(el.dataset.hoverIndex) : undefined;
      el.addEventListener("mouseenter", (e) => {
        pointerPos = { x: e.clientX, y: e.clientY };
        hoveredTarget = { kind, index };
        render();
      });
      el.addEventListener("mouseleave", () => {
        hoveredTarget = null;
        render();
      });
    });
  }

  function updatePointer(x, y) {
    pointerPos = { x, y };
    const el = document.getElementById("poeHoverTooltip");
    if (el?.classList.contains("visible")) positionHoverTooltip(el, pointerPos);
  }

  function clearHover() {
    hoveredTarget = null;
    render();
  }

  function getHoveredTarget() {
    return hoveredTarget;
  }

  return {
    render,
    bindHoverEvents,
    updatePointer,
    clearHover,
    getHoveredTarget,
  };
}
