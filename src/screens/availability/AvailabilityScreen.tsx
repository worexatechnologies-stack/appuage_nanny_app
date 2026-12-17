import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Clock, MapPin, Plus } from 'lucide-react-native';
import {
  Colors,
  FontFamilies,
  Radii,
  Spacing,
  Typography,
} from '../../theme';
import {
  AnimatedOnlineToggle,
  AtelierButton,
  AtelierSearchBar,
  AtelierTextInput,
  BottomSheetModal,
  GentleEntrance,
  NumericKeyboardAccessory,
  SelectionChip,
  TimeSlotPickerModal,
} from '../../components/ui';
import {
  CHILD_AGE_GROUPS,
  PREFERRED_CARE_OPTIONS,
  SERVICE_LOCALITIES,
  WEEK_DAYS,
} from '../../data/constants';
import { MainTabRoute, usePartner } from '../../context/PartnerContext';
import { OfflineReasonModal } from '../../components/availability/OfflineReasonModal';
import {
  ChildAgeGroup,
  DayKey,
  PreferredCareType,
  ShiftPreference,
} from '../../types/domain';

interface AvailabilityScreenProps {
  onNavigateTab: (tab: MainTabRoute) => void;
}

const SHIFT_PREFS: ShiftPreference[] = ['Daytime', 'Night-time', 'Flexible'];

export const AvailabilityScreen: React.FC<AvailabilityScreenProps> = () => {
  const insets = useSafeAreaInsets();
  const {
    profile,
    isEligibleForEnquiries,
    isUpdatingAvailability,
    availabilityError,
    toggleOnlineStatus,
    confirmGoOffline,
    offlineHistory,
    updatePreferences,
    openVerificationCentre,
    openSubscriptionModal,
  } = usePartner();

  const [activeDays, setActiveDays] = useState<DayKey[]>(
    profile?.workingHours.activeDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  );
  const [offlineReasonOpen, setOfflineReasonOpen] = useState(false);
  const [startTime, setStartTime] = useState(
    profile?.workingHours.startTime || '08:00 AM',
  );
  const [endTime, setEndTime] = useState(
    profile?.workingHours.endTime || '07:00 PM',
  );
  const [shiftPreference, setShiftPreference] = useState<ShiftPreference>(
    profile?.workingHours.shiftPreference || 'Daytime',
  );
  const [preferredCare, setPreferredCare] = useState<PreferredCareType[]>(
    profile?.preferredCare || [],
  );
  const [ageGroups, setAgeGroups] = useState<ChildAgeGroup[]>(
    profile?.supportedAgeGroups || [],
  );
  const [serviceAreas, setServiceAreas] = useState<string[]>(
    profile?.serviceAreas || [],
  );

  const [hourlyInr, setHourlyInr] = useState(
    profile?.expectedRates.hourlyInr ? String(profile.expectedRates.hourlyInr) : '',
  );
  const [dailyInr, setDailyInr] = useState(
    profile?.expectedRates.dailyInr ? String(profile.expectedRates.dailyInr) : '',
  );
  const [monthlyInr, setMonthlyInr] = useState(
    profile?.expectedRates.monthlyInr ? String(profile.expectedRates.monthlyInr) : '',
  );
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const scrollRatesIntoView = () => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 140);
  };

  const [pickerSide, setPickerSide] = useState<'start' | 'end' | null>(null);
  const [localitySheetOpen, setLocalitySheetOpen] = useState(false);
  const [localityQuery, setLocalityQuery] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) {
      return;
    }
    setActiveDays(profile.workingHours.activeDays);
    setStartTime(profile.workingHours.startTime);
    setEndTime(profile.workingHours.endTime);
    setShiftPreference(profile.workingHours.shiftPreference);
    setPreferredCare(profile.preferredCare);
    setAgeGroups(profile.supportedAgeGroups);
    setServiceAreas(profile.serviceAreas);
    setHourlyInr(
      profile.expectedRates.hourlyInr ? String(profile.expectedRates.hourlyInr) : '',
    );
    setDailyInr(
      profile.expectedRates.dailyInr ? String(profile.expectedRates.dailyInr) : '',
    );
    setMonthlyInr(
      profile.expectedRates.monthlyInr ? String(profile.expectedRates.monthlyInr) : '',
    );
  }, [profile]);

  const toggleDay = (d: DayKey) => {
    setActiveDays(prev =>
      prev.includes(d)
        ? prev.length > 1
          ? prev.filter(x => x !== d)
          : prev
        : [...prev, d],
    );
  };

  const toggleCare = (care: PreferredCareType) => {
    setPreferredCare(prev =>
      prev.includes(care) ? prev.filter(x => x !== care) : [...prev, care],
    );
  };

  const toggleAge = (age: ChildAgeGroup) => {
    setAgeGroups(prev =>
      prev.includes(age) ? prev.filter(x => x !== age) : [...prev, age],
    );
  };

  const toggleLocality = (area: string) => {
    setServiceAreas(prev =>
      prev.includes(area)
        ? prev.length > 1
          ? prev.filter(x => x !== area)
          : prev
        : [...prev, area],
    );
  };

  const filteredLocalities = useMemo(() => {
    const q = localityQuery.trim().toLowerCase();
    if (!q) {
      return SERVICE_LOCALITIES;
    }
    return SERVICE_LOCALITIES.filter(z => z.toLowerCase().includes(q));
  }, [localityQuery]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updatePreferences({
        preferredCare,
        supportedAgeGroups: ageGroups,
        serviceAreas,
        workingHours: {
          startTime,
          endTime,
          activeDays,
          shiftPreference,
          blockedDates: profile?.workingHours.blockedDates || [],
        },
        expectedRates: {
          enabledByAppuge: profile?.expectedRates.enabledByAppuge ?? true,
          hourlyInr: Number(hourlyInr) || undefined,
          dailyInr: Number(dailyInr) || undefined,
          monthlyInr: Number(monthlyInr) || undefined,
        },
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 56 : 24}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}>
        <Text style={Typography.screenTitle}>Availability</Text>

        <GentleEntrance style={styles.stack}>
          {/* 1. Online / Offline Toggle with Backend Eligibility Lock */}
          <AnimatedOnlineToggle
            isOnline={Boolean(profile?.isOnline)}
            isLocked={!isEligibleForEnquiries && !profile?.isOnline}
            isUpdating={isUpdatingAvailability}
            subtitle={
              !profile || profile.verification.overallState !== 'APPROVED'
                ? 'Complete security verification to go Online'
                : profile.subscription.status !== 'ACTIVE'
                  ? 'Activate ₹29 membership to go Online'
                  : profile.isOnline
                    ? 'Visible to matching local families'
                    : 'Toggle to appear Online for enquiries'
            }
            onToggle={nextVal => {
              if (nextVal && !isEligibleForEnquiries) {
                if (profile?.verification.overallState !== 'APPROVED') {
                  openVerificationCentre();
                } else {
                  openSubscriptionModal();
                }
                return;
              }
              if (!nextVal) {
                setOfflineReasonOpen(true);
                return;
              }
              toggleOnlineStatus(nextVal);
            }}
            testID="avail-online-switch"
          />
          {availabilityError ? (
            <View style={styles.availabilityErrorCard}>
              <Text style={styles.availabilityErrorText}>
                {availabilityError.message}
              </Text>
              {availabilityError.retryable ? (
                <AtelierButton
                  label="Retry"
                  variant="secondary"
                  onPress={() =>
                    toggleOnlineStatus(availabilityError.desiredOnline)
                  }
                  loading={isUpdatingAvailability}
                  testID="availability-retry-btn"
                />
              ) : null}
            </View>
          ) : null}

          {/* 2. Weekly Schedule Selector */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={Typography.label}>WEEKLY SCHEDULE</Text>
              <Text style={Typography.caption}>
                {activeDays.length} days / week
              </Text>
            </View>
            <View style={styles.weekRow}>
              {WEEK_DAYS.map(day => {
                const selected = activeDays.includes(day);
                return (
                  <TouchableOpacity
                    key={day}
                    style={[styles.dayCircle, selected && styles.dayCircleActive]}
                    onPress={() => toggleDay(day)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}>
                    <Text
                      style={[
                        styles.dayLabel,
                        selected && styles.dayLabelActive,
                      ]}>
                      {day.slice(0, 1)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* 3. Time Selection + Daytime / Night-time Preference */}
          <View style={styles.section}>
            <Text style={Typography.label}>WORKING HOURS</Text>
            <View style={styles.timeRow}>
              <TouchableOpacity
                style={styles.timeBox}
                onPress={() => setPickerSide('start')}
                accessibilityRole="button">
                <Text style={Typography.caption}>Start time</Text>
                <View style={styles.timeValueRow}>
                  <Clock size={15} color={Colors.forestDeep} />
                  <Text style={Typography.bodyStrong}>{startTime}</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.timeBox}
                onPress={() => setPickerSide('end')}
                accessibilityRole="button">
                <Text style={Typography.caption}>End time</Text>
                <View style={styles.timeValueRow}>
                  <Clock size={15} color={Colors.forestDeep} />
                  <Text style={Typography.bodyStrong}>{endTime}</Text>
                </View>
              </TouchableOpacity>
            </View>

            <View style={styles.shiftSegment}>
              {SHIFT_PREFS.map(pref => {
                const active = shiftPreference === pref;
                return (
                  <TouchableOpacity
                    key={pref}
                    style={[styles.shiftTab, active && styles.shiftTabActive]}
                    onPress={() => setShiftPreference(pref)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}>
                    <Text
                      style={[
                        styles.shiftText,
                        active && styles.shiftTextActive,
                      ]}>
                      {pref}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* 4. Service Preferences */}
          <View style={styles.section}>
            <Text style={Typography.label}>CARE TYPES</Text>
            <View style={styles.chipWrap}>
              {PREFERRED_CARE_OPTIONS.map(opt => (
                <SelectionChip
                  key={opt.id}
                  label={opt.id}
                  selected={preferredCare.includes(opt.id)}
                  onPress={() => toggleCare(opt.id)}
                />
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={Typography.label}>CHILD AGE GROUPS</Text>
            <View style={styles.chipWrap}>
              {CHILD_AGE_GROUPS.map(age => (
                <SelectionChip
                  key={age}
                  label={age.split('(')[0].trim()}
                  selected={ageGroups.includes(age)}
                  onPress={() => toggleAge(age)}
                />
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={Typography.label}>SERVICE LOCALITIES</Text>
              <TouchableOpacity
                onPress={() => setLocalitySheetOpen(true)}
                style={styles.addBtn}>
                <Plus size={14} color={Colors.forestDeep} />
                <Text style={styles.addBtnText}>Manage zones</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.chipWrap}>
              {serviceAreas.map(area => (
                <SelectionChip
                  key={area}
                  label={area}
                  selected
                  onPress={() => toggleLocality(area)}
                  icon={<MapPin size={13} color={Colors.inkInverse} />}
                />
              ))}
            </View>
          </View>

          {/* 5. Expected Rate (when enabled by Appuge config) */}
          {profile?.expectedRates.enabledByAppuge ? (
            <View style={styles.section}>
              <Text style={Typography.label}>EXPECTED CARE RATES (₹)</Text>
              <View style={styles.rateRow}>
                <View style={{ flex: 1 }}>
                  <AtelierTextInput
                    label="HOURLY"
                    value={hourlyInr}
                    onFocus={scrollRatesIntoView}
                    onChangeText={t => setHourlyInr(t.replace(/\D/g, ''))}
                    keyboardType="number-pad"
                    placeholder="350"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <AtelierTextInput
                    label="DAILY"
                    value={dailyInr}
                    onFocus={scrollRatesIntoView}
                    onChangeText={t => setDailyInr(t.replace(/\D/g, ''))}
                    keyboardType="number-pad"
                    placeholder="2200"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <AtelierTextInput
                    label="MONTHLY"
                    value={monthlyInr}
                    onFocus={scrollRatesIntoView}
                    onChangeText={t => setMonthlyInr(t.replace(/\D/g, ''))}
                    keyboardType="number-pad"
                    placeholder="32000"
                  />
                </View>
              </View>
            </View>
          ) : null}

          <AtelierButton
            label="Save Availability"
            onPress={handleSave}
            loading={saving}
            testID="avail-save-btn"
          />

          <View style={styles.section} testID="avail-offline-history">
            <View style={styles.sectionHeader}>
              <Text style={Typography.label}>OFFLINE HISTORY</Text>
              <Text style={Typography.caption}>
                {offlineHistory.length}{' '}
                {offlineHistory.length === 1 ? 'session' : 'sessions'}
              </Text>
            </View>
            {offlineHistory.length === 0 ? (
              <Text style={styles.historyEmptyText}>
                No offline sessions recorded yet for this profile.
              </Text>
            ) : (
              <View style={styles.historyList}>
                {offlineHistory.map(item => (
                  <View
                    key={item.id}
                    style={styles.historyRow}
                    testID={`offline-history-item-${item.id}`}>
                    <View style={styles.historyTopRow}>
                      <Text style={styles.historyReason}>{item.reason}</Text>
                      <Text style={styles.historyStatus}>
                        {item.onlineAtIso ? 'Returned Online' : 'Currently Offline'}
                      </Text>
                    </View>
                    {item.note ? (
                      <Text style={styles.historyNote}>{item.note}</Text>
                    ) : null}
                    <Text style={styles.historyMeta}>
                      Offline:{' '}
                      {new Date(item.offlineAtIso).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                      {item.onlineAtIso
                        ? `  ·  Online: ${new Date(item.onlineAtIso).toLocaleString(
                            [],
                            {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            },
                          )}`
                        : ''}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </GentleEntrance>
      </ScrollView>

      <OfflineReasonModal
        visible={offlineReasonOpen}
        loading={isUpdatingAvailability}
        onCancel={() => setOfflineReasonOpen(false)}
        onConfirm={async (reason, note) => {
          await confirmGoOffline(reason, note);
          setOfflineReasonOpen(false);
        }}
      />

      <TimeSlotPickerModal
        visible={pickerSide !== null}
        onClose={() => setPickerSide(null)}
        title={pickerSide === 'start' ? 'Select Start Time' : 'Select End Time'}
        selectedValue={pickerSide === 'start' ? startTime : endTime}
        onSelect={val => {
          if (pickerSide === 'start') {
            setStartTime(val);
          } else {
            setEndTime(val);
          }
        }}
      />

      <BottomSheetModal
        visible={localitySheetOpen}
        onClose={() => setLocalitySheetOpen(false)}
        title="Service Localities">
        <AtelierSearchBar
          value={localityQuery}
          onChangeText={setLocalityQuery}
          placeholder="Search neighbourhood..."
        />
        <ScrollView style={{ maxHeight: 280 }}>
          <View style={styles.chipWrap}>
            {filteredLocalities.map(area => (
              <SelectionChip
                key={area}
                label={area}
                selected={serviceAreas.includes(area)}
                onPress={() => toggleLocality(area)}
              />
            ))}
          </View>
        </ScrollView>
        <AtelierButton
          label="Done"
          onPress={() => setLocalitySheetOpen(false)}
        />
      </BottomSheetModal>
      <NumericKeyboardAccessory />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.ivory,
  },
  scrollContent: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  stack: {
    gap: Spacing.lg,
  },
  availabilityErrorCard: {
    backgroundColor: Colors.dangerBg,
    borderColor: Colors.dangerBorder,
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  availabilityErrorText: {
    ...Typography.body,
    color: Colors.dangerText,
  },
  section: {
    gap: Spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  dayCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircleActive: {
    backgroundColor: Colors.forestDeep,
  },
  dayLabel: {
    ...Typography.bodyStrong,
    color: Colors.inkSecondary,
  },
  dayLabelActive: {
    color: Colors.inkInverse,
  },
  timeRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  timeBox: {
    flex: 1,
    minHeight: 62,
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    justifyContent: 'center',
    gap: 4,
  },
  timeValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  shiftSegment: {
    flexDirection: 'row',
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.pill,
    padding: 3,
  },
  shiftTab: {
    flex: 1,
    minHeight: 40,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shiftTabActive: {
    backgroundColor: Colors.forestDeep,
  },
  shiftText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: Colors.inkMuted,
  },
  shiftTextActive: {
    fontWeight: '600',
    color: Colors.inkInverse,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
  },
  addBtnText: {
    ...Typography.captionStrong,
    color: Colors.forestDeep,
  },
  rateRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  historyEmptyText: {
    ...Typography.caption,
    color: Colors.inkSecondary,
  },
  historyList: {
    gap: Spacing.sm,
  },
  historyRow: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: 4,
  },
  historyTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  historyReason: {
    ...Typography.bodyStrong,
    color: Colors.midnightNavy,
    flex: 1,
  },
  historyStatus: {
    ...Typography.captionStrong,
    color: Colors.forestDeep,
  },
  historyNote: {
    ...Typography.caption,
    color: Colors.inkSecondary,
  },
  historyMeta: {
    ...Typography.caption,
    color: Colors.inkMuted,
  },
});
