import path from 'node:path';

/** The root of this repository. */
const ROOT = path.join(import.meta.dirname, '..', '..');

export const APP_URL = 'http://localhost:8601/';

export const CSS_PORT = 3001;
export const CSS_URL = `http://localhost:${CSS_PORT}`;

/** Where the tests' throwaway Community Solid Server keeps its data. It's wiped on every run. */
export const CSS_DATA = path.join(ROOT, '.css-data-e2e');

/**
 * A small project to load into the editor and save: when the green flag is clicked, the Hippo walks forward. The demos
 * and screenshots use it too.
 */
export const HIPPO_WALK_SB3 = path.join(ROOT, 'assets', 'hippo-walk.sb3');
