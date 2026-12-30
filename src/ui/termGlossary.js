export const TERM_GLOSSARY = Object.freeze({
  武器: "指可裝備於主手或副手的攻擊型基底（如爪、劍、法杖），吃武器詞綴與磨刀石。",
  護甲: "指胸甲、頭盔、手套、鞋子等防禦基底，吃護甲詞綴、護甲片與聖玉。",
  裝備: "泛指身上可穿戴的武器、護甲與飾品；不包含純消耗品。",
  藥水: "回復生命或魔力的消耗品，無法使用瓦爾寶珠。",
  技能: "主動或輔助技能寶石或技能槽，提升品質通常增加傷害、範圍或附加效果。",
  地圖: "異界或關卡基底，提升品質通常增加物品數量、稀有度或詞綴加成。",
  已複製: "魔鏡複製出的複本標記，代表該物品來自鏡像，通常無法再進行二次複製或部分改造。",
  普通: "最低稀有度（白裝），無隨機詞綴，僅保留基底與固定詞綴。",
  魔法: "藍裝，詞綴數量較少，可用蛻變石、增幅石、改造石與富豪石操作。",
  稀有: "黃裝，可容納較多前後綴，可用點金石、混沌石、崇高石與破裂石操作。",
  稀有度: "物品的品質階級（普通、魔法、稀有、傳奇）。",
  傳奇: "固定名稱與專屬特效的橘裝，部分通貨會直接改變其稀有度或詞綴。",
  角色天賦: "角色自身的被動天賦盤點數，後悔石可提供重置額度。",
  輿圖天賦: "異界或地圖系統的被動天賦點數，撤銷石可提供重置額度。",
  前後詞綴: "物品上的顯性前綴與後綴詞綴，不包含固定詞綴。",
  固定詞綴: "基底自帶的詞綴，祝福石會重骰它，瓦爾寶珠可能新增或覆蓋。",
  勢力詞綴: "帶有塑界者、異界尊師、聖戰君王、救贖者、狩獵者、總督軍等勢力標籤的詞綴。",
  塑界者勢力: "可解鎖專屬塑界者詞綴池與雙勢力合成玩法。",
  塑界者詞綴: "隸屬於塑界者勢力的詞綴。",
  異界尊師勢力: "可解鎖專屬異界尊師詞綴池。",
  異界尊師詞綴: "隸屬於異界尊師勢力的詞綴。",
  聖戰君王勢力: "可解鎖專屬聖戰君王詞綴池。",
  聖戰君王詞綴: "隸屬於聖戰君王勢力的詞綴。",
  救贖者勢力: "可解鎖專屬救贖者詞綴池。",
  救贖者詞綴: "隸屬於救贖者勢力的詞綴。",
  狩獵者勢力: "可解鎖專屬狩獵者詞綴池。",
  狩獵者詞綴: "隸屬於狩獵者勢力的詞綴。",
  總督軍勢力: "可解鎖專屬總督軍詞綴池。",
  總督軍詞綴: "隸屬於總督軍勢力的詞綴。",
  瓦爾詞綴: "瓦爾寶珠腐化後可能附加或取代固定詞綴的特殊詞綴。",
});

export function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function parseQuotedTerms(text = "") {
  if (typeof text !== "string" || !text) return [];
  const pattern = /"([^"]+)"|「([^」]+)」/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: "text", value: text.slice(lastIndex, match.index) });
    }
    const term = (match[1] ?? match[2] ?? "").trim();
    parts.push({
      type: "term",
      value: term,
      tip: TERM_GLOSSARY[term] ?? `${term} 為裝備與詞綴系統專有名詞（尚未實裝或待補說明）。`,
    });
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push({ type: "text", value: text.slice(lastIndex) });
  }
  return parts;
}

export function renderDescHtml(text = "") {
  return parseQuotedTerms(text)
    .map((part) => {
      if (part.type === "text") return escapeHtml(part.value);
      return (
        `<span class="term-peek"` +
        ` tabindex="0"` +
        ` role="note"` +
        ` aria-label="${escapeHtml(`${part.value}：${part.tip}`)}"` +
        ` data-term="${escapeHtml(part.value)}"` +
        ` data-tip="${escapeHtml(part.tip)}"` +
        `>${escapeHtml(part.value)}</span>`
      );
    })
    .join("");
}

function hasActiveTextSelection(el) {
  const sel = window.getSelection?.();
  if (!sel || sel.isCollapsed || !sel.toString().trim()) return false;
  const anchor = sel.anchorNode;
  const focus = sel.focusNode;
  return Boolean(
    (anchor && el.contains(anchor)) || (focus && el.contains(focus))
  );
}

export function bindTermPeekPopovers(root = document) {
  if (!root || root.__termPeekBound) return () => {};
  root.__termPeekBound = true;

  let activeEl = null;

  const positionTip = (el) => {
    const rect = el.getBoundingClientRect();
    const tipWidth = Math.min(300, Math.max(200, window.innerWidth - 24));
    const left = Math.min(
      Math.max(12, rect.left),
      Math.max(12, window.innerWidth - tipWidth - 12)
    );
    const belowY = rect.bottom + 8;
    const aboveY = rect.top - 8;
    const placeAbove = belowY > window.innerHeight - 120 && aboveY > 90;

    el.style.setProperty("--tip-width", `${Math.round(tipWidth)}px`);
    el.style.setProperty("--tip-x", `${Math.round(left)}px`);
    el.style.setProperty(
      "--tip-y",
      `${Math.round(placeAbove ? rect.top : belowY)}px`
    );
    el.dataset.placement = placeAbove ? "top" : "bottom";
  };

  const hideTip = (el) => {
    if (!el) return;
    delete el.dataset.open;
    delete el.dataset.placement;
    if (activeEl === el) activeEl = null;
  };

  const hideAll = () => {
    root.querySelectorAll('.term-peek[data-open="true"]').forEach((el) => {
      hideTip(el);
    });
    activeEl = null;
  };

  const showTip = (el) => {
    if (activeEl && activeEl !== el) hideTip(activeEl);
    positionTip(el);
    el.dataset.open = "true";
    activeEl = el;
  };

  const onPointerOver = (event) => {
    const el = event.target?.closest?.(".term-peek");
    if (!el || !root.contains(el)) return;
    showTip(el);
  };

  const onPointerOut = (event) => {
    const el = event.target?.closest?.(".term-peek");
    if (!el) return;
    const related = event.relatedTarget?.closest?.(".term-peek");
    if (related !== el && document.activeElement !== el) {
      hideTip(el);
    }
  };

  const onFocusIn = (event) => {
    const el = event.target?.closest?.(".term-peek");
    if (!el || !root.contains(el)) return;
    showTip(el);
  };

  const onFocusOut = (event) => {
    const el = event.target?.closest?.(".term-peek");
    if (!el) return;
    hideTip(el);
  };

  const onClickCapture = (event) => {
    const el = event.target?.closest?.(".term-peek");
    if (!el || !root.contains(el)) return;

    // 阻止冒泡到外層按鈕／卡片，避免誤觸發通貨使用；同時保留選字
    event.stopPropagation();
    if (hasActiveTextSelection(el)) {
      showTip(el);
      return;
    }

    if (activeEl === el && el.dataset.open === "true") {
      hideTip(el);
    } else {
      showTip(el);
    }
  };

  const onDocumentClick = (event) => {
    if (!event.target?.closest?.(".term-peek")) {
      hideAll();
    }
  };

  const onScrollOrResize = () => {
    if (activeEl && activeEl.dataset.open === "true") {
      positionTip(activeEl);
    }
  };

  root.addEventListener("pointerover", onPointerOver);
  root.addEventListener("pointerout", onPointerOut);
  root.addEventListener("focusin", onFocusIn);
  root.addEventListener("focusout", onFocusOut);
  root.addEventListener("click", onClickCapture, true);
  document.addEventListener("click", onDocumentClick);
  window.addEventListener("scroll", onScrollOrResize, true);
  window.addEventListener("resize", onScrollOrResize);

  return () => {
    root.removeEventListener("pointerover", onPointerOver);
    root.removeEventListener("pointerout", onPointerOut);
    root.removeEventListener("focusin", onFocusIn);
    root.removeEventListener("focusout", onFocusOut);
    root.removeEventListener("click", onClickCapture, true);
    document.removeEventListener("click", onDocumentClick);
    window.removeEventListener("scroll", onScrollOrResize, true);
    window.removeEventListener("resize", onScrollOrResize);
    hideAll();
    root.__termPeekBound = false;
  };
}
