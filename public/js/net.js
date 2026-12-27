// WebSocket link that reconnects by itself. Same shape as the in-page link used by solo play.
export function connect(hello) {
  const fns = [], state = []; let ws, tries = 0, dead = false, opened = false;
  const api = { on: (f) => fns.push(f), onState: (f) => state.push(f), send: (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); }, close() { dead = true; ws?.close(); }, get up() { return ws?.readyState === 1; } };
  const open = () => {
    if (dead) return; ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    ws.onopen = () => { tries = 0; opened = true; ws.send(JSON.stringify(hello())); state.forEach((f) => f(true)); };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.fatal) dead = true; fns.forEach((f) => f(m)); };
    ws.onclose = () => { state.forEach((f) => f(false, opened)); if (!dead) setTimeout(open, Math.min(4000, 300 * 1.7 ** tries++)); };
  };
  open(); addEventListener('visibilitychange', () => { if (!document.hidden && ws?.readyState > 1 && !dead) { tries = 0; } });
  return api;
}
