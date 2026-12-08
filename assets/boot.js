// Runs before first paint (tiny, blocking, same-origin). It only tells the stylesheet that scripting is available,
// so enhancements like the one-question-at-a-time planner and the scroll reveals never flash their plain state.
// Without JavaScript everything stays visible and every form still works.
document.documentElement.classList.add('js');
// GitHub Pages edition: there is no server to remember Auto / Light / Dark, so the browser does.
if (document.documentElement.hasAttribute('data-static')) {
  try {
    var kabuMode = localStorage.getItem('kabu.mode');
    if (kabuMode === 'light' || kabuMode === 'dark') document.documentElement.setAttribute('data-mode', kabuMode);
  } catch (e) { /* storage is blocked: stay on Auto */ }
}
