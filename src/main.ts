/**
 * Solid Blocks: Scratch's editor, with a Save button that saves the project in the browser and to the user's Solid
 * Pod.
 *
 * The editor (`editor/`) and the Save button (`@viboko/solid-save-button`, from satchel's repo) know nothing about
 * Solid Accord, and its client, `@viboko/solid-accord-browser`, set up in `accord.ts`, knows nothing about either. None imports
 * another, and this file connects them. Where their types have the same shape, such as core's state, which the Save
 * button and the editor are shown, TypeScript checks they match here. The editor gives and takes a project as core's
 * work, so it needs no turning into one.
 */

import {createClient} from '@viboko/solid-accord-browser';
import {createSolidSaveButton} from '@viboko/solid-save-button';
import {IDENTITY, CLIENT_OPTIONS} from './accord';
import {createEditor} from './editor';
import './save-button.css';

const editor = createEditor(document.getElementById('app')!);
const saveButton = createSolidSaveButton(editor.saveArea);
const client = createClient(IDENTITY, CLIENT_OPTIONS);

// The button and the editor are shown whether a Pod is connected and where the project is, each time either changes:
// the button shows it, and the editor learns when the project is kept, so leaving the page is safe, or forgotten with
// the Pod.
client.onStateChange = state => {
    saveButton.show(state);
    editor.show(state);
};
editor.onEdit = saveButton.showUnsaved;
// Save, File > Save now and Ctrl/Cmd+S all save the same way: in the browser, and to the Pod once one is connected.
const save = async () => {
    await client.save(await editor.getProject());
};
saveButton.onSave = save;
editor.onSaveNow = save;
// The project is kept whether or not it's changed, since the browser may not have it: after disconnecting, core has
// forgotten it, and the Pod being connected gets it only from what's kept there.
saveButton.onConnect = async webId => client.connectPod(webId, await editor.getProject());
saveButton.onDisconnect = client.disconnectPod;

// On every page load: put back the project saved last, then finish connecting a Pod if the page left to, which writes
// the project there.
void client.resumeSession(editor.showProject);
