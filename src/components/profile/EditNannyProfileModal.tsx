import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AlertCircle,
  Briefcase,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  History,
  Home,
  IndianRupee,
  Info,
  MapPin,
  Moon,
  Pencil,
  PhoneCall,
  Sun,
  User,
  X,
} from 'lucide-react-native';
import { FontFamilies, Radii, Spacing } from '../../theme';
import { AtelierButton, DobPickerSheet } from '../ui';
import { usePartner } from '../../context/PartnerContext';
import {
  APPROVED_RELOGIN_MESSAGE,
  NANNY_NOT_APPROVED_MESSAGE,
  PartnerApiError,
  getSafeErrorMessage,
  isNannyNotApprovedError,
  isOnboardingScopeError,
} from '../../services/api/errors';
import {
  EXPERIENCE_SKILL_OPTIONS,
  PARTNER_CITIES,
  PARTNER_LANGUAGES,
  PREFERRED_CARE_OPTIONS,
  SERVICE_LOCALITIES,
} from '../../data/constants';
import {
  calculateAgeFromDob,
  formatDateDDMMYYYY,
  parseDobToIso,
} from '../../utils/formatting';

const CARE_TYPE_BACKEND_MAP: Record<string, string> = {
  newborn: 'newborn',
  infant: 'infant',
  child: 'child',
  toddler: 'child',
  postnatal: 'mother_postnatal',
  mother_postnatal: 'mother_postnatal',
  'mother postnatal': 'mother_postnatal',
  special_care: 'special_care',
  'special care': 'special_care',
  daytime: 'child',
  'full-time': 'child',
  'part-time': 'child',
  'live-in': 'child',
  'night-time': 'infant',
};

function normalizeCareTypesForBackend(values: string[]): string[] {
  const mapped = values
    .map(v => CARE_TYPE_BACKEND_MAP[v.trim().toLowerCase()])
    .filter((v): v is string => Boolean(v));
  return Array.from(new Set(mapped));
}

const ARR_TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const DAY_OPTIONS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const DAY_MAP: Record<string, string> = {
  Mon: 'monday',
  Tue: 'tuesday',
  Wed: 'wednesday',
  Thu: 'thursday',
  Fri: 'friday',
  Sat: 'saturday',
  Sun: 'sunday',
};

const GENDER_OPTIONS = [
  'Female',
  'Male',
  'Other',
  'Prefer not to say',
] as const;

const WORK_TYPE_OPTIONS = [
  'Full-time',
  'Part-time',
  'Live-in',
  'Night-time',
  'Flexible',
] as const;

const AGE_GROUP_OPTIONS = [
  'Newborn',
  'Infant',
  'Toddler',
  'Pre-school',
  'School-age',
] as const;

const ARRANGEMENT_LABELS: Record<WorkArrangementKey, string> = {
  part_time_hourly: 'Part-Time / Hourly',
  full_time_day: 'Full-Time Day',
  night_overnight: 'Night / Overnight',
  live_in: 'Live-In Nanny',
};

type WorkArrangementKey =
  | 'part_time_hourly'
  | 'full_time_day'
  | 'night_overnight'
  | 'live_in';

interface EditNannyProfileModalProps {
  visible: boolean;
  initialTab?: 'profile' | 'pricing';
  onClose: () => void;
}

const RupeeInput: React.FC<{
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
  editable: boolean;
}> = ({ label, value, onChangeText, placeholder, editable }) => (
  <View style={styles.inputGroup}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <View style={[styles.rupeeRow, !editable && styles.disabledBox]}>
      <Text style={styles.rupeeSymbol}>₹</Text>
      <TextInput
        style={styles.rupeeInput}
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        placeholder={placeholder}
        keyboardType="decimal-pad"
        placeholderTextColor="#988B7D"
      />
    </View>
  </View>
);

const DaySelector: React.FC<{
  selected: string[];
  onToggle: (day: string) => void;
  disabled: boolean;
}> = ({ selected, onToggle, disabled }) => (
  <View style={styles.chipRow}>
    {DAY_OPTIONS.map(day => {
      const active = selected.includes(day);
      return (
        <TouchableOpacity
          key={day}
          disabled={disabled}
          style={[styles.dayChip, active && styles.dayChipActive]}
          onPress={() => onToggle(day)}>
          <Text
            style={[styles.dayChipText, active && styles.dayChipTextActive]}>
            {day}
          </Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

const SelectChipGroup: React.FC<{
  options: readonly string[];
  selected: string[];
  onToggle: (item: string) => void;
  singleSelect?: boolean;
}> = ({ options, selected, onToggle }) => {
  const mergedOptions = Array.from(new Set([...options, ...selected.filter(Boolean)]));
  return (
    <View style={styles.chipRow}>
      {mergedOptions.map(item => {
        const active = selected.includes(item);
        return (
          <TouchableOpacity
            key={item}
            style={[styles.selectChip, active && styles.selectChipActive]}
            onPress={() => onToggle(item)}>
            <Text
              style={[
                styles.selectChipText,
                active && styles.selectChipTextActive,
              ]}>
              {item}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

export const EditNannyProfileModal: React.FC<EditNannyProfileModalProps> = ({
  visible,
  initialTab = 'profile',
  onClose,
}) => {
  const {
    session,
    profile,
    needsPostApprovalRelogin,
    sessionUpgradeState,
    sessionUpgradeError,
    retryApprovedSessionUpgrade,
    patchNannyProfile,
    submitProfileChangeRequest,
    refreshWorkspace,
    signOut,
  } = usePartner();
  const isVerifiedStatus = profile?.applicationStatus
    ? profile.applicationStatus === 'verified'
    : profile?.verification?.overallState === 'APPROVED';

  const [activeTab, setActiveTab] = useState<'profile' | 'pricing'>(initialTab);
  const [syncing, setSyncing] = useState(false);
  const [submittingProfile, setSubmittingProfile] = useState(false);
  const [dobPickerOpen, setDobPickerOpen] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [sessionUpgradeRequired, setSessionUpgradeRequired] = useState(false);
  const [retryingUpgrade, setRetryingUpgrade] = useState(false);
  const [changeReason, setChangeReason] = useState('');
  const dirtyRef = useRef(false);
  const requiresRelogin = Boolean(
    needsPostApprovalRelogin ||
      sessionUpgradeRequired ||
      (isVerifiedStatus &&
        session?.isOnboardingToken &&
        sessionUpgradeState === 'relogin_required'),
  );
  const isActivatingSession = Boolean(
    isVerifiedStatus &&
      session?.isOnboardingToken &&
      !requiresRelogin &&
      sessionUpgradeState !== 'not_approved',
  );
  const isApproved = Boolean(
    isVerifiedStatus && !session?.isOnboardingToken && !requiresRelogin,
  );
  const canEditPricing = isApproved;

  // ── Profile Edit Form State (100% pre-populated from backend) ─────────────
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [dobDisplay, setDobDisplay] = useState('');
  const [gender, setGender] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('');

  const [address, setAddress] = useState('');
  const [locality, setLocality] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');

  const [ecName, setEcName] = useState('');
  const [ecPhone, setEcPhone] = useState('');
  const [ecRelation, setEcRelation] = useState('');

  const [expYears, setExpYears] = useState('');
  const [prevExperience, setPrevExperience] = useState('');
  const [preferredWorkTypes, setPreferredWorkTypes] = useState<string[]>([]);
  const [careTypes, setCareTypes] = useState<string[]>([]);
  const [ageGroups, setAgeGroups] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [qualificationsText, setQualificationsText] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [serviceAreas, setServiceAreas] = useState<string[]>([]);
  const [serviceRadiusKm, setServiceRadiusKm] = useState('');
  const [bio, setBio] = useState('');
  const [profileArrangements, setProfileArrangements] = useState<WorkArrangementKey[]>([]);

  const [availableForBooking, setAvailableForBooking] = useState(false);
  const [availDays, setAvailDays] = useState<string[]>([]);
  const [availStart, setAvailStart] = useState('08:00');
  const [availEnd, setAvailEnd] = useState('19:00');

  // ── Pricing Form State ────────────────────────────────────────────────────
  const [expanded, setExpanded] = useState<WorkArrangementKey | null>(null);
  const [savingKey, setSavingKey] = useState<WorkArrangementKey | null>(null);
  const [failedKey, setFailedKey] = useState<WorkArrangementKey | null>(null);
  const [lastSavedAtByKey, setLastSavedAtByKey] = useState<
    Partial<Record<WorkArrangementKey, string>>
  >({});
  const [historyOpen, setHistoryOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [savedArrangements, setSavedArrangements] = useState<WorkArrangementKey[]>(
    profile?.workArrangements || [],
  );

  // Part-Time
  const [ptHourlyRate, setPtHourlyRate] = useState('');
  const [ptMinHours, setPtMinHours] = useState('4');
  const [ptStartTime, setPtStartTime] = useState('09:00');
  const [ptEndTime, setPtEndTime] = useState('13:00');
  const [ptDays, setPtDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [ptNegotiable, setPtNegotiable] = useState(false);

  // Full-Time Day
  const [ftMonthlySalary, setFtMonthlySalary] = useState('');
  const [ftEightHrRate, setFtEightHrRate] = useState('');
  const [ftTwelveHrRate, setFtTwelveHrRate] = useState('');
  const [ftDurations, setFtDurations] = useState<number[]>([8, 12]);
  const [ftDays, setFtDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
  const [ftWeeklyOff, setFtWeeklyOff] = useState('sunday');
  const [ftNegotiable, setFtNegotiable] = useState(false);

  // Night / Overnight
  const [ntMonthlySalary, setNtMonthlySalary] = useState('');
  const [ntPerNightRate, setNtPerNightRate] = useState('');
  const [ntStartTime, setNtStartTime] = useState('20:00');
  const [ntEndTime, setNtEndTime] = useState('06:00');
  const [ntWorkingHours, setNtWorkingHours] = useState('10');
  const [ntDays, setNtDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [ntNegotiable, setNtNegotiable] = useState(false);

  // Live-In
  const [liMonthlySalary, setLiMonthlySalary] = useState('');
  const [liMinSalary, setLiMinSalary] = useState('');
  const [liWeeklyOff, setLiWeeklyOff] = useState('sunday');
  const [liActiveHours, setLiActiveHours] = useState('12');
  const [liAccommodation, setLiAccommodation] = useState(true);
  const [liMeals, setLiMeals] = useState(true);
  const [liNegotiable, setLiNegotiable] = useState(false);

  const hydrateFromProfile = React.useCallback((p: NonNullable<typeof profile>) => {
    const fullParts = (p.fullName || '').trim().split(/\s+/).filter(Boolean);
    const derivedFirst =
      p.account?.firstName || p.firstName || fullParts[0] || '';
    const derivedLast =
      p.account?.lastName ||
      p.lastName ||
      (fullParts.length > 1 ? fullParts.slice(1).join(' ') : '');

    setFirstName(derivedFirst);
    setLastName(derivedLast);
    setEmail(p.email || p.account?.email || '');
    setDobDisplay(formatDateDDMMYYYY(p.dateOfBirth));
    setGender(p.gender || '');
    setPreferredLanguage(p.preferredLanguage || p.languages?.[0] || '');

    setAddress(p.address || '');
    setLocality(p.locality || p.serviceAreas?.[0] || '');
    setCity(p.city || '');
    setStateName(p.state || '');
    setPincode(p.pincode || '');

    setEcName(p.emergencyContact?.name || '');
    setEcPhone(p.emergencyContact?.phone || '');
    setEcRelation(p.emergencyContact?.relationship || '');

    setExpYears(
      typeof p.experienceYears === 'number' ? String(p.experienceYears) : '',
    );
    setPrevExperience(p.previousExperience || '');
    const parsedWorkTypes = Array.isArray(p.preferredWorkType)
      ? p.preferredWorkType
      : typeof p.preferredWorkType === 'string' && p.preferredWorkType.trim()
        ? p.preferredWorkType
            .split(',')
            .map(s => s.trim())
            .filter(Boolean)
        : [];
    setPreferredWorkTypes(parsedWorkTypes);
    setCareTypes(
      p.careTypes && p.careTypes.length > 0
        ? p.careTypes
        : p.preferredCare || [],
    );
    setAgeGroups(
      p.ageGroups && p.ageGroups.length > 0
        ? p.ageGroups
        : p.supportedAgeGroups || [],
    );
    setLanguages(p.languages || []);
    setSkills(p.skills || []);
    setQualificationsText(
      p.qualifications && p.qualifications.length > 0
        ? p.qualifications.join(', ')
        : '',
    );
    setServiceAreas(p.serviceAreas || []);
    setServiceRadiusKm(
      typeof p.serviceRadiusKm === 'number' && p.serviceRadiusKm > 0
        ? String(p.serviceRadiusKm)
        : '',
    );
    setBio(p.bio || '');
    setProfileArrangements(p.workArrangements || []);

    setAvailableForBooking(
      typeof p.isAvailableForBooking === 'boolean'
        ? p.isAvailableForBooking
        : p.isOnline,
    );
    setAvailDays(p.workingHours?.activeDays || []);
    setAvailStart(p.workingHours?.startTime || '08:00');
    setAvailEnd(p.workingHours?.endTime || '19:00');

    // Pricing hydration
    setSavedArrangements(p.workArrangements || []);
    setPtHourlyRate(p.hourlyRate ? String(p.hourlyRate) : '');
    setPtMinHours(
      p.arrangementSchedules?.partTimeHourly?.hoursPerDay
        ? String(p.arrangementSchedules.partTimeHourly.hoursPerDay)
        : '4',
    );
    setPtStartTime(p.arrangementSchedules?.partTimeHourly?.startTime || '09:00');
    setPtEndTime(p.arrangementSchedules?.partTimeHourly?.endTime || '13:00');

    setFtMonthlySalary(
      p.dayShiftMonthlySalary ? String(p.dayShiftMonthlySalary) : '',
    );
    setFtEightHrRate(p.eightHourRate ? String(p.eightHourRate) : '');
    setFtTwelveHrRate(p.twelveHourRate ? String(p.twelveHourRate) : '');
    setFtDurations(
      p.arrangementSchedules?.fullTimeDay?.shiftDurations || [8, 12],
    );

    setNtMonthlySalary(
      p.nightShiftMonthlySalary ? String(p.nightShiftMonthlySalary) : '',
    );
    setNtPerNightRate(p.nightShiftRate ? String(p.nightShiftRate) : '');
    setNtStartTime(p.arrangementSchedules?.nightOvernight?.startTime || '20:00');
    setNtEndTime(p.arrangementSchedules?.nightOvernight?.endTime || '06:00');

    setLiMonthlySalary(
      p.liveInMonthlySalary ? String(p.liveInMonthlySalary) : '',
    );
    setLiMinSalary(
      p.minimumExpectedSalary ? String(p.minimumExpectedSalary) : '',
    );
    setLiWeeklyOff(
      p.arrangementSchedules?.liveIn?.weeklyOffDays?.[0] || 'sunday',
    );
    setLiActiveHours(
      p.arrangementSchedules?.liveIn?.activeHoursPerDay
        ? String(p.arrangementSchedules.liveIn.activeHoursPerDay)
        : '12',
    );
    setLiAccommodation(
      p.arrangementSchedules?.liveIn?.accommodationProvided ?? true,
    );
    setLiMeals(p.arrangementSchedules?.liveIn?.mealsProvided ?? true);
    const savedNegotiable = Boolean(p.salaryNegotiable);
    setPtNegotiable(savedNegotiable);
    setFtNegotiable(savedNegotiable);
    setNtNegotiable(savedNegotiable);
    setLiNegotiable(savedNegotiable);
  }, []);

  useEffect(() => {
    if (!visible) {
      dirtyRef.current = false;
      return;
    }
    setActiveTab(initialTab);
    setProfileError(null);
    setProfileSuccess(null);
    setErrorMsg(null);
    setSuccessMsg(null);
    setSessionUpgradeRequired(false);
    setChangeReason('');
    if (profile) {
      hydrateFromProfile(profile);
    }
    let mounted = true;
    setSyncing(true);
    refreshWorkspace()
      .catch(() => {})
      .finally(() => {
        if (mounted) {
          setSyncing(false);
        }
      });
    return () => {
      mounted = false;
    };
    // Intentionally run on open/tab switch only so unsaved typing is preserved
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initialTab]);

  // Keep form hydrated if refreshed backend profile arrives before user edits
  useEffect(() => {
    if (visible && profile && !dirtyRef.current) {
      hydrateFromProfile(profile);
    }
  }, [visible, profile, hydrateFromProfile]);

  const markDirty = () => {
    dirtyRef.current = true;
    if (profileError) setProfileError(null);
    if (profileSuccess) setProfileSuccess(null);
  };

  const calculatedAge = useMemo(
    () => calculateAgeFromDob(dobDisplay),
    [dobDisplay],
  );

  // Baseline snapshot strings to compute exact diff without overwriting untouched data
  const changeDiff = useMemo(() => {
    if (!profile) {
      return {
        changes: {} as Record<string, unknown>,
        summaryItems: [] as Array<{
          fieldKey: string;
          fieldLabel: string;
          previousValue: string;
          requestedValue: string;
        }>,
      };
    }

    const baseFullParts = (profile.fullName || '').trim().split(/\s+/).filter(Boolean);
    const baseFirst = profile.account?.firstName || profile.firstName || baseFullParts[0] || '';
    const baseLast =
      profile.account?.lastName ||
      profile.lastName ||
      (baseFullParts.length > 1 ? baseFullParts.slice(1).join(' ') : '');
    const baseFullName = [baseFirst, baseLast].filter(Boolean).join(' ').trim() || profile.fullName || '';
    const nextFullName = [firstName.trim(), lastName.trim()].filter(Boolean).join(' ').trim();
    const baseDob = formatDateDDMMYYYY(profile.dateOfBirth);
    const baseEmail = profile.email || profile.account?.email || '';
    const baseGender = profile.gender || '';
    const basePrefLang = profile.preferredLanguage || profile.languages?.[0] || '';
    const baseAddress = profile.address || '';
    const baseLocality = profile.locality || profile.serviceAreas?.[0] || '';
    const baseCity = profile.city || '';
    const baseState = profile.state || '';
    const basePincode = profile.pincode || '';
    const baseEcName = profile.emergencyContact?.name || '';
    const baseEcPhone = profile.emergencyContact?.phone || '';
    const baseEcRel = profile.emergencyContact?.relationship || '';
    const baseExpYears = typeof profile.experienceYears === 'number' ? String(profile.experienceYears) : '';
    const basePrevExp = profile.previousExperience || '';
    const baseWorkTypes = Array.isArray(profile.preferredWorkType)
      ? profile.preferredWorkType
      : typeof profile.preferredWorkType === 'string' &&
          profile.preferredWorkType.trim()
        ? profile.preferredWorkType
            .split(',')
            .map(s => s.trim())
            .filter(Boolean)
        : [];
    const baseCare = (profile.careTypes && profile.careTypes.length > 0 ? profile.careTypes : profile.preferredCare || []);
    const baseAgeGroups = (profile.ageGroups && profile.ageGroups.length > 0 ? profile.ageGroups : profile.supportedAgeGroups || []);
    const baseLanguages = profile.languages || [];
    const baseQuals = (profile.qualifications || []).join(', ');
    const baseAreas = profile.serviceAreas || [];
    const baseRadius = typeof profile.serviceRadiusKm === 'number' && profile.serviceRadiusKm > 0 ? String(profile.serviceRadiusKm) : '';
    const baseBio = profile.bio || '';
    const baseArr = profile.workArrangements || [];
    const baseAvailDays = profile.workingHours?.activeDays || [];
    const baseStart = profile.workingHours?.startTime || '08:00';
    const baseEnd = profile.workingHours?.endTime || '19:00';
    const baseOnline = typeof profile.isAvailableForBooking === 'boolean' ? profile.isAvailableForBooking : profile.isOnline;

    const changes: Record<string, unknown> = {};
    const summaryItems: Array<{
      fieldKey: string;
      fieldLabel: string;
      previousValue: string;
      requestedValue: string;
    }> = [];

    const track = (
      key: string,
      label: string,
      prev: string,
      next: string,
      payloadKey: string,
      payloadVal: unknown,
    ) => {
      if (prev.trim() !== next.trim() && (next.trim() !== '' || prev.trim() === '')) {
        if (prev.trim() !== next.trim()) {
          changes[payloadKey] = payloadVal;
          summaryItems.push({
            fieldKey: key,
            fieldLabel: label,
            previousValue: prev.trim() || 'Not set',
            requestedValue: next.trim() || 'Not set',
          });
        }
      }
    };

    if (nextFullName && nextFullName !== baseFullName) {
      changes.fullName = nextFullName;
      summaryItems.push({
        fieldKey: 'fullName',
        fieldLabel: 'Full Name',
        previousValue: baseFullName || 'Not set',
        requestedValue: nextFullName,
      });
    }
    if (email.trim() && email.trim() !== baseEmail.trim()) {
      track('email', 'Email', baseEmail, email.trim(), 'email', email.trim());
    }
    if (dobDisplay.trim() !== baseDob.trim()) {
      const iso = dobDisplay.trim() ? parseDobToIso(dobDisplay) : null;
      changes.dateOfBirth = iso;
      summaryItems.push({
        fieldKey: 'dateOfBirth',
        fieldLabel: 'Date of Birth',
        previousValue: baseDob || 'Not set',
        requestedValue: dobDisplay.trim() || 'Cleared',
      });
    }
    track('gender', 'Gender', baseGender, gender, 'gender', gender.trim() ? gender.trim().slice(0, 32) : null);
    if (preferredLanguage.trim() !== basePrefLang.trim() && preferredLanguage.trim()) {
      track(
        'preferredLanguage',
        'Preferred Language',
        basePrefLang,
        preferredLanguage,
        'preferredLanguage',
        preferredLanguage.trim().slice(0, 80),
      );
    }
    if (address.trim() !== baseAddress.trim() && address.trim()) {
      track('address', 'Address', baseAddress, address, 'address', address.trim());
    }
    if (locality.trim() !== baseLocality.trim() && locality.trim()) {
      track('locality', 'Locality', baseLocality, locality, 'locality', locality.trim());
    }
    if (city.trim() !== baseCity.trim() && city.trim()) {
      track('city', 'City', baseCity, city, 'city', city.trim());
    }
    if (pincode.trim() !== basePincode.trim() && pincode.trim()) {
      track('pincode', 'PIN Code', basePincode, pincode, 'pincode', pincode.trim());
    }
    if (
      ecName.trim() !== baseEcName.trim() ||
      ecPhone.trim() !== baseEcPhone.trim() ||
      ecRelation.trim() !== baseEcRel.trim()
    ) {
      if (ecName.trim() || ecPhone.trim()) {
        changes.emergencyContact = {
          name: ecName.trim() || baseEcName,
          phone: ecPhone.trim() || baseEcPhone,
          relationship: ecRelation.trim() || baseEcRel || 'Family',
        };
        summaryItems.push({
          fieldKey: 'emergencyContact',
          fieldLabel: 'Emergency Contact',
          previousValue: [baseEcName, baseEcPhone].filter(Boolean).join(' · ') || 'Not set',
          requestedValue: [ecName.trim(), ecPhone.trim(), ecRelation.trim()].filter(Boolean).join(' · '),
        });
      } else if (baseEcName || baseEcPhone) {
        changes.emergencyContact = null;
        summaryItems.push({
          fieldKey: 'emergencyContact',
          fieldLabel: 'Emergency Contact',
          previousValue: [baseEcName, baseEcPhone].filter(Boolean).join(' · '),
          requestedValue: 'Cleared',
        });
      }
    }
    if (expYears.trim() !== baseExpYears.trim() && expYears.trim()) {
      const yrs = Number(expYears);
      if (Number.isFinite(yrs) && yrs >= 0) {
        changes.experienceYears = yrs;
        summaryItems.push({
          fieldKey: 'experienceYears',
          fieldLabel: 'Experience (Years)',
          previousValue: baseExpYears || '0',
          requestedValue: `${yrs} yrs`,
        });
      }
    }
    if (prevExperience.trim() !== basePrevExp.trim()) {
      changes.previousExperience = prevExperience.trim();
      summaryItems.push({
        fieldKey: 'previousExperience',
        fieldLabel: 'Previous Experience',
        previousValue: basePrevExp || 'Not set',
        requestedValue: prevExperience.trim() || 'Cleared',
      });
    }
    const eqArr = (a: string[], b: string[]) =>
      a.length === b.length && a.every((v, idx) => v === b[idx]);

    if (!eqArr(preferredWorkTypes, baseWorkTypes)) {
      const nextVal = preferredWorkTypes.join(', ');
      changes.preferredWorkType = nextVal;
      summaryItems.push({
        fieldKey: 'preferredWorkType',
        fieldLabel: 'Preferred Work Type',
        previousValue: baseWorkTypes.join(', ') || 'Not set',
        requestedValue: nextVal || 'Cleared',
      });
    }

    if (!eqArr(careTypes, baseCare)) {
      changes.careTypes = normalizeCareTypesForBackend(careTypes);
      summaryItems.push({
        fieldKey: 'careTypes',
        fieldLabel: 'Care Types',
        previousValue: baseCare.join(', ') || 'Not set',
        requestedValue: careTypes.join(', ') || 'Cleared',
      });
    }
    if (!eqArr(ageGroups, baseAgeGroups)) {
      changes.ageGroups = ageGroups.map(a => a.toLowerCase());
      summaryItems.push({
        fieldKey: 'ageGroups',
        fieldLabel: 'Age Groups',
        previousValue: baseAgeGroups.join(', ') || 'Not set',
        requestedValue: ageGroups.join(', ') || 'Cleared',
      });
    }
    if (!eqArr(languages, baseLanguages)) {
      changes.languages = languages;
      summaryItems.push({
        fieldKey: 'languages',
        fieldLabel: 'Languages',
        previousValue: baseLanguages.join(', ') || 'Not set',
        requestedValue: languages.join(', ') || 'Cleared',
      });
    }
    const parsedQuals = qualificationsText
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    if (qualificationsText.trim() !== baseQuals.trim()) {
      const mergedQuals = parsedQuals.length > 0 ? parsedQuals : skills;
      changes.qualifications = mergedQuals;
      summaryItems.push({
        fieldKey: 'qualifications',
        fieldLabel: 'Qualifications',
        previousValue: baseQuals || 'Not set',
        requestedValue: mergedQuals.join(', ') || 'Cleared',
      });
    }
    if (!eqArr(serviceAreas, baseAreas)) {
      changes.serviceAreas = serviceAreas;
      summaryItems.push({
        fieldKey: 'serviceAreas',
        fieldLabel: 'Service Areas',
        previousValue: baseAreas.join(', ') || 'Not set',
        requestedValue: serviceAreas.join(', ') || 'Cleared',
      });
    }
    if (serviceRadiusKm.trim() !== baseRadius.trim() && serviceRadiusKm.trim()) {
      const r = Number(serviceRadiusKm);
      if (Number.isFinite(r) && r > 0) {
        changes.serviceRadiusKm = r;
        summaryItems.push({
          fieldKey: 'serviceRadiusKm',
          fieldLabel: 'Service Radius',
          previousValue: baseRadius ? `${baseRadius} km` : 'Not set',
          requestedValue: `${r} km`,
        });
      }
    }
    if (bio.trim() !== baseBio.trim()) {
      changes.bio = bio.trim();
      summaryItems.push({
        fieldKey: 'bio',
        fieldLabel: 'Care Bio',
        previousValue: baseBio || 'Not set',
        requestedValue: bio.trim() || 'Cleared',
      });
    }
    if (isApproved && !eqArr(profileArrangements, baseArr)) {
      changes.workArrangements = profileArrangements;
      summaryItems.push({
        fieldKey: 'workArrangements',
        fieldLabel: 'Work Arrangements',
        previousValue: baseArr.map(k => ARRANGEMENT_LABELS[k] || k).join(', ') || 'Not set',
        requestedValue: profileArrangements.map(k => ARRANGEMENT_LABELS[k] || k).join(', ') || 'Cleared',
      });
    }
    if (
      availableForBooking !== baseOnline ||
      !eqArr(availDays, baseAvailDays) ||
      availStart.trim() !== baseStart.trim() ||
      availEnd.trim() !== baseEnd.trim()
    ) {
      const canonicalDays = availDays.map(d => DAY_MAP[d] || d.toLowerCase());
      const timingRange = `${availStart.trim() || '08:00'}-${availEnd.trim() || '19:00'}`;
      if (isApproved || !availableForBooking) {
        changes.isAvailableForBooking = availableForBooking;
      }
      changes.availableDays = canonicalDays;
      changes.availabilitySummary = `${availDays.join(', ') || 'Custom'} (${timingRange})`.slice(0, 120);
      changes.availabilitySchedule = {
        days: canonicalDays,
        timings: [timingRange],
        summary: changes.availabilitySummary,
      };
      summaryItems.push({
        fieldKey: 'availability',
        fieldLabel: 'Availability',
        previousValue: `${baseOnline ? 'Available' : 'Offline'} · ${baseAvailDays.join(', ') || 'No days'} (${baseStart}-${baseEnd})`,
        requestedValue: `${availableForBooking ? 'Available' : 'Offline'} · ${availDays.join(', ') || 'No days'} (${availStart}-${availEnd})`,
      });
    }

    return { changes, summaryItems };
  }, [
    profile,
    firstName,
    lastName,
    email,
    dobDisplay,
    gender,
    preferredLanguage,
    address,
    locality,
    city,
    stateName,
    pincode,
    ecName,
    ecPhone,
    ecRelation,
    expYears,
    prevExperience,
    preferredWorkTypes,
    careTypes,
    ageGroups,
    languages,
    qualificationsText,
    skills,
    serviceAreas,
    serviceRadiusKm,
    bio,
    profileArrangements,
    availableForBooking,
    availDays,
    availStart,
    availEnd,
  ]);

  const handleSubmitProfileChanges = async () => {
    setProfileError(null);
    setProfileSuccess(null);

    if (!firstName.trim()) {
      setProfileError('First name cannot be empty.');
      return;
    }
    const combinedName = [firstName.trim(), lastName.trim()].filter(Boolean).join(' ');
    if (combinedName.length > 160) {
      setProfileError('Full name must be 160 characters or fewer.');
      return;
    }
    if (email.trim() && (email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))) {
      setProfileError('Please enter a valid email address (max 254 characters).');
      return;
    }
    if (dobDisplay.trim() && !parseDobToIso(dobDisplay)) {
      setProfileError(
        'Date of Birth must be a valid past date in DD/MM/YYYY format.',
      );
      return;
    }
    if (gender.trim().length > 32) {
      setProfileError('Gender must be 32 characters or fewer.');
      return;
    }
    if (prevExperience.trim().length > 5000) {
      setProfileError('Previous experience must be 5,000 characters or fewer.');
      return;
    }
    if (bio.trim().length > 2000) {
      setProfileError('Bio must be 2,000 characters or fewer.');
      return;
    }
    if (preferredLanguage.trim().length > 80) {
      setProfileError('Preferred language must be 80 characters or fewer.');
      return;
    }
    if (
      typeof changeDiff.changes.preferredWorkType === 'string' &&
      changeDiff.changes.preferredWorkType.length > 40
    ) {
      setProfileError('Preferred work type must be 40 characters or fewer.');
      return;
    }
    if (pincode.trim() && !/^\d{6}$/.test(pincode.trim())) {
      setProfileError('PIN Code must be a 6-digit postal code.');
      return;
    }
    if (expYears.trim()) {
      const yrsNum = Number(expYears.trim());
      if (!Number.isFinite(yrsNum) || yrsNum < 0 || yrsNum > 60) {
        setProfileError('Years of experience must be between 0 and 60.');
        return;
      }
    }
    if (serviceRadiusKm.trim()) {
      const radNum = Number(serviceRadiusKm.trim());
      if (!Number.isFinite(radNum) || radNum < 1 || radNum > 100) {
        setProfileError('Service radius must be between 1 and 100 km.');
        return;
      }
    }
    if (changeDiff.summaryItems.length === 0) {
      setProfileError('No profile changes detected to submit.');
      return;
    }
    const trimmedReason = changeReason.trim();
    if (trimmedReason.length < 10) {
      setProfileError(
        'Please enter a reason (at least 10 characters) for these profile changes.',
      );
      return;
    }

    setSubmittingProfile(true);
    try {
      const result = await submitProfileChangeRequest({
        changes: changeDiff.changes,
        summaryItems: changeDiff.summaryItems,
        reason: trimmedReason,
      });
      dirtyRef.current = false;
      setChangeReason('');
      if (result?.appliedImmediately) {
        setProfileSuccess(
          'Your profile details were updated and synced with the backend.',
        );
      } else {
        setProfileSuccess(
          'Your profile change request has been submitted and is Pending Super Admin Approval.',
        );
      }
    } catch (err) {
      if (isNannyNotApprovedError(err)) {
        setProfileError(NANNY_NOT_APPROVED_MESSAGE);
      } else if (isOnboardingScopeError(err)) {
        setSessionUpgradeRequired(true);
        setProfileError(null);
      } else {
        setProfileError(
          err instanceof Error
            ? err.message
            : 'Unable to submit profile changes. Please try again.',
        );
      }
    } finally {
      setSubmittingProfile(false);
    }
  };

  // ── Pricing Helpers ───────────────────────────────────────────────────────
  const parseDecimalString = (raw: string, label: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed) {
      return null;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
      throw new Error(
        `${label} must be a positive amount with up to 2 decimal places.`,
      );
    }
    if (/^0+(\.0{1,2})?$/.test(trimmed)) {
      throw new Error(`${label} must be greater than zero.`);
    }
    const [whole, frac = ''] = trimmed.split('.');
    return `${whole}.${frac.padEnd(2, '0')}`;
  };

  const toggleDay = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    day: string,
  ) => {
    setter(prev =>
      prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day],
    );
  };

  const toggleStringChip = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    val: string,
  ) => {
    markDirty();
    setter(prev =>
      prev.includes(val) ? prev.filter(x => x !== val) : [...prev, val],
    );
  };

  const saveSingleArrangement = async (key: WorkArrangementKey) => {
    if (savingKey || !canEditPricing) {
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    setFailedKey(null);
    setSavingKey(key);

    try {
      const nextArrangements = savedArrangements.includes(key)
        ? savedArrangements
        : [...savedArrangements, key];

      const payload: Record<string, unknown> = {
        workArrangements: nextArrangements,
      };
      const existingSchedules = profile?.arrangementSchedules || {};

      if (key === 'part_time_hourly') {
        const hr = parseDecimalString(ptHourlyRate, 'Hourly rate');
        if (!hr) {
          throw new Error('Please enter your Expected hourly rate (₹).');
        }
        const startT = ptStartTime.trim() || '09:00';
        const endT = ptEndTime.trim() || '13:00';
        if (!ARR_TIME_REGEX.test(startT) || !ARR_TIME_REGEX.test(endT)) {
          throw new Error('Part-time start and end times must use 24-hour HH:mm format.');
        }
        const hoursNum = Number(ptMinHours) || 4;
        if (hoursNum <= 0 || hoursNum > 24) {
          throw new Error('Hours per day must be between 1 and 24.');
        }
        payload.hourlyRate = hr;
        if (ptNegotiable) {
          payload.salaryNegotiable = true;
        }
        payload.arrangementSchedules = {
          ...existingSchedules,
          partTimeHourly: {
            days: ptDays.map(d => DAY_MAP[d] || d.toLowerCase()),
            startTime: startT,
            endTime: endT,
            hoursPerDay: hoursNum,
          },
        };
      } else if (key === 'full_time_day') {
        if (ftDurations.length === 0) {
          throw new Error('Select at least one shift duration (8-hour or 12-hour).');
        }
        const monthly = parseDecimalString(ftMonthlySalary, 'Monthly salary');
        const r8 = ftDurations.includes(8)
          ? parseDecimalString(ftEightHrRate, '8-hour shift rate')
          : null;
        const r12 = ftDurations.includes(12)
          ? parseDecimalString(ftTwelveHrRate, '12-hour shift rate')
          : null;
        if (ftDurations.includes(8) && !r8) {
          throw new Error('Please enter the 8-hour shift rate (₹).');
        }
        if (ftDurations.includes(12) && !r12) {
          throw new Error('Please enter the 12-hour shift rate (₹).');
        }
        payload.dayShiftMonthlySalary = monthly;
        payload.eightHourRate = r8;
        payload.twelveHourRate = r12;
        if (ftNegotiable) {
          payload.salaryNegotiable = true;
        }
        payload.arrangementSchedules = {
          ...existingSchedules,
          fullTimeDay: {
            days: ftDays.map(d => DAY_MAP[d] || d.toLowerCase()),
            startTime: '08:00',
            endTime: '20:00',
            shiftDurations: ftDurations,
            weeklyOff: ftWeeklyOff.trim().toLowerCase() || 'sunday',
          },
        };
      } else if (key === 'night_overnight') {
        const monthly = parseDecimalString(ntMonthlySalary, 'Monthly salary');
        const nightly = parseDecimalString(ntPerNightRate, 'Per-night rate');
        if (!nightly) {
          throw new Error('Please enter your Per-night rate (₹).');
        }
        const startT = ntStartTime.trim() || '20:00';
        const endT = ntEndTime.trim() || '06:00';
        if (!ARR_TIME_REGEX.test(startT) || !ARR_TIME_REGEX.test(endT)) {
          throw new Error('Night shift start and end times must use 24-hour HH:mm format.');
        }
        payload.nightShiftRate = nightly;
        payload.nightShiftMonthlySalary = monthly;
        if (ntNegotiable) {
          payload.salaryNegotiable = true;
        }
        payload.arrangementSchedules = {
          ...existingSchedules,
          nightOvernight: {
            days: ntDays.map(d => DAY_MAP[d] || d.toLowerCase()),
            startTime: startT,
            endTime: endT,
            monthlyAvailable: Boolean(monthly),
          },
        };
      } else if (key === 'live_in') {
        const monthly = parseDecimalString(liMonthlySalary, 'Monthly salary');
        if (!monthly) {
          throw new Error('Please enter your Expected monthly salary (₹).');
        }
        const minSal = parseDecimalString(liMinSalary, 'Minimum expected salary');
        const hrs = Number(liActiveHours);
        if (Number.isNaN(hrs) || hrs <= 0 || hrs > 16) {
          throw new Error('Active hours per day must be between 1 and 16.');
        }
        payload.liveInMonthlySalary = monthly;
        payload.minimumExpectedSalary = minSal;
        if (liNegotiable) {
          payload.salaryNegotiable = true;
        }
        payload.arrangementSchedules = {
          ...existingSchedules,
          liveIn: {
            weeklyOffDays: liWeeklyOff
              .split(',')
              .map(s => s.trim().toLowerCase())
              .filter(Boolean),
            activeHoursPerDay: hrs,
            accommodationProvided: liAccommodation,
            mealsProvided: liMeals,
            restPeriods: 'Daily rest breaks included',
            duties: 'Childcare & age-appropriate routine',
          },
        };
      }

      try {
        await patchNannyProfile(payload);
      } catch (patchErr) {
        if (
          patchErr instanceof PartnerApiError &&
          'salaryNegotiable' in payload &&
          patchErr.ignoredFields?.length === 1 &&
          patchErr.ignoredFields[0] === 'salaryNegotiable'
        ) {
          const fallbackPayload = { ...payload };
          delete fallbackPayload.salaryNegotiable;
          await patchNannyProfile(fallbackPayload);
        } else {
          throw patchErr;
        }
      }
      await refreshWorkspace();
      setSavedArrangements(nextArrangements);
      setLastSavedAtByKey(prev => ({
        ...prev,
        [key]: new Date().toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }),
      }));
      setExpanded(null);
      setSuccessMsg('Your pricing has been updated successfully.');
    } catch (err) {
      setFailedKey(key);
      if (isNannyNotApprovedError(err)) {
        setErrorMsg(NANNY_NOT_APPROVED_MESSAGE);
      } else if (isOnboardingScopeError(err)) {
        setSessionUpgradeRequired(true);
        setExpanded(null);
        setErrorMsg(null);
      } else {
        setErrorMsg(getSafeErrorMessage(err, 'Unable to save pricing.'));
      }
    } finally {
      setSavingKey(null);
    }
  };

  const renderCardHeader = (
    key: WorkArrangementKey,
    title: string,
    headlineRate: string | null,
    details: string[],
    Icon: React.ComponentType<{ size?: number; color?: string }>,
  ) => {
    const isSaving = savingKey === key;
    const isFailed = failedKey === key;
    const isSaved = savedArrangements.includes(key) && Boolean(headlineRate);
    const isOpen = expanded === key;
    const updatedLabel =
      lastSavedAtByKey[key] || profile?.salaryUpdatedAt || null;

    return (
      <View style={styles.cardHeaderWrap}>
        <View style={styles.cardHeader}>
          <View style={[styles.iconBox, isSaved && styles.iconBoxSaved]}>
            <Icon size={20} color={isSaved ? '#16281E' : '#5E7A63'} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.cardTitle}>{title}</Text>
            {isSaving ? (
              <Text style={styles.savingText}>Saving...</Text>
            ) : isFailed ? (
              <Text style={styles.failedText}>Update Failed</Text>
            ) : isSaved ? (
              <Text style={styles.savedHeadline}>{headlineRate}</Text>
            ) : (
              <Text style={styles.notSelectedText}>Not Configured</Text>
            )}
          </View>
          <View style={styles.rightActions}>
            {isSaved && !isFailed ? (
              <View style={styles.savedPill}>
                <CheckCircle2 size={12} color="#21834A" />
                <Text style={styles.savedPillText}>Saved</Text>
              </View>
            ) : isFailed ? (
              <View style={styles.failedPill}>
                <AlertCircle size={12} color="#C86D51" />
                <Text style={styles.failedPillText}>Failed</Text>
              </View>
            ) : null}
          </View>
        </View>

        {isSaved && !isOpen ? (
          <View style={styles.summaryBox}>
            {details.map((line, i) => (
              <Text key={i} style={styles.summaryLine}>
                {line}
              </Text>
            ))}
            {updatedLabel ? (
              <Text style={styles.summaryMeta}>Last updated: {updatedLabel}</Text>
            ) : null}
          </View>
        ) : null}

        {!isOpen ? (
          <TouchableOpacity
            style={styles.editPricingBtn}
            disabled={!canEditPricing || Boolean(savingKey)}
            onPress={() => {
              setErrorMsg(null);
              setSuccessMsg(null);
              setFailedKey(null);
              setExpanded(key);
            }}>
            <Pencil size={13} color="#16281E" />
            <Text style={styles.editPricingBtnText}>
              {isSaved ? 'Edit Pricing' : 'Configure Pricing'}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  const configuredCount = [
    savedArrangements.includes('part_time_hourly') && Boolean(ptHourlyRate),
    savedArrangements.includes('full_time_day') &&
      Boolean(ftMonthlySalary || ftEightHrRate || ftTwelveHrRate),
    savedArrangements.includes('night_overnight') &&
      Boolean(ntMonthlySalary || ntPerNightRate),
    savedArrangements.includes('live_in') && Boolean(liMonthlySalary),
  ].filter(Boolean).length;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.root}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>
              {activeTab === 'profile' ? 'Edit Profile' : 'My Salary & Pricing'}
            </Text>
            <Text style={styles.headerSub}>
              {activeTab === 'profile'
                ? 'Pre-filled from your account & nanny application.'
                : 'Each work arrangement has its own independent salary form.'}
            </Text>
          </View>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityLabel="Close">
            <X size={20} color="#16281E" />
          </TouchableOpacity>
        </View>

        {/* Mode Switcher */}
        <View style={styles.tabBarWrap}>
          <TouchableOpacity
            style={[
              styles.tabPill,
              activeTab === 'profile' && styles.tabPillActive,
            ]}
            onPress={() => setActiveTab('profile')}>
            <User
              size={14}
              color={activeTab === 'profile' ? '#FFFDF9' : '#2C4035'}
            />
            <Text
              style={[
                styles.tabPillText,
                activeTab === 'profile' && styles.tabPillTextActive,
              ]}>
              Edit Profile
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.tabPill,
              activeTab === 'pricing' && styles.tabPillActive,
            ]}
            onPress={() => setActiveTab('pricing')}>
            <IndianRupee
              size={14}
              color={activeTab === 'pricing' ? '#FFFDF9' : '#2C4035'}
            />
            <Text
              style={[
                styles.tabPillText,
                activeTab === 'pricing' && styles.tabPillTextActive,
              ]}>
              Salary & Pricing
            </Text>
          </TouchableOpacity>
        </View>

        {syncing ? (
          <View style={styles.syncRow}>
            <ActivityIndicator size="small" color="#5E7A63" />
            <Text style={styles.syncText}>
              Refreshing latest profile data...
            </Text>
          </View>
        ) : null}

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {isActivatingSession ? (
              <View
                style={styles.activatingBanner}
                testID="edit-profile-activating-banner">
                <ActivityIndicator size="small" color="#16281E" />
                <View style={styles.reloginTextWrap}>
                  <Text style={styles.reloginTitle}>
                    Activating approved account…
                  </Text>
                  <Text style={styles.reloginBody}>
                    Syncing your verified partner access. Pricing and profile editing will unlock in a moment.
                  </Text>
                </View>
              </View>
            ) : requiresRelogin ? (
              <View style={styles.reloginBanner} testID="edit-profile-relogin-banner">
                <View style={styles.reloginTextWrap}>
                  <Text style={styles.reloginTitle}>
                    Profile Approved — Sign In Again to Edit
                  </Text>
                  <Text style={styles.reloginBody}>
                    {sessionUpgradeError || APPROVED_RELOGIN_MESSAGE}
                  </Text>
                </View>
                <View style={styles.reloginActionsRow}>
                  {sessionUpgradeState !== 'relogin_required' ? (
                    <TouchableOpacity
                      style={styles.reloginSecondaryBtn}
                      disabled={retryingUpgrade}
                      onPress={async () => {
                        setRetryingUpgrade(true);
                        const ok = await retryApprovedSessionUpgrade().catch(
                          () => false,
                        );
                        setRetryingUpgrade(false);
                        if (ok) {
                          setSessionUpgradeRequired(false);
                        }
                      }}
                      accessibilityRole="button"
                      testID="edit-profile-retry-upgrade-btn">
                      <Text style={styles.reloginSecondaryBtnText}>
                        {retryingUpgrade ? 'Activating…' : 'Retry Activation'}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity
                    style={styles.reloginBtn}
                    onPress={() => {
                      onClose();
                      void signOut();
                    }}
                    accessibilityRole="button"
                    testID="edit-profile-relogin-btn">
                    <Text style={styles.reloginBtnText}>Sign In Again</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            {activeTab === 'profile' ? (
              <>
                {profileSuccess ? (
                  <View style={styles.successBanner}>
                    <CheckCircle2 size={16} color="#21834A" />
                    <Text style={styles.successBannerText}>
                      {profileSuccess}
                    </Text>
                  </View>
                ) : null}

                {/* 1. PERSONAL DETAILS */}
                <View style={styles.sectionCard}>
                  <View style={styles.sectionHeadRow}>
                    <User size={16} color="#16281E" />
                    <Text style={styles.sectionTitle}>Personal Details</Text>
                  </View>

                  <View style={styles.row}>
                    <View style={styles.half}>
                      <Text style={styles.fieldLabel}>FIRST NAME *</Text>
                      <TextInput
                        style={styles.plainInput}
                        value={firstName}
                        onChangeText={t => {
                          markDirty();
                          setFirstName(t);
                        }}
                        placeholder="First name"
                        placeholderTextColor="#988B7D"
                      />
                    </View>
                    <View style={styles.half}>
                      <Text style={styles.fieldLabel}>LAST NAME</Text>
                      <TextInput
                        style={styles.plainInput}
                        value={lastName}
                        onChangeText={t => {
                          markDirty();
                          setLastName(t);
                        }}
                        placeholder="Last name"
                        placeholderTextColor="#988B7D"
                      />
                    </View>
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>EMAIL ADDRESS</Text>
                    <TextInput
                      style={styles.plainInput}
                      value={email}
                      onChangeText={t => {
                        markDirty();
                        setEmail(t);
                      }}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      placeholder="name@example.com"
                      placeholderTextColor="#988B7D"
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>
                      MOBILE NUMBER ({profile?.phoneVerified ? 'Verified' : 'Account'})
                    </Text>
                    <View style={[styles.plainInput, styles.disabledBox]}>
                      <Text style={styles.readOnlyText}>
                        {profile?.phone || 'Not added'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.row}>
                    <View style={{ flex: 1.3 }}>
                      <Text style={styles.fieldLabel}>DATE OF BIRTH (DD/MM/YYYY)</Text>
                      <TouchableOpacity
                        style={styles.dobTrigger}
                        onPress={() => setDobPickerOpen(true)}
                        accessibilityRole="button">
                        <Calendar size={15} color="#2C4035" />
                        <Text
                          style={[
                            styles.dobTriggerText,
                            !dobDisplay && { color: '#988B7D' },
                          ]}>
                          {dobDisplay || 'Select DD/MM/YYYY'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <View style={{ flex: 0.7 }}>
                      <Text style={styles.fieldLabel}>AGE (AUTO)</Text>
                      <View style={[styles.plainInput, styles.disabledBox]}>
                        <Text style={styles.readOnlyText}>
                          {calculatedAge !== null ? `${calculatedAge} yrs` : '—'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>GENDER</Text>
                    <SelectChipGroup
                      options={GENDER_OPTIONS}
                      selected={gender ? [gender] : []}
                      onToggle={g => {
                        markDirty();
                        setGender(g);
                      }}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>PREFERRED LANGUAGE</Text>
                    <TextInput
                      style={styles.plainInput}
                      value={preferredLanguage}
                      onChangeText={t => {
                        markDirty();
                        setPreferredLanguage(t);
                      }}
                      placeholder="e.g., Kannada, Hindi, English"
                      placeholderTextColor="#988B7D"
                    />
                  </View>
                </View>

                {/* 2. ADDRESS */}
                <View style={styles.sectionCard}>
                  <View style={styles.sectionHeadRow}>
                    <MapPin size={16} color="#16281E" />
                    <Text style={styles.sectionTitle}>Address Details</Text>
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>RESIDENTIAL ADDRESS</Text>
                    <TextInput
                      style={[styles.plainInput, { minHeight: 68, textAlignVertical: 'top' }]}
                      value={address}
                      onChangeText={t => {
                        markDirty();
                        setAddress(t);
                      }}
                      multiline
                      placeholder="House / Flat, Street, Landmark"
                      placeholderTextColor="#988B7D"
                    />
                  </View>

                  <View style={styles.row}>
                    <View style={styles.half}>
                      <Text style={styles.fieldLabel}>LOCALITY</Text>
                      <TextInput
                        style={styles.plainInput}
                        value={locality}
                        onChangeText={t => {
                          markDirty();
                          setLocality(t);
                        }}
                        placeholder="e.g., Indiranagar"
                        placeholderTextColor="#988B7D"
                      />
                    </View>
                    <View style={styles.half}>
                      <Text style={styles.fieldLabel}>PIN CODE</Text>
                      <TextInput
                        style={styles.plainInput}
                        value={pincode}
                        onChangeText={t => {
                          markDirty();
                          setPincode(t.replace(/\D/g, '').slice(0, 6));
                        }}
                        keyboardType="number-pad"
                        maxLength={6}
                        placeholder="560038"
                        placeholderTextColor="#988B7D"
                      />
                    </View>
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>CITY</Text>
                    <SelectChipGroup
                      options={PARTNER_CITIES}
                      selected={city ? [city] : []}
                      onToggle={c => {
                        markDirty();
                        setCity(c);
                      }}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>STATE</Text>
                    <TextInput
                      style={styles.plainInput}
                      value={stateName}
                      onChangeText={t => {
                        markDirty();
                        setStateName(t);
                      }}
                      placeholder="Karnataka"
                      placeholderTextColor="#988B7D"
                    />
                  </View>
                </View>

                {/* 3. EMERGENCY CONTACT */}
                <View style={styles.sectionCard}>
                  <View style={styles.sectionHeadRow}>
                    <PhoneCall size={16} color="#16281E" />
                    <Text style={styles.sectionTitle}>Emergency Contact</Text>
                  </View>
                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>CONTACT NAME</Text>
                    <TextInput
                      style={styles.plainInput}
                      value={ecName}
                      onChangeText={t => {
                        markDirty();
                        setEcName(t);
                      }}
                      placeholder="Full name of emergency contact"
                      placeholderTextColor="#988B7D"
                    />
                  </View>
                  <View style={styles.row}>
                    <View style={styles.half}>
                      <Text style={styles.fieldLabel}>CONTACT NUMBER</Text>
                      <TextInput
                        style={styles.plainInput}
                        value={ecPhone}
                        onChangeText={t => {
                          markDirty();
                          setEcPhone(t);
                        }}
                        keyboardType="phone-pad"
                        placeholder="+91 98..."
                        placeholderTextColor="#988B7D"
                      />
                    </View>
                    <View style={styles.half}>
                      <Text style={styles.fieldLabel}>RELATIONSHIP</Text>
                      <TextInput
                        style={styles.plainInput}
                        value={ecRelation}
                        onChangeText={t => {
                          markDirty();
                          setEcRelation(t);
                        }}
                        placeholder="Mother / Spouse / Sister"
                        placeholderTextColor="#988B7D"
                      />
                    </View>
                  </View>
                </View>

                {/* 4. PROFESSIONAL DETAILS */}
                <View style={styles.sectionCard}>
                  <View style={styles.sectionHeadRow}>
                    <Briefcase size={16} color="#16281E" />
                    <Text style={styles.sectionTitle}>Professional Details</Text>
                  </View>

                  <View style={styles.row}>
                    <View style={styles.half}>
                      <Text style={styles.fieldLabel}>EXPERIENCE (YEARS)</Text>
                      <TextInput
                        style={styles.plainInput}
                        value={expYears}
                        onChangeText={t => {
                          markDirty();
                          setExpYears(t.replace(/\D/g, ''));
                        }}
                        keyboardType="number-pad"
                        placeholder="e.g., 4"
                        placeholderTextColor="#988B7D"
                      />
                    </View>
                    <View style={styles.half}>
                      <Text style={styles.fieldLabel}>SERVICE RADIUS (KM)</Text>
                      <TextInput
                        style={styles.plainInput}
                        value={serviceRadiusKm}
                        onChangeText={t => {
                          markDirty();
                          setServiceRadiusKm(t.replace(/\D/g, ''));
                        }}
                        keyboardType="number-pad"
                        placeholder="e.g., 8"
                        placeholderTextColor="#988B7D"
                      />
                    </View>
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>PREVIOUS EXPERIENCE</Text>
                    <TextInput
                      style={[styles.plainInput, { minHeight: 62, textAlignVertical: 'top' }]}
                      value={prevExperience}
                      onChangeText={t => {
                        markDirty();
                        setPrevExperience(t);
                      }}
                      multiline
                      placeholder="Prior families, hospitals, or childcare centers"
                      placeholderTextColor="#988B7D"
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>PREFERRED WORK TYPE (SELECT MULTIPLE)</Text>
                    <SelectChipGroup
                      options={WORK_TYPE_OPTIONS}
                      selected={preferredWorkTypes}
                      onToggle={w => toggleStringChip(setPreferredWorkTypes, w)}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>CARE TYPES</Text>
                    <SelectChipGroup
                      options={PREFERRED_CARE_OPTIONS.map(o => o.id)}
                      selected={careTypes}
                      onToggle={v => toggleStringChip(setCareTypes, v)}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>SUPPORTED AGE GROUPS</Text>
                    <SelectChipGroup
                      options={AGE_GROUP_OPTIONS}
                      selected={ageGroups}
                      onToggle={v => toggleStringChip(setAgeGroups, v)}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>LANGUAGES</Text>
                    <SelectChipGroup
                      options={PARTNER_LANGUAGES}
                      selected={languages}
                      onToggle={v => toggleStringChip(setLanguages, v)}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>SKILLS & CERTIFICATIONS</Text>
                    <SelectChipGroup
                      options={EXPERIENCE_SKILL_OPTIONS}
                      selected={skills}
                      onToggle={v => toggleStringChip(setSkills, v)}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>QUALIFICATIONS (COMMA SEPARATED)</Text>
                    <TextInput
                      style={styles.plainInput}
                      value={qualificationsText}
                      onChangeText={t => {
                        markDirty();
                        setQualificationsText(t);
                      }}
                      placeholder="First Aid, Infant Care Diploma"
                      placeholderTextColor="#988B7D"
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>SERVICE AREAS</Text>
                    <SelectChipGroup
                      options={SERVICE_LOCALITIES.slice(0, 12)}
                      selected={serviceAreas}
                      onToggle={v => toggleStringChip(setServiceAreas, v)}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>WORK ARRANGEMENTS</Text>
                    <View style={styles.chipRow}>
                      {(
                        Object.keys(ARRANGEMENT_LABELS) as WorkArrangementKey[]
                      ).map(k => {
                        const active = profileArrangements.includes(k);
                        return (
                          <TouchableOpacity
                            key={k}
                            style={[
                              styles.selectChip,
                              active && styles.selectChipActive,
                            ]}
                            onPress={() => {
                              markDirty();
                              setProfileArrangements(prev =>
                                prev.includes(k)
                                  ? prev.filter(x => x !== k)
                                  : [...prev, k],
                              );
                            }}>
                            <Text
                              style={[
                                styles.selectChipText,
                                active && styles.selectChipTextActive,
                              ]}>
                              {ARRANGEMENT_LABELS[k]}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>INTRODUCTION / CARE BIO</Text>
                    <TextInput
                      style={[styles.plainInput, { minHeight: 84, textAlignVertical: 'top' }]}
                      value={bio}
                      onChangeText={t => {
                        markDirty();
                        setBio(t);
                      }}
                      multiline
                      maxLength={400}
                      placeholder="Describe your caregiving strengths and warmth..."
                      placeholderTextColor="#988B7D"
                    />
                  </View>
                </View>

                {/* 5. AVAILABILITY */}
                <View style={styles.sectionCard}>
                  <View style={styles.sectionHeadRow}>
                    <CalendarClock size={16} color="#16281E" />
                    <Text style={styles.sectionTitle}>Availability</Text>
                  </View>
                  <View style={styles.switchRow}>
                    <Text style={styles.switchLabel}>
                      Available for Bookings
                    </Text>
                    <Switch
                      value={availableForBooking}
                      onValueChange={v => {
                        markDirty();
                        setAvailableForBooking(v);
                      }}
                      trackColor={{ false: '#D8CFC1', true: '#5E7A63' }}
                      thumbColor="#FFFFFF"
                    />
                  </View>
                  <Text style={styles.fieldLabel}>WORKING DAYS</Text>
                  <DaySelector
                    selected={availDays}
                    onToggle={d => {
                      markDirty();
                      toggleDay(setAvailDays, d);
                    }}
                    disabled={false}
                  />
                  <View style={styles.row}>
                    <View style={styles.half}>
                      <Text style={styles.fieldLabel}>START TIME</Text>
                      <TextInput
                        style={styles.plainInput}
                        value={availStart}
                        onChangeText={t => {
                          markDirty();
                          setAvailStart(t);
                        }}
                        placeholder="08:00"
                        placeholderTextColor="#988B7D"
                      />
                    </View>
                    <View style={styles.half}>
                      <Text style={styles.fieldLabel}>END TIME</Text>
                      <TextInput
                        style={styles.plainInput}
                        value={availEnd}
                        onChangeText={t => {
                          markDirty();
                          setAvailEnd(t);
                        }}
                        placeholder="19:00"
                        placeholderTextColor="#988B7D"
                      />
                    </View>
                  </View>
                </View>

                {/* 6. CHANGE REQUEST SUMMARY & REASON */}
                <View style={styles.sectionCard}>
                  <View style={styles.sectionHeadRow}>
                    <Info size={16} color="#16281E" />
                    <Text style={styles.sectionTitle}>
                      Review & Change Reason
                    </Text>
                  </View>

                  {changeDiff.summaryItems.length > 0 ? (
                    <View style={styles.diffBox}>
                      {changeDiff.summaryItems.map(item => (
                        <View key={item.fieldKey} style={styles.diffRow}>
                          <Text style={styles.diffLabel}>
                            {item.fieldLabel}
                          </Text>
                          <Text style={styles.diffPrev}>
                            Previous: {item.previousValue}
                          </Text>
                          <Text style={styles.diffNext}>
                            Requested: {item.requestedValue}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text style={styles.helperText}>
                      Edit any field above to prepare a profile update request.
                    </Text>
                  )}

                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>
                      REASON FOR CHANGE (REQUIRED) *
                    </Text>
                    <TextInput
                      style={[styles.plainInput, { minHeight: 72, textAlignVertical: 'top' }]}
                      value={changeReason}
                      onChangeText={t => {
                        setChangeReason(t);
                        if (profileError) setProfileError(null);
                      }}
                      multiline
                      maxLength={400}
                      placeholder="Explain why you are updating these details (reviewed by Super Admin)..."
                      placeholderTextColor="#988B7D"
                    />
                  </View>

                  <AtelierButton
                    label={
                      submittingProfile
                        ? 'Submitting Changes...'
                        : 'Submit Profile Changes'
                    }
                    onPress={handleSubmitProfileChanges}
                    loading={submittingProfile}
                    disabled={
                      isActivatingSession ||
                      requiresRelogin ||
                      submittingProfile ||
                      changeDiff.summaryItems.length === 0
                    }
                  />
                </View>
              </>
            ) : (
              <>
                {!isVerifiedStatus ? (
                  <View style={styles.infoBanner}>
                    <Info size={16} color="#16281E" />
                    <Text style={styles.infoBannerText}>
                      Salary editing unlocks once Super Admin approves your
                      profile.
                    </Text>
                  </View>
                ) : null}

                {successMsg ? (
                  <View style={styles.successBanner}>
                    <CheckCircle2 size={16} color="#21834A" />
                    <Text style={styles.successBannerText}>{successMsg}</Text>
                  </View>
                ) : null}

                {canEditPricing || !isVerifiedStatus ? (
                  <>
                {/* DASHBOARD SUMMARY */}
                <View style={styles.dashboardCard}>
                  <View style={styles.dashboardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.dashboardCount}>
                        {configuredCount} of 4 arrangements configured
                      </Text>
                      {profile?.salaryUpdatedAt ? (
                        <Text style={styles.summaryMeta}>
                          Last update: {profile.salaryUpdatedAt}
                        </Text>
                      ) : null}
                    </View>
                    <TouchableOpacity
                      style={styles.historyBtn}
                      onPress={() => setHistoryOpen(prev => !prev)}>
                      <History size={14} color="#16281E" />
                      <Text style={styles.historyBtnText}>
                        {historyOpen ? 'Hide History' : 'View Pricing History'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${(configuredCount / 4) * 100}%` },
                      ]}
                    />
                  </View>
                  {historyOpen ? (
                    <View style={styles.historyList}>
                      {profile?.salaryHistory &&
                      profile.salaryHistory.length > 0 ? (
                        profile.salaryHistory.slice(0, 6).map((h, idx) => (
                          <Text key={idx} style={styles.summaryLine}>
                            {h.salaryType}: ₹{h.previousSalary} → ₹
                            {h.updatedSalary} ({h.changedAt})
                          </Text>
                        ))
                      ) : (
                        <Text style={styles.summaryMeta}>
                          No pricing updates recorded yet.
                        </Text>
                      )}
                    </View>
                  ) : null}
                </View>

                {/* 1. PART-TIME / HOURLY */}
                <View style={styles.arrCard}>
                  {renderCardHeader(
                    'part_time_hourly',
                    'Part-Time / Hourly',
                    ptHourlyRate ? `₹${ptHourlyRate} / hour` : null,
                    [
                      `Minimum hours: ${ptMinHours || '4'} per day`,
                      `Preferred timing: ${ptStartTime} – ${ptEndTime}`,
                      `Working days: ${ptDays.join(', ')}`,
                      `Negotiable: ${ptNegotiable ? 'Yes' : 'No'}`,
                    ],
                    Clock,
                  )}
                  {expanded === 'part_time_hourly' ? (
                    <View style={styles.formBody}>
                      <RupeeInput
                        label="Expected hourly rate (₹) *"
                        value={ptHourlyRate}
                        onChangeText={setPtHourlyRate}
                        placeholder="150"
                        editable={isApproved}
                      />
                      <View style={styles.row}>
                        <View style={styles.half}>
                          <Text style={styles.fieldLabel}>Min hours / day</Text>
                          <TextInput
                            style={styles.plainInput}
                            value={ptMinHours}
                            onChangeText={setPtMinHours}
                            keyboardType="number-pad"
                            placeholder="4"
                          />
                        </View>
                        <View style={styles.half}>
                          <Text style={styles.fieldLabel}>Preferred hours</Text>
                          <View style={styles.row}>
                            <TextInput
                              style={[styles.plainInput, styles.half]}
                              value={ptStartTime}
                              onChangeText={setPtStartTime}
                              placeholder="09:00"
                            />
                            <TextInput
                              style={[styles.plainInput, styles.half]}
                              value={ptEndTime}
                              onChangeText={setPtEndTime}
                              placeholder="13:00"
                            />
                          </View>
                        </View>
                      </View>
                      <Text style={styles.fieldLabel}>Working days per week</Text>
                      <DaySelector
                        selected={ptDays}
                        onToggle={d => toggleDay(setPtDays, d)}
                        disabled={!isApproved}
                      />
                      <View style={styles.switchRow}>
                        <Text style={styles.switchLabel}>Negotiable</Text>
                        <Switch
                          value={ptNegotiable}
                          onValueChange={setPtNegotiable}
                          trackColor={{ false: '#D8CFC1', true: '#5E7A63' }}
                          thumbColor="#FFFFFF"
                        />
                      </View>
                      <View style={styles.formActionsRow}>
                        <TouchableOpacity
                          style={styles.cancelFormBtn}
                          disabled={Boolean(savingKey)}
                          onPress={() => {
                            setErrorMsg(null);
                            setExpanded(null);
                          }}>
                          <Text style={styles.cancelFormBtnText}>Cancel</Text>
                        </TouchableOpacity>
                        <View style={{ flex: 1 }}>
                          <AtelierButton
                            label={
                              savingKey === 'part_time_hourly'
                                ? 'Saving...'
                                : 'Save Pricing'
                            }
                            onPress={() =>
                              saveSingleArrangement('part_time_hourly')
                            }
                            loading={savingKey === 'part_time_hourly'}
                            disabled={Boolean(savingKey)}
                          />
                        </View>
                      </View>
                    </View>
                  ) : null}
                </View>

                {/* 2. FULL-TIME DAY SHIFT */}
                <View style={styles.arrCard}>
                  {renderCardHeader(
                    'full_time_day',
                    'Full-Time Day Shift',
                    ftMonthlySalary
                      ? `₹${ftMonthlySalary} / month`
                      : ftEightHrRate
                        ? `₹${ftEightHrRate} / 8-hr shift`
                        : ftTwelveHrRate
                          ? `₹${ftTwelveHrRate} / 12-hr shift`
                          : null,
                    [
                      ...(ftEightHrRate
                        ? [`8-hour shift: ₹${ftEightHrRate}`]
                        : []),
                      ...(ftTwelveHrRate
                        ? [`12-hour shift: ₹${ftTwelveHrRate}`]
                        : []),
                      `Working days: ${ftDays.join(', ')}`,
                      `Weekly off: ${ftWeeklyOff}`,
                      `Negotiable: ${ftNegotiable ? 'Yes' : 'No'}`,
                    ],
                    Sun,
                  )}
                  {expanded === 'full_time_day' ? (
                    <View style={styles.formBody}>
                      <RupeeInput
                        label="Expected monthly salary (₹)"
                        value={ftMonthlySalary}
                        onChangeText={setFtMonthlySalary}
                        placeholder="18000"
                        editable={isApproved}
                      />
                      <Text style={styles.fieldLabel}>
                        8-hour or 12-hour shift
                      </Text>
                      <View style={styles.chipRow}>
                        {[8, 12].map(dur => {
                          const active = ftDurations.includes(dur);
                          return (
                            <TouchableOpacity
                              key={dur}
                              style={[
                                styles.dayChip,
                                active && styles.dayChipActive,
                              ]}
                              onPress={() =>
                                setFtDurations(prev =>
                                  prev.includes(dur)
                                    ? prev.filter(d => d !== dur)
                                    : [...prev, dur].sort(),
                                )
                              }>
                              <Text
                                style={[
                                  styles.dayChipText,
                                  active && styles.dayChipTextActive,
                                ]}>
                                {dur}-Hour Shift
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      <View style={styles.row}>
                        {ftDurations.includes(8) ? (
                          <View style={styles.half}>
                            <RupeeInput
                              label="8-Hour rate (₹)"
                              value={ftEightHrRate}
                              onChangeText={setFtEightHrRate}
                              placeholder="900"
                              editable={isApproved}
                            />
                          </View>
                        ) : null}
                        {ftDurations.includes(12) ? (
                          <View style={styles.half}>
                            <RupeeInput
                              label="12-Hour rate (₹)"
                              value={ftTwelveHrRate}
                              onChangeText={setFtTwelveHrRate}
                              placeholder="1300"
                              editable={isApproved}
                            />
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.fieldLabel}>
                        Preferred working days
                      </Text>
                      <DaySelector
                        selected={ftDays}
                        onToggle={d => toggleDay(setFtDays, d)}
                        disabled={!isApproved}
                      />
                      <Text style={styles.fieldLabel}>
                        Weekly off preference
                      </Text>
                      <TextInput
                        style={styles.plainInput}
                        value={ftWeeklyOff}
                        onChangeText={setFtWeeklyOff}
                        placeholder="sunday"
                      />
                      <View style={styles.switchRow}>
                        <Text style={styles.switchLabel}>Negotiable</Text>
                        <Switch
                          value={ftNegotiable}
                          onValueChange={setFtNegotiable}
                          trackColor={{ false: '#D8CFC1', true: '#5E7A63' }}
                          thumbColor="#FFFFFF"
                        />
                      </View>
                      <View style={styles.formActionsRow}>
                        <TouchableOpacity
                          style={styles.cancelFormBtn}
                          disabled={Boolean(savingKey)}
                          onPress={() => {
                            setErrorMsg(null);
                            setExpanded(null);
                          }}>
                          <Text style={styles.cancelFormBtnText}>Cancel</Text>
                        </TouchableOpacity>
                        <View style={{ flex: 1 }}>
                          <AtelierButton
                            label={
                              savingKey === 'full_time_day'
                                ? 'Saving...'
                                : 'Save Pricing'
                            }
                            onPress={() =>
                              saveSingleArrangement('full_time_day')
                            }
                            loading={savingKey === 'full_time_day'}
                            disabled={Boolean(savingKey)}
                          />
                        </View>
                      </View>
                    </View>
                  ) : null}
                </View>

                {/* 3. NIGHT / OVERNIGHT */}
                <View style={styles.arrCard}>
                  {renderCardHeader(
                    'night_overnight',
                    'Night / Overnight',
                    ntMonthlySalary
                      ? `₹${ntMonthlySalary} / month`
                      : ntPerNightRate
                        ? `₹${ntPerNightRate} / night`
                        : null,
                    [
                      ...(ntPerNightRate
                        ? [`Per-night rate: ₹${ntPerNightRate}`]
                        : []),
                      `Timing: ${ntStartTime} – ${ntEndTime} (${ntWorkingHours} hrs)`,
                      `Working days: ${ntDays.join(', ')}`,
                      `Negotiable: ${ntNegotiable ? 'Yes' : 'No'}`,
                    ],
                    Moon,
                  )}
                  {expanded === 'night_overnight' ? (
                    <View style={styles.formBody}>
                      <View style={styles.row}>
                        <View style={styles.half}>
                          <RupeeInput
                            label="Monthly salary (₹)"
                            value={ntMonthlySalary}
                            onChangeText={setNtMonthlySalary}
                            placeholder="18000"
                            editable={isApproved}
                          />
                        </View>
                        <View style={styles.half}>
                          <RupeeInput
                            label="Per-night rate (₹)"
                            value={ntPerNightRate}
                            onChangeText={setNtPerNightRate}
                            placeholder="1000"
                            editable={isApproved}
                          />
                        </View>
                      </View>
                      <View style={styles.row}>
                        <View style={styles.half}>
                          <Text style={styles.fieldLabel}>
                            Night shift start
                          </Text>
                          <TextInput
                            style={styles.plainInput}
                            value={ntStartTime}
                            onChangeText={setNtStartTime}
                            placeholder="20:00"
                          />
                        </View>
                        <View style={styles.half}>
                          <Text style={styles.fieldLabel}>
                            End time (next day)
                          </Text>
                          <TextInput
                            style={styles.plainInput}
                            value={ntEndTime}
                            onChangeText={setNtEndTime}
                            placeholder="06:00"
                          />
                        </View>
                      </View>
                      <Text style={styles.fieldLabel}>
                        Overnight working hours
                      </Text>
                      <TextInput
                        style={styles.plainInput}
                        value={ntWorkingHours}
                        onChangeText={setNtWorkingHours}
                        keyboardType="number-pad"
                        placeholder="10"
                      />
                      <Text style={styles.fieldLabel}>
                        Working days per week
                      </Text>
                      <DaySelector
                        selected={ntDays}
                        onToggle={d => toggleDay(setNtDays, d)}
                        disabled={!isApproved}
                      />
                      <View style={styles.switchRow}>
                        <Text style={styles.switchLabel}>Negotiable</Text>
                        <Switch
                          value={ntNegotiable}
                          onValueChange={setNtNegotiable}
                          trackColor={{ false: '#D8CFC1', true: '#5E7A63' }}
                          thumbColor="#FFFFFF"
                        />
                      </View>
                      <View style={styles.formActionsRow}>
                        <TouchableOpacity
                          style={styles.cancelFormBtn}
                          disabled={Boolean(savingKey)}
                          onPress={() => {
                            setErrorMsg(null);
                            setExpanded(null);
                          }}>
                          <Text style={styles.cancelFormBtnText}>Cancel</Text>
                        </TouchableOpacity>
                        <View style={{ flex: 1 }}>
                          <AtelierButton
                            label={
                              savingKey === 'night_overnight'
                                ? 'Saving...'
                                : 'Save Pricing'
                            }
                            onPress={() =>
                              saveSingleArrangement('night_overnight')
                            }
                            loading={savingKey === 'night_overnight'}
                            disabled={Boolean(savingKey)}
                          />
                        </View>
                      </View>
                    </View>
                  ) : null}
                </View>

                {/* 4. LIVE-IN NANNY */}
                <View style={styles.arrCard}>
                  {renderCardHeader(
                    'live_in',
                    'Live-In Nanny',
                    liMonthlySalary ? `₹${liMonthlySalary} / month` : null,
                    [
                      ...(liMinSalary
                        ? [`Minimum expected: ₹${liMinSalary}`]
                        : []),
                      `Weekly off: ${liWeeklyOff} · Active hrs: ${liActiveHours}/day`,
                      `Accommodation: ${liAccommodation ? 'Yes' : 'No'} · Food: ${liMeals ? 'Yes' : 'No'}`,
                      `Negotiable: ${liNegotiable ? 'Yes' : 'No'}`,
                    ],
                    Home,
                  )}
                  {expanded === 'live_in' ? (
                    <View style={styles.formBody}>
                      <View style={styles.row}>
                        <View style={styles.half}>
                          <RupeeInput
                            label="Expected monthly (₹) *"
                            value={liMonthlySalary}
                            onChangeText={setLiMonthlySalary}
                            placeholder="25000"
                            editable={isApproved}
                          />
                        </View>
                        <View style={styles.half}>
                          <RupeeInput
                            label="Min expected (₹)"
                            value={liMinSalary}
                            onChangeText={setLiMinSalary}
                            placeholder="22000"
                            editable={isApproved}
                          />
                        </View>
                      </View>
                      <View style={styles.row}>
                        <View style={styles.half}>
                          <Text style={styles.fieldLabel}>
                            Weekly off preference
                          </Text>
                          <TextInput
                            style={styles.plainInput}
                            value={liWeeklyOff}
                            onChangeText={setLiWeeklyOff}
                            placeholder="sunday"
                          />
                        </View>
                        <View style={styles.half}>
                          <Text style={styles.fieldLabel}>
                            Active hrs/day (max 16)
                          </Text>
                          <TextInput
                            style={styles.plainInput}
                            value={liActiveHours}
                            onChangeText={setLiActiveHours}
                            keyboardType="number-pad"
                            placeholder="12"
                          />
                        </View>
                      </View>
                      <View style={styles.switchRow}>
                        <Text style={styles.switchLabel}>
                          Accommodation arrangement
                        </Text>
                        <Switch
                          value={liAccommodation}
                          onValueChange={setLiAccommodation}
                          trackColor={{ false: '#D8CFC1', true: '#5E7A63' }}
                          thumbColor="#FFFFFF"
                        />
                      </View>
                      <View style={styles.switchRow}>
                        <Text style={styles.switchLabel}>Food arrangement</Text>
                        <Switch
                          value={liMeals}
                          onValueChange={setLiMeals}
                          trackColor={{ false: '#D8CFC1', true: '#5E7A63' }}
                          thumbColor="#FFFFFF"
                        />
                      </View>
                      <View style={styles.switchRow}>
                        <Text style={styles.switchLabel}>Negotiable</Text>
                        <Switch
                          value={liNegotiable}
                          onValueChange={setLiNegotiable}
                          trackColor={{ false: '#D8CFC1', true: '#5E7A63' }}
                          thumbColor="#FFFFFF"
                        />
                      </View>
                      <View style={styles.formActionsRow}>
                        <TouchableOpacity
                          style={styles.cancelFormBtn}
                          disabled={Boolean(savingKey)}
                          onPress={() => {
                            setErrorMsg(null);
                            setExpanded(null);
                          }}>
                          <Text style={styles.cancelFormBtnText}>Cancel</Text>
                        </TouchableOpacity>
                        <View style={{ flex: 1 }}>
                          <AtelierButton
                            label={
                              savingKey === 'live_in'
                                ? 'Saving...'
                                : 'Save Pricing'
                            }
                            onPress={() => saveSingleArrangement('live_in')}
                            loading={savingKey === 'live_in'}
                            disabled={Boolean(savingKey)}
                          />
                        </View>
                      </View>
                    </View>
                  ) : null}
                </View>

                <View style={styles.infoBanner}>
                  <Info size={16} color="#16281E" />
                  <Text style={styles.infoBannerText}>
                    Each saved arrangement applies to future enquiries. Existing
                    confirmed bookings keep their original agreed price.
                  </Text>
                </View>
                  </>
                ) : null}
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>

        <DobPickerSheet
          visible={dobPickerOpen}
          initialDob={dobDisplay || profile?.dateOfBirth}
          onClose={() => setDobPickerOpen(false)}
          onConfirm={formatted => {
            markDirty();
            setDobDisplay(formatted);
            setDobPickerOpen(false);
          }}
        />

        <Modal
          visible={Boolean(activeTab === 'profile' ? profileError : errorMsg)}
          transparent
          animationType="fade"
          onRequestClose={() => {
            setErrorMsg(null);
            setProfileError(null);
          }}>
          <View style={styles.popupOverlay}>
            <View
              style={styles.popupCard}
              accessibilityRole="alert"
              testID="edit-profile-error-popup">
              <View style={styles.popupIconWrap}>
                <AlertCircle size={24} color="#C86D51" />
              </View>
              <Text style={styles.popupTitle}>
                {activeTab === 'pricing'
                  ? 'Could Not Save Pricing'
                  : 'Could Not Save Profile'}
              </Text>
              <Text style={styles.popupBody}>
                {activeTab === 'profile' ? profileError : errorMsg}
              </Text>
              <TouchableOpacity
                style={styles.popupBtn}
                onPress={() => {
                  setErrorMsg(null);
                  setProfileError(null);
                }}
                accessibilityRole="button"
                testID="edit-profile-error-popup-close">
                <Text style={styles.popupBtnText}>OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFDF9' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#EAE2D6',
    backgroundColor: '#FFFDF9',
  },
  headerTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 22,
    color: '#16281E',
  },
  headerSub: {
    fontFamily: FontFamilies.sans,
    fontSize: 12,
    color: '#5E7A63',
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FAF4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBarWrap: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    backgroundColor: '#FAF4EB',
    borderBottomWidth: 1,
    borderBottomColor: '#EAE2D6',
  },
  tabPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    backgroundColor: '#FFFDF9',
    borderWidth: 1,
    borderColor: '#E5DCCD',
  },
  tabPillActive: {
    backgroundColor: '#16281E',
    borderColor: '#16281E',
  },
  tabPillText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: '#2C4035',
  },
  tabPillTextActive: {
    color: '#FFFDF9',
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 6,
    backgroundColor: '#EAF2EC',
  },
  syncText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: '#2C4035',
  },
  content: {
    padding: Spacing.lg,
    gap: 14,
    paddingBottom: Spacing.xxxl,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radii.lg,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#EAE2D6',
  },
  sectionHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F3EDE2',
  },
  sectionTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 17,
    color: '#16281E',
  },
  dobTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2D8C8',
    borderRadius: Radii.md,
    backgroundColor: '#FFFDF9',
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  dobTriggerText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14,
    color: '#16281E',
  },
  readOnlyText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14,
    color: '#5E7A63',
  },
  selectChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: '#E2D8C8',
    backgroundColor: '#FAF4EB',
  },
  selectChipActive: {
    backgroundColor: '#16281E',
    borderColor: '#16281E',
  },
  selectChipText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12.5,
    color: '#2C4035',
  },
  selectChipTextActive: {
    color: '#FFFDF9',
  },
  diffBox: {
    backgroundColor: '#FAF4EB',
    borderRadius: Radii.md,
    padding: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E5DCCD',
  },
  diffRow: {
    gap: 2,
    borderBottomWidth: 1,
    borderBottomColor: '#EDE5D7',
    paddingBottom: 6,
  },
  diffLabel: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: '#16281E',
  },
  diffPrev: {
    fontFamily: FontFamilies.sans,
    fontSize: 12,
    color: '#7A7065',
  },
  diffNext: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: '#2C4035',
  },
  helperText: {
    fontFamily: FontFamilies.sans,
    fontSize: 12.5,
    color: '#5E7A63',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: Radii.md,
    backgroundColor: '#FDF1EC',
    borderWidth: 1,
    borderColor: '#E8B8A7',
  },
  errorBannerText: {
    flex: 1,
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: '#C86D51',
  },
  arrCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: '#EAE2D6',
    overflow: 'hidden',
  },
  cardHeaderWrap: {
    padding: 14,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dashboardCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radii.lg,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: '#EAE2D6',
  },
  dashboardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dashboardCount: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14,
    color: '#16281E',
  },
  historyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: '#FAF4EB',
  },
  historyBtnText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
    color: '#16281E',
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FAF4EB',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#5E7A63',
  },
  historyList: {
    gap: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F3EDE2',
  },
  savedHeadline: {
    fontFamily: FontFamilies.serif,
    fontSize: 18,
    color: '#16281E',
  },
  savingText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: '#5E7A63',
  },
  failedText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: '#C86D51',
  },
  failedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FDF1EC',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  failedPillText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
    color: '#C86D51',
  },
  summaryBox: {
    backgroundColor: '#FAF4EB',
    borderRadius: Radii.md,
    padding: 10,
    gap: 3,
    borderWidth: 1,
    borderColor: '#EAE2D6',
  },
  summaryLine: {
    fontFamily: FontFamilies.sans,
    fontSize: 12.5,
    color: '#16281E',
  },
  summaryMeta: {
    fontFamily: FontFamilies.sans,
    fontSize: 11,
    color: '#5E7A63',
    marginTop: 2,
  },
  editPricingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: '#16281E',
    backgroundColor: '#FFFDF9',
  },
  editPricingBtnText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: '#16281E',
  },
  formActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  cancelFormBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: '#D8CFC1',
    backgroundColor: '#FFFFFF',
  },
  cancelFormBtnText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: '#2C4035',
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FAF4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxSaved: { backgroundColor: '#EAF2EC' },
  cardTitle: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 15,
    color: '#16281E',
  },
  savedSummary: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: '#16281E',
  },
  notSelectedText: {
    fontFamily: FontFamilies.sans,
    fontSize: 12,
    color: '#7A7065',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  savedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EAF2EC',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  savedPillText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
    color: '#21834A',
  },
  formBody: {
    paddingHorizontal: 14,
    paddingBottom: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EAE2D6',
    gap: 10,
    backgroundColor: '#FFFDF9',
  },
  inputGroup: { gap: 4 },
  fieldLabel: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
    letterSpacing: 0.5,
    color: '#5E7A63',
  },
  rupeeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2D8C8',
    borderRadius: Radii.md,
    backgroundColor: '#FFFDF9',
    paddingHorizontal: 12,
  },
  rupeeSymbol: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 16,
    color: '#16281E',
    marginRight: 8,
  },
  rupeeInput: {
    flex: 1,
    paddingVertical: 10,
    fontFamily: FontFamilies.sansMedium,
    fontSize: 15,
    color: '#16281E',
  },
  plainInput: {
    borderWidth: 1,
    borderColor: '#E2D8C8',
    borderRadius: Radii.md,
    backgroundColor: '#FFFDF9',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FontFamilies.sans,
    fontSize: 14,
    color: '#16281E',
  },
  disabledBox: {
    opacity: 0.72,
    backgroundColor: '#FAF4EB',
  },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dayChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: '#E2D8C8',
    backgroundColor: '#FAF4EB',
  },
  dayChipActive: {
    backgroundColor: '#16281E',
    borderColor: '#16281E',
  },
  dayChipText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: '#2C4035',
  },
  dayChipTextActive: { color: '#FFFDF9' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  switchLabel: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13.5,
    color: '#16281E',
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: Radii.md,
    backgroundColor: '#FAF4EB',
    borderWidth: 1,
    borderColor: '#E5DCCD',
  },
  infoBannerText: {
    flex: 1,
    fontFamily: FontFamilies.sans,
    fontSize: 12,
    color: '#2C4035',
    lineHeight: 17,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: Radii.md,
    backgroundColor: '#EAF2EC',
    borderWidth: 1,
    borderColor: '#B8D4BE',
  },
  successBannerText: {
    flex: 1,
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: '#16281E',
  },
  errorText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: '#C86D51',
  },
  reloginBanner: {
    backgroundColor: '#EAF2EC',
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: '#16281E',
    padding: 12,
    gap: 10,
  },
  activatingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAF4EB',
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: '#E5DCCD',
    padding: 12,
    gap: 12,
  },
  reloginTextWrap: {
    flex: 1,
    gap: 3,
  },
  reloginActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  reloginTitle: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13.5,
    color: '#16281E',
  },
  reloginBody: {
    fontFamily: FontFamilies.sans,
    fontSize: 12.5,
    color: '#2C4035',
    lineHeight: 17,
  },
  reloginBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#16281E',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  reloginBtnText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12.5,
    color: '#FFFDF9',
  },
  reloginSecondaryBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFDF9',
    borderWidth: 1,
    borderColor: '#16281E',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  reloginSecondaryBtnText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12.5,
    color: '#16281E',
  },
  popupOverlay: {
    flex: 1,
    backgroundColor: 'rgba(22, 40, 30, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
  },
  popupCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFDF9',
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#EADBC8',
  },
  popupIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFF1EC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  popupTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 18,
    color: '#16281E',
    textAlign: 'center',
  },
  popupBody: {
    fontFamily: FontFamilies.sans,
    fontSize: 14,
    color: '#4E5D52',
    textAlign: 'center',
    lineHeight: 20,
  },
  popupBtn: {
    marginTop: 6,
    width: '100%',
    backgroundColor: '#16281E',
    borderRadius: Radii.pill,
    paddingVertical: 11,
    alignItems: 'center',
  },
  popupBtnText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 14,
    color: '#FFFDF9',
  },
});
