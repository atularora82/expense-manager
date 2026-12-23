# Changelog

All notable changes to Expense Book are documented here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

Version numbers follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html). The current version lives in `package.json` and must match the first entry in `src/releases.js` (run `npm run verify:release` before shipping).

## [1.5.0] - 2026-12-23

### Added

- Family assets: emergency details snapshot (print/PDF, member filter, no balances); household other details for utilities and services
- Holding fields: nominee (bank, FD, SCSS, insurance); annual fee (credit cards); bulk import/export support

### Changed

- Family assets grids are type-aware (fewer empty columns); row actions use a compact menu; tables fill available width

## [1.4.0] - 2026-12-16

### Added

- Family assets: grouped tables per holding type (sort, filters, bank/provider column); bulk CSV/Excel import with preview; full edit for existing holdings
- Mobile card layout for family assets on narrow screens

### Changed

- Ledger uses full-width layout on all tabs
- Import deduplication uses member, type, and account/identifier so similar titles do not collapse

## [1.3.0] - 2026-12-09

### Added

- Family assets: holdings maturing within 14 days, printable household summary by member and type, hide/show values, add holding modal
- Ledger UX: sticky tab navigation, Overview analytics defaults and section order, read-only allocation on Overview with editing on Plan
- Responsive mobile transaction rows; tab and modal accessibility (keyboard navigation, focus trap, Escape to close)

## [1.2.0] - 2026-11-20

### Added

- Family assets tab: per-member registry for banks, FDs, investments, insurance, property, and loans
- Household asset, liability, and net worth summaries with snapshot values
- Family finance data in backup, restore, and cloud sync

## [1.1.0] - 2025-11-03

### Added

- Expense categories: Insurance, Gifts & Donations, Taxes & Fees, Debt Repayment
- Income categories: Rental income, Bonus / variable pay, Pension / retirement
- Investment categories: EPF / VPF, Bonds / debt funds, Real estate investment
- Income keyword detection for bank statement credits
- Release tracking: `CHANGELOG.md`, `src/releases.js`, in-app About panel, `appVersion` on backups

### Changed

- Income category **Investment** renamed to **Investment returns** (id unchanged: `investment`)

## [1.0.0] - 2025-10-01

### Added

- Core expense ledger, budgets, imports, backups, and cloud sync
