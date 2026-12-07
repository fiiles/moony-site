// public/js/motion.js keeps video[data-motion] on its poster while the visitor asks for reduced motion, and swaps it
// for its animated AVIF twin (data-fallback) when the browser refuses autoplay.
// The script runs in node:vm against fakes of window.matchMedia, document and two videos (one guarded, one not).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../public/js/motion.js', import.meta.url), 'utf8');

function fakeVideo(guarded, refusal) {
  const attrs = new Map([['autoplay', ''], ['data-fallback', '/video/hero-loop-en.avif'], ['aria-label', 'Recording'], ['width', '8'], ['height', '6']]);
  const parent = { replaced: null, replaceChild(next, old) { this.replaced = { next, old }; } };
  return {
    guarded, autoplay: true, paused: false, loads: 0, plays: 0, dataset: {}, parentNode: parent,
    hasAttribute: (n) => attrs.has(n), removeAttribute: (n) => attrs.delete(n), getAttribute: (n) => (attrs.has(n) ? attrs.get(n) : null),
    pause() { this.paused = true; }, load() { this.loads += 1; },
    play() {
      this.plays += 1;
      if (refusal) { this.paused = true; const e = new Error(refusal); e.name = refusal; return Promise.reject(e); }
      this.paused = false; return Promise.resolve();
    },
    matches(selector) { return selector === 'video[data-motion]' && this.guarded; },
  };
}

function visit({ reduce = false, legacy = false, withMatchMedia = true, refusal } = {}) {
  const listeners = {};
  const query = { matches: reduce, handlers: [] };
  if (legacy) query.addListener = (fn) => query.handlers.push(fn);
  else query.addEventListener = (type, fn) => { if (type === 'change') query.handlers.push(fn); };
  const videos = [fakeVideo(true, refusal), fakeVideo(false, refusal)];
  const document = {
    addEventListener(type, fn, capture) { (listeners[type] ||= []).push({ fn, capture }); },
    createElement: (name) => ({ tagName: name.toUpperCase() }),
    querySelectorAll: (selector) => (selector === 'video[data-motion]' ? videos.filter((v) => v.guarded) : []),
  };
  const window = withMatchMedia ? { matchMedia: (q) => (q === '(prefers-reduced-motion: reduce)' ? query : null) } : {};
  vm.runInNewContext(source, { window, document });
  const fire = (type, event) => (listeners[type] || []).forEach((l) => l.fn(event));
  const change = (matches) => { query.matches = matches; query.handlers.forEach((fn) => fn({ matches })); };
  return { videos, fire, change, listeners };
}

const held = (v) => !v.hasAttribute('autoplay') && v.autoplay === false && v.paused && v.loads === 1 && v.dataset.motionHeld === '1';

test('with reduced motion the guarded video is held on its poster when the page is parsed; others are left alone', () => {
  const { videos: [guarded, other], fire } = visit({ reduce: true });
  fire('DOMContentLoaded');
  assert.ok(held(guarded));
  assert.ok(other.hasAttribute('autoplay') && other.loads === 0 && !other.paused);
});

test('a play event under reduced motion is held at once, and only once', () => {
  const { videos: [guarded], fire } = visit({ reduce: true });
  fire('play', { target: guarded });
  fire('DOMContentLoaded');
  assert.ok(held(guarded));
});

test('the play listener sits in the capture phase, because play does not bubble', () => {
  const { listeners } = visit({ reduce: true });
  assert.equal(listeners.play.length, 1);
  assert.equal(listeners.play[0].capture, true);
});

test('without reduced motion the video is started and stays', () => {
  const { videos: [guarded], fire } = visit({ reduce: false });
  fire('DOMContentLoaded');
  fire('play', { target: guarded });
  assert.ok(guarded.hasAttribute('autoplay') && guarded.loads === 0 && !guarded.paused);
  assert.equal(guarded.plays, 1);
  assert.equal(guarded.parentNode.replaced, null);
});

const settle = () => new Promise((resolve) => setImmediate(resolve));

test('refused autoplay swaps the video for its animated AVIF, sized and labelled like it', async () => {
  const { videos: [guarded], fire } = visit({ refusal: 'NotAllowedError' });
  fire('DOMContentLoaded');
  await settle();
  const { next, old } = guarded.parentNode.replaced;
  assert.equal(old, guarded);
  assert.equal(next.tagName, 'IMG');
  assert.equal(next.className, 'hero-anim');
  assert.equal(next.src, '/video/hero-loop-en.avif');
  assert.equal(next.alt, 'Recording');
  assert.deepEqual([next.width, next.height], [8, 6]);
});

test('an aborted start is not a refusal: the video stays', async () => {
  const { videos: [guarded], fire } = visit({ refusal: 'AbortError' });
  fire('DOMContentLoaded');
  await settle();
  assert.equal(guarded.parentNode.replaced, null);
});

test('under reduced motion a refused start never swaps in the animation', async () => {
  const { videos: [guarded], fire, change } = visit({ reduce: true, refusal: 'NotAllowedError' });
  fire('DOMContentLoaded');
  change(true);
  await settle();
  assert.equal(guarded.parentNode.replaced, null);
});

test('turning reduced motion on holds the video, turning it off starts it again', () => {
  const { videos: [guarded], change } = visit({ reduce: false });
  change(true);
  assert.ok(held(guarded));
  change(false);
  assert.equal(guarded.plays, 1);
  assert.equal(guarded.autoplay, true);
  assert.equal(guarded.dataset.motionHeld, undefined);
});

test('older Safari (addListener) is followed too', () => {
  const { videos: [guarded], change } = visit({ reduce: false, legacy: true });
  change(true);
  assert.ok(held(guarded));
});

test('a browser without matchMedia: nothing registered, nothing thrown', () => {
  let r;
  assert.doesNotThrow(() => { r = visit({ withMatchMedia: false }); });
  assert.deepEqual(Object.keys(r.listeners), []);
});
