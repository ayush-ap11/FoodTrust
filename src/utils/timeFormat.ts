import { DAYS_OF_WEEK } from '../constants/foodOptions';
import type {
  DailySchedule,
  DayOfWeek,
  OperatingHours,
  Time12Hour,
  WorkingDaysPreset,
} from '../types/profile';

/**
 * Converts a 12-hour time object into minutes from midnight (0..1439).
 * Handles 12:xx AM as 00:xx and 12:xx PM as 12:xx.
 */
export function toMinutesFromMidnight(time: Time12Hour): number {
  const normalizedHour = time.hour % 12;
  const hour24 = time.period === 'PM' ? normalizedHour + 12 : normalizedHour;
  return hour24 * 60 + time.minute;
}

/**
 * Formats a 12-hour Indian time string, e.g. "09:30 AM" or "12:00 PM".
 */
export function formatTime12Hour(time: Time12Hour, includeSeconds = false): string {
  const hourStr = String(time.hour).padStart(2, '0');
  const minStr = String(time.minute).padStart(2, '0');
  if (includeSeconds) {
    const secStr = String(time.second ?? 0).padStart(2, '0');
    return `${hourStr}:${minStr}:${secStr} ${time.period}`;
  }
  return `${hourStr}:${minStr} ${time.period}`;
}

/**
 * Returns true if the given open/close pair crosses midnight (overnight).
 */
export function isOvernightPair(openTime: Time12Hour, closeTime: Time12Hour): boolean {
  return toMinutesFromMidnight(closeTime) < toMinutesFromMidnight(openTime);
}

/**
 * Returns true if the schedule crosses midnight (overnight business).
 */
export function isOvernightSchedule(hours: OperatingHours): boolean {
  if (hours.scheduleMode === 'open_24_hours' || hours.is24Hours) return false;
  if (hours.scheduleMode === 'different_by_day') {
    return DAYS_OF_WEEK.some((day) => {
      const ds = hours.dailySchedules[day];
      return ds.isOpen && !ds.is24Hours && isOvernightPair(ds.openTime, ds.closeTime);
    });
  }
  return isOvernightPair(hours.openTime, hours.closeTime);
}

export function createDefaultDailySchedules(
  openTime: Time12Hour = { hour: 9, minute: 0, period: 'AM' },
  closeTime: Time12Hour = { hour: 9, minute: 0, period: 'PM' },
  workingDays: DayOfWeek[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
  is24Hours = false
): Record<DayOfWeek, DailySchedule> {
  const result = {} as Record<DayOfWeek, DailySchedule>;
  for (const day of DAYS_OF_WEEK) {
    result[day] = {
      isOpen: workingDays.includes(day),
      is24Hours,
      openTime: { ...openTime },
      closeTime: { ...closeTime },
    };
  }
  return result;
}

export function getWorkingDaysForPreset(
  preset: Exclude<WorkingDaysPreset, 'custom'>
): DayOfWeek[] {
  switch (preset) {
    case 'all_days':
      return ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
    case 'mon_fri':
      return ['mon', 'tue', 'wed', 'thu', 'fri'];
    case 'mon_sat':
      return ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  }
}

export function detectWorkingDaysPreset(days: DayOfWeek[]): WorkingDaysPreset {
  const set = new Set(days);
  if (set.size === 7) return 'all_days';
  if (
    set.size === 6 &&
    ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'].every((d) => set.has(d as DayOfWeek))
  ) {
    return 'mon_sat';
  }
  if (
    set.size === 5 &&
    ['mon', 'tue', 'wed', 'thu', 'fri'].every((d) => set.has(d as DayOfWeek))
  ) {
    return 'mon_fri';
  }
  return 'custom';
}

export function copyHoursToOtherSelectedDays(
  schedules: Record<DayOfWeek, DailySchedule>,
  sourceDay: DayOfWeek,
  workingDays: DayOfWeek[]
): Record<DayOfWeek, DailySchedule> {
  const source = schedules[sourceDay];
  const next = { ...schedules };
  for (const day of workingDays) {
    next[day] = {
      ...next[day],
      isOpen: true,
      is24Hours: source.is24Hours,
      openTime: { ...source.openTime },
      closeTime: { ...source.closeTime },
    };
  }
  return next;
}

/**
 * Formats operating hours cleanly for summary display.
 */
export function formatOperatingHours(
  hours: OperatingHours,
  open24Label: string,
  byDayLabel?: string
): string {
  if (hours.scheduleMode === 'open_24_hours' || hours.is24Hours) {
    return open24Label;
  }
  if (hours.scheduleMode === 'different_by_day') {
    return byDayLabel ?? `${formatTime12Hour(hours.openTime)} – ${formatTime12Hour(hours.closeTime)}`;
  }
  return `${formatTime12Hour(hours.openTime)} – ${formatTime12Hour(hours.closeTime)}`;
}
