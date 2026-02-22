import { Page, expect } from "@playwright/test";

/**
 * Page object for the multi-page form wizard used in registration,
 * enrolment, and encounter flows.
 */
export class WizardPage {
  constructor(private readonly page: Page) {}

  async clickNext() {
    await this.page.click("#next");
  }

  async clickSave() {
    await this.page.click("#save");
  }

  async clickPrevious() {
    await this.page.click("#previous");
  }

  async clickNextNTimes(n: number) {
    for (let i = 0; i < n; i++) {
      await this.clickNext();
    }
  }

  async clickPreviousNTimes(n: number) {
    for (let i = 0; i < n; i++) {
      await this.clickPrevious();
    }
  }

  private toId(formElementName: string): string {
    return `#${formElementName.split(" ").join("-")}`;
  }

  /** Select a checkbox/radio option by converting spaces to hyphens in the id. */
  async selectOption(formElementName: string) {
    await this.page.check(this.toId(formElementName));
  }

  async selectOptions(...formElementNames: string[]) {
    for (const name of formElementNames) {
      await this.selectOption(name);
    }
  }

  async typeInput(formElementName: string, text: string | number) {
    await this.page.fill(this.toId(formElementName), String(text));
  }

  async clearInput(formElementName: string) {
    await this.page.fill(this.toId(formElementName), "");
  }

  async unCheckOption(formElementName: string) {
    await this.page.uncheck(this.toId(formElementName));
  }

  async unCheckOptions(...formElementNames: string[]) {
    for (const name of formElementNames) {
      await this.unCheckOption(name);
    }
  }

  async enterDate(formElementName: string, dateString: string) {
    await this.page.fill(this.toId(formElementName), dateString);
  }

  async assertPageContains(...strings: string[]) {
    for (const text of strings) {
      await expect(
        this.page.getByText(text, { exact: false }).first(),
      ).toBeVisible();
    }
  }

  async assertPageDoesNotContain(...strings: string[]) {
    for (const text of strings) {
      await expect(
        this.page.getByText(text, { exact: false }).first(),
      ).not.toBeVisible();
    }
  }

  async waitForSaveSuccess() {
    // The FormWizard shows a Snackbar message on successful save
    await this.page.waitForSelector(
      "[class*='Snackbar'], [class*='snackbar'], .MuiSnackbar-root",
      {
        timeout: 10000,
      },
    );
  }
}
