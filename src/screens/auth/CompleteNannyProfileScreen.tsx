import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  FileText,
  MapPin,
  ShieldCheck,
  User,
} from 'lucide-react-native';
import {
  AtelierButton,
  FileSourcePickerSheet,
  useFileSourcePicker,
} from '../../components/ui';
import { usePartner } from '../../context/PartnerContext';
import {
  BackendKycDocType,
  queuePendingKycUpload,
  resolveAuthorizedImageSource,
  uploadKycDocument,
} from '../../services/api/kycUploadService';
import { Colors, FontFamilies, Radii, Shadows, Spacing } from '../../theme';
import {
  OtpChallengeState,
  authStyles,
  buildApiPhone,
  formatDisplayPhone,
  validatePhoneInput,
} from './authStyles';

export interface GooglePrefillData {
  name?: string;
  email?: string;
  photoUrl?: string;
}

interface CompleteNannyProfileScreenProps {
  googlePrefill: GooglePrefillData;
  countryCode: string;
  onBack: () => void;
  onOtpSent: (challenge: OtpChallengeState) => void;
}

const GENDER_OPTIONS = ['Female', 'Male', 'Prefer not to say'] as const;
const AVAILABILITY_OPTIONS = [
  'Full-time',
  'Part-time',
  'Live-in',
  'Live-out',
] as const;
const AGE_GROUP_OPTIONS = ['Newborn', 'Infant', 'Toddler', 'Child'] as const;

export const CompleteNannyProfileScreen: React.FC<
  CompleteNannyProfileScreenProps
> = ({ googlePrefill, countryCode, onBack, onOtpSent }) => {
  const { requestOtp, session } = usePartner();
  const insets = useSafeAreaInsets();
  const { sheetProps, pickWithChooser } = useFileSourcePicker();

  // Personal
  const [fullName, setFullName] = useState(googlePrefill.name || '');
  const [email, setEmail] = useState(googlePrefill.email || '');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<string>('Female');
  const [photoUri, setPhotoUri] = useState<string | undefined>(
    googlePrefill.photoUrl,
  );

  // Location
  const [country] = useState('India');
  const [stateName] = useState('Karnataka');
  const [city] = useState('Bengaluru');
  const [locality, setLocality] = useState('');
  const [address, setAddress] = useState('');
  const [pincode, setPincode] = useState('');

  // Professional
  const [experienceYears, setExperienceYears] = useState('');
  const [previousExperience, setPreviousExperience] = useState('');
  const [languages, setLanguages] = useState('');
  const [ageGroups, setAgeGroups] = useState<string[]>(['Infant', 'Toddler']);
  const [skills, setSkills] = useState('');
  const [qualification, setQualification] = useState('');
  const [availability, setAvailability] = useState<string[]>(['Full-time']);
  const [expectedSalary, setExpectedSalary] = useState('');
  const [preferredLocation, setPreferredLocation] = useState('');

  // Documents & Emergency
  const [policeDocName, setPoliceDocName] = useState<string | null>(null);
  const [medicalDocName, setMedicalDocName] = useState<string | null>(null);
  const [identityDocName, setIdentityDocName] = useState<string | null>(null);
  const [addressDocName, setAddressDocName] = useState<string | null>(null);
  const [certificateName, setCertificateName] = useState<string | null>(null);
  const [emergencyContact, setEmergencyContact] = useState('');

  // Consent
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const cleanPhone = phoneDigits.replace(/\D/g, '').slice(0, 10);

  const completionPercent = useMemo(() => {
    const checks = [
      Boolean(fullName.trim()),
      Boolean(cleanPhone.length === 10),
      Boolean(city.trim()),
      Boolean(locality.trim()),
      Boolean(address.trim()),
      Boolean(experienceYears.trim()),
      Boolean(identityDocName),
      termsAccepted && privacyAccepted,
    ];
    const done = checks.filter(Boolean).length;
    return Math.round((done / checks.length) * 100);
  }, [
    fullName,
    cleanPhone,
    city,
    locality,
    address,
    experienceYears,
    identityDocName,
    termsAccepted,
    privacyAccepted,
  ]);

  const toggleItem = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    item: string,
  ) => {
    setList(prev =>
      prev.includes(item) ? prev.filter(x => x !== item) : [...prev, item],
    );
  };

  const handlePickPhoto = async () => {
    setErrorText(null);
    const res = await pickWithChooser({
      title: 'Upload Profile Photo',
      imagesOnly: true,
      useFrontCamera: true,
    });
    if (res.cancelled) {
      return;
    }
    if (res.error || !res.asset) {
      setErrorText(res.error || 'Unable to select photo.');
      return;
    }
    setPhotoUri(res.asset.uri);
    if (session?.accessToken) {
      try {
        await uploadKycDocument(session.accessToken, 'profile_photo', {
          uri: res.asset.uri,
          fileName: res.asset.fileName,
          type: res.asset.mimeType,
        });
      } catch (err) {
        setErrorText(
          err instanceof Error ? err.message : 'Failed to upload profile photo.',
        );
      }
    } else {
      queuePendingKycUpload('profile_photo', {
        uri: res.asset.uri,
        fileName: res.asset.fileName,
        type: res.asset.mimeType,
      });
    }
  };

  const handlePickDoc = async (
    docType: BackendKycDocType,
    setter: (name: string) => void,
    docLabel?: string,
  ) => {
    setErrorText(null);
    const res = await pickWithChooser({
      title: docLabel ? `Upload ${docLabel}` : 'Upload Document',
    });
    if (res.cancelled) {
      return;
    }
    if (res.error || !res.asset) {
      setErrorText(res.error || 'Unable to select document.');
      return;
    }
    if (session?.accessToken) {
      try {
        await uploadKycDocument(session.accessToken, docType, {
          uri: res.asset.uri,
          fileName: res.asset.fileName,
          type: res.asset.mimeType,
        });
      } catch (err) {
        setErrorText(
          err instanceof Error ? err.message : 'Failed to upload document.',
        );
        return;
      }
    } else {
      queuePendingKycUpload(docType, {
        uri: res.asset.uri,
        fileName: res.asset.fileName,
        type: res.asset.mimeType,
      });
    }
    setter(res.asset.fileName);
  };

  const handleNextStep = () => {
    setErrorText(null);
    if (step === 1) {
      if (!fullName.trim()) {
        setErrorText('Please enter your full name.');
        return;
      }
      const phoneErr = validatePhoneInput(countryCode, cleanPhone);
      if (phoneErr) {
        setErrorText(phoneErr);
        return;
      }
      if (!dob.trim()) {
        setErrorText('Please enter your date of birth.');
        return;
      }
    } else if (step === 2) {
      if (!locality.trim()) {
        setErrorText('Please enter your area / locality.');
        return;
      }
      if (!address.trim()) {
        setErrorText('Please enter your complete residential address.');
        return;
      }
      if (pincode.trim().length !== 6) {
        setErrorText('Please enter a valid 6-digit PIN code.');
        return;
      }
    } else if (step === 3) {
      if (!experienceYears.trim()) {
        setErrorText('Please enter your years of experience.');
        return;
      }
      if (!languages.trim()) {
        setErrorText('Please enter languages known.');
        return;
      }
      if (!skills.trim()) {
        setErrorText('Please enter your skills & specializations.');
        return;
      }
      if (!qualification.trim()) {
        setErrorText('Please enter your education qualification.');
        return;
      }
    } else if (step === 4) {
      if (!photoUri) {
        setErrorText('Please upload your profile photo.');
        return;
      }
      if (!policeDocName) {
        setErrorText('Please upload your Police Verification certificate.');
        return;
      }
      if (!medicalDocName) {
        setErrorText('Please upload your Medical Fitness certificate.');
        return;
      }
      if (!identityDocName) {
        setErrorText('Please upload your Identity Proof.');
        return;
      }
      if (!addressDocName) {
        setErrorText('Please upload your Address Proof.');
        return;
      }
      if (!emergencyContact.trim()) {
        setErrorText('Please enter emergency contact details.');
        return;
      }
    }
    setStep(prev => (prev < 5 ? ((prev + 1) as 1 | 2 | 3 | 4 | 5) : prev));
  };

  const handleSubmit = async () => {
    if (submitting) {
      return;
    }
    setErrorText(null);

    if (!fullName.trim()) {
      setErrorText('Please enter your full name.');
      return;
    }
    const phoneErr = validatePhoneInput(countryCode, cleanPhone);
    if (phoneErr) {
      setErrorText(phoneErr);
      return;
    }
    if (!city.trim() || !locality.trim()) {
      setErrorText('Please enter your city and area/locality.');
      return;
    }
    if (!termsAccepted || !privacyAccepted) {
      setErrorText('Please accept the Terms & Conditions and Privacy Policy.');
      return;
    }

    const apiPhone = buildApiPhone(countryCode, cleanPhone);
    setSubmitting(true);
    try {
      const res = await requestOtp(apiPhone, 'register');
      const demoOtp = res.demoOtp ?? res.demoHint;
      onOtpSent({
        mode: 'signup',
        apiPhone,
        countryCode,
        phoneDigits: cleanPhone,
        formattedPhone: formatDisplayPhone(countryCode, cleanPhone),
        challengeId: res.challengeId,
        expiresInSeconds: res.expiresInSeconds,
        demoMode: res.demoMode ?? Boolean(demoOtp),
        demoOtp,
        name: fullName.trim(),
        city: city.trim(),
        locality: locality.trim(),
      });
    } catch (err) {
      setErrorText(
        err instanceof Error
          ? err.message
          : 'Unable to send verification OTP right now.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => {
            if (step > 1) {
              setStep(prev => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4 | 5) : prev));
            } else {
              onBack();
            }
          }}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Back">
          <ArrowLeft size={20} color={Colors.midnightNavy} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Complete Your Nanny Profile</Text>
          <Text style={styles.subtitle}>
            Tell us more about yourself to become an Appuge partner.
          </Text>
        </View>
      </View>

      <View style={styles.progressWrap}>
        <View style={styles.progressTrack}>
          <View
            style={[styles.progressFill, { width: `${(step / 5) * 100}%` }]}
          />
        </View>
        <Text style={styles.progressText}>Step {step} of 5</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {/* 1. PERSONAL INFORMATION */}
        {step === 1 && (
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <User size={16} color={Colors.forestDeep} />
            <Text style={styles.sectionTitle}>Personal Information</Text>
          </View>

          <View style={styles.photoRow}>
            <View style={styles.avatar}>
              {(() => {
                const resolvedPhoto =
                  typeof resolveAuthorizedImageSource === 'function'
                    ? resolveAuthorizedImageSource(photoUri, session?.accessToken)
                    : photoUri
                      ? { uri: photoUri }
                      : undefined;
                return resolvedPhoto ? (
                  <Image source={resolvedPhoto} style={styles.avatarImg} />
                ) : (
                  <Camera size={22} color={Colors.inkMuted} />
                );
              })()}
            </View>
            <TouchableOpacity style={styles.outlineBtn} onPress={handlePickPhoto}>
              <Text style={styles.outlineBtnText}>
                {photoUri ? 'Change Photo' : 'Upload Profile Photo'}
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>FULL NAME *</Text>
          <TextInput
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="Full legal name"
            placeholderTextColor={Colors.inkSubtle}
          />

          <Text style={styles.label}>EMAIL ADDRESS</Text>
          <TextInput
            style={[
              styles.input,
              Boolean(googlePrefill.email) && styles.readonlyInput,
            ]}
            value={email}
            onChangeText={setEmail}
            editable={!googlePrefill.email}
            placeholder="Email address"
            keyboardType="email-address"
            placeholderTextColor={Colors.inkSubtle}
          />

          <Text style={styles.label}>MOBILE NUMBER ({countryCode}) *</Text>
          <TextInput
            style={styles.input}
            value={cleanPhone}
            onChangeText={setPhoneDigits}
            placeholder="10-digit mobile number"
            keyboardType="phone-pad"
            maxLength={10}
            placeholderTextColor={Colors.inkSubtle}
          />

          <Text style={styles.label}>DATE OF BIRTH</Text>
          <TextInput
            style={styles.input}
            value={dob}
            onChangeText={setDob}
            placeholder="DD/MM/YYYY"
            placeholderTextColor={Colors.inkSubtle}
          />

          <Text style={styles.label}>GENDER</Text>
          <View style={styles.chipRow}>
            {GENDER_OPTIONS.map(opt => (
              <TouchableOpacity
                key={opt}
                style={[styles.chip, gender === opt && styles.chipActive]}
                onPress={() => setGender(opt)}>
                <Text
                  style={[
                    styles.chipText,
                    gender === opt && styles.chipTextActive,
                  ]}>
                  {opt}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        )}

        {/* 2. LOCATION DETAILS */}
        {step === 2 && (
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <MapPin size={16} color={Colors.forestDeep} />
            <Text style={styles.sectionTitle}>Location Details</Text>
          </View>

          <View style={styles.row}>
            <View style={styles.half}>
              <Text style={styles.label}>COUNTRY</Text>
              <TextInput
                style={[styles.input, styles.readonlyInput]}
                value={country}
                editable={false}
              />
            </View>
            <View style={styles.half}>
              <Text style={styles.label}>STATE</Text>
              <TextInput
                style={[styles.input, styles.readonlyInput]}
                value={stateName}
                editable={false}
              />
            </View>
          </View>

          <View style={styles.row}>
            <View style={styles.half}>
              <Text style={styles.label}>CITY *</Text>
              <TextInput
                style={[styles.input, styles.readonlyInput]}
                value={city}
                editable={false}
              />
            </View>
            <View style={styles.half}>
              <Text style={styles.label}>AREA / LOCALITY *</Text>
              <TextInput
                style={styles.input}
                value={locality}
                onChangeText={setLocality}
                placeholder="Indiranagar"
                placeholderTextColor={Colors.inkSubtle}
              />
            </View>
          </View>

          <Text style={styles.label}>COMPLETE RESIDENTIAL ADDRESS</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={address}
            onChangeText={setAddress}
            placeholder="House/Flat no., Street, Landmark"
            multiline
            placeholderTextColor={Colors.inkSubtle}
          />

          <Text style={styles.label}>PIN CODE</Text>
          <TextInput
            style={styles.input}
            value={pincode}
            onChangeText={setPincode}
            placeholder="560038"
            keyboardType="number-pad"
            maxLength={6}
            placeholderTextColor={Colors.inkSubtle}
          />
        </View>
        )}

        {/* 3. PROFESSIONAL DETAILS */}
        {step === 3 && (
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <ShieldCheck size={16} color={Colors.forestDeep} />
            <Text style={styles.sectionTitle}>Professional Details</Text>
          </View>

          <View style={styles.row}>
            <View style={styles.half}>
              <Text style={styles.label}>YEARS OF EXPERIENCE</Text>
              <TextInput
                style={styles.input}
                value={experienceYears}
                onChangeText={setExperienceYears}
                placeholder="e.g. 3"
                keyboardType="number-pad"
                placeholderTextColor={Colors.inkSubtle}
              />
            </View>
            <View style={styles.half}>
              <Text style={styles.label}>EXPECTED SALARY (₹/MO)</Text>
              <TextInput
                style={styles.input}
                value={expectedSalary}
                onChangeText={setExpectedSalary}
                placeholder="e.g. 18000"
                keyboardType="number-pad"
                placeholderTextColor={Colors.inkSubtle}
              />
            </View>
          </View>

          <Text style={styles.label}>PREVIOUS EMPLOYMENT EXPERIENCE</Text>
          <TextInput
            style={styles.input}
            value={previousExperience}
            onChangeText={setPreviousExperience}
            placeholder="Brief summary of past childcare roles"
            placeholderTextColor={Colors.inkSubtle}
          />

          <Text style={styles.label}>LANGUAGES KNOWN</Text>
          <TextInput
            style={styles.input}
            value={languages}
            onChangeText={setLanguages}
            placeholder="English, Hindi, Kannada"
            placeholderTextColor={Colors.inkSubtle}
          />

          <Text style={styles.label}>CHILD AGE GROUPS</Text>
          <View style={styles.chipRow}>
            {AGE_GROUP_OPTIONS.map(ag => {
              const active = ageGroups.includes(ag);
              return (
                <TouchableOpacity
                  key={ag}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => toggleItem(ageGroups, setAgeGroups, ag)}>
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}>
                    {ag}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>AVAILABILITY</Text>
          <View style={styles.chipRow}>
            {AVAILABILITY_OPTIONS.map(av => {
              const active = availability.includes(av);
              return (
                <TouchableOpacity
                  key={av}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => toggleItem(availability, setAvailability, av)}>
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}>
                    {av}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>SKILLS & SPECIALIZATIONS</Text>
          <TextInput
            style={styles.input}
            value={skills}
            onChangeText={setSkills}
            placeholder="Infant care, meal prep, sleep training"
            placeholderTextColor={Colors.inkSubtle}
          />

          <Text style={styles.label}>EDUCATION QUALIFICATION</Text>
          <TextInput
            style={styles.input}
            value={qualification}
            onChangeText={setQualification}
            placeholder="Highest qualification"
            placeholderTextColor={Colors.inkSubtle}
          />

          <Text style={styles.label}>PREFERRED WORKING LOCATION</Text>
          <TextInput
            style={styles.input}
            value={preferredLocation}
            onChangeText={setPreferredLocation}
            placeholder="Preferred areas"
            placeholderTextColor={Colors.inkSubtle}
          />
        </View>
        )}

        {/* 4. DOCUMENTS & EMERGENCY */}
        {step === 4 && (
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <FileText size={16} color={Colors.forestDeep} />
            <Text style={styles.sectionTitle}>Documents & Emergency</Text>
          </View>

          {/* 1. Profile Photo */}
          <View style={styles.photoRow}>
            <View style={styles.avatar}>
              {(() => {
                const resolvedPhoto =
                  typeof resolveAuthorizedImageSource === 'function'
                    ? resolveAuthorizedImageSource(photoUri, session?.accessToken)
                    : photoUri
                      ? { uri: photoUri }
                      : undefined;
                return resolvedPhoto ? (
                  <Image source={resolvedPhoto} style={styles.avatarImg} />
                ) : (
                  <Camera size={22} color={Colors.inkMuted} />
                );
              })()}
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.docTitle}>Profile Photo</Text>
              <Text style={styles.docSubtitle}>Upload your profile photo</Text>
              <TouchableOpacity
                style={styles.uploadOutlineBtn}
                onPress={handlePickPhoto}>
                <Camera size={14} color={Colors.forestDeep} />
                <Text style={styles.uploadOutlineText}>
                  {photoUri ? 'Change Photo' : 'Upload Photo'}
                </Text>
              </TouchableOpacity>
              <Text style={styles.docHint}>JPEG, PNG, or WebP image</Text>
            </View>
          </View>

          {[
            {
              title: 'Police Verification',
              desc: 'Upload police verification certificate',
              fileName: policeDocName,
              onPress: () =>
                handlePickDoc(
                  'police_verification',
                  setPoliceDocName,
                  'Police Verification',
                ),
            },
            {
              title: 'Medical Fitness',
              desc: 'Upload medical fitness certificate',
              fileName: medicalDocName,
              onPress: () =>
                handlePickDoc(
                  'medical_fitness',
                  setMedicalDocName,
                  'Medical Fitness',
                ),
            },
            {
              title: 'Identity Proof',
              desc: 'Upload identity proof (Aadhaar, PAN, etc.)',
              fileName: identityDocName,
              onPress: () =>
                handlePickDoc(
                  'identity_proof',
                  setIdentityDocName,
                  'Identity Proof',
                ),
            },
            {
              title: 'Address Proof',
              desc: 'Upload address proof (Aadhaar, utility bill, etc.)',
              fileName: addressDocName,
              onPress: () =>
                handlePickDoc(
                  'address_proof',
                  setAddressDocName,
                  'Address Proof',
                ),
            },
            {
              title: 'Experience Certificate (Optional)',
              desc: 'Upload experience certificate',
              fileName: certificateName,
              onPress: () =>
                handlePickDoc(
                  'experience_certificate',
                  setCertificateName,
                  'Experience Certificate',
                ),
            },
          ].map(item => (
            <View key={item.title} style={styles.docCard}>
              <View style={styles.docCardHeader}>
                <FileText size={16} color={Colors.forestDeep} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.docTitle}>{item.title}</Text>
                  <Text style={styles.docSubtitle}>
                    {item.fileName ? `Selected: ${item.fileName}` : item.desc}
                  </Text>
                </View>
                {item.fileName ? (
                  <CheckCircle2 size={16} color={Colors.forestDeep} />
                ) : null}
              </View>
              <TouchableOpacity
                style={styles.uploadOutlineBtn}
                onPress={item.onPress}>
                <Text style={styles.uploadOutlineText}>
                  {item.fileName ? 'Replace Document' : 'Upload Document'}
                </Text>
              </TouchableOpacity>
              <Text style={styles.docHint}>PDF, JPEG, PNG, or WebP</Text>
            </View>
          ))}

          <Text style={styles.label}>EMERGENCY CONTACT DETAILS</Text>
          <TextInput
            style={styles.input}
            value={emergencyContact}
            onChangeText={setEmergencyContact}
            placeholder="Name & phone number"
            placeholderTextColor={Colors.inkSubtle}
          />
        </View>
        )}

        {/* 5. CONSENT & SUBMIT */}
        {step === 5 && (
        <View style={styles.card}>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>
              I accept the Terms and Conditions
            </Text>
            <Switch
              value={termsAccepted}
              onValueChange={setTermsAccepted}
              trackColor={{ false: Colors.border, true: Colors.sage }}
              thumbColor={Colors.ivory}
            />
          </View>

          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>I accept the Privacy Policy</Text>
            <Switch
              value={privacyAccepted}
              onValueChange={setPrivacyAccepted}
              trackColor={{ false: Colors.border, true: Colors.sage }}
              thumbColor={Colors.ivory}
            />
          </View>

          {errorText ? (
            <View style={authStyles.errorBanner}>
              <Text style={authStyles.errorText}>{errorText}</Text>
            </View>
          ) : null}
        </View>
        )}

      </ScrollView>

      <View style={styles.footer}>
        {errorText ? (
          <View style={[authStyles.errorBanner, { marginBottom: 8 }]}>
            <Text style={authStyles.errorText}>{errorText}</Text>
          </View>
        ) : null}
        {step < 5 ? (
          <AtelierButton
            label="Continue"
            onPress={handleNextStep}
          />
        ) : (
          <AtelierButton
            label={submitting ? 'Submitting...' : 'Submit Registration'}
            onPress={handleSubmit}
            loading={submitting}
            disabled={submitting}
          />
        )}
      </View>
      <FileSourcePickerSheet {...sheetProps} />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ivory },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceWarm,
  },
  title: {
    fontFamily: FontFamilies.serif,
    fontSize: 20,
    color: Colors.midnightNavy,
  },
  subtitle: {
    fontFamily: FontFamilies.sans,
    fontSize: 12,
    color: Colors.inkMuted,
  },
  progressWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surfaceWarm,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.forestDeep,
  },
  progressText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: Colors.forestDeep,
  },
  scrollContent: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
    paddingBottom: Spacing.xxxl,
    width: '100%',
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  sectionTitle: {
    fontFamily: FontFamilies.serif,
    fontSize: 17,
    color: Colors.midnightNavy,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: 4,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.surfaceWarm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  avatarImg: { width: 56, height: 56 },
  outlineBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.forestDeep,
  },
  outlineBtnText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: Colors.forestDeep,
  },
  label: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 11,
    color: Colors.inkMuted,
    marginTop: 4,
  },
  input: {
    backgroundColor: Colors.ivory,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontFamily: FontFamilies.sans,
    fontSize: 14,
    color: Colors.midnightNavy,
  },
  readonlyInput: {
    backgroundColor: Colors.surfaceWarm,
    color: Colors.inkMuted,
  },
  textArea: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  row: { flexDirection: 'row', gap: Spacing.sm },
  half: { flex: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.ivory,
  },
  chipActive: {
    backgroundColor: Colors.forestDeep,
    borderColor: Colors.forestDeep,
  },
  chipText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 12,
    color: Colors.midnightNavy,
  },
  chipTextActive: { color: Colors.ivory },
  docBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: Spacing.md,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.ivory,
  },
  docBtnText: {
    flex: 1,
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: Colors.midnightNavy,
  },
  docCard: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.md,
    padding: Spacing.md,
    backgroundColor: Colors.ivory,
    gap: 8,
  },
  docCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  docTitle: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: Colors.midnightNavy,
  },
  docSubtitle: {
    fontFamily: FontFamilies.sans,
    fontSize: 12,
    color: Colors.inkMuted,
  },
  docHint: {
    fontFamily: FontFamilies.sans,
    fontSize: 11,
    color: Colors.inkSubtle,
    textAlign: 'center',
  },
  uploadOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.forestDeep,
    backgroundColor: Colors.surfaceWarm,
  },
  uploadOutlineText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: Colors.forestDeep,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  toggleLabel: {
    flex: 1,
    fontFamily: FontFamilies.sans,
    fontSize: 13,
    color: Colors.midnightNavy,
  },
  footer: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.ivory,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
});
