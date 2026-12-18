import { defineConfig } from "@playwright/test"
import config from "./playwright.project-ui.config"

export default defineConfig({
  ...config,
  testMatch: [
    "responsive-table.spec.ts", "list-navigation.spec.ts",
    "sales-order-detail.spec.ts", "receivables-overview.spec.ts",
    "crm-responsive-lists.spec.ts", "crm-directory-activities.spec.ts", "contact-layout.spec.ts", "crm-record-detail.spec.ts",
    "sales-lists.spec.ts", "property-lists.spec.ts", "project-detail.spec.ts",
    "inventory-ui.spec.ts", "inventory-access.spec.ts",
  ],
  outputDir: "test-results/responsive-table",
  webServer: {
    ...config.webServer, command: "node scripts/project-ui-preview.cjs",
    url: "http://127.0.0.1:3012/responsive-table-fixture", timeout: 180_000,
  },
})
