export const EVENT_DAYS = [
  { dayIndex: 1, dayLabel: 'Hari 1 (Kamis)' },
  { dayIndex: 2, dayLabel: "Hari 2 (Jum'at)" },
  { dayIndex: 3, dayLabel: 'Hari 3 (Sabtu)' },
  { dayIndex: 4, dayLabel: 'Hari 4 (Minggu)' },
];

export function getTodayWibDateStr(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function getTodayWibHour(): number {
  const str = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    hour12: false,
  }).format(new Date());
  return parseInt(str, 10) || 0;
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getEventDayDateStr(
  startDate: string | null | undefined,
  dayIndex: number
): string | null {
  if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate.trim())) {
    return null;
  }
  return addDaysToDateStr(startDate.trim(), dayIndex - 1);
}

export function formatDateIndo(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('id-ID', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getCurrentEventDayIndex(
  startDate: string | null | undefined,
  daysCount = 4
): number | null {
  if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate.trim())) {
    return null;
  }
  const today = getTodayWibDateStr();
  for (let i = 1; i <= daysCount; i++) {
    if (getEventDayDateStr(startDate, i) === today) {
      return i;
    }
  }
  return null;
}
