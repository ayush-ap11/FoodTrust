import { router, useFocusEffect } from 'expo-router';
import { Copy, Info, Moon } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import { BackHandler, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { Time12Picker } from '@/components/forms/Time12Picker';
import { AnimatedSegmentedControl } from '@/components/ui/AnimatedSegmentedControl';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { BottomActionBar } from '@/components/ui/BottomActionBar';
import { GlassCard } from '@/components/ui/GlassCard';
import { MultiSelectChip } from '@/components/ui/MultiSelectChip';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SelectionCard } from '@/components/ui/SelectionCard';
import { Choices } from '@/features/foodtrustUI/ui';
import {
  DAYS_OF_WEEK,
  ESTABLISHMENT_TYPES,
  PREP_LOCATIONS,
  SERVICE_TYPES,
} from '@/constants/foodOptions';
import { Colors, DimensionsToken, Radii, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';
import type {
  DailySchedule,
  DayOfWeek,
  PrepLocation,
  ScheduleMode,
  ServiceType,
  WorkingDaysPreset,
} from '@/types/profile';
import {
  copyHoursToOtherSelectedDays,
  detectWorkingDaysPreset,
  getWorkingDaysForPreset,
  isOvernightPair,
} from '@/utils/timeFormat';
import {
  type BusinessFieldErrorKey,
  validateBusinessProfile,
} from '@/utils/validation';

type DayStatusValue = 'open' | 'closed' | 'hours24';

export default function BusinessProfileScreen() {
  const { t, draft, updateDraftProfile, setDraftStep } = useFoodTrust();
  const [submitted, setSubmitted] = useState(false);

  const business = draft?.profile.business;

  useFocusEffect(
    useCallback(() => {
      setDraftStep('business-profile');
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.back();
        return true;
      });
      return () => sub.remove();
    }, [setDraftStep])
  );

  if (!business) return null;

  const errors = submitted ? validateBusinessProfile(business) : {};
  const activePreset = detectWorkingDaysPreset(business.workingDays);
  const scheduleMode = business.operatingHours.scheduleMode;
  const sameOvernight =
    scheduleMode === 'same_every_day' &&
    isOvernightPair(business.operatingHours.openTime, business.operatingHours.closeTime);

  function getError(key: BusinessFieldErrorKey): string | null {
    if (!errors[key]) return null;
    return t.businessProfile.errors[key];
  }

  function applyPreset(preset: WorkingDaysPreset) {
    if (preset === 'custom') return;
    const nextDays = getWorkingDaysForPreset(preset);
    updateDraftProfile((prev) => {
      const nextSchedules = { ...prev.business.operatingHours.dailySchedules };
      for (const day of DAYS_OF_WEEK) {
        nextSchedules[day] = {
          ...nextSchedules[day],
          isOpen: nextDays.includes(day),
        };
      }
      return {
        ...prev,
        business: {
          ...prev.business,
          workingDays: nextDays,
          needsScheduleConfirmation: false,
          operatingHours: {
            ...prev.business.operatingHours,
            dailySchedules: nextSchedules,
          },
        },
      };
    }, 'business-profile');
  }

  function toggleDay(day: DayOfWeek) {
    updateDraftProfile((prev) => {
      const exists = prev.business.workingDays.includes(day);
      const nextDays = exists
        ? prev.business.workingDays.filter((d) => d !== day)
        : [...prev.business.workingDays, day];

      const nextSchedules = { ...prev.business.operatingHours.dailySchedules };
      nextSchedules[day] = {
        ...nextSchedules[day],
        isOpen: !exists,
      };

      return {
        ...prev,
        business: {
          ...prev.business,
          workingDays: nextDays,
          needsScheduleConfirmation: false,
          operatingHours: {
            ...prev.business.operatingHours,
            dailySchedules: nextSchedules,
          },
        },
      };
    }, 'business-profile');
  }

  function setScheduleMode(mode: ScheduleMode) {
    updateDraftProfile((prev) => ({
      ...prev,
      business: {
        ...prev.business,
        needsScheduleConfirmation: false,
        operatingHours: {
          ...prev.business.operatingHours,
          scheduleMode: mode,
          is24Hours: mode === 'open_24_hours',
        },
      },
    }), 'business-profile');
  }

  function updateDaySchedule(day: DayOfWeek, updater: (prev: DailySchedule) => DailySchedule) {
    updateDraftProfile((prev) => {
      const nextDay = updater(prev.business.operatingHours.dailySchedules[day]);
      const nextSchedules = {
        ...prev.business.operatingHours.dailySchedules,
        [day]: nextDay,
      };
      const nextWorkingDays = nextDay.isOpen
        ? Array.from(new Set([...prev.business.workingDays, day]))
        : prev.business.workingDays.filter((d) => d !== day);

      return {
        ...prev,
        business: {
          ...prev.business,
          workingDays: nextWorkingDays,
          needsScheduleConfirmation: false,
          operatingHours: {
            ...prev.business.operatingHours,
            dailySchedules: nextSchedules,
          },
        },
      };
    }, 'business-profile');
  }

  function toggleService(service: ServiceType) {
    updateDraftProfile((prev) => {
      const exists = prev.business.serviceTypes.includes(service);
      const nextServices = exists
        ? prev.business.serviceTypes.filter((s) => s !== service)
        : [...prev.business.serviceTypes, service];
      return {
        ...prev,
        business: { ...prev.business, serviceTypes: nextServices },
      };
    }, 'business-profile');
  }

  function handleContinue() {
    Keyboard.dismiss();
    setSubmitted(true);
    if (!business) return;
    const validationErrors = validateBusinessProfile(business);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }
    router.push('/(onboarding)/business-category');
  }

  const prepOptions = PREP_LOCATIONS.map((loc) => ({
    value: loc as PrepLocation,
    label: t.businessProfile.prepLocations[loc],
  }));

  const scheduleModeOptions: { value: ScheduleMode; label: string }[] = [
    { value: 'same_every_day', label: t.businessProfile.scheduleModes.same_every_day },
    { value: 'different_by_day', label: t.businessProfile.scheduleModes.different_by_day },
    { value: 'open_24_hours', label: t.businessProfile.scheduleModes.open_24_hours },
  ];

  const presets: Exclude<WorkingDaysPreset, 'custom'>[] = [
    'all_days',
    'mon_fri',
    'mon_sat',
  ];

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.businessProfile.title}
          subtitle={t.businessProfile.subtitle}
          backLabel={t.common.back}
          onBack={() => router.back()}
          step={{
            current: 2,
            total: 6,
            label: formatMessage(t.common.stepOf, { current: 2, total: 6 }),
          }}
        />
      }
      footer={
        <BottomActionBar
          secondaryAction={{
            label: t.common.back,
            onPress: () => router.back(),
          }}
          primaryAction={{
            label: t.common.continue,
            onPress: handleContinue,
          }}
        />
      }
    >
      <AppInput
        label={t.businessProfile.businessNameLabel}
        placeholder={t.businessProfile.businessNamePlaceholder}
        required
        value={business.businessName}
        maxLength={100}
        autoCapitalize="words"
        onChangeText={(text) =>
          updateDraftProfile((prev) => ({
            ...prev,
            business: { ...prev.business, businessName: text },
          }), 'business-profile')
        }
        error={getError('businessName')}
      />

      <View style={styles.rowTwo}>
        <View style={styles.col}>
          <AppInput
            label={t.businessProfile.establishmentYearLabel}
            placeholder={t.businessProfile.establishmentYearPlaceholder}
            required
            value={business.establishmentYear}
            keyboardType="number-pad"
            maxLength={4}
            onChangeText={(text) =>
              updateDraftProfile((prev) => ({
                ...prev,
                business: {
                  ...prev.business,
                  establishmentYear: text.replace(/\D/g, '').slice(0, 4),
                },
              }), 'business-profile')
            }
            error={getError('establishmentYear')}
          />
        </View>
        <View style={styles.col}>
          <AppInput
            label={t.businessProfile.foodHandlersLabel}
            placeholder={t.businessProfile.foodHandlersPlaceholder}
            required
            value={business.foodHandlersCount}
            keyboardType="number-pad"
            maxLength={4}
            onChangeText={(text) =>
              updateDraftProfile((prev) => ({
                ...prev,
                business: {
                  ...prev.business,
                  foodHandlersCount: text.replace(/\D/g, '').slice(0, 4),
                },
              }), 'business-profile')
            }
            error={getError('foodHandlers')}
          />
        </View>
      </View>

      <AppInput
        label={t.businessProfile.dailyCustomersLabel}
        placeholder={t.businessProfile.dailyCustomersPlaceholder}
        required
        value={business.avgDailyCustomers}
        keyboardType="number-pad"
        maxLength={6}
        onChangeText={(text) =>
          updateDraftProfile((prev) => ({
            ...prev,
            business: {
              ...prev.business,
              avgDailyCustomers: text.replace(/\D/g, '').slice(0, 6),
            },
          }), 'business-profile')
        }
        error={getError('dailyCustomers')}
      />

      <View style={styles.section}>
        <AppText variant="label" color={Colors.textPrimary}>
          {t.businessProfile.establishmentTypeLabel} *
        </AppText>
        <View style={styles.listGap}>
          {ESTABLISHMENT_TYPES.map((typeKey) => (
            <SelectionCard
              key={typeKey}
              title={t.businessProfile.establishmentTypes[typeKey]}
              selected={business.establishmentType === typeKey}
              onPress={() =>
                updateDraftProfile((prev) => ({
                  ...prev,
                  business: { ...prev.business, establishmentType: typeKey },
                }), 'business-profile')
              }
            />
          ))}
        </View>
        {getError('establishmentType') ? (
          <AppText variant="caption" color={Colors.error} accessibilityRole="alert">
            {getError('establishmentType')}
          </AppText>
        ) : null}
      </View>

      <View style={styles.section}>
        <AppText variant="label" color={Colors.textPrimary}>
          {t.businessProfile.prepLocationLabel} *
        </AppText>
        <Choices
          label={t.businessProfile.prepLocationLabel}
          list={prepOptions.map((o) => o.label)}
          selected={prepOptions.findIndex((o) => o.value === business.prepLocation)}
          onSelect={(idx) => {
            const picked = prepOptions[idx];
            if (!picked) return;
            updateDraftProfile((prev) => ({
              ...prev,
              business: { ...prev.business, prepLocation: picked.value },
            }), 'business-profile');
          }}
        />
        {getError('prepLocation') ? (
          <AppText variant="caption" color={Colors.error} accessibilityRole="alert">
            {getError('prepLocation')}
          </AppText>
        ) : null}
      </View>

      {business.needsScheduleConfirmation ? (
        <GlassCard variant="mint" style={styles.confirmBanner}>
          <Info size={16} color={Colors.forestGreen} strokeWidth={2.2} />
          <AppText variant="caption" color={Colors.forestGreen} style={styles.confirmText}>
            {t.businessProfile.confirmScheduleHint}
          </AppText>
        </GlassCard>
      ) : null}

      {/* Working Days Selector */}
      <View style={styles.section}>
        <AppText variant="label" color={Colors.textPrimary}>
          {t.businessProfile.workingDaysLabel} *
        </AppText>

        <View style={styles.presetRow}>
          {presets.map((preset) => (
            <MultiSelectChip
              key={preset}
              label={t.businessProfile.workingDaysPresets[preset]}
              selected={activePreset === preset}
              onPress={() => applyPreset(preset)}
            />
          ))}
        </View>

        <View style={styles.daysGrid}>
          {DAYS_OF_WEEK.map((day) => {
            const active = business.workingDays.includes(day);
            return (
              <Pressable
                key={day}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: active }}
                accessibilityLabel={t.businessProfile.days[day]}
                onPress={() => toggleDay(day)}
                style={({ pressed }) => [
                  styles.dayPill,
                  active && styles.dayPillActive,
                  pressed && styles.pressed,
                ]}
              >
                <AppText
                  variant="caption"
                  color={active ? Colors.white : Colors.textPrimary}
                >
                  {t.businessProfile.days[day]}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {getError('workingDays') ? (
          <AppText variant="caption" color={Colors.error} accessibilityRole="alert">
            {getError('workingDays')}
          </AppText>
        ) : null}
      </View>

      {/* Business Operating Hours */}
      <View style={styles.section}>
        <AppText variant="label" color={Colors.textPrimary}>
          {t.businessProfile.operatingHoursLabel} *
        </AppText>

        <AnimatedSegmentedControl<ScheduleMode>
          options={scheduleModeOptions}
          value={scheduleMode}
          accessibilityLabel={t.businessProfile.operatingHoursLabel}
          onChange={setScheduleMode}
        />

        {scheduleMode === 'same_every_day' ? (
          <GlassCard variant="white" style={styles.hoursCard}>
            <View style={styles.rowTwo}>
              <Time12Picker
                label={t.businessProfile.opensAt}
                value={business.operatingHours.openTime}
                confirmLabel={t.common.confirm}
                cancelLabel={t.common.cancel}
                onChange={(nextTime) =>
                  updateDraftProfile((prev) => ({
                    ...prev,
                    business: {
                      ...prev.business,
                      operatingHours: {
                        ...prev.business.operatingHours,
                        openTime: nextTime,
                      },
                    },
                  }), 'business-profile')
                }
              />
              <Time12Picker
                label={t.businessProfile.closesAt}
                value={business.operatingHours.closeTime}
                confirmLabel={t.common.confirm}
                cancelLabel={t.common.cancel}
                onChange={(nextTime) =>
                  updateDraftProfile((prev) => ({
                    ...prev,
                    business: {
                      ...prev.business,
                      operatingHours: {
                        ...prev.business.operatingHours,
                        closeTime: nextTime,
                      },
                    },
                  }), 'business-profile')
                }
              />
            </View>

            {sameOvernight ? (
              <View style={styles.overnightRow}>
                <Moon size={15} color={Colors.forestGreen} strokeWidth={2} />
                <AppText variant="caption" color={Colors.forestGreen}>
                  {t.businessProfile.overnightHint}
                </AppText>
              </View>
            ) : null}
          </GlassCard>
        ) : null}

        {scheduleMode === 'different_by_day' ? (
          <View style={styles.dailyList}>
            {DAYS_OF_WEEK.map((day) => {
              const ds = business.operatingHours.dailySchedules[day];
              const dayStatus: DayStatusValue = !ds.isOpen
                ? 'closed'
                : ds.is24Hours
                ? 'hours24'
                : 'open';
              const dayOvernight =
                ds.isOpen && !ds.is24Hours && isOvernightPair(ds.openTime, ds.closeTime);

              return (
                <GlassCard key={day} variant="white" style={styles.dayCard}>
                  <View style={styles.dayHeader}>
                    <AppText variant="bodyMedium" color={Colors.forestGreen}>
                      {t.businessProfile.days[day]}
                    </AppText>
                    {ds.isOpen && business.workingDays.length > 1 ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() =>
                          updateDraftProfile((prev) => ({
                            ...prev,
                            business: {
                              ...prev.business,
                              operatingHours: {
                                ...prev.business.operatingHours,
                                dailySchedules: copyHoursToOtherSelectedDays(
                                  prev.business.operatingHours.dailySchedules,
                                  day,
                                  prev.business.workingDays
                                ),
                              },
                            },
                          }), 'business-profile')
                        }
                        style={styles.copyBtn}
                      >
                        <Copy size={13} color={Colors.emerald} strokeWidth={2.2} />
                        <AppText variant="caption" color={Colors.emerald}>
                          {t.businessProfile.copyToSelectedDays}
                        </AppText>
                      </Pressable>
                    ) : null}
                  </View>

                  <AnimatedSegmentedControl<DayStatusValue>
                    options={[
                      { value: 'open', label: t.businessProfile.dayStatus.open },
                      { value: 'closed', label: t.businessProfile.dayStatus.closed },
                      { value: 'hours24', label: t.businessProfile.dayStatus.hours24 },
                    ]}
                    value={dayStatus}
                    onChange={(nextStatus) =>
                      updateDaySchedule(day, (prevDay) => ({
                        ...prevDay,
                        isOpen: nextStatus !== 'closed',
                        is24Hours: nextStatus === 'hours24',
                      }))
                    }
                  />

                  {dayStatus === 'open' ? (
                    <>
                      <View style={styles.rowTwo}>
                        <Time12Picker
                          compact
                          label={t.businessProfile.opensAt}
                          value={ds.openTime}
                          confirmLabel={t.common.confirm}
                          cancelLabel={t.common.cancel}
                          onChange={(nextTime) =>
                            updateDaySchedule(day, (prevDay) => ({
                              ...prevDay,
                              openTime: nextTime,
                            }))
                          }
                        />
                        <Time12Picker
                          compact
                          label={t.businessProfile.closesAt}
                          value={ds.closeTime}
                          confirmLabel={t.common.confirm}
                          cancelLabel={t.common.cancel}
                          onChange={(nextTime) =>
                            updateDaySchedule(day, (prevDay) => ({
                              ...prevDay,
                              closeTime: nextTime,
                            }))
                          }
                        />
                      </View>
                      {dayOvernight ? (
                        <View style={styles.overnightRow}>
                          <Moon size={14} color={Colors.forestGreen} strokeWidth={2} />
                          <AppText variant="caption" color={Colors.forestGreen}>
                            {t.businessProfile.overnightHint}
                          </AppText>
                        </View>
                      ) : null}
                    </>
                  ) : null}
                </GlassCard>
              );
            })}
          </View>
        ) : null}

        {scheduleMode === 'open_24_hours' ? (
          <GlassCard variant="emerald" style={styles.hours24Card}>
            <AppText variant="bodyMedium" color={Colors.white}>
              {t.businessProfile.open24HoursLabel}
            </AppText>
          </GlassCard>
        ) : null}

        {getError('operatingHours') ? (
          <AppText variant="caption" color={Colors.error} accessibilityRole="alert">
            {getError('operatingHours')}
          </AppText>
        ) : null}
      </View>

      <View style={styles.section}>
        <AppText variant="label" color={Colors.textPrimary}>
          {t.businessProfile.serviceTypeLabel} *
        </AppText>
        <View style={styles.chipWrap}>
          {SERVICE_TYPES.map((service) => (
            <MultiSelectChip
              key={service}
              label={t.businessProfile.serviceTypes[service]}
              selected={business.serviceTypes.includes(service)}
              onPress={() => toggleService(service)}
            />
          ))}
        </View>
        {getError('serviceTypes') ? (
          <AppText variant="caption" color={Colors.error} accessibilityRole="alert">
            {getError('serviceTypes')}
          </AppText>
        ) : null}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  confirmBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  confirmText: {
    flex: 1,
  },
  rowTwo: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  col: {
    flex: 1,
  },
  section: {
    gap: Spacing.xs + 2,
  },
  listGap: {
    gap: Spacing.xs,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  dayPill: {
    minWidth: 46,
    minHeight: DimensionsToken.minTouchTarget - 4,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radii.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayPillActive: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emerald,
  },
  pressed: {
    opacity: 0.85,
  },
  hoursCard: {
    gap: Spacing.sm,
  },
  hours24Card: {
    alignItems: 'center',
  },
  dailyList: {
    gap: Spacing.sm,
  },
  dayCard: {
    gap: Spacing.sm,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: Spacing.xs,
  },
  overnightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
});
