export function createTriggerBus(defaultCooldown = 2) {
  const listeners = new Map();
  const cooldowns = new Map();

  return {
    on(eventName, handler, options = {}) {
      const list = listeners.get(eventName) ?? [];
      const id = options.id ?? `trigger_${list.length}`;
      list.push({
        id,
        cooldownTurns: Math.max(0, options.cooldownTurns ?? defaultCooldown),
        handler,
      });
      listeners.set(eventName, list);
      if (!cooldowns.has(id)) cooldowns.set(id, 0);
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
      const step = Math.max(0, turns);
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
