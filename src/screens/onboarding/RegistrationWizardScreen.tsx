import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  PanResponder,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Baby,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  Clock,
  HeartHandshake,
  Home,
  MapPin,
  Moon,
  Star,
  Sun,
  Trash2,
  X,
} from 'lucide-react-native';
import {
  Colors,
  FontFamilies,
  MIN_TOUCH_TARGET,
  Radii,
  Shadows,
  Spacing,
  Typography,
} from '../../theme';
import {
  AtelierButton,
  AtelierSearchBar,
  AtelierTextInput,
  DobPickerSheet,
  DocumentUploadCard,
  FileSourcePickerSheet,
  GentleEntrance,
  HairlineDivider,
  InlineDropdown,
  NumericKeyboardAccessory,
  PremiumCard,
  ProgressBar,
  ProgressIndicator,
  SelectionChip,
  SelectionTile,
  StepProgressBar,
  TimeRangePickerModal,
  UploadSlotCard,
  useFileSourcePicker,
} from '../../components/ui';
import {
  EXPERIENCE_DURATION_OPTIONS,
  EXPERIENCE_SKILL_OPTIONS,
  PARTNER_CITIES,
  PARTNER_LANGUAGES,
  PREFERRED_CARE_OPTIONS,
  SERVICE_LOCALITIES,
} from '../../data/constants';
import {
  AdditionalServicesProfile,
  DraftFileAsset,
  NannyExperienceSkill,
  PartnerRegistrationDraft,
  PreferredCareType,
  ProfileCreationStep,
} from '../../types/domain';
import { localPreferenceStorage } from '../../services/secureAuthStorage';
import {
  BackendKycDocType,
  resolveAuthorizedImageSource,
} from '../../services/api/kycUploadService';
import { PartnerApiError } from '../../services/api/errors';
import { requestApproximateLocationPermission } from '../../services/permissionsService';
import { normalizePhoneE164, validateEmailFormat } from '../auth/authStyles';
import { ProtectedDocumentPreview } from '../../components/verification/ProtectedDocumentPreview';
import {
  Step3LanguagesAvailabilityView,
  buildAutoAvailabilitySummary,
} from '../../components/onboarding/Step3LanguagesAvailabilityView';
import {
  calculateAgeFromDob,
  computeProfileCompletion,
  formatDateDDMMYYYY,
  getInitials,
  parseDobToIso,
} from '../../utils/formatting';
import { usePartner } from '../../context/PartnerContext';

const TOTAL_STEPS = 7;

const STEP_LABELS: Record<number, string> = {
  1: 'Personal profile',
  2: 'Your care experience',
  3: 'Languages & schedule',
  4: 'Preferred care',
  5: 'Service locations',
  6: 'Verification documents',
  7: 'Review & submit',
};

const WORK_TYPE_OPTIONS = ['Full Time', 'Part Time', 'Live-in Nanny'] as const;

const WORK_ARRANGEMENT_OPTIONS = [
  { id: 'part_time_hourly', label: 'Part-time / Hourly', desc: 'Hourly care with a selected daily schedule' },
  { id: 'full_time_day', label: 'Full-time Day', desc: '8-hour and/or 12-hour daytime shifts' },
  { id: 'night_overnight', label: 'Night / Overnight', desc: 'Night care for newborns and infants' },
  { id: 'live_in', label: 'Live-in', desc: 'Residential care with weekly rest days' },
] as const;

const CANONICAL_CARE_TYPES = [
  { id: 'newborn', label: 'Newborn Care', desc: '0–3 months routine & feeding' },
  { id: 'infant', label: 'Infant Care', desc: '3–12 months milestones' },
  { id: 'child', label: 'Toddler & Child', desc: 'Active play & school support' },
  { id: 'mother_postnatal', label: 'Mother Postnatal', desc: 'Recovery & lactation help' },
  { id: 'special_care', label: 'Special Care', desc: 'Extra developmental support' },
] as const;

const CANONICAL_AGE_GROUPS = [
  { id: 'newborn', label: 'Newborn (0–3m)' },
  { id: 'infant', label: 'Infant (3–12m)' },
  { id: 'toddler', label: 'Toddler (1–3y)' },
  { id: 'child', label: 'Child (3y+)' },
] as const;

const GENDER_OPTIONS = [
  'Female',
  'Male',
  'Other',
  'Prefer not to say',
] as const;

const SERVICE_RADIUS_OPTIONS = [5, 10, 15, 20, 30, 50] as const;

const WEEKDAY_OPTIONS = [
  { id: 'monday', label: 'Mon' },
  { id: 'tuesday', label: 'Tue' },
  { id: 'wednesday', label: 'Wed' },
  { id: 'thursday', label: 'Thu' },
  { id: 'friday', label: 'Fri' },
  { id: 'saturday', label: 'Sat' },
  { id: 'sunday', label: 'Sun' },
] as const;

const TIMING_PRESETS = [
  '08:00-17:00',
  '09:00-17:00',
  '09:00-13:00',
  '14:00-19:00',
  '20:00-06:00',
] as const;

const LOCALITY_COORDS: Record<string, { latitude: number; longitude: number }> = {
  'JP Nagar': { latitude: 12.9077, longitude: 77.5851 },
  Jayanagar: { latitude: 12.9308, longitude: 77.5838 },
  'BTM Layout': { latitude: 12.9166, longitude: 77.6101 },
  Indiranagar: { latitude: 12.9784, longitude: 77.6408 },
  Koramangala: { latitude: 12.9352, longitude: 77.6245 },
  HSR: { latitude: 12.9121, longitude: 77.6446 },
  Whitefield: { latitude: 12.9698, longitude: 77.75 },
  Bengaluru: { latitude: 12.9716, longitude: 77.5946 },
  Mumbai: { latitude: 19.076, longitude: 72.8777 },
  Delhi: { latitude: 28.6139, longitude: 77.209 },
  Hyderabad: { latitude: 17.385, longitude: 78.4867 },
  Pune: { latitude: 18.5204, longitude: 73.8567 },
  Chennai: { latitude: 13.0827, longitude: 80.2707 },
};

const CARE_TYPE_BACKEND_MAP: Record<string, string> = {
  newborn: 'newborn',
  Newborn: 'newborn',
  infant: 'infant',
  Infant: 'infant',
  child: 'child',
  Toddler: 'child',
  Daytime: 'child',
  'Full-time': 'child',
  'Part-time': 'child',
  'Live-in': 'child',
  'Night-time': 'infant',
  mother_postnatal: 'mother_postnatal',
  special_care: 'special_care',
};

const MAX_PER_FILE_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_FILES_BYTES = 30 * 1024 * 1024;

const CARE_TILE_ICONS: Record<PreferredCareType, React.ReactNode> = {
  Newborn: <Baby size={18} color={Colors.terracotta} />,
  Infant: <HeartHandshake size={18} color={Colors.sageDeep} />,
  Toddler: <Star size={18} color={Colors.goldDeep} />,
  Daytime: <Sun size={18} color={Colors.goldDeep} />,
  'Full-time': <Clock size={18} color={Colors.forestDeep} />,
  'Part-time': <Clock size={18} color={Colors.sageDeep} />,
  'Live-in': <Home size={18} color={Colors.forestDeep} />,
  'Night-time': <Moon size={18} color={Colors.forestDeep} />,
};

export const RegistrationWizardScreen: React.FC = () => {
  const { sheetProps, pickWithChooser } = useFileSourcePicker();
  const {
    session,
    pendingSignup,
    profile,
    requestOtp,
    reverifySignupPhoneOtp,
    submitFullRegistration,
    cancelPendingSignup,
    saveProfileDraft,
    saveWizardStep,
    uploadWizardKycDoc,
    submitNannyApplication,
    requestAndRegisterPushNotifications,
    submitProfile,
    uploadProfilePhoto,
    signOut,
  } = usePartner();
  const hasDraftSession = Boolean(session?.accessToken && session.mode === 'LIVE');
  const isNewRegistrationFlow = Boolean(pendingSignup && !session?.accessToken);
  const activePhone = session?.phone || pendingSignup?.phone || '';

  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [dobPickerOpen, setDobPickerOpen] = useState(false);
  const [reverifyChallengeId, setReverifyChallengeId] = useState<string | null>(
    null,
  );
  const [reverifyOtp, setReverifyOtp] = useState('');
  const [reverifyBusy, setReverifyBusy] = useState(false);
  const [locationBusy, setLocationBusy] = useState(false);
  const [locationHelperNote, setLocationHelperNote] = useState<string | null>(null);
  const [radiusTrackWidth, setRadiusTrackWidth] = useState(0);
  const [pushStatusMsg, setPushStatusMsg] = useState<string | null>(null);
  const [uploadingDocs, setUploadingDocs] = useState<Record<string, boolean>>({});
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  const [docErrors, setDocErrors] = useState<Record<string, string>>({});
  const [failedDocAssets, setFailedDocAssets] = useState<
    Record<string, DraftFileAsset>
  >({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [stepSaving, setStepSaving] = useState(false);
  const [activeSheet, setActiveSheet] = useState<
    | 'gender'
    | 'city'
    | 'experience'
    | 'radius'
    | 'skills'
    | 'languages'
    | 'weekdays'
    | 'careTypes'
    | 'ageGroups'
    | 'serviceAreas'
    | null
  >(null);
  const [timeRangeOpen, setTimeRangeOpen] = useState(false);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const initialTimingsList = Array.isArray(profile?.availabilitySchedule?.timings)
    ? profile.availabilitySchedule.timings
    : typeof profile?.availabilitySchedule?.timings === 'string' &&
        profile.availabilitySchedule.timings.trim()
      ? profile.availabilitySchedule.timings
          .split(',')
          .map(s => s.trim())
          .filter(Boolean)
      : ['09:00-17:00'];

  const [draft, setDraft] = useState<PartnerRegistrationDraft>(() => ({
    currentStep: 1,
    photoUri: profile?.photoUri,
    fullName:
      pendingSignup?.fullName ||
      session?.user?.name ||
      (profile?.fullName === 'Appuge Partner' ? '' : profile?.fullName || ''),
    email: pendingSignup?.email || session?.user?.email || profile?.email || '',
    phone: activePhone,
    dateOfBirth: profile?.dateOfBirth || '',
    gender: profile?.gender || '',
    address: profile?.address || '',
    locality: profile?.locality || '',
    pincode: profile?.pincode || '',
    latitude: profile?.latitude ?? null,
    longitude: profile?.longitude ?? null,
    serviceRadiusKm: profile?.serviceRadiusKm ?? 15,
    city: profile?.city || 'Bengaluru',
    eligibilityConfirmed: profile?.eligibilityConfirmed ?? false,
    emergencyContactName: profile?.emergencyContact?.name || '',
    emergencyContactRelationship:
      profile?.emergencyContact?.relationship || 'Family',
    emergencyContactPhone: profile?.emergencyContact?.phone || '',
    skills: profile?.skills || [],
    qualifications:
      profile?.qualifications && profile.qualifications.length > 0
        ? profile.qualifications
        : profile?.skills || [],
    experienceDuration: profile?.experienceDuration || '3 – 5 years',
    experienceYears: profile?.experienceYears ?? 4,
    previousExperience: profile?.previousExperience || '',
    languages: profile?.languages || [],
    preferredCare: profile?.preferredCare || [],
    careTypes:
      profile?.careTypes && profile.careTypes.length > 0
        ? profile.careTypes
        : [],
    ageGroups: profile?.ageGroups || ['infant', 'toddler'],
    serviceAreas: profile?.serviceAreas || [],
    bio: profile?.bio || '',
    availabilityDays: profile?.availabilitySchedule?.days || [
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
      'friday',
    ],
    availabilityTimings: initialTimingsList,
    availabilitySummary:
      profile?.availabilitySchedule?.summary || 'Weekdays, daytime',
    kycFiles: {},
    informationAccuracyAccepted: Boolean(profile?.informationAccuracyAccepted),
    policeConsentAccepted: Boolean(profile?.policeConsentAccepted),
  }));

  const [localityQuery, setLocalityQuery] = useState('');
  const [additionalServices, setAdditionalServices] =
    useState<AdditionalServicesProfile>({
      cookingAssistance: { enabled: false },
      lightHousekeeping: { enabled: false },
    });
  const [errorText, setErrorText] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Restore draft progress when available
  useEffect(() => {
    if (!activePhone) {
      return;
    }
    let active = true;
    localPreferenceStorage.loadRegistrationDraft(activePhone).then(saved => {
      if (active && saved) {
        setDraft(prev => ({
          ...prev,
          ...saved,
          fullName: saved.fullName || prev.fullName,
          email: saved.email || prev.email,
        }));
      }
    });
    return () => {
      active = false;
    };
  }, [activePhone]);

  // Keep draft aligned when backend profile hydrates asynchronously from GET /api/v1/nanny/me
  useEffect(() => {
    if (!profile) {
      return;
    }
    const serverTimings = Array.isArray(profile.availabilitySchedule?.timings)
      ? profile.availabilitySchedule.timings
      : typeof profile.availabilitySchedule?.timings === 'string' &&
          profile.availabilitySchedule.timings.trim()
        ? profile.availabilitySchedule.timings
            .split(',')
            .map(s => s.trim())
            .filter(Boolean)
        : [];
    setDraft(prev => ({
      ...prev,
      photoUri: profile.photoUri || prev.photoUri,
      fullName:
        prev.fullName.trim().length > 0
          ? prev.fullName
          : profile.fullName === 'Appuge Partner'
            ? ''
            : profile.fullName || '',
      email: prev.email || profile.email || '',
      phone: prev.phone || profile.phone || activePhone,
      dateOfBirth: profile.dateOfBirth || prev.dateOfBirth || '',
      gender: profile.gender || prev.gender || '',
      address: profile.address || prev.address || '',
      locality: profile.locality || prev.locality || '',
      pincode: profile.pincode || prev.pincode || '',
      latitude: profile.latitude ?? prev.latitude ?? null,
      longitude: profile.longitude ?? prev.longitude ?? null,
      serviceRadiusKm: profile.serviceRadiusKm ?? prev.serviceRadiusKm ?? 15,
      city: profile.city || prev.city || 'Bengaluru',
      emergencyContactName:
        profile.emergencyContact?.name || prev.emergencyContactName || '',
      emergencyContactRelationship:
        profile.emergencyContact?.relationship ||
        prev.emergencyContactRelationship ||
        'Family',
      emergencyContactPhone:
        profile.emergencyContact?.phone || prev.emergencyContactPhone || '',
      eligibilityConfirmed:
        prev.eligibilityConfirmed || Boolean(profile.eligibilityConfirmed),
      experienceYears:
        typeof profile.experienceYears === 'number'
          ? profile.experienceYears
          : prev.experienceYears,
      previousExperience:
        profile.previousExperience || prev.previousExperience || '',
      qualifications:
        profile.qualifications && profile.qualifications.length > 0
          ? profile.qualifications
          : prev.qualifications && prev.qualifications.length > 0
            ? prev.qualifications
            : profile.skills || [],
      skills: prev.skills.length > 0 ? prev.skills : profile.skills || [],
      languages:
        profile.languages && profile.languages.length > 0
          ? profile.languages
          : prev.languages,
      careTypes:
        profile.careTypes && profile.careTypes.length > 0
          ? profile.careTypes
          : prev.careTypes || [],
      preferredCare:
        prev.preferredCare.length > 0
          ? prev.preferredCare
          : profile.preferredCare || [],
      ageGroups:
        profile.ageGroups && profile.ageGroups.length > 0
          ? profile.ageGroups
          : prev.ageGroups || ['infant', 'toddler'],
      serviceAreas:
        profile.serviceAreas && profile.serviceAreas.length > 0
          ? profile.serviceAreas
          : prev.serviceAreas,
      bio: profile.bio?.trim().length ? profile.bio : prev.bio,
      availabilityDays:
        profile.availabilitySchedule?.days &&
        profile.availabilitySchedule.days.length > 0
          ? profile.availabilitySchedule.days
          : prev.availabilityDays,
      availabilityTimings:
        serverTimings.length > 0 ? serverTimings : prev.availabilityTimings,
      availabilitySummary:
        profile.availabilitySchedule?.summary || prev.availabilitySummary,
    }));
  }, [profile, activePhone]);

  // Persist draft quietly on updates
  useEffect(() => {
    if (activePhone) {
      localPreferenceStorage.saveRegistrationDraft(activePhone, draft);
    }
  }, [draft, activePhone]);

  const updateField = <K extends keyof PartnerRegistrationDraft>(
    key: K,
    val: PartnerRegistrationDraft[K],
  ) => {
    setErrorText(null);
    setFieldErrors({});
    setDraft(prev => ({ ...prev, [key]: val }));
  };

  useEffect(() => {
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
  }, [draft.currentStep]);

  const toggleCanonicalCareType = (careId: string) => {
    setErrorText(null);
    setDraft(prev => {
      const current = prev.careTypes || [];
      const exists = current.includes(careId);
      return {
        ...prev,
        careTypes: exists
          ? current.filter(c => c !== careId)
          : [...current, careId],
      };
    });
  };

  const toggleAvailabilityDay = (dayId: string) => {
    setErrorText(null);
    setDraft(prev => {
      const current = prev.availabilityDays || [];
      const exists = current.includes(dayId);
      return {
        ...prev,
        availabilityDays: exists
          ? current.filter(d => d !== dayId)
          : [...current, dayId],
      };
    });
  };

  const toggleQualification = (qual: string) => {
    setErrorText(null);
    setDraft(prev => {
      const current = prev.qualifications || [];
      const exists = current.includes(qual);
      const nextQuals = exists
        ? current.filter(q => q !== qual)
        : [...current, qual];
      return {
        ...prev,
        qualifications: nextQuals,
        skills: nextQuals as NannyExperienceSkill[],
      };
    });
  };

  const toggleSkill = (skill: NannyExperienceSkill) => {
    setErrorText(null);
    setDraft(prev => {
      const exists = prev.skills.includes(skill);
      return {
        ...prev,
        skills: exists
          ? prev.skills.filter(s => s !== skill)
          : [...prev.skills, skill],
      };
    });
  };

  const toggleLanguage = (lang: string) => {
    setErrorText(null);
    setDraft(prev => {
      const exists = prev.languages.includes(lang);
      return {
        ...prev,
        languages: exists
          ? prev.languages.filter(l => l !== lang)
          : [...prev.languages, lang],
      };
    });
  };

  const toggleCareType = (care: PreferredCareType) => {
    setErrorText(null);
    setDraft(prev => {
      const exists = prev.preferredCare.includes(care);
      return {
        ...prev,
        preferredCare: exists
          ? prev.preferredCare.filter(c => c !== care)
          : [...prev.preferredCare, care],
      };
    });
  };

  const toggleLocality = (zone: string) => {
    setErrorText(null);
    setDraft(prev => {
      const exists = prev.serviceAreas.includes(zone);
      return {
        ...prev,
        serviceAreas: exists
          ? prev.serviceAreas.filter(z => z !== zone)
          : [...prev.serviceAreas, zone],
      };
    });
  };

  const filteredLocalities = useMemo(() => {
    const q = localityQuery.trim().toLowerCase();
    if (!q) {
      return SERVICE_LOCALITIES;
    }
    return SERVICE_LOCALITIES.filter(z => z.toLowerCase().includes(q));
  }, [localityQuery]);

  const applyRadiusAtLocation = (locationX: number) => {
    if (radiusTrackWidth <= 0) {
      return;
    }
    const ratio = Math.max(0, Math.min(1, locationX / radiusTrackWidth));
    const index = Math.round(ratio * (SERVICE_RADIUS_OPTIONS.length - 1));
    updateField('serviceRadiusKm', SERVICE_RADIUS_OPTIONS[index]);
  };

  const radiusPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: event =>
          applyRadiusAtLocation(event.nativeEvent.locationX),
        onPanResponderMove: event =>
          applyRadiusAtLocation(event.nativeEvent.locationX),
      }),
    [radiusTrackWidth],
  );

  const completionPct = useMemo(
    () => computeProfileCompletion(draft),
    [draft],
  );

  const toggleAgeGroup = (ageId: string) => {
    setErrorText(null);
    setDraft(prev => {
      const current = prev.ageGroups || [];
      const exists = current.includes(ageId);
      return {
        ...prev,
        ageGroups: exists ? current.filter(a => a !== ageId) : [...current, ageId],
      };
    });
  };

  const getCombinedAttachmentBytes = (
    overrideKey?: keyof NonNullable<PartnerRegistrationDraft['kycFiles']> | 'profilePhoto',
    overrideAsset?: DraftFileAsset,
  ) => {
    const assets: Array<DraftFileAsset | undefined> = [
      overrideKey === 'profilePhoto' ? overrideAsset : draft.photoAsset,
      overrideKey === 'policeVerification'
        ? overrideAsset
        : draft.kycFiles?.policeVerification,
      overrideKey === 'medicalFitness'
        ? overrideAsset
        : draft.kycFiles?.medicalFitness,
      overrideKey === 'identityProof'
        ? overrideAsset
        : draft.kycFiles?.identityProof,
      overrideKey === 'addressProof'
        ? overrideAsset
        : draft.kycFiles?.addressProof,
      overrideKey === 'experienceCertificate'
        ? overrideAsset
        : draft.kycFiles?.experienceCertificate,
    ];
    return assets.reduce((sum, item) => sum + (item?.fileSize || 0), 0);
  };

  const handlePickAndUploadLiveDoc = async (
    docType: BackendKycDocType,
    title: string,
    overrideAsset?: DraftFileAsset,
  ) => {
    if (uploadingDocs[docType]) {
      return;
    }
    setErrorText(null);
    setDocErrors(prev => {
      const next = { ...prev };
      delete next[docType];
      return next;
    });

    let assetToUpload = overrideAsset;
    if (!assetToUpload) {
      const picked = await pickWithChooser({
        title,
        imagesOnly: docType === 'profile_photo',
        useFrontCamera: docType === 'profile_photo',
      });
      if (picked.cancelled) {
        return;
      }
      if (picked.error || !picked.asset) {
        setDocErrors(prev => ({
          ...prev,
          [docType]: picked.error || 'Unable to select document.',
        }));
        return;
      }
      if (picked.asset.fileSize && picked.asset.fileSize > MAX_PER_FILE_BYTES) {
        setDocErrors(prev => ({
          ...prev,
          [docType]: `${title} exceeds the 5 MB file size limit.`,
        }));
        return;
      }
      const acceptedMimeTypes = [
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/heic',
        'application/pdf',
      ];
      const acceptedExtension =
        /\.(jpe?g|png|webp|heic|pdf)$/i.test(picked.asset.fileName || '');
      const mimeType = (picked.asset.mimeType || '').toLowerCase();
      if (
        !acceptedMimeTypes.includes(mimeType) &&
        !acceptedExtension
      ) {
        setDocErrors(prev => ({
          ...prev,
          [docType]: 'Unsupported file format. Upload JPG, PNG, WEBP, HEIC or PDF.',
        }));
        return;
      }
      assetToUpload = {
        uri: picked.asset.uri,
        fileName: picked.asset.fileName,
        mimeType: picked.asset.mimeType,
        fileSize: picked.asset.fileSize,
      };
    }

    if (hasDraftSession) {
      setUploadingDocs(prev => ({ ...prev, [docType]: true }));
      setUploadProgress(prev => ({ ...prev, [docType]: 15 }));
      try {
        await uploadWizardKycDoc(
          docType,
          {
            uri: assetToUpload.uri,
            fileName: assetToUpload.fileName,
            type: assetToUpload.mimeType,
            fileSize: assetToUpload.fileSize,
          },
          pct => setUploadProgress(prev => ({ ...prev, [docType]: pct })),
        );
        setFailedDocAssets(prev => {
          const next = { ...prev };
          delete next[docType];
          return next;
        });
      } catch (err) {
        setFailedDocAssets(prev => ({ ...prev, [docType]: assetToUpload! }));
        setDocErrors(prev => ({
          ...prev,
          [docType]:
            err instanceof Error
              ? err.message
              : `Unable to upload ${title}. Please retry.`,
        }));
      } finally {
        setUploadingDocs(prev => ({ ...prev, [docType]: false }));
      }
      return;
    }

    const legacyKeyMap: Record<
      BackendKycDocType,
      keyof NonNullable<PartnerRegistrationDraft['kycFiles']> | null
    > = {
      profile_photo: null,
      police_verification: 'policeVerification',
      medical_fitness: 'medicalFitness',
      identity_proof: 'identityProof',
      address_proof: 'addressProof',
      experience_certificate: 'experienceCertificate',
    };
    const legacyKey = legacyKeyMap[docType];
    if (docType === 'profile_photo') {
      setDraft(prev => ({
        ...prev,
        photoUri: assetToUpload!.uri,
        photoAsset: assetToUpload,
      }));
    } else if (legacyKey) {
      if (getCombinedAttachmentBytes(legacyKey, assetToUpload) > MAX_TOTAL_FILES_BYTES) {
        setDocErrors(prev => ({
          ...prev,
          [docType]: 'Total uploaded documents must be under 30 MB.',
        }));
        return;
      }
      setDraft(prev => ({
        ...prev,
        kycFiles: {
          ...prev.kycFiles,
          [legacyKey]: assetToUpload,
        },
      }));
    }
  };

  const handleUseApproximateLocation = async () => {
    setLocationHelperNote(null);
    setLocationBusy(true);
    try {
      const outcome = await requestApproximateLocationPermission();
      const matchedZone =
        LOCALITY_COORDS[draft.locality?.trim() || ''] ||
        LOCALITY_COORDS[draft.serviceAreas[0] || ''] ||
        LOCALITY_COORDS[draft.city] ||
        LOCALITY_COORDS.Bengaluru;
      setDraft(prev => ({
        ...prev,
        latitude: matchedZone.latitude,
        longitude: matchedZone.longitude,
      }));
      setLocationHelperNote(
        outcome === 'granted'
          ? `Approximate zone coordinates saved (${matchedZone.latitude.toFixed(4)}, ${matchedZone.longitude.toFixed(4)}).`
          : `Location permission declined — using approximate locality zone for ${draft.locality || draft.city}.`,
      );
    } finally {
      setLocationBusy(false);
    }
  };

  const resolveServerDoc = (docType: BackendKycDocType) => {
    const docs = profile?.kycDocuments;
    switch (docType) {
      case 'profile_photo':
        return docs?.profilePhoto ?? null;
      case 'police_verification':
        return docs?.policeVerification ?? null;
      case 'medical_fitness':
        return docs?.medicalFitness ?? null;
      case 'identity_proof':
        return docs?.identityProof ?? null;
      case 'address_proof':
        return docs?.addressProof ?? null;
      case 'experience_certificate':
        return docs?.experienceCertificate ?? null;
    }
  };

  const resolveLocalDraftDoc = (
    docType: BackendKycDocType,
  ): DraftFileAsset | null => {
    switch (docType) {
      case 'profile_photo':
        return (
          draft.photoAsset ??
          (draft.photoUri
            ? { uri: draft.photoUri, fileName: 'Profile Photo', mimeType: 'image/jpeg' }
            : null)
        );
      case 'police_verification':
        return draft.kycFiles?.policeVerification ?? null;
      case 'medical_fitness':
        return draft.kycFiles?.medicalFitness ?? null;
      case 'identity_proof':
        return draft.kycFiles?.identityProof ?? null;
      case 'address_proof':
        return draft.kycFiles?.addressProof ?? null;
      case 'experience_certificate':
        return draft.kycFiles?.experienceCertificate ?? null;
    }
  };

  const hasAllRequiredServerDocs = Boolean(
    profile?.kycDocuments?.profilePhoto &&
      profile?.kycDocuments?.policeVerification &&
      profile?.kycDocuments?.medicalFitness &&
      profile?.kycDocuments?.identityProof &&
      profile?.kycDocuments?.addressProof,
  );

  const missingSubmissionRequirements = useMemo(() => {
    const missing: string[] = [];
    if (!draft.fullName.trim()) missing.push('Full name');
    if (validateEmailFormat(draft.email || '')) missing.push('Valid email');
    if (!normalizePhoneE164(activePhone)) missing.push('Phone number');
    if (!draft.dateOfBirth?.trim()) missing.push('Date of birth');
    if (!draft.gender?.trim()) missing.push('Gender');
    if (!draft.city.trim()) missing.push('City');
    if (!draft.locality?.trim() && draft.serviceAreas.length === 0) missing.push('Locality');
    if (!draft.pincode || !/^\d{6}$/.test(draft.pincode.trim())) missing.push('6-digit PIN code');
    if (!draft.emergencyContactName?.trim() || !draft.emergencyContactPhone?.trim()) {
      missing.push('Emergency contact');
    }
    if (!draft.previousExperience?.trim() && hasDraftSession) {
      missing.push('Previous experience');
    }
    if ((draft.qualifications?.length || draft.skills.length) === 0) missing.push('Qualifications/skills');
    if (draft.languages.length === 0) missing.push('Languages');
    const resolvedCare =
      draft.careTypes && draft.careTypes.length > 0
        ? draft.careTypes
        : draft.preferredCare;
    if (resolvedCare.length === 0) missing.push('Care types');
    if (!draft.ageGroups || draft.ageGroups.length === 0) missing.push('Age groups');
    if (draft.serviceAreas.length === 0) missing.push('Service areas');
    if (draft.bio.trim().length < 20) missing.push('Care bio (20+ chars)');

    if (hasDraftSession) {
      if (!profile?.kycDocuments?.profilePhoto) missing.push('Profile photo upload');
      if (!profile?.kycDocuments?.policeVerification) missing.push('Police verification upload');
      if (!profile?.kycDocuments?.medicalFitness) missing.push('Medical fitness upload');
      if (!profile?.kycDocuments?.identityProof) missing.push('Identity proof upload');
      if (!profile?.kycDocuments?.addressProof) missing.push('Address proof upload');
    }
    return missing;
  }, [draft, activePhone, hasDraftSession, profile?.kycDocuments]);

  const validateCurrentStep = (): string | null => {
    const nextFieldErrs: Record<string, string> = {};
    switch (draft.currentStep) {
      case 1:
        if (draft.fullName.trim().length < 2) {
          nextFieldErrs.fullName = 'Enter your full name.';
        }
        const phoneDigits = (draft.phone || activePhone).replace(/\D/g, '');
        const phoneText = (draft.phone || activePhone).trim();
        if (
          !(
            phoneDigits.length === 10 ||
            /^\+[1-9]\d{7,14}$/.test(phoneText)
          )
        ) {
          nextFieldErrs.phone = 'Enter a 10-digit phone number or E.164 number.';
        }
        const emailIssue = validateEmailFormat(draft.email || '');
        if (emailIssue) {
          nextFieldErrs.email = emailIssue;
        }
        if (!draft.dateOfBirth?.trim()) {
          nextFieldErrs.dateOfBirth = 'Select your date of birth.';
        }
        if (!draft.gender?.trim()) {
          nextFieldErrs.gender = 'Select gender (or Prefer not to say).';
        }
        if (!draft.city.trim()) {
          nextFieldErrs.city = 'Select your city.';
        }
        if (!draft.locality?.trim()) {
          nextFieldErrs.locality = 'Enter your residential locality.';
        }
        if (!draft.address?.trim() || draft.address.trim().length < 4) {
          nextFieldErrs.address = 'Enter your residential address.';
        }
        if (hasDraftSession && (!draft.pincode?.trim() || !/^\d{6}$/.test(draft.pincode.trim()))) {
          nextFieldErrs.pincode = 'Enter a valid 6-digit PIN code.';
        } else if (draft.pincode?.trim() && !/^\d{6}$/.test(draft.pincode.trim())) {
          nextFieldErrs.pincode = 'Enter a valid 6-digit PIN code.';
        }
        if (
          !draft.emergencyContactName?.trim() ||
          draft.emergencyContactPhone?.replace(/\D/g, '').length! < 10
        ) {
          nextFieldErrs.emergencyContact = 'Enter emergency contact name and 10-digit phone.';
        }
        if (!draft.eligibilityConfirmed) {
          nextFieldErrs.eligibilityConfirmed = 'Confirm age & work eligibility to continue.';
        }
        if (Object.keys(nextFieldErrs).length > 0) {
          setFieldErrors(nextFieldErrs);
          return Object.values(nextFieldErrs)[0];
        }
        return null;
      case 2:
        if (hasDraftSession && (!draft.previousExperience?.trim() || draft.previousExperience.trim().length < 10)) {
          return 'Describe your previous childcare experience (at least 10 characters).';
        }
        if ((draft.qualifications?.length || draft.skills.length) === 0) {
          return 'Select at least one qualification or childcare skill.';
        }
        return null;
      case 3:
        if (draft.languages.length === 0) {
          return 'Select at least one spoken language.';
        }
        if (hasDraftSession && (!draft.availabilityDays || draft.availabilityDays.length === 0)) {
          return 'Select at least one available weekday.';
        }
        return null;
      case 4: {
        const selectedCare =
          draft.careTypes && draft.careTypes.length > 0
            ? draft.careTypes
            : draft.preferredCare;
        if (selectedCare.length === 0) {
          return 'Select at least one care type.';
        }
        if (!draft.ageGroups || draft.ageGroups.length === 0) {
          return 'Select at least one age group you care for.';
        }
        return null;
      }
      case 5:
        if (draft.serviceAreas.length === 0) {
          return 'Select at least one neighbourhood you serve.';
        }
        if (draft.bio.trim().length < 20) {
          return 'Write a brief introduction (minimum 20 characters).';
        }
        return null;
      case 6:
        if (hasDraftSession && !hasAllRequiredServerDocs) {
          return 'Upload all 5 required documents (Profile Photo, Police Verification, Medical Fitness, Identity Proof, Address Proof) to continue.';
        }
        if (isNewRegistrationFlow) {
          if (!draft.photoAsset?.uri && !draft.photoUri) {
            return 'Please add your Profile Photo.';
          }
          if (!draft.kycFiles?.policeVerification?.uri) {
            return 'Please attach your Police Verification certificate.';
          }
          if (!draft.kycFiles?.medicalFitness?.uri) {
            return 'Please attach your Medical Fitness certificate.';
          }
          if (!draft.kycFiles?.identityProof?.uri) {
            return 'Please attach your Identity Proof document.';
          }
          if (!draft.kycFiles?.addressProof?.uri) {
            return 'Please attach your Address Proof document.';
          }
        }
        return null;
      default:
        return null;
    }
  };

  const buildPayloadForStep = (step: ProfileCreationStep) => {
    const matchedZone =
      LOCALITY_COORDS[draft.locality?.trim() || ''] ||
      LOCALITY_COORDS[draft.serviceAreas[0] || ''];
    const resolvedLat =
      typeof draft.latitude === 'number' && typeof draft.longitude === 'number'
        ? draft.latitude
        : matchedZone?.latitude;
    const resolvedLng =
      typeof draft.latitude === 'number' && typeof draft.longitude === 'number'
        ? draft.longitude
        : matchedZone?.longitude;

    switch (step) {
      case 1:
        return {
          fullName: draft.fullName.trim(),
          email: (draft.email || session?.user?.email || '').trim(),
          phone: normalizePhoneE164(activePhone),
          ...(draft.alternatePhone?.trim()
            ? { alternatePhone: draft.alternatePhone.trim() }
            : {}),
          dateOfBirth:
            parseDobToIso(draft.dateOfBirth || '') || draft.dateOfBirth?.trim(),
          gender: draft.gender || 'Prefer not to say',
          emergencyContact: {
            name: draft.emergencyContactName!.trim(),
            relationship: draft.emergencyContactRelationship?.trim() || 'Family',
            phone: normalizePhoneE164(draft.emergencyContactPhone!),
          },
          city: draft.city.trim(),
          locality: (draft.locality || draft.city).trim(),
          ...(draft.address?.trim() ? { address: draft.address.trim() } : {}),
          pincode: draft.pincode!.trim(),
          ...(typeof resolvedLat === 'number' && typeof resolvedLng === 'number'
            ? { latitude: resolvedLat, longitude: resolvedLng }
            : {}),
          serviceRadiusKm: draft.serviceRadiusKm ?? 15,
        };
      case 2:
        return {
          experienceYears: draft.experienceYears,
          yearsOfExperience:
            EXPERIENCE_DURATION_OPTIONS.find(
              o => o.bucket === draft.experienceDuration,
            )?.shortLabel || '1 – 2 years',
          previousExperience: draft.previousExperience?.trim() || '',
          qualifications:
            draft.qualifications && draft.qualifications.length > 0
              ? draft.qualifications
              : draft.skills,
        };
      case 3:
        return {
          languages: draft.languages,
          preferredLanguage:
            draft.preferredLanguage || draft.languages[0] || 'English',
          availabilitySchedule: {
            days:
              draft.availabilityDays && draft.availabilityDays.length > 0
                ? draft.availabilityDays
                : ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
            timings:
              draft.availabilityTimings && draft.availabilityTimings.length > 0
                ? draft.availabilityTimings
                : ['09:00-17:00'],
            summary: draft.availabilitySummary?.trim() || 'Weekdays, daytime',
          },
        };
      case 4: {
        const canonicalCare = Array.from(
          new Set(
            [
              ...(draft.careTypes || []),
              ...draft.preferredCare
                .map(c => CARE_TYPE_BACKEND_MAP[c])
                .filter((v): v is string => Boolean(v)),
            ].filter(Boolean),
          ),
        );
        return {
          careTypes: canonicalCare.length > 0 ? canonicalCare : ['infant'],
          ageGroups: (draft.ageGroups || ['infant', 'toddler']).map(a =>
            a.toLowerCase(),
          ),
          ...(draft.preferredWorkType
            ? { preferredWorkType: draft.preferredWorkType }
            : {}),
          ...(draft.workArrangements && draft.workArrangements.length > 0
            ? { workArrangements: draft.workArrangements }
            : {}),
          ...(draft.pricingPreferences
            ? { pricingPreferences: draft.pricingPreferences }
            : {}),
        };
      }
      case 5:
        return {
          serviceAreas: draft.serviceAreas,
          serviceRadiusKm: draft.serviceRadiusKm ?? 15,
          bio: draft.bio.trim(),
          ...(typeof resolvedLat === 'number' && typeof resolvedLng === 'number'
            ? { latitude: resolvedLat, longitude: resolvedLng }
            : {}),
        };
      default:
        return {};
    }
  };

  const handleNext = async () => {
    if (stepSaving || submitting) {
      return;
    }
    setErrorText(null);
    setFieldErrors({});
    const issue = validateCurrentStep();
    if (issue) {
      setErrorText(issue);
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 60);
      return;
    }

    if (hasDraftSession && draft.currentStep <= 5) {
      setStepSaving(true);
      try {
        await saveWizardStep(buildPayloadForStep(draft.currentStep));
      } catch (err) {
        if (err instanceof PartnerApiError && err.fieldErrors) {
          setFieldErrors(err.fieldErrors);
        }
        setErrorText(
          err instanceof Error
            ? err.message
            : 'Unable to save this step. Please check your entries and retry.',
        );
        return;
      } finally {
        setStepSaving(false);
      }
    }

    if (draft.currentStep < TOTAL_STEPS) {
      updateField(
        'currentStep',
        (draft.currentStep + 1) as ProfileCreationStep,
      );
    }
  };

  const handleBack = async () => {
    setErrorText(null);
    if (draft.currentStep > 1) {
      updateField(
        'currentStep',
        (draft.currentStep - 1) as ProfileCreationStep,
      );
    } else if (isNewRegistrationFlow) {
      await cancelPendingSignup();
    } else {
      await handleSaveForLater();
    }
  };

  const handleSaveForLater = async () => {
    setSubmitting(true);
    try {
      if (hasDraftSession && draft.currentStep <= 5) {
        try {
          await saveWizardStep(buildPayloadForStep(draft.currentStep));
        } catch {
          // Best-effort sync before saving local step progress
        }
      }
      await saveProfileDraft(draft);
    } catch (err) {
      setErrorText(
        err instanceof Error
          ? err.message
          : 'Unable to save draft right now.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isPhoneTokenExpired = useMemo(() => {
    if (!pendingSignup?.phoneVerifiedAtIso) {
      return false;
    }
    const ts = new Date(pendingSignup.phoneVerifiedAtIso).getTime();
    return Number.isFinite(ts) && Date.now() - ts > 29 * 60 * 1000;
  }, [pendingSignup?.phoneVerifiedAtIso]);

  const handleStartPhoneReverify = async () => {
    if (!pendingSignup?.phone || reverifyBusy) {
      return;
    }
    setErrorText(null);
    setReverifyBusy(true);
    try {
      const res = await requestOtp(pendingSignup.phone, 'register');
      setReverifyChallengeId(res.challengeId);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'Unable to send verification OTP.',
      );
    } finally {
      setReverifyBusy(false);
    }
  };

  const handleConfirmPhoneReverify = async () => {
    if (!reverifyChallengeId || reverifyOtp.trim().length !== 6 || reverifyBusy) {
      setErrorText('Enter the 6-digit verification code.');
      return;
    }
    setErrorText(null);
    setReverifyBusy(true);
    try {
      await reverifySignupPhoneOtp(reverifyOtp.trim(), reverifyChallengeId);
      setReverifyChallengeId(null);
      setReverifyOtp('');
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'Invalid verification OTP.',
      );
    } finally {
      setReverifyBusy(false);
    }
  };

  const handleSubmitProfile = async () => {
    if (submitting) {
      return;
    }
    setErrorText(null);
    if (!draft.informationAccuracyAccepted || !draft.policeConsentAccepted) {
      setErrorText(
        'Please confirm both information accuracy and police verification consent.',
      );
      return;
    }
    if (hasDraftSession) {
      if (missingSubmissionRequirements.length > 0) {
        setErrorText(
          `Complete these items before submitting: ${missingSubmissionRequirements.slice(0, 4).join(', ')}.`,
        );
        return;
      }
      if (!draft.informationAccuracyAccepted || !draft.policeConsentAccepted) {
        setErrorText(
          'Please confirm both information accuracy and police verification consent.',
        );
        return;
      }
      setSubmitting(true);
      try {
        await submitNannyApplication({
          informationAccuracyAccepted: true,
          policeConsentAccepted: true,
        });
      } catch (err) {
        setErrorText(
          err instanceof Error ? err.message : 'Unable to submit application right now.',
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      if (isNewRegistrationFlow) {
        const mappedCareTypes = Array.from(
          new Set(
            draft.preferredCare
              .map(c => CARE_TYPE_BACKEND_MAP[c])
              .filter((v): v is string => Boolean(v)),
          ),
        );
        const profilePhotoAsset = draft.photoAsset || (
          draft.photoUri
            ? { uri: draft.photoUri, fileName: 'profile_photo.jpg', mimeType: 'image/jpeg' }
            : undefined
        );
        await submitFullRegistration({
          fullName: draft.fullName.trim(),
          email: draft.email?.trim() || pendingSignup?.email,
          address:
            draft.address?.trim() ||
            [draft.locality?.trim() || draft.serviceAreas[0], draft.city]
              .filter(Boolean)
              .join(', '),
          city: draft.city,
          locality: draft.locality?.trim() || draft.serviceAreas[0] || undefined,
          pincode: draft.pincode?.trim() || undefined,
          dateOfBirth: parseDobToIso(draft.dateOfBirth || '') || draft.dateOfBirth || undefined,
          preferredLanguage: draft.languages[0],
          emergencyContact:
            draft.emergencyContactName?.trim() || draft.emergencyContactPhone?.trim()
              ? {
                  name: draft.emergencyContactName?.trim() || 'Emergency Contact',
                  relation: draft.emergencyContactRelationship?.trim() || 'Family',
                  phone: draft.emergencyContactPhone?.trim() || activePhone,
                }
              : undefined,
          experienceYears: draft.experienceYears,
          bio: draft.bio.trim(),
          careTypes: mappedCareTypes.length > 0 ? mappedCareTypes : ['infant'],
          ageGroups:
            draft.ageGroups && draft.ageGroups.length > 0
              ? draft.ageGroups
              : ['infant', 'toddler'],
          languages: draft.languages,
          qualifications: draft.skills,
          serviceAreas: draft.serviceAreas,
          informationAccuracyAccepted: draft.informationAccuracyAccepted ?? true,
          policeConsentAccepted: draft.policeConsentAccepted ?? true,
          files: {
            ...(profilePhotoAsset
              ? {
                  profilePhoto: {
                    uri: profilePhotoAsset.uri,
                    fileName: profilePhotoAsset.fileName,
                    type: profilePhotoAsset.mimeType,
                    fileSize: profilePhotoAsset.fileSize,
                  },
                }
              : {}),
            ...(draft.kycFiles?.policeVerification
              ? {
                  policeVerification: {
                    uri: draft.kycFiles.policeVerification.uri,
                    fileName: draft.kycFiles.policeVerification.fileName,
                    type: draft.kycFiles.policeVerification.mimeType,
                    fileSize: draft.kycFiles.policeVerification.fileSize,
                  },
                }
              : {}),
            ...(draft.kycFiles?.medicalFitness
              ? {
                  medicalFitness: {
                    uri: draft.kycFiles.medicalFitness.uri,
                    fileName: draft.kycFiles.medicalFitness.fileName,
                    type: draft.kycFiles.medicalFitness.mimeType,
                    fileSize: draft.kycFiles.medicalFitness.fileSize,
                  },
                }
              : {}),
            ...(draft.kycFiles?.identityProof
              ? {
                  identityProof: {
                    uri: draft.kycFiles.identityProof.uri,
                    fileName: draft.kycFiles.identityProof.fileName,
                    type: draft.kycFiles.identityProof.mimeType,
                    fileSize: draft.kycFiles.identityProof.fileSize,
                  },
                }
              : {}),
            ...(draft.kycFiles?.addressProof
              ? {
                  addressProof: {
                    uri: draft.kycFiles.addressProof.uri,
                    fileName: draft.kycFiles.addressProof.fileName,
                    type: draft.kycFiles.addressProof.mimeType,
                    fileSize: draft.kycFiles.addressProof.fileSize,
                  },
                }
              : {}),
            ...(draft.kycFiles?.experienceCertificate
              ? {
                  experienceCertificate: {
                    uri: draft.kycFiles.experienceCertificate.uri,
                    fileName: draft.kycFiles.experienceCertificate.fileName,
                    type: draft.kycFiles.experienceCertificate.mimeType,
                    fileSize: draft.kycFiles.experienceCertificate.fileSize,
                  },
                }
              : {}),
          },
        });
      } else {
        await submitProfile(draft);
      }
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'Unable to submit profile right now.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="dark-content" />

      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={
            draft.currentStep > 1
              ? handleBack
              : hasDraftSession
                ? () => {
                    void signOut();
                  }
                : handleBack
          }
          style={styles.topBtn}
          accessibilityRole="button"
          accessibilityLabel={
            draft.currentStep > 1
              ? 'Previous step'
              : hasDraftSession
                ? 'Sign out'
                : 'Exit to Home'
          }>
          <ArrowLeft size={19} color={Colors.forestDeep} />
          <Text style={styles.topBtnText}>
            {draft.currentStep > 1
              ? 'Back'
              : hasDraftSession
                ? 'Sign Out'
                : 'Save'}
          </Text>
        </TouchableOpacity>

        <View style={styles.topBrandBadge}>
          <Image
            source={require('../../assets/appuge-logo.jpg')}
            style={styles.topBrandLogo}
            resizeMode="contain"
          />
        </View>

        <View style={styles.topBarSpacer} />
      </View>

      <View style={styles.progressHeader}>
        <ProgressIndicator
          currentStep={Math.min(draft.currentStep, TOTAL_STEPS)}
          totalSteps={TOTAL_STEPS}
          stepTitle={STEP_LABELS[Math.min(draft.currentStep, TOTAL_STEPS)]}
        />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}>
          <GentleEntrance key={draft.currentStep} style={styles.stepSection}>
            {/* STEP 1: PERSONAL PROFILE */}
            {draft.currentStep === 1 && (
              <>
                <Text style={Typography.heroTitle}>Let's get to know you.</Text>
                <Text style={Typography.body}>
                  Start with the details that introduce you to the Appuge family.
                </Text>

                <View style={styles.photoCard}>
                  <View style={styles.avatarCircle}>
                    {(() => {
                      const resolvedPhoto =
                        typeof resolveAuthorizedImageSource === 'function'
                          ? resolveAuthorizedImageSource(
                              draft.photoUri,
                              session?.accessToken,
                            )
                          : draft.photoUri && draft.photoUri !== 'portrait-attached'
                            ? { uri: draft.photoUri }
                            : undefined;
                      if (resolvedPhoto) {
                        return (
                          <Image
                            source={resolvedPhoto}
                            style={styles.avatarImage}
                            accessibilityLabel="Profile photo"
                          />
                        );
                      }
                      return (
                        <Text style={styles.avatarInitials}>
                          {getInitials(draft.fullName || 'AP')}
                        </Text>
                      );
                    })()}
                  </View>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={Typography.bodyStrong}>
                      {photoUploading
                        ? 'Uploading photo...'
                        : draft.photoUri
                          ? 'Profile photo added'
                          : 'Profile photo'}
                    </Text>
                    <View style={styles.photoActionsRow}>
                      <TouchableOpacity
                        style={styles.photoPillBtn}
                        disabled={photoUploading}
                        onPress={async () => {
                          setPhotoError(null);
                          try {
                            const result = await pickWithChooser({
                              title: 'Upload Profile Photo',
                              imagesOnly: true,
                              useFrontCamera: true,
                            });
                            if (result.cancelled) {
                              return;
                            }
                            if (result.error || !result.asset) {
                              setPhotoError(
                                result.error || 'Unable to select photo.',
                              );
                              return;
                            }
                            const asset = result.asset;
                            if (asset.fileSize && asset.fileSize > MAX_PER_FILE_BYTES) {
                              setPhotoError('Profile photo exceeds the 5 MB limit.');
                              return;
                            }
                            const nextPhotoAsset: DraftFileAsset = {
                              uri: asset.uri,
                              fileName: asset.fileName,
                              mimeType: asset.mimeType,
                              fileSize: asset.fileSize,
                            };

                            const previousUri = draft.photoUri;
                            if (hasDraftSession) {
                              updateField('photoUri', asset.uri);
                              setPhotoUploading(true);
                              try {
                                await uploadWizardKycDoc('profile_photo', {
                                  uri: asset.uri,
                                  type: asset.mimeType,
                                  fileName: asset.fileName,
                                  fileSize: asset.fileSize,
                                });
                              } catch (uploadErr) {
                                updateField('photoUri', previousUri);
                                setPhotoError(
                                  uploadErr instanceof Error
                                    ? uploadErr.message
                                    : 'Failed to upload photo. Please try again.',
                                );
                              } finally {
                                setPhotoUploading(false);
                              }
                            } else if (isNewRegistrationFlow) {
                              setDraft(prev => ({
                                ...prev,
                                photoUri: asset.uri,
                                photoAsset: nextPhotoAsset,
                              }));
                            } else {
                              updateField('photoUri', asset.uri);
                              setPhotoUploading(true);
                              try {
                                const uploadedUrl = await uploadProfilePhoto({
                                  uri: asset.uri,
                                  type: asset.mimeType,
                                  fileName: asset.fileName,
                                });
                                updateField('photoUri', uploadedUrl);
                              } catch (uploadErr) {
                                updateField('photoUri', previousUri);
                                setPhotoError(
                                  uploadErr instanceof Error
                                    ? uploadErr.message
                                    : 'Failed to upload photo. Please try again.',
                                );
                              } finally {
                                setPhotoUploading(false);
                              }
                            }
                          } catch {
                            setPhotoError('Unable to select photo.');
                          }
                        }}
                        accessibilityRole="button">
                        {photoUploading ? (
                          <ActivityIndicator
                            size="small"
                            color={Colors.forestDeep}
                          />
                        ) : (
                          <Camera size={16} color={Colors.inkInverse} />
                        )}
                        <Text style={styles.photoPillText}>
                          {draft.photoUri ? 'Change photo' : 'Add photo'}
                        </Text>
                      </TouchableOpacity>
                      {draft.photoUri && !photoUploading ? (
                        <TouchableOpacity
                          style={styles.removePhotoBtn}
                          onPress={() => {
                            setPhotoError(null);
                            updateField('photoUri', undefined);
                          }}
                          accessibilityRole="button"
                          accessibilityLabel="Remove photo">
                          <Trash2 size={14} color={Colors.error} />
                          <Text style={styles.removePhotoText}>Remove</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                    {photoError ? (
                      <Text style={styles.photoErrorText}>{photoError}</Text>
                    ) : null}
                  </View>
                </View>

                <AtelierTextInput
                  label="FULL NAME *"
                  value={draft.fullName}
                  onChangeText={t => updateField('fullName', t)}
                  placeholder="Enter your full name"
                  error={fieldErrors.fullName}
                  testID="reg-fullname"
                />

                <AtelierTextInput
                  label="EMAIL ADDRESS *"
                  value={draft.email || ''}
                  onChangeText={t => updateField('email', t)}
                  placeholder="you@example.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  error={fieldErrors.email}
                  testID="reg-email"
                />

                <View style={styles.readonlyField}>
                  <Text style={Typography.label}>CONTACT NUMBER (VERIFIED)</Text>
                  <Text style={Typography.bodyStrong}>
                    {normalizePhoneE164(activePhone) || activePhone || '+91'}
                  </Text>
                </View>

                <AtelierTextInput
                  label="ALTERNATE PHONE (OPTIONAL)"
                  value={draft.alternatePhone || ''}
                  onChangeText={t =>
                    updateField('alternatePhone', t.replace(/\D/g, '').slice(0, 10))
                  }
                  placeholder="Optional family contact"
                  keyboardType="phone-pad"
                  maxLength={10}
                  testID="reg-alternate-phone"
                />

                <View style={styles.fieldGroup}>
                  <Text style={Typography.label}>DATE OF BIRTH *</Text>
                  <TouchableOpacity
                    style={[
                      styles.dobFieldCard,
                      Boolean(fieldErrors.dateOfBirth) && {
                        borderColor: Colors.error,
                      },
                    ]}
                    onPress={() => setDobPickerOpen(true)}
                    activeOpacity={0.82}
                    accessibilityRole="button"
                    testID="reg-dob-btn">
                    <View style={styles.dobIconCircle}>
                      <Calendar size={18} color={Colors.forestDeep} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        style={
                          draft.dateOfBirth
                            ? Typography.bodyStrong
                            : [Typography.body, { color: Colors.inkMuted }]
                        }>
                        {draft.dateOfBirth
                          ? formatDateDDMMYYYY(draft.dateOfBirth)
                          : 'Select DD/MM/YYYY'}
                      </Text>
                      <Text style={Typography.caption}>
                        {draft.dateOfBirth &&
                        calculateAgeFromDob(
                          formatDateDDMMYYYY(draft.dateOfBirth),
                        ) !== null
                          ? `Age ${calculateAgeFromDob(
                              formatDateDDMMYYYY(draft.dateOfBirth),
                            )} years`
                          : 'Must be 18–65 years'}
                      </Text>
                    </View>
                    {draft.dateOfBirth ? (
                      <TouchableOpacity
                        onPress={() => updateField('dateOfBirth', '')}
                        hitSlop={10}
                        style={styles.dobClearBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Clear date of birth">
                        <X size={15} color={Colors.inkSecondary} />
                      </TouchableOpacity>
                    ) : (
                      <Text style={styles.editSectionLink}>Select</Text>
                    )}
                  </TouchableOpacity>
                  {fieldErrors.dateOfBirth ? (
                    <Text style={styles.fieldErrorText}>{fieldErrors.dateOfBirth}</Text>
                  ) : null}
                </View>

                <InlineDropdown
                  label="GENDER *"
                  placeholder="Select gender"
                  options={GENDER_OPTIONS.map(g => ({ value: g, label: g }))}
                  selectedValue={draft.gender || null}
                  expanded={activeSheet === 'gender'}
                  onToggle={() =>
                    setActiveSheet(p => (p === 'gender' ? null : 'gender'))
                  }
                  onClose={() => setActiveSheet(null)}
                  onSelect={val => updateField('gender', val)}
                  error={fieldErrors.gender}
                  testID="reg-gender-dropdown"
                />

                <InlineDropdown
                  label="CITY *"
                  placeholder="Select city"
                  searchable
                  options={PARTNER_CITIES.map(c => ({ value: c, label: c }))}
                  selectedValue={draft.city}
                  expanded={activeSheet === 'city'}
                  onToggle={() =>
                    setActiveSheet(p => (p === 'city' ? null : 'city'))
                  }
                  onClose={() => setActiveSheet(null)}
                  onSelect={val => updateField('city', val)}
                  testID="reg-city-dropdown"
                />

                <AtelierTextInput
                  label="LOCALITY / NEIGHBOURHOOD *"
                  value={draft.locality || ''}
                  onChangeText={t => updateField('locality', t)}
                  placeholder="e.g. JP Nagar, Indiranagar"
                  error={fieldErrors.locality}
                  testID="reg-locality"
                />

                <AtelierTextInput
                  label="RESIDENTIAL ADDRESS"
                  value={draft.address || ''}
                  onChangeText={t => updateField('address', t)}
                  placeholder="House no., street, landmark"
                  error={fieldErrors.address}
                  testID="reg-address"
                />

                <AtelierTextInput
                  label="PIN CODE *"
                  value={draft.pincode || ''}
                  onChangeText={t =>
                    updateField('pincode', t.replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="6-digit PIN code (e.g. 560078)"
                  keyboardType="number-pad"
                  maxLength={6}
                  error={fieldErrors.pincode}
                  testID="reg-pincode"
                />

                <View style={styles.locationCard}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={Typography.bodyStrong}>Approximate Service Zone</Text>
                    <Text style={Typography.caption}>
                      Used only to show families how far you travel. Exact address stays private; choosing a locality works if you deny GPS.
                    </Text>
                    {locationHelperNote ? (
                      <Text style={[Typography.captionStrong, { color: Colors.forestDeep }]}>
                        {locationHelperNote}
                      </Text>
                    ) : null}
                  </View>
                  <AtelierButton
                    label={locationBusy ? 'Saving Zone...' : 'Set Zone Location'}
                    variant="secondary"
                    onPress={handleUseApproximateLocation}
                    loading={locationBusy}
                    testID="reg-location-btn"
                  />
                </View>

                <AtelierTextInput
                  label="EMERGENCY CONTACT NAME *"
                  value={draft.emergencyContactName || ''}
                  onChangeText={t => updateField('emergencyContactName', t)}
                  placeholder="Relative or family contact"
                  testID="reg-emergency-name"
                />

                <AtelierTextInput
                  label="EMERGENCY CONTACT RELATIONSHIP *"
                  value={draft.emergencyContactRelationship || ''}
                  onChangeText={t =>
                    updateField('emergencyContactRelationship', t)
                  }
                  placeholder="e.g. Sibling, Spouse, Parent"
                  testID="reg-emergency-relation"
                />

                <AtelierTextInput
                  label="EMERGENCY CONTACT PHONE *"
                  value={draft.emergencyContactPhone || ''}
                  onChangeText={t => updateField('emergencyContactPhone', t)}
                  placeholder="+91 98XXXXXXXX"
                  keyboardType="phone-pad"
                  error={fieldErrors.emergencyContact}
                  testID="reg-emergency-phone"
                />

                <View style={styles.switchCard}>
                  <Text style={[Typography.body, { flex: 1 }]}>
                    I am 21+ years old and legally eligible to work in India
                  </Text>
                  <Switch
                    value={draft.eligibilityConfirmed}
                    onValueChange={v => updateField('eligibilityConfirmed', v)}
                    trackColor={{ false: Colors.border, true: Colors.sage }}
                    thumbColor={Colors.ivory}
                    testID="reg-eligibility-switch"
                  />
                </View>
              </>
            )}

            {/* STEP 2: YOUR CARE EXPERIENCE */}
            {draft.currentStep === 2 && (
              <>
                <Text style={Typography.heroTitle}>Your experience matters.</Text>
                <Text style={Typography.body}>
                  Tell us about your childcare experience and the skills you bring.
                </Text>

                <InlineDropdown
                  label="YEARS OF EXPERIENCE *"
                  placeholder="Select years of experience"
                  options={EXPERIENCE_DURATION_OPTIONS.map(o => ({
                    value: o.bucket,
                    label: o.shortLabel,
                  }))}
                  selectedValue={draft.experienceDuration}
                  expanded={activeSheet === 'experience'}
                  onToggle={() =>
                    setActiveSheet(p =>
                      p === 'experience' ? null : 'experience',
                    )
                  }
                  onClose={() => setActiveSheet(null)}
                  onSelect={val => {
                    const matched = EXPERIENCE_DURATION_OPTIONS.find(
                      o => o.bucket === val,
                    );
                    updateField(
                      'experienceDuration',
                      val as typeof draft.experienceDuration,
                    );
                    if (matched) {
                      updateField('experienceYears', matched.yearsValue);
                    }
                  }}
                  testID="reg-experience-dropdown"
                />

                <AtelierTextInput
                  label="PREVIOUS CHILDCARE EXPERIENCE *"
                  value={draft.previousExperience || ''}
                  onChangeText={t => updateField('previousExperience', t)}
                  placeholder="Describe your infant, newborn, or postnatal childcare work..."
                  multiline
                  maxLength={500}
                  testID="reg-prev-exp"
                />

                <InlineDropdown
                  label="QUALIFICATIONS & CARE SKILLS *"
                  multiple
                  searchable
                  placeholder="Select qualifications & skills"
                  options={Array.from(
                    new Set([
                      'First aid',
                      'CPR certified',
                      ...EXPERIENCE_SKILL_OPTIONS,
                    ]),
                  ).map(q => ({ value: q, label: q }))}
                  selectedValues={
                    draft.qualifications && draft.qualifications.length > 0
                      ? draft.qualifications
                      : draft.skills
                  }
                  expanded={activeSheet === 'skills'}
                  onToggle={() =>
                    setActiveSheet(p => (p === 'skills' ? null : 'skills'))
                  }
                  onClose={() => setActiveSheet(null)}
                  onChangeValues={vals => {
                    updateField('qualifications', vals);
                    updateField('skills', vals as NannyExperienceSkill[]);
                  }}
                  testID="reg-skills-multiselect"
                />
              </>
            )}

            {/* STEP 3: LANGUAGES & AVAILABILITY SCHEDULE */}
            {draft.currentStep === 3 && (
              <Step3LanguagesAvailabilityView
                languages={draft.languages}
                availabilityDays={draft.availabilityDays || []}
                availabilityTimings={draft.availabilityTimings || []}
                availabilitySummary={draft.availabilitySummary || ''}
                onToggleLanguage={lang => toggleLanguage(lang)}
                onToggleDay={dayId => {
                  const curr = draft.availabilityDays || [];
                  const nextDays = curr.includes(dayId)
                    ? curr.filter(d => d !== dayId)
                    : [...curr, dayId];
                  updateField('availabilityDays', nextDays);
                  updateField(
                    'availabilitySummary',
                    buildAutoAvailabilitySummary(
                      nextDays,
                      draft.availabilityTimings || [],
                    ),
                  );
                }}
                onOpenTimePicker={() => setTimeRangeOpen(true)}
                onClearLanguages={() => updateField('languages', [])}
                onClearDays={() => {
                  updateField('availabilityDays', []);
                  updateField('availabilitySummary', buildAutoAvailabilitySummary([], draft.availabilityTimings || []));
                }}
              />
            )}

            {/* STEP 4: PREFERRED CARE */}
            {draft.currentStep === 4 && (
              <>
                <Text style={Typography.heroTitle}>Your preferred care services.</Text>
                <Text style={Typography.body}>
                  Select the care types, age groups, and work arrangements you prefer.
                </Text>

                <View style={styles.fieldGroup}>
                  <Text style={Typography.label}>CHOOSE CARE TYPES</Text>
                  <View style={styles.tileGrid}>
                    {CANONICAL_CARE_TYPES.map(care => (
                      <SelectionTile
                        key={care.id}
                        label={care.label}
                        sublabel={care.desc}
                        selected={(draft.careTypes || []).includes(care.id)}
                        onPress={() => toggleCanonicalCareType(care.id)}
                        icon={<Baby size={18} color={(draft.careTypes || []).includes(care.id) ? Colors.inkInverse : Colors.forestDeep} />}
                        style={styles.tileHalf}
                      />
                    ))}
                  </View>
                </View>

                <InlineDropdown
                  label="CARE TYPES (SUPPORTED BY APPUGE) *"
                  multiple
                  placeholder="Select care types"
                  options={CANONICAL_CARE_TYPES.map(c => ({
                    value: c.id,
                    label: c.label,
                    subtitle: c.desc,
                  }))}
                  selectedValues={draft.careTypes || []}
                  expanded={activeSheet === 'careTypes'}
                  onToggle={() =>
                    setActiveSheet(p =>
                      p === 'careTypes' ? null : 'careTypes',
                    )
                  }
                  onClose={() => setActiveSheet(null)}
                  onChangeValues={vals => updateField('careTypes', vals)}
                  testID="reg-caretypes-multiselect"
                />

                <View style={styles.fieldGroup}>
                  <Text style={Typography.label}>CHOOSE AGE GROUPS</Text>
                  <View style={styles.tileGrid}>
                    {CANONICAL_AGE_GROUPS.map(age => (
                      <SelectionTile
                        key={age.id}
                        label={age.label}
                        selected={(draft.ageGroups || []).includes(age.id)}
                        onPress={() => toggleAgeGroup(age.id)}
                        icon={<Baby size={18} color={(draft.ageGroups || []).includes(age.id) ? Colors.inkInverse : Colors.forestDeep} />}
                        style={styles.tileHalf}
                      />
                    ))}
                  </View>
                </View>

                <InlineDropdown
                  label="AGE GROUPS SUPPORTED *"
                  multiple
                  placeholder="Select age groups"
                  options={CANONICAL_AGE_GROUPS.map(a => ({
                    value: a.id,
                    label: a.label,
                  }))}
                  selectedValues={draft.ageGroups || []}
                  expanded={activeSheet === 'ageGroups'}
                  onToggle={() =>
                    setActiveSheet(p =>
                      p === 'ageGroups' ? null : 'ageGroups',
                    )
                  }
                  onClose={() => setActiveSheet(null)}
                  onChangeValues={vals => updateField('ageGroups', vals)}
                  testID="reg-agegroups-multiselect"
                />

                <View style={styles.fieldGroup}>
                  <Text style={Typography.label}>PREFERRED WORK TYPE</Text>
                  <View style={styles.chipWrap}>
                    {WORK_TYPE_OPTIONS.map(wt => (
                      <SelectionChip
                        key={wt}
                        label={wt}
                        selected={draft.preferredWorkType === wt}
                        onPress={() => updateField('preferredWorkType', wt)}
                      />
                    ))}
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <View style={styles.arrangementHeaderRow}>
                    <Text style={Typography.label}>WORK ARRANGEMENTS YOU CAN ACCEPT</Text>
                    {(draft.workArrangements || []).length > 0 ? (
                      <Text style={Typography.captionStrong}>
                        {(draft.workArrangements || []).length} selected
                      </Text>
                    ) : null}
                  </View>
                  <View style={styles.arrangementList}>
                    {WORK_ARRANGEMENT_OPTIONS.map(opt => {
                      const selected = (draft.workArrangements || []).includes(opt.id);
                      const iconColor = selected
                        ? Colors.inkInverse
                        : Colors.forestDeep;
                      const iconNode =
                        opt.id === 'part_time_hourly' ? (
                          <Clock size={18} color={iconColor} />
                        ) : opt.id === 'full_time_day' ? (
                          <Sun size={18} color={iconColor} />
                        ) : opt.id === 'night_overnight' ? (
                          <Moon size={18} color={iconColor} />
                        ) : (
                          <Home size={18} color={iconColor} />
                        );
                      return (
                        <TouchableOpacity
                          key={opt.id}
                          style={[
                            styles.arrangementCard,
                            selected && styles.arrangementCardSelected,
                          ]}
                          activeOpacity={0.82}
                          onPress={() => {
                            const curr = draft.workArrangements || [];
                            const next = curr.includes(opt.id)
                              ? curr.filter(item => item !== opt.id)
                              : [...curr, opt.id];
                            updateField('workArrangements', next);
                          }}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: selected }}>
                          <View
                            style={[
                              styles.arrangementIconCircle,
                              selected && styles.arrangementIconCircleSelected,
                            ]}>
                            {iconNode}
                          </View>
                          <View style={styles.arrangementCopy}>
                            <Text
                              style={[
                                Typography.bodyStrong,
                                selected && { color: Colors.forestDeep },
                              ]}>
                              {opt.label}
                            </Text>
                            <Text style={Typography.caption}>{opt.desc}</Text>
                          </View>
                          <View
                            style={[
                              styles.arrangementCheck,
                              selected && styles.arrangementCheckSelected,
                            ]}>
                            {selected ? (
                              <Check
                                size={13}
                                color={Colors.inkInverse}
                                strokeWidth={2.6}
                              />
                            ) : null}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {(draft.workArrangements || []).length > 0 ? (
                  <View style={styles.fieldGroup}>
                    <Text style={Typography.label}>EXPECTED PRICES (OPTIONAL)</Text>
                    {(draft.workArrangements || []).includes('part_time_hourly') ? (
                      <AtelierTextInput
                        label="HOURLY RATE (₹/HR)"
                        value={
                          draft.pricingPreferences?.hourlyRate !== undefined
                            ? String(draft.pricingPreferences.hourlyRate)
                            : ''
                        }
                        onChangeText={t =>
                          updateField('pricingPreferences', {
                            ...(draft.pricingPreferences || {}),
                            hourlyRate: Number(t.replace(/\D/g, '')) || undefined,
                          })
                        }
                        placeholder="e.g. 250"
                        keyboardType="number-pad"
                      />
                    ) : null}
                    {(draft.workArrangements || []).includes('full_time_day') ? (
                      <AtelierTextInput
                        label="DAY-SHIFT MONTHLY SALARY (₹/MONTH)"
                        value={
                          draft.pricingPreferences?.dayShiftMonthlySalary !== undefined
                            ? String(draft.pricingPreferences.dayShiftMonthlySalary)
                            : ''
                        }
                        onChangeText={t =>
                          updateField('pricingPreferences', {
                            ...(draft.pricingPreferences || {}),
                            dayShiftMonthlySalary:
                              Number(t.replace(/\D/g, '')) || undefined,
                          })
                        }
                        placeholder="e.g. 18000"
                        keyboardType="number-pad"
                      />
                    ) : null}
                    {(draft.workArrangements || []).includes('night_overnight') ? (
                      <AtelierTextInput
                        label="NIGHT-SHIFT RATE (₹/NIGHT)"
                        value={
                          draft.pricingPreferences?.nightShiftRate !== undefined
                            ? String(draft.pricingPreferences.nightShiftRate)
                            : ''
                        }
                        onChangeText={t =>
                          updateField('pricingPreferences', {
                            ...(draft.pricingPreferences || {}),
                            nightShiftRate:
                              Number(t.replace(/\D/g, '')) || undefined,
                          })
                        }
                        placeholder="e.g. 900"
                        keyboardType="number-pad"
                      />
                    ) : null}
                    {(draft.workArrangements || []).includes('live_in') ? (
                      <AtelierTextInput
                        label="LIVE-IN MONTHLY SALARY (₹/MONTH)"
                        value={
                          draft.pricingPreferences?.liveInMonthlySalary !== undefined
                            ? String(draft.pricingPreferences.liveInMonthlySalary)
                            : ''
                        }
                        onChangeText={t =>
                          updateField('pricingPreferences', {
                            ...(draft.pricingPreferences || {}),
                            liveInMonthlySalary:
                              Number(t.replace(/\D/g, '')) || undefined,
                          })
                        }
                        placeholder="e.g. 22000"
                        keyboardType="number-pad"
                      />
                    ) : null}
                  </View>
                ) : null}
              </>
            )}

            {/* STEP 5: SERVICE LOCATIONS */}
            {draft.currentStep === 5 && (
              <>
                <Text style={Typography.heroTitle}>Where would you like to work?</Text>
                <Text style={Typography.body}>
                  Choose your service neighbourhoods, travel radius, and share your care story.
                </Text>

                <InlineDropdown
                  label={`SERVICE NEIGHBOURHOODS IN ${draft.city.toUpperCase()} *`}
                  multiple
                  searchable
                  placeholder={`Search neighbourhoods in ${draft.city}...`}
                  options={SERVICE_LOCALITIES.map(area => ({
                    value: area,
                    label: area,
                  }))}
                  selectedValues={draft.serviceAreas}
                  expanded={activeSheet === 'serviceAreas'}
                  onToggle={() =>
                    setActiveSheet(p =>
                      p === 'serviceAreas' ? null : 'serviceAreas',
                    )
                  }
                  onClose={() => setActiveSheet(null)}
                  onChangeValues={vals => updateField('serviceAreas', vals)}
                  testID="reg-service-areas-multiselect"
                />

                <View style={styles.fieldGroup} testID="reg-radius-slider">
                  <View style={styles.radiusHeaderRow}>
                    <Text style={Typography.label}>SERVICE RADIUS</Text>
                    <View style={styles.radiusValuePill}>
                      <MapPin size={14} color={Colors.inkInverse} />
                      <Text style={styles.radiusValueText}>
                        {draft.serviceRadiusKm ?? 15} km
                      </Text>
                    </View>
                  </View>
                  <View
                    style={styles.radiusTrackArea}
                    onLayout={event => setRadiusTrackWidth(event.nativeEvent.layout.width)}
                    {...radiusPanResponder.panHandlers}
                    accessibilityRole="adjustable"
                    accessibilityValue={{
                      min: 5,
                      max: 50,
                      now: draft.serviceRadiusKm ?? 15,
                    }}>
                    <View style={styles.radiusTrack}>
                      {SERVICE_RADIUS_OPTIONS.map((km, index) => (
                        <View
                          key={km}
                          style={[
                            styles.radiusTick,
                            km <= (draft.serviceRadiusKm ?? 15) && styles.radiusTickActive,
                          ]}
                        >
                          {index === 0 ||
                          index === SERVICE_RADIUS_OPTIONS.length - 1 ||
                          km === (draft.serviceRadiusKm ?? 15) ? (
                            <Text style={styles.radiusTickLabel}>{km}</Text>
                          ) : null}
                        </View>
                      ))}
                    </View>
                    <View
                      style={[
                        styles.radiusThumb,
                        {
                          left: `${
                            (SERVICE_RADIUS_OPTIONS.indexOf(
                              (draft.serviceRadiusKm ?? 15) as (typeof SERVICE_RADIUS_OPTIONS)[number],
                            ) /
                              (SERVICE_RADIUS_OPTIONS.length - 1)) *
                              100
                          }%`,
                        },
                      ]}>
                      <View style={styles.radiusThumbInner} />
                    </View>
                  </View>
                </View>

                <AtelierTextInput
                  label="ABOUT YOUR CARE STYLE *"
                  helperRight={`${draft.bio.length} / 500`}
                  value={draft.bio}
                  onChangeText={t => updateField('bio', t)}
                  placeholder="Share your nurturing style, calm routines, or pediatric care strengths..."
                  multiline
                  maxLength={500}
                  testID="reg-bio"
                />

                <View style={styles.locationCard}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={Typography.bodyStrong}>
                      Approval & Document Review Alerts
                    </Text>
                    <Text style={Typography.caption}>
                      Allow notifications so you know immediately when Super Admin reviews your application.
                    </Text>
                    {pushStatusMsg ? (
                      <Text style={[Typography.captionStrong, { color: Colors.forestDeep }]}>
                        {pushStatusMsg}
                      </Text>
                    ) : null}
                  </View>
                  <AtelierButton
                    label="Enable Alerts"
                    variant="secondary"
                    onPress={async () => {
                      const out = await requestAndRegisterPushNotifications();
                      setPushStatusMsg(
                        out === 'granted'
                          ? 'Application status alerts enabled.'
                          : 'Notifications muted — you can enable them anytime in device settings.',
                      );
                    }}
                    testID="reg-enable-push-btn"
                  />
                </View>
              </>
            )}

            {/* STEP 6: VERIFICATION DOCUMENTS */}
            {draft.currentStep === 6 && (
              <>
                <Text style={Typography.heroTitle}>Let's verify your profile.</Text>
                <Text style={Typography.body}>
                  Upload clear photos or PDFs (max 5 MB per file) so families can trust your verified profile.
                </Text>

                {(
                  [
                    {
                      docType: 'profile_photo' as BackendKycDocType,
                      title: 'Profile Photo',
                      required: true,
                    },
                    {
                      docType: 'police_verification' as BackendKycDocType,
                      title: 'Police Verification Certificate',
                      required: true,
                    },
                    {
                      docType: 'medical_fitness' as BackendKycDocType,
                      title: 'Medical Fitness Certificate',
                      required: true,
                    },
                    {
                      docType: 'identity_proof' as BackendKycDocType,
                      title: 'Identity Proof (Aadhaar / Voter ID)',
                      required: true,
                    },
                    {
                      docType: 'address_proof' as BackendKycDocType,
                      title: 'Address Proof',
                      required: true,
                    },
                    {
                      docType: 'experience_certificate' as BackendKycDocType,
                      title: 'Experience Certificate',
                      required: false,
                    },
                  ] as const
                ).map(item => {
                  const serverDoc = resolveServerDoc(item.docType);
                  const localDoc = !hasDraftSession
                    ? resolveLocalDraftDoc(item.docType)
                    : null;
                  const busyDoc = Boolean(uploadingDocs[item.docType]);
                  const pct = uploadProgress[item.docType] ?? 0;
                  const errMsg = docErrors[item.docType];
                  const failedAsset = failedDocAssets[item.docType];
                  const docStatus = busyDoc
                    ? 'uploading'
                    : errMsg
                      ? 'failed'
                      : serverDoc || localDoc
                        ? 'uploaded'
                        : 'idle';

                  return (
                    <View key={item.docType} style={{ gap: Spacing.xs }}>
                      <DocumentUploadCard
                        title={item.title}
                        required={item.required}
                        fileName={
                          serverDoc?.name ||
                          serverDoc?.fileName ||
                          localDoc?.fileName ||
                          null
                        }
                        fileSizeBytes={localDoc?.fileSize ?? null}
                        progressPct={pct}
                        status={docStatus}
                        statusLabel={serverDoc?.reviewStatus || (localDoc ? 'Attached' : undefined)}
                        errorMessage={errMsg}
                        onUpload={() => {
                          if (!busyDoc) {
                            void handlePickAndUploadLiveDoc(item.docType, item.title);
                          }
                        }}
                        onReplace={() => {
                          if (!busyDoc) {
                            void handlePickAndUploadLiveDoc(item.docType, item.title);
                          }
                        }}
                        onRemove={
                          !hasDraftSession && localDoc
                            ? () => {
                                if (item.docType === 'profile_photo') {
                                  updateField('photoUri', undefined);
                                  updateField('photoAsset', undefined);
                                } else {
                                  const keyMap: Record<string, keyof NonNullable<PartnerRegistrationDraft['kycFiles']>> = {
                                    police_verification: 'policeVerification',
                                    medical_fitness: 'medicalFitness',
                                    identity_proof: 'identityProof',
                                    address_proof: 'addressProof',
                                    experience_certificate: 'experienceCertificate',
                                  };
                                  const k = keyMap[item.docType];
                                  if (k) {
                                    updateField('kycFiles', {
                                      ...(draft.kycFiles || {}),
                                      [k]: undefined,
                                    });
                                  }
                                }
                              }
                            : undefined
                        }
                        onRetry={
                          failedAsset
                            ? () => {
                                void handlePickAndUploadLiveDoc(
                                  item.docType,
                                  item.title,
                                  failedAsset,
                                );
                              }
                            : undefined
                        }
                        testID={`doc-upload-${item.docType}`}
                      />
                      {serverDoc ? (
                        <ProtectedDocumentPreview
                          label={item.title}
                          record={serverDoc}
                          accessToken={session?.accessToken}
                          cacheVersion={profile?.updatedAt || serverDoc.uploadedAt}
                          replacing={busyDoc}
                          onReplace={() => {
                            if (!busyDoc) {
                              void handlePickAndUploadLiveDoc(item.docType, item.title);
                            }
                          }}
                        />
                      ) : null}
                    </View>
                  );
                })}
              </>
            )}

            {/* STEP 7: REVIEW & EXPLICIT SUBMISSION */}
            {draft.currentStep === 7 && (
              <>
                <Text style={Typography.heroTitle}>Review your application.</Text>
                <Text style={Typography.body}>
                  Double-check your details, confirm your declarations, and submit for review.
                </Text>

                <PremiumCard tone="warm" style={{ gap: Spacing.xs }}>
                  <View style={styles.completionHeader}>
                    <Text style={Typography.bodyStrong}>Profile completion</Text>
                    <Text style={styles.completionPctText}>
                      {completionPct}%
                    </Text>
                  </View>
                  <ProgressBar
                    progressPct={completionPct}
                    tintColor={Colors.forestDeep}
                    height={6}
                  />
                </PremiumCard>

                {missingSubmissionRequirements.length > 0 ? (
                  <View style={styles.reverifyCard}>
                    <Text style={Typography.bodyStrong}>
                      Missing before submission:
                    </Text>
                    <Text style={Typography.caption}>
                      {missingSubmissionRequirements.join(', ')}
                    </Text>
                  </View>
                ) : null}

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={Typography.label}>SECTION SUMMARY</Text>
                  <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
                    {[1, 2, 3, 4, 5, 6].map(stepNum => (
                      <TouchableOpacity
                        key={stepNum}
                        onPress={() => updateField('currentStep', stepNum as ProfileCreationStep)}>
                        <Text style={styles.editSectionLink}>S{stepNum}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                {/* Saved Server Application Summary */}
                <View style={styles.previewCard}>
                  <View style={styles.previewTopRow}>
                    <View style={styles.previewAvatar}>
                      <Text style={styles.avatarInitials}>
                        {getInitials(draft.fullName)}
                      </Text>
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={Typography.sectionTitle}>
                        {draft.fullName}
                      </Text>
                      <Text style={Typography.caption}>
                        {draft.email || session?.user?.email} · {normalizePhoneE164(activePhone)}
                      </Text>
                      <Text style={Typography.caption}>
                        {draft.gender || 'Not set'} · DOB {draft.dateOfBirth || 'Not set'} · {draft.experienceYears} yrs exp
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => updateField('currentStep', 1)}
                      style={styles.reviewEditButton}
                      accessibilityRole="button"
                      accessibilityLabel="Edit personal details">
                      <Text style={styles.editSectionLink}>Edit</Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={Typography.body}>{draft.bio.trim()}</Text>

                  <HairlineDivider />

                  <View style={styles.previewMetaRow}>
                    <View style={styles.reviewMetaHeader}>
                      <Text style={Typography.label}>CARE TYPES & AGE GROUPS</Text>
                      <TouchableOpacity
                        onPress={() => updateField('currentStep', 4)}
                        accessibilityRole="button"
                        accessibilityLabel="Edit care preferences">
                        <Text style={styles.editSectionLink}>Edit</Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={Typography.bodyStrong}>
                      {(draft.careTypes || []).join(' · ')} | {(draft.ageGroups || []).join(' · ')}
                    </Text>
                  </View>

                  <View style={styles.previewMetaRow}>
                    <View style={styles.reviewMetaHeader}>
                      <Text style={Typography.label}>QUALIFICATIONS, LANGUAGES & SCHEDULE</Text>
                      <TouchableOpacity
                        onPress={() => updateField('currentStep', 2)}
                        accessibilityRole="button"
                        accessibilityLabel="Edit experience">
                        <Text style={styles.editSectionLink}>Edit</Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={Typography.caption}>
                      {[...(draft.qualifications || draft.skills).slice(0, 4), ...draft.languages].join(' · ')}
                      {' · '}
                      {(draft.availabilityDays || []).join(', ')} ({draft.availabilitySummary || 'Flexible'})
                    </Text>
                  </View>

                  <View style={styles.previewMetaRow}>
                    <View style={styles.reviewMetaHeader}>
                      <Text style={Typography.label}>LOCATION & SERVICE RADIUS</Text>
                      <TouchableOpacity
                        onPress={() => updateField('currentStep', 5)}
                        accessibilityRole="button"
                        accessibilityLabel="Edit service location">
                        <Text style={styles.editSectionLink}>Edit</Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={Typography.caption}>
                      {[draft.locality, draft.city, draft.pincode, `${draft.serviceRadiusKm ?? 15} km`]
                        .filter(Boolean)
                        .join(' · ')}
                      {draft.serviceAreas.length > 0 ? ` · Areas: ${draft.serviceAreas.join(', ')}` : ''}
                    </Text>
                  </View>

                  <View style={styles.previewMetaRow}>
                    <View style={styles.reviewMetaHeader}>
                      <Text style={Typography.label}>DOCUMENT STATUS</Text>
                      <TouchableOpacity
                        onPress={() => updateField('currentStep', 6)}
                        accessibilityRole="button"
                        accessibilityLabel="Edit verification documents">
                        <Text style={styles.editSectionLink}>Edit</Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={Typography.caption}>
                      {(
                        [
                          { label: 'Profile Photo', docType: 'profile_photo' },
                          { label: 'Police Verification', docType: 'police_verification' },
                          { label: 'Medical Fitness', docType: 'medical_fitness' },
                          { label: 'Identity Proof', docType: 'identity_proof' },
                          { label: 'Address Proof', docType: 'address_proof' },
                          { label: 'Experience Certificate', docType: 'experience_certificate' },
                        ] as const
                      )
                        .map(entry => {
                          const serverDoc = resolveServerDoc(entry.docType);
                          const localDoc = !hasDraftSession
                            ? resolveLocalDraftDoc(entry.docType)
                            : null;
                          const statusText = serverDoc
                            ? serverDoc.reviewStatus || 'Uploaded'
                            : localDoc
                              ? 'Attached'
                              : 'Missing';
                          return `${entry.label}: ${statusText}`;
                        })
                        .join('\n')}
                    </Text>
                  </View>
                </View>

                <View style={styles.switchCard}>
                  <Text style={[Typography.body, { flex: 1 }]}>
                    I confirm all personal, experience, and uploaded document details are accurate. *
                  </Text>
                  <Switch
                    value={Boolean(draft.informationAccuracyAccepted)}
                    onValueChange={v =>
                      updateField('informationAccuracyAccepted', v)
                    }
                    trackColor={{ false: Colors.border, true: Colors.sage }}
                    thumbColor={Colors.ivory}
                    testID="reg-confirm-accuracy-switch"
                  />
                </View>

                <View style={styles.switchCard}>
                  <Text style={[Typography.body, { flex: 1 }]}>
                    I consent to Appuge Trust & Safety verifying my background and KYC documents. *
                  </Text>
                  <Switch
                    value={Boolean(draft.policeConsentAccepted)}
                    onValueChange={v =>
                      updateField('policeConsentAccepted', v)
                    }
                    trackColor={{ false: Colors.border, true: Colors.sage }}
                    thumbColor={Colors.ivory}
                    testID="reg-confirm-police-switch"
                  />
                </View>

                {isNewRegistrationFlow && isPhoneTokenExpired ? (
                  <View style={styles.reverifyCard}>
                    <Text style={Typography.bodyStrong}>
                      Phone OTP verification expired (30-min limit)
                    </Text>
                    <Text style={Typography.caption}>
                      Re-verify {activePhone} once to submit without losing your form.
                    </Text>
                    {!reverifyChallengeId ? (
                      <AtelierButton
                        label="Send Re-verification OTP"
                        variant="secondary"
                        onPress={handleStartPhoneReverify}
                        loading={reverifyBusy}
                      />
                    ) : (
                      <View style={{ gap: Spacing.xs }}>
                        <AtelierTextInput
                          label="6-DIGIT OTP"
                          value={reverifyOtp}
                          onChangeText={t =>
                            setReverifyOtp(t.replace(/\D/g, '').slice(0, 6))
                          }
                          placeholder="Enter 6-digit code"
                          keyboardType="number-pad"
                          maxLength={6}
                        />
                        <AtelierButton
                          label="Verify OTP"
                          onPress={handleConfirmPhoneReverify}
                          loading={reverifyBusy}
                        />
                      </View>
                    )}
                  </View>
                ) : null}
              </>
            )}

            {errorText ? (
              <Text style={styles.errorText} accessibilityRole="alert">
                {errorText}
              </Text>
            ) : null}
          </GentleEntrance>
        </ScrollView>

        {/* Sticky Thumb-Reachable Bottom Action Footer */}
        <View style={styles.footer}>
          {draft.currentStep < TOTAL_STEPS ? (
            <AtelierButton
              label={stepSaving ? 'Saving...' : 'Continue'}
              style={styles.continueButton}
              rightIcon={
                !stepSaving ? (
                  <ChevronRight size={18} color={Colors.inkInverse} />
                ) : undefined
              }
              onPress={handleNext}
              loading={stepSaving}
              disabled={stepSaving}
              testID="reg-continue-btn"
            />
          ) : (
            <View style={{ gap: Spacing.xs }}>
              <AtelierButton
                label="Submit for Review"
                onPress={handleSubmitProfile}
                loading={submitting}
                disabled={
                  submitting ||
                  (hasDraftSession &&
                    (missingSubmissionRequirements.length > 0 ||
                      !draft.informationAccuracyAccepted ||
                      !draft.policeConsentAccepted))
                }
                rightIcon={<Check size={17} color={Colors.ivory} />}
                testID="reg-submit-btn"
              />
              <AtelierButton
                label="Save and Continue Later"
                variant="ghost"
                onPress={handleSaveForLater}
                disabled={submitting}
                testID="reg-save-later-bottom"
              />
            </View>
          )}
        </View>
        <NumericKeyboardAccessory />
      </KeyboardAvoidingView>
      <DobPickerSheet
        visible={dobPickerOpen}
        initialDob={formatDateDDMMYYYY(draft.dateOfBirth)}
        onClose={() => setDobPickerOpen(false)}
        onClear={() => {
          updateField('dateOfBirth', '');
          setDobPickerOpen(false);
        }}
        onConfirm={(formatted: string) => {
          const iso = parseDobToIso(formatted);
          updateField('dateOfBirth', iso || formatted);
          setDobPickerOpen(false);
        }}
      />
      <TimeRangePickerModal
        visible={timeRangeOpen}
        onClose={() => setTimeRangeOpen(false)}
        onConfirm={rangeLabel => {
          const nextTimings = [rangeLabel];
          updateField('availabilityTimings', nextTimings);
          updateField(
            'availabilitySummary',
            buildAutoAvailabilitySummary(draft.availabilityDays || [], nextTimings),
          );
        }}
        onClear={() => {
          updateField('availabilityTimings', []);
          updateField(
            'availabilitySummary',
            buildAutoAvailabilitySummary(draft.availabilityDays || [], []),
          );
        }}
      />
      <FileSourcePickerSheet {...sheetProps} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.ivory,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.xs,
  },
  topBarSpacer: {
    width: MIN_TOUCH_TARGET,
  },
  topBtn: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.xs,
  },
  topBtnText: {
    ...Typography.bodyStrong,
    color: Colors.forestDeep,
  },
  topBrandBadge: {
    position: 'absolute',
    left: '50%',
    marginLeft: -16,
    top: Spacing.xs,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  topBrandLogo: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  editSectionLink: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    fontWeight: '700',
    color: Colors.forestDeep,
  },
  reviewEditButton: {
    minHeight: 36,
    minWidth: 44,
    borderRadius: Radii.pill,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dobFieldCard: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  dobIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dobClearBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrangementHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  arrangementList: {
    gap: Spacing.sm,
  },
  arrangementCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  arrangementCardSelected: {
    backgroundColor: Colors.softAqua,
    borderColor: Colors.forestDeep,
  },
  arrangementIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrangementIconCircleSelected: {
    backgroundColor: Colors.forestDeep,
  },
  arrangementCopy: {
    flex: 1,
    gap: 2,
  },
  arrangementCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrangementCheckSelected: {
    backgroundColor: Colors.forestDeep,
    borderColor: Colors.forestDeep,
  },
  progressHeader: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.sm,
  },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  stepSection: {
    gap: Spacing.base,
  },
  photoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.base,
    backgroundColor: Colors.surface,
    padding: Spacing.base,
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.forestDeep,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: Colors.sagePale,
  },
  avatarImage: {
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  photoActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  removePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    minHeight: 36,
    borderRadius: Radii.pill,
    backgroundColor: Colors.dangerBg,
    borderWidth: 1,
    borderColor: Colors.dangerBorder,
  },
  removePhotoText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: Colors.error,
  },
  photoErrorText: {
    fontFamily: FontFamilies.sans,
    fontSize: 12,
    color: Colors.error,
  },
  avatarInitials: {
    fontFamily: FontFamilies.serif,
    fontSize: 21,
    color: Colors.inkInverse,
  },
  photoPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 7,
    paddingHorizontal: 16,
    minHeight: 40,
    borderRadius: Radii.pill,
    backgroundColor: Colors.forestDeep,
  },
  photoPillText: {
    ...Typography.captionStrong,
    color: Colors.inkInverse,
  },
  readonlyField: {
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    gap: 3,
  },
  fieldGroup: {
    gap: 8,
  },
  radiusHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  radiusValuePill: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: Radii.pill,
    backgroundColor: Colors.forestDeep,
    paddingHorizontal: 12,
  },
  radiusValueText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: Colors.inkInverse,
  },
  radiusTrackArea: {
    height: 54,
    justifyContent: 'center',
  },
  radiusTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  radiusTick: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.border,
  },
  radiusTickActive: {
    backgroundColor: Colors.forest,
  },
  radiusTickLabel: {
    position: 'absolute',
    top: 16,
    width: 30,
    left: -10,
    textAlign: 'center',
    fontFamily: FontFamilies.sans,
    fontSize: 11,
    color: Colors.inkMuted,
  },
  radiusThumb: {
    position: 'absolute',
    width: 26,
    height: 26,
    marginLeft: -13,
    borderRadius: 13,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderColor: Colors.forestDeep,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.card,
  },
  radiusThumbInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.forestDeep,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  switchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.lg,
    padding: Spacing.base,
  },
  durationRow: {
    flexDirection: 'row',
    gap: 6,
  },
  durationPill: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radii.pill,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  durationPillActive: {
    backgroundColor: Colors.forestDeep,
  },
  durationText: {
    ...Typography.captionStrong,
    color: Colors.inkSecondary,
  },
  durationTextActive: {
    color: Colors.inkInverse,
  },
  tileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  tileHalf: {
    width: '47.5%',
  },
  completionBox: {
    backgroundColor: Colors.sagePale,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    gap: Spacing.sm,
  },
  completionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  completionPctText: {
    fontFamily: FontFamilies.serif,
    fontSize: 20,
    color: Colors.forestDeep,
  },
  previewCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
    ...Shadows.card,
  },
  previewTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  previewAvatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: Colors.forestDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewMetaRow: {
    gap: 3,
  },
  reviewMetaHeader: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  errorText: {
    ...Typography.captionStrong,
    color: Colors.dangerText,
  },
  fieldErrorText: {
    fontFamily: FontFamilies.sans,
    fontSize: 12,
    color: Colors.dangerText,
  },
  locationCard: {
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  docSlotBox: {
    gap: 8,
  },
  reverifyCard: {
    backgroundColor: Colors.goldPale,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.gold,
  },
  footer: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.base,
    backgroundColor: Colors.ivory,
    borderTopWidth: StyleSheet.hairlineWidth || 1,
    borderTopColor: Colors.borderSubtle,
  },
  continueButton: {
    minHeight: 56,
    backgroundColor: Colors.forestDeep,
    borderWidth: 1,
    borderColor: Colors.forestDeep,
  },
});
