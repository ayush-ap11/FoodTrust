import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { en } = require('../../.tmp-test/i18n/en.js');
const { hi } = require('../../.tmp-test/i18n/hi.js');
const { mr } = require('../../.tmp-test/i18n/mr.js');
const {
  copyHoursToOtherSelectedDays,
  createDefaultDailySchedules,
  detectWorkingDaysPreset,
  formatScheduleSummary,
  formatTime12Hour,
  getWorkingDaysForPreset,
  isOvernightPair,
  normalizeDevanagariDigits,
  toMinutesFromMidnight,
} = require('../../.tmp-test/utils/timeFormat.js');
const {
  isValidBusinessName,
  isValidEstablishmentYear,
  isValidNonNegativeInt,
  isValidOperatingHours,
} = require('../../.tmp-test/utils/validation.js');

const ROOT = path.resolve(import.meta.dirname, '..', '..');

test('business name, year, and Devanagari numeric validation work across EN/HI/MR', () => {
  assert.equal(isValidBusinessName('Shree Ganesh Snacks & Chai'), true);
  assert.equal(isValidBusinessName('श्री गणेश स्नॅक्स'), true);
  assert.equal(isValidBusinessName('गणेश चाट कॉर्नर 24x7'), true);
  assert.equal(isValidBusinessName("Khan's Kitchen-2"), true);
  assert.equal(isValidBusinessName('   '), false);

  const currentYear = new Date().getFullYear();
  assert.equal(isValidEstablishmentYear(String(currentYear), currentYear), true);
  assert.equal(isValidEstablishmentYear('1900', currentYear), true);
  assert.equal(isValidEstablishmentYear(String(currentYear + 1), currentYear), false);
  assert.equal(isValidEstablishmentYear('1899', currentYear), false);

  assert.equal(normalizeDevanagariDigits('१२०'), '120');
  assert.equal(normalizeDevanagariDigits('०५'), '05');
  assert.equal(isValidNonNegativeInt('0', 10000), true);
  assert.equal(isValidNonNegativeInt('120', 500000), true);
  assert.equal(isValidNonNegativeInt('-3', 10000), false);
  assert.equal(isValidNonNegativeInt('2.5', 10000), false);
});

test('midnight, noon, exact minute formatting, and overnight schedule logic behave accurately', () => {
  assert.equal(toMinutesFromMidnight({ hour: 12, minute: 0, period: 'AM' }), 0);
  assert.equal(toMinutesFromMidnight({ hour: 12, minute: 0, period: 'PM' }), 720);
  assert.equal(formatTime12Hour({ hour: 8, minute: 1, period: 'AM' }), '08:01 AM');
  assert.equal(formatTime12Hour({ hour: 10, minute: 37, period: 'AM' }), '10:37 AM');
  assert.equal(formatTime12Hour({ hour: 11, minute: 59, period: 'PM' }), '11:59 PM');

  const openEvening = { hour: 7, minute: 0, period: 'PM' };
  const closeAfterMidnight = { hour: 2, minute: 0, period: 'AM' };
  assert.equal(isOvernightPair(openEvening, closeAfterMidnight), true);
  assert.equal(isOvernightPair({ hour: 9, minute: 0, period: 'AM' }, { hour: 9, minute: 0, period: 'PM' }), false);

  // Equal open/close is invalid unless open_24_hours is enabled
  const baseSchedules = createDefaultDailySchedules();
  assert.equal(
    isValidOperatingHours(
      {
        scheduleMode: 'same_every_day',
        is24Hours: false,
        openTime: { hour: 9, minute: 0, period: 'AM' },
        closeTime: { hour: 9, minute: 0, period: 'AM' },
        dailySchedules: baseSchedules,
      },
      ['mon', 'tue']
    ),
    false
  );
  assert.equal(
    isValidOperatingHours(
      {
        scheduleMode: 'open_24_hours',
        is24Hours: true,
        openTime: { hour: 9, minute: 0, period: 'AM' },
        closeTime: { hour: 9, minute: 0, period: 'AM' },
        dailySchedules: baseSchedules,
      },
      ['mon', 'tue']
    ),
    true
  );
});

test('working days presets, custom schedules, and copyHoursToOtherSelectedDays preserve data', () => {
  assert.equal(detectWorkingDaysPreset(getWorkingDaysForPreset('all_days')), 'all_days');
  assert.equal(detectWorkingDaysPreset(getWorkingDaysForPreset('mon_fri')), 'mon_fri');
  assert.equal(detectWorkingDaysPreset(getWorkingDaysForPreset('mon_sat')), 'mon_sat');
  assert.equal(detectWorkingDaysPreset(['mon', 'wed', 'fri']), 'custom');

  const schedules = createDefaultDailySchedules(
    { hour: 9, minute: 0, period: 'AM' },
    { hour: 9, minute: 0, period: 'PM' },
    ['mon', 'tue', 'wed']
  );
  schedules.mon = {
    isOpen: true,
    is24Hours: false,
    openTime: { hour: 7, minute: 30, period: 'AM' },
    closeTime: { hour: 10, minute: 15, period: 'PM' },
  };
  const copied = copyHoursToOtherSelectedDays(schedules, 'mon', ['mon', 'tue', 'wed']);
  assert.equal(copied.tue.openTime.hour, 7);
  assert.equal(copied.tue.openTime.minute, 30);
  assert.equal(copied.wed.closeTime.hour, 10);
  assert.equal(copied.sun.isOpen, false);
});

test('multilingual schedule summary and Step 04 translations are complete across en, hi, mr', () => {
  for (const [code, dict] of [
    ['en', en],
    ['hi', hi],
    ['mr', mr],
  ]) {
    assert.ok(dict.businessProfile.yourBusinessHeading.trim().length > 0, `${code} yourBusinessHeading`);
    assert.ok(dict.businessProfile.workingHoursHeading.trim().length > 0, `${code} workingHoursHeading`);
    assert.ok(dict.businessProfile.scheduleSummaryLabel.trim().length > 0, `${code} scheduleSummaryLabel`);
    assert.ok(dict.businessProfile.nextDaySuffix.trim().length > 0, `${code} nextDaySuffix`);
    assert.ok(dict.businessProfile.doneLabel.trim().length > 0, `${code} doneLabel`);

    const summary = formatScheduleSummary({
      workingDays: ['mon', 'tue', 'wed', 'thu', 'fri'],
      hours: {
        scheduleMode: 'same_every_day',
        is24Hours: false,
        openTime: { hour: 7, minute: 0, period: 'PM' },
        closeTime: { hour: 2, minute: 0, period: 'AM' },
        dailySchedules: createDefaultDailySchedules(),
      },
      dayLabels: dict.businessProfile.days,
      allDaysLabel: dict.businessProfile.workingDaysPresets.all_days,
      monFriLabel: dict.businessProfile.workingDaysPresets.mon_fri,
      monSatLabel: dict.businessProfile.workingDaysPresets.mon_sat,
      open24Label: dict.businessProfile.open24HoursLabel,
      byDayLabel: dict.businessProfile.differentByDaySummary,
      nextDayLabel: dict.businessProfile.nextDaySuffix,
      noDaysLabel: dict.businessProfile.errors.workingDays,
    });
    assert.ok(summary.includes(dict.businessProfile.nextDaySuffix), `${code} overnight summary`);
  }
});

test('EstablishmentTypeSheet and business-profile preserve exact IDs, subviews, and clean white glassmorphism', () => {
  const estSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/onboarding/EstablishmentTypeSheet.tsx'),
    'utf8'
  );
  for (const id of [
    'permanent_shop',
    'temporary_stall',
    'mobile_cart',
    'food_truck',
    'home_kitchen',
    'commercial_kitchen',
  ]) {
    assert.ok(estSrc.includes(`'${id}'`), `Missing establishment type ${id}`);
  }

  const bizSrc = fs.readFileSync(
    path.join(ROOT, 'src/app/(onboarding)/business-profile.tsx'),
    'utf8'
  );
  assert.match(bizSrc, /setBusinessSubview/);
  assert.match(bizSrc, /EstablishmentYearPicker/);
  assert.match(bizSrc, /EstablishmentTypeSheet/);
  assert.match(bizSrc, /NumericStepper/);
  assert.match(bizSrc, /CustomerVolumeInput/);
  assert.match(bizSrc, /WorkingDaysSelector/);
  assert.match(bizSrc, /Time12Picker/);
  assert.doesNotMatch(bizSrc, /emeraldBackdropWrap/);
});
