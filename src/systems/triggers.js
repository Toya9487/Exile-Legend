export function createTriggerBus(maxDepth = 3) {
  const listeners = new Map();

  return {
    on(event, fn, options = {}) {
      if (!listeners.has(event)) listeners.set(event, []);
      listeners.get(event).push({
        fn,
        cooldownTurns: options.cooldownTurns ?? 0,
        remainingTurns: 0,
        id: options.id ?? `${event}_${listeners.get(event).length}`,
      });
    },

    clear() {
      listeners.clear();
    },

    tickTurns(steps = 1) {
      for (const entries of listeners.values()) {
        for (const entry of entries) {
          if (entry.remainingTurns > 0) {
            entry.remainingTurns = Math.max(0, entry.remainingTurns - steps);
          }
        }
      }
    },

    emit(event, payload, depth = 0) {
      if (depth > maxDepth) return;
      const entries = listeners.get(event) ?? [];

      for (const entry of entries) {
        if (entry.remainingTurns > 0) continue;

        entry.remainingTurns = entry.cooldownTurns;
        entry.fn(payload, (nextEvent, nextPayload) => {
          this.emit(nextEvent, nextPayload, depth + 1);
        });
      }
    },
  };
}
