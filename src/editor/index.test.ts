import {beforeEach, describe, expect, it, vi} from 'vitest';
// The stand-in `vitest.config.ts` gives for the editor's bundle, imported by its path for what only it has
import {
    AssetType,
    EditorState,
    createStandaloneRoot,
    defaultProjectId,
    setAppElement
} from '../../test/fake-scratch-gui';
import {type Editor, createEditor} from '.';

/** The editor's props, as far as the tests call them. */
interface GuiProps {
    saveStatusRef (slot: HTMLElement | null): void;
    onClickAbout: {title: string, onClick: () => void}[];
    onVmInit (vm: {saveProjectSb3: () => Promise<Blob>}): void;
    onClickSave (): void;
    onProjectChanged (): void;
    [prop: string]: unknown;
}

/** The props the editor was rendered with, each time. */
const renders = (): GuiProps[] =>
    createStandaloneRoot.mock.results.at(-1)!.value.render.mock.calls.map((call: unknown[]) => call[0] as GuiProps);

/** The props the editor was rendered with first. */
const guiProps = () => renders()[0];

/** A project as the editor gives it out and is given it. */
const project = (title: string, bytes = [0x50, 0x4b]) => ({title, data: new Blob([new Uint8Array(bytes)])});

let appElement: HTMLElement;
let editor: Editor;
let state: EditorState;

beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
    appElement = document.getElementById('app')!;
    createStandaloneRoot.mockClear();
    editor = createEditor(appElement);
    state = EditorState.latest;
});

describe('createEditor', () => {
    it('renders the editor in the app\'s element, behind its loading screen until there\'s a project', () => {
        expect(setAppElement).toHaveBeenCalledWith(appElement);
        expect(createStandaloneRoot).toHaveBeenCalledWith(state, appElement);
        expect(state.actionTypes).toEqual(['openLoadingProject']);
        expect(renders()).toHaveLength(1);
    });

    it('gives the editor the app\'s sprites, icon and loading messages, and no Save Now of its own', () => {
        expect(guiProps()).toMatchObject({
            canEditTitle: true,
            canSave: false,
            dynamicAssets: {sprites: expect.any(Array)},
            hiddenLibraryAssets: {sprites: expect.arrayContaining(['Cat'])},
            loadingMessages: expect.any(Array),
            logo: expect.stringContaining('solid-blocks-icon')
        });
    });

    it('adds the app\'s library to the editor\'s storage', () => {
        const storage = state.store.getState().scratchGui.config.storage.scratchStorage;
        expect(storage.helpers).toHaveLength(1);
    });

    it('puts the Save button\'s area wherever the editor\'s menu bar has room for it', () => {
        expect(editor.saveArea.id).toBe('save-button');
        const slot = document.createElement('span');
        guiProps().saveStatusRef(slot);
        expect(slot.firstChild).toBe(editor.saveArea);
        expect(() => guiProps().saveStatusRef(null)).not.toThrow();
    });

    it('links the About menu to the project\'s website, the source code and its licence, each in a new tab', () => {
        const open = vi.spyOn(window, 'open').mockReturnValue(null);
        const items = guiProps().onClickAbout;

        for (const item of items) item.onClick();

        expect(items.map(({title}) => title)).toEqual(['About', 'Source code', 'Licence']);
        expect(open.mock.calls).toEqual([
            ['https://satchel.viboko.dev', '_blank', 'noopener'],
            ['https://github.com/viboko/solid-blocks', '_blank', 'noopener'],
            ['https://github.com/viboko/solid-blocks/blob/main/LICENSE', '_blank', 'noopener']
        ]);
        open.mockRestore();
    });

    it('gives the editor\'s state to the page in development, for debugging and the end-to-end tests', () => {
        expect((window as unknown as {editorState: unknown}).editorState).toBe(state);
    });
});

describe('getProject', () => {
    it('asks the user to wait while the editor is still starting', async () => {
        await expect(editor.getProject()).rejects.toThrow('The editor is still starting. Please try again in a moment.');
    });

    it('gives the project\'s title and its .sb3 once the editor has started', async () => {
        const sb3 = new Blob(['sb3']);
        guiProps().onVmInit({saveProjectSb3: async () => sb3});
        state.update({projectTitle: 'Hippo dance'});

        expect(await editor.getProject()).toEqual({title: 'Hippo dance', data: sb3});
    });
});

describe('showProject', () => {
    it('opens the default project when there\'s none saved, then closes the loading screen', async () => {
        const shown = editor.showProject(null);
        expect(state.actions.at(-1)).toEqual({type: 'setProjectId', args: [defaultProjectId]});

        state.finishLoading();
        await shown;

        expect(state.actionTypes.at(-1)).toBe('closeLoadingProject');
        expect(renders()).toHaveLength(1);
    });

    it('opens the saved project in place of the default one, with its title', async () => {
        const shown = editor.showProject(project('Hippo dance', [1, 2, 3]));
        const storage = state.store.getState().scratchGui.config.storage.scratchStorage;
        const loaded = await storage.helpers[0].helper.load(AssetType.Project, defaultProjectId, 'json');
        state.finishLoading('SHOWING_WITHOUT_ID');
        await shown;

        expect(loaded!.data).toEqual(new Uint8Array([1, 2, 3]));
        expect(renders().at(-1)).toMatchObject({projectTitle: 'Hippo dance'});
        expect(state.actionTypes.at(-1)).toBe('closeLoadingProject');
    });

    it('waits until the editor is showing the project, not only fetching it', async () => {
        let resolved = false;
        const shown = editor.showProject(null).then(() => {
            resolved = true;
        });
        state.update({projectState: {loadingState: 'FETCHING_WITH_ID'}});
        await Promise.resolve();
        expect(resolved).toBe(false);

        state.finishLoading();
        await shown;
        expect(resolved).toBe(true);
    });

    it('fails, and still closes the loading screen, if the editor couldn\'t open the project', async () => {
        const shown = editor.showProject(project('Broken'));
        state.finishLoading('ERROR');

        await expect(shown).rejects.toThrow('The editor could not open the project.');
        expect(state.actionTypes.at(-1)).toBe('closeLoadingProject');
        expect(renders()).toHaveLength(1);
    });
});

describe('show', () => {
    beforeEach(() => {
        state.actions = [];
    });

    it('marks the project unchanged once it\'s kept, so leaving the page doesn\'t warn', () => {
        editor.show({work: {status: 'saved', kept: true}});
        expect(state.actionTypes).toEqual(['setProjectUnchanged']);
    });

    it('leaves the project changed while it isn\'t kept', () => {
        editor.show({work: {status: 'unsaved', kept: false}});
        expect(state.actionTypes).toEqual([]);
    });

    it('does nothing when it\'s shown the same place again, as when only the Pod changes', () => {
        const work = {status: 'saved', kept: true};
        editor.show({work});
        editor.show({work});
        expect(state.actionTypes).toEqual(['setProjectUnchanged']);
    });

    it('starts a new project once the project is forgotten, so a shared computer doesn\'t keep it', () => {
        editor.show({work: {status: 'saved', kept: true}});
        editor.show({work: {status: 'none', kept: false}});
        expect(state.actions.at(-1)).toEqual({type: 'requestNewProject', args: [false]});
    });

    it('starts no new project when there was none to begin with', () => {
        editor.show({work: {status: 'none', kept: false}});
        editor.show({work: {status: 'none', kept: false}});
        expect(state.actionTypes).not.toContain('requestNewProject');
    });
});

describe('the editor\'s events', () => {
    it('saves with File > Save now and Ctrl/Cmd+S', () => {
        editor.onSaveNow = vi.fn(async () => {});
        guiProps().onClickSave();
        expect(editor.onSaveNow).toHaveBeenCalledOnce();
    });

    it('says when the project is edited', () => {
        editor.onEdit = vi.fn();
        guiProps().onProjectChanged();
        expect(editor.onEdit).toHaveBeenCalledOnce();
    });

    it('does nothing for either until the app listens', () => {
        expect(() => {
            guiProps().onClickSave();
            guiProps().onProjectChanged();
        }).not.toThrow();
    });
});
