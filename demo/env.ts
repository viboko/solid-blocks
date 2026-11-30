import {readFileSync} from 'node:fs';
import path from 'node:path';

/** The root of this repository. */
export const ROOT = path.join(import.meta.dirname, '..');

/** Everything `just demo` makes, which is published on the satchel-blog site rather than kept here. */
export const OUTPUT_DIR = path.join(import.meta.dirname, 'output');

/**
 * Where one demo's recording, video, subtitles and poster image go, with its narration in `narration/`.
 * @param demo - The demo's folder in demo/, such as `save-to-pod`
 */
export const outputDir = (demo: string) => path.join(OUTPUT_DIR, demo);

/** The demos' Community Solid Server: `just css-up`, on its usual port. */
export const CSS_URL = 'http://localhost:3000';

/** Where the demos' Solid server keeps its data, relative to the root. It's wiped before every demo. */
export const CSS_DATA = path.relative(ROOT, path.join(OUTPUT_DIR, 'css-data'));

/** A project for the demos to load: when the green flag is clicked, the Hippo walks forward. */
export const HIPPO_WALK_SB3 = path.join(ROOT, 'assets', 'hippo-walk.sb3');

/** The app's version, which the title and end cards show. */
export const APP_VERSION: string = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
