// Mixes the narration clips and the game's sound into a demo's recording at the times they were played, and writes the
// result as <demo>.mp4, with the narration as subtitles: in <demo>.vtt, for a web page's <track>, and as a subtitle
// track inside the MP4, for video players. Run it as `node demo/mux-narration.ts <demo>`, which `just demo` does.
// Needs ffmpeg, and the recording (<demo>.webm) and narration/timeline.json from a run of the demo, in
// demo/output/<demo>/.

import {spawnSync} from 'node:child_process';
import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';

import {outputDir} from './env.ts';

const demo = process.argv[2];
if (!demo) throw new Error('mux-narration: say which demo, such as `node demo/mux-narration.ts save-to-pod`');
const {captions}: {captions: Record<string, string>} = await import(`./${demo}/captions.ts`);

const OUTPUT_DIR = outputDir(demo);
const NARRATION_DIR = path.join(OUTPUT_DIR, 'narration');
const VIDEO_IN = path.join(OUTPUT_DIR, `${demo}.webm`);
const VIDEO_OUT = path.join(OUTPUT_DIR, `${demo}.mp4`);
const SUBTITLES_OUT = path.join(OUTPUT_DIR, `${demo}.vtt`);

/** When each line of narration was spoken and the game's sound was played, as the demo wrote it. */
interface Timeline {
    narration: {
        id: string;
        file: string;
        startMs: number;
        durationMs: number;
    }[];
    gameSound: {
        file: string;
        startMs: number;
    };
}

const {narration, gameSound}: Timeline = JSON.parse(await readFile(path.join(NARRATION_DIR, 'timeline.json'), 'utf8'));

const vttTime = (ms: number) => new Date(ms).toISOString()
    .slice(11, 23);
const cues = narration.map(({id, startMs, durationMs}) =>
    `${vttTime(startMs)} --> ${vttTime(startMs + durationMs)}\n${captions[id]}`);
await writeFile(SUBTITLES_OUT, `WEBVTT\n\n${cues.join('\n\n')}\n`);

// The video's length, which the output keeps. Every other stream ends sooner: the subtitles with the last line.
const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', VIDEO_IN],
    {encoding: 'utf8'});
const videoSeconds = probe.stdout.trim();
if (probe.status !== 0 || !videoSeconds) throw new Error(`mux-narration: couldn't read the length of ${VIDEO_IN}`);

const clips = [...narration, gameSound];
const clipInputs = clips.flatMap(({file}) => ['-i', path.join(NARRATION_DIR, file)]);
// Input 0 is the video, so clip n is input n + 1, and the subtitles come after the clips.
const delays = clips.map(({startMs}, index) => `[${index + 1}:a]adelay=${startMs}:all=1[a${index}]`);
const subtitlesInput = clips.length + 1;
// Normalising the loudness keeps every voice at the same level, without clipping.
const mix = `${clips.map((_, index) => `[a${index}]`).join('')}amix=inputs=${clips.length}:normalize=0,` +
    'loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,apad[narration]';

const result = spawnSync('ffmpeg', [
    '-v', 'error', '-y',
    '-i', VIDEO_IN,
    ...clipInputs,
    '-i', SUBTITLES_OUT,
    '-filter_complex', [...delays, mix].join(';'),
    '-map', '0:v', '-map', '[narration]', '-map', `${subtitlesInput}:s`,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20',
    '-c:a', 'aac', '-b:a', '128k',
    '-c:s', 'mov_text', '-metadata:s:s:0', 'language=eng',
    // The narration is padded with silence, so it ends with the video.
    '-t', videoSeconds,
    '-movflags', '+faststart',
    VIDEO_OUT
], {stdio: 'inherit'});

if (result.status !== 0) {
    throw new Error(`mux-narration: ffmpeg exited with ${result.status ?? result.signal}`);
}
console.log(`Narrated video written to ${VIDEO_OUT}, with subtitles in ${SUBTITLES_OUT}`);
