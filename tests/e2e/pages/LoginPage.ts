import { Page } from "@playwright/test";

/**
 * Page object for the Avni login page.
 * Credentials default to the form-wizard org used by existing Cypress tests.
 */
export class LoginPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto("/#/home");
  }

  async login(username: string, password: string) {
    await this.goto();
    await this.page.fill("#username", username);
    await this.page.fill("#password", password);
    await this.page.click(".MuiButtonBase-root");
    // Wait for the app home page to load after login
    await this.page.waitForURL(/\/#\/app/, { timeout: 15000 });
  }
}
