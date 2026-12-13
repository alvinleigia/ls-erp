import { defineConfig } from "@playwright/test"
import organized from "./playwright.organized-ui.config"

// All suites share the loopback component host and intercepted fixture data.
export default defineConfig({
  ...organized,
  testMatch: [
    ...[organized.testMatch ?? []].flat(),
    "crm-record-detail.spec.ts",
    "access-roles.spec.ts",
    "list-navigation.spec.ts",
    "inventory-access.spec.ts",
    "appointments-access.spec.ts",
    "services-access.spec.ts",
    "workforce-access.spec.ts",
    "dropdown-labels.spec.ts",
    "info-help.spec.ts",
  ],
  workers: 2,
  fullyParallel: true,
  outputDir: "test-results/erp-ui",
})
