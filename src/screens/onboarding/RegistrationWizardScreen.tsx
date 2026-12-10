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
import { launchImageLibrary } from 'react-native-image-picker';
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
  GentleEntrance,
  HairlineDivider,
  NumericKeyboardAccessory,
  ProgressBar,
  SelectionChip,
  SelectionTile,
  StepProgressBar,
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
  NannyExperienceSkill,
  PartnerRegistrationDraft,
  PreferredCareType,
  ProfileCreationStep,
} from '../../types/domain';
import { AdditionalServicesSelector } from '../../components/services/AdditionalServicesSelector';
import { localPreferenceStorage } from '../../services/secureAuthStorage';
import { computeProfileCompletion, getInitials } from '../../utils/formatting';
import { usePartner } from '../../context/PartnerContext';

const STEP_LABELS: Record<ProfileCreationStep, string> = {
  1: 'Personal profile',
  2: 'Experience',
  3: 'Languages',
  4: 'Preferred care',
  5: 'Service locations',
  6: 'Introduction',
  7: 'Profile preview',
};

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
  const {
    session,
    profile,
    saveProfileDraft,
    submitProfile,
    uploadProfilePhoto,
  } = usePartner();
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [draft, setDraft] = useState<PartnerRegistrationDraft>(() => ({
    currentStep: 1,
    photoUri: profile?.photoUri,
    fullName: profile?.fullName === 'Appuge Partner' ? '' : profile?.fullName || '',
    city: profile?.city || 'Bengaluru',
    eligibilityConfirmed: profile?.eligibilityConfirmed ?? false,
    skills: profile?.skills || [],
    experienceDuration: profile?.experienceDuration || '3 – 5 years',
    experienceYears: profile?.experienceYears || 4,
    languages: profile?.languages || [],
    preferredCare: profile?.preferredCare || [],
    serviceAreas: profile?.serviceAreas || [],
    bio: profile?.bio || '',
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
    if (!session?.phone) {
      return;
    }
    let active = true;
    localPreferenceStorage.loadRegistrationDraft(session.phone).then(saved => {
      if (active && saved) {
        setDraft(prev => ({ ...prev, ...saved }));
      }
    });
    return () => {
      active = false;
    };
  }, [session?.phone]);

  // Persist draft quietly on updates
  useEffect(() => {
    if (session?.phone) {
      localPreferenceStorage.saveRegistrationDraft(session.phone, draft);
    }
  }, [draft, session?.phone]);

  const updateField = <K extends keyof PartnerRegistrationDraft>(
    key: K,
    val: PartnerRegistrationDraft[K],
  ) => {
    setErrorText(null);
    setDraft(prev => ({ ...prev, [key]: val }));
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

  const validateCurrentStep = (): string | null => {
    switch (draft.currentStep) {
      case 1:
        if (draft.fullName.trim().length < 2) {
          return 'Enter your full name.';
        }
        if (!draft.city.trim()) {
          return 'Select your city.';
        }
        if (!draft.eligibilityConfirmed) {
          return 'Confirm age & work eligibility to continue.';
        }
        return null;
      case 2:
        if (draft.skills.length === 0) {
          return 'Select at least one childcare area.';
        }
        return null;
      case 3:
        if (draft.languages.length === 0) {
          return 'Select at least one spoken language.';
        }
        return null;
      case 4:
        if (draft.preferredCare.length === 0) {
          return 'Select at least one preferred care style.';
        }
        return null;
      case 5:
        if (draft.serviceAreas.length === 0) {
          return 'Select at least one neighbourhood you serve.';
        }
        return null;
      case 6:
        if (draft.bio.trim().length < 20) {
          return 'Write a brief introduction (minimum 20 characters).';
        }
        return null;
      default:
        return null;
    }
  };

  const handleNext = () => {
    const issue = validateCurrentStep();
    if (issue) {
      setErrorText(issue);
      return;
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
    } else {
      await handleSaveForLater();
    }
  };

  const handleSaveForLater = async () => {
    setSubmitting(true);
    try {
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

  const handleSubmitProfile = async () => {
    setSubmitting(true);
    try {
      await submitProfile(draft);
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
          onPress={handleBack}
          style={styles.topBtn}
          accessibilityRole="button"
          accessibilityLabel={draft.currentStep > 1 ? 'Previous step' : 'Exit to Home'}>
          <ArrowLeft size={19} color={Colors.forestDeep} />
          <Text style={styles.topBtnText}>
            {draft.currentStep > 1 ? 'Back' : 'Save'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleSaveForLater}
          style={styles.saveLaterBtn}
          disabled={submitting}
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
                    {draft.photoUri && draft.photoUri !== 'portrait-attached' ? (
                      <Image
                        source={{ uri: draft.photoUri }}
                        style={styles.avatarImage}
                        accessibilityLabel="Profile photo"
                      />
                    ) : (
                      <Text style={styles.avatarInitials}>
                        {getInitials(draft.fullName || 'AP')}
                      </Text>
                    )}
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
                            const result = await launchImageLibrary({
                              mediaType: 'photo',
                              selectionLimit: 1,
                              quality: 0.8,
                              maxWidth: 1200,
                              maxHeight: 1200,
                            });
                            if (result.didCancel) {
                              return;
                            }
                            if (result.errorCode) {
                              if (result.errorCode === 'permission') {
                                setPhotoError(
                                  'Photo library permission is required to select a photo.',
                                );
                              } else {
                                setPhotoError(
                                  result.errorMessage ||
                                    'Unable to open photo library.',
                                );
                              }
                              return;
                            }
                            const asset = result.assets?.[0];
                            if (!asset?.uri) {
                              setPhotoError('No image was selected.');
                              return;
                            }
                            const allowedTypes = [
                              'image/jpeg',
                              'image/jpg',
                              'image/png',
                              'image/webp',
                              'image/heic',
                              'image/heif',
                            ];
                            if (
                              asset.type &&
                              !allowedTypes.includes(asset.type.toLowerCase())
                            ) {
                              setPhotoError(
                                'Unsupported image format. Please choose a JPG or PNG photo.',
                              );
                              return;
                            }
                            if (
                              asset.fileSize &&
                              asset.fileSize > 10 * 1024 * 1024
                            ) {
                              setPhotoError(
                                'Image is too large (max 10 MB). Please choose a smaller photo.',
                              );
                              return;
                            }

                            const previousUri = draft.photoUri;
                            updateField('photoUri', asset.uri);
                            setPhotoUploading(true);
                            try {
                              const uploadedUrl = await uploadProfilePhoto({
                                uri: asset.uri,
                                type: asset.type,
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
                          } catch {
                            setPhotoError('Unable to open photo library.');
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
                  label="FULL NAME"
                  value={draft.fullName}
                  onChangeText={t => updateField('fullName', t)}
                  placeholder="Enter your full name"
                  testID="reg-fullname"
                />

                <View style={styles.readonlyField}>
                  <Text style={Typography.label}>CONTACT NUMBER</Text>
                  <Text style={Typography.bodyStrong}>
                    {session?.phone || profile?.phone || '+91'}
                  </Text>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={Typography.label}>CITY</Text>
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

                <View style={styles.fieldGroup}>
                  <Text style={Typography.label}>CARE SKILLS</Text>
                  <View style={styles.chipWrap}>
                    {EXPERIENCE_SKILL_OPTIONS.map(skill => (
                      <SelectionChip
                        key={skill}
                        label={skill}
                        selected={draft.skills.includes(skill)}
                        onPress={() => toggleSkill(skill)}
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

            {/* STEP 3: LANGUAGES */}
            {draft.currentStep === 3 && (
              <>
                <Text style={Typography.screenTitle}>Languages you speak</Text>
                <Text style={Typography.body}>
                  Helps match you with comfortable households.
                </Text>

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

            {/* STEP 6: INTRODUCTION */}
            {draft.currentStep === 6 && (
              <>
                <Text style={Typography.screenTitle}>Short introduction</Text>
                <Text style={Typography.body}>
                  Introduce yourself warmly to families.
                </Text>

                <AtelierTextInput
                  label="ABOUT YOUR CARE STYLE"
                  helperRight={`${draft.bio.length} / 240`}
                  value={draft.bio}
                  onChangeText={t => updateField('bio', t)}
                  placeholder="Share your nurturing style, calm routines, or pediatric care strengths..."
                  multiline
                  maxLength={240}
                  testID="reg-bio"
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

            {/* STEP 7: PROFILE PREVIEW */}
            {draft.currentStep === 7 && (
              <>
                <Text style={Typography.screenTitle}>Profile preview</Text>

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

                {/* Customer-Facing Card Preview */}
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
                        {draft.experienceDuration} · {draft.city}
                      </Text>
                    </View>
                  </View>

                  <Text style={Typography.body}>{draft.bio.trim()}</Text>

                  <HairlineDivider />

                  <View style={styles.previewMetaRow}>
                    <Text style={Typography.label}>PREFERRED CARE</Text>
                    <Text style={Typography.bodyStrong}>
                      {draft.preferredCare.join(' · ')}
                    </Text>
                  </View>

                  <View style={styles.previewMetaRow}>
                    <Text style={Typography.label}>SKILLS & LANGUAGES</Text>
                    <Text style={Typography.caption}>
                      {[...draft.skills.slice(0, 4), ...draft.languages].join(' · ')}
                    </Text>
                  </View>

                  <View style={styles.previewMetaRow}>
                    <Text style={Typography.label}>LOCALITIES</Text>
                    <Text style={Typography.caption}>
                      {draft.serviceAreas.join(', ')}
                    </Text>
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
              label="Continue"
              onPress={handleNext}
              testID="reg-continue-btn"
            />
          ) : (
            <View style={{ gap: Spacing.xs }}>
              <AtelierButton
                label="Submit Profile"
                onPress={handleSubmitProfile}
                loading={submitting}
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
  footer: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.base,
    backgroundColor: Colors.ivory,
    borderTopWidth: StyleSheet.hairlineWidth || 1,
    borderTopColor: Colors.borderSubtle,
  },
});
