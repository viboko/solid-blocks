import {
    Asset,
    Helper,
    type ScratchStorage,
    buildDefaultProject,
    defaultProjectId
} from '@scratch/scratch-gui/standalone';
import hippoSprite from './sprites/hippo/sprite.json';
import hippoWithSatchelSprite from './sprites/hippo-with-satchel/sprite.json';
import satchelSprite from './sprites/satchel/sprite.json';

/*
 * The app's own sprites, and the editor's default project built from them, in place of Scratch's characters, which
 * are its trademarks. Each folder in `sprites/` is an unzipped `.sprite3`, exported from the editor. The app's own
 * backdrops are in `backdrops/`, each a 960 × 720 PNG named by its MD5 hash, as the editor names its files.
 */

/** A costume as a `.sprite3` describes it. */
interface Costume {
    name: string;
    assetId: string;
    md5ext: string;
    dataFormat: string;
    bitmapResolution: number;
    rotationCenterX: number;
    rotationCenterY: number;
}

/** The parts of a `.sprite3`'s `sprite.json` the library uses. */
interface Sprite {
    name: string;
    costumes: Costume[];
}

/** The URL Vite serves each sprite's and backdrop's files from, by `md5ext`. */
const assetUrls = Object.fromEntries(
    Object.entries(import.meta.glob<string>(
        ['./sprites/*/*.{svg,png}', './backdrops/*.png'],
        {query: '?url', import: 'default', eager: true}
    )).map(([path, url]) => [path.split('/').pop()!, url])
);

/** A pond with water lilies and bulrushes, under a tree. */
const pondBackdrop: Costume = {
    name: 'Pond',
    assetId: '5f1c2617d087cc83d6729fba98f57cfb',
    md5ext: '5f1c2617d087cc83d6729fba98f57cfb.png',
    dataFormat: 'png',
    bitmapResolution: 2,
    rotationCenterX: 480,
    rotationCenterY: 360
};

/** A library entry for a costume, with its thumbnail from this app rather than Scratch's asset server. */
const libraryCostume = (costume: Costume, name: string, tags: string[]) => ({
    ...costume,
    name,
    tags,
    rawURL: assetUrls[costume.md5ext]
});

/**
 * A library entry for a sprite. Its scripts are left out: they belong to the project the sprite was exported from,
 * and use that project's variables.
 */
const librarySprite = ({name, costumes}: Sprite, tags: string[]) => ({
    name,
    tags,
    isStage: false,
    isPublic: true,
    costumes: costumes.map(costume => libraryCostume(costume, costume.name, tags)),
    sounds: [],
    variables: {},
    blocks: {}
});

/** Each of the sprite's costumes as a costume library entry, named after the sprite. */
const libraryCostumes = ({name, costumes}: Sprite, tags: string[]) => costumes.map(costume => ({
    ...libraryCostume(costume, costumes.length === 1 ? name : `${name}-${costume.name}`, tags),
    isPublic: true
}));

const sprites: [Sprite, string[]][] = [
    [hippoSprite, ['animals']],
    [hippoWithSatchelSprite, ['animals']],
    [satchelSprite, ['fashion']]
];

/** The app's sprites, costumes and backdrops, added to the editor's libraries (its `dynamicAssets` prop). */
export const libraryAssets = {
    sprites: sprites.map(([sprite, tags]) => librarySprite(sprite, tags)),
    costumes: sprites.flatMap(([sprite, tags]) => libraryCostumes(sprite, tags)),
    backdrops: [{...libraryCostume(pondBackdrop, pondBackdrop.name, ['outdoors', 'nature']), isPublic: true}]
};

/** Scratch's characters and their sounds, left out of the editor's libraries (its `hiddenLibraryAssets` prop). */
export const hiddenLibraryAssets = {
    sprites: ['Cat', 'Cat 2', 'Cat Flying', 'Gobo', 'Pico', 'Pico Walking', 'Nano', 'Giga', 'Giga Walking', 'Tera'],
    costumes: [
        'Cat-a', 'Cat-b', 'Cat 2', 'Cat Flying-a', 'Cat Flying-b',
        'Gobo-a', 'Gobo-b', 'Gobo-c',
        'Pico-a', 'Pico-b', 'Pico-c', 'Pico-d', 'Pico Walk1', 'Pico Walk2', 'Pico Walk3', 'Pico Walk4',
        'Nano-a', 'Nano-b', 'Nano-c', 'Nano-d',
        'Giga-a', 'Giga-b', 'Giga-c', 'Giga-d', 'Giga Walk1', 'Giga Walk2', 'Giga Walk3',
        'Tera-a', 'Tera-b', 'Tera-c', 'Tera-d'
    ],
    sounds: ['Meow', 'Meow2']
};

/** Fills in a message's placeholders, such as the 1 in "backdrop1", in English. */
const translate = ({defaultMessage}: {defaultMessage: string}, values?: Record<string, unknown>) =>
    defaultMessage.replace(/\{(\w+)\}/g, (_, key: string) => String(values?.[key] ?? ''));

/** The editor's own default project, with the Hippo, standing in the middle of the stage, in place of its sprite. */
const defaultProjectJson = () => {
    const project = JSON.parse(buildDefaultProject(translate)[0].data as string);
    const stage = project.targets.find((target: {isStage: boolean}) => target.isStage);
    project.targets = [stage, {
        ...hippoSprite,
        blocks: {},
        comments: {},
        currentCostume: 0,
        visible: true,
        x: 0,
        y: 0,
        size: 100,
        direction: 90,
        layerOrder: 1
    }];
    return JSON.stringify(project);
};

/**
 * Serves the default project and the app's sprites' files to the editor's storage. Added ahead of the storage's own
 * helpers, it takes the place of the editor's default project, which those helpers hold under the same ID,
 * `defaultProjectId`.
 */
class AppLibraryHelper extends Helper {
    /**
     * The project kept last, as an `.sb3`, served once in place of the default project, so that the editor opens it
     * when the page loads, and a new project after that is the Hippo again.
     */
    savedProject: Blob | null = null;

    load (
        assetType: Parameters<Helper['load']>[0],
        assetId: Parameters<Helper['load']>[1],
        dataFormat: Parameters<Helper['load']>[2]
    ) {
        const {AssetType} = this.parent;
        if (assetType === AssetType.Project) {
            if (String(assetId) !== defaultProjectId) return null;
            const saved = this.savedProject;
            this.savedProject = null;
            // The editor asks for JSON, but loads an `.sb3` just the same.
            const data = saved ?
                saved.arrayBuffer().then(buffer => new Uint8Array(buffer)) :
                Promise.resolve(new TextEncoder().encode(defaultProjectJson()));
            return data.then(bytes => new Asset(assetType, assetId, dataFormat, bytes));
        }
        const url = assetUrls[`${assetId}.${dataFormat}`];
        if (!url) return null;
        return fetch(url)
            .then(response => {
                if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`);
                return response.arrayBuffer();
            })
            .then(data => new Asset(assetType, assetId, dataFormat, new Uint8Array(data)));
    }
}

/**
 * Has the editor's storage load the default project and the app's sprites from this app.
 * @returns a function that has it serve `project`, an `.sb3`, in place of the default project, the next time the
 *   editor asks for that.
 */
export const addAppLibrary = (storage: ScratchStorage) => {
    const helper = new AppLibraryHelper(storage);
    // Above the built-in helper's 100, which holds the editor's default project
    storage.addHelper(helper, 200);
    return (project: Blob) => {
        helper.savedProject = project;
    };
};
