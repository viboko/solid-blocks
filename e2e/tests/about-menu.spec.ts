import {expect, test} from '@playwright/test';
import {waitForEditor} from '../lib/app';
import {APP_URL} from '../lib/env';

// The AGPL asks that the app offers its source to anyone using it, so the About menu must link to it.
test('the About menu opens the project\'s website, the source code and the licence in new tabs', async ({context, page}) => {
    // The pages themselves aren't needed, and the repo may not be public yet, so the test answers for them
    await context.route('https://github.com/**', route => route.fulfill({body: 'GitHub'}));
    await context.route('https://satchel.viboko.dev/**', route => route.fulfill({body: 'Satchel'}));
    await page.goto(APP_URL);
    await waitForEditor(page);

    const opens = async (item: string) => {
        await page.getByRole('button', {name: 'About menu'}).click();
        const [tab] = await Promise.all([context.waitForEvent('page'), page.getByText(item, {exact: true}).click()]);
        await tab.waitForLoadState();
        const url = tab.url();
        await tab.close();
        return url;
    };

    expect(await opens('About')).toBe('https://satchel.viboko.dev/');
    expect(await opens('Source code')).toBe('https://github.com/viboko/solid-blocks');
    expect(await opens('Licence')).toBe('https://github.com/viboko/solid-blocks/blob/main/LICENSE');
});
