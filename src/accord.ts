/**
 * How the app sets up Solid Accord's client, `@viboko/solid-accord-browser`, which does all the Solid work. `main.ts`
 * gives `IDENTITY` and `CLIENT_OPTIONS` to its `createClient`, and `vite.config.ts` gives the same `IDENTITY` to core's Vite plugin,
 * which serves the Client ID Document, so the two can't disagree. This file imports nothing else from the app.
 */

import type {ClientIdentity, ClientOptions} from '@viboko/solid-accord-browser';

/**
 * How the app identifies itself to a Solid provider: by name. After logging in, the provider sends the user back to the
 * app's root, the page the editor is on.
 */
export const IDENTITY: ClientIdentity = {clientName: 'Solid Blocks'};

/** How core is set up for the app, besides its identity: chiefly, where its work is saved. */
export const CLIENT_OPTIONS: ClientOptions = {
    // The project is kept in the browser, and once a Pod is connected, in a solid-blocks/ container at its root, as
    // content.sb3 in a container of its own.
    containerName: 'solid-blocks',
    fileExtension: 'sb3',
    contentType: 'application/x.scratch.sb3',
    // What a project is, so that other apps can find it: source code in the programming language Scratch, which is
    // Wikidata's concept, one any app can match.
    workKind: {
        type: 'https://schema.org/SoftwareSourceCode',
        properties: {'https://schema.org/programmingLanguage': 'http://www.wikidata.org/entity/Q275131'} // Scratch
    }
};
