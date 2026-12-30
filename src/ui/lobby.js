export function renderCharacterLobby({
  container,
  slotRegistry,
  maxSlots,
  pendingCreateSlotId,
  classList,
  maxAscendancyPoints,
  getClassDef,
  normalizeProfile,
  onSelectSlot,
  onOpenCreate,
  onCancelCreate,
  onConfirmCreate,
  onDeleteSlot,
  onSaveAll,
  onExportSave,
  onImportSaveFile,
}) {
  if (!container) return;

  const safeClassList = Array.isArray(classList) && classList.length ? classList : [];
  const defaultClassId = safeClassList[0]?.id ?? "scion";

  const slots = slotRegistry?.slots ?? {};
  const hasAnyCharacter = Object.keys(slots).some((k) => Boolean(slots[k]));
  const effectiveCreateSlotId =
    pendingCreateSlotId ?? (!hasAnyCharacter ? "slot_1" : null);

  const activeSlotId = slotRegistry?.activeSlotId ?? null;
  const activeEntry = activeSlotId ? slots[activeSlotId] : null;
  const activeProfile = activeEntry
    ? normalizeProfile(activeEntry.profile, activeEntry.profile?.lockedClassId)
    : null;
  const activeClassDef = activeProfile ? getClassDef(activeProfile.lockedClassId) : null;

  const cards = [];
  for (let i = 1; i <= maxSlots; i += 1) {
    const slotId = `slot_${i}`;
    const entry = slots[slotId];
    const isSelected = activeSlotId === slotId;

    if (entry) {
      const p = normalizeProfile(entry.profile, entry.profile?.lockedClassId);
      const lv = entry.state?.level ?? 1;
      const ascText = p.ascendancy?.name ? ` · ${p.ascendancy.name}` : " · 未選昇華";
      cards.push(`
        <div class="char-slot-card ${isSelected ? "active" : ""}" data-lobby-slot="${slotId}">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="color:#f0e4cc;">${p.name}</strong>
            <span class="muted">Lv.${lv}</span>
          </div>
          <div class="accent" style="font-size:0.86rem;">
            ${p.className}${ascText}
          </div>
          <div class="muted" style="font-size:0.78rem;">
            力 ${p.attributes.str} / 敏 ${p.attributes.dex} / 智 ${p.attributes.int}
          </div>
          <div class="inline-actions" style="margin-top:4px;">
            <button class="mini-link" data-lobby-delete="${slotId}" type="button">刪除</button>
          </div>
        </div>
      `);
    } else {
      cards.push(`
        <div class="char-slot-card empty">
          <div>
            <div class="muted" style="font-size:0.78rem;">槽位 ${i}</div>
            <strong style="color:#d4b26a;">空角色槽</strong>
          </div>
          <button class="poe-btn" data-lobby-create="${slotId}" type="button">建立流亡者</button>
        </div>
      `);
    }
  }

  const createFormHtml = effectiveCreateSlotId
    ? `
      <div class="poe-panel" style="padding:12px;margin-top:12px;border-color:#b6904d;">
        <div style="font-weight:bold;color:#e2c078;margin-bottom:8px;">
          建立新角色（${effectiveCreateSlotId}・初始 Lv.1・基礎職業鎖定）
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <input id="lobbyNameInput" class="chat-input" type="text" maxlength="24" placeholder="輸入角色名稱" />
          <select id="lobbyClassSelect" class="poe-btn">
            ${safeClassList
              .map(
                (c, idx) =>
                  `<option value="${c.id}" ${idx === 0 ? "selected" : ""}>${c.name}（力${c.baseStats.str} / 敏${c.baseStats.dex} / 智${c.baseStats.int}）</option>`
              )
              .join("")}
          </select>
          <div class="inline-actions">
            <button id="lobbyConfirmCreateBtn" class="poe-btn primary" type="button">建立並選取</button>
            ${hasAnyCharacter ? `<button id="lobbyCancelCreateBtn" class="poe-btn" type="button">取消</button>` : ""}
          </div>
        </div>
      </div>
    `
    : "";

  const previewHtml =
    activeProfile && activeClassDef
      ? `
        <div class="char-preview-box">
          <div class="muted" style="font-size:0.78rem;">目前選取・${activeSlotId}</div>
          <h3 style="margin:0;color:#f3e7cf;font-size:1.35rem;">${activeProfile.name}</h3>
          <div>基礎職業（不可變）：<strong class="accent">${activeClassDef.name}</strong></div>
          <div>昇華路線：<strong>${activeProfile.ascendancy.name ?? "尚未選擇（進遊戲後 3 選 1）"}</strong></div>
          <div>昇華點數：${activeProfile.ascendancy.points} 可用 / ${activeProfile.ascendancy.earnedPoints} 已取得 / ${maxAscendancyPoints} 上限</div>
          <div class="muted">初始三維：力量 ${activeProfile.attributes.str}・敏捷 ${activeProfile.attributes.dex}・智慧 ${activeProfile.attributes.int}</div>
          <div class="muted">血裔昇華：${activeProfile.bloodlineAscendancy.unlocked ? activeProfile.bloodlineAscendancy.name : "預留空槽（尚未解鎖）"}</div>
          <div class="inline-actions" style="margin-top:12px;flex-wrap:wrap;">
            <button id="lobbySaveBtn" class="poe-btn" type="button">儲存存檔</button>
            <button id="lobbyExportBtn" class="poe-btn" type="button">匯出存檔</button>
            <button id="lobbyImportBtn" class="poe-btn" type="button">匯入存檔</button>
            <input id="lobbyImportFile" type="file" accept="application/json,.json" hidden />
          </div>
        </div>
      `
      : `
        <div class="char-preview-box muted">
          <div>目前沒有任何角色，請在左側建立你的第一位 Lv.1 流亡者，或匯入既有存檔。</div>
          <div class="inline-actions" style="margin-top:12px;flex-wrap:wrap;">
            <button id="lobbyImportBtn" class="poe-btn" type="button">匯入存檔</button>
            <input id="lobbyImportFile" type="file" accept="application/json,.json" hidden />
          </div>
        </div>
      `;

  container.innerHTML = `
    <div>
      <div class="char-slot-list">${cards.join("")}</div>
      ${createFormHtml}
    </div>
    ${previewHtml}
  `;

  container.querySelectorAll("[data-lobby-slot]").forEach((card) => {
    card.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      onSelectSlot?.(card.dataset.lobbySlot);
    });
  });

  container.querySelectorAll("[data-lobby-create]").forEach((btn) => {
    btn.addEventListener("click", () => onOpenCreate?.(btn.dataset.lobbyCreate));
  });

  container.querySelector("#lobbyCancelCreateBtn")?.addEventListener("click", () => onCancelCreate?.());

  container.querySelector("#lobbyConfirmCreateBtn")?.addEventListener("click", () => {
    const rawName = container.querySelector("#lobbyNameInput")?.value?.trim() ?? "";
    const nameVal = (rawName || "流亡者").slice(0, 24);
    const selectEl = container.querySelector("#lobbyClassSelect");
    const classVal = selectEl?.selectedOptions?.[0]?.value || selectEl?.value || defaultClassId;
    onConfirmCreate?.(effectiveCreateSlotId, nameVal, classVal);
  });

  container.querySelectorAll("[data-lobby-delete]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      onDeleteSlot?.(btn.dataset.lobbyDelete);
    });
  });

  container.querySelector("#lobbySaveBtn")?.addEventListener("click", () => onSaveAll?.());
  container.querySelector("#lobbyExportBtn")?.addEventListener("click", () => onExportSave?.());

  const importInput = container.querySelector("#lobbyImportFile");
  container.querySelector("#lobbyImportBtn")?.addEventListener("click", () => importInput?.click());
  importInput?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await onImportSaveFile?.(file);
    } finally {
      e.target.value = "";
    }
  });
}
