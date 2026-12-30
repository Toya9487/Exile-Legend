export function renderLog(container, logs) {
  container.innerHTML = `<pre>${logs.slice(0, 25).join("\n")}</pre>`;
}
