import {
  FINANCE_RECORD_TYPES,
  financeRecordTypeMap,
  summarizeFamilyFinance,
} from "./familyFinance.js";

function sortByTitle(a, b) {
  return String(a.title).localeCompare(String(b.title));
}

/**
 * Build a household print report: each member → sections per holding type → line items.
 */
export function buildFamilyAssetsPrintReport(registry) {
  const household = summarizeFamilyFinance(registry, {});

  const members = [...registry.members]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((member) => {
      const records = registry.records.filter((r) => r.memberId === member.id);
      const summary = summarizeFamilyFinance(registry, { memberId: member.id });

      const byType = Object.create(null);
      for (const record of records) {
        if (!byType[record.type]) byType[record.type] = [];
        byType[record.type].push(record);
      }

      const typeSections = FINANCE_RECORD_TYPES.map((typeDef) => {
        const items = byType[typeDef.id];
        if (!items?.length) return null;
        const sorted = [...items].sort(sortByTitle);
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
    memberCount: registry.members.length,
    recordCount: registry.records.length,
  };
}

export function recordTypeLabel(typeId) {
  return financeRecordTypeMap[typeId]?.label || typeId;
}