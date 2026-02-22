import { test, expect, Page } from "@playwright/test";
import { LoginPage } from "./pages/LoginPage";
import { WizardPage } from "./pages/WizardPage";
import { DashboardPage } from "./pages/DashboardPage";

// ---------------------------------------------------------------------------
// Credentials / test data – mirror the values used by the Cypress suite
// ---------------------------------------------------------------------------
const USERNAME = "admin@form_scenarios";
const PASSWORD = "password";

// Subject names expected to already exist in the form-wizard org
const INDIVIDUAL_SUBJECT = "Test Person";
const GROUP_SUBJECT = "Test Group";
const EMPTY_INDIVIDUAL_SUBJECT = "empty Test";
const EMPTY_GROUP_SUBJECT = "Empty Group";

// Subject types configured in the form-wizard org
const INDIVIDUAL_SUBJECT_TYPE = "Individual";
const GROUP_SUBJECT_TYPE = "Group";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Log in and clear all modifier checkboxes on the individual subject's
 * registration form so every test starts from a clean state.
 */
async function setupIndividualTest(page: Page) {
  const loginPage = new LoginPage(page);
  const wizardPage = new WizardPage(page);
  const dashboardPage = new DashboardPage(page);

  await loginPage.login(USERNAME, PASSWORD);
  await dashboardPage.editProfile(INDIVIDUAL_SUBJECT);
  // Move past the first (basic-details) page to the modifier page
  await wizardPage.clickNext();
  // Uncheck all modifier options
  const checkboxes = page.locator(":checkbox");
  const count = await checkboxes.count();
  for (let i = 0; i < count; i++) {
    await checkboxes.nth(i).uncheck();
  }
  // Navigate through all FEG pages and save
  await wizardPage.clickNextNTimes(4);
  await wizardPage.clickSave();
}

/**
 * Log in and clear all modifier checkboxes on the group subject's
 * registration form so every test starts from a clean state.
 */
async function setupGroupTest(page: Page) {
  const loginPage = new LoginPage(page);
  const wizardPage = new WizardPage(page);
  const dashboardPage = new DashboardPage(page);

  await loginPage.login(USERNAME, PASSWORD);
  await dashboardPage.editProfile(GROUP_SUBJECT);
  await wizardPage.unCheckOptions(
    "Hide first FEG",
    "Hide last FEG",
    "Hide second FEG",
    "Hide first FE of first FEG",
    "Hide last FE of last FEG",
    "Hide all FEs in first FEG",
    "Hide last FE of first FEG",
    "Hide first FE of second FEG",
    "Hide last FE of second FEG",
    "Hide first FE of last FEG",
  );
  await wizardPage.clickNextNTimes(4);
  await wizardPage.clickSave();
}

// ---------------------------------------------------------------------------
// TS-REG-001 – Register a New Individual Subject – Happy Path
// ---------------------------------------------------------------------------
test.describe("TS-REG-001: Register a New Individual Subject – Happy Path", () => {
  test("registers a new individual subject successfully", async ({ page }) => {
    const loginPage = new LoginPage(page);
    const wizardPage = new WizardPage(page);
    const dashboardPage = new DashboardPage(page);

    await loginPage.login(USERNAME, PASSWORD);

    // Click Register and select the individual subject type
    await dashboardPage.clickRegisterAndSelectSubjectType(
      INDIVIDUAL_SUBJECT_TYPE,
    );

    // Fill in the basic details on the first form page
    await page.fill("#firstName", "Jane");
    await page.fill("#lastName", "Doe");

    // Enter date of birth (adjust selector if the DOB widget uses a different input)
    const dobInput = page
      .locator("input[placeholder*='DD'], input[name*='dob'], #dateOfBirth")
      .first();
    await dobInput.fill("01-01-1990");

    // Select gender – the first available radio/checkbox option
    await page
      .locator("input[type='radio'], input[type='checkbox']")
      .first()
      .check();

    // Click Next to proceed through form pages to the Summary page
    await wizardPage.clickNext();
    // Navigate through any additional FEG pages
    while (
      !(await page
        .getByText("Summary & Recommendations", { exact: false })
        .isVisible())
    ) {
      await wizardPage.clickNext();
    }

    // Verify Summary & Recommendations page
    await wizardPage.assertPageContains("Summary & Recommendations");

    // Save the registration
    await wizardPage.clickSave();

    // Wait for success – either a Snackbar notification or redirect to the dashboard
    await Promise.race([
      wizardPage.waitForSaveSuccess(),
      page.waitForURL(/\/#\/app\/subject/, { timeout: 10000 }),
    ]);
  });
});

// ---------------------------------------------------------------------------
// TS-REG-002 – Register Individual – Required Field Validation (First Name Empty)
// ---------------------------------------------------------------------------
test.describe("TS-REG-002: Register Individual – Required Field Validation (First Name Empty)", () => {
  test("shows validation error when first name is cleared", async ({
    page,
  }) => {
    const loginPage = new LoginPage(page);
    const wizardPage = new WizardPage(page);
    const dashboardPage = new DashboardPage(page);

    await loginPage.login(USERNAME, PASSWORD);
    await dashboardPage.editProfile(INDIVIDUAL_SUBJECT);

    // Clear the firstName field and attempt to proceed
    await wizardPage.clearInput("firstName");
    await wizardPage.clickNext();

    // Validation error should appear and the form must not advance
    await wizardPage.assertPageContains("There is no value specified");
    // The page title "Register Person" (or the translated equivalent) remains visible
    await wizardPage.assertPageContains("Register");
  });
});

// ---------------------------------------------------------------------------
// TS-REG-003 – Register Individual – Navigate Forward and Backward
// ---------------------------------------------------------------------------
test.describe("TS-REG-003: Register Individual – Navigate Forward and Backward", () => {
  test("preserves data when navigating between form pages", async ({
    page,
  }) => {
    await setupIndividualTest(page);

    const wizardPage = new WizardPage(page);
    const dashboardPage = new DashboardPage(page);

    await dashboardPage.editProfile(INDIVIDUAL_SUBJECT);

    // Fill the first page (basic details / registration date)
    const firstNameInput = page.locator("#firstName");
    await firstNameInput.fill("NavigationTest");

    // Move to the next page (Modifier or first FEG)
    await wizardPage.clickNext();

    // Go back and verify data is still present
    await wizardPage.clickPrevious();
    await expect(page.locator("#firstName")).toHaveValue("NavigationTest");

    // Navigate forward all the way to the Summary page
    await wizardPage.clickNext(); // Back to modifier/FEG page
    // Keep pressing Next until the Summary page appears
    while (
      !(await page
        .getByText("Summary & Recommendations", { exact: false })
        .isVisible())
    ) {
      await wizardPage.clickNext();
    }
    await wizardPage.assertPageContains("Summary & Recommendations");

    // Navigate back through all pages
    while (await page.locator("#previous").isEnabled()) {
      const isOnFirstPage = await page.locator("#previous").isDisabled();
      if (isOnFirstPage) break;
      await wizardPage.clickPrevious();
    }
  });
});

// ---------------------------------------------------------------------------
// TS-REG-004 – Register Individual – Skip to Summary When All FEGs Are Hidden
// ---------------------------------------------------------------------------
test.describe("TS-REG-004: Register Individual – Skip to Summary When All FEGs Hidden", () => {
  test("skips directly to Summary when all FEGs are hidden", async ({
    page,
  }) => {
    await setupIndividualTest(page);

    const wizardPage = new WizardPage(page);
    const dashboardPage = new DashboardPage(page);

    await dashboardPage.editProfile(INDIVIDUAL_SUBJECT);

    // Move past the basic-details page to the modifier page
    await wizardPage.clickNext();

    // Select all hide options to trigger all-FEG hidden rule
    await wizardPage.selectOptions(
      "Hide first FE of first FEG",
      "Hide last FE of last FEG",
      "Hide last FE of first FEG",
      "Hide first FE of second FEG",
      "Hide last FE of second FEG",
      "Hide first FE of last FEG",
    );

    await wizardPage.clickNext();
    // Should skip directly to Summary
    await wizardPage.assertPageContains("Summary & Recommendations");

    // Previous from Summary should go back to the modifier page (not a hidden FEG)
    await wizardPage.clickPrevious();
    await wizardPage.assertPageDoesNotContain("Last FEG");
    await wizardPage.clickNext();
    await wizardPage.assertPageContains("Summary & Recommendations");
  });
});

// ---------------------------------------------------------------------------
// TS-REG-005 – Register Individual – Empty Registration Form (No Custom FEGs)
// ---------------------------------------------------------------------------
test.describe("TS-REG-005: Register Individual – Empty Registration Form", () => {
  test("shows Summary immediately after the first page when no FEGs are configured", async ({
    page,
  }) => {
    const loginPage = new LoginPage(page);
    const wizardPage = new WizardPage(page);
    const dashboardPage = new DashboardPage(page);

    await loginPage.login(USERNAME, PASSWORD);
    await dashboardPage.editProfile(EMPTY_INDIVIDUAL_SUBJECT);

    // The first page is just Registration Date; clicking Next should jump to Summary
    await wizardPage.clickNext();
    await wizardPage.assertPageContains("Summary & Recommendations");

    // Navigating Previous from Summary should return to the registration-date page
    await wizardPage.clickPrevious();
    await wizardPage.assertPageContains("Registration date");

    // Going Next again brings back the Summary
    await wizardPage.clickNext();
    await wizardPage.assertPageContains("Summary & Recommendations");
  });
});

// ---------------------------------------------------------------------------
// TS-REG-006 – Register Non-Individual (Group/Household) – Happy Path
// ---------------------------------------------------------------------------
test.describe("TS-REG-006: Register Non-Individual (Group/Household) – Happy Path", () => {
  test("registers a group subject successfully", async ({ page }) => {
    const loginPage = new LoginPage(page);
    const wizardPage = new WizardPage(page);
    const dashboardPage = new DashboardPage(page);

    await loginPage.login(USERNAME, PASSWORD);

    await dashboardPage.clickRegisterAndSelectSubjectType(GROUP_SUBJECT_TYPE);

    // Fill in group name (non-individual subjects use the "name" field)
    await page.fill("#firstName", "Test Household 001");

    // Navigate through all pages to Summary
    while (
      !(await page
        .getByText("Summary & Recommendations", { exact: false })
        .isVisible())
    ) {
      await wizardPage.clickNext();
    }
    await wizardPage.assertPageContains("Summary & Recommendations");

    // Save
    await wizardPage.clickSave();

    await Promise.race([
      wizardPage.waitForSaveSuccess(),
      page.waitForURL(/\/#\/app\/subject/, { timeout: 10000 }),
    ]);
  });
});

// ---------------------------------------------------------------------------
// TS-REG-007 – Register Group – Required Field Validation (Name Empty)
// ---------------------------------------------------------------------------
test.describe("TS-REG-007: Register Group – Required Field Validation (Name Empty)", () => {
  test("shows validation error when group name is empty", async ({ page }) => {
    const loginPage = new LoginPage(page);
    const wizardPage = new WizardPage(page);
    const dashboardPage = new DashboardPage(page);

    await loginPage.login(USERNAME, PASSWORD);
    await dashboardPage.editProfile(GROUP_SUBJECT);

    await wizardPage.clearInput("name");
    await wizardPage.clickNext();

    await wizardPage.assertPageContains("There is no value specified");
    await wizardPage.assertPageContains("Register");
  });
});

// ---------------------------------------------------------------------------
// TS-REG-008 – Edit Existing Individual Registration
// ---------------------------------------------------------------------------
test.describe("TS-REG-008: Edit Existing Individual Registration", () => {
  test("updates the individual profile and saves successfully", async ({
    page,
  }) => {
    await setupIndividualTest(page);

    const wizardPage = new WizardPage(page);
    const dashboardPage = new DashboardPage(page);

    await dashboardPage.editProfile(INDIVIDUAL_SUBJECT);

    // Modify the first name
    await page.fill("#firstName", "EditedName");

    // Navigate to Summary and save
    while (
      !(await page
        .getByText("Summary & Recommendations", { exact: false })
        .isVisible())
    ) {
      await wizardPage.clickNext();
    }
    await wizardPage.assertPageContains("Summary & Recommendations");
    await wizardPage.clickSave();

    await Promise.race([
      wizardPage.waitForSaveSuccess(),
      page.waitForURL(/\/#\/app\/subject/, { timeout: 10000 }),
    ]);
  });
});

// ---------------------------------------------------------------------------
// TS-REG-009 – Validation Error Persists After Navigation
// ---------------------------------------------------------------------------
test.describe("TS-REG-009: Validation Error Persists After Navigation", () => {
  test("validation error remains visible after navigating away and back", async ({
    page,
  }) => {
    await setupIndividualTest(page);

    const wizardPage = new WizardPage(page);
    const dashboardPage = new DashboardPage(page);

    await dashboardPage.editProfile(INDIVIDUAL_SUBJECT);

    // Move to the Modifier page and then to First FEG
    await wizardPage.clickNext();
    await wizardPage.clickNext();

    // Enter the invalid value in "Last FE of first FEG"
    await wizardPage.typeInput("Last FE of first FEG", 123);
    await wizardPage.assertPageContains("123 is invalid");

    // Next should NOT advance because of the error
    await wizardPage.clickNext();
    await wizardPage.assertPageContains("First FEG");

    // Navigate back to the Modifier page and then forward again
    await wizardPage.clickPrevious();
    await wizardPage.assertPageContains("Modifier");
    await wizardPage.clickNext();

    // Validation error should still be visible
    await wizardPage.assertPageContains("First FEG");
    await wizardPage.assertPageContains("123 is invalid");
  });
});

// ---------------------------------------------------------------------------
// TS-REG-010 – FEG Hidden by FEG-Level Rule
// ---------------------------------------------------------------------------
test.describe("TS-REG-010: Register Individual – FEG Hidden by FEG-Level Rule", () => {
  test("skips First FEG when Hide first FEG option is selected", async ({
    page,
  }) => {
    await setupIndividualTest(page);

    const wizardPage = new WizardPage(page);
    const dashboardPage = new DashboardPage(page);

    await dashboardPage.editProfile(INDIVIDUAL_SUBJECT);
    // Move past basic-details to the modifier page
    await wizardPage.clickNext();

    await wizardPage.selectOption("Hide first FEG");
    await wizardPage.clickNext();

    // First FEG page should be skipped; Second FEG should appear instead
    await wizardPage.assertPageContains(
      "Second FEG",
      "First FE of second FEG",
      "Last FE of second FEG",
    );
    await wizardPage.assertPageDoesNotContain(
      "First FEG",
      "First FE of first FEG",
      "Last FE of first FEG",
    );

    await wizardPage.clickNextNTimes(2);
    await wizardPage.assertPageContains(
      "Summary & Recommendations",
      "Hide first FEG",
    );

    // Navigate all the way back to basic-details and then forward to confirm
    await wizardPage.clickPreviousNTimes(4);
    await wizardPage.assertPageContains("Register");
    await wizardPage.clickNextNTimes(4);
    await wizardPage.assertPageContains(
      "Summary & Recommendations",
      "Hide first FEG",
    );
  });
});

// ---------------------------------------------------------------------------
// TS-REG-011 – Form Element Hidden by FE-Level Rule
// ---------------------------------------------------------------------------
test.describe("TS-REG-011: Register Individual – Form Element Hidden by FE-Level Rule", () => {
  test("hides first FE of first FEG when the corresponding modifier is selected", async ({
    page,
  }) => {
    await setupIndividualTest(page);

    const wizardPage = new WizardPage(page);
    const dashboardPage = new DashboardPage(page);

    await dashboardPage.editProfile(INDIVIDUAL_SUBJECT);
    await wizardPage.clickNext();

    await wizardPage.selectOption("Hide first FE of first FEG");
    await wizardPage.clickNext();

    // First FEG page is still shown but the first FE is absent
    await wizardPage.assertPageContains("First FEG", "Last FE of first FEG");
    await wizardPage.assertPageDoesNotContain("First FE of first FEG");

    // Navigate forward and verify subsequent FEGs are unaffected
    await wizardPage.clickNextNTimes(3);
    await wizardPage.assertPageContains(
      "Summary & Recommendations",
      "Hide first FE of first FEG",
    );

    // Navigate back to first FEG and re-verify
    await wizardPage.clickPreviousNTimes(5);
    await wizardPage.assertPageContains("Register");
    await wizardPage.clickNextNTimes(5);
    await wizardPage.assertPageContains(
      "Summary & Recommendations",
      "Hide first FE of first FEG",
    );
  });
});

// ---------------------------------------------------------------------------
// TS-REG-012 – Subject Profile Picture Upload
// ---------------------------------------------------------------------------
test.describe("TS-REG-012: Subject Profile Picture Upload", () => {
  test("uploads a profile picture and saves without errors", async ({
    page,
  }) => {
    const loginPage = new LoginPage(page);
    const wizardPage = new WizardPage(page);
    const dashboardPage = new DashboardPage(page);

    await loginPage.login(USERNAME, PASSWORD);
    await dashboardPage.editProfile(INDIVIDUAL_SUBJECT);

    // Locate the profile picture upload input (accepts image/*)
    const fileInput = page.locator("input[type='file'][accept*='image']");
    await expect(fileInput).toBeAttached();

    // Upload a minimal 1×1 PNG fixture
    await fileInput.setInputFiles({
      name: "test-photo.png",
      mimeType: "image/png",
      // 1×1 transparent PNG (67 bytes)
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        "base64",
      ),
    });

    // Navigate to Summary and save
    while (
      !(await page
        .getByText("Summary & Recommendations", { exact: false })
        .isVisible())
    ) {
      await wizardPage.clickNext();
    }
    await wizardPage.assertPageContains("Summary & Recommendations");
    await wizardPage.clickSave();

    await Promise.race([
      wizardPage.waitForSaveSuccess(),
      page.waitForURL(/\/#\/app\/subject/, { timeout: 10000 }),
    ]);
  });
});
