import {describe, expect, it} from 'vitest';
import {CLIENT_OPTIONS, IDENTITY} from './accord';

describe('IDENTITY', () => {
    it('names the app to a Solid provider as Solid Blocks', () => {
        expect(IDENTITY.clientName).toBe('Solid Blocks');
    });
});

describe('CLIENT_OPTIONS', () => {
    it('saves a project as an .sb3 in a solid-blocks container', () => {
        expect(CLIENT_OPTIONS).toMatchObject({
            containerName: 'solid-blocks',
            fileExtension: 'sb3',
            contentType: 'application/x.scratch.sb3'
        });
    });

    it('describes a project as source code in Scratch, by Wikidata\'s concept, so other apps can find it', () => {
        expect(CLIENT_OPTIONS.workKind).toEqual({
            type: 'https://schema.org/SoftwareSourceCode',
            properties: {'https://schema.org/programmingLanguage': 'http://www.wikidata.org/entity/Q275131'}
        });
    });
});
