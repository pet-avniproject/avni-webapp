import { Page } from "@playwright/test";

/**
 * Page object for the Avni subject dashboard and related navigation actions.
 */
export class DashboardPage {
  constructor(private readonly page: Page) {}

  /**
   * Navigate to the data entry home (/app) and click on the subject matching
   * the given name in the search results list.
   */
  async openDashboard(subjectName: string) {
    await this.page.goto("/#/app");
    await this.page.click(`[value="${subjectName}"] > a`);
    await this.page.waitForURL(/\/#\/app\/subject/, { timeout: 10000 });
  }

  /**
   * Open the subject dashboard and navigate to the Edit Profile form.
   */
  async editProfile(subjectName: string) {
    await this.openDashboard(subjectName);
    // The profile tab uses an icon with id="profile-tab" inside the Tab component
    await this.page.click("#profile-tab");
    // The accordion labelled "Registration Details" has id="profile-detail"
    await this.page.click("#profile-detail");
    await this.page.click("#edit-profile");
    // Allow the form to load
    await this.page.waitForTimeout(1000);
  }

  async enrolInProgram(subjectName: string, programName: string) {
    await this.openDashboard(subjectName);
    await this.page.click("#Enrol-in-Program");
    await this.page.selectOption(
      "#selected_program-native-helper",
      programName,
    );
    await this.page.click("#save-required-dialog-button");
  }

  /** Click the Register button in the AppBar and select the given subject type. */
  async clickRegisterAndSelectSubjectType(subjectTypeName: string) {
    await this.page.click("button:has-text('Register')");
    await this.page.click(`text=${subjectTypeName}`);
    await this.page.waitForURL(/\/#\/app\/register/, { timeout: 10000 });
  }
}
