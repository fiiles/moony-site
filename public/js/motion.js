// Keeps the landing page's recording (video[data-motion]) on its poster while the visitor asks for reduced motion.
// A classic blocking script in the head, so its listener exists before the video can start; the CSP allows no inline code.
// It makes no request: it only pauses, resets and restarts the element.
(function () {
  if (typeof window.matchMedia !== 'function') return;
  var query = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!query) return;
  var SELECTOR = 'video[data-motion]';

  function hold(video) {
    if (video.dataset.motionHeld === '1') return;
    video.dataset.motionHeld = '1';
    video.removeAttribute('autoplay');
    video.autoplay = false;
    video.pause();
    video.load(); // back to the poster
  }
  function resume(video) {
    delete video.dataset.motionHeld;
    video.autoplay = true;
    var started = video.play();
    if (started && typeof started.catch === 'function') started.catch(function () {});
  }
  function each(fn) {
    var list = document.querySelectorAll(SELECTOR);
    for (var i = 0; i < list.length; i++) fn(list[i]);
  }

  // A start by the autoplay attribute arrives as a play event; it does not bubble, so it is caught on the way down.
  document.addEventListener('play', function (event) {
    var video = event.target;
    if (query.matches && video && typeof video.matches === 'function' && video.matches(SELECTOR)) hold(video);
  }, true);
  document.addEventListener('DOMContentLoaded', function () {
    if (query.matches) each(hold);
  });
  function changed() {
    each(query.matches ? hold : resume);
  }
  if (typeof query.addEventListener === 'function') query.addEventListener('change', changed);
  else if (typeof query.addListener === 'function') query.addListener(changed);
})();
