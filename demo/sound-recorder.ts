/** Records what a page plays, which `installSoundRecorder` adds to it. */
export interface SoundRecorderWindow {
    soundRecorder: {
        /** Resolves with the time the recording started, as from Date.now(). */
        start (): Promise<number>;

        /** Resolves with the recording, base64-encoded. */
        stop (): Promise<string>;
    };
}

/**
 * Runs in the page before its own scripts, from `context.addInitScript`. The editor's audio engine connects to its
 * context's speakers as it starts up, so that connection is where to catch everything a project plays, and send it to
 * a recorder as well.
 */
export const installSoundRecorder = () => {
    let tap: MediaStreamAudioDestinationNode | undefined;
    let recorder: MediaRecorder;
    const chunks: Blob[] = [];

    const connect = AudioNode.prototype.connect as (this: AudioNode, ...args: unknown[]) => AudioNode;
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
        if (args[0] instanceof AudioDestinationNode) {
            tap ??= (this.context as AudioContext).createMediaStreamDestination();
            connect.call(this, tap);
        }
        return connect.apply(this, args);
    } as typeof AudioNode.prototype.connect;

    (window as unknown as SoundRecorderWindow).soundRecorder = {
        start: async () => {
            // A suspended context makes no sound to record, which would put the recording out of step with the video.
            await (tap!.context as AudioContext).resume();
            recorder = new MediaRecorder(tap!.stream, {mimeType: 'audio/webm;codecs=opus'});
            recorder.ondataavailable = event => chunks.push(event.data);
            return new Promise(resolve => {
                recorder.onstart = () => resolve(Date.now());
                recorder.start();
            });
        },
        stop: () => new Promise(resolve => {
            recorder.onstop = () => {
                const reader = new FileReader();
                reader.onload = () => resolve((reader.result as string).split(',')[1]);
                reader.readAsDataURL(new Blob(chunks));
            };
            recorder.stop();
        })
    };
};
