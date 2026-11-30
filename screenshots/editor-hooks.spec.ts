import {mkdirSync} from 'node:fs';
import path from 'node:path';
import {expect, type Page, test} from '@playwright/test';
import {
    centreScripts,
    editProject,
    loadHippoWalk,
    saveButton,
    savesToBrowser,
    waitForEditor
} from '../e2e/lib/app';
import {APP_URL, HIPPO_WALK_SB3} from '../e2e/lib/env';

/*
 * The pictures for the blog post on the fork's hooks into Scratch's editor. Each test writes PNGs to
 * `output/editor-hooks/`; `just screenshots` turns them into the WebP images and GIFs the post uses.
 */

const OUTPUT = path.join(import.meta.dirname, 'output', 'editor-hooks');
mkdirSync(OUTPUT, {recursive: true});
const out = (name: string) => path.join(OUTPUT, name);

/** Waits until every image in the open library that's in view has loaded, since they load lazily. */
const libraryImagesLoaded = (page: Page) => page.waitForFunction(() => {
    const inView = [...document.querySelectorAll<HTMLImageElement>('[role="dialog"] img')].filter(image => {
        const box = image.getBoundingClientRect();
        return box.bottom > 0 && box.top < window.innerHeight;
    });
    return inView.length > 0 && inView.every(image => image.complete && image.naturalWidth > 0);
}, undefined, {timeout: 30000});

/** The box of the first element matching `selector`, grown by `margin` on each side. */
const around = async (page: Page, selector: string, margin = 8) => {
    const box = await page.locator(selector).first().boundingBox();
    if (!box) throw new Error(`Nothing on the page matches ${selector}`);
    return {x: Math.max(0, box.x - margin), y: Math.max(0, box.y - margin),
        width: box.width + 2 * margin, height: box.height + 2 * margin};
};

test.beforeEach(async ({page}) => {
    // Loading a project over the default one asks for confirmation.
    page.on('dialog', dialog => dialog.accept());
    await page.goto(APP_URL);
    await waitForEditor(page);
});

test('the editor in its own colours', async ({page}) => {
    await loadHippoWalk(page);
    await centreScripts(page);
    await page.mouse.move(0, 799);
    await page.screenshot({path: out('editor.png'), animations: 'disabled'});
});

test('the backdrop library, in the same colours', async ({page}) => {
    await page.getByRole('button', {name: 'Choose a Backdrop'}).first().click();
    await expect(page.getByRole('dialog', {name: 'Choose a Backdrop'})).toBeVisible();
    await libraryImagesLoaded(page);
    await page.mouse.move(0, 799);
    await page.screenshot({path: out('backdrops.png'), animations: 'disabled'});
});

test('the Solid Blocks icon in the menu bar', async ({page}) => {
    const bar = await around(page, '[class*="menu-bar_menu-bar_"]', 0);
    await page.screenshot({path: out('logo.png'), clip: {x: 0, y: 0, width: 360, height: bar.height}});
});

test('the sprite library, with the Hippo sprites', async ({page}) => {
    await page.getByRole('button', {name: 'Choose a Sprite'}).first().click();
    const hippo = page.getByRole('button', {name: 'Hippo', exact: true});
    await expect(hippo).toBeVisible();
    await hippo.evaluate(element => element.scrollIntoView({block: 'center'}));
    await libraryImagesLoaded(page);
    await page.mouse.move(0, 799);
    await page.screenshot({path: out('library.png'), animations: 'disabled'});
});

test('the loading screen with a message', async ({page}) => {
    // Hold the project back for a while, so the loading screen stays up
    await page.evaluate(() => {
        const vm = window.editorState.store.getState().scratchGui.vm;
        const load = vm.loadProject.bind(vm);
        vm.loadProject = (...args: Parameters<typeof load>) =>
            new Promise(resolve => setTimeout(() => resolve(load(...args)), 15000));
    });
    const choosingFile = page.waitForEvent('filechooser');
    await page.getByText('File', {exact: true}).click();
    await page.getByText('Load from your computer', {exact: true}).click();
    await (await choosingFile).setFiles(HIPPO_WALK_SB3);
    await expect(page.locator('[class*="loader_message-container-outer"]').first()).toBeVisible();
    // Let the first message slide in
    await page.waitForTimeout(1500);
    await page.screenshot({path: out('loading.png')});
});

test('File > Save now', async ({page}) => {
    await loadHippoWalk(page);
    await centreScripts(page);
    await page.getByText('File', {exact: true}).click();
    const item = page.getByText('Save now', {exact: true});
    await item.hover();
    const menu = (await item.locator('xpath=ancestor::ul[1]').boundingBox())!;
    await page.screenshot({path: out('save-now.png'),
        clip: {x: 0, y: 0, width: menu.x + menu.width + 160, height: menu.y + menu.height + 24}});
});

test("the Save button, with its panel for connecting a Pod", async ({page}) => {
    await loadHippoWalk(page);
    await savesToBrowser(page).click();
    await page.getByRole('dialog', {name: 'Saving in this browser only'})
        .getByRole('button', {name: 'Connect my Pod'}).click();
    const panel = page.getByRole('dialog', {name: 'Connect my Pod'});
    await expect(panel.getByLabel('Your WebID')).toBeVisible();
    const box = (await panel.boundingBox())!;
    const left = Math.max(0, box.x - 120);
    await page.screenshot({path: out('save-button-panel.png'),
        clip: {x: left, y: 0, width: 1280 - left, height: box.y + box.height + 24}});
});

test('the Save button, between saved and unsaved changes', async ({page}) => {
    await loadHippoWalk(page);
    await saveButton(page).click();
    await expect(saveButton(page)).toHaveAccessibleName('Saved');
    const button = await around(page, '#save-button', 12);
    const bar = await around(page, '[class*="menu-bar_menu-bar_"]', 0);
    const clip = {x: button.x, y: bar.y, width: button.width, height: bar.height};
    // Away from the button, and long enough for its hover to fade, so both pictures show it at rest
    await page.mouse.move(0, 799);
    await page.waitForTimeout(1000);
    await page.screenshot({path: out('save-state-1.png'), clip, animations: 'disabled'});
    await editProject(page);
    await expect(saveButton(page)).toHaveAccessibleName('Save');
    await page.waitForTimeout(1000);
    await page.screenshot({path: out('save-state-2.png'), clip, animations: 'disabled'});
});
