fetch('/api/config').then((r) => r.json()).then((c) => { if (c.support) document.getElementById('contact').textContent = c.support; }).catch(() => {});
