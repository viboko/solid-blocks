import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {outputDir} from './env';

// Silence left between one line of narration and the next.
const NARRATION_GAP_MS = 400;

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

interface Clip {
    file: string;
    durationMs: number;
}

/**
 * Paces a demo to its narration. The recording has no sound, so the narration, its subtitles and the game's sound
 * are added afterwards (mux-narration.ts) from the timeline this writes: when each line starts, relative to the start
 * of the video, and how long it lasts, and when the game's sound starts.
 */
export class Narrator {
    private readonly startedAt = Date.now();
    private readonly timeline: {id: string; file: string; startMs: number; durationMs: number}[] = [];
    private gameSound?: {file: string; startMs: number};
    private speakingUntil = 0;
    private readonly demo: string;
    private readonly captions: Record<string, string>;
    private readonly clips: Record<string, Clip>;

    private constructor (demo: string, captions: Record<string, string>, clips: Record<string, Clip>) {
        this.demo = demo;
        this.captions = captions;
        this.clips = clips;
    }

    /**
     * Call just after creating the page, as its video has just started.
     * @param demo - The demo's folder in demo/, such as `save-to-pod`
     * @param captions - The demo's narration, from its captions.ts
     */
    static async create (demo: string, captions: Record<string, string>) {
        const narrationDir = path.join(outputDir(demo), 'narration');
        let manifest: {clips: Record<string, Clip>};
        try {
            manifest = JSON.parse(await readFile(path.join(narrationDir, 'manifest.json'), 'utf8'));
        } catch {
            throw new Error(`Narrator: no narration manifest in ${narrationDir}. Run just demo ${demo}, which makes it first.`);
        }
        return new Narrator(demo, captions, manifest.clips);
    }

    private get narrationDir () {
        return path.join(outputDir(this.demo), 'narration');
    }

    private elapsedMs () {
        return Date.now() - this.startedAt;
    }

    /**
     * Starts a line of narration once the previous line has finished, then returns while it is spoken. A line left
     * empty in captions.ts is a step with no narration, so it returns straight away.
     * @param id - The line's id in captions.ts
     */
    async say (id: string) {
        if (!this.captions[id]) return;
        const clip = this.clips[id];
        if (!clip) throw new Error(`Narrator: no narration for "${id}". Run just demo ${this.demo}.`);
        await this.finish();
        const startMs = this.elapsedMs();
        this.timeline.push({id, file: clip.file, startMs, durationMs: clip.durationMs});
        this.speakingUntil = startMs + clip.durationMs + NARRATION_GAP_MS;
    }

    /** Waits until the current line has been spoken. */
    async finish () {
        await pause(Math.max(0, this.speakingUntil - this.elapsedMs()));
    }

    /**
     * Keeps a recording of the game's sound for the video.
     * @param recording - The recording, base64-encoded
     * @param startedAt - The time the recording started, as from Date.now()
     */
    async saveGameSound (recording: string, startedAt: number) {
        const file = 'game-sound.webm';
        await writeFile(path.join(this.narrationDir, file), Buffer.from(recording, 'base64'));
        this.gameSound = {file, startMs: startedAt - this.startedAt};
    }

    async saveTimeline () {
        const timeline = {narration: this.timeline, gameSound: this.gameSound};
        await writeFile(path.join(this.narrationDir, 'timeline.json'), `${JSON.stringify(timeline, null, 4)}\n`);
    }
}
