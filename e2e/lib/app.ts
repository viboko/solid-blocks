import {expect, type Page} from '@playwright/test';
import {HIPPO_WALK_SB3} from './env';

interface Target {
    getName (): string;
    getCostumes (): {name: string}[];
    blocks: {getScripts (): string[]};
}

declare global {
    interface Window {
        // Exposed by the app in development (see src/main.ts)
        editorState: {
            store: {
                getState (): {
                    scratchGui: {
                        projectState: {loadingState: string};
                        vm: {
                            runtime: {
                                targets: Target[];
                                getSpriteTargetByName (name: string): Target | undefined;
                                emitProjectChanged (): void;
                            };
                            loadProject (...args: unknown[]): Promise<unknown>;
                        };
                    };
                };
            };
        };
    }
}

/** Waits until the editor is showing a project. */
export const waitForEditor = async (page: Page) => {
    await page.waitForFunction(() => window.editorState?.store.getState().scratchGui.vm.runtime.targets.length > 0);
};

/**
 * Loads the app with a Pod connected, with `load`, and waits until it has restored the Solid session. Restoring it
 * sends the page to the Solid server and straight back, with a `code` in the address, so the page loads twice. Until
 * then the Save button already says it saves to the Pod, but anything clicked is lost with the first page.
 */
export const loadWithPodConnected = async (page: Page, load: () => Promise<unknown>) => {
    // Waiting from before the load, as the first page can leave before a wait set up after it would start
    const returned = page.waitForURL(url => url.searchParams.has('code'), {timeout: 30000});
    await load();
    await returned;
    await page.waitForURL(url => !url.searchParams.has('code'), {timeout: 30000});
    await waitForEditor(page);
};

export const hasSprite = (page: Page, name: string) => page.evaluate(
    spriteName => Boolean(window.editorState.store.getState().scratchGui.vm.runtime.getSpriteTargetByName(spriteName)),
    name
);

/**
 * Whether the editor is showing the Hippo walk project. The default project has a Hippo too, but without its script.
 */
export const isShowingHippoWalk = (page: Page) => page.evaluate(() => {
    const hippo = window.editorState.store.getState().scratchGui.vm.runtime.getSpriteTargetByName('Hippo');
    return Boolean(hippo && hippo.blocks.getScripts().length > 0);
});

/** The names of the costumes of the sprite called `name`. */
export const costumesOf = (page: Page, name: string) => page.evaluate(
    spriteName => window.editorState.store.getState().scratchGui.vm.runtime.getSpriteTargetByName(spriteName)!
        .getCostumes().map(costume => costume.name),
    name
);

export const projectTitleField = (page: Page) => page.getByPlaceholder('Project title here');

/** The line the Save button keeps for screen readers, which says where saves go and how the last one went. */
export const saveStatus = (page: Page) => page.locator('#save-button .ssb-status');

/** The Save button's left half. Its name says its state, so it's Save or Saved. */
export const saveButton = (page: Page) => page.getByRole('button', {name: /^Saved?$/});

/** The Save button's right half, while saves stay in the browser. */
export const savesToBrowser = (page: Page) => page.getByRole('button', {name: 'Saves stay in this browser.'});

/** The Save button's right half, once a Pod is connected. */
export const savesToPod = (page: Page) => page.getByRole('button', {name: 'Saves go to your Pod.'});

/** Opens the Save button's panel, asks to connect a Pod, and gives `webId`. @returns the panel. */
export const connectPod = async (page: Page, webId: string) => {
    await savesToBrowser(page).click();
    await page.getByRole('dialog', {name: 'Saving in this browser only'})
        .getByRole('button', {name: 'Connect my Pod'}).click();
    const panel = page.getByRole('dialog', {name: 'Connect my Pod'});
    await panel.getByLabel('Your WebID').fill(webId);
    await panel.getByRole('button', {name: 'Next'}).click();
    return panel;
};

/** Changes the project as an edit in the editor would, which marks it as having unsaved changes. */
export const editProject = (page: Page) => page.evaluate(() => {
    window.editorState.store.getState().scratchGui.vm.runtime.emitProjectChanged();
});

/** Opens a menu in the editor's menu bar, such as `File`, and chooses an item from it, such as `Save now`. */
export const chooseMenuItem = async (page: Page, menu: string, item: string) => {
    await page.getByText(menu, {exact: true}).click();
    await page.getByText(item, {exact: true}).click();
};

/**
 * Drags the Code tab's workspace, as a person would, so that the sprite's scripts sit in the middle of the part of it
 * that shows, between the blocks palette and the scrollbars. The editor doesn't expose the workspace, so there's no
 * call that scrolls it.
 */
export const centreScripts = async (page: Page) => {
    const box = (selector: string) => page.locator(selector).first().boundingBox().then(found => {
        if (!found) throw new Error(`Nothing on the page matches ${selector}`);
        return found;
    });
    // Loading a project draws its scripts a moment after the sprite exists
    await expect(page.locator('.blocklySvg > .blocklyWorkspace > .blocklyBlockCanvas > g').first()).toBeVisible();
    const workspace = await box('.injectionDiv > .blocklySvg');
    const palette = await box('.blocklyFlyout');
    const scripts = await box('.blocklySvg > .blocklyWorkspace > .blocklyBlockCanvas');
    const left = palette.x + palette.width;
    const right = workspace.x + workspace.width;
    const top = workspace.y;
    const bottom = workspace.y + workspace.height;

    const dx = Math.round((left + right) / 2 - (scripts.x + scripts.width / 2));
    const dy = Math.round((top + bottom) / 2 - (scripts.y + scripts.height / 2));
    // An empty spot near a corner of the workspace, chosen so that the drag stays inside it
    const startX = dx >= 0 ? left + 40 : right - 40;
    const startY = dy >= 0 ? top + 40 : bottom - 40;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + dx, startY + dy, {steps: 10});
    await page.mouse.up();
};

/**
 * Loads `assets/hippo-walk.sb3` with File \> Load from your computer. Loading over the default project asks for
 * confirmation, so the page must accept dialogs.
 */
export const loadHippoWalk = async (page: Page) => {
    const choosingFile = page.waitForEvent('filechooser');
    await chooseMenuItem(page, 'File', 'Load from your computer');
    await (await choosingFile).setFiles(HIPPO_WALK_SB3);
    await expect.poll(() => isShowingHippoWalk(page)).toBe(true);
    await expect(projectTitleField(page)).toHaveValue('hippo-walk');
};
