import type { OperationalReport } from '../types';
import { inspectionStatus } from './inspectionStatus';

export function surveyActivity(reports: OperationalReport[]) {
  const people = new Map<string, {id:string; name:string; days:Set<string>; reports:Set<string>}>();
  for (const report of reports) {
    const id = report.submittedByUserId;
    if (!id || !report.inspectionDate || inspectionStatus(report.status)==='unclassified') continue;
    const person = people.get(id) ?? {
      id, name:report.submittedByName || 'Name unavailable', days:new Set<string>(), reports:new Set<string>()
    };
    person.days.add(report.inspectionDate);
    person.reports.add(report.id);
    people.set(id,person);
  }
  return [...people.values()].sort((a,b)=>b.days.size-a.days.size || a.name.localeCompare(b.name));
}
