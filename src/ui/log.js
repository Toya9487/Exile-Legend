export function renderLog(container, logs) {
  if (!container) return;
  const list = Array.isArray(logs) ? logs : [];
  container.innerHTML = `<pre>${list.slice(0, 25).join("\n")}</pre>`;
}
