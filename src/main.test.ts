import {beforeAll, describe, expect, it, vi} from 'vitest';
import {CLIENT_OPTIONS, IDENTITY} from './accord';

// main.ts connects the editor, the Save button and Solid Accord's client, so each is replaced with a stand-in that
// records how it's connected,
// made before `vi.mock` uses them. Each test plays the part of one of them, and checks what reaches the others.

const {project, editor, saveButton, client, createEditor, createSolidSaveButton, createClient} = vi.hoisted(() => {
    const project = {title: 'Hippo dance', data: new Blob(['sb3'])};

    const editor = {
        saveArea: document.createElement('div'),
        onSaveNow: null as (() => Promise<void>) | null,
        onEdit: null as (() => void) | null,
        getProject: vi.fn(async () => project),
        showProject: vi.fn(),
        show: vi.fn()
    };

    const saveButton = {
        show: vi.fn(),
        showUnsaved: vi.fn(),
        onSave: null as (() => Promise<void>) | null,
        onConnect: null as ((webId: string) => Promise<void>) | null,
        onDisconnect: null as (() => Promise<void>) | null
    };

    const client = {
        onStateChange: null as ((state: unknown) => void) | null,
        save: vi.fn(async () => {}),
        connectPod: vi.fn(async () => {}),
        disconnectPod: vi.fn(async () => {}),
        resumeSession: vi.fn(async () => {})
    };

    const createEditor = vi.fn(() => editor);
    const createSolidSaveButton = vi.fn(() => saveButton);
    const createClient = vi.fn(() => client);

    return {project, editor, saveButton, client, createEditor, createSolidSaveButton, createClient};
});

vi.mock('./editor', () => ({createEditor}));
vi.mock('@viboko/solid-save-button', () => ({createSolidSaveButton}));
vi.mock('@viboko/solid-accord-browser', () => ({createClient}));

/** What main.ts called as the page loaded, kept since each test starts with the stand-ins' calls cleared. */
let startup: {createEditor: unknown[][], createSolidSaveButton: unknown[][], createClient: unknown[][], resumeSession: unknown[][]};

beforeAll(async () => {
    document.body.innerHTML = '<div id="app"></div>';
    await import('./main');
    startup = {
        createEditor: [...createEditor.mock.calls],
        createSolidSaveButton: [...createSolidSaveButton.mock.calls],
        createClient: [...createClient.mock.calls],
        resumeSession: [...client.resumeSession.mock.calls]
    };
});

describe('main', () => {
    it('starts the editor in the page, with the Save button in its menu bar', () => {
        expect(startup.createEditor).toEqual([[document.getElementById('app')]]);
        expect(startup.createSolidSaveButton).toEqual([[editor.saveArea]]);
    });

    it('sets up Solid Accord\'s client with the app\'s identity and options', () => {
        expect(startup.createClient).toEqual([[IDENTITY, CLIENT_OPTIONS]]);
    });

    it('shows both the Save button and the editor where the project is, each time that changes', () => {
        const state = {pod: {status: 'connected'}, work: {status: 'saved', kept: true}};
        client.onStateChange!(state);
        expect(saveButton.show).toHaveBeenCalledWith(state);
        expect(editor.show).toHaveBeenCalledWith(state);
    });

    it('shows the project as unsaved once it\'s edited', () => {
        expect(editor.onEdit).toBe(saveButton.showUnsaved);
    });

    it('saves the project as it is now, from the Save button and from File > Save now alike', async () => {
        await saveButton.onSave!();
        await editor.onSaveNow!();
        expect(client.save.mock.calls).toEqual([[project], [project]]);
    });

    it('connects a Pod with the project as it is now, so it\'s saved there', async () => {
        await saveButton.onConnect!('https://alice.example/profile/card#me');
        expect(client.connectPod).toHaveBeenCalledWith('https://alice.example/profile/card#me', project);
    });

    it('disconnects the Pod from the Save button', () => {
        expect(saveButton.onDisconnect).toBe(client.disconnectPod);
    });

    it('puts back the project saved last when the page loads', () => {
        expect(startup.resumeSession).toEqual([[editor.showProject]]);
    });
});
