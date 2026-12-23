/**
 * Release history (newest first). Keep RELEASE_HISTORY[0].version in sync with package.json.
 */
export const RELEASE_HISTORY = [
  {
    version: "1.5.0",
    date: "2026-12-23",
    summary: "Family assets emergency snapshot, household details, and grid UX",
    changes: [
      "Emergency details snapshot report (no balances) with member filter; includes household service entries",
      "Nominee on bank, FD, SCSS, and insurance; annual fee on credit cards; CSV import/export columns",
      "Household other details (mobile, broadband, utilities, vehicle, etc.) on the Household view",
      "Per-type grids show only relevant columns; row actions in a compact menu; layout uses full width",
    ],
  },
  {
    version: "1.4.0",
    date: "2026-12-16",
    summary: "Family assets tables, import, and mobile layout",
    changes: [
      "Family assets: grouped statement-style tables per holding type with sort, bank/provider column, and column filters",
      "Bulk CSV/Excel import with preview; edit full holding details; dedupe respects account or identifier",
      "Mobile-friendly card layout on small screens; full-width ledger layout across all tabs",
    ],
  },
  {
    version: "1.3.0",
    date: "2026-12-09",
    summary: "Layout, accessibility, and family registry tools",
    changes: [
      "Main navigation tabs separated from the period toolbar; Overview section order and defaults improved",
      "Read-only 50/30/20 progress on Overview; category limit editing consolidated on Plan",
      "Responsive transaction rows on small screens; accessible tabs and modal focus handling",
      "Family assets: maturing-soon alert (14 days), print summary by member and type, value privacy toggle",
      "Add holding opens in a modal form",
    ],
  },
  {
    version: "1.2.0",
    date: "2026-11-20",
    summary: "Family asset & liability registry",
    changes: [
      "New Family assets tab to record holdings per household member",
      "Track banks, FDs, investments, insurance, property, and loans in one place",
      "Assets, liabilities, and net worth summary with value snapshots",
      "Family finance data included in backup / restore and cloud sync",
    ],
  },
  {
    version: "1.1.0",
    date: "2025-11-03",
    summary: "Categories, income detection, and version tracking",
    changes: [
      "Expense: Insurance, Gifts & Donations, Taxes & Fees, Debt Repayment",
      "Income: Rental, Bonus, Pension; investment returns label clarified",
      "Investments: EPF/VPF, Bonds/debt funds, Real estate",
      "Bank statement credits auto-categorize with income keywords",
      "App version shown in Settings; backups record appVersion",
    ],
  },
  {
    version: "1.0.0",
    date: "2025-10-01",
    summary: "Initial release",
    changes: [
      "Ledger with expenses, income, and investments",
      "Monthly budgets and 50/30/20 allocation",
      "Excel/CSV import, category rules, split transactions",
      "Local storage and optional Firebase cloud sync",
      "Backup/restore and Google Drive scheduled backup",
    ],
  },
];

export function getLatestRelease() {
  return RELEASE_HISTORY[0] ?? null;
}
