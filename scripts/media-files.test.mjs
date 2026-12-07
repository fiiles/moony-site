// src/lib/media-files.mjs: the poster size the page declares, and which recording a language shows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { heroFiles, jpegSize } from '../src/lib/media-files.mjs';

/** The smallest bytes jpegSize reads: SOI, a JFIF APP0 segment, a frame header `sof` of width × height, EOI. */
const jpeg = (width, height, sof = 0xc0, before = []) => Buffer.from([
  0xff, 0xd8,
  0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
  ...before,
  0xff, sof, 0x00, 0x11, 0x08, height >> 8, height & 255, width >> 8, width & 255, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
  0xff, 0xd9,
]);

test('jpegSize reads a baseline frame header after an APP0 segment', () => {
  assert.deepEqual(jpegSize(jpeg(1284, 1050)), { width: 1284, height: 1050 });
});

test('jpegSize reads a progressive frame header', () => {
  assert.deepEqual(jpegSize(jpeg(640, 480, 0xc2)), { width: 640, height: 480 });
});

test('jpegSize skips a Huffman table segment, which shares the C0-CF range', () => {
  const dht = [0xff, 0xc4, 0x00, 0x04, 0x00, 0x00];
  assert.deepEqual(jpegSize(jpeg(10, 20, 0xc0, dht)), { width: 10, height: 20 });
});

test('jpegSize throws on a PNG and on a JPEG without a frame header', () => {
  assert.throws(() => jpegSize(Buffer.from('\x89PNG\r\n\x1a\n', 'binary')), /not a JPEG/);
  assert.throws(() => jpegSize(Buffer.from([0xff, 0xd8, 0xff, 0xda, 0x00, 0x02, 0xff, 0xd9])), /no frame header/);
});

test('heroFiles takes the language pair when both files exist', () => {
  assert.deepEqual(heroFiles('cs', () => true), { locale: 'cs', video: 'hero-loop-cs.mp4', animation: 'hero-loop-cs.avif', poster: 'hero-loop-cs-poster.jpg' });
});

test('heroFiles falls back to English when the video, the animation or the poster is missing', () => {
  const only = (files) => (f) => files.includes(f);
  assert.equal(heroFiles('ja', only(['hero-loop-ja.mp4', 'hero-loop-ja-poster.jpg'])).animation, 'hero-loop-en.avif');
  assert.equal(heroFiles('ja', only(['hero-loop-en.mp4', 'hero-loop-en-poster.jpg'])).locale, 'en');
  assert.equal(heroFiles('ja', only(['hero-loop-ja.mp4'])).video, 'hero-loop-en.mp4');
  assert.equal(heroFiles('ja', only(['hero-loop-ja-poster.jpg'])).poster, 'hero-loop-en-poster.jpg');
});

const registry = JSON.parse(readFileSync(new URL('../src/locales.json', import.meta.url), 'utf8'));
const video = (f) => new URL(`../public/video/${f}`, import.meta.url);

test('every registered language has its own recording and poster, all of one size', () => {
  const sizes = new Set();
  for (const { code } of registry) {
    const files = heroFiles(code, (f) => existsSync(video(f)));
    assert.equal(files.locale, code, `${code} falls back to English: public/video/hero-loop-${code}.mp4, .avif or its poster is missing`);
    const { width, height } = jpegSize(readFileSync(video(files.poster)));
    sizes.add(`${width}x${height}`);
  }
  assert.equal(sizes.size, 1, `posters differ in size: ${[...sizes].join(', ')}`);
});
