/**
 * The demo's narration, line by line. Each line is read out by the voice and shown, word for word, as a subtitle.
 * The text-to-speech model takes its intonation from punctuation and sentence shape, so the lines read best as
 * varied, conversational sentences, written the way they should be said.
 */
export const captions: Record<string, string> = {
    intro: 'Let\'s demo how we can save a coding project to a Solid Pod with Solid Blocks.',
    signUp: 'Here\'s a brand new Solid server, running locally. First, let\'s sign up for an account.',
    createPod: 'Now we create a Pod, and call it my-pod.',
    webId: 'The Pod comes with a Web ID. That\'s our identity on the Solid web.',
    editor: 'Over to Solid Blocks! It\'s a coding editor, built on Scratch\'s open-source editor, that saves to Solid.',
    loadProject: 'Let\'s load a project from the computer.',
    run: 'Now, click the green flag, and the hippo walks forward.',
    save: 'To begin with, the editor saves in the browser. Let\'s connect our Pod instead.',
    enterWebId: 'All it needs is our Web ID, so it knows where to log us in.',
    authoriseApp: 'The Solid server checks with us: is Solid Blocks allowed to save here?',
    authoriseAnswer: 'Yes, it is.',
    saved: 'And it\'s saved, straight to the Pod. We\'re back in the editor, right where we left off.',
    fileManager: 'The important thing is that now the project isn\'t locked inside the editor. Any Solid app can ' +
        'reach it. Let\'s try a file manager.',
    authoriseFileManager: 'Same Web ID, same Pod. Let\'s authorize the file manager.',
    openPod: 'Now let\'s browse the contents of the Pod.',
    openContainer: 'Then, we\'ll look inside the solid-blocks container.',
    openProject: 'Each project gets a container of its own.',
    openFile: 'Here\'s the project itself, and beside it, a little file that describes it.',
    noPreview: 'The file manager doesn\'t know what an sb3 file is. But actually, it\'s just a zip.',
    download: 'So let\'s download it from the Pod…',
    zipViewer: 'and open it with an ordinary zip tool.',
    zipContents: 'Inside, there\'s the project, and every costume and sound it uses.',
    projectJson: 'The project file holds the scripts and the variables.',
    costume: 'And the costumes are just ordinary pictures. Here\'s the hippo character.',
    closing: 'So the whole project lives in the user\'s own Pod, open to any app they choose.'
};

/** Words the voice says differently from how the subtitles spell them. */
export const pronunciations: Record<string, string> = {};

/**
 * Lines to voice again, with a take number for each. The voice samples its output, so a line that comes out wrong,
 * such as a statement that goes up at the end like a question, can be voiced afresh by giving it the next take.
 */
export const takes: Record<string, number> = {
    authoriseAnswer: 2,
    authoriseApp: 4,
    closing: 2,
    editor: 2,
    save: 2,
    saved: 4
};

/**
 * Lines voiced with settings of their own, in place of narrate.py's: a lower `exaggeration` is calmer, and a lower
 * `cfgWeight` slower and more deliberate.
 */
export const voiceSettings: Record<string, {exaggeration?: number; cfgWeight?: number}> = {
    save: {cfgWeight: 0.3},
    authoriseApp: {exaggeration: 0.35},
    saved: {exaggeration: 0.3}
};
