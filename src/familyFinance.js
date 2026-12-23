function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export const FINANCE_RECORD_TYPES = [
  { id: "bank", label: "Bank account", side: "asset", color: "#3C6E91" },
  { id: "fixed_deposit", label: "Fixed deposit / RD", side: "asset", color: "#8B5E34" },
  { id: "scss", label: "SCSS", side: "asset", color: "#7A5C34" },
  { id: "mutual_fund", label: "Mutual funds", side: "asset", color: "#3C6E91" },
  { id: "stocks", label: "Shares / stocks", side: "asset", color: "#2F6B4F" },
  { id: "ppf_epf", label: "PPF / EPF / NPS", side: "asset", color: "#4A5A91" },
  { id: "insurance", label: "Life / health insurance", side: "asset", color: "#5C4A91" },
  { id: "gold", label: "Gold / SGB", side: "asset", color: "#C08A28" },
  { id: "property", label: "Property", side: "asset", color: "#8B5E34" },
  { id: "other_asset", label: "Other asset", side: "asset", color: "#74836A" },
  { id: "home_loan", label: "Home loan", side: "liability", color: "#A93B3B" },
  { id: "personal_loan", label: "Personal / other loan", side: "liability", color: "#B15E86" },
  { id: "credit_card", label: "Credit card outstanding", side: "liability", color: "#A93B3B" },
  { id: "other_liability", label: "Other liability", side: "liability", color: "#9E6B6B" },
];

export const financeRecordTypeMap = Object.fromEntries(
  FINANCE_RECORD_TYPES.map((t) => [t.id, t])
);

const VALID_TYPE_IDS = new Set(FINANCE_RECORD_TYPES.map((t) => t.id));

export const NOMINEE_RECORD_TYPES = new Set(["bank", "fixed_deposit", "scss", "insurance"]);

export function recordUsesNominee(type) {
  return NOMINEE_RECORD_TYPES.has(type);
}

export function recordUsesAnnualFee(type) {
  return type === "credit_card";
}

export const HOUSEHOLD_OTHER_DETAIL_CATEGORIES = [
  { id: "mobile_postpaid", label: "Post-paid mobile" },
  { id: "broadband", label: "Broadband / Wi‑Fi" },
  { id: "electricity", label: "Electricity" },
  { id: "gas", label: "Gas (piped / LPG)" },
  { id: "water", label: "Water supply" },
  { id: "vehicle", label: "Vehicle (RC / insurance / service)" },
  { id: "dth_cable", label: "DTH / cable TV" },
  { id: "society", label: "Society / maintenance" },
  { id: "streaming", label: "Streaming / OTT" },
  { id: "domestic", label: "Domestic help / security" },
  { id: "other", label: "Other" },
];

const VALID_OTHER_DETAIL_CATEGORY_IDS = new Set(
  HOUSEHOLD_OTHER_DETAIL_CATEGORIES.map((c) => c.id)
);

export function householdOtherDetailCategoryLabel(categoryId) {
  return (
    HOUSEHOLD_OTHER_DETAIL_CATEGORIES.find((c) => c.id === categoryId)?.label ||
    String(categoryId || "").trim() ||
    "Other"
  );
}

export function emptyFamilyFinanceRegistry() {
  return { members: [], records: [], otherDetails: [] };
}

export function createFamilyMember(name) {
  const trimmed = String(name || "").trim();
  if (!trimmed) return null;
  return {
    id: uid(),
    name: trimmed,
    createdAt: new Date().toISOString(),
  };
}

function parseOptionalAmount(raw) {
  if (raw === "" || raw == null) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function financialRecordFieldsFromForm({
  memberId,
  type = "bank",
  title,
  institution = "",
  value,
  identifier = "",
  notes = "",
  maturityDate = null,
  asOfDate = null,
  nominee = "",
  annualFee = null,
}) {
  const member = String(memberId || "").trim();
  const recordType = VALID_TYPE_IDS.has(type) ? type : null;
  const trimmedTitle = String(title || "").trim();
  const amount = Number(value);
  if (!member || !trimmedTitle || !recordType || !Number.isFinite(amount)) return null;

  const nomineeStr = recordUsesNominee(recordType)
    ? String(nominee || "").trim()
    : "";
  let annualFeeNum = null;
  if (recordUsesAnnualFee(recordType)) {
    annualFeeNum = parseOptionalAmount(annualFee);
  }

  return {
    memberId: member,
    type: recordType,
    title: trimmedTitle,
    institution: String(institution || "").trim(),
    value: amount,
    identifier: String(identifier || "").trim(),
    notes: String(notes || "").trim(),
    maturityDate: maturityDate || null,
    asOfDate: asOfDate || new Date().toISOString().slice(0, 10),
    nominee: nomineeStr,
    annualFee: annualFeeNum,
  };
}

export function householdOtherDetailFieldsFromForm({
  category = "other",
  title,
  provider = "",
  reference = "",
  contact = "",
  billingCycle = "",
  notes = "",
}) {
  const trimmedTitle = String(title || "").trim();
  if (!trimmedTitle) return null;
  const cat = VALID_OTHER_DETAIL_CATEGORY_IDS.has(category) ? category : "other";
  return {
    category: cat,
    title: trimmedTitle,
    provider: String(provider || "").trim(),
    reference: String(reference || "").trim(),
    contact: String(contact || "").trim(),
    billingCycle: String(billingCycle || "").trim(),
    notes: String(notes || "").trim(),
  };
}

export function createHouseholdOtherDetail(fields) {
  const normalized = householdOtherDetailFieldsFromForm(fields);
  if (!normalized) return null;
  const now = new Date().toISOString();
  return {
    id: uid(),
    ...normalized,
    createdAt: now,
    updatedAt: now,
  };
}

export function createFinancialRecord(fields) {
  const normalized = financialRecordFieldsFromForm(fields);
  if (!normalized) return null;

  const now = new Date().toISOString();
  return {
    id: uid(),
    ...normalized,
    createdAt: now,
    updatedAt: now,
  };
}

export function normalizeFamilyFinanceRegistry(raw) {
  if (!raw || typeof raw !== "object") return emptyFamilyFinanceRegistry();

  const members = Array.isArray(raw.members)
    ? raw.members.filter((m) => m && m.id && String(m.name || "").trim())
    : [];

  const memberIds = new Set(members.map((m) => m.id));

  const records = Array.isArray(raw.records)
    ? raw.records.filter(
        (r) =>
          r &&
          r.id &&
          memberIds.has(r.memberId) &&
          VALID_TYPE_IDS.has(r.type) &&
          String(r.title || "").trim() &&
          Number.isFinite(Number(r.value))
      )
    : [];

  const otherDetails = Array.isArray(raw.otherDetails)
    ? raw.otherDetails
        .filter((d) => d && d.id && String(d.title || "").trim())
        .map((d) => {
          const cat = VALID_OTHER_DETAIL_CATEGORY_IDS.has(d.category) ? d.category : "other";
          return {
            ...d,
            category: cat,
            title: String(d.title).trim(),
            provider: String(d.provider || "").trim(),
            reference: String(d.reference || "").trim(),
            contact: String(d.contact || "").trim(),
            billingCycle: String(d.billingCycle || "").trim(),
            notes: String(d.notes || "").trim(),
          };
        })
    : [];

  return {
    members,
    records: records.map((r) => {
      const type = VALID_TYPE_IDS.has(r.type) ? r.type : r.type;
      const annualFee = recordUsesAnnualFee(type) ? parseOptionalAmount(r.annualFee) : null;
      return {
        ...r,
        title: String(r.title).trim(),
        institution: String(r.institution || "").trim(),
        value: Number(r.value),
        identifier: String(r.identifier || "").trim(),
        notes: String(r.notes || "").trim(),
        maturityDate: r.maturityDate || null,
        asOfDate: r.asOfDate || null,
        nominee: recordUsesNominee(type) ? String(r.nominee || "").trim() : "",
        annualFee,
      };
    }),
    otherDetails,
  };
}

export function summarizeFamilyFinance(registry, { memberId = null } = {}) {
  const records = registry.records.filter(
    (r) => !memberId || r.memberId === memberId
  );

  let assets = 0;
  let liabilities = 0;
  const byType = {};

  for (const record of records) {
    const typeInfo = financeRecordTypeMap[record.type];
    const side = typeInfo?.side === "liability" ? "liability" : "asset";
    const amount = Math.abs(Number(record.value) || 0);
    if (side === "liability") liabilities += amount;
    else assets += amount;

    if (!byType[record.type]) {
      byType[record.type] = { total: 0, count: 0, side };
    }
    byType[record.type].total += amount;
    byType[record.type].count += 1;
  }

  return {
    assets,
    liabilities,
    netWorth: assets - liabilities,
    recordCount: records.length,
    byType,
  };
}

export function memberLabel(registry, memberId) {
  if (!memberId) return null;
  const member = registry.members.find((m) => m.id === memberId);
  return member ? member.name : null;
}

export const HOUSEHOLD_VIEW_ID = "__household__";

export const FINANCE_RECORD_BUCKETS = [
  { id: "cash_bank", label: "Cash & bank" },
  { id: "investments", label: "Investments" },
  { id: "insurance_property", label: "Insurance & property" },
  { id: "loans_credit", label: "Loans & credit" },
];

const TYPE_TO_BUCKET = {
  bank: "cash_bank",
  fixed_deposit: "cash_bank",
  scss: "cash_bank",
  mutual_fund: "investments",
  stocks: "investments",
  ppf_epf: "investments",
  gold: "investments",
  other_asset: "investments",
  insurance: "insurance_property",
  property: "insurance_property",
  home_loan: "loans_credit",
  personal_loan: "loans_credit",
  credit_card: "loans_credit",
  other_liability: "loans_credit",
};

export function recordBucketId(type) {
  return TYPE_TO_BUCKET[type] || "investments";
}

export function groupRecordsByBucket(records) {
  const groups = Object.fromEntries(FINANCE_RECORD_BUCKETS.map((b) => [b.id, []]));
  for (const record of records) {
    const bucketId = recordBucketId(record.type);
    groups[bucketId].push(record);
  }
  for (const bucket of FINANCE_RECORD_BUCKETS) {
    groups[bucket.id].sort((a, b) => a.title.localeCompare(b.title));
  }
  return groups;
}

export function groupRecordsByType(records) {
  const groups = Object.fromEntries(FINANCE_RECORD_TYPES.map((t) => [t.id, []]));
  for (const record of records) {
    const key = VALID_TYPE_IDS.has(record.type) ? record.type : "other_asset";
    groups[key].push(record);
  }
  return groups;
}

export function listTypesWithRecords(records) {
  const grouped = groupRecordsByType(records);
  return FINANCE_RECORD_TYPES.filter((t) => grouped[t.id].length > 0);
}

export function summarizeBucketRecords(records) {
  let assets = 0;
  let liabilities = 0;
  for (const record of records) {
    const typeInfo = financeRecordTypeMap[record.type];
    const amount = Math.abs(Number(record.value) || 0);
    if (typeInfo?.side === "liability") liabilities += amount;
    else assets += amount;
  }
  return { assets, liabilities, net: assets - liabilities, count: records.length };
}

export const MATURITY_ALERT_DAYS = 14;

function localISODate(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addCalendarDays(isoDate, days) {
  const d = new Date(isoDate + "T00:00:00");
  d.setDate(d.getDate() + days);
  return localISODate(d);
}

function daysFromToday(isoDate, todayISO) {
  const start = new Date(todayISO + "T00:00:00").getTime();
  const end = new Date(isoDate + "T00:00:00").getTime();
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

/** Holdings that commonly use maturity dates (investments + FD/RD). */
export function isMaturityTrackedInvestment(type) {
  if (type === "fixed_deposit" || type === "scss") return true;
  return recordBucketId(type) === "investments";
}

/** Which optional columns to show in the per-type holdings grid. */
export function holdingGridColumnFlags(holdingTypeId) {
  const type = holdingTypeId || "";
  const maturityTracked =
    type === "fixed_deposit" || type === "scss" || isMaturityTrackedInvestment(type);
  return {
    nominee: recordUsesNominee(type),
    annualFee: recordUsesAnnualFee(type),
    maturity: maturityTracked,
    interest:
      maturityTracked || type === "home_loan" || type === "personal_loan",
  };
}

/**
 * Asset records with maturity on or after today and within `withinDays` (inclusive).
 * Sorted by maturity date ascending.
 */
export function listMaturingRecords(
  records,
  { withinDays = MATURITY_ALERT_DAYS, todayISO = null } = {}
) {
  const today = todayISO || localISODate();
  const lastDay = addCalendarDays(today, withinDays);

  return records
    .filter((r) => {
      if (!r.maturityDate) return false;
      if (!isMaturityTrackedInvestment(r.type)) return false;
      const md = String(r.maturityDate).slice(0, 10);
      return md >= today && md <= lastDay;
    })
    .map((r) => ({
      record: r,
      maturityDate: String(r.maturityDate).slice(0, 10),
      daysUntil: daysFromToday(String(r.maturityDate).slice(0, 10), today),
    }))
    .sort((a, b) => a.maturityDate.localeCompare(b.maturityDate));
}