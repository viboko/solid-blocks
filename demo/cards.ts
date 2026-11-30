import {readFile} from 'node:fs/promises';
import path from 'node:path';
import type {Page} from '@playwright/test';
import {APP_VERSION, ROOT} from './env';

const SPLASH_PATH = path.join(import.meta.dirname, 'splash.html');
const ICON_PATH = path.join(ROOT, 'src', 'editor', 'assets', 'solid-blocks-icon.svg');

const escapeAttribute = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/**
 * Shows a demo's title card, or with `end`, its end card. The icon is put in the page itself, in place of
 * splash.html's <img>, so it's drawn with the text: an image is drawn a moment later, which leaves the video's first
 * frame without it.
 * @param subtitle - What the demo shows, under its title, such as "Saving to a Solid Pod"
 */
export const showCard = async (page: Page, card: 'title' | 'end', subtitle: string) => {
    const icon = (await readFile(ICON_PATH, 'utf8')).replace(/^<\?xml[^>]*>\s*/, '');
    const data = {version: APP_VERSION, card, subtitle};
    const attributes = Object.entries(data).map(([key, value]) => `data-${key}="${escapeAttribute(value)}"`).join(' ');
    const html = (await readFile(SPLASH_PATH, 'utf8'))
        .replace(/<img [^>]*>/, icon)
        .replace('<body>', `<body ${attributes}>`);
    await page.setContent(html);
};
