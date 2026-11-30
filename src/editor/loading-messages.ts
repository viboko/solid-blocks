import {defaultLoadingMessages} from '@scratch/scratch-gui/standalone';

/** The ids of the editor's loading messages that name Scratch's characters, which are its trademarks. */
const hiddenMessageIds = new Set([
    'gui.loader.message5', // Herding cats …
    'gui.loader.message6', // Transmitting nanos …
    'gui.loader.message7' // Inflating gobos …
]);

/**
 * The editor's loading messages (its `loadingMessages` prop), less the ones that name Scratch's characters. Taking the
 * editor's own list keeps its weights and translations, and any message it adds later.
 */
export const loadingMessages = defaultLoadingMessages.filter(({message}) => !hiddenMessageIds.has(message.id));
