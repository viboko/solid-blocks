import {readdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import {expect, test, type Page} from '@playwright/test';
import {checkWorkDescription} from '@viboko/solid-accord-vocabulary/check';
import {
    chooseMenuItem,
    connectPod,
    costumesOf,
    editProject,
    hasSprite,
    isShowingHippoWalk,
    loadHippoWalk,
    loadWithPodConnected,
    projectTitleField,
    saveButton,
    saveStatus,
    savesToBrowser,
    savesToPod,
    waitForEditor
} from '../lib/app';
import {APP_URL, CSS_DATA, CSS_URL} from '../lib/env';
import {POD_NAME, WEB_ID, authorise, refuseToAuthorise, signUpAndCreatePod} from '../lib/solid-server';

const CONTAINER = 'solid-blocks';

/**
 * Reads a file the Pod holds, such as `<uuid>/content.sb3` in the app's container, straight from the server's storage
 * on disk, which is quicker than an authenticated request. The file backend may add a suffix recording the file's
 * media type, so this matches on the name's start.
 */
const readFromPod = async (filePath: string) => {
    const dir = path.join(CSS_DATA, POD_NAME, CONTAINER, path.dirname(filePath));
    const fileName = path.basename(filePath);
    const stored = (await readdir(dir)).find(name => name === fileName || name.startsWith(`${fileName}$`));
    if (!stored) throw new Error(`readFromPod: no ${fileName} in ${dir}`);
    return readFile(path.join(dir, stored));
};

/** The projects in the Pod: the containers in the app's container, each named by the UUID core gave it. */
const projectsInPod = async () => {
    try {
        return (await readdir(path.join(CSS_DATA, POD_NAME, CONTAINER), {withFileTypes: true}))
            .filter(entry => entry.isDirectory()).map(entry => entry.name);
    } catch {
        return [];
    }
};

// An .sb3 is a zip, which starts "PK\x03\x04".
const isZip = (bytes: Buffer) => bytes.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]));

/**
 * Fires the event a browser fires before leaving the page, and returns whether the page asked it to ask the user.
 * Playwright's own navigations skip that check, so the test fires it directly. The editor's own check is
 * `window.onbeforeunload`, which asks by returning true.
 */
const wouldAskBeforeLeaving = (page: Page) => page.evaluate(() => {
    const event = new Event('beforeunload', {cancelable: true}) as BeforeUnloadEvent;
    const asked = (window.onbeforeunload as ((event: Event) => unknown) | null)?.(event);
    window.dispatchEvent(event);
    return Boolean(asked) || event.defaultPrevented;
});

/** Waits for the Save button to say the project is in the Pod, and gives back the UUID of the one project there. */
const expectSavedToPod = async (page: Page) => {
    await expect(saveStatus(page)).toHaveText('Saved to your Pod.', {timeout: 30000});
    const projects = await projectsInPod();
    expect(projects).toHaveLength(1);
    return projects[0];
};

test('saves a project in the browser, then to a Solid Pod once one is connected, and starts again on disconnecting', async ({
    page
}) => {
    // Loading a project over the default one asks for confirmation. Asking whether to leave the page is recorded, since
    // leaving to log in shouldn't ask: the project is kept in the browser first.
    const leavePrompts: string[] = [];
    page.on('dialog', dialog => {
        if (dialog.type() === 'beforeunload') leavePrompts.push(page.url());
        void dialog.accept();
    });
    let project = '';

    await test.step('sign up and create a Pod', async () => {
        await signUpAndCreatePod(page);
    });

    await test.step('the editor starts with the Hippo, and Save keeps a project in the browser', async () => {
        await page.goto(APP_URL);
        await waitForEditor(page);
        // The Hippo without its satchel, which is a sprite of its own in the library
        expect(await costumesOf(page, 'Hippo')).toEqual(['standing', 'walking1', 'walking2']);
        // The sprite menu's main button: the others in it only show on hovering over it
        await page.locator('button[aria-label="Choose a Sprite"]:not([tabindex="-1"])').click();
        const library = page.getByRole('dialog', {name: 'Choose a Sprite'});
        await library.getByText('Animals', {exact: true}).click();
        await expect(library.getByText('Hippo', {exact: true})).toBeVisible();
        await expect(library.getByText('Hippo with satchel', {exact: true})).toBeVisible();
        await library.getByText('Back', {exact: true}).click();
        await expect(library).toBeHidden();
        // The app's own backdrop, in the backdrop library
        await page.locator('button[aria-label="Choose a Backdrop"]:not([tabindex="-1"])').click();
        const backdrops = page.getByRole('dialog', {name: 'Choose a Backdrop'});
        await backdrops.getByText('Outdoors', {exact: true}).click();
        await expect(backdrops.getByText('Pond', {exact: true})).toBeVisible();
        await backdrops.getByText('Back', {exact: true}).click();
        await expect(backdrops).toBeHidden();
        await expect(savesToBrowser(page)).toBeVisible();

        await loadHippoWalk(page);
        await saveButton(page).click();
        await expect(saveStatus(page)).toHaveText('Saved in this browser.');
        expect(await wouldAskBeforeLeaving(page), 'saved, so leaving should not ask').toBe(false);
    });

    await test.step('the project is back in the editor after a reload', async () => {
        await page.reload();
        await waitForEditor(page);
        await expect(projectTitleField(page)).toHaveValue('hippo-walk');
        await expect.poll(() => isShowingHippoWalk(page)).toBe(true);
        await expect(saveStatus(page)).toHaveText('Saved in this browser.');
    });

    await test.step('File > Save now saves the same way, once the project has changed', async () => {
        await editProject(page);
        await expect(saveStatus(page)).toContainText('Unsaved changes.');
        expect(await wouldAskBeforeLeaving(page), 'unsaved changes, so leaving should ask').toBe(true);
        await chooseMenuItem(page, 'File', 'Save now');
        await expect(saveStatus(page)).toHaveText('Saved in this browser.');
        expect(await wouldAskBeforeLeaving(page), 'saved, so leaving should not ask').toBe(false);
    });

    await test.step('refusing the login at the provider offers the WebID again, saying why', async () => {
        await connectPod(page, WEB_ID);
        await refuseToAuthorise(page);
        await page.waitForURL(url => url.href.startsWith(APP_URL));
        await waitForEditor(page);
        const panel = page.getByRole('dialog', {name: 'Connect my Pod'});
        await expect(panel).toContainText('The login wasn’t finished.', {timeout: 30000});
        await expect(panel.getByLabel('Your WebID')).toHaveValue(WEB_ID);
        await expect(projectTitleField(page)).toHaveValue('hippo-walk');
        await page.keyboard.press('Escape');
        expect(await projectsInPod()).toEqual([]);
    });

    await test.step('connecting a Pod logs in, and writes the project to it, with no Save needed', async () => {
        await editProject(page);
        await connectPod(page, WEB_ID);
        await authorise(page);
        expect(leavePrompts, 'leaving to log in asked whether to leave').toEqual([]);
        await page.waitForURL(url => url.href.startsWith(APP_URL));
        await waitForEditor(page);

        project = await expectSavedToPod(page);
        await expect(savesToPod(page)).toBeVisible();
        await expect(projectTitleField(page)).toHaveValue('hippo-walk');
        expect(await isShowingHippoWalk(page)).toBe(true);
        expect(isZip(await readFromPod(`${project}/content.sb3`))).toBe(true);
        const description = (await readFromPod(`${project}/meta.ttl`)).toString();
        expect(description).toContain('schema:name "hippo-walk"');
        // It's a Scratch project, so other apps can find it: source code in Scratch, in Wikidata's terms
        expect(description).toContain('schema:programmingLanguage <http://www.wikidata.org/entity/Q275131>');
        // And it says everything any app needs to list it, in the shape Solid Accord's works meet
        const workUrl = `${CSS_URL}/${POD_NAME}/${CONTAINER}/${project}/`;
        expect(await checkWorkDescription(description, workUrl)).toEqual({conforms: true, problems: []});
    });

    await test.step('a later save, from Ctrl/Cmd+S, replaces the same project in the Pod without logging in', async () => {
        await projectTitleField(page).fill('second save');
        await projectTitleField(page).press('Enter');
        await editProject(page);
        await page.keyboard.press('ControlOrMeta+s');

        expect(await expectSavedToPod(page)).toBe(project);
        expect(page.url().startsWith(APP_URL)).toBe(true);
        expect((await readFromPod(`${project}/meta.ttl`)).toString()).toContain('schema:name "second save"');
        expect(await wouldAskBeforeLeaving(page), 'saved, so leaving should not ask').toBe(false);
    });

    await test.step('after a reload, the project is back and shown as saved to the Pod', async () => {
        await loadWithPodConnected(page, () => page.reload());
        await expect(savesToPod(page)).toBeVisible({timeout: 30000});
        await expect(page.getByRole('button', {name: 'Saved'})).toBeVisible({timeout: 30000});
        await expect(projectTitleField(page)).toHaveValue('second save', {timeout: 30000});
    });

    await test.step('disconnecting goes back to saving in the browser, with a new project in the editor', async () => {
        await savesToPod(page).click();
        const podPanel = page.getByRole('dialog', {name: 'Saving to your Pod'});
        await podPanel.getByRole('button', {name: 'More'}).click();
        await podPanel.getByRole('menuitem', {name: 'Disconnect this Pod'}).click();
        await expect(savesToBrowser(page)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect.poll(() => hasSprite(page, 'Hippo')).toBe(true);
        expect(await isShowingHippoWalk(page)).toBe(false);

        await page.reload();
        await waitForEditor(page);
        expect(await hasSprite(page, 'Hippo')).toBe(true);
        await expect(savesToBrowser(page)).toBeVisible();
        // What was saved stays in the Pod.
        expect(await projectsInPod()).toEqual([project]);
    });
});
