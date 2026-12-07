// The landing page's recording (video[data-motion]):
// - while the visitor asks for reduced motion, it stays on its poster;
// - where the browser refuses to autoplay it (Safari in Low Power Mode on a Mac or an iPhone), it is swapped for its
//   animated AVIF twin (data-fallback), which every browser plays like an image, so no play button ever shows. The
//   video stays the first choice because a browser decodes it in hardware; the AVIF is decoded in software and is
//   less smooth.
// A classic blocking script in the head, so its listener exists before the video can start; the CSP allows no inline code.
// It makes no request of its own: it only pauses, resets, restarts or replaces the element.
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
  function swap(video) {
    var src = video.getAttribute('data-fallback');
    if (!src || !video.parentNode) return;
    var img = document.createElement('img');
    img.className = 'hero-anim';
    img.src = src;
    img.alt = video.getAttribute('aria-label') || '';
    img.width = Number(video.getAttribute('width'));
    img.height = Number(video.getAttribute('height'));
    img.decoding = 'async';
    video.pause();
    video.parentNode.replaceChild(img, video);
  }
  function start(video) {
    var started = video.play();
    if (!started || typeof started.catch !== 'function') return;
    started.catch(function (error) {
      // NotAllowedError: autoplay refused. Anything else (an abort by a later load) is not a refusal.
      if (error && error.name === 'NotAllowedError' && !query.matches) swap(video);
    });
  }
  function resume(video) {
    delete video.dataset.motionHeld;
    video.autoplay = true;
    start(video);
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
    each(query.matches ? hold : start);
  });
  function changed() {
    each(query.matches ? hold : resume);
  }
  if (typeof query.addEventListener === 'function') query.addEventListener('change', changed);
  else if (typeof query.addListener === 'function') query.addListener(changed);
})();
