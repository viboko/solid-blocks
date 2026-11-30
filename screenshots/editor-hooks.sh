#!/usr/bin/env bash
# Turns the PNGs editor-hooks.spec.ts takes into the images and GIFs for the blog post on the editor's hooks, in
# output/editor-hooks/post/. Needs cwebp, ImageMagick and ffmpeg.
set -euo pipefail

cd "$(dirname "$0")/output/editor-hooks"
mkdir -p post

webp () { cwebp -quiet -q 90 "$1" -o "post/$2"; }

webp editor.png editor.webp
webp backdrops.png backdrops.webp
webp logo.png logo.webp
webp save-now.png save-now.webp
webp save-button-panel.png save-button-panel.webp
# The library's tabs and the rows down to the Hippos
magick library.png -crop 2560x1090+0+0 +repage library-cropped.png
webp library-cropped.png library.webp
# The loading screen's title and message, without the empty screen around them
magick loading.png -crop 1200x360+680+780 +repage loading-cropped.png
webp loading-cropped.png loading.webp

# Each frame held for a while, in a loop, with one palette for all of them
gif () {
    local out=$1 seconds=$2 width=$3
    shift 3
    ffmpeg -loglevel error -y -framerate "1/$seconds" -i "$@" \
        -vf "scale=$width:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=none" \
        -loop 0 "post/$out"
}
gif save-states.gif 1.2 328 save-state-%d.png
