// Runs before first paint (tiny, blocking, same-origin). It only tells the stylesheet that scripting is available,
// so enhancements like the one-question-at-a-time planner and the scroll reveals never flash their plain state.
// Without JavaScript everything stays visible and every form still works.
document.documentElement.classList.add('js');
