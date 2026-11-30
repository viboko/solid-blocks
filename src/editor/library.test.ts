import {afterEach, describe, expect, it, vi} from 'vitest';
// The stand-in `vitest.config.ts` gives for the editor's bundle, imported by its path for what only it has
import {Asset, AssetType, FakeStorage, type StorageHelper, defaultProjectId} from '../../test/fake-scratch-gui';
import {addAppLibrary, hiddenLibraryAssets, libraryAssets} from './library';

/** The parsed JSON of a project the library served. */
interface ProjectJson {
    targets: {isStage: boolean, name: string, blocks?: object, x?: number, y?: number, costumes: {name: string}[]}[];
}

/** Adds the app's library to a fresh storage, and gives back its helper and the function that serves a project. */
const setUp = () => {
    const storage = new FakeStorage();
    // The real storage's type, which the stand-in has the parts of that the library uses
    const serveSavedProject = addAppLibrary(storage as unknown as Parameters<typeof addAppLibrary>[0]);
    const [{helper}] = storage.helpers;
    return {storage, helper, serveSavedProject};
};

/** Has `helper` load the default project, and gives back its bytes. */
const loadDefaultProject = async (helper: StorageHelper) => {
    const asset = await helper.load(AssetType.Project, defaultProjectId, 'json');
    expect(asset).toBeInstanceOf(Asset);
    return asset!.data;
};

const parse = (bytes: Uint8Array): ProjectJson => JSON.parse(new TextDecoder().decode(bytes));

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('libraryAssets', () => {
    it('adds the Hippo, the Hippo with satchel and the Satchel as sprites, with their tags', () => {
        expect(libraryAssets.sprites.map(({name, tags}) => [name, tags])).toEqual([
            ['Hippo', ['animals']],
            ['Hippo with satchel', ['animals']],
            ['Satchel', ['fashion']]
        ]);
    });

    it('leaves out the scripts and sounds that came with each sprite', () => {
        for (const sprite of libraryAssets.sprites) {
            expect(sprite.blocks).toEqual({});
            expect(sprite.sounds).toEqual([]);
            expect(sprite.variables).toEqual({});
        }
    });

    it('serves every costume and backdrop from the app, rather than from Scratch\'s asset server', () => {
        const entries = [
            ...libraryAssets.sprites.flatMap(({costumes}) => costumes),
            ...libraryAssets.costumes,
            ...libraryAssets.backdrops
        ];
        for (const entry of entries) {
            expect(entry.rawURL, entry.md5ext).toEqual(expect.stringContaining(entry.md5ext));
        }
    });

    it('names each costume after its sprite, with the costume\'s own name only when the sprite has more than one', () => {
        expect(libraryAssets.costumes.map(({name}) => name)).toEqual([
            'Hippo-standing', 'Hippo-walking1', 'Hippo-walking2',
            'Hippo with satchel-standing', 'Hippo with satchel-walking1', 'Hippo with satchel-walking2',
            'Satchel'
        ]);
    });

    it('adds the Pond backdrop, in Outdoors and Nature', () => {
        expect(libraryAssets.backdrops).toEqual([
            expect.objectContaining({name: 'Pond', tags: ['outdoors', 'nature'], isPublic: true})
        ]);
    });
});

describe('hiddenLibraryAssets', () => {
    it('hides Scratch\'s characters, their costumes and the cat\'s meows', () => {
        expect(hiddenLibraryAssets.sprites).toEqual(expect.arrayContaining(['Cat', 'Gobo', 'Pico', 'Nano', 'Giga', 'Tera']));
        expect(hiddenLibraryAssets.costumes).toEqual(expect.arrayContaining(['Cat-a', 'Gobo-a', 'Tera-d']));
        expect(hiddenLibraryAssets.sounds).toEqual(['Meow', 'Meow2']);
    });
});

describe('addAppLibrary', () => {
    it('adds its helper ahead of the storage\'s built-in one, which holds the editor\'s default project', () => {
        const {storage} = setUp();
        expect(storage.helpers).toHaveLength(1);
        expect(storage.helpers[0].priority).toBeGreaterThan(100);
    });

    it('serves a default project with the Hippo, in the middle of the stage, in place of the cat', async () => {
        const {helper} = setUp();
        const {targets} = parse(await loadDefaultProject(helper));

        expect(targets.map(({name}) => name)).toEqual(['Stage', 'Hippo']);
        expect(targets[0].costumes[0].name).toBe('backdrop1');
        expect(targets[1]).toMatchObject({isStage: false, blocks: {}, x: 0, y: 0});
    });

    it('serves the saved project once in place of the default project, then the default project again', async () => {
        const {helper, serveSavedProject} = setUp();
        const saved = new Uint8Array([0x50, 0x4b, 3, 4]);
        serveSavedProject(new Blob([saved]));

        expect(await loadDefaultProject(helper)).toEqual(saved);
        expect(parse(await loadDefaultProject(helper)).targets[1].name).toBe('Hippo');
    });

    it('leaves any other project to the storage\'s other helpers', () => {
        const {helper} = setUp();
        expect(helper.load(AssetType.Project, '12345', 'json')).toBeNull();
    });

    it('serves a sprite\'s costume from the app', async () => {
        const {helper} = setUp();
        const fetch = vi.fn(async () => new Response(new Uint8Array([1, 2, 3])));
        vi.stubGlobal('fetch', fetch);

        const asset = await helper.load(AssetType.ImageVector, 'b99a3a4bce03bba025d542e1c520cfca', 'svg');

        expect(fetch).toHaveBeenCalledWith(expect.stringContaining('b99a3a4bce03bba025d542e1c520cfca.svg'));
        expect(asset).toEqual(new Asset(
            AssetType.ImageVector, 'b99a3a4bce03bba025d542e1c520cfca', 'svg', new Uint8Array([1, 2, 3])
        ));
    });

    it('fails to load a costume the app couldn\'t fetch', async () => {
        const {helper} = setUp();
        vi.stubGlobal('fetch', vi.fn(async () => new Response(null, {status: 404})));

        await expect(helper.load(AssetType.ImageBitmap, '5f1c2617d087cc83d6729fba98f57cfb', 'png'))
            .rejects.toThrow('5f1c2617d087cc83d6729fba98f57cfb.png');
    });

    it('leaves any asset that isn\'t the app\'s to the storage\'s other helpers', () => {
        const {helper} = setUp();
        expect(helper.load(AssetType.ImageVector, 'bcf454acf82e4504149f7ffe07081dbc', 'svg')).toBeNull();
    });
});
