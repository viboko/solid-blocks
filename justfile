# List available recipes
default:
    @just --list

# Install the tools mise.toml pins, this app's dependencies, its lint tools and Playwright's browser
install:
    mise install
    npm ci
    npm ci --prefix lint
    npx playwright install chromium

# Serve the app on http://localhost:8601
dev:
    npm run dev

# Serve the app on :8601 with local clones of solid-accord and the editor fork in place of the published versions, to try a change across them before releasing anything. It builds both clones, prints each repo's branch and commit, and leaves package.json alone: `npm ci` goes back to the published versions
dev-local accord="../solid-accord" editor="../scratch-editor":
    #!/usr/bin/env bash
    set -euo pipefail
    accord="$(cd "{{accord}}" && pwd)"
    editor="$(cd "{{editor}}" && pwd)"
    # Nothing records which three commits are combined, so say which they are
    for repo in "$PWD" "$accord" "$editor"; do
        changes=$([ -n "$(git -C "$repo" status --porcelain)" ] && echo ", with uncommitted changes" || true)
        echo "$(basename "$repo"): $(git -C "$repo" branch --show-current) at $(git -C "$repo" rev-parse --short HEAD)$changes"
    done
    [ -d "$accord/node_modules" ] || npm ci --prefix "$accord"
    npm run build --prefix "$accord" --workspace=packages/core --workspace=packages/browser --workspace=packages/save-button
    npm install --no-save "$accord/packages/core" "$accord/packages/browser" "$accord/packages/save-button"
    [ -d "$editor/node_modules" ] || npm ci --prefix "$editor"
    # scratch-gui's standalone bundle needs the other editor packages built first
    npm run build --prefix "$editor" --workspace=packages/task-herder --workspace=packages/scratch-storage --workspace=packages/scratch-svg-renderer --workspace=packages/scratch-paint --workspace=packages/scratch-render --workspace=packages/scratch-vm
    CI=1 npm run build:dist-standalone --prefix "$editor/packages/scratch-gui"
    SCRATCH_GUI_DIST="$editor/packages/scratch-gui/dist" npm run dev

# Build the app into dist/, with its Client ID Document for SITE_URL (default https://solid-blocks.viboko.dev)
build:
    npm run build

# Start a local Community Solid Server on http://localhost:3000 to save to (its data persists in ./.css-data-dev)
css-up data=".css-data-dev":
    npx --yes @solid/community-server@7.2.0 --config @css:config/file.json --rootFilePath {{data}} --port 3000

# Remove everything saved in the `just css-up` server (restart it afterwards)
css-clean:
    rm -rf .css-data-dev

# Start from scratch: wipe and start the Solid server, serve the app, and open both in Chrome; Ctrl-C stops both
dev-fresh:
    #!/usr/bin/env bash
    set -euo pipefail
    for port in 3000 8601; do
        if lsof -nP -iTCP:$port -sTCP:LISTEN >/dev/null; then
            echo "Something is already listening on :$port. Stop it (a running css-up or dev?) and try again." >&2
            exit 1
        fi
    done
    just css-clean
    # Stop both servers, and everything they started, when this recipe ends or is interrupted
    kill_tree() {
        local child
        for child in $(pgrep -P "$1"); do kill_tree "$child"; done
        kill "$1" 2>/dev/null || true
    }
    stop() {
        trap - EXIT INT TERM
        local child
        for child in $(pgrep -P $$); do kill_tree "$child"; done
    }
    trap stop EXIT
    trap 'exit 130' INT TERM
    just css-up &
    just dev &
    for port in 3000 8601; do
        until curl -s -o /dev/null "http://localhost:$port/"; do sleep 0.5; done
    done
    open -a "Google Chrome" http://localhost:3000/ http://localhost:8601/
    wait

# Run the unit tests, then the end-to-end tests
test: unit e2e

# Run the unit tests, which sit beside the code as `*.test.ts` (`just unit --watch` reruns them on each change)
unit *args:
    npx vitest run {{args}}

# Measure the unit tests' coverage, and print its summary (the HTML report is in coverage/)
coverage:
    npm run coverage

# Run the end-to-end tests (they start their own empty Solid server on :3001, and reuse a running `just dev`)
e2e *args:
    npx playwright test {{args}}

# `name` is a demo's folder in demo/, such as `just demo save-to-pod`, or `all` for every one of them.
# `voice` is a recording of the voice to clone, such as `just demo all ~/voice.wav`; without it, the model's own voice.
# Any options after it go to demo/narrate.py, such as `just demo all ~/voice.wav --cfg-weight 0.3`.
# Record the narrated demos into demo/output/, each with its video, subtitles and poster image (stop `just css-up` first)
demo name="all" voice="" *options:
    #!/usr/bin/env bash
    set -euo pipefail
    if [ "{{name}}" = all ]; then
        demos=$(for captions in demo/*/captions.ts; do basename "$(dirname "$captions")"; done)
    elif [ -f "demo/{{name}}/captions.ts" ]; then
        demos="{{name}}"
    else
        echo "No demo called {{name}} in demo/." >&2
        exit 1
    fi
    for demo in $demos; do
        echo "Recording the $demo demo"
        uv run demo/narrate.py "$demo" {{ if voice == "" { "" } else { "--voice-prompt " + voice } }} {{options}}
        npx playwright test --config demo/playwright.config.ts "demo/$demo/"
        node demo/mux-narration.ts "$demo"
        cwebp -quiet -q 90 "demo/output/$demo/$demo-poster.png" -o "demo/output/$demo/$demo-poster.webp"
    done

# Take the screenshots used on the satchel-blog site, into screenshots/output/
screenshots:
    npx playwright test --config screenshots/playwright.config.ts
    cwebp -quiet -q 90 screenshots/output/save-to-pod.png -o screenshots/output/save-to-pod.webp
    screenshots/editor-hooks.sh

# Check the app's TypeScript
typecheck:
    npm run typecheck

# Each lint recipe runs its tool at the version mise.toml pins, whatever else
# is on the PATH, so `just lint` checks exactly what CI's Lint job does.
pinned := "mise exec --"

# Run every lint check, at the versions mise.toml pins
lint: flint actionlint zizmor ruff markdownlint biome eslint

# Check the repo's files and folders against .flint
flint:
    {{ pinned }} flint

# Lint the GitHub Actions workflows, and the shell scripts inside them
actionlint:
    {{ pinned }} actionlint

# Audit the GitHub Actions workflows and Dependabot's config for security problems
zizmor:
    {{ pinned }} zizmor --offline .github

# Lint and format-check the demos' Python script
ruff:
    {{ pinned }} ruff check
    {{ pinned }} ruff format --check

# Lint every Markdown file
markdownlint:
    {{ pinned }} lint/node_modules/.bin/markdownlint-cli2

# Lint the TypeScript and CSS
biome:
    {{ pinned }} biome lint --error-on-warnings

# Check the doc comments: their syntax, and a blank line before each one (`just eslint --fix` adds them)
eslint *args:
    {{ pinned }} lint/node_modules/.bin/eslint --config lint/eslint.config.js . {{ args }}
