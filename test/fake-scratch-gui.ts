/**
 * A stand-in for scratch-gui's standalone bundle in the unit tests, which `vitest.config.ts` gives in its place. The
 * real bundle is the whole editor, from a release of the fork, and needs a real browser: the end-to-end tests use it. This
 * has only the exports the app uses, with the same shapes, and lets a test see what the app asks of the editor and
 * play the editor's part, such as finishing loading a project.
 */

import {vi} from 'vitest';

/** The editor's ID for its default project. */
export const defaultProjectId = '0';

/** An action the app dispatches to the editor's store, named after the action creator that made it. */
export interface Action {
    type: string;
    args: unknown[];
}

const action = (type: string) => (...args: unknown[]): Action => ({type, args});

export const setProjectId = action('setProjectId');
export const setProjectUnchanged = action('setProjectUnchanged');
export const requestNewProject = action('requestNewProject');
export const openLoadingProject = action('openLoadingProject');
export const closeLoadingProject = action('closeLoadingProject');

export const setAppElement = vi.fn();

/** A message the editor's loading screen can show, and how often it's picked. */
const loadingMessage = (n: number, defaultMessage: string, weight: number) =>
    ({message: {id: `gui.loader.message${n}`, defaultMessage, description: 'One of the loading messages'}, weight});

/** The editor's own loading messages, as it gives them. */
export const defaultLoadingMessages = [
    loadingMessage(1, 'Creating blocks …', 70),
    loadingMessage(2, 'Loading sprites …', 50),
    loadingMessage(3, 'Loading sounds …', 50),
    loadingMessage(4, 'Loading extensions …', 50),
    loadingMessage(5, 'Herding cats …', 1),
    loadingMessage(6, 'Transmitting nanos …', 1),
    loadingMessage(7, 'Inflating gobos …', 1),
    loadingMessage(8, 'Preparing emojis …', 1)
];

/** The asset types the app's library helper asks its storage about. */
export const AssetType = {
    Project: {name: 'Project'},
    ImageVector: {name: 'ImageVector'},
    ImageBitmap: {name: 'ImageBitmap'}
};

/** A storage helper, as the editor's storage calls it. */
export interface StorageHelper {
    load (assetType: unknown, assetId: unknown, dataFormat: unknown): Promise<{data: Uint8Array} | null> | null;
}

/** The editor's storage, as far as the app uses it: where it adds its library helper. */
export class FakeStorage {
    AssetType = AssetType;

    helpers: {helper: StorageHelper, priority?: number}[] = [];

    addHelper (helper: StorageHelper, priority?: number) {
        this.helpers.push({helper, priority});
    }
}

/** An asset, as a helper gives it to the editor's storage. */
export class Asset {
    constructor (
        public assetType: unknown,
        public assetId: unknown,
        public dataFormat: unknown,
        public data: Uint8Array
    ) {}
}

/** The base of a storage helper, which loads assets from somewhere. */
export class Helper {
    constructor (public parent: FakeStorage) {}

    load (_assetType: unknown, _assetId: unknown, _dataFormat: unknown): Promise<Asset | null> | null {
        return null;
    }
}

/** The editor's Redux state, as far as the app reads it. */
export interface FakeGuiState {
    scratchGui: {
        config: {storage: {scratchStorage: FakeStorage}};
        projectTitle: string;
        projectState: {loadingState: string};
    };
}

/**
 * The editor's state and Redux store. The store records each action dispatched to it, and a test changes its state
 * with `update`, as the editor would, which tells its subscribers.
 */
export class EditorState {
    /** The state made last, so a test can reach the store the app is using. */
    static latest: EditorState;

    actions: Action[] = [];

    private state: FakeGuiState = {
        scratchGui: {
            config: {storage: {scratchStorage: new FakeStorage()}},
            projectTitle: 'Untitled',
            projectState: {loadingState: 'NOT_LOADED'}
        }
    };

    private listeners = new Set<() => void>();

    store = {
        getState: () => this.state,
        dispatch: (dispatched: Action) => {
            this.actions.push(dispatched);
            return dispatched;
        },
        subscribe: (listener: () => void) => {
            this.listeners.add(listener);
            return () => this.listeners.delete(listener);
        }
    };

    constructor (_params: unknown) {
        EditorState.latest = this;
    }

    /** The types of the actions dispatched so far, in order. */
    get actionTypes () {
        return this.actions.map(({type}) => type);
    }

    /** Changes the editor's state, as the editor would, and tells the store's subscribers. */
    update (change: Partial<Omit<FakeGuiState['scratchGui'], 'config'>>) {
        Object.assign(this.state.scratchGui, change);
        for (const listener of [...this.listeners]) listener();
    }

    /** Has the editor finish loading the project it was asked for. */
    finishLoading (loadingState = 'SHOWING_WITH_ID') {
        this.update({projectState: {loadingState}});
    }
}

/** The root the editor renders into. `render` records each set of props it's given. */
export const createStandaloneRoot = vi.fn((_state: EditorState, _container: HTMLElement) => ({
    render: vi.fn(),
    unmount: vi.fn()
}));

/** The editor's default project: a stage, and Scratch's cat, with a script, in front of it. */
export const buildDefaultProject = (translate: (message: {defaultMessage: string}, values?: object) => string) => [{
    id: 0,
    assetType: 'Project',
    dataFormat: 'JSON',
    data: JSON.stringify({
        targets: [
            {isStage: true, name: 'Stage', costumes: [{name: translate({defaultMessage: 'backdrop{number}'}, {number: 1})}]},
            {isStage: false, name: 'Sprite1', blocks: {a: {opcode: 'event_whenflagclicked'}}}
        ],
        meta: {semver: '3.0.0'}
    })
}];
