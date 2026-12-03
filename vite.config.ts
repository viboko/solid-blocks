import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {defineConfig, type Plugin} from 'vite';
import {solidClientId} from '@viboko/solid-accord-core/vite';
import {IDENTITY} from './src/accord';

/**
 * The editor's standalone bundle: the release of the fork's hooks branch from node_modules, or SCRATCH_GUI_DIST when
 * it's set, such as to scratch-gui's dist/ in a clone of the fork, as `just dev-local` does.
 */
const scratchGuiDist = process.env.SCRATCH_GUI_DIST ||
    fileURLToPath(new URL('node_modules/scratch-editor-hooks-bundle', import.meta.url));

/** The deep plum of the icon's background and the editor's menu bar. */
const PLUM = '#2b2340';

/** The icons the web manifest names, in src/assets/, served from the root of the site under the same names. */
const MANIFEST_ICONS = [
    {src: 'icon-192.png', type: 'image/png', sizes: '192x192'},
    {src: 'icon-512.png', type: 'image/png', sizes: '512x512'},
    {src: 'icon-maskable-512.png', type: 'image/png', sizes: '512x512', purpose: 'maskable'}
];

/**
 * Serves the web manifest, which gives Android the app's name and home screen icons, at /site.webmanifest, with its
 * icons beside it, and writes them all into the build. Vite would hash a manifest linked from index.html, but not the
 * icons it names, so this plugin serves them at fixed names instead.
 */
const webManifest = (): Plugin => {
    const manifest = JSON.stringify({
        name: 'Solid Blocks',
        short_name: 'Solid Blocks',
        start_url: '/',
        display: 'standalone',
        background_color: PLUM,
        theme_color: PLUM,
        icons: MANIFEST_ICONS
    }, null, 2);
    const icon = (name: string) => readFileSync(new URL(`src/assets/${name}`, import.meta.url));
    return {
        name: 'solid-blocks-web-manifest',
        transformIndexHtml: () => [{tag: 'link', attrs: {rel: 'manifest', href: '/site.webmanifest'}, injectTo: 'head'}],
        configureServer (server) {
            server.middlewares.use((request, response, next) => {
                const path = request.url?.split('?')[0];
                if (path === '/site.webmanifest') {
                    response.setHeader('Content-Type', 'application/manifest+json');
                    response.end(manifest);
                } else if (MANIFEST_ICONS.some(({src}) => path === `/${src}`)) {
                    response.setHeader('Content-Type', 'image/png');
                    response.end(icon(path!.slice(1)));
                } else {
                    next();
                }
            });
        },
        generateBundle () {
            this.emitFile({type: 'asset', fileName: 'site.webmanifest', source: manifest});
            for (const {src} of MANIFEST_ICONS) this.emitFile({type: 'asset', fileName: src, source: icon(src)});
        }
    };
};

export default defineConfig({
    plugins: [solidClientId(IDENTITY, {
        // The address the build is deployed at, which its Client ID Document names. A staging build sets its own.
        siteUrl: process.env.SITE_URL || 'https://solid-blocks.viboko.dev'
    }), webManifest()],
    // The editor's bundle loads its workers, chunks and media from the root of the site
    publicDir: scratchGuiDist,
    build: {
        // The licences of the npm packages in the build, which minifying strips from the JavaScript. The editor's
        // bundle brings its own, beside it
        license: {fileName: 'licences.md'}
    },
    resolve: {
        alias: {
            '@scratch/scratch-gui/standalone': `${scratchGuiDist}/scratch-gui-standalone.js`
        }
    },
    optimizeDeps: {
        include: ['@scratch/scratch-gui/standalone']
    },
    server: {
        port: 8601,
        strictPort: true
    }
});
