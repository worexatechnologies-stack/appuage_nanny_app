import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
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
  Camera,
  Check,
  Clock,
  HeartHandshake,
  Home,
  MapPin,
  Moon,
  Star,
  Sun,
  Trash2,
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
  FileSourcePickerSheet,
  GentleEntrance,
  HairlineDivider,
  NumericKeyboardAccessory,
  ProgressBar,
  SelectionChip,
  SelectionTile,
  StepProgressBar,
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
import { AdditionalServicesSelector } from '../../components/services/AdditionalServicesSelector';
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
  computeProfileCompletion,
  formatDateDDMMYYYY,
  getInitials,
  parseDobToIso,
} from '../../utils/formatting';
import { usePartner } from '../../context/PartnerContext';

const STEP_LABELS: Record<ProfileCreationStep, string> = {
  1: 'Personal & address',
  2: 'Experience',
  3: 'Languages & schedule',
  4: 'Care & age groups',
  5: 'Locations & intro',
  6: 'KYC documents',
  7: 'Review & submit',
};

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
  const [pushStatusMsg, setPushStatusMsg] = useState<string | null>(null);
  const [uploadingDocs, setUploadingDocs] = useState<Record<string, boolean>>({});
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  const [docErrors, setDocErrors] = useState<Record<string, string>>({});
  const [failedDocAssets, setFailedDocAssets] = useState<
    Record<string, DraftFileAsset>
  >({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [stepSaving, setStepSaving] = useState(false);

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
        const emailIssue = validateEmailFormat(draft.email || '');
        if (hasDraftSession && emailIssue) {
          nextFieldErrs.email = emailIssue;
        }
        if (hasDraftSession && !draft.dateOfBirth?.trim()) {
          nextFieldErrs.dateOfBirth = 'Select your date of birth.';
        }
        if (hasDraftSession && !draft.gender?.trim()) {
          nextFieldErrs.gender = 'Select gender (or Prefer not to say).';
        }
        if (!draft.city.trim()) {
          nextFieldErrs.city = 'Select your city.';
        }
        if (hasDraftSession && !draft.locality?.trim()) {
          nextFieldErrs.locality = 'Enter your residential locality.';
        }
        if (isNewRegistrationFlow && (!draft.address?.trim() || draft.address.trim().length < 4)) {
          nextFieldErrs.address = 'Enter your residential address.';
        }
        if (hasDraftSession && (!draft.pincode?.trim() || !/^\d{6}$/.test(draft.pincode.trim()))) {
          nextFieldErrs.pincode = 'Enter a valid 6-digit PIN code.';
        } else if (draft.pincode?.trim() && !/^\d{6}$/.test(draft.pincode.trim())) {
          nextFieldErrs.pincode = 'Enter a valid 6-digit PIN code.';
        }
        if (
          hasDraftSession &&
          (!draft.emergencyContactName?.trim() ||
            draft.emergencyContactPhone?.replace(/\D/g, '').length! < 10)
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
          if (!draft.informationAccuracyAccepted || !draft.policeConsentAccepted) {
            return 'Please confirm information accuracy and background verification consent.';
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
          pincode: draft.pincode!.trim(),
          ...(typeof resolvedLat === 'number' && typeof resolvedLng === 'number'
            ? { latitude: resolvedLat, longitude: resolvedLng }
            : {}),
          serviceRadiusKm: draft.serviceRadiusKm ?? 15,
        };
      case 2:
        return {
          experienceYears: draft.experienceYears,
          previousExperience: draft.previousExperience?.trim() || '',
          qualifications:
            draft.qualifications && draft.qualifications.length > 0
              ? draft.qualifications
              : draft.skills,
        };
      case 3:
        return {
          languages: draft.languages,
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

    if (draft.currentStep < 7) {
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

        <TouchableOpacity
          onPress={handleSaveForLater}
          style={styles.saveLaterBtn}
          disabled={submitting || stepSaving}
          accessibilityRole="button"
          testID="reg-save-later-top">
          <Text style={styles.saveLaterText}>Save & continue later</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.progressHeader}>
        <StepProgressBar
          currentStep={draft.currentStep}
          totalSteps={7}
          stepTitle={STEP_LABELS[draft.currentStep]}
        />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}>
          <GentleEntrance key={draft.currentStep} style={styles.stepSection}>
            {/* STEP 1: PERSONAL PROFILE */}
            {draft.currentStep === 1 && (
              <>
                <Text style={Typography.screenTitle}>Personal profile</Text>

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
                          <Camera size={14} color={Colors.forestDeep} />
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
                          <Trash2 size={14} color="#C42B43" />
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

                <View style={styles.fieldGroup}>
                  <Text style={Typography.label}>DATE OF BIRTH *</Text>
                  <TouchableOpacity
                    style={styles.readonlyField}
                    onPress={() => setDobPickerOpen(true)}
                    accessibilityRole="button"
                    testID="reg-dob-btn">
                    <Text style={Typography.bodyStrong}>
                      {draft.dateOfBirth
                        ? formatDateDDMMYYYY(draft.dateOfBirth)
                        : 'Tap to select Date of Birth'}
                    </Text>
                  </TouchableOpacity>
                  {fieldErrors.dateOfBirth ? (
                    <Text style={styles.fieldErrorText}>{fieldErrors.dateOfBirth}</Text>
                  ) : null}
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={Typography.label}>GENDER *</Text>
                  <View style={styles.chipWrap}>
                    {GENDER_OPTIONS.map(option => (
                      <SelectionChip
                        key={option}
                        label={option}
                        selected={draft.gender === option}
                        onPress={() => updateField('gender', option)}
                      />
                    ))}
                  </View>
                  {fieldErrors.gender ? (
                    <Text style={styles.fieldErrorText}>{fieldErrors.gender}</Text>
                  ) : null}
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={Typography.label}>CITY *</Text>
                  <View style={styles.chipWrap}>
                    {PARTNER_CITIES.map(city => (
                      <SelectionChip
                        key={city}
                        label={city}
                        selected={draft.city === city}
                        onPress={() => updateField('city', city)}
                      />
                    ))}
                  </View>
                </View>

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
                <View style={{ marginTop: Spacing.lg, gap: Spacing.xs }}>
                  <Text style={Typography.label}>ADDITIONAL SERVICES (OPTIONAL)</Text>
                  <Text style={Typography.sectionTitle}>Would you like to earn extra?</Text>
                  <Text style={Typography.body}>
                    Select other services you are comfortable providing to families. These are optional and can help you earn additional income.
                  </Text>
                  <AdditionalServicesSelector
                    value={additionalServices}
                    onChange={setAdditionalServices}
                  />
                </View>
              </>
            )}

            {/* STEP 2: EXPERIENCE */}
            {draft.currentStep === 2 && (
              <>
                <Text style={Typography.screenTitle}>Your care experience</Text>

                <View style={styles.fieldGroup}>
                  <Text style={Typography.label}>YEARS OF EXPERIENCE</Text>
                  <View style={styles.durationRow}>
                    {EXPERIENCE_DURATION_OPTIONS.map(opt => {
                      const active = draft.experienceDuration === opt.bucket;
                      return (
                        <TouchableOpacity
                          key={opt.bucket}
                          style={[
                            styles.durationPill,
                            active && styles.durationPillActive,
                          ]}
                          onPress={() => {
                            updateField('experienceDuration', opt.bucket);
                            updateField('experienceYears', opt.yearsValue);
                          }}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: active }}>
                          <Text
                            style={[
                              styles.durationText,
                              active && styles.durationTextActive,
                            ]}>
                            {opt.shortLabel}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <AtelierTextInput
                  label="PREVIOUS EXPERIENCE *"
                  value={draft.previousExperience || ''}
                  onChangeText={t => updateField('previousExperience', t)}
                  placeholder="Describe your infant, newborn, or postnatal childcare work..."
                  multiline
                  maxLength={500}
                  testID="reg-prev-exp"
                />

                <View style={styles.fieldGroup}>
                  <Text style={Typography.label}>QUALIFICATIONS & CARE SKILLS *</Text>
                  <View style={styles.chipWrap}>
                    {Array.from(
                      new Set([
                        'First aid',
                        'CPR certified',
                        ...EXPERIENCE_SKILL_OPTIONS,
                      ]),
                    ).map(qual => (
                      <SelectionChip
                        key={qual}
                        label={qual}
                        selected={
                          (draft.qualifications || []).includes(qual) ||
                          draft.skills.includes(qual as NannyExperienceSkill)
                        }
                        onPress={() => toggleQualification(qual)}
                      />
                    ))}
                  </View>
                </View>
                <View style={{ marginTop: Spacing.lg, gap: Spacing.xs }}>
                  <Text style={Typography.label}>ADDITIONAL SERVICES (OPTIONAL)</Text>
                  <Text style={Typography.sectionTitle}>Would you like to earn extra?</Text>
                  <Text style={Typography.body}>
                    Select other services you are comfortable providing to families. These are optional and can help you earn additional income.
                  </Text>
                  <AdditionalServicesSelector
                    value={additionalServices}
                    onChange={setAdditionalServices}
                  />
                </View>
              </>
            )}

            {/* STEP 3: LANGUAGES & AVAILABILITY SCHEDULE */}
            {draft.currentStep === 3 && (
              <>
                <Text style={Typography.screenTitle}>
                  Languages & availability
                </Text>
                <Text style={Typography.body}>
                  Helps match you with comfortable households and daytime/night shifts.
                </Text>

                <View style={styles.fieldGroup}>
                  <Text style={Typography.label}>LANGUAGES YOU SPEAK *</Text>
                  <View style={styles.chipWrap}>
                    {PARTNER_LANGUAGES.map(lang => (
                      <SelectionChip
                        key={lang}
                        label={lang}
                        selected={draft.languages.includes(lang)}
                        onPress={() => toggleLanguage(lang)}
                      />
                    ))}
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={Typography.label}>AVAILABLE DAYS *</Text>
                  <View style={styles.chipWrap}>
                    {WEEKDAY_OPTIONS.map(day => (
                      <SelectionChip
                        key={day.id}
                        label={day.label}
                        selected={(draft.availabilityDays || []).includes(day.id)}
                        onPress={() => toggleAvailabilityDay(day.id)}
                      />
                    ))}
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={Typography.label}>PREFERRED SHIFT TIMINGS</Text>
                  <View style={styles.chipWrap}>
                    {TIMING_PRESETS.map(slot => {
                      const active = (draft.availabilityTimings || []).includes(slot);
                      return (
                        <SelectionChip
                          key={slot}
                          label={slot}
                          selected={active}
                          onPress={() => {
                            const curr = draft.availabilityTimings || [];
                            updateField(
                              'availabilityTimings',
                              active
                                ? curr.filter(t => t !== slot)
                                : [...curr, slot],
                            );
                          }}
                        />
                      );
                    })}
                  </View>
                </View>

                <AtelierTextInput
                  label="AVAILABILITY SUMMARY"
                  value={draft.availabilitySummary || ''}
                  onChangeText={t => updateField('availabilitySummary', t)}
                  placeholder="e.g. Weekdays, daytime"
                  maxLength={120}
                  testID="reg-avail-summary"
                />
                <View style={{ marginTop: Spacing.lg, gap: Spacing.xs }}>
                  <Text style={Typography.label}>ADDITIONAL SERVICES (OPTIONAL)</Text>
                  <Text style={Typography.sectionTitle}>Would you like to earn extra?</Text>
                  <Text style={Typography.body}>
                    Select other services you are comfortable providing to families. These are optional and can help you earn additional income.
                  </Text>
                  <AdditionalServicesSelector
                    value={additionalServices}
                    onChange={setAdditionalServices}
                  />
                </View>
              </>
            )}

            {/* STEP 4: PREFERRED CARE */}
            {draft.currentStep === 4 && (
              <>
                <Text style={Typography.screenTitle}>Preferred care</Text>
                <Text style={Typography.body}>
                  Choose the age groups and schedules you enjoy most.
                </Text>

                <View style={styles.fieldGroup}>
                  <Text style={Typography.label}>CARE TYPES (SUPPORTED BY APPUGE) *</Text>
                  <View style={styles.tileGrid}>
                    {CANONICAL_CARE_TYPES.map(opt => (
                      <SelectionTile
                        key={opt.id}
                        label={opt.label}
                        sublabel={opt.desc}
                        selected={(draft.careTypes || []).includes(opt.id)}
                        onPress={() => toggleCanonicalCareType(opt.id)}
                        icon={
                          opt.id === 'newborn' ? (
                            <Baby size={18} color={Colors.terracotta} />
                          ) : opt.id === 'mother_postnatal' ? (
                            <HeartHandshake size={18} color={Colors.sageDeep} />
                          ) : (
                            <Star size={18} color={Colors.goldDeep} />
                          )
                        }
                        style={styles.tileHalf}
                      />
                    ))}
                  </View>
                </View>

                <View style={[styles.fieldGroup, { marginTop: Spacing.xs }]}>
                  <Text style={Typography.label}>WORK PREFERENCE STYLES</Text>
                  <View style={styles.tileGrid}>
                    {PREFERRED_CARE_OPTIONS.map(opt => (
                      <SelectionTile
                        key={opt.id}
                        label={opt.id}
                        sublabel={opt.group}
                        selected={draft.preferredCare.includes(opt.id)}
                        onPress={() => toggleCareType(opt.id)}
                        icon={CARE_TILE_ICONS[opt.id]}
                        style={styles.tileHalf}
                      />
                    ))}
                  </View>
                </View>

                <View style={[styles.fieldGroup, { marginTop: Spacing.sm }]}>
                  <Text style={Typography.label}>AGE GROUPS SUPPORTED</Text>
                  <View style={styles.chipWrap}>
                    {CANONICAL_AGE_GROUPS.map(ag => (
                      <SelectionChip
                        key={ag.id}
                        label={ag.label}
                        selected={(draft.ageGroups || []).includes(ag.id)}
                        onPress={() => toggleAgeGroup(ag.id)}
                      />
                    ))}
                  </View>
                </View>
                <View style={{ marginTop: Spacing.lg, gap: Spacing.xs }}>
                  <Text style={Typography.label}>ADDITIONAL SERVICES (OPTIONAL)</Text>
                  <Text style={Typography.sectionTitle}>Would you like to earn extra?</Text>
                  <Text style={Typography.body}>
                    Select other services you are comfortable providing to families. These are optional and can help you earn additional income.
                  </Text>
                  <AdditionalServicesSelector
                    value={additionalServices}
                    onChange={setAdditionalServices}
                  />
                </View>
              </>
            )}

            {/* STEP 5: SERVICE LOCATIONS */}
            {draft.currentStep === 5 && (
              <>
                <Text style={Typography.screenTitle}>Service locations</Text>
                <AtelierSearchBar
                  value={localityQuery}
                  onChangeText={setLocalityQuery}
                  placeholder={`Search neighbourhoods in ${draft.city}...`}
                />

                <View style={styles.chipWrap}>
                  {filteredLocalities.map(area => (
                    <SelectionChip
                      key={area}
                      label={area}
                      selected={draft.serviceAreas.includes(area)}
                      onPress={() => toggleLocality(area)}
                      icon={
                        <MapPin
                          size={13}
                          color={
                            draft.serviceAreas.includes(area)
                              ? Colors.inkInverse
                              : Colors.sageDeep
                          }
                        />
                      }
                    />
                  ))}
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={Typography.label}>SERVICE RADIUS (KM)</Text>
                  <View style={styles.chipWrap}>
                    {[5, 10, 15, 20, 25].map(km => (
                      <SelectionChip
                        key={km}
                        label={`${km} km`}
                        selected={(draft.serviceRadiusKm ?? 15) === km}
                        onPress={() => updateField('serviceRadiusKm', km)}
                      />
                    ))}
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
                      Allow notifications so you know immediately when Super Admin reviews your application or requests a clearer document.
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
                <View style={{ marginTop: Spacing.lg, gap: Spacing.xs }}>
                  <Text style={Typography.label}>ADDITIONAL SERVICES (OPTIONAL)</Text>
                  <Text style={Typography.sectionTitle}>Would you like to earn extra?</Text>
                  <Text style={Typography.body}>
                    Select other services you are comfortable providing to families. These are optional and can help you earn additional income.
                  </Text>
                  <AdditionalServicesSelector
                    value={additionalServices}
                    onChange={setAdditionalServices}
                  />
                </View>
              </>
            )}

            {/* STEP 6: KYC DOCUMENTS (IMMEDIATE PER-DOCUMENT UPLOAD) */}
            {draft.currentStep === 6 && (
              <>
                <Text style={Typography.screenTitle}>Verification documents</Text>
                <Text style={Typography.body}>
                  Upload each document one at a time as a clear photo or PDF (max 5 MB per file). Each file saves directly to the server and displays its server status below.
                </Text>

                {(
                  [
                    {
                      docType: 'profile_photo' as BackendKycDocType,
                      title: 'Profile Photo *',
                      required: true,
                    },
                    {
                      docType: 'police_verification' as BackendKycDocType,
                      title: 'Police Verification Certificate *',
                      required: true,
                    },
                    {
                      docType: 'medical_fitness' as BackendKycDocType,
                      title: 'Medical Fitness Certificate *',
                      required: true,
                    },
                    {
                      docType: 'identity_proof' as BackendKycDocType,
                      title: 'Identity Proof (Aadhaar / Voter ID) *',
                      required: true,
                    },
                    {
                      docType: 'address_proof' as BackendKycDocType,
                      title: 'Address Proof *',
                      required: true,
                    },
                    {
                      docType: 'experience_certificate' as BackendKycDocType,
                      title: 'Experience Certificate (Optional)',
                      required: false,
                    },
                  ] as const
                ).map(item => {
                  const serverDoc = resolveServerDoc(item.docType);
                  const busyDoc = Boolean(uploadingDocs[item.docType]);
                  const pct = uploadProgress[item.docType] ?? 0;
                  const errMsg = docErrors[item.docType];
                  const failedAsset = failedDocAssets[item.docType];
                  const uploadedId = serverDoc?.documentId || serverDoc?.id;
                  return (
                    <View key={item.docType} style={styles.docSlotBox}>
                      <UploadSlotCard
                        sideLabel={item.title}
                        uploaded={Boolean(serverDoc || (!hasDraftSession && item.docType === 'profile_photo' && draft.photoUri))}
                        previewText={
                          busyDoc
                            ? `Uploading (${pct}%)...`
                            : serverDoc
                              ? `${serverDoc.name || serverDoc.fileName || item.title} · ID: ${uploadedId || 'saved'}`
                              : 'Tap to upload (max 5 MB)'
                        }
                        onPress={() => {
                          if (!busyDoc) {
                            void handlePickAndUploadLiveDoc(item.docType, item.title);
                          }
                        }}
                      />
                      {busyDoc ? (
                        <ProgressBar
                          progressPct={pct}
                          tintColor={Colors.forestDeep}
                          height={5}
                        />
                      ) : null}
                      {serverDoc ? (
                        <View style={{ gap: 4 }}>
                          <Text style={Typography.captionStrong}>
                            Status: {serverDoc.reviewStatus || 'PENDING'}
                            {serverDoc.uploadedAt
                              ? ` · Uploaded ${formatDateDDMMYYYY(serverDoc.uploadedAt) || serverDoc.uploadedAt}`
                              : ''}
                          </Text>
                          {serverDoc.reviewNote ? (
                            <Text style={styles.fieldErrorText}>
                              Reviewer note: {serverDoc.reviewNote}
                            </Text>
                          ) : null}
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
                        </View>
                      ) : null}
                      {errMsg ? (
                        <View style={{ gap: 6 }}>
                          <Text style={styles.fieldErrorText}>{errMsg}</Text>
                          {failedAsset ? (
                            <AtelierButton
                              label="Retry Upload"
                              variant="secondary"
                              onPress={() => {
                                void handlePickAndUploadLiveDoc(
                                  item.docType,
                                  item.title,
                                  failedAsset,
                                );
                              }}
                              loading={busyDoc}
                              testID={`retry-upload-${item.docType}`}
                            />
                          ) : null}
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </>
            )}

            {/* STEP 7: REVIEW & EXPLICIT SUBMISSION */}
            {draft.currentStep === 7 && (
              <>
                <Text style={Typography.screenTitle}>Review & submit</Text>
                <Text style={Typography.body}>
                  Confirm all saved profile details and required documents before sending your application to Super Admin for review.
                </Text>

                {/* Completion Indicator */}
                <View style={styles.completionBox}>
                  <View style={styles.completionHeader}>
                    <Text style={Typography.bodyStrong}>Profile completion</Text>
                    <Text style={styles.completionPctText}>
                      {completionPct}%
                    </Text>
                  </View>
                  <ProgressBar
                    progressPct={completionPct}
                    tintColor={Colors.sageDeep}
                    height={7}
                  />
                </View>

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
                  </View>

                  <Text style={Typography.body}>{draft.bio.trim()}</Text>

                  <HairlineDivider />

                  <View style={styles.previewMetaRow}>
                    <Text style={Typography.label}>CARE TYPES & AGE GROUPS</Text>
                    <Text style={Typography.bodyStrong}>
                      {(draft.careTypes || []).join(' · ')} | {(draft.ageGroups || []).join(' · ')}
                    </Text>
                  </View>

                  <View style={styles.previewMetaRow}>
                    <Text style={Typography.label}>QUALIFICATIONS, LANGUAGES & SCHEDULE</Text>
                    <Text style={Typography.caption}>
                      {[...(draft.qualifications || draft.skills).slice(0, 4), ...draft.languages].join(' · ')}
                      {' · '}
                      {(draft.availabilityDays || []).join(', ')} ({draft.availabilitySummary || 'Flexible'})
                    </Text>
                  </View>

                  <View style={styles.previewMetaRow}>
                    <Text style={Typography.label}>LOCATION & SERVICE RADIUS</Text>
                    <Text style={Typography.caption}>
                      {[draft.locality, draft.city, draft.pincode, `${draft.serviceRadiusKm ?? 15} km`]
                        .filter(Boolean)
                        .join(' · ')}
                      {draft.serviceAreas.length > 0 ? ` · Areas: ${draft.serviceAreas.join(', ')}` : ''}
                    </Text>
                  </View>

                  <View style={styles.previewMetaRow}>
                    <Text style={Typography.label}>SERVER DOCUMENT STATUS</Text>
                    <Text style={Typography.caption}>
                      {[
                        { label: 'Profile Photo', doc: resolveServerDoc('profile_photo') },
                        { label: 'Police Verification', doc: resolveServerDoc('police_verification') },
                        { label: 'Medical Fitness', doc: resolveServerDoc('medical_fitness') },
                        { label: 'Identity Proof', doc: resolveServerDoc('identity_proof') },
                        { label: 'Address Proof', doc: resolveServerDoc('address_proof') },
                        { label: 'Experience Certificate', doc: resolveServerDoc('experience_certificate') },
                      ]
                        .map(entry =>
                          `${entry.label}: ${entry.doc ? entry.doc.reviewStatus || 'Uploaded' : 'Missing'}`,
                        )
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
          {draft.currentStep < 7 ? (
            <AtelierButton
              label={stepSaving ? 'Saving...' : 'Continue'}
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
        onConfirm={(formatted: string) => {
          const iso = parseDobToIso(formatted);
          updateField('dateOfBirth', iso || formatted);
          setDobPickerOpen(false);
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.xs,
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
  saveLaterBtn: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xs,
  },
  saveLaterText: {
    ...Typography.captionStrong,
    color: Colors.sageDeep,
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
    backgroundColor: Colors.ivoryWarm,
    padding: Spacing.base,
    borderRadius: Radii.xl,
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.forestDeep,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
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
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: '#C42B43',
  },
  removePhotoText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: '#C42B43',
  },
  photoErrorText: {
    fontFamily: FontFamilies.sans,
    fontSize: 12,
    color: '#C42B43',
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
    gap: 6,
    paddingHorizontal: 14,
    minHeight: 36,
    borderRadius: Radii.pill,
    backgroundColor: Colors.ivory,
  },
  photoPillText: {
    ...Typography.captionStrong,
    color: Colors.forestDeep,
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
});
