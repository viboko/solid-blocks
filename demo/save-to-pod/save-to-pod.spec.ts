import path from 'node:path';
import {expect, test, type Page} from '@playwright/test';
import {centreScripts} from '../../e2e/lib/app';
import {APP_URL} from '../../e2e/lib/env';
import {showCard} from '../cards';
import {CSS_URL, HIPPO_WALK_SB3, outputDir} from '../env';
import {Narrator} from '../narrator';
import {installSoundRecorder, type SoundRecorderWindow} from '../sound-recorder';
import {captions} from './captions.ts';

/** This demo's folder in demo/, which names what it makes in demo/output/. */
const DEMO = path.basename(import.meta.dirname);
const OUTPUT_DIR = outputDir(DEMO);
const SUBTITLE = 'Saving to a Solid Pod';

// Test-only credentials for the demo's throwaway Solid server, which is wiped on every run.
const EMAIL = 'demo@example.com';
const PASSWORD = 'demo-password';
const POD_NAME = 'my-pod';
const WEB_ID = `${CSS_URL}/${POD_NAME}/profile/card#me`;

const FILE_MANAGER_URL = 'https://filemanager.solid-experiments.org/login';
const ZIP_VIEWER_URL = 'https://www.ezyzip.com/extract-zip-file-online.html';

const VIDEO_SIZE = {width: 1280, height: 800};

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** The parts of the editor's VM the demo reads, which the app exposes in development (see src/main.ts). */
interface DemoWindow {
    editorState: {store: {getState (): {scratchGui: {vm: {runtime: {
        getSpriteTargetByName (name: string): {
            x: number;
            getCostumes (): {name: string; assetId: string; dataFormat: string}[];
        };
    }}}}}};
}

/** Where the Hippo is across the stage. */
const getHippoX = (page: Page) => page.evaluate(() =>
    (window as unknown as DemoWindow).editorState.store.getState().scratchGui.vm.runtime.getSpriteTargetByName('Hippo').x);

/**
 * The file in the saved project that holds the Hippo's standing costume. Each asset in an .sb3 is named by the MD5 of
 * its contents, and the editor tidies each SVG as it loads it, so this is only known once the project is loaded.
 */
const getHippoCostumeFile = (page: Page) => page.evaluate(() => {
    const {runtime} = (window as unknown as DemoWindow).editorState.store.getState().scratchGui.vm;
    const costume = runtime.getSpriteTargetByName('Hippo').getCostumes().find(({name}) => name === 'standing')!;
    return `${costume.assetId}.${costume.dataFormat}`;
});

/** Opens a menu in the editor's menu bar and, after letting it be seen, chooses an item from it. */
const chooseMenuItem = async (page: Page, menu: string, item: string, pauseMs = 800) => {
    await page.getByText(menu, {exact: true}).click();
    await pause(pauseMs);
    await page.getByText(item, {exact: true}).click();
};

/** Waits for a Solid login to reach the server's consent page, where the logged-in context lands. */
const waitForConsentPage = async (page: Page) => {
    await page.waitForURL(url => url.origin === CSS_URL);
    await page.waitForLoadState('networkidle');
};

const authorise = (page: Page) => page.getByRole('button', {name: 'Authorize'}).click();

test('save a coding project to a Solid Pod and find it in a Solid app', async ({browser}, testInfo) => {
    const context = await browser.newContext({
        viewport: VIDEO_SIZE,
        recordVideo: {dir: testInfo.outputPath('video'), size: VIDEO_SIZE}
    });
    // The file manager is a public site; Chrome only lets it call the local Solid server once this is granted.
    await context.grantPermissions(['local-network-access'], {origin: new URL(FILE_MANAGER_URL).origin});
    await context.addInitScript(installSoundRecorder);
    const page = await context.newPage();
    const narrator = await Narrator.create(DEMO, captions);
    // Loading a project over the default one asks for confirmation.
    page.on('dialog', dialog => dialog.accept());

    // The splash screen, which is also the video's poster image.
    await showCard(page, 'title', SUBTITLE);
    await narrator.say('intro');
    await page.screenshot({path: path.join(OUTPUT_DIR, `${DEMO}-poster.png`)});
    await narrator.finish();
    await pause(1000);

    // 1. Create an account and a Pod on the local Community Solid Server.
    await page.goto(`${CSS_URL}/.account/`);
    await page.waitForLoadState('networkidle');
    await narrator.say('signUp');
    await pause(1500);
    await page.getByRole('link', {name: 'Sign up'}).click();
    await page.waitForURL(/register/);
    await page.waitForLoadState('networkidle');
    await page.locator('#email').pressSequentially(EMAIL, {delay: 40});
    await page.locator('#password').pressSequentially(PASSWORD, {delay: 40});
    await page.locator('#confirmPassword').pressSequentially(PASSWORD, {delay: 40});
    await pause(500);
    await page.getByRole('button', {name: 'Register'}).click();
    await page.waitForURL(/\/\.account\/account\/[^/]+\/$/);
    await page.waitForLoadState('networkidle');

    await narrator.say('createPod');
    await pause(1000);
    await page.locator('#createPod').click();
    await page.waitForURL(/\/pod\/$/);
    await page.waitForLoadState('networkidle');
    await page.locator('#name').pressSequentially(POD_NAME, {delay: 60});
    await pause(500);
    await page.getByRole('button', {name: 'Create pod'}).click();
    await expect(page.locator('#response-webId')).toHaveText(WEB_ID);
    await narrator.say('webId');
    await narrator.finish();
    await pause(1000);

    // 2. Load the project into the editor and play it.
    await page.goto(APP_URL);
    await page.waitForFunction(() => window.editorState?.store.getState().scratchGui.vm.runtime.targets.length > 0);
    await narrator.say('editor');
    await narrator.say('loadProject');
    const choosingFile = page.waitForEvent('filechooser');
    await chooseMenuItem(page, 'File', 'Load from your computer');
    await (await choosingFile).setFiles(HIPPO_WALK_SB3);
    await page.waitForFunction(() =>
        window.editorState.store.getState().scratchGui.vm.runtime.getSpriteTargetByName('Hippo'));
    await expect(page.getByPlaceholder('Project title here')).toHaveValue('hippo-walk');
    await centreScripts(page);
    const hippoStartX = await getHippoX(page);
    const hippoCostumeFile = await getHippoCostumeFile(page);
    await pause(1000);

    // The line says what the Hippo does, so it walks while the line is spoken.
    const soundStartedAt = await page.evaluate(() => (window as unknown as SoundRecorderWindow).soundRecorder.start());
    await narrator.say('run');
    await pause(1200);
    await page.getByTitle('Go').click();
    await expect.poll(() => getHippoX(page), {message: 'the Hippo to walk forward', timeout: 10000})
        .toBeGreaterThanOrEqual(hippoStartX + 100);
    await narrator.finish();
    await pause(1000);
    await narrator.saveGameSound(
        await page.evaluate(() => (window as unknown as SoundRecorderWindow).soundRecorder.stop()),
        soundStartedAt
    );

    // 3. Connect the Pod. Connecting asks for the WebID, logs in through the Solid server, and saves the project to it.
    await narrator.say('save');
    await page.getByRole('button', {name: 'Saves stay in this browser.'}).click();
    await narrator.finish();
    await pause(500);
    await page.getByRole('dialog', {name: 'Saving in this browser only'})
        .getByRole('button', {name: 'Connect my Pod'}).click();
    const connectPanel = page.getByRole('dialog', {name: 'Connect my Pod'});
    const webIdInput = connectPanel.getByLabel('Your WebID');
    await expect(webIdInput).toBeVisible();
    await narrator.say('enterWebId');
    await webIdInput.pressSequentially(WEB_ID, {delay: 30});
    await narrator.finish();
    await connectPanel.getByRole('button', {name: 'Next'}).click();

    await waitForConsentPage(page);
    await narrator.say('authoriseApp');
    await narrator.finish();
    // A moment to think, before answering the question.
    await pause(300);
    await narrator.say('authoriseAnswer');
    await narrator.finish();
    await authorise(page);

    await page.waitForURL(url => url.href.startsWith(APP_URL));
    // The editor comes back as a new page, with the workspace scrolled as it starts
    await page.waitForFunction(() =>
        window.editorState?.store.getState().scratchGui.vm.runtime.getSpriteTargetByName('Hippo'));
    await centreScripts(page);
    // The status is for screen readers; on screen, the button says Saved, with the Pod's icon beside it.
    await expect(page.locator('#save-button .ssb-status')).toHaveText('Saved to your Pod.', {timeout: 30000});
    await expect(page.getByRole('button', {name: 'Saves go to your Pod.'})).toBeVisible();
    await narrator.say('saved');
    await narrator.finish();
    await pause(1500);

    // 4. Find the saved file from a different Solid app. The line starts before the file manager loads, which takes a
    // few seconds, so the narration doesn't fall silent long enough to seem like the end of the video.
    await narrator.say('fileManager');
    await page.goto(FILE_MANAGER_URL);
    await page.waitForLoadState('networkidle');
    await page.getByRole('combobox').pressSequentially(CSS_URL, {delay: 50});
    await narrator.finish();
    await page.getByRole('button', {name: 'Continue to sign in'}).click();

    await waitForConsentPage(page);
    await narrator.say('authoriseFileManager');
    await narrator.finish();
    await authorise(page);

    await page.waitForURL(url => url.origin === new URL(FILE_MANAGER_URL).origin && !url.pathname.startsWith('/login'));
    const fileList = page.locator('main main main');
    await narrator.say('openPod');
    await narrator.finish();
    await page.getByRole('button', {name: `Folder: ${CSS_URL}/${POD_NAME}/`}).dblclick();
    await narrator.say('openContainer');
    await narrator.finish();
    await fileList.getByRole('button', {name: 'Folder: solid-blocks'}).dblclick();
    // Each project has a container of its own, named by the app, which is the only thing in solid-blocks/.
    await narrator.say('openProject');
    await narrator.finish();
    await fileList.getByRole('button', {name: /^Folder: /}).dblclick();
    await expect(fileList.getByRole('button', {name: 'File: meta.ttl'})).toBeVisible();
    await narrator.say('openFile');
    await narrator.finish();
    const savedFile = fileList.getByRole('button', {name: 'File: content.sb3'});
    await savedFile.dblclick();
    const preview = page.getByRole('dialog', {name: 'Preview'});
    await expect(preview).toContainText('application/x.scratch.sb3');
    await narrator.say('noPreview');
    await narrator.finish();
    await page.keyboard.press('Escape');
    await expect(preview).toBeHidden();

    // 5. Download it, and look inside it with an ordinary zip tool.
    await narrator.say('download');
    await savedFile.click({button: 'right'});
    await pause(800);
    const downloading = page.waitForEvent('download');
    await page.getByRole('menuitem', {name: 'Download'}).click();
    const downloadedSb3 = testInfo.outputPath('content.sb3');
    await (await downloading).saveAs(downloadedSb3);
    await narrator.finish();

    // The zip tool unzips in the browser. Its ads, analytics and cookie-consent dialog come from other hosts; blocking
    // them keeps the recording clean and sends nothing about the demo to ad networks.
    await page.route(
        // Only web addresses, so the end card, a local file, still loads.
        url => url.protocol.startsWith('http') &&
            !/(^|\.)(ezyzip\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(url.hostname),
        route => route.abort()
    );
    await page.goto(ZIP_VIEWER_URL);
    await page.waitForLoadState('domcontentloaded');
    await narrator.say('zipViewer');
    await narrator.finish();
    const choosingZip = page.waitForEvent('filechooser');
    await page.locator('label[for=extractFile]').click();
    await (await choosingZip).setFiles(downloadedSb3);
    await expect(page.getByText('project.json')).toBeVisible();
    await narrator.say('zipContents');
    await narrator.finish();

    await page.getByRole('button', {name: 'Preview project.json'}).click();
    await expect(page.locator('.text-preview')).toContainText('"motion_movesteps"');
    await narrator.say('projectJson');
    await narrator.finish();
    await page.keyboard.press('Escape');

    await page.getByRole('button', {name: `Preview ${hippoCostumeFile}`}).click();
    await narrator.say('costume');
    await narrator.finish();
    await pause(1000);
    await page.keyboard.press('Escape');

    await narrator.say('closing');
    await narrator.finish();
    await pause(1000);

    // The end card.
    await showCard(page, 'end', SUBTITLE);
    await pause(5000);

    await narrator.saveTimeline();
    await context.close();
    await page.video()!.saveAs(path.join(OUTPUT_DIR, `${DEMO}.webm`));
});
