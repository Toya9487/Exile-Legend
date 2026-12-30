const BASE_PATH = "./assets/factions/";

export const FACTION_ART = {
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
};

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
    typeof renderFallbackWing === "function" ? renderFallbackWing(color, flip) : "";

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
