import React, { useState, useEffect, useMemo, useRef } from "react";
import { parseExcelFile } from "./excelImport.js";
import {
  readStatementFile,
  readStatementFromText,
  resolveColumnMapping,
  columnSignature,
  parseStatementWithMapping,
  mappingIsValid,
  STATEMENT_MAP_FIELDS,
  resolveStatementProfile,
} from "./statementImport.js";
import {
  DATE_FORMAT_OPTIONS,
  formatISODateLabel,
  previewStatementDates,
} from "./dateParse.js";
import {
  lookupCategoryRule,
  saveCategoryRule,
  removeCategoryRule,
  clearCategoryRules,
  pruneUnusedCategoryRules,
  filterCategoryRuleEntries,
} from "./categoryRules.js";
import { processRecurringItems } from "./recurring.js";
import { createBackup, downloadBackup, parseBackupFile } from "./backup.js";
import {
  BACKUP_SCHEDULE_KEY,
  BACKUP_FREQUENCIES,
  normalizeBackupSchedule,
  shouldRunScheduledBackup,
  formatLastBackup,
  markBackupCompleted,
  getLocalDateKey,
} from "./backupSchedule.js";
import {
  runGoogleDriveBackup,
  userHasGoogleProvider,
} from "./googleDriveBackup.js";
import { auth, googleProvider } from "./firebase.js";
import ReleaseNotesPanel from "./ReleaseNotesPanel.jsx";
import { APP_VERSION } from "./version.js";
import {
  INVESTMENT_CATEGORIES,
  investmentCatMap,
  detectInvestmentCategory,
} from "./investments.js";
import {
  INCOME_CATEGORIES,
  incomeCatMap,
  detectIncomeCategory,
} from "./income.js";
import {
  buildCumulativeChartBundle,
  buildTimeDrillBarTooltips,
  formatBucketTooltipLabel,
  getCumulativeChartSubtitle,
} from "./cumulativeChart.js";
import CumulativeCategoryChart from "./CumulativeCategoryChart.jsx";
import DrillBar from "./DrillBar.jsx";
import { findDateAmountDuplicates } from "./duplicates.js";
import {
  createImportPreviewState,
  updateImportPreviewRow,
  setAllImportPreviewIncluded,
  getImportPreviewStats,
  buildEntriesFromPreview,
  getIncludedDuplicateRows,
  getRowValidationError,
  mergeImportedEntries,
  buildImportConfirmationSummary,
  defaultImportLabel,
  refreshImportPreviewDuplicates,
  isNewImportEntry,
  reparseImportPreviewDates,
} from "./importPreview.js";
import { isStorageNotFoundError, parseStoredJson } from "./storageUtils.js";
import { filterEntriesGlobal } from "./globalSearch.js";
import { buildSavingTips } from "./savingTips.js";
import SavingTipsPanel from "./SavingTipsPanel.jsx";
import { createAccount, normalizeAccounts, accountLabel } from "./accounts.js";
import {
  createSavingsGoal,
  normalizeSavingsGoals,
} from "./savingsGoals.js";
import {
  detectRecurringPatterns,
  suggestionToRecurringTemplate,
} from "./recurringDetection.js";
import { buildPeriodReport } from "./periodReport.js";
import PeriodReportModal from "./PeriodReportModal.jsx";
import SavingsGoalsPanel from "./SavingsGoalsPanel.jsx";
import {
  createFamilyMember,
  createFinancialRecord,
  createHouseholdOtherDetail,
  emptyFamilyFinanceRegistry,
  financialRecordFieldsFromForm,
  householdOtherDetailFieldsFromForm,
  normalizeFamilyFinanceRegistry,
} from "./familyFinance.js";
import FamilyFinancePanel from "./FamilyFinancePanel.jsx";
import AccountsPanel from "./AccountsPanel.jsx";
import MonthlyAllocationPanel from "./MonthlyAllocationPanel.jsx";
import MonthlyBudgetSection from "./MonthlyBudgetSection.jsx";
import SplitTransactionModal from "./SplitTransactionModal.jsx";
import LedgerTabBar from "./LedgerTabBar.jsx";
import LedgerTabPanel from "./LedgerTabPanel.jsx";
import LedgerPeriodBar from "./LedgerPeriodBar.jsx";
import LedgerEntryRow from "./LedgerEntryRow.jsx";
import LedgerModal from "./LedgerModal.jsx";
import { useConfirmDelete } from "./ConfirmDeleteProvider.jsx";
import {
  FAMILY_ASSETS_LOCK_STORAGE_KEY,
  familyAssetsLockIsActive,
  normalizeFamilyAssetsLock,
} from "./familyAssetsLock.js";
import FamilyAssetsUnlockGate from "./FamilyAssetsUnlockGate.jsx";
import FamilyAssetsSecuritySettings from "./FamilyAssetsSecuritySettings.jsx";
import ThemeToggle from "./ThemeToggle.jsx";
import {
  buildMonthlyAllocationOverview,
  groupEntriesForAllocationDrill,
  categoryTotalsInBucket,
} from "./monthlyAllocationOverview.js";
import {
  computeBudgetAllocation,
  sumMonthIncome,
  averageMonthlyIncome,
  rebalanceZeroSpendBudgets,
  averageCategorySpending,
} from "./budgetAllocation.js";
import {
  BUDGET_SETTINGS_KEY,
  detectHomeLoanEmi,
  normalizeBudgetSettings,
} from "./homeLoanEmi.js";
import {
  resolveCategoryBuckets,
  setCategoryBucketInSettings,
} from "./budgetSettings.js";
import {
  buildSplitEntriesFromLines,
  getSplitSiblings,
  mergeSplitGroup,
} from "./splitTransaction.js";

const CATEGORIES = [
  { id: "food", label: "Food & Dining", color: "#A93B3B" },
  { id: "groceries", label: "Groceries", color: "#6B8E4E" },
  { id: "transport", label: "Transportation", color: "#3C6E91" },
  { id: "housing", label: "Housing", color: "#8B5E34" },
  { id: "utilities", label: "Utilities", color: "#C08A28" },
  { id: "entertainment", label: "Entertainment", color: "#7A4E8C" },
  { id: "health", label: "Health & Fitness", color: "#4E8C7A" },
  { id: "shopping", label: "Shopping", color: "#B15E86" },
  { id: "education", label: "Education", color: "#4A5A91" },
  { id: "travel", label: "Travel", color: "#3E8C8C" },
  { id: "personal", label: "Personal Care", color: "#A67C52" },
  { id: "insurance", label: "Insurance", color: "#5A7A9E" },
  { id: "gifts_donations", label: "Gifts & Donations", color: "#9B6B88" },
  { id: "taxes", label: "Taxes & Fees", color: "#6B6560" },
  { id: "debt", label: "Debt Repayment", color: "#8C4A4A" },
  { id: "other", label: "Other", color: "#74836A" },
];

const catMap = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

function catsForType(type) {
  if (type === "income") return INCOME_CATEGORIES;
  if (type === "investment") return INVESTMENT_CATEGORIES;
  return CATEGORIES;
}
function catInfoFor(type, id) {
  if (type === "income") return incomeCatMap[id];
  if (type === "investment") return investmentCatMap[id];
  return catMap[id];
}

function localISODate(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function todayStr() {
  return localISODate(new Date());
}

function monthLabel(ym) {
  const [y, m] = ym.split("-");
  return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

function monthNameOnly(ym) {
  const [y, m] = ym.split("-");
  return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("en-IN", {
    month: "long",
  });
}

function fmtMoney(n) {
  const sign = n < 0 ? "-" : "";
  return (
    sign +
    "\u20B9" +
    Math.abs(n).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

function fmtDateFull(iso) {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-IN", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

function formatTransactionDate(iso) {
  if (!iso) return "";
  return new Date(iso + "T00:00:00").toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function toISODate(d) {
  return localISODate(d);
}

function startOfWeek(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function getWeekRange(anchorStr) {
  const startDate = startOfWeek(anchorStr);
  const endDate = new Date(startDate);
  endDate.setDate(startDate.getDate() + 6);
  return {
    startDate,
    endDate,
    startStr: toISODate(startDate),
    endStr: toISODate(endDate),
  };
}

function weekLabel(range) {
  const startLabel = range.startDate.toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
  });
  const endLabel = range.endDate.toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return `${startLabel} \u2013 ${endLabel}`;
}

function getWeeklyExpenseTotals(sourceEntries, ym) {
  const map = new Map();
  sourceEntries
    .filter((entry) => entry.type === "expense" && entry.date.slice(0, 7) === ym)
    .forEach((entry) => {
      const weekStart = toISODate(startOfWeek(entry.date));
      map.set(weekStart, (map.get(weekStart) || 0) + entry.amount);
    });

  return Array.from(map.entries())
    .map(([startStr, total]) => {
      const range = getWeekRange(startStr);
      return {
        startStr,
        endStr: range.endStr,
        total,
        label: weekLabel(range),
      };
    })
    .sort((a, b) => a.startStr.localeCompare(b.startStr));
}

function getDailyExpenseTotals(sourceEntries, startStr, endStr) {
  const map = {};
  sourceEntries
    .filter(
      (entry) =>
        entry.type === "expense" &&
        entry.date >= startStr &&
        entry.date <= endStr
    )
    .forEach((entry) => {
      map[entry.date] = (map[entry.date] || 0) + entry.amount;
    });

  return Object.entries(map)
    .map(([date, total]) => ({
      date,
      total,
      label: new Date(date + "T00:00:00").toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
      }),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

const EXPENSE_KEYWORDS = {
  food: ["food", "restaurant", "lunch", "dinner", "breakfast", "coffee", "tea", "snack", "swiggy", "zomato", "dine", "cafe"],
  groceries: ["grocery", "groceries", "vegetable", "vegetables", "supermarket", "bigbasket", "kirana", "milk", "fruits"],
  transport: ["uber", "ola", "taxi", "auto", "rickshaw", "bus", "train ticket", "metro", "fuel", "petrol", "diesel", "cab", "toll", "parking", "fastag"],
  housing: ["rent", "maintenance", "housing", "society", "home loan", "homeloan", "housing loan", "hl emi", "mortgage", "property loan", "lap emi"],
  utilities: ["electricity", "electric bill", "water bill", "wifi", "internet", "recharge", "mobile bill", "gas cylinder", "broadband", "dth"],
  entertainment: ["movie", "netflix", "entertainment", "concert", "game", "cinema", "bookmyshow", "subscription", "spotify", "prime video"],
  health: ["medicine", "doctor", "hospital", "pharmacy", "gym", "clinic", "medical", "health"],
  shopping: ["shopping", "clothes", "amazon", "flipkart", "myntra", "shoes", "electronics"],
  education: ["book", "course", "tuition", "fees", "school", "college", "class", "exam"],
  travel: ["flight", "hotel booking", "travel", "trip", "vacation", "irctc", "makemytrip", "holiday"],
  personal: ["salon", "haircut", "spa", "parlour", "personal care", "cosmetics"],
  insurance: [
    "health insurance",
    "mediclaim",
    "motor insurance",
    "car insurance",
    "bike insurance",
    "term insurance",
    "insurance premium",
    "policy premium",
    "renewal premium",
  ],
  gifts_donations: [
    "donation",
    "charity",
    "temple",
    "church",
    "mosque",
    "ngo",
    "gift",
    "wedding gift",
    "birthday gift",
    "festival gift",
  ],
  taxes: [
    "income tax",
    "advance tax",
    "property tax",
    "professional tax",
    "gst payment",
    "challan",
    "tds",
  ],
  debt: [
    "personal loan",
    "pl emi",
    "credit card payment",
    "card payment",
    "loan repayment",
    "loan emi",
    "nbfc",
    "bajaj finance",
  ],
};

function detectCategory(lowerText, type) {
  if (type === "investment") return detectInvestmentCategory(lowerText);
  if (type === "income") return detectIncomeCategory(lowerText);
  for (const cat of CATEGORIES) {
    const words = EXPENSE_KEYWORDS[cat.id];
    if (words && words.some((w) => lowerText.includes(w))) return cat.id;
  }
  return "other";
}

function resolveCategory(description, type, rules = {}) {
  const fromRule = lookupCategoryRule(rules, description, type);
  if (fromRule) return fromRule;
  return detectCategory(description.toLowerCase(), type);
}

function weekdayFromDate(dateStr) {
  const jsDow = new Date(dateStr + "T00:00:00").getDay();
  return jsDow === 0 ? 7 : jsDow;
}

function parseVoiceText(raw, type, rules = {}) {
  const lower = raw.toLowerCase();
  const numMatch = lower.match(/(\d+(?:[.,]\d+)?)/);
  const amount = numMatch ? parseFloat(numMatch[1].replace(",", "")) : null;

  let desc = raw;
  if (numMatch) desc = desc.replace(numMatch[0], " ");
  desc = desc
    .replace(/rupees?|rs\.?|inr|\u20B9/gi, " ")
    .replace(/\b(for|on|spent|spend|paid|received|got|towards|at|of|i|to|from)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!desc) desc = raw.trim();
  desc = desc.charAt(0).toUpperCase() + desc.slice(1);

  const category = resolveCategory(desc, type, rules);
  return { amount, description: desc, category };
}

function csvValue(v) {
  const s = String(v == null ? "" : v);
  if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function resolveFormCategory(type, categoryId) {
  const list = catsForType(type);
  return list.some((c) => c.id === categoryId) ? categoryId : list[0].id;
}

function CollapsiblePanel({ title, meta, open, onToggle, hideToggle = false, children }) {
  return (
    <div
      style={{
        background: "var(--ledger-surface)",
        border: "1px solid var(--ledger-border)",
        borderRadius: 8,
        marginBottom: 28,
        overflow: "hidden",
      }}
    >
      <button
        type="button"
        onClick={hideToggle ? undefined : onToggle}
        style={{
          width: "100%",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          padding: "14px 18px",
          background: "none",
          border: "none",
          cursor: hideToggle ? "default" : "pointer",
          textAlign: "left",
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontFamily: "'Fraunces', serif",
              fontSize: 15,
              fontWeight: 600,
              color: "var(--ledger-text)",
            }}
          >
            {title}
          </div>
          {meta && (
            <div style={{ fontSize: 12.5, color: "var(--ledger-muted)", marginTop: 3 }}>{meta}</div>
          )}
        </div>
        {!hideToggle && (
          <span style={{ fontSize: 12, color: "var(--ledger-muted)", flexShrink: 0 }}>
            {open ? "Hide" : "Show"}
          </span>
        )}
      </button>
      {open && (
        <div style={{ borderTop: "1px dashed var(--ledger-border-light)", padding: "12px 18px 16px" }}>
          {children}
        </div>
      )}
    </div>
  );
}

export default function ExpenseLedger({ user, cloudSync = false, onSignOut }) {
  const confirmDelete = useConfirmDelete();
  const [entries, setEntries] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [storageHydrated, setStorageHydrated] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState(false);

  const [budgets, setBudgets] = useState({});
  const [budgetsLoaded, setBudgetsLoaded] = useState(false);
  const [budgetDrafts, setBudgetDrafts] = useState({});

  const [accounts, setAccounts] = useState([]);
  const [accountsLoaded, setAccountsLoaded] = useState(false);
  const [savingsGoals, setSavingsGoals] = useState([]);
  const [savingsGoalsLoaded, setSavingsGoalsLoaded] = useState(false);

  const [familyFinance, setFamilyFinance] = useState(emptyFamilyFinanceRegistry);
  const [familyFinanceLoaded, setFamilyFinanceLoaded] = useState(false);
  const [familyAssetsLock, setFamilyAssetsLock] = useState(() =>
    normalizeFamilyAssetsLock({})
  );
  const [familyAssetsLockLoaded, setFamilyAssetsLockLoaded] = useState(false);
  const [familyAssetsUnlocked, setFamilyAssetsUnlocked] = useState(false);
  const [showFamilyAssetsSecurity, setShowFamilyAssetsSecurity] = useState(false);

  const [recurring, setRecurring] = useState([]);
  const [recurringLoaded, setRecurringLoaded] = useState(false);
  const [categoryRules, setCategoryRules] = useState({});
  const [rulesLoaded, setRulesLoaded] = useState(false);

  const [formType, setFormType] = useState("expense");
  const [amount, setAmount] = useState("");
  const [desc, setDesc] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0].id);
  const [date, setDate] = useState(todayStr());
  const [formRecurring, setFormRecurring] = useState(false);
  const [formRecurringFreq, setFormRecurringFreq] = useState("monthly");
  const [formAccountId, setFormAccountId] = useState("");
  const [formHidden, setFormHidden] = useState(false);
  const [categoryLocked, setCategoryLocked] = useState(false);
  const [duplicateBypass, setDuplicateBypass] = useState(false);
  const [formError, setFormError] = useState("");
  const [editingId, setEditingId] = useState(null);

  const [periodMode, setPeriodMode] = useState("month");
  const [year, setYear] = useState(todayStr().slice(0, 4));
  const [month, setMonth] = useState(todayStr().slice(0, 7));
  const [weekAnchor, setWeekAnchor] = useState(todayStr());
  const [periodDrillDay, setPeriodDrillDay] = useState(null);
  const [yearDrillMonth, setYearDrillMonth] = useState(null);

  const [filterType, setFilterType] = useState("all");
  const [filterCat, setFilterCat] = useState("all");
  const [filterAccount, setFilterAccount] = useState("all");
  const [showHidden, setShowHidden] = useState(false);
  const [search, setSearch] = useState("");

  const [isListening, setIsListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const [voiceNote, setVoiceNote] = useState("");
  const [importNote, setImportNote] = useState("");
  const [importPreview, setImportPreview] = useState(null);
  const [importForceConfirm, setImportForceConfirm] = useState(null);
  const [importConfirm, setImportConfirm] = useState(null);
  const [statementImport, setStatementImport] = useState(null);
  const [statementProfiles, setStatementProfiles] = useState({});
  const [profilesLoaded, setProfilesLoaded] = useState(false);
  const [statementDragActive, setStatementDragActive] = useState(false);
  const [statementPasteOpen, setStatementPasteOpen] = useState(false);
  const [statementPasteText, setStatementPasteText] = useState("");
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [backupNote, setBackupNote] = useState("");
  const [backupSchedule, setBackupSchedule] = useState(() => normalizeBackupSchedule());
  const [backupScheduleLoaded, setBackupScheduleLoaded] = useState(false);
  const [driveBackupBusy, setDriveBackupBusy] = useState(false);
  const [showDriveBackup, setShowDriveBackup] = useState(false);
  const scheduledBackupDayRef = useRef(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [showRecurring, setShowRecurring] = useState(false);
  const [showTransactions, setShowTransactions] = useState(true);
  const [showExpenseDetails, setShowExpenseDetails] = useState(true);
  const [showCumulativeChart, setShowCumulativeChart] = useState(true);
  const [showCumulativeIncomeChart, setShowCumulativeIncomeChart] = useState(false);
  const [showCumulativeInvestmentChart, setShowCumulativeInvestmentChart] =
    useState(false);
  const [showInvestmentDetails, setShowInvestmentDetails] = useState(false);
  const [showIncomeDetails, setShowIncomeDetails] = useState(false);
  const [showSavingTips, setShowSavingTips] = useState(false);
  const [showAccounts, setShowAccounts] = useState(false);
  const [showAbout, setShowAbout] = useState(true);
  const [showSavingsGoals, setShowSavingsGoals] = useState(true);
  const [periodReport, setPeriodReport] = useState(null);
  const [splitEntry, setSplitEntry] = useState(null);
  const [importAccountId, setImportAccountId] = useState("");
  const [bulkSelectMode, setBulkSelectMode] = useState(false);
  const [selectedEntryIds, setSelectedEntryIds] = useState([]);
  const [bulkAssignAccountId, setBulkAssignAccountId] = useState("");
  const [showCategoryRules, setShowCategoryRules] = useState(false);
  const [categoryRuleSearch, setCategoryRuleSearch] = useState("");
  const [budgetCustomIncome, setBudgetCustomIncome] = useState("");
  const [budgetEmiInput, setBudgetEmiInput] = useState("");
  const [budgetSettings, setBudgetSettings] = useState(() => normalizeBudgetSettings());
  const [budgetSettingsLoaded, setBudgetSettingsLoaded] = useState(false);
  const importInputRef = useRef(null);
  const statementInputRef = useRef(null);
  const backupInputRef = useRef(null);
  const searchInputRef = useRef(null);
  const categoryRef = useRef(category);
  categoryRef.current = category;
  const categoryRulesRef = useRef(categoryRules);
  categoryRulesRef.current = categoryRules;
  const entriesRef = useRef(entries);
  entriesRef.current = entries;
  const saveEntriesTimerRef = useRef(null);
  const recognitionRef = React.useRef(null);
  const voiceSupported =
    typeof window !== "undefined" &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    let cancelled = false;

    async function readKey(key) {
      try {
        const res = await window.storage.get(key);
        return { ok: true, value: res?.value ?? null };
      } catch (error) {
        if (isStorageNotFoundError(error)) {
          return { ok: true, value: null };
        }
        return { ok: false, value: null, error };
      }
    }

    (async () => {
      const [
        entriesResult,
        budgetsResult,
        recurringResult,
        profilesResult,
        rulesResult,
        scheduleResult,
        accountsResult,
        goalsResult,
        budgetSettingsResult,
        familyFinanceResult,
        familyAssetsLockResult,
      ] = await Promise.all([
        readKey("ledger-entries"),
        readKey("ledger-budgets"),
        readKey("ledger-recurring"),
        readKey("ledger-statement-profiles"),
        readKey("ledger-category-rules"),
        readKey(BACKUP_SCHEDULE_KEY),
        readKey("ledger-accounts"),
        readKey("ledger-savings-goals"),
        readKey(BUDGET_SETTINGS_KEY),
        readKey("ledger-family-finance"),
        readKey(FAMILY_ASSETS_LOCK_STORAGE_KEY),
      ]);

      if (cancelled) return;

      if (!entriesResult.ok) {
        setLoadError(
          "Could not load your ledger from cloud sync. Edits are paused so your cloud data is not overwritten."
        );
        setLoaded(true);
        setBudgetsLoaded(true);
        setRecurringLoaded(true);
        setProfilesLoaded(true);
        setRulesLoaded(true);
        setBackupScheduleLoaded(true);
        setAccountsLoaded(true);
        setSavingsGoalsLoaded(true);
        setBudgetSettingsLoaded(true);
        setFamilyFinanceLoaded(true);
        setFamilyAssetsLockLoaded(true);
        return;
      }

      if (entriesResult.value) {
        const parsed = parseStoredJson(entriesResult.value, []).map((e) => ({
          type: "expense",
          ...e,
        }));
        setEntries(parsed);
      }

      if (budgetsResult.ok && budgetsResult.value) {
        setBudgets(parseStoredJson(budgetsResult.value, {}));
      }
      if (recurringResult.ok && recurringResult.value) {
        setRecurring(parseStoredJson(recurringResult.value, []));
      }
      if (profilesResult.ok && profilesResult.value) {
        const parsed = parseStoredJson(profilesResult.value, {});
        if (parsed && typeof parsed === "object") {
          setStatementProfiles(parsed);
        }
      }
      if (rulesResult.ok && rulesResult.value) {
        setCategoryRules(parseStoredJson(rulesResult.value, {}));
      }
      if (scheduleResult.ok && scheduleResult.value) {
        setBackupSchedule(normalizeBackupSchedule(parseStoredJson(scheduleResult.value, {})));
      }
      if (accountsResult.ok && accountsResult.value) {
        setAccounts(normalizeAccounts(parseStoredJson(accountsResult.value, [])));
      }
      if (goalsResult.ok && goalsResult.value) {
        setSavingsGoals(normalizeSavingsGoals(parseStoredJson(goalsResult.value, [])));
      }
      if (budgetSettingsResult.ok && budgetSettingsResult.value) {
        setBudgetSettings(normalizeBudgetSettings(parseStoredJson(budgetSettingsResult.value, {})));
      }
      if (familyFinanceResult.ok && familyFinanceResult.value) {
        setFamilyFinance(
          normalizeFamilyFinanceRegistry(parseStoredJson(familyFinanceResult.value, {}))
        );
      }
      if (familyAssetsLockResult.ok && familyAssetsLockResult.value) {
        setFamilyAssetsLock(
          normalizeFamilyAssetsLock(parseStoredJson(familyAssetsLockResult.value, {}))
        );
      }

      setLoaded(true);
      setBudgetsLoaded(true);
      setRecurringLoaded(true);
      setProfilesLoaded(true);
      setRulesLoaded(true);
      setBackupScheduleLoaded(true);
      setAccountsLoaded(true);
      setSavingsGoalsLoaded(true);
      setBudgetSettingsLoaded(true);
      setFamilyFinanceLoaded(true);
      setFamilyAssetsLockLoaded(true);
      setStorageHydrated(true);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!storageHydrated) return;

    if (saveEntriesTimerRef.current) {
      clearTimeout(saveEntriesTimerRef.current);
    }

    saveEntriesTimerRef.current = setTimeout(async () => {
      const payload = JSON.stringify(entriesRef.current);
      try {
        await window.storage.set("ledger-entries", payload);
        setSaveError(false);
      } catch (e) {
        setSaveError(true);
      }
    }, 400);

    return () => {
      if (saveEntriesTimerRef.current) {
        clearTimeout(saveEntriesTimerRef.current);
      }
    };
  }, [entries, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated || !budgetsLoaded) return;
    (async () => {
      try {
        await window.storage.set("ledger-budgets", JSON.stringify(budgets));
      } catch (e) {
        // ignore, budgets are non-critical
      }
    })();
  }, [budgets, budgetsLoaded]);

  useEffect(() => {
    if (!storageHydrated || !budgetSettingsLoaded) return;
    (async () => {
      try {
        await window.storage.set(BUDGET_SETTINGS_KEY, JSON.stringify(budgetSettings));
      } catch (e) {
        // ignore
      }
    })();
  }, [budgetSettings, budgetSettingsLoaded, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated || !accountsLoaded) return;
    (async () => {
      try {
        await window.storage.set("ledger-accounts", JSON.stringify(accounts));
      } catch (e) {
        // ignore
      }
    })();
  }, [accounts, accountsLoaded]);

  useEffect(() => {
    if (!storageHydrated || !savingsGoalsLoaded) return;
    (async () => {
      try {
        await window.storage.set("ledger-savings-goals", JSON.stringify(savingsGoals));
      } catch (e) {
        // ignore
      }
    })();
  }, [savingsGoals, savingsGoalsLoaded]);

  useEffect(() => {
    if (!storageHydrated || !familyFinanceLoaded) return;
    (async () => {
      try {
        await window.storage.set("ledger-family-finance", JSON.stringify(familyFinance));
      } catch (e) {
        // ignore
      }
    })();
  }, [familyFinance, familyFinanceLoaded]);

  useEffect(() => {
    if (!storageHydrated || !familyAssetsLockLoaded) return;
    (async () => {
      try {
        await window.storage.set(
          FAMILY_ASSETS_LOCK_STORAGE_KEY,
          JSON.stringify(familyAssetsLock)
        );
      } catch {
        setSaveError(true);
      }
    })();
  }, [familyAssetsLock, familyAssetsLockLoaded, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated || !recurringLoaded) return;
    (async () => {
      try {
        await window.storage.set("ledger-recurring", JSON.stringify(recurring));
      } catch (e) {
        // ignore
      }
    })();
  }, [recurring, recurringLoaded]);

  useEffect(() => {
    if (!storageHydrated || !rulesLoaded) return;
    (async () => {
      try {
        await window.storage.set(
          "ledger-category-rules",
          JSON.stringify(categoryRules)
        );
      } catch (e) {
        // ignore
      }
    })();
  }, [categoryRules, rulesLoaded, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated || !backupScheduleLoaded) return;
    (async () => {
      try {
        await window.storage.set(
          BACKUP_SCHEDULE_KEY,
          JSON.stringify(backupSchedule)
        );
      } catch (e) {
        // ignore
      }
    })();
  }, [backupSchedule, backupScheduleLoaded, storageHydrated]);

  useEffect(() => {
    if (editingId) setShowManualEntry(true);
  }, [editingId]);

  useEffect(() => {
    function onKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === "Escape" && document.activeElement === searchInputRef.current) {
        setSearch("");
        searchInputRef.current?.blur();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!storageHydrated || !loaded || !recurringLoaded || recurring.length === 0) return;
    const generated = processRecurringItems(recurring, entries, todayStr());
    if (generated.length > 0) {
      setEntries((prev) => [...generated, ...prev]);
    }
  }, [loaded, recurringLoaded, recurring.length]);

  function learnCategoryRulesFromEntries(list) {
    const next = list.reduce(
      (rules, en) =>
        saveCategoryRule(rules, en.description, en.type, en.category),
      categoryRulesRef.current
    );
    categoryRulesRef.current = next;
    setCategoryRules(next);
  }

  function resetForm() {
    setAmount("");
    setDesc("");
    setCategory(catsForType(formType)[0].id);
    setDate(todayStr());
    setFormRecurring(false);
    setFormRecurringFreq("monthly");
    setFormAccountId("");
    setFormHidden(false);
    setCategoryLocked(false);
    setDuplicateBypass(false);
    setEditingId(null);
    setShowManualEntry(false);
    setFormError("");
  }

  function switchFormType(t) {
    setFormType(t);
    setCategoryLocked(false);
    setDuplicateBypass(false);
    setFormRecurring(t === "investment");
    setFormError("");
    const nextCategory = desc.trim()
      ? resolveCategory(desc, t, categoryRulesRef.current)
      : catsForType(t)[0].id;
    setCategory(nextCategory);
  }

  function handleSubmit(e) {
    e.preventDefault();
    const num = parseFloat(amount);
    if (!amount || isNaN(num) || num <= 0) {
      setFormError("Enter an amount greater than 0.");
      return;
    }
    if (!desc.trim()) {
      setFormError("Add a short description.");
      return;
    }
    const trimmedDesc = desc.trim();
    const duplicates = findDateAmountDuplicates(entries, {
      date,
      amount: num,
      excludeId: editingId,
    });
    if (duplicates.length > 0 && !duplicateBypass) {
      setFormError("");
      return;
    }
    const savedCategory = resolveFormCategory(formType, categoryRef.current);
    let nextRules = categoryRulesRef.current;
    if (categoryLocked) {
      nextRules = saveCategoryRule(
        categoryRulesRef.current,
        trimmedDesc,
        formType,
        savedCategory
      );
      categoryRulesRef.current = nextRules;
      setCategoryRules(nextRules);
    }

    if (editingId) {
      setEntries((prev) =>
        prev.map((en) =>
          en.id === editingId
            ? {
                ...en,
                amount: num,
                description: trimmedDesc,
                category: savedCategory,
                date: date || todayStr(),
                type: formType,
                accountId: formAccountId || undefined,
                hidden: formHidden,
              }
            : en
        )
      );
    } else {
      const newEntry = {
        id: uid(),
        type: formType,
        amount: num,
        description: trimmedDesc,
        category: savedCategory,
        date: date || todayStr(),
        recordedAt: new Date().toISOString(),
        ...(formAccountId ? { accountId: formAccountId } : {}),
        ...(formHidden ? { hidden: true } : {}),
      };
      setEntries((prev) => [newEntry, ...prev]);

      if (formRecurring) {
        const template = {
          id: uid(),
          type: formType,
          amount: num,
          description: trimmedDesc,
          category: savedCategory,
          frequency: formRecurringFreq,
          dayOfMonth: Number(date.slice(8, 10)),
          weekday: weekdayFromDate(date),
          startDate: date,
          createdAt: new Date().toISOString(),
          active: true,
        };
        setRecurring((prev) => [...prev, template]);
      }
    }
    resetForm();
  }

  const duplicateMatches = useMemo(() => {
    const num = parseFloat(amount);
    if (!date || !amount || isNaN(num) || num <= 0) return [];
    return findDateAmountDuplicates(entries, {
      date,
      amount: num,
      excludeId: editingId,
    });
  }, [entries, date, amount, editingId]);

  useEffect(() => {
    if (duplicateMatches.length === 0) setDuplicateBypass(false);
  }, [duplicateMatches.length, date, amount]);

  function handleAmountChange(value) {
    setAmount(value);
    setDuplicateBypass(false);
  }

  function handleDateChange(value) {
    setDate(value);
    setDuplicateBypass(false);
  }

  function suggestCategoryFromDesc(value) {
    if (categoryLocked || !value.trim()) return;
    const matched = resolveCategory(value, formType, categoryRulesRef.current);
    setCategory(matched);
  }

  function handleDescChange(value) {
    setDesc(value);
    suggestCategoryFromDesc(value);
  }

  function handleCategoryChange(value) {
    setCategory(value);
    // Only lock when overriding after description was entered
    if (desc.trim()) setCategoryLocked(true);
  }

  function deleteRecurring(id) {
    setRecurring((prev) => prev.filter((r) => r.id !== id));
  }

  function toggleRecurringActive(id) {
    setRecurring((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, active: r.active === false ? true : false } : r
      )
    );
  }

  function handleEdit(en) {
    setFormType(en.type);
    setEditingId(en.id);
    setAmount(String(en.amount));
    setDesc(en.description);
    setCategory(resolveFormCategory(en.type, en.category));
    setDate(en.date);
    setFormAccountId(en.accountId || "");
    setFormHidden(Boolean(en.hidden));
    setFormRecurring(false);
    setCategoryLocked(true);
    setDuplicateBypass(false);
    setFormError("");
    setShowManualEntry(true);
  }

  function toggleEntryHidden(id) {
    setEntries((prev) =>
      prev.map((en) => (en.id === id ? { ...en, hidden: !en.hidden } : en))
    );
    if (editingId === id) {
      setFormHidden((v) => !v);
    }
  }

  function handleDelete(id) {
    setEntries((prev) => prev.filter((en) => en.id !== id));
    if (editingId === id) resetForm();
    if (splitEntry?.id === id) setSplitEntry(null);
  }

  function openSplitModal(entry) {
    setSplitEntry(entry);
  }

  function applySplitTransaction(lines) {
    if (!splitEntry) return;
    const siblings = getSplitSiblings(entries, splitEntry);
    const sourceEntry = siblings[0] || splitEntry;
    const siblingIds = new Set(siblings.map((entry) => entry.id));
    const splitGroupId = sourceEntry.splitGroupId || uid();
    const newEntries = buildSplitEntriesFromLines({
      sourceEntry,
      lines,
      splitGroupId,
      createId: uid,
    });

    setEntries((prev) => [...prev.filter((entry) => !siblingIds.has(entry.id)), ...newEntries]);
    setSplitEntry(null);
    setImportNote(
      `Split ${sourceEntry.description.includes(" — ") ? sourceEntry.description.split(" — ")[0] : sourceEntry.description} into ${newEntries.length} entries.`
    );
  }

  function unsplitTransaction() {
    if (!splitEntry?.splitGroupId) {
      setSplitEntry(null);
      return;
    }
    setEntries((prev) => mergeSplitGroup(prev, splitEntry.splitGroupId));
    setSplitEntry(null);
    setImportNote("Split transaction merged back into one entry.");
  }

  function startListening() {
    if (!voiceSupported) {
      setVoiceNote("Voice input isn't supported in this browser. Try Chrome.");
      return;
    }
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setVoiceNote("");
      setVoiceTranscript("");
    };
    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setVoiceTranscript(transcript);
    };
    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error === "no-speech") {
        setVoiceNote("Didn't catch that. Tap the mic and try again.");
      } else if (event.error === "not-allowed" || event.error === "denied") {
        setVoiceNote("Microphone access was blocked. Allow it and retry.");
      } else {
        setVoiceNote("Voice input hit a snag. Try again.");
      }
    };
    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    recognition.start();
  }

  function stopListening() {
    if (recognitionRef.current) recognitionRef.current.stop();
  }

  useEffect(() => {
    if (!voiceTranscript || isListening) return;
    const { amount: parsedAmount, description, category: parsedCat } =
      parseVoiceText(voiceTranscript, formType, categoryRules);
    if (parsedAmount) setAmount(String(parsedAmount));
    if (description) setDesc(description);
    setCategory(parsedCat);
    setCategoryLocked(false);
    setVoiceNote(
      `Heard: "${voiceTranscript.trim()}" \u2014 review the fields below and add the entry.`
    );
    setVoiceTranscript("");
  }, [voiceTranscript, isListening, formType, categoryRules]);

  const weekRange = useMemo(() => getWeekRange(weekAnchor), [weekAnchor]);

  const years = useMemo(() => {
    const set = new Set(entries.map((e) => e.date.slice(0, 4)));
    set.add(todayStr().slice(0, 4));
    return Array.from(set).sort().reverse();
  }, [entries]);

  const months = useMemo(() => {
    const set = new Set(
      entries
        .filter((e) => e.date.slice(0, 4) === year)
        .map((e) => e.date.slice(0, 7))
    );
    const currentMonth = todayStr().slice(0, 7);
    if (currentMonth.slice(0, 4) === year) set.add(currentMonth);
    return Array.from(set).sort().reverse();
  }, [entries, year]);

  useEffect(() => {
    if (periodMode !== "month") return;
    if (months.length === 0) return;
    if (!months.includes(month)) setMonth(months[0]);
  }, [periodMode, months, month]);

  const globalSearchActive = Boolean(search.trim());

  const hiddenEntryCount = useMemo(
    () => entries.filter((e) => e.hidden).length,
    [entries]
  );

  const scopedEntries = useMemo(() => {
    let list = entries;
    if (!showHidden) {
      list = list.filter((e) => !e.hidden);
    }
    if (globalSearchActive) return list;
    if (filterAccount === "all") return list;
    return list.filter((e) => e.accountId === filterAccount);
  }, [entries, filterAccount, globalSearchActive, showHidden]);

  const periodEntries = useMemo(() => {
    let list;
    if (periodMode === "year") {
      list = scopedEntries.filter((e) => e.date.slice(0, 4) === year);
    } else if (periodMode === "month") {
      list = scopedEntries.filter((e) => e.date.slice(0, 7) === month);
    } else {
      list = scopedEntries.filter(
        (e) => e.date >= weekRange.startStr && e.date <= weekRange.endStr
      );
    }
    if (periodDrillDay) {
      list = list.filter((e) => e.date === periodDrillDay);
    }
    if (periodMode === "year" && yearDrillMonth) {
      list = list.filter((e) => e.date.slice(0, 7) === yearDrillMonth);
    }
    return list;
  }, [scopedEntries, periodMode, year, month, weekRange, periodDrillDay, yearDrillMonth]);

  const periodLabel = periodDrillDay
    ? fmtDateFull(periodDrillDay)
    : periodMode === "year"
    ? year
    : periodMode === "month"
    ? monthLabel(month)
    : weekLabel(weekRange);

  function switchPeriodMode(mode) {
    setPeriodMode(mode);
    setPeriodDrillDay(null);
    setYearDrillMonth(null);
    setFilterCat("all");
  }

  function drillToYearView() {
    setPeriodMode("year");
    setPeriodDrillDay(null);
    setYearDrillMonth(null);
    setFilterCat("all");
  }

  function drillToMonth(ym) {
    setYear(ym.slice(0, 4));
    setMonth(ym);
    setPeriodMode("month");
    setPeriodDrillDay(null);
    setYearDrillMonth(null);
    setFilterCat("all");
  }

  function drillToWeek(dateStr) {
    setWeekAnchor(dateStr);
    setPeriodMode("week");
    setPeriodDrillDay(null);
    setYearDrillMonth(null);
    setFilterCat("all");
  }

  function drillToDay(dateStr) {
    setPeriodDrillDay(dateStr);
    setFilterCat("all");
  }

  function handleMainTabChange(tabId) {
    if (activeTab === "family" && tabId !== "family") {
      setFamilyAssetsUnlocked(false);
    }
    setActiveTab(tabId);
  }

  function drillToCategory(categoryId, type) {
    const togglingOff = filterCat === categoryId && filterType === type;
    const nextCat = togglingOff ? "all" : categoryId;
    const nextType = togglingOff ? "all" : type;

    if (periodMode === "year" && !periodDrillDay && activeTab === "overview") {
      setFilterType(nextType);
      setFilterCat(nextCat);
      setYearDrillMonth(null);
      if (nextCat !== "all") {
        setShowExpenseDetails(true);
        setShowInvestmentDetails(true);
        setShowIncomeDetails(true);
      }
      return;
    }

    setActiveTab("transactions");
    setFilterType(nextType);
    setFilterCat(nextCat);
    setYearDrillMonth(null);
  }

  function drillToYearCategoryMonth(ym) {
    setYearDrillMonth(ym);
    setActiveTab("transactions");
    setShowTransactions(true);
  }

  useEffect(() => {
    if (globalSearchActive) setActiveTab("transactions");
  }, [globalSearchActive]);

  function clearPeriodDrill() {
    setPeriodDrillDay(null);
    setYearDrillMonth(null);
    setFilterCat("all");
  }

  const displayEntries = useMemo(() => {
    if (globalSearchActive) {
      let list = entries;
      if (!showHidden) {
        list = list.filter((e) => !e.hidden);
      }
      return filterEntriesGlobal(list, search, catInfoFor, {
        type: filterType,
        category: filterCat,
      });
    }
    return periodEntries
      .filter((e) => filterType === "all" || e.type === filterType)
      .filter((e) => filterCat === "all" || e.category === filterCat)
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, [
    entries,
    periodEntries,
    filterType,
    filterCat,
    search,
    globalSearchActive,
    showHidden,
  ]);

  const expenseEntries = useMemo(
    () => displayEntries.filter((e) => e.type === "expense"),
    [displayEntries]
  );
  const investmentEntries = useMemo(
    () => displayEntries.filter((e) => e.type === "investment"),
    [displayEntries]
  );
  const incomeEntries = useMemo(
    () => displayEntries.filter((e) => e.type === "income"),
    [displayEntries]
  );

  function toggleEntrySelection(id) {
    setSelectedEntryIds((prev) =>
      prev.includes(id) ? prev.filter((entryId) => entryId !== id) : [...prev, id]
    );
  }

  function selectAllVisibleEntries() {
    setSelectedEntryIds(displayEntries.map((e) => e.id));
  }

  function clearEntrySelection() {
    setSelectedEntryIds([]);
    setBulkSelectMode(false);
    setBulkAssignAccountId("");
  }

  function bulkAssignAccount(accountId) {
    if (selectedEntryIds.length === 0) return;
    const ids = new Set(selectedEntryIds);
    const count = selectedEntryIds.length;
    setEntries((prev) =>
      prev.map((en) => {
        if (!ids.has(en.id)) return en;
        if (!accountId) {
          const { accountId: _removed, ...rest } = en;
          return rest;
        }
        return { ...en, accountId };
      })
    );
    setImportNote(
      `Assigned ${count} entr${count === 1 ? "y" : "ies"} to ${
        accountId ? accountLabel(accounts, accountId) || "account" : "no account"
      }.`
    );
    clearEntrySelection();
  }

  function renderEntryRows(list) {
    if (list.length === 0) {
      return (
        <div style={{ fontSize: 13, color: "var(--ledger-muted)", padding: "8px 0" }}>
          No entries in this section for the current view.
        </div>
      );
    }
    return (
      <div
        style={{
          border: "1px solid var(--ledger-border)",
          borderRadius: 8,
          overflow: "hidden",
          background: "var(--ledger-surface)",
        }}
      >
        {list.map((en, i) => (
          <LedgerEntryRow
            key={en.id}
            entry={en}
            cat={catInfoFor(en.type, en.category)}
            isFirst={i === 0}
            showBulkSelect={bulkSelectMode && accounts.length > 0}
            isSelected={selectedEntryIds.includes(en.id)}
            onToggleSelect={toggleEntrySelection}
            fmtDateFull={fmtDateFull}
            fmtMoney={fmtMoney}
            accountLabel={accountLabel}
            accounts={accounts}
            onToggleHidden={toggleEntryHidden}
            onSplit={openSplitModal}
            onEdit={handleEdit}
            onDelete={handleDelete}
          />
        ))}
      </div>
    );
  }

  const globalSearchTotals = useMemo(() => {
    if (!globalSearchActive) return null;
    const expense = displayEntries
      .filter((e) => e.type === "expense")
      .reduce((s, e) => s + e.amount, 0);
    const income = displayEntries
      .filter((e) => e.type === "income")
      .reduce((s, e) => s + e.amount, 0);
    const investment = displayEntries
      .filter((e) => e.type === "investment")
      .reduce((s, e) => s + e.amount, 0);
    return { expense, income, investment, count: displayEntries.length };
  }, [displayEntries, globalSearchActive]);

  const periodIncomeTotal = useMemo(
    () =>
      periodEntries
        .filter((e) => e.type === "income")
        .reduce((s, e) => s + e.amount, 0),
    [periodEntries]
  );
  const periodExpenseTotal = useMemo(
    () =>
      periodEntries
        .filter((e) => e.type === "expense")
        .reduce((s, e) => s + e.amount, 0),
    [periodEntries]
  );
  const periodInvestmentTotal = useMemo(
    () =>
      periodEntries
        .filter((e) => e.type === "investment")
        .reduce((s, e) => s + e.amount, 0),
    [periodEntries]
  );
  const periodNet =
    periodIncomeTotal - periodExpenseTotal - periodInvestmentTotal;

  const catTotals = useMemo(() => {
    const map = {};
    periodEntries
      .filter((e) => e.type === "expense")
      .forEach((e) => {
        map[e.category] = (map[e.category] || 0) + e.amount;
      });
    return Object.entries(map)
      .map(([id, total]) => ({ id, total, ...catMap[id] }))
      .sort((a, b) => b.total - a.total);
  }, [periodEntries]);

  const maxCatTotal = catTotals.length ? catTotals[0].total : 1;

  const savingTips = useMemo(
    () =>
      globalSearchActive
        ? []
        : buildSavingTips({
            entries,
            periodEntries,
            periodMode,
            periodLabel,
            month,
            budgets,
            catMap,
            periodIncomeTotal,
            periodExpenseTotal,
            periodInvestmentTotal,
            catTotals,
            savingsGoals,
          }),
    [
      entries,
      periodEntries,
      periodMode,
      periodLabel,
      month,
      budgets,
      periodIncomeTotal,
      periodExpenseTotal,
      periodInvestmentTotal,
      catTotals,
      savingsGoals,
      globalSearchActive,
    ]
  );

  const investmentTotals = useMemo(() => {
    const map = {};
    periodEntries
      .filter((e) => e.type === "investment")
      .forEach((e) => {
        map[e.category] = (map[e.category] || 0) + e.amount;
      });
    return Object.entries(map)
      .map(([id, total]) => ({ id, total, ...investmentCatMap[id] }))
      .filter((c) => c.label)
      .sort((a, b) => b.total - a.total);
  }, [periodEntries]);

  const maxInvestmentTotal = investmentTotals.length
    ? investmentTotals[0].total
    : 1;

  const incomeTotals = useMemo(() => {
    const map = {};
    periodEntries
      .filter((e) => e.type === "income")
      .forEach((e) => {
        map[e.category] = (map[e.category] || 0) + e.amount;
      });
    return Object.entries(map)
      .map(([id, total]) => ({ id, total, ...incomeCatMap[id] }))
      .filter((c) => c.label)
      .sort((a, b) => b.total - a.total);
  }, [periodEntries]);

  const maxIncomeTotal = incomeTotals.length ? incomeTotals[0].total : 1;

  const recurringSuggestions = useMemo(
    () =>
      globalSearchActive
        ? []
        : detectRecurringPatterns(
            entries.filter((e) => !e.hidden),
            { existingRecurring: recurring }
          ),
    [entries, recurring, globalSearchActive]
  );

  const monthlyExpenseTotals = useMemo(() => {
    if (periodMode !== "year" || filterCat !== "all") return [];
    const totals = Array.from({ length: 12 }, (_, i) => {
      const ym = `${year}-${String(i + 1).padStart(2, "0")}`;
      const total = scopedEntries
        .filter((e) => e.type === "expense" && e.date.slice(0, 7) === ym)
        .reduce((s, e) => s + e.amount, 0);
      return { ym, total, label: monthNameOnly(ym) };
    });
    return totals.filter((t) => t.total > 0);
  }, [scopedEntries, year, periodMode, filterCat]);

  const yearCategoryEntryType =
    filterType === "all" || filterType === "expense"
      ? "expense"
      : filterType === "investment"
      ? "investment"
      : "income";

  const yearCategoryMonthlyTotals = useMemo(() => {
    if (periodMode !== "year" || filterCat === "all" || globalSearchActive) return [];
    const totals = Array.from({ length: 12 }, (_, i) => {
      const ym = `${year}-${String(i + 1).padStart(2, "0")}`;
      const total = scopedEntries
        .filter(
          (e) =>
            e.type === yearCategoryEntryType &&
            e.category === filterCat &&
            e.date.slice(0, 7) === ym
        )
        .reduce((s, e) => s + e.amount, 0);
      return { ym, total, label: monthNameOnly(ym) };
    });
    return totals.filter((t) => t.total > 0);
  }, [
    scopedEntries,
    year,
    periodMode,
    filterCat,
    globalSearchActive,
    yearCategoryEntryType,
  ]);

  const maxYearCategoryMonthlyTotal = yearCategoryMonthlyTotals.length
    ? Math.max(...yearCategoryMonthlyTotals.map((t) => t.total))
    : 1;

  const yearCategoryYearTotal = useMemo(
    () => yearCategoryMonthlyTotals.reduce((sum, m) => sum + m.total, 0),
    [yearCategoryMonthlyTotals]
  );

  const yearCategoryMonthlyAverage = useMemo(() => {
    if (!yearCategoryMonthlyTotals.length) return 0;
    return yearCategoryYearTotal / yearCategoryMonthlyTotals.length;
  }, [yearCategoryMonthlyTotals, yearCategoryYearTotal]);

  const yearCategoryAverages = useMemo(() => {
    if (periodMode !== "year" || globalSearchActive) return null;

    function buildForType(entryType) {
      const map = {};
      for (const e of periodEntries) {
        if (e.type !== entryType) continue;
        const ym = e.date.slice(0, 7);
        if (!map[e.category]) {
          map[e.category] = { total: 0, months: new Set() };
        }
        map[e.category].total += e.amount;
        map[e.category].months.add(ym);
      }
      const averages = {};
      for (const [id, data] of Object.entries(map)) {
        averages[id] = data.total / (data.months.size || 1);
      }
      return averages;
    }

    return {
      expense: buildForType("expense"),
      investment: buildForType("investment"),
      income: buildForType("income"),
    };
  }, [periodEntries, periodMode, globalSearchActive]);

  const maxMonthlyTotal = monthlyExpenseTotals.length
    ? Math.max(...monthlyExpenseTotals.map((t) => t.total))
    : 1;

  const weeklyExpenseTotals = useMemo(() => {
    if (periodMode !== "month" || periodDrillDay) return [];
    return getWeeklyExpenseTotals(scopedEntries, month);
  }, [scopedEntries, month, periodMode, periodDrillDay]);

  const maxWeeklyTotal = weeklyExpenseTotals.length
    ? Math.max(...weeklyExpenseTotals.map((t) => t.total))
    : 1;

  const dailyExpenseTotals = useMemo(() => {
    if (periodMode !== "week" || periodDrillDay) return [];
    return getDailyExpenseTotals(
      scopedEntries,
      weekRange.startStr,
      weekRange.endStr
    );
  }, [scopedEntries, weekRange, periodMode, periodDrillDay]);

  const maxDailyTotal = dailyExpenseTotals.length
    ? Math.max(...dailyExpenseTotals.map((t) => t.total))
    : 1;

  const monthlyDrillTooltips = useMemo(() => {
    if (periodMode !== "year" || globalSearchActive || filterCat !== "all") return {};
    const buckets = Array.from({ length: 12 }, (_, i) => {
      const ym = `${year}-${String(i + 1).padStart(2, "0")}`;
      return {
        id: ym,
        title: formatBucketTooltipLabel({ key: ym, label: monthNameOnly(ym) }),
      };
    });
    const tips = buildTimeDrillBarTooltips(
      entries,
      buckets,
      catMap,
      "expense",
      (entry, bucket) => entry.date.slice(0, 7) === bucket.id
    );
    return Object.fromEntries(tips.map((tip) => [tip.id, tip]));
  }, [entries, year, periodMode, globalSearchActive, filterCat]);

  const yearCategoryMonthlyTooltips = useMemo(() => {
    if (periodMode !== "year" || filterCat === "all" || globalSearchActive) return {};
    const drillCatMap =
      yearCategoryEntryType === "income"
        ? incomeCatMap
        : yearCategoryEntryType === "investment"
        ? investmentCatMap
        : catMap;
    const buckets = Array.from({ length: 12 }, (_, i) => {
      const ym = `${year}-${String(i + 1).padStart(2, "0")}`;
      return {
        id: ym,
        title: formatBucketTooltipLabel({ key: ym, label: monthNameOnly(ym) }),
      };
    });
    const tips = buildTimeDrillBarTooltips(
      entries,
      buckets,
      drillCatMap,
      yearCategoryEntryType,
      (entry, bucket) =>
        entry.date.slice(0, 7) === bucket.id && entry.category === filterCat
    );
    return Object.fromEntries(tips.map((tip) => [tip.id, tip]));
  }, [
    entries,
    year,
    periodMode,
    filterCat,
    globalSearchActive,
    yearCategoryEntryType,
  ]);

  const weeklyDrillTooltips = useMemo(() => {
    if (periodMode !== "month" || periodDrillDay || globalSearchActive) return {};
    const buckets = weeklyExpenseTotals.map((week) => ({
      id: week.startStr,
      title: week.label,
    }));
    const tips = buildTimeDrillBarTooltips(
      entries,
      buckets,
      catMap,
      "expense",
      (entry, bucket) => {
        const range = getWeekRange(bucket.id);
        return (
          entry.date >= range.startStr &&
          entry.date <= range.endStr &&
          entry.date.slice(0, 7) === month
        );
      }
    );
    return Object.fromEntries(tips.map((tip) => [tip.id, tip]));
  }, [entries, month, periodMode, periodDrillDay, globalSearchActive, weeklyExpenseTotals]);

  const dailyDrillTooltips = useMemo(() => {
    if (periodMode !== "week" || periodDrillDay || globalSearchActive) return {};
    const buckets = dailyExpenseTotals.map((day) => ({
      id: day.date,
      title: formatBucketTooltipLabel({ key: day.date, label: day.label }),
    }));
    const tips = buildTimeDrillBarTooltips(
      entries,
      buckets,
      catMap,
      "expense",
      (entry, bucket) => entry.date === bucket.id
    );
    return Object.fromEntries(tips.map((tip) => [tip.id, tip]));
  }, [
    entries,
    periodMode,
    periodDrillDay,
    globalSearchActive,
    dailyExpenseTotals,
  ]);

  const cumulativeChartContext = useMemo(
    () => ({ year, month, weekRange, monthLabel, weekLabel }),
    [year, month, weekRange]
  );

  const cumulativeExpenseChart = useMemo(() => {
    if (globalSearchActive || periodDrillDay) return null;
    return buildCumulativeChartBundle(
      periodEntries,
      periodMode,
      cumulativeChartContext,
      "expense",
      catMap
    );
  }, [
    periodEntries,
    periodMode,
    cumulativeChartContext,
    globalSearchActive,
    periodDrillDay,
  ]);

  const cumulativeIncomeChart = useMemo(() => {
    if (globalSearchActive || periodDrillDay) return null;
    return buildCumulativeChartBundle(
      periodEntries,
      periodMode,
      cumulativeChartContext,
      "income",
      incomeCatMap
    );
  }, [
    periodEntries,
    periodMode,
    cumulativeChartContext,
    globalSearchActive,
    periodDrillDay,
  ]);

  const cumulativeInvestmentChart = useMemo(() => {
    if (globalSearchActive || periodDrillDay) return null;
    return buildCumulativeChartBundle(
      periodEntries,
      periodMode,
      cumulativeChartContext,
      "investment",
      investmentCatMap
    );
  }, [
    periodEntries,
    periodMode,
    cumulativeChartContext,
    globalSearchActive,
    periodDrillDay,
  ]);

  const cumulativeExpenseSubtitle = useMemo(
    () =>
      getCumulativeChartSubtitle(periodMode, "expense", cumulativeChartContext),
    [periodMode, cumulativeChartContext]
  );
  const cumulativeIncomeSubtitle = useMemo(
    () =>
      getCumulativeChartSubtitle(periodMode, "income", cumulativeChartContext),
    [periodMode, cumulativeChartContext]
  );
  const cumulativeInvestmentSubtitle = useMemo(
    () =>
      getCumulativeChartSubtitle(
        periodMode,
        "investment",
        cumulativeChartContext
      ),
    [periodMode, cumulativeChartContext]
  );

  const categoryRuleList = useMemo(
    () => filterCategoryRuleEntries(categoryRules, categoryRuleSearch, catInfoFor),
    [categoryRules, categoryRuleSearch]
  );

  const categoryRuleCount = Object.keys(categoryRules).length;

  function pruneCategoryRules() {
    const pruned = pruneUnusedCategoryRules(categoryRules, entries);
    const removed = categoryRuleCount - Object.keys(pruned).length;
    categoryRulesRef.current = pruned;
    setCategoryRules(pruned);
    setImportNote(
      removed > 0
        ? `Removed ${removed} unused categor${removed === 1 ? "y" : "ies"} rule${removed === 1 ? "" : "s"}.`
        : "No unused rules to remove."
    );
  }

  function clearAllCategoryRules() {
    categoryRulesRef.current = {};
    setCategoryRules({});
    setCategoryRuleSearch("");
    setImportNote("All category rules cleared.");
  }

  function updateBudgetDraft(id, value) {
    setBudgetDrafts((prev) => ({ ...prev, [id]: value }));
  }

  function commitBudget(id) {
    const raw = budgetDrafts[id];
    const num = parseFloat(raw);
    setBudgets((prev) => {
      const next = { ...prev };
      if (!raw || isNaN(num) || num <= 0) {
        delete next[id];
      } else {
        next[id] = num;
      }
      return next;
    });
  }

  function budgetValueFor(id) {
    if (budgetDrafts[id] !== undefined) return budgetDrafts[id];
    return budgets[id] ? String(budgets[id]) : "";
  }

  const monthIncomeForBudget = useMemo(
    () => sumMonthIncome(entries, month),
    [entries, month]
  );

  const avgIncomeForBudget = useMemo(
    () => averageMonthlyIncome(entries, month, 3),
    [entries, month]
  );

  const detectedHomeLoanEmi = useMemo(
    () => detectHomeLoanEmi(recurring, entries, { month }),
    [recurring, entries, month]
  );

  const suggestedBudgetIncome = monthIncomeForBudget || avgIncomeForBudget;

  const avgSpendingByCategory = useMemo(
    () => averageCategorySpending(entries, month, CATEGORIES.map((c) => c.id), 3),
    [entries, month]
  );

  const spendingByCategory = useMemo(() => {
    const map = {};
    for (const c of CATEGORIES) {
      map[c.id] = (catTotals.find((t) => t.id === c.id) || {}).total || 0;
    }
    return map;
  }, [catTotals]);

  const zeroSpendRebalancePreview = useMemo(
    () =>
      rebalanceZeroSpendBudgets(
        budgets,
        spendingByCategory,
        CATEGORIES.map((c) => c.id)
      ),
    [budgets, spendingByCategory]
  );

  const monthlyAllocationOverview = useMemo(() => {
    if (periodMode !== "month" || globalSearchActive) return null;
    const income =
      periodIncomeTotal > 0 ? periodIncomeTotal : suggestedBudgetIncome;
    return buildMonthlyAllocationOverview({
      income,
      spendingByCategory,
      investmentTotal: periodInvestmentTotal,
      modelId: budgetSettings.allocationModelId,
      incomeIsEstimated: periodIncomeTotal <= 0 && suggestedBudgetIncome > 0,
      budgetSettings,
    });
  }, [
    periodMode,
    globalSearchActive,
    periodIncomeTotal,
    suggestedBudgetIncome,
    spendingByCategory,
    periodInvestmentTotal,
    budgetSettings,
  ]);

  const allocationDrillData = useMemo(() => {
    if (periodMode !== "month" || globalSearchActive) return null;
    const groups = groupEntriesForAllocationDrill(periodEntries, budgetSettings);
    return {
      drillGroups: groups,
      categoryTotalsByBucket: {
        needs: categoryTotalsInBucket(groups.needs, catMap),
        wants: categoryTotalsInBucket(groups.wants, catMap),
        investment: categoryTotalsInBucket(groups.investment, investmentCatMap),
      },
    };
  }, [periodMode, globalSearchActive, periodEntries, budgetSettings]);

  function handleBudgetSettingsChange(partial) {
    setBudgetSettings((prev) => normalizeBudgetSettings({ ...prev, ...partial }));
  }

  function handleCategoryBucketChange(categoryId, bucket) {
    setBudgetSettings((prev) => setCategoryBucketInSettings(prev, categoryId, bucket));
  }

  function handleUseCategoryAvg(categoryId, amount) {
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) return;
    setBudgets((prev) => ({ ...prev, [categoryId]: num }));
    setBudgetDrafts((prev) => {
      const next = { ...prev };
      delete next[categoryId];
      return next;
    });
  }

  function setupMonthlyBudgets() {
    const categoryIds = CATEGORIES.map((c) => c.id);
    const categoryBuckets = resolveCategoryBuckets(categoryIds, budgetSettings);
    const method = budgetSettings.budgetMethod || "rule";

    if (method === "avg-spend") {
      const avgBudgets = averageCategorySpending(entries, month, categoryIds, 3);
      const nextBudgets = {};
      for (const id of categoryIds) {
        nextBudgets[id] = categoryBuckets[id] === "skip" ? 0 : avgBudgets[id] || 0;
      }
      setBudgets(nextBudgets);
      setBudgetDrafts({});
      setImportNote("Category limits set from your 3-month average spending.");
      return;
    }

    const customIncome = parseFloat(budgetCustomIncome);
    const income =
      Number.isFinite(customIncome) && customIncome > 0
        ? customIncome
        : suggestedBudgetIncome;

    if (!income || income <= 0) {
      setImportNote("Add income entries or enter your monthly income above.");
      return;
    }

    const customEmi = parseFloat(budgetEmiInput);
    const emi =
      Number.isFinite(customEmi) && customEmi > 0
        ? customEmi
        : budgetSettings.housingEmiAmount || detectedHomeLoanEmi?.amount || null;

    const result = computeBudgetAllocation({
      monthlyIncome: income,
      modelId: budgetSettings.allocationModelId || "50-30-20",
      categoryIds,
      housingEmiAmount: emi,
      categoryBuckets,
    });

    setBudgets(result.budgets);
    setBudgetDrafts({});
    if (emi) {
      setBudgetSettings((prev) => ({ ...prev, housingEmiAmount: emi }));
      if (budgetEmiInput === "") setBudgetEmiInput(String(emi));
    }
    const modelLabel =
      result.model?.label?.split("—")[0]?.trim() || budgetSettings.allocationModelId;
    setImportNote(
      `Budgets set from ${fmtMoney(income)} income (${modelLabel})` +
        (emi ? ` · Housing = EMI ${fmtMoney(emi)}` : "") +
        "."
    );
  }

  function moveUnusedBudgets() {
    const result = rebalanceZeroSpendBudgets(
      budgets,
      spendingByCategory,
      CATEGORIES.map((c) => c.id)
    );
    if (!result.applied) {
      if (result.reason === "no_over_budget") {
        setImportNote("No over-budget categories to move unused limits into.");
      }
      return;
    }
    setBudgets(result.budgets);
    setBudgetDrafts({});
    const from = result.donors
      .map((d) => `${catMap[d.id]?.label || d.id} (${fmtMoney(d.amount)})`)
      .join(", ");
    const to = result.recipients
      .map((r) => `${catMap[r.id]?.label || r.id} (+${fmtMoney(r.amount)})`)
      .join(", ");
    setImportNote(`Moved ${fmtMoney(result.pool)} from unused limits: ${from} → ${to}.`);
  }

  async function persistStatementProfile(columns, mapping, dateFormat = "DMY") {
    if (!mappingIsValid(mapping) || !storageHydrated) return;
    const signature = columnSignature(columns);
    setStatementProfiles((prev) => {
      const next = {
        ...prev,
        [signature]: { mapping, dateFormat },
      };
      window.storage
        .set("ledger-statement-profiles", JSON.stringify(next))
        .catch(() => {});
      return next;
    });
  }

  function openStatementImport({ columns, rows, fileName }) {
    if (rows.length === 0) {
      setImportNote("Statement is empty.");
      return;
    }
    const profile = resolveStatementProfile(statementProfiles, columns);
    setStatementImport({
      fileName,
      columns,
      rows,
      mapping: profile.mapping,
      dateFormat: profile.dateFormat,
      mappingRemembered:
        profilesLoaded &&
        Boolean(statementProfiles[columnSignature(columns)]),
    });
  }

  async function processStatementFile(file) {
    if (!file) return;

    setImportNote("");
    try {
      const parsed = await readStatementFile(file);
      openStatementImport(parsed);
    } catch (err) {
      setImportNote(err.message || "Could not read the statement file.");
      console.error(err);
    }
  }

  function handleStatementPasteSubmit() {
    setImportNote("");
    try {
      const parsed = readStatementFromText(statementPasteText);
      setStatementPasteOpen(false);
      setStatementPasteText("");
      openStatementImport(parsed);
    } catch (err) {
      setImportNote(err.message || "Could not parse the pasted CSV.");
      console.error(err);
    }
  }

  async function handleStatementFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    await processStatementFile(file);
  }

  function handleStatementDrop(e) {
    e.preventDefault();
    setStatementDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processStatementFile(file);
  }

  function updateStatementMapping(field, column) {
    setStatementImport((prev) =>
      prev
        ? {
            ...prev,
            mapping: { ...prev.mapping, [field]: column },
          }
        : prev
    );
  }

  function handleStatementPreview() {
    if (!statementImport) return;
    const result = parseStatementWithMapping(
      statementImport.rows,
      statementImport.mapping,
      entriesRef.current,
      categoryRulesRef.current,
      statementImport.dateFormat || "DMY"
    );
    if (result.rows.length === 0 && result.errors.length === 0) {
      setImportNote("No transactions found with the current column mapping.");
      return;
    }
    persistStatementProfile(
      statementImport.columns,
      statementImport.mapping,
      statementImport.dateFormat || "DMY"
    );
    setImportPreview(
      createImportPreviewState(
        result,
        {
          fileName: statementImport.fileName,
          source: "statement",
          dateFormat: statementImport.dateFormat || "DMY",
        },
        entriesRef.current
      )
    );
    setStatementImport(null);
  }

  async function handleImportFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setImportNote("");
    try {
      const result = await parseExcelFile(file, entriesRef.current, categoryRules);
      if (result.rows.length === 0 && result.errors.length === 0) {
        setImportNote("No rows found to import.");
        return;
      }
      setImportPreview(
        createImportPreviewState(result, { fileName: file.name }, entriesRef.current)
      );
    } catch (err) {
      setImportNote("Import failed. Check that the file matches the IDL format.");
      console.error(err);
    }
  }

  function patchImportPreviewRow(previewId, patch) {
    setImportPreview((prev) => {
      if (!prev) return prev;
      let rows = updateImportPreviewRow(prev.rows, previewId, {
        ...patch,
        ...(patch.category !== undefined ? { categoryOverridden: true } : {}),
      });
      if (patch.type) {
        rows = rows.map((row) => {
          if (row.previewId !== previewId) return row;
          const cats = catsForType(row.type);
          if (!cats.some((c) => c.id === row.category)) {
            return { ...row, category: cats[0].id };
          }
          return row;
        });
      }
      const affectsDuplicate =
        patch.date !== undefined ||
        patch.amount !== undefined ||
        patch.type !== undefined;
      if (affectsDuplicate) {
        rows = refreshImportPreviewDuplicates(rows, entriesRef.current);
      }
      return { ...prev, rows };
    });
    if (
      patch.included !== undefined ||
      patch.date !== undefined ||
      patch.amount !== undefined
    ) {
      setImportForceConfirm(null);
    }
  }

  function setAllImportRowsIncluded(included) {
    setImportForceConfirm(null);
    setImportPreview((prev) =>
      prev
        ? { ...prev, rows: setAllImportPreviewIncluded(prev.rows, included) }
        : prev
    );
  }

  function addAccount(name, type) {
    const account = createAccount(name, type);
    if (!account) return false;
    setAccounts((prev) => [...prev, account]);
    return true;
  }

  function removeAccount(id) {
    setAccounts((prev) => prev.filter((a) => a.id !== id));
    if (filterAccount === id) setFilterAccount("all");
    if (formAccountId === id) setFormAccountId("");
    if (importAccountId === id) setImportAccountId("");
    setEntries((prev) =>
      prev.map((e) => (e.accountId === id ? { ...e, accountId: undefined } : e))
    );
  }

  function addSavingsGoal(payload) {
    const goal = createSavingsGoal(payload);
    if (!goal) return false;
    setSavingsGoals((prev) => [...prev, goal]);
    return true;
  }

  function updateSavingsGoal(id, patch) {
    setSavingsGoals((prev) =>
      prev.map((g) => (g.id === id ? { ...g, ...patch } : g))
    );
  }

  function removeSavingsGoal(id) {
    setSavingsGoals((prev) => prev.filter((g) => g.id !== id));
  }

  function addFamilyMember(name) {
    const member = createFamilyMember(name);
    if (!member) return false;
    setFamilyFinance((prev) => ({
      ...prev,
      members: [...prev.members, member],
    }));
    return true;
  }

  function removeFamilyMember(id) {
    setFamilyFinance((prev) => ({
      members: prev.members.filter((m) => m.id !== id),
      records: prev.records.filter((r) => r.memberId !== id),
    }));
  }

  function addFamilyFinanceRecord(payload) {
    const record = createFinancialRecord(payload);
    if (!record) return false;
    setFamilyFinance((prev) => ({
      ...prev,
      records: [...prev.records, record],
    }));
    return true;
  }

  function updateFamilyFinanceRecord(id, patch) {
    setFamilyFinance((prev) => ({
      ...prev,
      records: prev.records.map((r) => {
        if (r.id !== id) return r;
        const merged = { ...r, ...patch, updatedAt: new Date().toISOString() };
        const normalized = financialRecordFieldsFromForm(merged);
        return normalized ? { ...r, ...normalized, updatedAt: merged.updatedAt } : r;
      }),
    }));
  }

  function removeFamilyFinanceRecord(id) {
    setFamilyFinance((prev) => ({
      ...prev,
      records: prev.records.filter((r) => r.id !== id),
    }));
  }

  function bulkImportFamilyFinanceRegistry(nextRegistry) {
    setFamilyFinance(normalizeFamilyFinanceRegistry(nextRegistry));
  }

  function addHouseholdOtherDetail(fields) {
    const detail = createHouseholdOtherDetail(fields);
    if (!detail) return false;
    setFamilyFinance((prev) => ({
      ...prev,
      otherDetails: [...(prev.otherDetails || []), detail],
    }));
    return true;
  }

  function updateHouseholdOtherDetail(id, patch) {
    setFamilyFinance((prev) => ({
      ...prev,
      otherDetails: (prev.otherDetails || []).map((d) => {
        if (d.id !== id) return d;
        const merged = { ...d, ...patch, updatedAt: new Date().toISOString() };
        const normalized = householdOtherDetailFieldsFromForm(merged);
        return normalized ? { ...d, ...normalized, updatedAt: merged.updatedAt } : d;
      }),
    }));
  }

  function removeHouseholdOtherDetail(id) {
    setFamilyFinance((prev) => ({
      ...prev,
      otherDetails: (prev.otherDetails || []).filter((d) => d.id !== id),
    }));
  }

  function openPeriodReport() {
    setPeriodReport(
      buildPeriodReport({
        periodLabel,
        periodEntries,
        budgets,
        catInfoFor,
        expenseCategories: CATEGORIES,
      })
    );
  }

  function printPeriodReport() {
    window.print();
  }

  function addRecurringSuggestion(suggestion) {
    setRecurring((prev) => [...prev, suggestionToRecurringTemplate(suggestion)]);
  }

  function confirmImport(forceDuplicates = false) {
    if (!importPreview) return;
    const accountId =
      importPreview.accountId || importAccountId || undefined;
    const imported = buildEntriesFromPreview(importPreview.rows).map((entry) =>
      accountId ? { ...entry, accountId } : entry
    );
    const forceIncludedDuplicates = getIncludedDuplicateRows(importPreview.rows);

    if (!forceDuplicates && forceIncludedDuplicates.length > 0) {
      setImportForceConfirm({ count: forceIncludedDuplicates.length });
      return;
    }

    setImportForceConfirm(null);
    const allowDateAmountDuplicates =
      forceDuplicates && forceIncludedDuplicates.length > 0;
    const addedEntries = allowDateAmountDuplicates
      ? imported
      : imported.filter((entry) => isNewImportEntry(entry, entries));

    if (addedEntries.length > 0) {
      setEntries((prev) =>
        mergeImportedEntries(prev, imported, { allowDateAmountDuplicates })
      );
      const rowsToLearn = importPreview.rows.filter(
        (row) =>
          row.included &&
          row.categoryOverridden &&
          !getRowValidationError(row)
      );
      if (rowsToLearn.length > 0) {
        learnCategoryRulesFromEntries(
          rowsToLearn.map((row) => ({
            description: row.description,
            type: row.type,
            category: row.category,
          }))
        );
      }
    }

    if (importPreview.errors.length > 0) {
      console.warn("Import parse errors:", importPreview.errors);
    }

    setImportConfirm({
      ...buildImportConfirmationSummary({
        rows: importPreview.rows,
        errors: importPreview.errors,
        fileName: importPreview.fileName,
        mergedEntries: addedEntries,
        mergedCount: addedEntries.length,
      }),
      label: defaultImportLabel(importPreview.fileName),
      dateAmountWarningCount: allowDateAmountDuplicates
        ? forceIncludedDuplicates.length
        : 0,
    });
    setImportPreview(null);
  }

  function finishImportConfirm() {
    if (!importConfirm) return;
    const trimmedLabel = String(importConfirm.label || "").trim();
    if (trimmedLabel && importConfirm.importedIds.length > 0) {
      const ids = new Set(importConfirm.importedIds);
      setEntries((prev) =>
        prev.map((entry) =>
          ids.has(entry.id) ? { ...entry, label: trimmedLabel } : entry
        )
      );
    }

    const { mergedCount, attemptedCount, stats, parseErrors } = importConfirm;
    const parts = [];
    if (mergedCount > 0) {
      parts.push(`Imported ${mergedCount} new entr${mergedCount === 1 ? "y" : "ies"}`);
      if (trimmedLabel) parts.push(`tagged "${trimmedLabel}"`);
    } else if (attemptedCount > 0) {
      parts.push("No new entries added (all selected rows already exist)");
    } else {
      parts.push("Nothing imported");
    }
    if (stats.included > attemptedCount) {
      parts.push(
        `${stats.included - attemptedCount} selected row${stats.included - attemptedCount === 1 ? "" : "s"} skipped (invalid fields)`
      );
    }
    if (stats.total - stats.included > 0) {
      parts.push(`${stats.total - stats.included} excluded`);
    }
    if (parseErrors > 0) {
      parts.push(
        `${parseErrors} source row${parseErrors === 1 ? "" : "s"} could not be parsed`
      );
    }
    if (importConfirm.dateAmountWarningCount > 0) {
      parts.push(
        `${importConfirm.dateAmountWarningCount} duplicate entr${importConfirm.dateAmountWarningCount === 1 ? "y" : "ies"} imported anyway`
      );
    }
    setImportNote(parts.join("; ") + ".");
    setImportConfirm(null);
  }

  function buildCurrentBackup() {
    return createBackup({
      entries,
      budgets,
      recurring,
      categoryRules,
      accounts,
      savingsGoals,
      familyFinance,
    });
  }

  function exportBackup() {
    downloadBackup(buildCurrentBackup());
    setBackupNote("Full backup downloaded.");
  }

  async function runDriveBackup({
    manual = false,
    forceAuth = false,
    scheduled = false,
  } = {}) {
    if (!cloudSync || !userHasGoogleProvider(user)) {
      setBackupNote("Sign in with Google to back up to Drive.");
      return false;
    }
    if (driveBackupBusy) return false;

    const interactive = manual || forceAuth;
    setDriveBackupBusy(true);
    if (manual) setBackupNote("");
    try {
      const result = await runGoogleDriveBackup({
        auth,
        googleProvider,
        backup: buildCurrentBackup(),
        schedule: backupSchedule,
        forceAuth,
        interactive,
        allowInteractiveFallback: scheduled && !interactive,
      });
      const nextSchedule = markBackupCompleted({
        ...backupSchedule,
        driveFolderId: result.folderId,
      });
      setBackupSchedule(nextSchedule);
      setBackupNote(
        manual
          ? `Backup saved to Google Drive (${result.uploaded.name}).`
          : `Scheduled backup saved to Google Drive (${result.uploaded.name}).`
      );
      return true;
    } catch (err) {
      const authRequired = err?.code === "drive/auth-required";
      const message = err?.message || "Google Drive backup failed.";
      if (manual) {
        setBackupNote(message);
        console.error(err);
      } else if (authRequired) {
        setBackupNote(
          "Scheduled backup needs Google Drive access. Use “Backup to Drive now” to sign in, or allow the prompt when due."
        );
      } else {
        setBackupNote(`Scheduled backup skipped: ${message}`);
        console.warn(err);
      }
      return false;
    } finally {
      setDriveBackupBusy(false);
    }
  }

  async function enableDriveBackupSchedule() {
    if (!cloudSync || !userHasGoogleProvider(user)) {
      setBackupNote("Sign in with Google to use scheduled Drive backup.");
      return;
    }
    const ok = await runDriveBackup({ manual: true, forceAuth: true });
    if (ok) {
      setBackupSchedule((prev) => ({ ...prev, enabled: true }));
    }
  }

  useEffect(() => {
    if (
      !storageHydrated ||
      !backupScheduleLoaded ||
      !cloudSync ||
      !userHasGoogleProvider(user) ||
      !backupSchedule.enabled
    ) {
      return;
    }

    const SCHEDULED_CHECK_MS = 30 * 60 * 1000;

    function tryScheduledBackup() {
      if (!shouldRunScheduledBackup(backupSchedule)) return;
      const todayKey = getLocalDateKey();
      if (scheduledBackupDayRef.current === todayKey) return;

      scheduledBackupDayRef.current = todayKey;
      runDriveBackup({ manual: false, scheduled: true }).then((ok) => {
        if (!ok) scheduledBackupDayRef.current = null;
      });
    }

    tryScheduledBackup();
    const timer = setInterval(tryScheduledBackup, SCHEDULED_CHECK_MS);
    return () => clearInterval(timer);
  }, [
    storageHydrated,
    backupScheduleLoaded,
    cloudSync,
    user,
    backupSchedule.enabled,
    backupSchedule.lastBackupAt,
    backupSchedule.frequency,
  ]);

  async function handleRestoreBackup(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setBackupNote("");
    try {
      const text = await file.text();
      const data = parseBackupFile(text);
      setEntries(data.entries.map((en) => ({ type: "expense", ...en })));
      setBudgets(data.budgets);
      setRecurring(data.recurring);
      setCategoryRules(data.categoryRules);
      setAccounts(normalizeAccounts(data.accounts));
      setSavingsGoals(normalizeSavingsGoals(data.savingsGoals));
      setFamilyFinance(normalizeFamilyFinanceRegistry(data.familyFinance));
      setBackupNote(
        `Restored backup from ${data.exportedAt ? data.exportedAt.slice(0, 10) : "file"} (${data.entries.length} entries${data.appVersion ? `, app v${data.appVersion}` : ""}).`
      );
    } catch (err) {
      setBackupNote(err.message || "Restore failed.");
    }
  }

  function exportCSV() {
    const header = ["Date", "Type", "Category", "Account", "Description", "Amount (INR)"];
    const rows = displayEntries.map((en) => {
      const info = catInfoFor(en.type, en.category);
      return [
        en.date,
        en.type,
        info ? info.label : en.category,
        accountLabel(accounts, en.accountId) || "",
        en.description,
        en.amount.toFixed(2),
      ];
    });
    const csv = [header, ...rows]
      .map((r) => r.map(csvValue).join(","))
      .join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const periodTag =
      periodMode === "year"
        ? year
        : periodMode === "month"
        ? month
        : `${weekRange.startStr}_to_${weekRange.endStr}`;
    a.href = url;
    a.download = `ledger-${periodTag}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  const categoryFilterOptions = useMemo(() => {
    if (filterType === "income") return INCOME_CATEGORIES;
    if (filterType === "expense") return CATEGORIES;
    if (filterType === "investment") return INVESTMENT_CATEGORIES;
    return null;
  }, [filterType]);

  function updateImportPreviewDateFormat(dateFormat) {
    setImportPreview((prev) => {
      if (!prev || prev.source !== "statement") return prev;
      let rows = reparseImportPreviewDates(prev.rows, dateFormat);
      rows = refreshImportPreviewDuplicates(rows, entriesRef.current);
      return { ...prev, dateFormat, rows };
    });
  }

  const statementDateSamples = useMemo(() => {
    if (!statementImport?.mapping?.date) return [];
    return previewStatementDates(
      statementImport.rows,
      statementImport.mapping,
      statementImport.dateFormat || "DMY"
    );
  }, [statementImport]);

  const importPreviewStats = useMemo(
    () => (importPreview ? getImportPreviewStats(importPreview.rows) : null),
    [importPreview]
  );

  const activeCategoryLabel =
    filterCat !== "all"
      ? catInfoFor(filterType === "all" ? "expense" : filterType, filterCat)?.label
      : null;

  const activeCategoryColor =
    filterCat !== "all"
      ? catInfoFor(filterType === "all" ? "expense" : filterType, filterCat)?.color ||
        "#3C6E91"
      : "#3C6E91";

  function renderDrillBreadcrumbs() {
    if (globalSearchActive) return null;
    const showDrill =
      periodDrillDay || filterCat !== "all" || (periodMode === "year" && yearDrillMonth);
    if (!showDrill) return null;

    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          flexWrap: "wrap",
          marginBottom: 16,
          fontSize: 12.5,
        }}
      >
        <span style={{ color: "var(--ledger-muted)", fontWeight: 600 }}>Drill-down:</span>
        {periodMode === "year" && !periodDrillDay && (
          <>
            <button type="button" className="drill-crumb" onClick={drillToYearView}>
              {year}
            </button>
            {filterCat !== "all" && (
              <>
                <span style={{ color: "var(--ledger-text-tertiary)" }}>›</span>
                <button
                  type="button"
                  className={`drill-crumb${yearDrillMonth ? "" : " drill-crumb-active"}`}
                  onClick={() => {
                    setYearDrillMonth(null);
                    setActiveTab("overview");
                  }}
                >
                  {activeCategoryLabel}
                </button>
              </>
            )}
            {yearDrillMonth && (
              <>
                <span style={{ color: "var(--ledger-text-tertiary)" }}>›</span>
                <button type="button" className="drill-crumb drill-crumb-active">
                  {monthNameOnly(yearDrillMonth)}
                </button>
              </>
            )}
          </>
        )}
        {periodMode === "month" && (
          <>
            <button type="button" className="drill-crumb" onClick={drillToYearView}>
              {year}
            </button>
            <span style={{ color: "var(--ledger-text-tertiary)" }}>›</span>
            <button
              type="button"
              className={`drill-crumb${periodDrillDay ? "" : " drill-crumb-active"}`}
              onClick={() => drillToMonth(month)}
            >
              {monthNameOnly(month)}
            </button>
          </>
        )}
        {periodMode === "week" && (
          <button
            type="button"
            className={`drill-crumb${periodDrillDay ? "" : " drill-crumb-active"}`}
            onClick={() => {
              if (periodDrillDay) setPeriodDrillDay(null);
            }}
          >
            {weekLabel(weekRange)}
          </button>
        )}
        {periodDrillDay && (
          <>
            {(periodMode === "month" || periodMode === "week") && (
              <span style={{ color: "var(--ledger-text-tertiary)" }}>›</span>
            )}
            <button type="button" className="drill-crumb drill-crumb-active">
              {fmtDateFull(periodDrillDay)}
            </button>
          </>
        )}
        {activeCategoryLabel && periodMode !== "year" && (
          <>
            <span style={{ color: "var(--ledger-text-tertiary)" }}>·</span>
            <button
              type="button"
              className="drill-crumb drill-crumb-active"
              onClick={() => setFilterCat("all")}
            >
              {activeCategoryLabel} ✕
            </button>
          </>
        )}
        <button
          type="button"
          className="drill-crumb"
          style={{ color: "#3C6E91" }}
          onClick={clearPeriodDrill}
        >
          Clear
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        fontFamily: "'Inter', sans-serif",
        background: "var(--ledger-bg)",
        minHeight: "100vh",
        padding: "0",
        color: "var(--ledger-text)",
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Inter:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500;600&display=swap');
        * { box-sizing: border-box; }
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.4; transform: scale(1.3); }
        }
        .ledger-input, .ledger-select {
          font-family: 'Inter', sans-serif;
          background: var(--ledger-surface);
          border: 1px solid var(--ledger-border);
          border-radius: 4px;
          padding: 9px 10px;
          font-size: 14px;
          color: var(--ledger-text);
          width: 100%;
          outline: none;
        }
        .ledger-input:focus, .ledger-select:focus {
          border-color: #C08A28;
          box-shadow: 0 0 0 3px var(--ledger-focus-ring);
        }
        .ledger-btn {
          font-family: 'Inter', sans-serif;
          font-weight: 600;
          font-size: 13px;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          background: var(--ledger-btn-primary-bg);
          color: var(--ledger-btn-primary-text);
          border: none;
          border-radius: 4px;
          padding: 11px 18px;
          cursor: pointer;
          transition: opacity 0.15s ease;
        }
        .ledger-btn:hover { opacity: 0.85; }
        .ledger-btn-ghost {
          background: transparent;
          color: var(--ledger-text-secondary);
          border: 1px solid var(--ledger-border);
        }
        .ledger-btn-ghost:hover { background: var(--ledger-btn-ghost-hover); opacity: 1; }
        .import-preview-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
        .import-preview-table th {
          position: sticky;
          top: 0;
          background: var(--ledger-bg);
          z-index: 1;
          text-align: left;
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: var(--ledger-muted);
          padding: 8px 6px;
          border-bottom: 1px solid var(--ledger-border);
        }
        .import-preview-table td {
          padding: 6px;
          border-bottom: 1px dashed var(--ledger-border-light);
          vertical-align: middle;
        }
        .import-preview-table tr.row-excluded td { opacity: 0.45; }
        .import-preview-table tr.row-duplicate td { background: var(--ledger-row-dup); }
        .import-preview-table tr.row-invalid td { background: var(--ledger-row-invalid); }
        .ledger-page {
          max-width: none;
          width: 100%;
          margin: 0;
          padding: 16px 12px 48px;
          box-sizing: border-box;
        }
        .family-assets-page {
          width: 100%;
          background: var(--ledger-surface);
          border: 1px solid var(--ledger-border);
          border-radius: 0;
          border-left: none;
          border-right: none;
          padding: 14px 16px 18px;
          margin-bottom: 20px;
          box-sizing: border-box;
        }
        .family-assets-summary-grid {
          display: grid;
          grid-template-columns: minmax(200px, 1.4fr) repeat(3, minmax(0, 1fr));
          gap: 10px;
          margin-bottom: 16px;
          align-items: stretch;
        }
        @media (max-width: 960px) {
          .family-assets-summary-grid {
            grid-template-columns: 1fr 1fr;
          }
          .family-assets-summary-grid > :first-child {
            grid-column: 1 / -1;
          }
        }
        @media (max-width: 560px) {
          .family-assets-summary-grid { grid-template-columns: 1fr; }
        }
        .family-assets-grid-toolbar {
          display: flex;
          justify-content: flex-end;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 10px;
        }
        .family-assets-grouped {
          display: flex;
          flex-direction: column;
          gap: 0;
        }
        .family-assets-type-grid {
          margin-bottom: 22px;
        }
        .family-assets-type-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
          padding: 10px 14px;
          background: var(--ledger-fill);
          border: 1px solid var(--ledger-border);
          border-radius: 6px 6px 0 0;
        }
        .family-assets-table-wrap {
          overflow-x: auto;
          overflow-y: visible;
          -webkit-overflow-scrolling: touch;
          border: 1px solid var(--ledger-border);
          border-radius: 6px;
          background: var(--ledger-surface);
          width: 100%;
          max-width: 100%;
        }
        .family-assets-table-wrap--embedded {
          border-radius: 0 0 6px 6px;
          border-top: none;
        }
        .family-assets-table {
          border-collapse: collapse;
          font-size: 12.5px;
          table-layout: fixed;
        }
        .family-assets-table { font-size: 13px; }
        .family-assets-table--holdings { width: 100%; }
        .family-assets-col-grow { width: auto; }
        .family-assets-td-grow,
        .family-assets-table--holdings .family-assets-td-title {
          max-width: none;
          white-space: normal;
          overflow: visible;
          text-overflow: unset;
        }
        .family-assets-table--holdings .family-assets-th:not(.family-assets-th-actions),
        .family-assets-table--holdings .family-assets-td:not(.family-assets-td-title):not(.family-assets-td-actions):not(.family-assets-td-grow),
        .family-assets-table--other-details .family-assets-th:not(.family-assets-th-actions),
        .family-assets-table--other-details .family-assets-td:not(.family-assets-td-title):not(.family-assets-td-actions) {
          max-width: 0;
        }
        .family-assets-th--wrap {
          white-space: normal;
          line-height: 1.25;
          vertical-align: bottom;
        }
        .family-assets-th--wrap .family-assets-sort-btn {
          white-space: normal;
          line-height: 1.25;
        }
        .family-assets-th-filter {
          background: var(--ledger-surface);
          padding: 6px 8px;
          border-bottom: 1px solid var(--ledger-border);
          vertical-align: middle;
        }
        .family-assets-filter-input {
          width: 100%;
          min-width: 0;
          padding: 5px 7px;
          font-size: 11.5px;
        }
        .family-assets-filter-row .family-assets-th-filter {
          font-weight: 400;
        }
        .family-assets-th {
          background: var(--ledger-fill);
          font-weight: 700;
          font-size: 12px;
          color: var(--ledger-text);
          padding: 8px 10px;
          border-bottom: 1px solid var(--ledger-border);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .family-assets-th-actions {
          width: 52px;
          min-width: 52px;
          max-width: 52px;
          text-align: center;
          padding-left: 6px;
          padding-right: 6px;
        }
        .family-assets-sort-btn {
          background: none;
          border: none;
          padding: 0;
          font: inherit;
          font-weight: 700;
          color: inherit;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }
        .family-assets-sort-arrow { font-size: 9px; color: var(--ledger-muted); }
        .family-assets-td {
          padding: 8px 10px;
          border-bottom: 1px solid var(--ledger-border-light);
          color: var(--ledger-text);
          vertical-align: middle;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .family-assets-td-title {
          word-break: break-word;
          white-space: normal;
          max-width: none;
          overflow: visible;
          text-overflow: unset;
        }
        .family-assets-table tbody tr:nth-child(even) td { background: var(--ledger-bg); }
        .family-assets-table tbody tr:nth-child(odd) td { background: var(--ledger-surface); }
        .family-assets-table tbody tr:hover td { background: var(--ledger-btn-ghost-hover); }
        .family-assets-name { color: #9E4F4F; font-weight: 600; }
        .family-assets-td-mono { font-family: 'IBM Plex Mono', monospace; font-size: 12px; }
        .family-assets-td-num {
          text-align: right;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 12px;
          white-space: nowrap;
        }
        .family-assets-td-actions {
          width: 52px;
          min-width: 52px;
          max-width: 52px;
          text-align: center;
          vertical-align: middle;
          overflow: visible;
          position: relative;
          padding-left: 6px;
          padding-right: 6px;
          white-space: normal;
        }
        .family-assets-actions-menu {
          position: relative;
          display: inline-flex;
          justify-content: center;
        }
        .family-assets-actions-menu--right .family-assets-actions-menu-panel {
          right: 0;
          left: auto;
        }
        .family-assets-actions-menu-trigger {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 36px;
          height: 36px;
          padding: 0;
          border: 1px solid var(--ledger-border);
          border-radius: 6px;
          background: var(--ledger-surface);
          cursor: pointer;
          color: var(--ledger-text);
        }
        .family-assets-actions-menu-trigger:hover,
        .family-assets-actions-menu-trigger[aria-expanded="true"] {
          background: var(--ledger-btn-ghost-hover);
          border-color: var(--ledger-muted);
        }
        .family-assets-actions-menu-burger {
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 4px;
          width: 16px;
        }
        .family-assets-actions-menu-burger span {
          display: block;
          height: 2px;
          border-radius: 1px;
          background: currentColor;
        }
        .family-assets-actions-menu-panel {
          position: absolute;
          top: calc(100% + 4px);
          z-index: 40;
          min-width: 168px;
          padding: 4px 0;
          border: 1px solid var(--ledger-border);
          border-radius: 6px;
          background: var(--ledger-surface);
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
        }
        .family-assets-actions-menu-item {
          display: block;
          width: 100%;
          text-align: left;
          padding: 8px 14px;
          border: none;
          background: none;
          font-size: 13px;
          color: var(--ledger-text);
          cursor: pointer;
          white-space: nowrap;
        }
        .family-assets-actions-menu-item:hover {
          background: var(--ledger-btn-ghost-hover);
        }
        .family-assets-actions-menu-item--danger {
          color: #A93B3B;
        }
        .family-assets-action {
          background: none;
          border: none;
          cursor: pointer;
          color: #3C6E91;
          font-size: 11.5px;
          padding: 0;
          white-space: nowrap;
        }
        .family-assets-action-remove { color: #A93B3B; }
        .family-assets-mobile-toolbar {
          display: flex;
          gap: 8px;
          margin-bottom: 12px;
          align-items: stretch;
        }
        .family-assets-mobile-sort { flex: 1; min-width: 0; font-size: 13px; }
        .family-assets-mobile-filter-btn {
          text-transform: none !important;
          letter-spacing: normal !important;
          font-weight: 600 !important;
          flex-shrink: 0;
          padding: 10px 12px !important;
        }
        .family-assets-mobile-filters {
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 12px 14px;
          margin-bottom: 14px;
          border: 1px solid var(--ledger-border);
          border-radius: 6px;
          background: var(--ledger-bg);
        }
        .family-assets-mobile-filter-label {
          display: flex;
          flex-direction: column;
          gap: 5px;
          font-size: 11px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: var(--ledger-muted);
        }
        .family-assets-mobile-count {
          font-size: 12px;
          color: var(--ledger-muted);
          margin: 0 0 12px;
        }
        .family-assets-mobile-cards {
          padding: 10px 10px 12px;
          border: 1px solid var(--ledger-border);
          border-top: none;
          border-radius: 0 0 6px 6px;
          background: var(--ledger-surface);
        }
        .family-assets-type-grid--mobile { margin-bottom: 18px; }
        .family-assets-type-grid--mobile .family-assets-type-header {
          border-radius: 6px 6px 0 0;
        }
        .family-assets-mobile-card {
          border: 1px solid var(--ledger-border-light);
          border-radius: 6px;
          padding: 12px 14px;
          margin-bottom: 10px;
          background: var(--ledger-bg);
        }
        .family-assets-mobile-card:last-child { margin-bottom: 0; }
        .family-assets-mobile-card-head {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          align-items: flex-start;
          margin-bottom: 10px;
        }
        .family-assets-mobile-card-title {
          font-size: 14px;
          font-weight: 600;
          color: var(--ledger-text);
          line-height: 1.35;
          flex: 1;
          min-width: 0;
        }
        .family-assets-mobile-card-head-end {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-shrink: 0;
        }
        .family-assets-mobile-card-balance {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 13px;
          font-weight: 600;
          color: #2F6B4F;
          text-align: right;
        }
        .family-assets-mobile-dl {
          display: grid;
          grid-template-columns: minmax(88px, 38%) 1fr;
          gap: 6px 10px;
          margin: 0;
          font-size: 12.5px;
        }
        .family-assets-mobile-dl dt {
          margin: 0;
          color: var(--ledger-muted);
          font-weight: 500;
        }
        .family-assets-mobile-dl dd {
          margin: 0;
          color: var(--ledger-text);
          word-break: break-word;
        }
        .family-assets-mobile-mono {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11.5px;
        }
        .family-assets-mobile-notes {
          font-size: 11.5px;
          color: var(--ledger-text-tertiary);
          margin: 10px 0 0;
          line-height: 1.4;
        }
        .family-assets-mobile-card-actions {
          display: flex;
          justify-content: flex-end;
          gap: 14px;
          margin-top: 12px;
          padding-top: 10px;
          border-top: 1px dashed var(--ledger-border-light);
        }
        @media (max-width: 720px) {
          .ledger-page { padding: 12px 10px 36px; }
          .family-assets-page { padding: 12px 10px 14px; }
          .family-assets-summary-grid { gap: 8px; }
        }
        .import-preview-input {
          font-family: 'Inter', sans-serif;
          background: var(--ledger-surface);
          border: 1px solid var(--ledger-border);
          border-radius: 4px;
          padding: 6px 8px;
          font-size: 12.5px;
          color: var(--ledger-text);
          width: 100%;
          outline: none;
        }
        .import-preview-input:focus {
          border-color: #C08A28;
          box-shadow: 0 0 0 2px var(--ledger-focus-ring);
        }
        .import-preview-check { width: 16px; height: 16px; cursor: pointer; }
        .drill-bar {
          display: flex;
          align-items: center;
          gap: 10px;
          width: 100%;
          padding: 5px 8px;
          margin: -2px -8px;
          border: none;
          background: none;
          cursor: pointer;
          border-radius: 5px;
          text-align: left;
          font: inherit;
          color: inherit;
        }
        .drill-bar:hover { background: var(--ledger-bg); }
        .drill-bar-active {
          background: var(--ledger-highlight);
          box-shadow: inset 0 0 0 1px #2F6B4F;
        }
        .drill-bar-label {
          font-size: 12.5px;
          color: var(--ledger-text);
          flex-shrink: 0;
          text-align: left;
        }
        .drill-bar-track {
          flex: 1;
          background: var(--ledger-fill);
          height: 8px;
          border-radius: 4px;
          overflow: hidden;
        }
        .drill-bar-fill { height: 100%; border-radius: 4px; }
        .drill-bar-amount {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 12.5px;
          width: 88px;
          text-align: right;
          color: var(--ledger-text);
          flex-shrink: 0;
        }
        .drill-crumb {
          background: var(--ledger-surface);
          border: 1px solid var(--ledger-border);
          border-radius: 999px;
          padding: 4px 10px;
          font-size: 12px;
          color: var(--ledger-text);
          cursor: pointer;
        }
        .drill-crumb:hover { background: var(--ledger-bg); }
        .drill-crumb-active {
          background: var(--ledger-highlight);
          border-color: #2F6B4F;
          color: #2F6B4F;
        }
        .seg-btn {
          font-family: 'Inter', sans-serif;
          font-size: 12.5px;
          font-weight: 500;
          padding: 8px 14px;
          border: 1px solid var(--ledger-border);
          background: var(--ledger-surface);
          color: var(--ledger-text-secondary);
          cursor: pointer;
        }
        .seg-btn.active {
          background: var(--ledger-btn-primary-bg);
          color: var(--ledger-btn-primary-text);
          border-color: var(--ledger-btn-primary-bg);
        }
        .cat-stamp {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-family: 'Inter', sans-serif;
          font-size: 10.5px;
          font-weight: 600;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          padding: 3px 9px;
          border-radius: 999px;
          border: 1px dashed;
          white-space: nowrap;
        }
        .row-hover:hover { background: var(--ledger-row-hover) !important; }
        .ledger-modal-backdrop {
          position: fixed;
          inset: 0;
          background: var(--ledger-modal-backdrop);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 100;
          padding: 20px;
        }
        .ledger-modal {
          background: var(--ledger-surface);
          border: 1px solid var(--ledger-border);
          border-radius: 8px;
          max-width: 640px;
          width: 100%;
          max-height: 85vh;
          overflow: auto;
          padding: 22px 24px;
        }
        .ledger-modal:focus { outline: none; }
        .ledger-modal:focus-visible {
          box-shadow: 0 0 0 3px var(--ledger-focus-ring);
        }
        .ledger-search-wrap {
          position: relative;
          margin-bottom: 28px;
        }
        .ledger-search-input {
          padding-left: 36px;
          padding-right: 72px;
        }
        .ledger-search-icon {
          position: absolute;
          left: 12px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--ledger-muted);
          font-size: 14px;
          pointer-events: none;
        }
        .ledger-search-hint {
          position: absolute;
          right: 10px;
          top: 50%;
          transform: translateY(-50%);
          font-size: 10.5px;
          color: var(--ledger-text-tertiary);
          letter-spacing: 0.04em;
        }
        ::placeholder { color: var(--ledger-text-tertiary); }
        @media (max-width: 720px) {
          .lg-grid { grid-template-columns: 1fr !important; }
          .lg-header { flex-direction: column !important; align-items: flex-start !important; gap: 16px !important; }
          .goals-form-grid, .accounts-form-grid, .family-finance-form-grid { grid-template-columns: 1fr !important; }
        }
        .ledger-entry-row {
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 13px 18px;
        }
        .ledger-entry-date {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 12px;
          color: var(--ledger-muted);
          width: 92px;
          flex-shrink: 0;
          line-height: 1.3;
        }
        .ledger-entry-logged {
          font-size: 10px;
          color: var(--ledger-text-tertiary);
          margin-top: 2px;
        }
        .ledger-entry-secondary {
          display: contents;
        }
        .ledger-entry-details {
          flex: 1;
          min-width: 0;
        }
        .ledger-entry-desc {
          font-size: 14px;
          color: var(--ledger-text);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .ledger-entry-meta {
          font-size: 11px;
          color: var(--ledger-text-tertiary);
          margin-top: 3px;
        }
        .ledger-entry-meta-label { color: #3C6E91; }
        .ledger-entry-meta-split { color: #8B5E34; }
        .ledger-entry-meta-muted { color: var(--ledger-text-tertiary); }
        .ledger-entry-cat { flex-shrink: 0; }
        .ledger-entry-amount {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 14px;
          font-weight: 600;
          width: 90px;
          text-align: right;
          flex-shrink: 0;
        }
        .ledger-entry-actions-wrap {
          position: relative;
          flex-shrink: 0;
        }
        .ledger-entry-actions-inline {
          display: flex;
          gap: 4px;
          flex-wrap: wrap;
        }
        .ledger-entry-action-btn {
          background: none;
          border: none;
          cursor: pointer;
          color: var(--ledger-muted);
          font-size: 13px;
          padding: 4px;
        }
        .ledger-entry-actions-menu-btn {
          display: none;
          text-transform: none;
          letter-spacing: normal;
          font-weight: 600;
          padding: 6px 10px;
          line-height: 1;
        }
        .ledger-entry-actions-menu {
          position: absolute;
          right: 0;
          top: calc(100% + 4px);
          min-width: 140px;
          background: var(--ledger-surface);
          border: 1px solid var(--ledger-border);
          border-radius: 8px;
          box-shadow: 0 8px 24px rgba(31,42,34,0.12);
          z-index: 30;
          overflow: hidden;
        }
        .ledger-entry-actions-menu-item {
          display: block;
          width: 100%;
          padding: 10px 14px;
          border: none;
          border-bottom: 1px solid var(--ledger-fill);
          background: none;
          text-align: left;
          font-size: 13px;
          color: var(--ledger-text);
          cursor: pointer;
        }
        .ledger-entry-actions-menu-item:last-child { border-bottom: none; }
        .ledger-entry-actions-menu-item:hover { background: var(--ledger-row-hover); }
        @media (max-width: 640px) {
          .ledger-entry-row {
            display: grid;
            grid-template-columns: 1fr auto auto;
            grid-template-rows: auto auto;
            gap: 8px 10px;
            align-items: start;
            padding: 12px 14px;
          }
          .ledger-entry-row:has(.ledger-entry-bulk) {
            grid-template-columns: auto 1fr auto auto;
          }
          .ledger-entry-bulk {
            grid-row: 1 / span 2;
            align-self: center;
            padding-top: 2px;
          }
          .ledger-entry-date {
            width: auto;
            grid-column: 1;
            grid-row: 1;
          }
          .ledger-entry-row:has(.ledger-entry-bulk) .ledger-entry-date {
            grid-column: 2;
          }
          .ledger-entry-amount {
            grid-row: 1;
            width: auto;
            font-size: 13px;
          }
          .ledger-entry-row:not(:has(.ledger-entry-bulk)) .ledger-entry-amount {
            grid-column: 2;
          }
          .ledger-entry-row:has(.ledger-entry-bulk) .ledger-entry-amount {
            grid-column: 3;
          }
          .ledger-entry-actions-wrap {
            grid-row: 1;
            justify-self: end;
          }
          .ledger-entry-row:not(:has(.ledger-entry-bulk)) .ledger-entry-actions-wrap {
            grid-column: 3;
          }
          .ledger-entry-row:has(.ledger-entry-bulk) .ledger-entry-actions-wrap {
            grid-column: 4;
          }
          .ledger-entry-secondary {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 6px 8px;
            grid-column: 1 / -1;
            grid-row: 2;
          }
          .ledger-entry-row:has(.ledger-entry-bulk) .ledger-entry-secondary {
            grid-column: 2 / -1;
          }
          .ledger-entry-details {
            flex: 1 1 180px;
            min-width: 0;
          }
          .ledger-entry-desc {
            white-space: normal;
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
          }
          .ledger-entry-meta { margin-top: 0; }
          .ledger-entry-actions-inline { display: none; }
          .ledger-entry-actions-menu-btn { display: inline-flex; }
        }
        .ledger-sticky-shell {
          position: sticky;
          top: 0;
          z-index: 40;
          background: var(--ledger-sticky-bg);
          padding: 12px 0 14px;
          margin-bottom: 8px;
          border-bottom: 1px solid var(--ledger-border-light);
        }
        .ledger-tab-nav {
          padding-bottom: 12px;
          margin-bottom: 12px;
          border-bottom: 1px dashed var(--ledger-border-light);
        }
        .ledger-sticky-bar {
          position: sticky;
          top: 0;
          z-index: 40;
          background: var(--ledger-sticky-bg);
          padding: 12px 0 14px;
          margin-bottom: 8px;
          border-bottom: 1px solid var(--ledger-border-light);
        }
        .ledger-period-bar { padding-top: 0; }
        .ledger-tab-btn { border-radius: 4px !important; }
        .ledger-tab-btn.active { background: var(--ledger-btn-primary-bg); color: var(--ledger-btn-primary-text); border-color: var(--ledger-btn-primary-bg); }
        .family-assets-print-tile-label {
          font-size: 10px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: var(--ledger-muted);
        }
        .family-assets-print-meta {
          font-size: 13px;
          color: var(--ledger-text-secondary);
        }
        .family-assets-print-section-label {
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--ledger-text-secondary);
        }
        .family-assets-print-section-detail {
          font-weight: 500;
          text-transform: none;
          letter-spacing: normal;
        }
        .family-assets-print-table {
          width: 100%;
          border-collapse: collapse;
          border: 1px solid var(--ledger-border);
        }
        .family-assets-print-th {
          padding: 7px 8px;
          border-bottom: 1px solid var(--ledger-border);
          font-size: 10px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: var(--ledger-text-secondary);
          text-align: left;
          background: var(--ledger-fill);
          vertical-align: top;
        }
        .family-assets-print-th-num { text-align: right; }
        .family-assets-print-td {
          padding: 7px 8px;
          border-bottom: 1px solid var(--ledger-border-light);
          font-size: 12px;
          vertical-align: top;
          color: var(--ledger-text);
        }
        .family-assets-print-td-amount {
          text-align: right;
          font-family: 'IBM Plex Mono', monospace;
          font-weight: 600;
        }
        @media print {
          body * { visibility: hidden; }
          .period-report-print, .period-report-print * { visibility: visible; }
          .family-assets-print, .family-assets-print * { visibility: visible; }
          .period-report-print,
          .family-assets-print {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 24px;
            background: #fff !important;
            color: #000 !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .family-assets-print #family-assets-report-title,
          .family-assets-print #family-emergency-snapshot-title {
            color: #000 !important;
            font-weight: 700 !important;
            font-size: 18pt !important;
          }
          .family-assets-print h2 {
            color: #000 !important;
            font-weight: 700 !important;
            font-size: 14pt !important;
          }
          .family-assets-print-meta,
          .family-assets-print-tile-label,
          .family-assets-print-section-label {
            color: #1a1a1a !important;
            font-weight: 600 !important;
          }
          .family-assets-print-section-detail {
            color: #000 !important;
            font-weight: 600 !important;
          }
          .family-assets-print-td {
            color: #000 !important;
            font-size: 10pt !important;
            font-weight: 500 !important;
            border-bottom-color: #666 !important;
          }
          .family-assets-print-td-amount,
          .family-assets-print-tile-value {
            color: #000 !important;
            font-weight: 700 !important;
          }
          .family-assets-print-th {
            color: #000 !important;
            font-weight: 700 !important;
            font-size: 9pt !important;
            background: #e5e5e5 !important;
            border-bottom: 1px solid #333 !important;
          }
          .family-assets-print-table {
            border: 1px solid #333 !important;
          }
          .period-report-actions, .family-assets-report-actions,
          .family-assets-report-picker { display: none !important; }
          .ledger-modal-backdrop { position: static; background: none; }
          .ledger-modal { box-shadow: none; border: none; max-height: none; }
        }
      `}</style>

      <div className="ledger-page">
        {/* Header */}
        <div
          className="lg-header"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            marginBottom: 32,
            borderBottom: "2px solid var(--ledger-text)",
            paddingBottom: 20,
          }}
        >
          <div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "var(--ledger-muted)",
                marginBottom: 4,
              }}
            >
              Daily ledger
              {cloudSync && (
                <span
                  style={{
                    marginLeft: 10,
                    color: "#2F6B4F",
                    fontSize: 10,
                    letterSpacing: "0.08em",
                  }}
                >
                  Cloud sync on
                </span>
              )}
            </div>
            <h1
              style={{
                fontFamily: "'Fraunces', serif",
                fontSize: 34,
                fontWeight: 600,
                margin: 0,
                color: "var(--ledger-text)",
              }}
            >
              Expense Book
            </h1>
            {user?.email && (
              <div style={{ fontSize: 12.5, color: "var(--ledger-muted)", marginTop: 6 }}>
                {user.email}
              </div>
            )}
            <div style={{ fontSize: 11.5, color: "var(--ledger-text-faint)", marginTop: 6 }}>
              v{APP_VERSION}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <ThemeToggle />
            {onSignOut && (
              <button
                type="button"
                className="ledger-btn ledger-btn-ghost"
                style={{
                  textTransform: "none",
                  letterSpacing: "normal",
                  fontWeight: 500,
                  padding: "9px 14px",
                }}
                onClick={onSignOut}
              >
                Sign out
              </button>
            )}
            <div style={{ textAlign: "right" }}>
              <div
                style={{
                  fontFamily: "'IBM Plex Mono', monospace",
                  fontSize: 14,
                  fontWeight: 600,
                  color: "#2F6B4F",
                }}
              >
                +{fmtMoney(periodIncomeTotal)}
              </div>
              <div
                style={{
                  fontFamily: "'IBM Plex Mono', monospace",
                  fontSize: 14,
                  fontWeight: 600,
                  color: "#A93B3B",
                  marginTop: 2,
                }}
              >
                -{fmtMoney(periodExpenseTotal)}
              </div>
              {periodInvestmentTotal > 0 && (
                <div
                  style={{
                    fontFamily: "'IBM Plex Mono', monospace",
                    fontSize: 13,
                    fontWeight: 600,
                    color: "#4A5A91",
                    marginTop: 2,
                  }}
                >
                  ↗{fmtMoney(periodInvestmentTotal)}
                </div>
              )}
            </div>

            {/* Signature stamp: net balance */}
            <div
              style={{
                position: "relative",
                border: `2px solid ${periodNet >= 0 ? "#2F6B4F" : "#A93B3B"}`,
                borderRadius: "50%",
                width: 128,
                height: 128,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                transform: "rotate(-4deg)",
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  position: "absolute",
                  inset: 5,
                  border: `1px dashed ${periodNet >= 0 ? "#2F6B4F" : "#A93B3B"}`,
                  borderRadius: "50%",
                }}
              />
              <div
                style={{
                  fontSize: 9,
                  fontWeight: 700,
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  color: periodNet >= 0 ? "#2F6B4F" : "#A93B3B",
                }}
              >
                Net
              </div>
              <div
                style={{
                  fontFamily: "'IBM Plex Mono', monospace",
                  fontSize: 18,
                  fontWeight: 600,
                  color: periodNet >= 0 ? "#2F6B4F" : "#A93B3B",
                  lineHeight: 1.2,
                }}
              >
                {fmtMoney(periodNet)}
              </div>
              <div
                style={{
                  fontSize: 8.5,
                  fontWeight: 600,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  color: periodNet >= 0 ? "#2F6B4F" : "#A93B3B",
                  textAlign: "center",
                  padding: "0 10px",
                }}
              >
                {periodLabel}
              </div>
            </div>
          </div>
        </div>

        {/* Global search */}
        <div className="ledger-search-wrap">
          <span className="ledger-search-icon" aria-hidden="true">
            ⌕
          </span>
          <input
            ref={searchInputRef}
            className="ledger-input ledger-search-input"
            type="search"
            placeholder="Search all entries — description, category, amount, date…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search all entries"
          />
          {!search && (
            <span className="ledger-search-hint">Ctrl+K</span>
          )}
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              style={{
                position: "absolute",
                right: 10,
                top: "50%",
                transform: "translateY(-50%)",
                background: "none",
                border: "none",
                cursor: "pointer",
                color: "var(--ledger-muted)",
                fontSize: 12,
                fontWeight: 500,
              }}
            >
              Clear
            </button>
          )}
        </div>

        <div className="ledger-sticky-shell">
          <LedgerTabBar activeTab={activeTab} onChange={handleMainTabChange} />
          <LedgerPeriodBar
            embedded
            hidePeriodControls={
              activeTab === "settings" || activeTab === "family"
            }
            periodMode={periodMode}
            switchPeriodMode={switchPeriodMode}
            year={year}
            setYear={setYear}
            month={month}
            setMonth={setMonth}
            weekAnchor={weekAnchor}
            setWeekAnchor={setWeekAnchor}
            weekRange={weekRange}
            years={years}
            months={months}
            monthNameOnly={monthNameOnly}
            weekLabel={weekLabel}
            todayStr={todayStr}
            toISODate={toISODate}
            setPeriodDrillDay={setPeriodDrillDay}
            setFilterCat={setFilterCat}
            onClearDrill={clearPeriodDrill}
            onExportCSV={exportCSV}
            onPeriodReport={openPeriodReport}
            onBackup={exportBackup}
            onRestore={() => backupInputRef.current?.click()}
            exportDisabled={displayEntries.length === 0}
            reportDisabled={periodEntries.length === 0 || globalSearchActive}
          />
        </div>

        {importNote && (
          <div
            style={{
              fontSize: 12.5,
              color: "#3C6E91",
              marginBottom: 20,
            }}
          >
            {importNote}
          </div>
        )}

        {backupNote && (
          <div
            style={{
              fontSize: 12.5,
              color: "#3C6E91",
              marginBottom: 20,
            }}
          >
            {backupNote}
          </div>
        )}

        <input
          ref={statementInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          style={{ display: "none" }}
          onChange={handleStatementFile}
        />
        <input
          ref={importInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          style={{ display: "none" }}
          onChange={handleImportFile}
        />
        <input
          ref={backupInputRef}
          type="file"
          accept=".json,application/json"
          style={{ display: "none" }}
          onChange={handleRestoreBackup}
        />

        <LedgerTabPanel tabId="transactions" activeTab={activeTab}>
        {/* Primary input: bank statement import */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setStatementDragActive(true);
          }}
          onDragLeave={() => setStatementDragActive(false)}
          onDrop={handleStatementDrop}
          style={{
            background: statementDragActive ? "#F0EBDD" : "var(--ledger-surface)",
            border: statementDragActive
              ? "2px dashed #2F6B4F"
              : "2px solid var(--ledger-text)",
            borderRadius: 8,
            padding: "24px 26px",
            marginBottom: 28,
            transition: "background 0.15s, border-color 0.15s",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 20,
              flexWrap: "wrap",
            }}
          >
            <div style={{ flex: 1, minWidth: 240 }}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  color: "#2F6B4F",
                  marginBottom: 6,
                }}
              >
                Primary input
              </div>
              <div
                style={{
                  fontFamily: "'Fraunces', serif",
                  fontSize: 20,
                  fontWeight: 600,
                  color: "var(--ledger-text)",
                  marginBottom: 8,
                }}
              >
                Import bank statement
              </div>
              <div style={{ fontSize: 13.5, color: "var(--ledger-muted)", lineHeight: 1.55 }}>
                Download your monthly statement as CSV or Excel, then import it here.
                Debits become expenses, credits become income, and saved category
                rules apply automatically.
              </div>
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                gap: 10,
                flexShrink: 0,
              }}
            >
              <button
                type="button"
                className="ledger-btn"
                style={{
                  textTransform: "none",
                  letterSpacing: "normal",
                  fontWeight: 600,
                  padding: "12px 20px",
                }}
                onClick={() => statementInputRef.current?.click()}
              >
                Choose statement file
              </button>
              <button
                type="button"
                className="ledger-btn ledger-btn-ghost"
                style={{
                  textTransform: "none",
                  letterSpacing: "normal",
                  fontWeight: 600,
                  padding: "12px 20px",
                }}
                onClick={() => {
                  setStatementPasteText("");
                  setStatementPasteOpen(true);
                }}
              >
                Paste CSV
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "#3C6E91",
                  fontSize: 12.5,
                  fontWeight: 500,
                  padding: 0,
                }}
              >
                Import Excel (legacy format)
              </button>
            </div>
          </div>
          <div
            style={{
              marginTop: 14,
              fontSize: 12,
              color: statementDragActive ? "#2F6B4F" : "var(--ledger-muted)",
            }}
          >
            {statementDragActive
              ? "Drop your statement file here"
              : "Or drag and drop a file, or paste CSV values directly"}
          </div>
        </div>

        {/* Manual entry — collapsed by default; statement import is primary */}
        <CollapsiblePanel
          title={editingId ? "Edit entry" : "Manual entry"}
          meta={
            editingId
              ? undefined
              : "Cash, one-offs, investments, or corrections"
          }
          open={editingId || showManualEntry}
          hideToggle={Boolean(editingId)}
          onToggle={() => setShowManualEntry((v) => !v)}
        >
        <form
          onSubmit={handleSubmit}
          style={{
            position: "relative",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 16,
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <div style={{ display: "flex" }}>
                <button
                  type="button"
                  className={`seg-btn ${formType === "expense" ? "active" : ""}`}
                  style={{ borderRadius: "4px 0 0 4px" }}
                  onClick={() => switchFormType("expense")}
                >
                  Expense
                </button>
                <button
                  type="button"
                  className={`seg-btn ${formType === "income" ? "active" : ""}`}
                  style={{ borderRadius: 0, borderLeft: "none" }}
                  onClick={() => switchFormType("income")}
                >
                  Income
                </button>
                <button
                  type="button"
                  className={`seg-btn ${formType === "investment" ? "active" : ""}`}
                  style={{ borderRadius: "0 4px 4px 0", borderLeft: "none" }}
                  onClick={() => switchFormType("investment")}
                >
                  Investment
                </button>
            </div>
            <button
              type="button"
              onClick={isListening ? stopListening : startListening}
              className="ledger-btn"
              style={{
                background: isListening ? "#A93B3B" : "var(--ledger-text)",
                display: "flex",
                alignItems: "center",
                gap: 7,
                textTransform: "none",
                letterSpacing: "normal",
                fontWeight: 500,
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  background: isListening ? "var(--ledger-bg)" : "#C08A28",
                  animation: isListening ? "pulse 1s infinite" : "none",
                }}
              />
              {isListening
                ? "Listening... tap to stop"
                : formType === "income"
                ? "Speak income"
                : formType === "investment"
                ? "Speak investment"
                : "Speak an expense"}
            </button>
          </div>

          {voiceNote && (
            <div
              style={{
                fontSize: 12.5,
                color: "var(--ledger-text-secondary)",
                background: "var(--ledger-bg)",
                border: "1px solid var(--ledger-border-light)",
                borderRadius: 4,
                padding: "8px 10px",
                marginBottom: 14,
              }}
            >
              {voiceNote}
            </div>
          )}
          {isListening && voiceTranscript && (
            <div
              style={{
                fontSize: 12.5,
                fontStyle: "italic",
                color: "var(--ledger-muted)",
                marginBottom: 14,
              }}
            >
              "{voiceTranscript}"
            </div>
          )}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr 1fr",
              gap: 12,
              marginBottom: 12,
            }}
            className="lg-grid"
          >
            <div>
              <label
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: "var(--ledger-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  display: "block",
                  marginBottom: 5,
                }}
              >
                Amount
              </label>
              <input
                className="ledger-input"
                type="number"
                step="0.01"
                min="0"
                placeholder=""
                value={amount}
                onChange={(e) => handleAmountChange(e.target.value)}
              />
            </div>
            <div>
              <label
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: "var(--ledger-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  display: "block",
                  marginBottom: 5,
                }}
              >
                Transaction date
              </label>
              <input
                className="ledger-input"
                type="date"
                value={date}
                onChange={(e) => handleDateChange(e.target.value)}
              />
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 8,
                  marginTop: 5,
                }}
              >
                <span style={{ fontSize: 12, color: "var(--ledger-muted)" }}>
                  {formatTransactionDate(date)}
                  {date === todayStr() && (
                    <span style={{ color: "#2F6B4F", fontWeight: 600 }}> · Today</span>
                  )}
                </span>
                {date !== todayStr() && !editingId && (
                  <button
                    type="button"
                    onClick={() => handleDateChange(todayStr())}
                    style={{
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      color: "#3C6E91",
                      fontSize: 11.5,
                      fontWeight: 600,
                      padding: 0,
                    }}
                  >
                    Use today
                  </button>
                )}
              </div>
            </div>
            <div>
              <label
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: "var(--ledger-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  display: "block",
                  marginBottom: 5,
                }}
              >
                Category
              </label>
              <select
                className="ledger-select"
                value={resolveFormCategory(formType, category)}
                onChange={(e) => handleCategoryChange(e.target.value)}
              >
                {catsForType(formType).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {accounts.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <label
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: "var(--ledger-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  display: "block",
                  marginBottom: 5,
                }}
              >
                Account
              </label>
              <select
                className="ledger-select"
                value={formAccountId}
                onChange={(e) => setFormAccountId(e.target.value)}
              >
                <option value="">No account</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div style={{ marginBottom: 14 }}>
            <label
              style={{
                fontSize: 11,
                fontWeight: 600,
                color: "var(--ledger-muted)",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                display: "block",
                marginBottom: 5,
              }}
            >
              Description
            </label>
            <input
              className="ledger-input"
              type="text"
              placeholder={
                formType === "income"
                  ? "Freelance payment from client"
                  : formType === "investment"
                  ? "HDFC Flexi Cap SIP"
                  : "Chai and samosa with Priya"
              }
              value={desc}
              onChange={(e) => handleDescChange(e.target.value)}
            />
          </div>

          {!editingId && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                marginBottom: 14,
                flexWrap: "wrap",
              }}
            >
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 13,
                  color: "var(--ledger-text-secondary)",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={formRecurring}
                  onChange={(e) => setFormRecurring(e.target.checked)}
                />
                Repeat this entry
                {formType === "investment" && (
                  <span style={{ color: "var(--ledger-muted)", fontSize: 12 }}>
                    {" "}(recommended for SIP / LIC)
                  </span>
                )}
              </label>
              {formRecurring && (
                <select
                  className="ledger-select"
                  style={{ width: "auto", minWidth: 120 }}
                  value={formRecurringFreq}
                  onChange={(e) => setFormRecurringFreq(e.target.value)}
                >
                  <option value="monthly">Monthly</option>
                  <option value="weekly">Weekly</option>
                </select>
              )}
            </div>
          )}

          <div style={{ marginBottom: 14 }}>
            <label
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                fontSize: 13,
                color: "var(--ledger-text-secondary)",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={formHidden}
                onChange={(e) => setFormHidden(e.target.checked)}
                style={{ marginTop: 2 }}
              />
              <span>
                Hide from ledger
                <span style={{ display: "block", fontSize: 12, color: "var(--ledger-muted)", marginTop: 2 }}>
                  Excluded from totals, charts, and reports — useful for salary or
                  sensitive income.
                </span>
              </span>
            </label>
          </div>

          {duplicateMatches.length > 0 && (
            <div
              style={{
                fontSize: 13,
                color: "#8B5E34",
                background: "#FBF3E6",
                border: "1px solid #E4C88A",
                borderRadius: 4,
                padding: "10px 12px",
                marginBottom: 12,
              }}
            >
              <div style={{ fontWeight: 600, marginBottom: 6 }}>
                Possible duplicate
              </div>
              <div style={{ color: "var(--ledger-text-secondary)", marginBottom: 8 }}>
                {fmtMoney(parseFloat(amount))} on {formatTransactionDate(date)}{" "}
                matches {duplicateMatches.length} existing entr
                {duplicateMatches.length === 1 ? "y" : "ies"}:
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {duplicateMatches.slice(0, 3).map((en) => {
                  const cat = catInfoFor(en.type, en.category);
                  return (
                    <div key={en.id} style={{ fontSize: 12.5, color: "var(--ledger-text)" }}>
                      &bull; {en.description}
                      {cat?.label ? ` (${cat.label})` : ""} &mdash; {en.type}
                    </div>
                  );
                })}
                {duplicateMatches.length > 3 && (
                  <div style={{ fontSize: 12, color: "var(--ledger-muted)" }}>
                    + {duplicateMatches.length - 3} more
                  </div>
                )}
              </div>
              {!duplicateBypass ? (
                <button
                  type="button"
                  className="ledger-btn ledger-btn-ghost"
                  style={{
                    marginTop: 10,
                    textTransform: "none",
                    letterSpacing: "normal",
                    fontWeight: 500,
                    padding: "8px 12px",
                  }}
                  onClick={() => setDuplicateBypass(true)}
                >
                  Add anyway
                </button>
              ) : (
                <div style={{ fontSize: 12, color: "var(--ledger-muted)", marginTop: 8 }}>
                  Duplicate acknowledged &mdash; click Add entry to save.
                </div>
              )}
            </div>
          )}

          {formError && (
            <div style={{ color: "#A93B3B", fontSize: 13, marginBottom: 12 }}>
              {formError}
            </div>
          )}

          <div style={{ display: "flex", gap: 10 }}>
            <button
              type="submit"
              className="ledger-btn"
              onMouseDown={(e) => e.preventDefault()}
            >
              {editingId
                ? "Save changes"
                : duplicateMatches.length > 0 && duplicateBypass
                ? "Add entry anyway"
                : "Add entry"}
            </button>
            {editingId && (
              <button
                type="button"
                className="ledger-btn ledger-btn-ghost"
                onClick={resetForm}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
        </CollapsiblePanel>

        {/* Filters */}
        <div
          style={{
            display: "flex",
            gap: 12,
            marginBottom: 20,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <select
            className="ledger-select"
            style={{ width: "auto", minWidth: 130 }}
            value={filterType}
            onChange={(e) => {
              setFilterType(e.target.value);
              setFilterCat("all");
              setYearDrillMonth(null);
            }}
          >
            <option value="all">All entries</option>
            <option value="expense">Expenses only</option>
            <option value="income">Income only</option>
            <option value="investment">Investments only</option>
          </select>
          <select
            className="ledger-select"
            style={{ width: "auto", minWidth: 160 }}
            value={filterCat}
            onChange={(e) => {
              setFilterCat(e.target.value);
              setYearDrillMonth(null);
            }}
          >
            <option value="all">All categories</option>
            {categoryFilterOptions ? (
              categoryFilterOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))
            ) : (
              <>
                <optgroup label="Expenses">
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Income">
                  {INCOME_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Investments">
                  {INVESTMENT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </optgroup>
              </>
            )}
          </select>
          {accounts.length > 0 && (
            <select
              className="ledger-select"
              style={{ width: "auto", minWidth: 150 }}
              value={filterAccount}
              onChange={(e) => setFilterAccount(e.target.value)}
            >
              <option value="all">All accounts</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          )}
          {hiddenEntryCount > 0 && (
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 12.5,
                color: "var(--ledger-muted)",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={showHidden}
                onChange={(e) => setShowHidden(e.target.checked)}
              />
              Show hidden ({hiddenEntryCount})
            </label>
          )}
          {accounts.length > 0 && (
            <button
              type="button"
              className="ledger-btn ledger-btn-ghost"
              style={{
                textTransform: "none",
                letterSpacing: "normal",
                fontWeight: 500,
                ...(bulkSelectMode ? { borderColor: "#3C6E91", color: "#3C6E91" } : {}),
              }}
              onClick={() => {
                if (bulkSelectMode) {
                  clearEntrySelection();
                } else {
                  setBulkSelectMode(true);
                }
              }}
            >
              {bulkSelectMode ? "Cancel selection" : "Select entries"}
            </button>
          )}
        </div>

        {bulkSelectMode && accounts.length > 0 && (
          <div
            style={{
              display: "flex",
              gap: 10,
              marginBottom: 16,
              flexWrap: "wrap",
              alignItems: "center",
              padding: "12px 14px",
              background: "var(--ledger-bg)",
              border: "1px solid var(--ledger-border-light)",
              borderRadius: 8,
            }}
          >
            <span style={{ fontSize: 13, color: "var(--ledger-text)", fontWeight: 600 }}>
              {selectedEntryIds.length} selected
            </span>
            <button
              type="button"
              className="ledger-btn ledger-btn-ghost"
              style={{
                textTransform: "none",
                letterSpacing: "normal",
                fontWeight: 500,
                padding: "7px 12px",
              }}
              onClick={selectAllVisibleEntries}
              disabled={displayEntries.length === 0}
            >
              Select all visible ({displayEntries.length})
            </button>
            <button
              type="button"
              className="ledger-btn ledger-btn-ghost"
              style={{
                textTransform: "none",
                letterSpacing: "normal",
                fontWeight: 500,
                padding: "7px 12px",
              }}
              onClick={() => setSelectedEntryIds([])}
              disabled={selectedEntryIds.length === 0}
            >
              Clear selection
            </button>
            <select
              className="ledger-select"
              style={{ width: "auto", minWidth: 180 }}
              value={bulkAssignAccountId}
              onChange={(e) => setBulkAssignAccountId(e.target.value)}
            >
              <option value="">No account</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="ledger-btn"
              style={{ padding: "8px 14px" }}
              onClick={() => bulkAssignAccount(bulkAssignAccountId)}
              disabled={selectedEntryIds.length === 0}
            >
              Assign account
            </button>
          </div>
        )}

        {!globalSearchActive && renderDrillBreadcrumbs()}

        {globalSearchActive && (
          <div
            style={{
              fontSize: 12.5,
              color: "#3C6E91",
              marginBottom: 20,
              background: "var(--ledger-bg)",
              border: "1px solid var(--ledger-border-light)",
              borderRadius: 6,
              padding: "10px 14px",
            }}
          >
            Searching all entries for &ldquo;{search.trim()}&rdquo; &mdash;{" "}
            {globalSearchTotals?.count ?? 0} result
            {(globalSearchTotals?.count ?? 0) === 1 ? "" : "s"}
            {globalSearchTotals && globalSearchTotals.count > 0 && (
              <span style={{ color: "var(--ledger-muted)" }}>
                {" "}
                (expenses {fmtMoney(globalSearchTotals.expense)}
                {globalSearchTotals.income > 0 &&
                  ` · income ${fmtMoney(globalSearchTotals.income)}`}
                {globalSearchTotals.investment > 0 &&
                  ` · investments ${fmtMoney(globalSearchTotals.investment)}`}
                )
              </span>
            )}
          </div>
        )}

        {!loaded && (
          <div style={{ color: "var(--ledger-muted)", fontSize: 14, padding: "20px 0" }}>
            Loading your ledger...
          </div>
        )}

        {loaded && displayEntries.length === 0 && (
          <div
            style={{
              border: "1px dashed var(--ledger-border)",
              borderRadius: 8,
              padding: "40px 20px",
              textAlign: "center",
              color: "var(--ledger-muted)",
              fontSize: 14,
              marginBottom: 28,
            }}
          >
            {globalSearchActive
              ? `No entries match "${search.trim()}". Try another keyword or clear search.`
              : entries.length === 0
              ? "No transactions yet. Import your bank statement to populate the ledger."
              : "No entries for this period or filter."}
            {!globalSearchActive && entries.length === 0 && (
              <div
                style={{
                  marginTop: 16,
                  display: "flex",
                  gap: 10,
                  justifyContent: "center",
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="button"
                  className="ledger-btn"
                  style={{
                    textTransform: "none",
                    letterSpacing: "normal",
                    fontWeight: 600,
                  }}
                  onClick={() => statementInputRef.current?.click()}
                >
                  Choose statement file
                </button>
                <button
                  type="button"
                  className="ledger-btn ledger-btn-ghost"
                  style={{
                    textTransform: "none",
                    letterSpacing: "normal",
                    fontWeight: 600,
                  }}
                  onClick={() => {
                    setStatementPasteText("");
                    setStatementPasteOpen(true);
                  }}
                >
                  Paste CSV
                </button>
              </div>
            )}
          </div>
        )}

        {loaded && displayEntries.length > 0 && (
          <CollapsiblePanel
            title="All transactions"
            meta={`${displayEntries.length} entr${displayEntries.length === 1 ? "y" : "ies"} · ${periodLabel}`}
            open={showTransactions}
            onToggle={() => setShowTransactions((v) => !v)}
          >
            {renderEntryRows(displayEntries)}
          </CollapsiblePanel>
        )}
        </LedgerTabPanel>

        <LedgerTabPanel tabId="plan" activeTab={activeTab} when={!globalSearchActive}>
        {/* Recurring entries */}
        <div
          style={{
            background: "var(--ledger-surface)",
            border: "1px solid var(--ledger-border)",
            borderRadius: 8,
            marginBottom: 28,
            overflow: "hidden",
          }}
        >
          <button
            type="button"
            onClick={() => setShowRecurring((v) => !v)}
            style={{
              width: "100%",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "14px 18px",
              background: "none",
              border: "none",
              cursor: "pointer",
              fontFamily: "'Fraunces', serif",
              fontSize: 15,
              fontWeight: 600,
              color: "var(--ledger-text)",
            }}
          >
            Recurring entries ({recurring.length})
            <span style={{ fontSize: 12, color: "var(--ledger-muted)" }}>
              {showRecurring ? "Hide" : "Show"}
            </span>
          </button>
          {showRecurring && (
            <div style={{ borderTop: "1px dashed var(--ledger-border-light)", padding: "12px 18px 16px" }}>
              {recurringSuggestions.length > 0 && (
                <div style={{ marginBottom: 16 }}>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      letterSpacing: "0.1em",
                      textTransform: "uppercase",
                      color: "var(--ledger-muted)",
                      marginBottom: 8,
                    }}
                  >
                    Detected patterns
                  </div>
                  <div style={{ fontSize: 12.5, color: "var(--ledger-muted)", marginBottom: 10 }}>
                    These look like subscriptions or regular payments from your ledger.
                  </div>
                  {recurringSuggestions.map((s) => {
                    const cat = catInfoFor(s.type, s.category);
                    return (
                      <div
                        key={s.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 12,
                          padding: "10px 0",
                          borderTop: "1px dashed var(--ledger-border-light)",
                          flexWrap: "wrap",
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 140 }}>
                          <div style={{ fontSize: 14, color: "var(--ledger-text)" }}>{s.description}</div>
                          <div style={{ fontSize: 12, color: "var(--ledger-muted)", marginTop: 2 }}>
                            {s.frequency === "weekly" ? "Weekly" : "Monthly"} &middot;{" "}
                            {s.occurrences} times
                          </div>
                        </div>
                        {cat && (
                          <div
                            className="cat-stamp"
                            style={{ color: cat.color, borderColor: cat.color }}
                          >
                            {cat.label}
                          </div>
                        )}
                        <div
                          style={{
                            fontFamily: "'IBM Plex Mono', monospace",
                            fontSize: 13,
                            fontWeight: 600,
                          }}
                        >
                          {fmtMoney(s.amount)}
                        </div>
                        <button
                          type="button"
                          className="ledger-btn ledger-btn-ghost"
                          style={{
                            textTransform: "none",
                            letterSpacing: "normal",
                            fontWeight: 500,
                            padding: "6px 10px",
                          }}
                          onClick={() => addRecurringSuggestion(s)}
                        >
                          Add recurring
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              {recurring.length === 0 && recurringSuggestions.length === 0 ? (
                <div style={{ fontSize: 13, color: "var(--ledger-muted)" }}>
                  No recurring entries yet. Check &ldquo;Repeat this entry&rdquo; when adding Netflix, rent, salary, etc.
                </div>
              ) : (
                recurring.map((r, i) => {
                  const cat = catInfoFor(r.type, r.category);
                  return (
                    <div
                      key={r.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        padding: "10px 0",
                        borderTop: i === 0 ? "none" : "1px dashed var(--ledger-border-light)",
                        flexWrap: "wrap",
                        opacity: r.active === false ? 0.55 : 1,
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 140 }}>
                        <div style={{ fontSize: 14, color: "var(--ledger-text)" }}>{r.description}</div>
                        <div style={{ fontSize: 12, color: "var(--ledger-muted)", marginTop: 2 }}>
                          {r.frequency === "weekly" ? "Every week" : `Day ${r.dayOfMonth} each month`}
                          {r.active === false && " · paused"}
                        </div>
                      </div>
                      <div
                        className="cat-stamp"
                        style={{ color: cat.color, borderColor: cat.color }}
                      >
                        {cat.label}
                      </div>
                      <div
                        style={{
                          fontFamily: "'IBM Plex Mono', monospace",
                          fontSize: 13,
                          fontWeight: 600,
                          width: 80,
                          textAlign: "right",
                        }}
                      >
                        {fmtMoney(r.amount)}
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleRecurringActive(r.id)}
                        style={{
                          background: "none",
                          border: "none",
                          cursor: "pointer",
                          color: "var(--ledger-muted)",
                          fontSize: 12,
                        }}
                      >
                        {r.active === false ? "Resume" : "Pause"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          confirmDelete({
                            title: "Remove recurring template?",
                            message: `Remove “${r.description}”? Future entries from this template will not be auto-added (existing entries stay).`,
                            confirmLabel: "Remove",
                            onConfirm: () => deleteRecurring(r.id),
                          })
                        }
                        style={{
                          background: "none",
                          border: "none",
                          cursor: "pointer",
                          color: "#A93B3B",
                          fontSize: 12,
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        <CollapsiblePanel
          title="Savings goals"
          meta={
            savingsGoals.length > 0
              ? `${savingsGoals.length} goal${savingsGoals.length === 1 ? "" : "s"}`
              : "Track progress toward targets"
          }
          open={showSavingsGoals}
          onToggle={() => setShowSavingsGoals((v) => !v)}
        >
          <SavingsGoalsPanel
            goals={savingsGoals}
            onAdd={addSavingsGoal}
            onUpdate={updateSavingsGoal}
            onRemove={removeSavingsGoal}
          />
        </CollapsiblePanel>

        {periodMode === "month" ? (
          <MonthlyBudgetSection
            monthLabel={monthLabel(month)}
            categories={CATEGORIES}
            catTotals={catTotals}
            budgets={budgets}
            budgetValueFor={budgetValueFor}
            updateBudgetDraft={updateBudgetDraft}
            commitBudget={commitBudget}
            fmtMoney={fmtMoney}
            zeroSpendRebalancePreview={zeroSpendRebalancePreview}
            onMoveUnusedBudgets={moveUnusedBudgets}
            catMap={catMap}
            budgetSettings={budgetSettings}
            onBudgetSettingsChange={handleBudgetSettingsChange}
            onCategoryBucketChange={handleCategoryBucketChange}
            onApplyBudgets={setupMonthlyBudgets}
            avgSpendingByCategory={avgSpendingByCategory}
            onUseCategoryAvg={handleUseCategoryAvg}
            suggestedIncome={suggestedBudgetIncome}
            monthIncome={monthIncomeForBudget}
            detectedEmi={detectedHomeLoanEmi}
            savedEmi={budgetSettings.housingEmiAmount}
            customIncome={budgetCustomIncome}
            onCustomIncomeChange={setBudgetCustomIncome}
            emiInput={budgetEmiInput}
            onEmiInputChange={setBudgetEmiInput}
          />
        ) : (
          <div
            style={{
              fontSize: 12.5,
              color: "var(--ledger-muted)",
              marginBottom: 28,
            }}
          >
            Category limits are tracked monthly — switch to Month view in the toolbar above.
          </div>
        )}

        </LedgerTabPanel>


        <LedgerTabPanel
          tabId="overview"
          activeTab={activeTab}
          when={!globalSearchActive}
        >
        {renderDrillBreadcrumbs()}

        {!globalSearchActive &&
          !periodDrillDay &&
          (periodMode === "year" ||
            periodMode === "month" ||
            periodMode === "week") && (
            <div
              style={{
                fontSize: 12,
                color: "var(--ledger-muted)",
                marginTop: -12,
                marginBottom: 16,
              }}
            >
              Click a bar below to drill down
              {periodMode === "year"
                ? filterCat !== "all"
                  ? " to a month for this category"
                  : " to a month or category"
                : periodMode === "month"
                ? " to a week or category"
                : " to a day or category"}
              .
            </div>
          )}

        {periodMode === "year" && filterCat !== "all" && (
          <div
            style={{
              border: "1px solid var(--ledger-border)",
              borderRadius: 8,
              background: "var(--ledger-surface)",
              padding: "14px 16px",
              marginBottom: 20,
            }}
          >
            <div
              style={{
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                color: "var(--ledger-muted)",
                marginBottom: 10,
              }}
            >
              {activeCategoryLabel} by month &mdash; {year}
              {yearCategoryYearTotal > 0 && (
                <span
                  style={{
                    fontWeight: 400,
                    textTransform: "none",
                    letterSpacing: 0,
                    marginLeft: 8,
                    color: "var(--ledger-text-tertiary)",
                  }}
                >
                  {fmtMoney(yearCategoryYearTotal)} total
                  {yearCategoryMonthlyAverage > 0 && (
                    <> · {fmtMoney(yearCategoryMonthlyAverage)} avg/mo</>
                  )}
                </span>
              )}
            </div>
            {yearCategoryMonthlyTotals.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {yearCategoryMonthlyTotals.map((m) => (
                  <DrillBar
                    key={m.ym}
                    id={m.ym}
                    label={m.label}
                    total={m.total}
                    maxTotal={maxYearCategoryMonthlyTotal}
                    color={activeCategoryColor}
                    active={yearDrillMonth === m.ym}
                    onClick={() => drillToYearCategoryMonth(m.ym)}
                    tooltip={yearCategoryMonthlyTooltips[m.ym]}
                    fmtMoney={fmtMoney}
                  />
                ))}
              </div>
            ) : (
              <div style={{ fontSize: 12.5, color: "var(--ledger-muted)" }}>
                No {yearCategoryEntryType} entries for {activeCategoryLabel} in {year}.
              </div>
            )}
          </div>
        )}

        {cumulativeExpenseChart &&
          (filterType === "all" || filterType === "expense") && (
            <CollapsiblePanel
              title="Cumulative spending"
              meta={`${fmtMoney(cumulativeExpenseChart.stackedTotals.at(-1) || 0)} total · ${periodLabel}`}
              open={showCumulativeChart}
              onToggle={() => setShowCumulativeChart((v) => !v)}
            >
              <CumulativeCategoryChart
                chartData={cumulativeExpenseChart.render}
                subtitle={cumulativeExpenseSubtitle}
                emptyMessage="No expense data to chart for this period."
                ariaLabel="Cumulative spending by category"
              />
            </CollapsiblePanel>
          )}

        {(catTotals.length > 0 ||
          expenseEntries.length > 0 ||
          (!globalSearchActive &&
            ((periodMode === "year" && monthlyExpenseTotals.length > 0) ||
              (periodMode === "month" && weeklyExpenseTotals.length > 0) ||
              (periodMode === "week" && dailyExpenseTotals.length > 0)))) &&
          (filterType === "all" || filterType === "expense") && (
            <CollapsiblePanel
              title="Spending breakdown"
              meta={`${fmtMoney(periodExpenseTotal)} · ${expenseEntries.length} entr${expenseEntries.length === 1 ? "y" : "ies"} · ${periodLabel}`}
              open={showExpenseDetails}
              onToggle={() => setShowExpenseDetails((v) => !v)}
            >
              {!globalSearchActive &&
                periodMode === "year" &&
                monthlyExpenseTotals.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        letterSpacing: "0.1em",
                        textTransform: "uppercase",
                        color: "var(--ledger-muted)",
                        marginBottom: 10,
                      }}
                    >
                      Month-over-month spending &mdash; {year}
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      {monthlyExpenseTotals.map((m) => (
                        <DrillBar
                          key={m.ym}
                          id={m.ym}
                          label={m.label}
                          total={m.total}
                          maxTotal={maxMonthlyTotal}
                          color="#3C6E91"
                          active={
                            periodMode === "month" &&
                            month === m.ym &&
                            !periodDrillDay
                          }
                          onClick={() => drillToMonth(m.ym)}
                          tooltip={monthlyDrillTooltips[m.ym]}
                          fmtMoney={fmtMoney}
                        />
                      ))}
                    </div>
                  </div>
                )}

              {!globalSearchActive &&
                periodMode === "month" &&
                !periodDrillDay &&
                weeklyExpenseTotals.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        letterSpacing: "0.1em",
                        textTransform: "uppercase",
                        color: "var(--ledger-muted)",
                        marginBottom: 10,
                      }}
                    >
                      Weekly spending &mdash; {monthNameOnly(month)}
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      {weeklyExpenseTotals.map((w) => (
                        <DrillBar
                          key={w.startStr}
                          id={w.startStr}
                          label={w.label}
                          total={w.total}
                          maxTotal={maxWeeklyTotal}
                          color="#3C6E91"
                          active={
                            periodMode === "week" &&
                            weekRange.startStr === w.startStr &&
                            !periodDrillDay
                          }
                          onClick={() => drillToWeek(w.startStr)}
                          labelWidth={118}
                          tooltip={weeklyDrillTooltips[w.startStr]}
                          fmtMoney={fmtMoney}
                        />
                      ))}
                    </div>
                  </div>
                )}

              {!globalSearchActive &&
                periodMode === "week" &&
                !periodDrillDay &&
                dailyExpenseTotals.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        letterSpacing: "0.1em",
                        textTransform: "uppercase",
                        color: "var(--ledger-muted)",
                        marginBottom: 10,
                      }}
                    >
                      Daily spending &mdash; {weekLabel(weekRange)}
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      {dailyExpenseTotals.map((d) => (
                        <DrillBar
                          key={d.date}
                          id={d.date}
                          label={d.label}
                          total={d.total}
                          maxTotal={maxDailyTotal}
                          color="#3C6E91"
                          active={periodDrillDay === d.date}
                          onClick={() => drillToDay(d.date)}
                          labelWidth={96}
                          tooltip={dailyDrillTooltips[d.date]}
                          fmtMoney={fmtMoney}
                        />
                      ))}
                    </div>
                  </div>
                )}

              {catTotals.length > 0 && !globalSearchActive && (
                <div style={{ marginBottom: 16 }}>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      letterSpacing: "0.1em",
                      textTransform: "uppercase",
                      color: "var(--ledger-muted)",
                      marginBottom: 10,
                    }}
                  >
                    Spending by category
                    {periodMode === "year" && (
                      <span
                        style={{
                          fontWeight: 400,
                          textTransform: "none",
                          letterSpacing: 0,
                          marginLeft: 8,
                          color: "var(--ledger-text-tertiary)",
                        }}
                      >
                        avg/mo across active months
                      </span>
                    )}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {catTotals.map((c) => (
                      <DrillBar
                        key={c.id}
                        id={c.id}
                        label={c.label}
                        total={c.total}
                        maxTotal={maxCatTotal}
                        color={c.color}
                        active={filterCat === c.id && filterType === "expense"}
                        onClick={() => drillToCategory(c.id, "expense")}
                        labelWidth={118}
                        secondaryAmount={
                          periodMode === "year"
                            ? yearCategoryAverages?.expense?.[c.id]
                            : undefined
                        }
                        tooltip={{
                          title: c.label,
                          total: c.total,
                          categories: [],
                        }}
                        fmtMoney={fmtMoney}
                      />
                    ))}
                  </div>
                </div>
              )}

            </CollapsiblePanel>
          )}

        {(investmentTotals.length > 0 || investmentEntries.length > 0) &&
          (filterType === "all" || filterType === "investment") && (
            <>
              {cumulativeInvestmentChart && (
                <CollapsiblePanel
                  title="Cumulative investments"
                  meta={`${fmtMoney(cumulativeInvestmentChart.stackedTotals.at(-1) || 0)} total · ${periodLabel}`}
                  open={showCumulativeInvestmentChart}
                  onToggle={() => setShowCumulativeInvestmentChart((v) => !v)}
                >
                  <CumulativeCategoryChart
                    chartData={cumulativeInvestmentChart.render}
                    subtitle={cumulativeInvestmentSubtitle}
                    emptyMessage="No investment data to chart for this period."
                    ariaLabel="Cumulative investments by category"
                  />
                </CollapsiblePanel>
              )}
            <CollapsiblePanel
              title="Investment details"
              meta={`${fmtMoney(periodInvestmentTotal)} · ${investmentEntries.length} entr${investmentEntries.length === 1 ? "y" : "ies"} · ${periodLabel}`}
              open={showInvestmentDetails}
              onToggle={() => setShowInvestmentDetails((v) => !v)}
            >
              {investmentTotals.length > 0 && !globalSearchActive && (
                <div style={{ marginBottom: 16 }}>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      letterSpacing: "0.1em",
                      textTransform: "uppercase",
                      color: "var(--ledger-muted)",
                      marginBottom: 10,
                    }}
                  >
                    Investments by type
                    {periodMode === "year" && (
                      <span
                        style={{
                          fontWeight: 400,
                          textTransform: "none",
                          letterSpacing: 0,
                          marginLeft: 8,
                          color: "var(--ledger-text-tertiary)",
                        }}
                      >
                        avg/mo across active months
                      </span>
                    )}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {investmentTotals.map((c) => (
                      <DrillBar
                        key={c.id}
                        id={c.id}
                        label={c.label}
                        total={c.total}
                        maxTotal={maxInvestmentTotal}
                        color={c.color}
                        active={filterCat === c.id && filterType === "investment"}
                        onClick={() => drillToCategory(c.id, "investment")}
                        labelWidth={118}
                        secondaryAmount={
                          periodMode === "year"
                            ? yearCategoryAverages?.investment?.[c.id]
                            : undefined
                        }
                        tooltip={{
                          title: c.label,
                          total: c.total,
                          categories: [],
                        }}
                        fmtMoney={fmtMoney}
                      />
                    ))}
                  </div>
                </div>
              )}

            </CollapsiblePanel>
            </>
          )}

        {incomeEntries.length > 0 &&
          (filterType === "all" || filterType === "income") && (
            <>
              {cumulativeIncomeChart && (
                <CollapsiblePanel
                  title="Cumulative income"
                  meta={`${fmtMoney(cumulativeIncomeChart.stackedTotals.at(-1) || 0)} total · ${periodLabel}`}
                  open={showCumulativeIncomeChart}
                  onToggle={() => setShowCumulativeIncomeChart((v) => !v)}
                >
                  <CumulativeCategoryChart
                    chartData={cumulativeIncomeChart.render}
                    subtitle={cumulativeIncomeSubtitle}
                    emptyMessage="No income data to chart for this period."
                    ariaLabel="Cumulative income by category"
                  />
                </CollapsiblePanel>
              )}
            <CollapsiblePanel
              title="Income details"
              meta={`${fmtMoney(periodIncomeTotal)} · ${incomeEntries.length} entr${incomeEntries.length === 1 ? "y" : "ies"} · ${periodLabel}`}
              open={showIncomeDetails}
              onToggle={() => setShowIncomeDetails((v) => !v)}
            >
              {incomeTotals.length > 0 && !globalSearchActive && (
                <div style={{ marginBottom: 16 }}>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      letterSpacing: "0.1em",
                      textTransform: "uppercase",
                      color: "var(--ledger-muted)",
                      marginBottom: 10,
                    }}
                  >
                    Income by category
                    {periodMode === "year" && (
                      <span
                        style={{
                          fontWeight: 400,
                          textTransform: "none",
                          letterSpacing: 0,
                          marginLeft: 8,
                          color: "var(--ledger-text-tertiary)",
                        }}
                      >
                        avg/mo across active months
                      </span>
                    )}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {incomeTotals.map((c) => (
                      <DrillBar
                        key={c.id}
                        id={c.id}
                        label={c.label}
                        total={c.total}
                        maxTotal={maxIncomeTotal}
                        color={c.color}
                        active={filterCat === c.id && filterType === "income"}
                        onClick={() => drillToCategory(c.id, "income")}
                        labelWidth={118}
                        secondaryAmount={
                          periodMode === "year"
                            ? yearCategoryAverages?.income?.[c.id]
                            : undefined
                        }
                        tooltip={{
                          title: c.label,
                          total: c.total,
                          categories: [],
                        }}
                        fmtMoney={fmtMoney}
                      />
                    ))}
                  </div>
                </div>
              )}
            </CollapsiblePanel>
            </>
          )}

        {periodMode === "month" && (
          <MonthlyAllocationPanel
            readOnly
            onGoToPlan={() => setActiveTab("plan")}
            overview={monthlyAllocationOverview}
            monthLabel={monthLabel(month)}
            drillGroups={allocationDrillData?.drillGroups}
            categoryTotalsByBucket={allocationDrillData?.categoryTotalsByBucket}
            fmtDateFull={fmtDateFull}
            catInfoFor={catInfoFor}
            onCategoryClick={drillToCategory}
          />
        )}

        {!globalSearchActive && savingTips.length > 0 && (
          <CollapsiblePanel
            title="Saving tips"
            meta={`${savingTips.length} suggestion${savingTips.length === 1 ? "" : "s"} · ${periodLabel}`}
            open={showSavingTips}
            onToggle={() => setShowSavingTips((v) => !v)}
          >
            <SavingTipsPanel
              tips={savingTips}
              periodLabel={periodLabel}
              onCategoryClick={(categoryId) => drillToCategory(categoryId, "expense")}
            />
          </CollapsiblePanel>
        )}

        </LedgerTabPanel>

        {statementPasteOpen && (
          <LedgerModal
            onClose={() => setStatementPasteOpen(false)}
            style={{ maxWidth: 560 }}
            labelledBy="statement-paste-title"
          >
              <div
                id="statement-paste-title"
                style={{
                  fontFamily: "'Fraunces', serif",
                  fontSize: 18,
                  fontWeight: 600,
                  marginBottom: 8,
                }}
              >
                Paste bank statement CSV
              </div>
              <div style={{ fontSize: 13, color: "var(--ledger-muted)", marginBottom: 14 }}>
                Copy rows from your bank&apos;s CSV export (including the header row)
                and paste them below. You&apos;ll map columns on the next step, same as
                for a file upload.
              </div>
              <textarea
                className="ledger-input"
                value={statementPasteText}
                onChange={(e) => setStatementPasteText(e.target.value)}
                placeholder={`Date,Description,Debit,Credit\n01/04/2025,UPI-SWIGGY,450,\n02/04/2025,SALARY,,50000`}
                rows={12}
                style={{
                  width: "100%",
                  resize: "vertical",
                  fontFamily: "ui-monospace, monospace",
                  fontSize: 12.5,
                  lineHeight: 1.45,
                  boxSizing: "border-box",
                }}
                autoFocus
              />
              <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
                <button
                  type="button"
                  className="ledger-btn"
                  onClick={handleStatementPasteSubmit}
                  disabled={!statementPasteText.trim()}
                >
                  Continue
                </button>
                <button
                  type="button"
                  className="ledger-btn ledger-btn-ghost"
                  onClick={() => setStatementPasteOpen(false)}
                >
                  Cancel
                </button>
              </div>
        </LedgerModal>
        )}

        {statementImport && (
          <LedgerModal
            onClose={() => setStatementImport(null)}
            style={{ maxWidth: 520 }}
            labelledBy="statement-import-title"
          >
              <div
                id="statement-import-title"
                style={{
                  fontFamily: "'Fraunces', serif",
                  fontSize: 18,
                  fontWeight: 600,
                  marginBottom: 8,
                }}
              >
                Map statement columns
              </div>
              <div style={{ fontSize: 13, color: "var(--ledger-muted)", marginBottom: 16 }}>
                {statementImport.fileName} &mdash; {statementImport.rows.length} rows
                {statementImport.mappingRemembered && (
                  <span style={{ color: "#2F6B4F", fontWeight: 600 }}>
                    {" "}
                    &middot; Using saved column mapping
                  </span>
                )}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {STATEMENT_MAP_FIELDS.map((field) => (
                  <div key={field.id}>
                    <label
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: "var(--ledger-muted)",
                        textTransform: "uppercase",
                        letterSpacing: "0.06em",
                        display: "block",
                        marginBottom: 5,
                      }}
                    >
                      {field.label}
                      {field.required ? " *" : ""}
                    </label>
                    <select
                      className="ledger-select"
                      value={statementImport.mapping[field.id] || ""}
                      onChange={(e) =>
                        updateStatementMapping(field.id, e.target.value)
                      }
                    >
                      <option value="">
                        {field.required ? "Select column" : "Not used"}
                      </option>
                      {statementImport.columns.map((col) => (
                        <option key={col} value={col}>
                          {col}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div style={{ marginTop: 14 }}>
                <label
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: "var(--ledger-muted)",
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    display: "block",
                    marginBottom: 5,
                  }}
                >
                  Date format in file
                </label>
                <select
                  className="ledger-select"
                  value={statementImport.dateFormat || "DMY"}
                  onChange={(e) =>
                    setStatementImport((prev) =>
                      prev ? { ...prev, dateFormat: e.target.value } : prev
                    )
                  }
                >
                  {DATE_FORMAT_OPTIONS.map((format) => (
                    <option key={format.id} value={format.id}>
                      {format.label}
                    </option>
                  ))}
                </select>
                {statementDateSamples.length > 0 && (
                  <div
                    style={{
                      fontSize: 12,
                      color: "var(--ledger-muted)",
                      marginTop: 8,
                      lineHeight: 1.6,
                    }}
                  >
                    Sample:{" "}
                    {statementDateSamples
                      .map(
                        (sample) =>
                          `"${sample.raw}" → ${sample.label} (${sample.parsed})`
                      )
                      .join(" · ")}
                  </div>
                )}
              </div>

              <div style={{ fontSize: 12, color: "var(--ledger-muted)", marginTop: 14 }}>
                Debits become expenses; credits become income. Category rules apply
                automatically.
              </div>
              {!mappingIsValid(statementImport.mapping) && (
                <div style={{ fontSize: 12.5, color: "#A93B3B", marginTop: 10 }}>
                  Map Date, Description, and at least one amount column.
                </div>
              )}
              <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
                <button
                  type="button"
                  className="ledger-btn"
                  onClick={handleStatementPreview}
                  disabled={!mappingIsValid(statementImport.mapping)}
                >
                  Preview import
                </button>
                <button
                  type="button"
                  className="ledger-btn ledger-btn-ghost"
                  onClick={() => setStatementImport(null)}
                >
                  Cancel
                </button>
              </div>
        </LedgerModal>
        )}

        {importPreview && importPreviewStats && (
          <LedgerModal
            onClose={() => setImportPreview(null)}
            closeOnBackdrop={false}
            style={{
              maxWidth: 980,
              width: "95vw",
              maxHeight: "90vh",
              display: "flex",
              flexDirection: "column",
            }}
            labelledBy="import-preview-title"
          >
              <div
                id="import-preview-title"
                style={{
                  fontFamily: "'Fraunces', serif",
                  fontSize: 18,
                  fontWeight: 600,
                  marginBottom: 8,
                }}
              >
                {importPreview.source === "statement"
                  ? "Review statement import"
                  : "Review import"}
              </div>
              <div style={{ fontSize: 13, color: "var(--ledger-muted)", marginBottom: 12 }}>
                {importPreview.fileName} &mdash; {importPreviewStats.total} record
                {importPreviewStats.total === 1 ? "" : "s"} found,{" "}
                {importPreviewStats.included} selected, {importPreviewStats.importable} ready
                {importPreviewStats.duplicates > 0 &&
                  ` (${importPreviewStats.duplicates} duplicate${importPreviewStats.duplicates === 1 ? "" : "s"} unchecked — same date & amount)`}
                {importPreviewStats.invalidIncluded > 0 && (
                  <span style={{ color: "#A93B3B" }}>
                    {" "}
                    &middot; {importPreviewStats.invalidIncluded} selected row
                    {importPreviewStats.invalidIncluded === 1 ? "" : "s"} need fixes
                  </span>
                )}
              </div>

              {accounts.length > 0 && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    flexWrap: "wrap",
                    marginBottom: 12,
                  }}
                >
                  <label style={{ fontSize: 12, color: "var(--ledger-muted)", fontWeight: 600 }}>
                    Assign to account:
                  </label>
                  <select
                    className="ledger-select"
                    style={{ width: "auto", minWidth: 180 }}
                    value={importAccountId}
                    onChange={(e) => setImportAccountId(e.target.value)}
                  >
                    <option value="">No account</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {importPreview.source === "statement" && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    flexWrap: "wrap",
                    marginBottom: 12,
                  }}
                >
                  <label
                    style={{
                      fontSize: 12,
                      color: "var(--ledger-muted)",
                      fontWeight: 600,
                    }}
                  >
                    Date format:
                  </label>
                  <select
                    className="ledger-select"
                    style={{ width: "auto", minWidth: 280 }}
                    value={importPreview.dateFormat || "DMY"}
                    onChange={(e) => updateImportPreviewDateFormat(e.target.value)}
                  >
                    {DATE_FORMAT_OPTIONS.map((format) => (
                      <option key={format.id} value={format.id}>
                        {format.label}
                      </option>
                    ))}
                  </select>
                  <span style={{ fontSize: 12, color: "var(--ledger-muted)" }}>
                    Change if dates or duplicate checks look wrong
                  </span>
                </div>
              )}

              {importPreview.rows.length > 0 && (
                <>
                  <div
                    style={{
                      display: "flex",
                      gap: 10,
                      marginBottom: 10,
                      flexWrap: "wrap",
                    }}
                  >
                    <button
                      type="button"
                      className="ledger-btn ledger-btn-ghost"
                      style={{
                        textTransform: "none",
                        letterSpacing: "normal",
                        fontWeight: 500,
                        padding: "7px 12px",
                      }}
                      onClick={() => setAllImportRowsIncluded(true)}
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      className="ledger-btn ledger-btn-ghost"
                      style={{
                        textTransform: "none",
                        letterSpacing: "normal",
                        fontWeight: 500,
                        padding: "7px 12px",
                      }}
                      onClick={() => setAllImportRowsIncluded(false)}
                    >
                      Exclude all
                    </button>
                  </div>
                  <div
                    style={{
                      border: "1px solid var(--ledger-border)",
                      borderRadius: 6,
                      overflow: "auto",
                      marginBottom: 12,
                      flex: 1,
                      minHeight: 240,
                      maxHeight: "52vh",
                      background: "var(--ledger-surface)",
                    }}
                  >
                    <table className="import-preview-table">
                      <thead>
                        <tr>
                          <th style={{ width: 36 }}>In</th>
                          <th style={{ width: 118 }}>Date</th>
                          <th style={{ width: 96 }}>Type</th>
                          <th>Description</th>
                          <th style={{ width: 150 }}>Category</th>
                          <th style={{ width: 96 }}>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importPreview.rows.map((row) => {
                          const rowError =
                            row.included && getRowValidationError(row);
                          const rowClass = [
                            !row.included ? "row-excluded" : "",
                            row.isDuplicate && row.included ? "row-duplicate" : "",
                            rowError ? "row-invalid" : "",
                          ]
                            .filter(Boolean)
                            .join(" ");
                          return (
                            <tr key={row.previewId} className={rowClass}>
                              <td>
                                <input
                                  type="checkbox"
                                  className="import-preview-check"
                                  checked={row.included}
                                  onChange={(e) =>
                                    patchImportPreviewRow(row.previewId, {
                                      included: e.target.checked,
                                    })
                                  }
                                  aria-label={`Include ${row.description}`}
                                />
                              </td>
                              <td>
                                <input
                                  className="import-preview-input"
                                  type="date"
                                  value={row.date || ""}
                                  onChange={(e) =>
                                    patchImportPreviewRow(row.previewId, {
                                      date: e.target.value,
                                    })
                                  }
                                />
                                {row.dateRaw && (
                                  <div
                                    style={{
                                      fontSize: 10,
                                      color: "var(--ledger-muted)",
                                      marginTop: 3,
                                    }}
                                  >
                                    File: {row.dateRaw}
                                    {row.date
                                      ? ` → ${formatISODateLabel(row.date)}`
                                      : ""}
                                  </div>
                                )}
                              </td>
                              <td>
                                <select
                                  className="import-preview-input"
                                  value={row.type}
                                  onChange={(e) =>
                                    patchImportPreviewRow(row.previewId, {
                                      type: e.target.value,
                                    })
                                  }
                                >
                                  <option value="expense">Expense</option>
                                  <option value="income">Income</option>
                                  <option value="investment">Investment</option>
                                </select>
                              </td>
                              <td>
                                <input
                                  className="import-preview-input"
                                  type="text"
                                  value={row.description}
                                  onChange={(e) =>
                                    patchImportPreviewRow(row.previewId, {
                                      description: e.target.value,
                                    })
                                  }
                                />
                                {row.isDuplicate && (
                                  <div
                                    style={{
                                      fontSize: 10.5,
                                      color: "#8B5E34",
                                      marginTop: 3,
                                    }}
                                  >
                                    {row.dateAmountMatches?.length > 0 ? (
                                      <>
                                        Same date &amp; amount as existing:{" "}
                                        {row.dateAmountMatches
                                          .slice(0, 2)
                                          .map((match) => {
                                            const cat = catInfoFor(
                                              match.type,
                                              match.category
                                            );
                                            return `${match.description}${
                                              cat?.label ? ` (${cat.label})` : ""
                                            }`;
                                          })
                                          .join(", ")}
                                        {row.dateAmountMatches.length > 2 &&
                                          ` +${row.dateAmountMatches.length - 2} more`}
                                      </>
                                    ) : (
                                      "Duplicate date & amount in this import"
                                    )}
                                  </div>
                                )}
                                {rowError && (
                                  <div
                                    style={{
                                      fontSize: 10.5,
                                      color: "#A93B3B",
                                      marginTop: 3,
                                    }}
                                  >
                                    {rowError}
                                  </div>
                                )}
                              </td>
                              <td>
                                <select
                                  className="import-preview-input"
                                  value={row.category}
                                  onChange={(e) =>
                                    patchImportPreviewRow(row.previewId, {
                                      category: e.target.value,
                                    })
                                  }
                                >
                                  {catsForType(row.type).map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.label}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td>
                                <input
                                  className="import-preview-input"
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={row.amount}
                                  onChange={(e) =>
                                    patchImportPreviewRow(row.previewId, {
                                      amount: e.target.value,
                                    })
                                  }
                                  style={{
                                    fontFamily: "'IBM Plex Mono', monospace",
                                  }}
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {importPreview.errors.length > 0 && (
                <div
                  style={{
                    fontSize: 12,
                    color: "#A93B3B",
                    marginBottom: 12,
                    maxHeight: 100,
                    overflowY: "auto",
                    border: "1px solid #E4C88A",
                    background: "#FBF3E6",
                    borderRadius: 6,
                    padding: "10px 12px",
                  }}
                >
                  <div style={{ fontWeight: 600, marginBottom: 6 }}>
                    Rows that could not be parsed
                  </div>
                  {importPreview.errors.map((err) => (
                    <div key={err}>{err}</div>
                  ))}
                </div>
              )}

              {importForceConfirm && (
                <div
                  style={{
                    fontSize: 13,
                    color: "#8B5E34",
                    marginBottom: 12,
                    border: "1px solid #E4C88A",
                    background: "#FBF3E6",
                    borderRadius: 6,
                    padding: "12px 14px",
                  }}
                >
                  <div style={{ fontWeight: 600, marginBottom: 6 }}>
                    Import duplicate entries?
                  </div>
                  <div style={{ marginBottom: 12, lineHeight: 1.5 }}>
                    {importForceConfirm.count} selected entr
                    {importForceConfirm.count === 1 ? "y has" : "ies have"} the same
                    date &amp; amount as an existing record. They will be added as
                    separate entries if you continue.
                  </div>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="ledger-btn"
                      onClick={() => confirmImport(true)}
                    >
                      Import anyway ({importForceConfirm.count} duplicate
                      {importForceConfirm.count === 1 ? "" : "s"})
                    </button>
                    <button
                      type="button"
                      className="ledger-btn ledger-btn-ghost"
                      onClick={() => setImportForceConfirm(null)}
                    >
                      Go back
                    </button>
                  </div>
                </div>
              )}

              <div style={{ display: "flex", gap: 10, flexShrink: 0 }}>
                <button
                  type="button"
                  className="ledger-btn"
                  onClick={() => confirmImport(false)}
                  disabled={importPreviewStats.importable === 0 || importForceConfirm}
                >
                  Import {importPreviewStats.importable} entr
                  {importPreviewStats.importable === 1 ? "y" : "ies"}
                </button>
                <button
                  type="button"
                  className="ledger-btn ledger-btn-ghost"
                  onClick={() => {
                    setImportForceConfirm(null);
                    setImportPreview(null);
                  }}
                >
                  Cancel
                </button>
              </div>
        </LedgerModal>
        )}

        {importConfirm && (
          <LedgerModal
            onClose={finishImportConfirm}
            closeOnBackdrop={false}
            style={{ maxWidth: 520 }}
            labelledBy="import-confirm-title"
          >
              <div
                id="import-confirm-title"
                style={{
                  fontFamily: "'Fraunces', serif",
                  fontSize: 18,
                  fontWeight: 600,
                  marginBottom: 8,
                }}
              >
                Import complete
              </div>
              <div style={{ fontSize: 13, color: "var(--ledger-muted)", marginBottom: 16 }}>
                {importConfirm.fileName}
              </div>

              <div
                style={{
                  border: "1px solid var(--ledger-border)",
                  borderRadius: 6,
                  background: "var(--ledger-surface)",
                  padding: "14px 16px",
                  marginBottom: 16,
                  fontSize: 13,
                  lineHeight: 1.7,
                }}
              >
                {importConfirm.mergedCount > 0 ? (
                  <div style={{ fontWeight: 600, color: "#2F6B4F", marginBottom: 8 }}>
                    {importConfirm.mergedCount} new entr
                    {importConfirm.mergedCount === 1 ? "y" : "ies"} added
                  </div>
                ) : (
                  <div style={{ fontWeight: 600, color: "#8B5E34", marginBottom: 8 }}>
                    No new entries added
                  </div>
                )}

                {importConfirm.dateFrom && importConfirm.dateTo && (
                  <div>
                    Date range: {fmtDateFull(importConfirm.dateFrom)}
                    {importConfirm.dateFrom !== importConfirm.dateTo &&
                      ` – ${fmtDateFull(importConfirm.dateTo)}`}
                  </div>
                )}

                {importConfirm.totals.expense > 0 && (
                  <div>Expenses: {fmtMoney(importConfirm.totals.expense)}</div>
                )}
                {importConfirm.totals.income > 0 && (
                  <div>Income: {fmtMoney(importConfirm.totals.income)}</div>
                )}
                {importConfirm.totals.investment > 0 && (
                  <div>Investments: {fmtMoney(importConfirm.totals.investment)}</div>
                )}

                {importConfirm.stats.total - importConfirm.stats.included > 0 && (
                  <div style={{ color: "var(--ledger-muted)" }}>
                    {importConfirm.stats.total - importConfirm.stats.included} row
                    {importConfirm.stats.total - importConfirm.stats.included === 1
                      ? ""
                      : "s"}{" "}
                    excluded
                  </div>
                )}
                {importConfirm.attemptedCount > importConfirm.mergedCount && (
                  <div style={{ color: "var(--ledger-muted)" }}>
                    {importConfirm.attemptedCount - importConfirm.mergedCount} duplicate
                    {importConfirm.attemptedCount - importConfirm.mergedCount === 1
                      ? ""
                      : "s"}{" "}
                    skipped
                  </div>
                )}
                {importConfirm.stats.included > importConfirm.attemptedCount && (
                  <div style={{ color: "#A93B3B" }}>
                    {importConfirm.stats.included - importConfirm.attemptedCount} selected row
                    {importConfirm.stats.included - importConfirm.attemptedCount === 1
                      ? ""
                      : "s"}{" "}
                    skipped (invalid fields)
                  </div>
                )}
                {importConfirm.parseErrors > 0 && (
                  <div style={{ color: "#A93B3B" }}>
                    {importConfirm.parseErrors} source row
                    {importConfirm.parseErrors === 1 ? "" : "s"} could not be parsed
                  </div>
                )}
                {importConfirm.dateAmountWarningCount > 0 && (
                  <div style={{ color: "#C08A28" }}>
                    {importConfirm.dateAmountWarningCount} duplicate entr
                    {importConfirm.dateAmountWarningCount === 1 ? "y" : "ies"} imported
                    anyway (same date &amp; amount as existing)
                  </div>
                )}
              </div>

              {importConfirm.mergedCount > 0 && (
                <div style={{ marginBottom: 18 }}>
                  <label
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: "var(--ledger-muted)",
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      display: "block",
                      marginBottom: 6,
                    }}
                  >
                    Tag imported entries
                  </label>
                  <input
                    className="ledger-input"
                    type="text"
                    placeholder={
                      importConfirm.suggestedLabel || "e.g. HDFC Jan 2026"
                    }
                    value={importConfirm.label}
                    onChange={(e) =>
                      setImportConfirm((prev) =>
                        prev ? { ...prev, label: e.target.value } : prev
                      )
                    }
                  />
                  <div style={{ fontSize: 12, color: "var(--ledger-muted)", marginTop: 6 }}>
                    Optional label applied to all {importConfirm.mergedCount} imported
                    entr{importConfirm.mergedCount === 1 ? "y" : "ies"}. Searchable in the
                    ledger.
                  </div>
                </div>
              )}

              <div style={{ display: "flex", gap: 10 }}>
                <button
                  type="button"
                  className="ledger-btn"
                  onClick={finishImportConfirm}
                >
                  Done
                </button>
              </div>
        </LedgerModal>
        )}

        <LedgerTabPanel tabId="family" activeTab={activeTab} when={!globalSearchActive}>
          <div className="family-assets-page">
            {familyAssetsLockIsActive(familyAssetsLock) && !familyAssetsUnlocked ? (
              <FamilyAssetsUnlockGate
                lock={familyAssetsLock}
                onUnlocked={() => setFamilyAssetsUnlocked(true)}
              />
            ) : (
              <>
                <div
                  style={{
                    fontFamily: "'Fraunces', serif",
                    fontSize: 20,
                    fontWeight: 600,
                    color: "var(--ledger-text)",
                    marginBottom: 12,
                  }}
                >
                  Family financial registry
                </div>
                <FamilyFinancePanel
                  registry={familyFinance}
                  onAddMember={addFamilyMember}
                  onRemoveMember={removeFamilyMember}
                  onAddRecord={addFamilyFinanceRecord}
                  onUpdateRecord={updateFamilyFinanceRecord}
                  onRemoveRecord={removeFamilyFinanceRecord}
                  onBulkImportRegistry={bulkImportFamilyFinanceRegistry}
                  onAddOtherDetail={addHouseholdOtherDetail}
                  onUpdateOtherDetail={updateHouseholdOtherDetail}
                  onRemoveOtherDetail={removeHouseholdOtherDetail}
                />
              </>
            )}
          </div>
        </LedgerTabPanel>

        <LedgerTabPanel tabId="settings" activeTab={activeTab} when={!globalSearchActive}>
        {cloudSync && (
          <CollapsiblePanel
            title="Google Drive backup"
            meta={
              backupSchedule.enabled
                ? `${BACKUP_FREQUENCIES.find((f) => f.id === backupSchedule.frequency)?.label || "Daily"} schedule · Last: ${formatLastBackup(backupSchedule.lastBackupAt)}`
                : "Schedule automatic backups to your Google Drive"
            }
            open={showDriveBackup}
            onToggle={() => setShowDriveBackup((v) => !v)}
          >
            {!userHasGoogleProvider(user) ? (
              <div style={{ fontSize: 13.5, color: "var(--ledger-muted)", lineHeight: 1.55 }}>
                Scheduled Drive backup requires signing in with Google. Email/password
                accounts can still use local Backup / Restore from Actions.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ fontSize: 12.5, color: "var(--ledger-muted)", lineHeight: 1.5 }}>
                  Scheduled backups run while this app is open (not in the background).
                  Daily means once per calendar day; weekly means once per week (Mon–Sun).
                </div>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    fontSize: 13.5,
                    color: "var(--ledger-text)",
                    cursor: driveBackupBusy ? "wait" : "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={backupSchedule.enabled}
                    disabled={driveBackupBusy}
                    onChange={(e) => {
                      if (e.target.checked) {
                        enableDriveBackupSchedule();
                      } else {
                        setBackupSchedule((prev) => ({ ...prev, enabled: false }));
                      }
                    }}
                  />
                  Enable scheduled backup to Google Drive
                </label>
                <div>
                  <label
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: "var(--ledger-muted)",
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      display: "block",
                      marginBottom: 5,
                    }}
                  >
                    Frequency
                  </label>
                  <select
                    className="ledger-select"
                    style={{ maxWidth: 180 }}
                    value={backupSchedule.frequency}
                    disabled={!backupSchedule.enabled || driveBackupBusy}
                    onChange={(e) =>
                      setBackupSchedule((prev) => ({
                        ...prev,
                        frequency: e.target.value,
                      }))
                    }
                  >
                    {BACKUP_FREQUENCIES.map((freq) => (
                      <option key={freq.id} value={freq.id}>
                        {freq.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div style={{ fontSize: 13, color: "var(--ledger-muted)", lineHeight: 1.55 }}>
                  Backups are saved to <strong>Expense Book Backups</strong> in Google Drive.
                  <div style={{ marginTop: 6 }}>
                    Last backup: {formatLastBackup(backupSchedule.lastBackupAt)}
                  </div>
                </div>
                <button
                  type="button"
                  className="ledger-btn ledger-btn-ghost"
                  style={{
                    textTransform: "none",
                    letterSpacing: "normal",
                    fontWeight: 500,
                  }}
                  disabled={driveBackupBusy}
                  onClick={() => runDriveBackup({ manual: true, forceAuth: true })}
                >
                  {driveBackupBusy ? "Uploading..." : "Backup to Drive now"}
                </button>
              </div>
            )}
          </CollapsiblePanel>
        )}
        <CollapsiblePanel
          title="Family assets security"
          meta={
            familyAssetsLockIsActive(familyAssetsLock)
              ? "PIN required to open Family assets"
              : "Optional PIN lock"
          }
          open={showFamilyAssetsSecurity}
          onToggle={() => setShowFamilyAssetsSecurity((v) => !v)}
        >
          <FamilyAssetsSecuritySettings
            lock={familyAssetsLock}
            onSaveLock={(next) => {
              setFamilyAssetsLock(normalizeFamilyAssetsLock(next));
              setFamilyAssetsUnlocked(false);
            }}
          />
        </CollapsiblePanel>

        <CollapsiblePanel
          title="Accounts"
          meta={
            accounts.length > 0
              ? `${accounts.length} account${accounts.length === 1 ? "" : "s"}`
              : "Bank, card, cash, or wallet"
          }
          open={showAccounts}
          onToggle={() => setShowAccounts((v) => !v)}
        >
          <AccountsPanel accounts={accounts} onAdd={addAccount} onRemove={removeAccount} />
        </CollapsiblePanel>

        {/* Category rules */}
        {categoryRuleCount > 0 && (
          <CollapsiblePanel
            title="Category rules"
            meta={`${categoryRuleCount} rule${categoryRuleCount === 1 ? "" : "s"} · auto-categorize imports`}
            open={showCategoryRules}
            onToggle={() => setShowCategoryRules((v) => !v)}
          >
            <div style={{ fontSize: 12.5, color: "var(--ledger-muted)", marginBottom: 12, lineHeight: 1.45 }}>
              Rules are saved when you manually pick a category. They help auto-categorize
              future imports with similar descriptions.
            </div>
            <div
              style={{
                display: "flex",
                gap: 8,
                marginBottom: 12,
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              <input
                className="ledger-input"
                type="search"
                placeholder="Search rules…"
                value={categoryRuleSearch}
                onChange={(e) => setCategoryRuleSearch(e.target.value)}
                style={{ flex: 1, minWidth: 160, maxWidth: 280 }}
              />
              <button
                type="button"
                className="ledger-btn ledger-btn-ghost"
                style={{
                  textTransform: "none",
                  letterSpacing: "normal",
                  fontWeight: 500,
                  padding: "7px 12px",
                }}
                onClick={() =>
                  confirmDelete({
                    title: "Remove unused rules?",
                    message: `Delete category rules that no longer match any transaction description? (${categoryRuleCount} rule${categoryRuleCount === 1 ? "" : "s"} saved.)`,
                    confirmLabel: "Remove unused",
                    onConfirm: pruneCategoryRules,
                  })
                }
              >
                Remove unused
              </button>
              <button
                type="button"
                className="ledger-btn ledger-btn-ghost"
                style={{
                  textTransform: "none",
                  letterSpacing: "normal",
                  fontWeight: 500,
                  padding: "7px 12px",
                  color: "#A93B3B",
                }}
                onClick={() =>
                  confirmDelete({
                    title: "Clear all category rules?",
                    message: `Permanently remove all ${categoryRuleCount} memorized categorization rule${categoryRuleCount === 1 ? "" : "s"}?`,
                    confirmLabel: "Clear all",
                    onConfirm: clearAllCategoryRules,
                  })
                }
              >
                Clear all
              </button>
            </div>
            {categoryRuleList.length === 0 ? (
              <div style={{ fontSize: 13, color: "var(--ledger-muted)" }}>
                No rules match your search.
              </div>
            ) : (
              <div
                style={{
                  border: "1px solid var(--ledger-border)",
                  borderRadius: 8,
                  background: "var(--ledger-surface)",
                  overflow: "hidden",
                  maxHeight: 280,
                  overflowY: "auto",
                }}
              >
                {categoryRuleList.map((rule, i) => (
                  <div
                    key={rule.pattern}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: "10px 16px",
                      borderTop: i === 0 ? "none" : "1px dashed var(--ledger-border-light)",
                      fontSize: 13,
                    }}
                  >
                    <div
                      style={{
                        flex: 1,
                        color: "var(--ledger-text)",
                        minWidth: 0,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                      title={rule.pattern}
                    >
                      {rule.pattern}
                    </div>
                    <div style={{ color: "var(--ledger-muted)", fontSize: 12, flexShrink: 0 }}>
                      {rule.type} &rarr; {rule.label}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        confirmDelete({
                          title: "Remove category rule?",
                          message: `Remove the rule for “${rule.pattern}” (${rule.type} → ${rule.label})?`,
                          confirmLabel: "Remove",
                          onConfirm: () =>
                            setCategoryRules((prev) => removeCategoryRule(prev, rule.pattern)),
                        })
                      }
                      style={{
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        color: "#A93B3B",
                        fontSize: 12,
                        flexShrink: 0,
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
            {categoryRuleSearch && categoryRuleList.length < categoryRuleCount && (
              <div style={{ fontSize: 12, color: "var(--ledger-muted)", marginTop: 8 }}>
                Showing {categoryRuleList.length} of {categoryRuleCount} rules
              </div>
            )}
          </CollapsiblePanel>
        )}

        <CollapsiblePanel
          title="About & releases"
          meta={`Version ${APP_VERSION}`}
          open={showAbout}
          onToggle={() => setShowAbout((v) => !v)}
        >
          <ReleaseNotesPanel />
        </CollapsiblePanel>

        </LedgerTabPanel>

        {loadError && (
          <div
            style={{
              marginBottom: 20,
              padding: "12px 14px",
              borderRadius: 6,
              border: "1px solid #E4C88A",
              background: "#FBF3E6",
              color: "#8B5E34",
              fontSize: 13,
            }}
          >
            {loadError}
          </div>
        )}

        {saveError && (
          <div style={{ marginTop: 16, fontSize: 12.5, color: "#A93B3B" }}>
            Your last change couldn't be saved. Check your connection and try
            again.
          </div>
        )}

        {splitEntry && (
          <SplitTransactionModal
            entry={splitEntry}
            siblings={getSplitSiblings(entries, splitEntry)}
            categories={catsForType(splitEntry.type)}
            fmtMoney={fmtMoney}
            fmtDateFull={fmtDateFull}
            onApply={applySplitTransaction}
            onUnsplit={splitEntry.splitGroupId ? unsplitTransaction : null}
            onClose={() => setSplitEntry(null)}
          />
        )}

        {periodReport && (
          <PeriodReportModal
            report={periodReport}
            onClose={() => setPeriodReport(null)}
            onPrint={printPeriodReport}
          />
        )}
      </div>
    </div>
  );
}
