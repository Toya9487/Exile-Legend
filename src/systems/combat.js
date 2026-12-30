export function createTriggerBus(defaultCooldown = 2) {
  const listeners = new Map();
  const cooldowns = new Map();

  return {
    on(eventName, handler, options = {}) {
      if (typeof handler !== "function") return null;
      const list = listeners.get(eventName) ?? [];
      const id = options.id ?? `trigger_${eventName}_${list.length}`;
      const existingIdx = list.findIndex((item) => item.id === id);
      const entry = {
        id,
        cooldownTurns: Math.max(0, Number(options.cooldownTurns ?? defaultCooldown) || 0),
        handler,
      };
      if (existingIdx >= 0) {
        list[existingIdx] = entry;
      } else {
        list.push(entry);
      }
      listeners.set(eventName, list);
      if (!cooldowns.has(id)) cooldowns.set(id, 0);
      return id;
    },
    off(eventName, id) {
      const list = listeners.get(eventName);
      if (!list) return false;
      const next = list.filter((item) => item.id !== id);
      listeners.set(eventName, next);
      cooldowns.delete(id);
      return next.length !== list.length;
    },
    hasListener(eventName, id) {
      const list = listeners.get(eventName) ?? [];
      return list.some((item) => item.id === id);
    },
    emit(eventName, payload) {
      const list = listeners.get(eventName) ?? [];
      for (const item of list) {
        const left = cooldowns.get(item.id) ?? 0;
        if (left > 0) continue;
        item.handler(payload);
        if (item.cooldownTurns > 0) {
          cooldowns.set(item.id, item.cooldownTurns);
        }
      }
    },
    tickTurns(turns = 1) {
      const step = Math.max(0, Number(turns) || 0);
      for (const [id, left] of cooldowns.entries()) {
        cooldowns.set(id, Math.max(0, left - step));
      }
    },
    getCooldown(id) {
      return cooldowns.get(id) ?? 0;
    },
    resetCooldowns() {
      for (const id of cooldowns.keys()) {
        cooldowns.set(id, 0);
      }
    },
  };
}

function toSafeNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function resolveAttack(state, stats, triggerBus) {
  const maxFireResCap = toSafeNumber(stats?.caps?.maxFireRes ?? state?.caps?.maxFireRes, 0.75);
  const critChance = Math.max(0, Math.min(1, toSafeNumber(stats?.critChance, 0.06)));
  const critMulti = Math.max(1, toSafeNumber(stats?.critMulti, 1.5));
  const baseDamage = Math.max(0, toSafeNumber(stats?.baseDamage, 10));
  const inc = Math.max(0, toSafeNumber(stats?.inc, 0));
  const moreProd = Math.max(0.1, toSafeNumber(stats?.moreProd, 1));
  const firePen = toSafeNumber(stats?.firePen, 0);

  const isCrit = Math.random() < critChance;
  const critFactor = isCrit ? critMulti : 1;

  const rawDamage = baseDamage * (1 + inc) * moreProd * critFactor;

  const effectiveRes = Math.max(
    -maxFireResCap,
    Math.min(maxFireResCap, toSafeNumber(state?.enemyFireRes, 0) - firePen)
  );

  const mitigated = Math.max(1, Math.round(rawDamage * (1 - effectiveRes)));
  state.enemyHp = Math.max(0, toSafeNumber(state?.enemyHp, 1) - mitigated);

  const extraHits = [];
  const recordHit = (label, dmg) => {
    const safeDmg = Math.max(0, toSafeNumber(dmg, 0));
    const hitMitigated = Math.max(1, Math.round(safeDmg * (1 - effectiveRes)));
    state.enemyHp = Math.max(0, toSafeNumber(state?.enemyHp, 0) - hitMitigated);
    extraHits.push({ label, mitigated: hitMitigated });
  };

  if (isCrit && triggerBus) {
    triggerBus.emit("OnCrit", { state, stats, recordHit });
  }

  if (triggerBus?.tickTurns) {
    triggerBus.tickTurns(1);
  }

  const defeated = state.enemyHp <= 0;
  let enemyCounter = 0;
  let playerDown = false;

  const playerMaxHp = Math.max(1, toSafeNumber(state?.playerMaxHp, 100));
  const maxMana = Math.max(1, toSafeNumber(state?.maxMana, 50));

  if (defeated) {
    state.enemyHp = toSafeNumber(state?.enemyMaxHp, state.enemyHp);
    state.igniteTurns = 0;
    state.igniteDps = 0;
    state.playerHp = Math.min(
      playerMaxHp,
      toSafeNumber(state?.playerHp, playerMaxHp) + Math.round(playerMaxHp * 0.2)
    );
  } else {
    const armorFireRes = Math.max(0, Math.min(maxFireResCap, toSafeNumber(state?.armor?.fireRes, 0)));
    const baseCounter = Math.max(0, toSafeNumber(state?.enemyDamage, 10));
    enemyCounter = Math.max(1, Math.round(baseCounter * (1 - armorFireRes)));
    state.playerHp = Math.max(0, toSafeNumber(state?.playerHp, playerMaxHp) - enemyCounter);

    if (state.playerHp <= 0) {
      playerDown = true;
      state.playerHp = playerMaxHp;
      state.mana = maxMana;
      state.igniteTurns = 0;
      state.igniteDps = 0;
    }
  }

  return {
    mitigated,
    defeated,
    isCrit,
    effectiveRes,
    extraHits,
    enemyCounter,
    playerDown,
  };
}
