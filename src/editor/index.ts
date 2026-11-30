/**
 * Scratch's editor, set up for Solid Blocks: its own sprites and default project, loading messages that don't name
 * Scratch's characters, the Solid Blocks icon in the menu bar, which is deep plum, a place in the menu bar for the
 * app's Save button, and an About menu that links to the project's website and to the app's source code and licence. It knows nothing about Solid Accord or the Save button: it gives out the project, puts one back,
 * says when it's edited, and is told where the project is kept. This folder imports nothing else from the app:
 * `main.ts` connects it to the rest.
 */

import {
    EditorState,
    type ScratchStorage,
    closeLoadingProject,
    createStandaloneRoot,
    defaultProjectId,
    openLoadingProject,
    requestNewProject,
    setAppElement,
    setProjectId,
    setProjectUnchanged
} from '@scratch/scratch-gui/standalone';
import {addAppLibrary, hiddenLibraryAssets, libraryAssets} from './library';
import {loadingMessages} from './loading-messages';
import icon from './assets/solid-blocks-icon.svg';
import './theme.css';

/**
 * The app's source code. The AGPL asks that anyone using the app over a network is offered its source, so the About
 * menu links to it. It's the address the repo will have once it's public, as in `package.json`.
 */
const SOURCE_URL = 'https://github.com/viboko/solid-blocks';

/** The project's website, which explains what the app is for. */
const ABOUT_URL = 'https://satchel.viboko.dev';

/** Opens a page in a new tab, leaving the editor and the project as they are. */
const openInNewTab = (url: string) => window.open(url, '_blank', 'noopener');

/** A project as it's saved: its title, and the project as an `.sb3`. */
export interface Project {
    title: string;
    data: Blob;
}

/**
 * Where the project is kept, as far as the editor cares: whether it's safe in the browser or the Pod, so leaving the
 * page loses nothing, and whether it's `none`, once it's forgotten.
 */
export interface ProjectState {
    work: {status: string, kept: boolean};
}

export interface Editor {
    /** An element in the menu bar, where the editor's own Save Now would be, for the app's Save button. */
    saveArea: HTMLElement;

    /** What File \> Save now and Ctrl/Cmd+S do. */
    onSaveNow: (() => Promise<void>) | null;

    /** Called when the project, or its title, is changed after being kept or put back. */
    onEdit: (() => void) | null;

    /** The project as it is now. */
    getProject (): Promise<Project>;

    /**
     * Opens the project kept last, when the page loads, or the default project if there's none. The editor shows
     * nothing until it's called, once, and it resolves once the project is showing.
     */
    showProject (project: Project | null): Promise<void>;

    /**
     * Shows the editor where the project is kept, each time that changes: once it's kept, leaving the page doesn't
     * warn until it's edited again, and once it's forgotten, as when a Pod is disconnected, a new project starts.
     */
    show (state: ProjectState): void;
}

/** The parts of Scratch's VM the app uses. */
interface VM {
    saveProjectSb3 (): Promise<Blob>;
}

/** The parts of the editor's Redux state the app reads. */
interface GuiState {
    scratchGui: {
        config: {storage: {scratchStorage: ScratchStorage}};
        projectTitle: string;
        projectState: {loadingState: string};
    };
}

/** Starts the editor in `appElement`. Make one when the page loads. */
export const createEditor = (appElement: HTMLElement): Editor => {
    setAppElement(appElement);

    // With no config, the editor falls back to Scratch's own storage for the media library
    const state = new EditorState({});
    const gui = createStandaloneRoot(state, appElement);
    const getGuiState = () => state.store.getState() as GuiState;
    // Before any project loads, so that the Hippo replaces Scratch's cat
    const serveSavedProject = addAppLibrary(getGuiState().scratchGui.config.storage.scratchStorage);

    let vm: VM | undefined;

    /** The VM, once the editor has provided it. Saving shows this error to the user, so it's written for them. */
    const requireVm = (): VM => {
        if (!vm) throw new Error('The editor is still starting. Please try again in a moment.');
        return vm;
    };

    // The editor may put its menu bar in the page again, so the Save button lives in an element of the app's own,
    // which goes wherever the editor puts the menu bar's element for it.
    const saveArea = document.createElement('div');
    saveArea.id = 'save-button';
    const saveStatusRef = (slot: HTMLElement | null) => slot?.append(saveArea);

    const editor: Editor = {
        saveArea,
        onSaveNow: null,
        onEdit: null,

        async getProject () {
            return {title: getGuiState().scratchGui.projectTitle, data: await requireVm().saveProjectSb3()};
        },

        async showProject (project) {
            // The editor fetches the default project from the app's library, which serves the project kept last in
            // its place, loads it, shows its loading screen meanwhile, and marks it unchanged once it's showing. As
            // the default project, the editor still asks before File > Load from your computer replaces it once it's
            // edited. (Scratch's own playground picks the project from the URL's hash.)
            try {
                if (project) serveSavedProject(project.data);
                const shown = projectShown();
                state.store.dispatch(setProjectId(defaultProjectId));
                await shown;
                // After it's showing, since the editor gives a default project the default title
                if (project) gui.render({...guiProps, projectTitle: project.title});
            } finally {
                state.store.dispatch(closeLoadingProject());
            }
        },

        show ({work}) {
            if (work === shownWork) return;
            const wasShown = shownWork;
            shownWork = work;
            // The editor warns before the page is left while the project is changed, and only knows of its own saves
            if (work.kept) state.store.dispatch(setProjectUnchanged());
            // Forgotten, after being somewhere: start again, so a shared computer doesn't keep the project
            if (work.status === 'none' && wasShown && wasShown.status !== 'none') {
                state.store.dispatch(requestNewProject(false));
            }
        }
    };

    /** Where the project was kept, as shown last, so a change to something else, such as the Pod, is told apart. */
    let shownWork: ProjectState['work'] | null = null;

    const guiProps = {
        canEditTitle: true,
        canSave: false,
        dynamicAssets: libraryAssets,
        hiddenLibraryAssets,
        loadingMessages,
        logo: icon,
        // The About menu, at the end of the menu bar, given its items rather than one action
        onClickAbout: [
            {title: 'About', onClick: () => openInNewTab(ABOUT_URL)},
            {title: 'Source code', onClick: () => openInNewTab(SOURCE_URL)},
            {title: 'Licence', onClick: () => openInNewTab(`${SOURCE_URL}/blob/main/LICENSE`)}
        ],
        saveStatusRef,
        onVmInit: (initialisedVm: VM) => {
            vm = initialisedVm;
        },
        // File > Save now, and Ctrl/Cmd+S. The editor counts the project saved once `show` says it's kept.
        onClickSave: () => editor.onSaveNow?.(),
        // The first edit after the project is opened or kept. A change while a project loads doesn't count.
        onProjectChanged: () => editor.onEdit?.()
    };
    // Until `showProject` is called, the editor has no project to show: the loading screen covers it meanwhile, rather
    // than an empty editor called "Scratch Project". Opened before the first render, which the browser may paint before
    // the editor renders again for a change to its state.
    state.store.dispatch(openLoadingProject());
    gui.render(guiProps);

    /** Whether the editor is showing a project, rather than fetching or loading one. */
    const isShowing = () => {
        const {loadingState} = getGuiState().scratchGui.projectState;
        return loadingState === 'SHOWING_WITH_ID' || loadingState === 'SHOWING_WITHOUT_ID';
    };

    /** Resolves once the editor is showing a project, or rejects if it couldn't load one. */
    const projectShown = () => new Promise<void>((resolve, reject) => {
        const unsubscribe = state.store.subscribe(() => {
            if (isShowing()) {
                unsubscribe();
                resolve();
            } else if (getGuiState().scratchGui.projectState.loadingState === 'ERROR') {
                unsubscribe();
                reject(new Error('The editor could not open the project.'));
            }
        });
    });

    if (import.meta.env.DEV) {
        // For debugging, and for the end-to-end tests
        (window as unknown as {editorState: typeof state}).editorState = state;
    }

    return editor;
};
