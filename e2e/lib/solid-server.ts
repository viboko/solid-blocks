import {expect, type Page} from '@playwright/test';
import {CSS_URL} from './env';

// Test-only credentials for the throwaway local Community Solid Server, which is wiped on every run.
export const EMAIL = 'demo@example.com';
export const PASSWORD = 'demo-password';
export const POD_NAME = 'my-pod';
export const WEB_ID = `${CSS_URL}/${POD_NAME}/profile/card#me`;

/**
 * Signs up on the local Community Solid Server and creates a Pod, through its account pages. The browser context
 * stays logged in to the server afterwards, so a later Solid login only asks the user to authorise the app.
 */
export const signUpAndCreatePod = async (page: Page) => {
    await page.goto(`${CSS_URL}/.account/`);
    await page.waitForLoadState('networkidle');
    await page.getByRole('link', {name: 'Sign up'}).click();
    await page.waitForURL(/register/);
    await page.waitForLoadState('networkidle');
    await page.locator('#email').fill(EMAIL);
    await page.locator('#password').fill(PASSWORD);
    await page.locator('#confirmPassword').fill(PASSWORD);
    await page.getByRole('button', {name: 'Register'}).click();
    await page.waitForURL(/\/\.account\/account\/[^/]+\/$/);
    await page.waitForLoadState('networkidle');

    await page.locator('#createPod').click();
    await page.waitForURL(/\/pod\/$/);
    await page.waitForLoadState('networkidle');
    await page.locator('#name').fill(POD_NAME);
    await page.getByRole('button', {name: 'Create pod'}).click();
    await expect(page.locator('#response-webId')).toHaveText(WEB_ID);
};

/**
 * Waits for a Solid login to reach the server's consent page, then lets the app use the Pod. The context is already
 * logged in to the server (see `signUpAndCreatePod`), so the consent page is where the login lands.
 */
export const authorise = async (page: Page) => {
    await page.waitForURL(url => url.origin === CSS_URL);
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', {name: 'Authorize'}).click();
};

/** Waits for a Solid login to reach the server's consent page, like `authorise`, then refuses it. */
export const refuseToAuthorise = async (page: Page) => {
    await page.waitForURL(url => url.origin === CSS_URL);
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', {name: 'Cancel'}).click();
};
