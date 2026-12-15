import {
  Briefcase,
  Calendar,
  Clock,
  Edit3,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Store,
  Tags,
  User,
  Users,
  Utensils,
} from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { DAYS_OF_WEEK } from '@/constants/foodOptions';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import type { Translations } from '@/i18n/types';
import type { FoodTrustProfile, OnboardingStepKey } from '@/types/profile';
import { getRelevantPracticeQuestions } from '@/utils/foodQuestions';
import { formatOperatingHours, formatTime12Hour } from '@/utils/timeFormat';
import { AppText } from './AppText';

export interface ProfileSummarySectionsProps {
  profile: FoodTrustProfile;
  t: Translations;
  onEditSection: (step: OnboardingStepKey) => void;
  showPractices?: boolean;
}

interface StatTileProps {
  icon: React.ReactNode;
  label: string;
  value: string;
}

function StatTile({ icon, label, value }: StatTileProps) {
  return (
    <View style={styles.statTile}>
      <View style={styles.statIcon}>{icon}</View>
      <AppText variant="caption" color={Colors.textSecondary} numberOfLines={1}>
        {label}
      </AppText>
      <AppText variant="bodyMedium" color={Colors.textPrimary} numberOfLines={2}>
        {value}
      </AppText>
    </View>
  );
}

interface InfoRowProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  isFirst?: boolean;
}

function InfoRow({ icon, label, value, isFirst = false }: InfoRowProps) {
  return (
    <View style={[styles.infoRow, !isFirst && styles.infoRowBorder]}>
      <View style={styles.infoIcon}>{icon}</View>
      <View style={styles.infoContent}>
        <AppText variant="caption" color={Colors.textSecondary}>
          {label}
        </AppText>
        <AppText variant="bodyMedium" color={Colors.textPrimary}>
          {value}
        </AppText>
      </View>
    </View>
  );
}

interface SectionCardProps {
  icon: React.ReactNode;
  title: string;
  editLabel: string;
  onEdit: () => void;
  children: React.ReactNode;
}

function SectionCard({ icon, title, editLabel, onEdit, children }: SectionCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleGroup}>
          <View style={styles.headerIconBox}>{icon}</View>
          <AppText variant="subtitle" color={Colors.textPrimary} style={styles.cardTitle}>
            {title}
          </AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${editLabel} ${title}`}
          hitSlop={8}
          onPress={onEdit}
          style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}
        >
          <Edit3 size={13} color={Colors.emerald} strokeWidth={2.2} />
          <AppText variant="caption" color={Colors.emerald}>
            {editLabel}
          </AppText>
        </Pressable>
      </View>
      <View style={styles.cardBody}>{children}</View>
    </View>
  );
}

export function ProfileSummarySections({
  profile,
  t,
  onEditSection,
  showPractices = true,
}: ProfileSummarySectionsProps) {
  const { owner, business, categories, foodDetails, address } = profile;
  const L = t.profileReview.labels;

  const yesNoText = (val: string) => {
    if (val === 'yes') return t.common.yes;
    if (val === 'no') return t.common.no;
    if (val === 'unsure') return t.common.unsure;
    return L.notProvided;
  };

  const relevantPractices = getRelevantPracticeQuestions({
    dietaryCategory: foodDetails.dietaryCategory,
    foodTypes: foodDetails.foodTypes,
    primaryCategory: categories.primaryCategory,
  });

  const hoursSummaryText =
    business.operatingHours.scheduleMode === 'different_by_day'
      ? DAYS_OF_WEEK.map((day) => {
          const ds = business.operatingHours.dailySchedules[day];
          const dayLabel = t.businessProfile.days[day];
          if (!ds?.isOpen) return `${dayLabel}: ${t.businessProfile.dayStatus.closed}`;
          if (ds.is24Hours) return `${dayLabel}: ${t.businessProfile.dayStatus.hours24}`;
          return `${dayLabel}: ${formatTime12Hour(ds.openTime)} – ${formatTime12Hour(ds.closeTime)}`;
        }).join('\n')
      : formatOperatingHours(
          business.operatingHours,
          t.businessProfile.open24HoursLabel,
          t.businessProfile.differentByDaySummary
        );

  const addressLines = [
    address.shopOrStallNumber,
    address.streetOrLocality,
    address.landmark,
    [address.cityOrVillage, address.district].filter(Boolean).join(', '),
    [address.stateOrUt, address.pinCode].filter(Boolean).join(' – '),
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <View style={styles.container}>
      {/* 1. Owner Details */}
      <SectionCard
        icon={<User size={18} color={Colors.emerald} strokeWidth={2.2} />}
        title={t.profileReview.sections.owner}
        editLabel={t.common.edit}
        onEdit={() => onEditSection('owner-profile')}
      >
        <View style={styles.statGrid}>
          <StatTile
            icon={<Briefcase size={15} color={Colors.emerald} strokeWidth={2} />}
            label={L.role}
            value={owner.role ? t.ownerProfile.roles[owner.role] : L.notProvided}
          />
          <StatTile
            icon={<Clock size={15} color={Colors.emerald} strokeWidth={2} />}
            label={L.experience}
            value={owner.experience ? t.ownerProfile.experience[owner.experience] : L.notProvided}
          />
        </View>

        <View style={styles.rowsBox}>
          <InfoRow
            isFirst
            icon={<User size={16} color={Colors.textSecondary} strokeWidth={2} />}
            label={L.fullName}
            value={owner.fullName || L.notProvided}
          />
          <InfoRow
            icon={<Phone size={16} color={Colors.textSecondary} strokeWidth={2} />}
            label={L.mobile}
            value={owner.mobileNumber ? `+91 ${owner.mobileNumber}` : L.notProvided}
          />
          {owner.email ? (
            <InfoRow
              icon={<Mail size={16} color={Colors.textSecondary} strokeWidth={2} />}
              label={L.email}
              value={owner.email}
            />
          ) : null}
          <InfoRow
            icon={<ShieldCheck size={16} color={Colors.textSecondary} strokeWidth={2} />}
            label={`${L.training} · ${L.fostac}`}
            value={`${yesNoText(owner.foodSafetyTraining)} · ${yesNoText(owner.fostacCertified)}`}
          />
        </View>
      </SectionCard>

      {/* 2. Business Details */}
      <SectionCard
        icon={<Store size={18} color={Colors.emerald} strokeWidth={2.2} />}
        title={t.profileReview.sections.business}
        editLabel={t.common.edit}
        onEdit={() => onEditSection('business-profile')}
      >
        <View style={styles.rowsBox}>
          <InfoRow
            isFirst
            icon={<Store size={16} color={Colors.textSecondary} strokeWidth={2} />}
            label={L.businessName}
            value={business.businessName || L.notProvided}
          />
          <InfoRow
            icon={<Briefcase size={16} color={Colors.textSecondary} strokeWidth={2} />}
            label={L.estType}
            value={
              business.establishmentType
                ? t.businessProfile.establishmentTypes[business.establishmentType]
                : L.notProvided
            }
          />
        </View>

        <View style={styles.statGrid}>
          <StatTile
            icon={<Calendar size={15} color={Colors.emerald} strokeWidth={2} />}
            label={L.year}
            value={business.establishmentYear || L.notProvided}
          />
          <StatTile
            icon={<Users size={15} color={Colors.emerald} strokeWidth={2} />}
            label={L.handlers}
            value={business.foodHandlersCount || '0'}
          />
          <StatTile
            icon={<Users size={15} color={Colors.emerald} strokeWidth={2} />}
            label={L.customers}
            value={business.avgDailyCustomers || '0'}
          />
        </View>
      </SectionCard>

      {/* 3. Business Categories */}
      <SectionCard
        icon={<Tags size={18} color={Colors.emerald} strokeWidth={2.2} />}
        title={t.profileReview.sections.categories}
        editLabel={t.common.edit}
        onEdit={() => onEditSection('business-category')}
      >
        <View style={styles.tagBlock}>
          {categories.primaryCategory ? (
            <View style={styles.primaryTag}>
              <AppText variant="caption" color={Colors.white}>
                {t.businessCategory.items[categories.primaryCategory]}
              </AppText>
            </View>
          ) : null}
          {categories.secondaryCategories.map((id) => (
            <View key={id} style={styles.secondaryTag}>
              <AppText variant="caption" color={Colors.textPrimary}>
                {t.businessCategory.items[id]}
              </AppText>
            </View>
          ))}
        </View>
        {categories.otherCategoryDescription ? (
          <AppText variant="caption" color={Colors.textSecondary}>
            {L.otherCategory}: {categories.otherCategoryDescription}
          </AppText>
        ) : null}
      </SectionCard>

      {/* 4. Food Details */}
      <SectionCard
        icon={<Utensils size={18} color={Colors.emerald} strokeWidth={2.2} />}
        title={t.profileReview.sections.food}
        editLabel={t.common.edit}
        onEdit={() => onEditSection('food-details')}
      >
        <View style={styles.rowsBox}>
          <InfoRow
            isFirst
            icon={<Utensils size={16} color={Colors.textSecondary} strokeWidth={2} />}
            label={L.dietary}
            value={
              foodDetails.dietaryCategory
                ? t.foodDetails.dietaryOptions[foodDetails.dietaryCategory]
                : L.notProvided
            }
          />
        </View>

        <View style={styles.tagBlock}>
          {foodDetails.foodTypes.map((id) => (
            <View key={id} style={styles.secondaryTag}>
              <AppText variant="caption" color={Colors.textPrimary}>
                {t.foodDetails.foodTypes[id]}
              </AppText>
            </View>
          ))}
          {foodDetails.customFoodItems.map((item) => (
            <View key={item} style={styles.secondaryTag}>
              <AppText variant="caption" color={Colors.textPrimary}>
                {item}
              </AppText>
            </View>
          ))}
        </View>

        {showPractices && relevantPractices.length > 0 ? (
          <View style={styles.rowsBox}>
            {relevantPractices.map((key, idx) => {
              const ans = foodDetails.practices[key];
              const ansText =
                ans === true ? t.common.yes : ans === false ? t.common.no : '—';
              return (
                <InfoRow
                  key={key}
                  isFirst={idx === 0}
                  icon={<ShieldCheck size={15} color={Colors.emerald} strokeWidth={2} />}
                  label={t.foodDetails.practices[key]}
                  value={ansText}
                />
              );
            })}
          </View>
        ) : null}
      </SectionCard>

      {/* 5. Operating Information */}
      <SectionCard
        icon={<Clock size={18} color={Colors.emerald} strokeWidth={2.2} />}
        title={t.profileReview.sections.operating}
        editLabel={t.common.edit}
        onEdit={() => onEditSection('business-profile')}
      >
        <View style={styles.rowsBox}>
          <InfoRow
            isFirst
            icon={<MapPin size={16} color={Colors.textSecondary} strokeWidth={2} />}
            label={L.prepLocation}
            value={
              business.prepLocation
                ? t.businessProfile.prepLocations[business.prepLocation]
                : L.notProvided
            }
          />
          <InfoRow
            icon={<Clock size={16} color={Colors.textSecondary} strokeWidth={2} />}
            label={L.hours}
            value={hoursSummaryText}
          />
        </View>

        <View style={styles.tagBlock}>
          {business.workingDays.map((d) => (
            <View key={d} style={styles.primaryTag}>
              <AppText variant="caption" color={Colors.white}>
                {t.businessProfile.days[d]}
              </AppText>
            </View>
          ))}
          {business.serviceTypes.map((s) => (
            <View key={s} style={styles.secondaryTag}>
              <AppText variant="caption" color={Colors.textPrimary}>
                {t.businessProfile.serviceTypes[s]}
              </AppText>
            </View>
          ))}
        </View>
      </SectionCard>

      {/* 6. Business Address */}
      <SectionCard
        icon={<MapPin size={18} color={Colors.emerald} strokeWidth={2.2} />}
        title={t.profileReview.sections.address}
        editLabel={t.common.edit}
        onEdit={() => onEditSection('business-address')}
      >
        <View style={styles.rowsBox}>
          <InfoRow
            isFirst
            icon={<MapPin size={16} color={Colors.textSecondary} strokeWidth={2} />}
            label={L.street}
            value={addressLines || L.notProvided}
          />
        </View>
      </SectionCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.md,
  },
  card: {
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    padding: Spacing.md,
    gap: Spacing.sm + 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  cardTitleGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  headerIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: Colors.softMint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    flex: 1,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceSubtle,
  },
  pressed: {
    opacity: 0.78,
  },
  cardBody: {
    gap: Spacing.sm,
  },
  statGrid: {
    flexDirection: 'row',
    gap: Spacing.xs + 2,
  },
  statTile: {
    flex: 1,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceSubtle,
    padding: Spacing.sm,
    gap: 3,
  },
  statIcon: {
    marginBottom: 2,
  },
  rowsBox: {
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.white,
  },
  infoRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  infoIcon: {
    paddingTop: 2,
  },
  infoContent: {
    flex: 1,
    gap: 1,
  },
  tagBlock: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  primaryTag: {
    backgroundColor: Colors.emerald,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  secondaryTag: {
    backgroundColor: Colors.surfaceSubtle,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
  },
});
