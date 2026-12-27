import type { InspectionCoverage } from './inspectionCoverage';
import { inspectionStatus } from './inspectionStatus';

// Each location contributes once per IST day. Repeats before the ward is
// complete cannot be carried forward into a later round.
export function monthlyWardRounds(data: InspectionCoverage, month: string) {
  if (!data.inventoryAvailable || data.failedModules.length) return null;
  const wards = new Map<string, { locations: Set<string>; days: Map<number, Set<string>> }>();
  for (const a of data.assets) {
    if (!a.wardId || !a.id) continue;
    const ward = wards.get(a.wardId) ?? {locations:new Set<string>(),days:new Map<number,Set<string>>()};
    ward.locations.add(a.module + ':' + a.id);
    wards.set(a.wardId, ward);
  }
  for (const v of data.visits) {
    const ward = wards.get(v.wardId);
    const key = v.module + ':' + v.assetId;
    if (!ward?.locations.has(key) || inspectionStatus(v.status)==='unclassified') continue;
    const time = Date.parse(v.submittedAt || '');
    if (!Number.isFinite(time)) return null;
    const date = new Date(time + 330 * 60000).toISOString();
    if (date.slice(0,7)!==month) continue;
    const day = Number(date.slice(8,10));
    const seen = ward.days.get(day) ?? new Set<string>();
    seen.add(key);
    ward.days.set(day,seen);
  }
  const results = new Map<string,number>();
  for (const [id,ward] of wards) {
    let rounds = 0;
    const covered = new Set<string>();
    for (const day of [...ward.days.keys()].sort((a,b)=>a-b)) {
      for (const key of ward.days.get(day)!) covered.add(key);
      if (covered.size === ward.locations.size) {
        rounds++;
        covered.clear();
      }
    }
    results.set(id,rounds);
  }
  return results;
}
