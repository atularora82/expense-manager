import {
  FINANCE_RECORD_TYPES,
  financeRecordTypeMap,
  summarizeFamilyFinance,
} from "./familyFinance.js";

/** Soonest maturity first; no maturity date sorts last; title breaks ties. */
function sortByMaturityEarliest(a, b) {
  const da = a.maturityDate ? String(a.maturityDate).slice(0, 10) : "9999-99-99";
  const db = b.maturityDate ? String(b.maturityDate).slice(0, 10) : "9999-99-99";
  const cmp = da.localeCompare(db);
  if (cmp !== 0) return cmp;
  return String(a.title).localeCompare(String(b.title));
}

/**
 * Build a household print report: each member → sections per holding type → line items.
 * @param {{ memberIds?: string[] | null }} options — when set, only these member ids are included
 */
export function buildFamilyAssetsPrintReport(registry, options = {}) {
  const allMemberIds = registry.members.map((m) => m.id);
  const memberIds = options.memberIds;
  const useAllMembers =
    memberIds == null ||
    (Array.isArray(memberIds) && memberIds.length >= allMemberIds.length);
  const idSet = useAllMembers
    ? new Set(allMemberIds)
    : new Set(Array.isArray(memberIds) ? memberIds : []);

  const scopedMembers = registry.members.filter((m) => idSet.has(m.id));
  const scopedRecords = registry.records.filter((r) => idSet.has(r.memberId));
  const scopedRegistry = { members: scopedMembers, records: scopedRecords };

  const household = summarizeFamilyFinance(scopedRegistry, {});

  const members = [...scopedMembers]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((member) => {
      const records = scopedRecords.filter((r) => r.memberId === member.id);
      const summary = summarizeFamilyFinance(scopedRegistry, { memberId: member.id });

      const byType = Object.create(null);
      for (const record of records) {
        if (!byType[record.type]) byType[record.type] = [];
        byType[record.type].push(record);
      }

      const typeSections = FINANCE_RECORD_TYPES.map((typeDef) => {
        const items = byType[typeDef.id];
        if (!items?.length) return null;
        const sorted = [...items].sort(sortByMaturityEarliest);
        const total = sorted.reduce((sum, r) => sum + Math.abs(Number(r.value) || 0), 0);
        return {
          typeId: typeDef.id,
          label: typeDef.label,
          side: typeDef.side,
          total,
          count: sorted.length,
          items: sorted,
        };
      }).filter(Boolean);

      return {
        member,
        summary,
        typeSections,
      };
    })
    .filter((block) => block.typeSections.length > 0);

  return {
    generatedAt: new Date().toISOString(),
    household,
    members,
    memberCount: scopedMembers.length,
    recordCount: scopedRecords.length,
    totalMemberCount: registry.members.length,
    allMembersIncluded: useAllMembers || idSet.size >= allMemberIds.length,
    includedMemberIds: [...idSet],
  };
}

export function recordTypeLabel(typeId) {
  return financeRecordTypeMap[typeId]?.label || typeId;
}