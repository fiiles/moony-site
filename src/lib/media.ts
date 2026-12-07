import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asset, type Locale } from '../i18n';
import { heroFiles, jpegSize } from './media-files.mjs';

/** The hero recordings: public/video/hero-loop-<code>.mp4, its animated twin hero-loop-<code>.avif (played when the browser refuses autoplay) and hero-loop-<code>-poster.jpg. */
const dir = join(process.cwd(), 'public', 'video');

/** The recording and poster a locale shows (English when it has none), with the poster's size for width and height. */
export function heroVideo(locale: Locale): { src: string; animation: string; poster: string; width: number; height: number } {
  const files = heroFiles(locale, (file: string) => existsSync(join(dir, file)));
  const { width, height } = jpegSize(readFileSync(join(dir, files.poster)));
  return { src: asset(`video/${files.video}`), animation: asset(`video/${files.animation}`), poster: asset(`video/${files.poster}`), width, height };
}
