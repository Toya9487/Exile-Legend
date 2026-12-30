export function createTriggerBus(maxDepth = 3) {
  const listeners = new Map();
  return {
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, []);
      listeners.get(event).push(fn);
    },
    emit(event, payload, depth = 0) {
      if (depth > maxDepth) return;
      for (const fn of listeners.get(event) ?? []) {
        fn(payload, (nextEvent, nextPayload) => this.emit(nextEvent, nextPayload, depth + 1));
      }
    },
  };
}
