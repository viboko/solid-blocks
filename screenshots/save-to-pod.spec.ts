import path from 'node:path';
import {expect, test} from '@playwright/test';
import {centreScripts, chooseMenuItem,projectTitleField, savesToBrowser} from '../e2e/lib/app';
import {APP_URL} from '../e2e/lib/env';
import {HIPPO_WALK_SB3} from '../demo/env';

test("the Save button's panel for connecting a Pod, over the Hippo walk project", async ({page}) => {
    // Loading a project over the default one asks for confirmation.
    page.on('dialog', dialog => dialog.accept());

    await page.goto(APP_URL);
    await page.waitForFunction(() => window.editorState?.store.getState().scratchGui.vm.runtime.targets.length > 0);

    const choosingFile = page.waitForEvent('filechooser');
    await chooseMenuItem(page, 'File', 'Load from your computer');
    await (await choosingFile).setFiles(HIPPO_WALK_SB3);
    await page.waitForFunction(() =>
        window.editorState.store.getState().scratchGui.vm.runtime.getSpriteTargetByName('Hippo'));
    await expect(projectTitleField(page)).toHaveValue('hippo-walk');
    await centreScripts(page);

    await savesToBrowser(page).click();
    await page.getByRole('dialog', {name: 'Saving in this browser only'})
        .getByRole('button', {name: 'Connect my Pod'}).click();
    await expect(page.getByRole('dialog', {name: 'Connect my Pod'}).getByLabel('Your WebID')).toBeVisible();

    await page.screenshot({path: path.join(import.meta.dirname, 'output', 'save-to-pod.png')});
});
