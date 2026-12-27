export const rankingPeriods = [
  { months: 1, label: 'Monthly' },
  { months: 3, label: 'Quarterly (3 months)' },
  { months: 6, label: 'Half-yearly (6 months)' },
  { months: 12, label: 'Annually' },
] as const;

export function rankingRange(anchor: string, months: number, today: string, offset = 0) {
  const [year, month] = anchor.split('-').map(Number);
  const start = (Math.floor((month - 1) / months) + offset) * months;
  const day = (monthIndex: number, date: number) =>
    new Date(Date.UTC(year, monthIndex, date)).toISOString().slice(0, 10);
  const from = day(start, 1);
  const end = day(start + months, 0);
  return { from, to: end > today ? today : end };
}
