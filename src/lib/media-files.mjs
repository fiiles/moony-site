// Pure helpers for the hero recording, shared by the build (src/lib/media.ts) and scripts/check-dist.mjs.

const u16 = (b, i) => (b[i] << 8) | b[i + 1];

/** Width and height of a JPEG, read from its first frame header (SOF0-SOF15 except DHT C4, JPG C8, DAC CC). */
export function jpegSize(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error('jpegSize: not a JPEG');
  let i = 2;
  while (i + 3 < bytes.length) {
    if (bytes[i] !== 0xff) throw new Error('jpegSize: corrupt segment');
    const marker = bytes[i + 1];
    if (marker === 0xff) { i += 1; continue; } // fill byte
    if (marker === 0xda || marker === 0xd9) break; // scan data or end of image: no frame header came first
    const length = u16(bytes, i + 2);
    const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isFrame) return { height: u16(bytes, i + 5), width: u16(bytes, i + 7) };
    i += 2 + length;
  }
  throw new Error('jpegSize: no frame header');
}

/** The recording a language shows: hero-loop-<code>.mp4, its animated twin hero-loop-<code>.avif and hero-loop-<code>-poster.jpg when all three exist, else the English set. */
export function heroFiles(locale, has) {
  const own = has(`hero-loop-${locale}.mp4`) && has(`hero-loop-${locale}.avif`) && has(`hero-loop-${locale}-poster.jpg`);
  const code = own ? locale : 'en';
  return { locale: code, video: `hero-loop-${code}.mp4`, animation: `hero-loop-${code}.avif`, poster: `hero-loop-${code}-poster.jpg` };
}
