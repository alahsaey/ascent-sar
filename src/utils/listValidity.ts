import { EmployeeList, ListPeriodType, ListValidityState } from '../types';
import { getTodayISODate } from './date';

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidISODateString(value?: string | null): value is string {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) return false;
  const [y, m, d] = trimmed.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Returns the inclusive number of days between two YYYY-MM-DD strings.
 */
export function getInclusiveDaySpan(startDate: string, endDate: string): number {
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  return Math.floor((endUtc - startUtc) / 86400000) + 1;
}

/**
 * Infers period type from start_date and end_date when not explicitly selected.
 */
export function inferListPeriodType(
  startDate?: string,
  endDate?: string,
  explicitType?: ListPeriodType
): ListPeriodType {
  if (explicitType === 'monthly' || explicitType === 'multi_month' || explicitType === 'annual') {
    return explicitType;
  }
  if (!isValidISODateString(startDate) || !isValidISODateString(endDate)) {
    return 'monthly';
  }
  const days = getInclusiveDaySpan(startDate, endDate);
  if (days >= 330) return 'annual';
  if (days <= 32) return 'monthly';
  return 'multi_month';
}

export function getPeriodTypeLabelAr(periodType?: ListPeriodType): string {
  switch (periodType) {
    case 'annual':
      return 'سنوية';
    case 'multi_month':
      return 'متعددة الشهور';
    case 'monthly':
    default:
      return 'شهرية';
  }
}

/**
 * Formats a YYYY-MM-DD date string into Arabic month + year (e.g., "ديسمبر 2026").
 */
export function formatMonthYearAr(dateStr?: string): string {
  if (!isValidISODateString(dateStr)) return 'الفترة المحددة';
  const [y, m] = dateStr.split('-').map(Number);
  return `${ARABIC_MONTHS[m - 1] || ''} ${y}`.trim();
}

/**
 * Formats a YYYY-MM-DD date string into readable Arabic day/month/year (e.g., "1 يناير 2027").
 */
export function formatISODateAr(dateStr?: string): string {
  if (!isValidISODateString(dateStr)) return 'غير محدد';
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${d} ${ARABIC_MONTHS[m - 1] || ''} ${y}`.trim();
}

/**
 * Returns a concise human-readable label describing the list's travel period (e.g. "شهر ديسمبر 2026" or "سنوية 2026").
 */
export function formatListPeriodShortAr(
  list: Pick<EmployeeList, 'startDate' | 'endDate' | 'periodType' | 'title'>
): string {
  const { startDate, endDate } = list;
  const pType = inferListPeriodType(startDate, endDate, list.periodType);

  if (isValidISODateString(startDate) && isValidISODateString(endDate)) {
    const [sy, sm] = startDate.split('-').map(Number);
    const [ey, em] = endDate.split('-').map(Number);
    if (pType === 'annual' && sy === ey) {
      return `سنوية ${sy}`;
    }
    if (sy === ey && sm === em) {
      return `شهر ${ARABIC_MONTHS[sm - 1]} ${sy}`;
    }
    return `من ${formatISODateAr(startDate)} إلى ${formatISODateAr(endDate)}`;
  }

  if (isValidISODateString(startDate)) {
    return `اعتباراً من ${formatISODateAr(startDate)}`;
  }

  return list.title || 'القائمة الحالية';
}

/**
 * Returns the first and last day (YYYY-MM-DD) of a month offset from a reference YYYY-MM-DD date.
 */
export function getMonthDateRange(baseDateStr: string, monthOffset: number = 0): {
  startDate: string;
  endDate: string;
  label: string;
} {
  const ref = isValidISODateString(baseDateStr) ? baseDateStr : getTodayISODate();
  const [y, m] = ref.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + monthOffset, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0));

  const fmt = (dt: Date) =>
    `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;

  const startDate = fmt(first);
  const endDate = fmt(last);
  return {
    startDate,
    endDate,
    label: `${ARABIC_MONTHS[first.getUTCMonth()]} ${first.getUTCFullYear()}`,
  };
}

/**
 * Returns Jan 1 to Dec 31 of the specified year (YYYY-MM-DD).
 */
export function getYearDateRange(year: number): {
  startDate: string;
  endDate: string;
  label: string;
} {
  return {
    startDate: `${year}-01-01`,
    endDate: `${year}-12-31`,
    label: `سنوية ${year}`,
  };
}

/**
 * Determines the authoritative runtime validity state of a list strictly according to Asia/Riyadh today date (YYYY-MM-DD).
 * - Archived -> 'archived'
 * - Non-active (uploaded / validated / approved draft) -> 'draft'
 * - Active & endDate < today -> 'expired' (auto-closed, never used for employee verification)
 * - Active & startDate > today -> 'upcoming' (future period, never grants boarding today)
 * - Active & within [startDate, endDate] (or legacy active without dates) -> 'active'
 */
export function getListValidityState(
  list: Pick<EmployeeList, 'status' | 'startDate' | 'endDate'>,
  todayRiyadh: string = getTodayISODate()
): ListValidityState {
  if (list.status === 'archived') {
    return 'archived';
  }
  if (list.status !== 'active') {
    return 'draft';
  }

  const start = isValidISODateString(list.startDate) ? list.startDate.trim() : undefined;
  const end = isValidISODateString(list.endDate) ? list.endDate.trim() : undefined;

  if (end && todayRiyadh > end) {
    return 'expired';
  }
  if (start && todayRiyadh < start) {
    return 'upcoming';
  }
  return 'active';
}

export function isListExpired(
  list: Pick<EmployeeList, 'status' | 'startDate' | 'endDate'>,
  todayRiyadh: string = getTodayISODate()
): boolean {
  return getListValidityState(list, todayRiyadh) === 'expired';
}

export function isListActiveToday(
  list: Pick<EmployeeList, 'status' | 'startDate' | 'endDate'>,
  todayRiyadh: string = getTodayISODate()
): boolean {
  return getListValidityState(list, todayRiyadh) === 'active';
}

export function isListUpcoming(
  list: Pick<EmployeeList, 'status' | 'startDate' | 'endDate'>,
  todayRiyadh: string = getTodayISODate()
): boolean {
  return getListValidityState(list, todayRiyadh) === 'upcoming';
}

/**
 * Checks whether two date ranges [aStart, aEnd] and [bStart, bEnd] overlap inclusively.
 */
export function doDateRangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

/**
 * Distinguishes between:
 *  - Legitimate coexisting lists (e.g., an annual list 2026-01-01..2026-12-31 alongside a monthly list 2026-12-01..2026-12-31,
 *    OR consecutive non-overlapping monthly lists 2026-12-01..2026-12-31 and 2027-01-01..2027-01-31) -> NOT duplicate!
 *  - Truly duplicate / conflicting lists covering overlapping dates of the SAME period type/scope
 *    (e.g., two December monthly lists, December overlapping January at month-end, or two overlapping annual lists,
 *    OR exact same start_date & end_date regardless of label) -> DUPLICATE!
 */
export function areListsDuplicateOrConflicting(
  a: Pick<EmployeeList, 'startDate' | 'endDate' | 'periodType'>,
  b: Pick<EmployeeList, 'startDate' | 'endDate' | 'periodType'>
): boolean {
  if (
    !isValidISODateString(a.startDate) ||
    !isValidISODateString(a.endDate) ||
    !isValidISODateString(b.startDate) ||
    !isValidISODateString(b.endDate)
  ) {
    return false;
  }

  const aStart = a.startDate.trim();
  const aEnd = a.endDate.trim();
  const bStart = b.startDate.trim();
  const bEnd = b.endDate.trim();

  // No date overlap at all (e.g., Dec 1-31 vs Jan 1-31) -> never a duplicate
  if (!doDateRangesOverlap(aStart, aEnd, bStart, bEnd)) {
    return false;
  }

  // Exact same date range -> always duplicate regardless of period type label
  if (aStart === bStart && aEnd === bEnd) {
    return true;
  }

  const aType = inferListPeriodType(aStart, aEnd, a.periodType);
  const bType = inferListPeriodType(bStart, bEnd, b.periodType);

  // Coexistence rule: an annual list does NOT conflict with a shorter monthly/multi-month list
  if (
    (aType === 'annual' && bType !== 'annual') ||
    (bType === 'annual' && aType !== 'annual')
  ) {
    return false;
  }

  // Same period type with overlapping dates (e.g., two Dec lists, or Dec overlapping Jan at end of month, or two overlapping annual lists)
  if (aType === bType) {
    return true;
  }

  // Two non-annual overlapping lists (monthly vs multi_month) -> check whether overlap is meaningful
  return false;
}

export interface DuplicateConflictPair {
  listA: EmployeeList;
  listB: EmployeeList;
  reason: string;
}

export interface ListStatusAnalysis {
  todayRiyadh: string;
  activeLists: EmployeeList[];
  upcomingLists: EmployeeList[];
  expiredLists: EmployeeList[];
  archivedLists: EmployeeList[];
  draftLists: EmployeeList[];
  duplicateIds: Set<string>;
  duplicatePairs: DuplicateConflictPair[];
  duplicateReasonsById: Record<string, string[]>;
  stateById: Record<string, ListValidityState>;
}

/**
 * Analyzes all lists according to Asia/Riyadh date to classify validity states and detect only true duplicates/overlaps.
 */
export function analyzeListsStatus(
  lists: EmployeeList[],
  todayRiyadh: string = getTodayISODate()
): ListStatusAnalysis {
  const activeLists: EmployeeList[] = [];
  const upcomingLists: EmployeeList[] = [];
  const expiredLists: EmployeeList[] = [];
  const archivedLists: EmployeeList[] = [];
  const draftLists: EmployeeList[] = [];
  const stateById: Record<string, ListValidityState> = {};

  for (const list of lists) {
    const state = getListValidityState(list, todayRiyadh);
    stateById[list.id] = state;
    if (state === 'active') activeLists.push(list);
    else if (state === 'upcoming') upcomingLists.push(list);
    else if (state === 'expired') expiredLists.push(list);
    else if (state === 'archived') archivedLists.push(list);
    else draftLists.push(list);
  }

  // Duplicate detection only among currently active or upcoming (non-expired, non-archived) lists
  const candidates = [...activeLists, ...upcomingLists];
  const duplicateIds = new Set<string>();
  const duplicatePairs: DuplicateConflictPair[] = [];
  const duplicateReasonsById: Record<string, string[]> = {};

  const pushReason = (id: string, reason: string) => {
    if (!duplicateReasonsById[id]) duplicateReasonsById[id] = [];
    if (!duplicateReasonsById[id].includes(reason)) {
      duplicateReasonsById[id].push(reason);
    }
  };

  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      const a = candidates[i];
      const b = candidates[j];
      if (areListsDuplicateOrConflicting(a, b)) {
        duplicateIds.add(a.id);
        duplicateIds.add(b.id);

        const isExact = a.startDate === b.startDate && a.endDate === b.endDate;
        const reason = isExact
          ? `مطابقة لنفس الفترة (${a.startDate} إلى ${a.endDate})`
          : `تداخل في الفترة الزمنية (${a.startDate}..${a.endDate} مع ${b.startDate}..${b.endDate})`;

        duplicatePairs.push({ listA: a, listB: b, reason });
        pushReason(a.id, `تتداخل/تتكرر مع «${b.title}» (${reason})`);
        pushReason(b.id, `تتداخل/تتكرر مع «${a.title}» (${reason})`);
      }
    }
  }

  return {
    todayRiyadh,
    activeLists,
    upcomingLists,
    expiredLists,
    archivedLists,
    draftLists,
    duplicateIds,
    duplicatePairs,
    duplicateReasonsById,
    stateById,
  };
}

/**
 * Checks whether a candidate list period conflicts with existing non-expired, non-archived active/upcoming lists.
 * Used for real-time warnings inside the Upload Modal and Edit Period Modal.
 */
export function findUploadDuplicateConflicts(
  candidate: { startDate: string; endDate: string; periodType: ListPeriodType },
  existingLists: EmployeeList[],
  excludeListId?: string,
  todayRiyadh: string = getTodayISODate()
): EmployeeList[] {
  if (!isValidISODateString(candidate.startDate) || !isValidISODateString(candidate.endDate)) {
    return [];
  }
  return existingLists.filter((existing) => {
    if (excludeListId && existing.id === excludeListId) return false;
    const state = getListValidityState(existing, todayRiyadh);
    if (state !== 'active' && state !== 'upcoming') return false;
    return areListsDuplicateOrConflicting(candidate, existing);
  });
}

/**
 * Returns the latest list approval timestamp label helper.
 */
export function getListApprovalTimestamp(list: EmployeeList): string {
  return list.approvedAt || list.uploadedAt || list.createdAt;
}
