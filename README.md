<img src="src/editor/assets/solid-blocks-icon.svg" alt="" width="96" height="96">

# Solid Blocks

A block-based coding editor, built on Scratch's open-source editor, that saves a child's projects to their own
[Solid](https://solidproject.org/) Pod. It's the first app built on [Solid Accord](https://github.com/viboko/solid-accord).
Solid Blocks isn't affiliated with Scratch or the Scratch Foundation.

**Try it at [solid-blocks.viboko.dev](https://solid-blocks.viboko.dev).**

## How it fits together

It's built from two other projects, which it installs as ordinary npm dependencies:

| Dependency | From | What it is |
| - | - | - |
| `@viboko/solid-accord-browser` | npm, from [viboko/solid-accord](https://github.com/viboko/solid-accord) | Saves work to a Pod |
| `@viboko/solid-accord-core` | npm, from viboko/solid-accord | The Vite plugin that serves and builds the Client ID Document |
| `@viboko/solid-save-button` | npm, from viboko/solid-accord | The Save button |
| `scratch-editor-hooks-bundle` | A [release](https://github.com/viboko/scratch-editor/releases) of [viboko/scratch-editor](https://github.com/viboko/scratch-editor), by its URL | scratch-gui's standalone bundle, from the `hooks` branch of the fork of Scratch's editor, which holds the hooks an embedding app needs |

Vite resolves `@scratch/scratch-gui/standalone` to the bundle in `node_modules`, and serves the workers, chunks and
media it loads from the root of the site. `@viboko/solid-accord-vocabulary`, also from solid-accord, is a dev
dependency: the end-to-end tests check each saved work's description against its shapes. So is
`@scratch/scratch-storage`, for its types only, at the version the bundle has inside it: the bundle's types re-export
it. Bump it with the bundle.

## Running it

Needs [mise](https://mise.jdx.dev/), which `just install` uses to install Node and the lint tools, and
[just](https://github.com/casey/just).

```bash
just install   # install the tools, the dependencies and Playwright's browser
just dev       # serve the app on http://localhost:8601
```

To save to a Pod, start a local Solid server alongside it:

```bash
just css-up     # a Community Solid Server on http://localhost:3000
```

Then create an account and a Pod at <http://localhost:3000/.account/>. The server keeps its data in `.css-data-dev`
until `just css-clean`.

The app (`index.html` and `src/main.ts`, served by Vite) embeds the editor through scratch-gui's standalone bundle.

### Trying a change to the editor or Solid Accord

`just dev-local` serves the app with local clones of solid-accord and the editor fork, beside this one, in place of the
published versions, so an idea that touches all three can be tried before anything is released:

```bash
just dev-local                                   # ../solid-accord and ../scratch-editor
just dev-local ../solid-accord-private ../scratch-editor   # or other clones
```

It builds both clones, links solid-accord's packages into `node_modules` without changing `package.json`, and serves
the editor from the fork's own build. Nothing records which commits were combined, so it starts by printing each repo's
branch and commit. After a change in either clone, run it again. `npm ci` goes back to the published versions.

If the idea works, release it in dependency order: the editor's hook on `hooks` and a new bundle, then solid-accord's
packages, then a PR here that moves to both.

## Where things are

`src/main.ts` is short, and only connects parts that know nothing about each other.

| Path | What's in it |
| - | - |
| `src/main.ts` | The entry point: makes the editor, the Save button and Solid Accord's client, and connects them |
| `src/editor/` | Scratch's editor, set up for the app: the Solid Blocks icon and the deep plum menu bar (`theme.css`), the app's sprites and the default project, in place of Scratch's characters (`library.ts`), a place in the menu bar for the Save button, and an About menu linking to the project's website and to the source code, which the AGPL asks for. It knows nothing about Solid Accord |
| `src/accord.ts` | How the app sets up `@viboko/solid-accord-browser`: where projects go in the Pod, and how the app identifies itself to a Solid provider, which `vite.config.ts` also uses for core's plugin that serves and builds its Client ID Document. It knows nothing about the editor |
| `src/save-button.css` | The Save button's look in the menu bar, from `@viboko/solid-save-button`'s custom properties |
| `e2e/` | End-to-end tests, against a real Solid server |

Unit tests sit beside the code, as `*.test.ts`.

## Sprites

Scratch's characters (the cat, Gobo, Pico, Nano, Giga and Tera) are its trademarks, so the app leaves them and the
cat's meows out of the editor's libraries. In their place are the app's own:

| Name | Kind | Library category | Where it is |
| - | - | - | - |
| Hippo | Sprite, and the default project's | Animals | `src/editor/sprites/hippo/` |
| Hippo with satchel | Sprite | Animals | `src/editor/sprites/hippo-with-satchel/` |
| Satchel | Sprite | Fashion | `src/editor/sprites/satchel/` |
| Pond | Backdrop | Outdoors and Nature | `src/editor/backdrops/` |

- Each sprite's folder is an unzipped `.sprite3`.
- `src/editor/library.ts` adds them to the libraries, and serves their files from the app itself rather than from
  Scratch's asset server.
- To change a sprite, export it from the editor, unzip it over its folder, and check `src/editor/library.ts` still
  matches.

## Testing

```bash
just test      # the unit tests, then the end-to-end tests
just unit      # the unit tests, beside the code in src/ (`just unit --watch` reruns them on each change)
just e2e       # the end-to-end tests, in a headless browser
just coverage  # the unit tests' coverage, as a summary, and an HTML report in coverage/
```

The unit tests run in jsdom, with a stand-in for the editor's bundle, `test/fake-scratch-gui.ts`, so they need neither
a browser nor the editor built. The end-to-end tests use the real editor. They start their own empty Solid server on
port 3001, so they can run beside `just css-up`, and reuse `just dev` if it's running. CI runs them both.

On a PR, the [Coverage](.github/workflows/coverage.yml) workflow measures the unit tests' coverage on the PR and its
base commit, and [Coverage (publish)](.github/workflows/coverage-publish.yml) posts the comparison as a comment. It's
for information only, with no thresholds. Both use solid-accord's coverage actions, as solid-accord does.

`just typecheck` checks the TypeScript, and CI runs it too.

## Linting

```bash
just lint
```

`just lint` runs every lint check, the same as solid-accord's, and the [CI](.github/workflows/ci.yml) workflow's Lint job
runs the same. Each check is a recipe of its own, such as `just biome`:

- `flint` checks every file and folder against the allow-list in [`.flint`](.flint), so a new kind of file goes in
  there in the same PR that adds it.
- `actionlint` and `zizmor` check the GitHub Actions workflows, and zizmor Dependabot's config too.
- `ruff` lints and format-checks the demos' Python script, and `markdownlint` the Markdown.
- `biome` lints the TypeScript and CSS.
- `eslint` checks the syntax of the doc comments, with ESLint's
  [TSDoc rule](https://tsdoc.org/pages/packages/eslint-plugin-tsdoc/), and that each doc comment has a blank line
  before it, so it's plain which member it belongs to. `just eslint --fix` adds the lines.

[`mise.toml`](mise.toml) pins each standalone tool's version, and [`mise.lock`](mise.lock) its checksums. After
changing a version, run `mise lock` and commit both. The lint tools that are npm packages, ESLint and markdownlint, are
in [`lint/`](lint) instead, pinned by its lockfile, because ESLint's TypeScript parser needs TypeScript 6. `just install`
installs them.

## Dependencies

[Dependabot](.github/dependabot.yml) opens a PR each week for newer npm packages, in the app and in `lint/`, for newer
GitHub Actions, waiting a week after each release, including solid-accord's packages. Its security updates and alerts
are on too. It doesn't follow the editor bundle's URL, so a new release of the bundle is bumped by hand in
`package.json`, then `npm install`. Nor does it read `mise.toml`, so the lint tools are bumped by hand too, then
`mise lock`.

## Building

`just build` builds the app into `dist/`, with its Client ID Document, `solid-client-id.jsonld`, for the address it's
deployed at: `https://solid-blocks.viboko.dev` unless `SITE_URL` says otherwise, as a staging build's does.
It also writes `licences.md`, with the licences of the npm packages in the build. The editor's bundle brings its own
notices, in the `.LICENSE.txt` files beside its scripts.

The [Deploy](.github/workflows/deploy.yml) workflow builds it the same way and deploys it to GitHub Pages, on a version
tag such as `v0.1.0`. The app's version in `package.json` says what's deployed, so bump it, tag the commit, and push
the tag.

## Screenshots and demos

```bash
just screenshots                   # take the screenshots for the satchel-blog site
just demo                          # record every demo
just demo save-to-pod ~/voice.wav  # record one, in a cloned voice
```

`screenshots/` holds the Playwright scripts that take the screenshots used on the satchel-blog site, such as the ones
in the post on the editor's hooks. They go in `screenshots/output/`, which git ignores. They need cwebp, and for the
editor's hooks ImageMagick and ffmpeg too.

`demo/` holds the narrated demo videos, which are re-recorded after every release. Each demo has a folder of its own,
such as `demo/save-to-pod/`, holding its script (`<demo>.spec.ts`, a Playwright test that drives the app) and its
narration (`captions.ts`). What they share is at the root of `demo/`: the Playwright config, the narrator that paces a
demo to its narration, the title and end cards (`splash.html`), and the scripts that voice the narration
(`narrate.py`) and mix it into the video (`mux-narration.ts`).

Recording needs [uv](https://docs.astral.sh/uv/), ffmpeg and cwebp, and the port of `just css-up`, which it uses with
data of its own. Everything it makes goes in `demo/output/<demo>/`, which git ignores: the video, subtitles and poster
image are published on the satchel-blog site rather than kept here. Narration is only voiced again when a line changes,
so keep `demo/output/` between recordings.

## How this is built

Solid Blocks is written with an AI coding assistant, [Claude Code](https://claude.com/claude-code). Every change
reaches `main` through a pull request that the maintainer reviews and merges, once the type checks, tests and linters
pass. Commits made with Claude Code say so, in a `Co-Authored-By` line.

## Licence

AGPL-3.0-only, the same as Scratch's editor, which this app bundles. See [LICENSE](LICENSE).

Contributions need a Contributor Licence Agreement: see [CONTRIBUTING.md](CONTRIBUTING.md).
