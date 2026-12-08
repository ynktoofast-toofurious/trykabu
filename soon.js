// On the "Coming soon" page for unknown addresses. If the address is the stage's secret link, sw.js can unlock the stage with it, and this opens it.
const link = /^\/([a-z2-9]{32})(\/|$)/.exec(location.pathname);
if (link && !link[2]) location.replace(`/${link[1]}/${location.hash}`);
else if (link && 'serviceWorker' in navigator) {
  const says = document.querySelector('h1');
  const open = () => {
    // Never in circles: once every ten seconds at most.
    try {
      if (Date.now() - Number(sessionStorage.getItem('opened')) < 10_000) return;
      sessionStorage.setItem('opened', String(Date.now()));
    } catch { return; }
    location.reload();
  };
  navigator.serviceWorker.register('/sw.js', { scope: `/${link[1]}/` }).then((reg) => {
    if (reg.active) return open();
    const worker = reg.installing ?? reg.waiting;
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'activated') { says.textContent = 'Come on in.'; open(); }
    });
  }).catch(() => {});
}
