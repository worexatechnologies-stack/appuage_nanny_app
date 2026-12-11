import React, { useEffect, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  HeartPulse,
  Home,
  PhoneCall,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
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
  AtelierTextInput,
  FileSourcePickerSheet,
  GentleEntrance,
  HairlineDivider,
  ProgressBar,
  SelectionChip,
  StatusBadge,
  StatusTone,
  UploadSlotCard,
  useFileSourcePicker,
} from '../ui';
import {
  ADDRESS_DOC_TYPES,
  BACKGROUND_CONSENT_SUMMARY,
  FITNESS_REQUIREMENTS,
  IDENTITY_DOC_TYPES,
} from '../../data/constants';
import {
  EmployerReference,
  ScreeningChecklistStatus,
  VerificationState,
} from '../../types/domain';
import { usePartner } from '../../context/PartnerContext';
import { countVerificationItemsReady } from '../../utils/formatting';
import { PARTNER_ENV_CONFIG } from '../../services/api/config';
import { ProtectedDocumentPreview } from './ProtectedDocumentPreview';

type SubScreen =
  | 'overview'
  | 'identity'
  | 'address'
  | 'references'
  | 'consent'
  | 'fitness'
  | 'police'
  | 'verificationPhoto';

interface VerificationCentreContentProps {
  onClose?: () => void;
  onContactSupport?: () => void;
}

function getChecklistBadge(status: ScreeningChecklistStatus): {
  label: string;
  tone: StatusTone;
  icon: 'check' | 'clock' | 'alert' | 'sparkle';
} {
  switch (status) {
    case 'VERIFIED':
      return { label: 'Verified', tone: 'verified', icon: 'check' };
    case 'ACTION_REQUIRED':
      return { label: 'Needs update', tone: 'danger', icon: 'alert' };
    case 'UNDER_REVIEW':
      return { label: 'In review', tone: 'gold', icon: 'clock' };
    case 'SUBMITTED':
      return { label: 'Submitted', tone: 'active', icon: 'check' };
    case 'IN_PROGRESS':
      return { label: 'In progress', tone: 'pending', icon: 'clock' };
    case 'NOT_APPLICABLE':
      return { label: 'Not applicable', tone: 'neutral', icon: 'check' };
    case 'NOT_STARTED':
    default:
      return { label: 'Required', tone: 'neutral', icon: 'clock' };
  }
}

function getHeroMeta(state: VerificationState): {
  tone: StatusTone;
  badgeLabel: string;
  bg: string;
  titleColor: string;
} {
  switch (state) {
    case 'APPROVED':
      return {
        tone: 'verified',
        badgeLabel: 'Verified Partner',
        bg: Colors.forestDeep,
        titleColor: Colors.inkInverse,
      };
    case 'ADDITIONAL_INFO_REQUIRED':
      return {
        tone: 'danger',
        badgeLabel: 'Action Required',
        bg: Colors.terracottaPale,
        titleColor: Colors.terracottaDeep,
      };
    case 'REJECTED':
      return {
        tone: 'danger',
        badgeLabel: 'Application Declined',
        bg: Colors.dangerBg,
        titleColor: Colors.dangerText,
      };
    case 'EXPIRED':
      return {
        tone: 'warning',
        badgeLabel: 'Renewal Needed',
        bg: Colors.goldPale,
        titleColor: Colors.goldDeep,
      };
    case 'UNDER_REVIEW':
    case 'SUBMITTED':
      return {
        tone: 'gold',
        badgeLabel: state === 'SUBMITTED' ? 'Submitted' : 'Under Review',
        bg: Colors.ivoryWarm,
        titleColor: Colors.forestDeep,
      };
    case 'IN_PROGRESS':
      return {
        tone: 'pending',
        badgeLabel: 'In Progress',
        bg: Colors.ivoryWarm,
        titleColor: Colors.forestDeep,
      };
    case 'NOT_STARTED':
    default:
      return {
        tone: 'neutral',
        badgeLabel: 'Not Started',
        bg: Colors.ivoryWarm,
        titleColor: Colors.forestDeep,
      };
  }
}

export const VerificationCentreContent: React.FC<
  VerificationCentreContentProps
> = ({ onClose, onContactSupport }) => {
  const {
    profile,
    session,
    highlightedVerificationDocType,
    setHighlightedVerificationDocType,
    enterDemoSandbox,
    approveCurrentDemoAccount,
    submitScreeningDocument,
    saveEmployerReferences,
    submitBackgroundConsent,
    submitFitnessVerification,
    uploadProfilePhoto,
    uploadWizardKycDoc,
    submitVerificationForReview,
  } = usePartner();

  const verification = profile?.verification;
  const [subScreen, setSubScreen] = useState<SubScreen>('overview');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fitNoteName, setFitNoteName] = useState<string | undefined>(
    verification?.fitnessVerification.fitnessDocName,
  );
  const [verifPhotoUri, setVerifPhotoUri] = useState<string | undefined>(
    verification?.verificationPhoto?.photoUrl,
  );
  const [verifPhotoName, setVerifPhotoName] = useState<string | undefined>(
    verification?.verificationPhoto?.fileName,
  );
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [uploadSuccessMsg, setUploadSuccessMsg] = useState<string | null>(null);
  const [docSaved, setDocSaved] = useState(false);
  const [policeUploaded, setPoliceUploaded] = useState(
    Boolean(profile?.kycDocuments?.policeVerification),
  );
  const [policeFileName, setPoliceFileName] = useState<string | undefined>(
    profile?.kycDocuments?.policeVerification?.name ||
      profile?.kycDocuments?.policeVerification?.fileName,
  );
  const { sheetProps, pickWithChooser } = useFileSourcePicker();

  // Identity / Address form state
  const [idDocType, setIdDocType] = useState<string>(
    verification?.identityProof.documentType || 'Aadhaar Card',
  );
  const [idFront, setIdFront] = useState(
    Boolean(verification?.identityProof.hasFront),
  );
  const [idBack, setIdBack] = useState(
    Boolean(verification?.identityProof.hasBack),
  );

  const [addrDocType, setAddrDocType] = useState<string>(
    verification?.addressProof.documentType || 'Rental Agreement',
  );
  const [addrFront, setAddrFront] = useState(
    Boolean(verification?.addressProof.hasFront),
  );
  const [addrBack, setAddrBack] = useState(
    Boolean(verification?.addressProof.hasBack),
  );

  // References state
  const [refNotApplicable, setRefNotApplicable] = useState(
    Boolean(verification?.employerReferences.notApplicable),
  );
  const [refItems, setRefItems] = useState<EmployerReference[]>(
    verification?.employerReferences.items || [],
  );
  const [refName, setRefName] = useState('');
  const [refRole] = useState('Family Employer');
  const [refDuration, setRefDuration] = useState('');
  const [refPhone, setRefPhone] = useState('');

  // Background consent state
  const [consentChecked, setConsentChecked] = useState(
    Boolean(verification?.backgroundConsent.consentSubmitted),
  );

  // Fitness state
  const [fitGeneral, setFitGeneral] = useState(
    Boolean(verification?.fitnessVerification.generalFitnessDeclared),
  );
  const [fitImmunity, setFitImmunity] = useState(
    Boolean(verification?.fitnessVerification.immunizationReady),
  );
  const [fitNoteUploaded, setFitNoteUploaded] = useState(
    Boolean(verification?.fitnessVerification.hasFitnessNote),
  );

  useEffect(() => {
    if (!verification) {
      return;
    }
    setIdDocType(verification.identityProof.documentType || 'Aadhaar Card');
    setIdFront(prev => prev || verification.identityProof.hasFront);
    setIdBack(prev => prev || verification.identityProof.hasBack);

    setAddrDocType(verification.addressProof.documentType || 'Rental Agreement');
    setAddrFront(prev => prev || verification.addressProof.hasFront);
    setAddrBack(prev => prev || verification.addressProof.hasBack);

    setRefNotApplicable(verification.employerReferences.notApplicable);
    setRefItems(verification.employerReferences.items);

    setConsentChecked(verification.backgroundConsent.consentSubmitted);
    setFitGeneral(verification.fitnessVerification.generalFitnessDeclared);
    setFitImmunity(verification.fitnessVerification.immunizationReady);
    setFitNoteUploaded(verification.fitnessVerification.hasFitnessNote);

    if (profile?.kycDocuments?.policeVerification) {
      setPoliceUploaded(true);
      setPoliceFileName(
        profile.kycDocuments.policeVerification.name ||
          profile.kycDocuments.policeVerification.fileName ||
          'police_verification',
      );
    }
  }, [verification, profile?.kycDocuments]);

  useEffect(() => {
    if (!highlightedVerificationDocType) {
      return;
    }
    const norm = highlightedVerificationDocType.trim().toLowerCase();
    const targetMap: Record<string, SubScreen> = {
      identity_proof: 'identity',
      identity: 'identity',
      address_proof: 'address',
      address: 'address',
      medical_fitness: 'fitness',
      fitness: 'fitness',
      police_verification: 'police',
      police: 'police',
      profile_photo: 'verificationPhoto',
      verificationphoto: 'verificationPhoto',
    };
    const nextScreen = targetMap[norm];
    if (nextScreen) {
      setSubScreen(nextScreen);
      setHighlightedVerificationDocType(null);
    }
  }, [highlightedVerificationDocType, setHighlightedVerificationDocType]);

  if (!verification) {
    return null;
  }

  const { readyCount, total } = countVerificationItemsReady(verification);
  const progressPct = Math.round((readyCount / total) * 100);
  const hero = getHeroMeta(verification.overallState);
  const isApproved = verification.overallState === 'APPROVED';

  const policeDocRecord = profile?.kycDocuments?.policeVerification;
  const policeStatusUpper = (policeDocRecord?.reviewStatus || '').trim().toUpperCase();
  const policeChecklistStatus: ScreeningChecklistStatus =
    policeStatusUpper === 'APPROVED' || policeStatusUpper === 'VERIFIED'
      ? 'VERIFIED'
      : policeStatusUpper === 'REJECTED' ||
          policeStatusUpper === 'DECLINED' ||
          policeStatusUpper === 'ACTION_REQUIRED'
        ? 'ACTION_REQUIRED'
        : policeStatusUpper === 'UNDER_REVIEW' || policeStatusUpper === 'IN_REVIEW'
          ? 'UNDER_REVIEW'
          : policeUploaded || policeStatusUpper === 'PENDING' || policeStatusUpper === 'SUBMITTED'
            ? 'SUBMITTED'
            : 'NOT_STARTED';

  const activeDocRecord =
    subScreen === 'identity'
      ? profile?.kycDocuments?.identityProof
      : subScreen === 'address'
        ? profile?.kycDocuments?.addressProof
        : subScreen === 'fitness'
          ? profile?.kycDocuments?.medicalFitness
          : subScreen === 'police'
            ? profile?.kycDocuments?.policeVerification
            : null;
  const activeReviewNote =
    subScreen === 'identity'
      ? verification.identityProof.reviewerNote || activeDocRecord?.reviewNote
      : subScreen === 'address'
        ? verification.addressProof.reviewerNote || activeDocRecord?.reviewNote
        : subScreen === 'fitness'
          ? verification.fitnessVerification.reviewerNote || activeDocRecord?.reviewNote
          : subScreen === 'police'
            ? activeDocRecord?.reviewNote
            : null;

  const idConfig = IDENTITY_DOC_TYPES.find(d => d.type === idDocType) || IDENTITY_DOC_TYPES[0];
  const addrConfig =
    ADDRESS_DOC_TYPES.find(d => d.type === addrDocType) || ADDRESS_DOC_TYPES[0];

  const handleSaveDoc = async (kind: 'identity' | 'address') => {
    setErrorMsg(null);
    if (kind === 'identity') {
      if (!idFront || (idConfig.requiresBack && !idBack)) {
        setErrorMsg(
          idConfig.requiresBack
            ? `Upload both front and back of your ${idDocType}.`
            : `Upload a clear photo of your ${idDocType}.`,
        );
        return;
      }
      setBusy(true);
      try {
        await submitScreeningDocument('identity', {
          status: 'SUBMITTED',
          documentType: idDocType,
          hasFront: true,
          hasBack: idBack,
          requiresBack: idConfig.requiresBack,
          frontPreviewLabel: `${idDocType} front attached`,
          backPreviewLabel: idBack ? `${idDocType} back attached` : undefined,
        });
        setDocSaved(true);
        setSubScreen('overview');
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Unable to save document. Please try again.',
        );
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!addrFront || (addrConfig.requiresBack && !addrBack)) {
      setErrorMsg(
        addrConfig.requiresBack
          ? `Upload both sides of your ${addrDocType}.`
          : `Upload your ${addrDocType}.`,
      );
      return;
    }
    setBusy(true);
    try {
      await submitScreeningDocument('address', {
        status: 'SUBMITTED',
        documentType: addrDocType,
        hasFront: true,
        hasBack: addrBack,
        requiresBack: addrConfig.requiresBack,
        frontPreviewLabel: `${addrDocType} page attached`,
        backPreviewLabel: addrBack ? `${addrDocType} back attached` : undefined,
      });
      setDocSaved(true);
      setSubScreen('overview');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to save document. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleAddReference = () => {
    setErrorMsg(null);
    const digits = refPhone.replace(/\D/g, '');
    if (refName.trim().length < 2) {
      setErrorMsg('Enter reference person name.');
      return;
    }
    if (digits.length < 10) {
      setErrorMsg('Enter a valid 10-digit reference phone number.');
      return;
    }
    const next: EmployerReference = {
      id: `ref-${Date.now()}`,
      contactName: refName.trim(),
      familyOrRole: refRole.trim() || 'Family Employer',
      durationText: refDuration.trim() || '1 year',
      phone: digits.slice(-10),
      city: profile?.city || 'Bengaluru',
    };
    setRefItems(prev => [...prev, next]);
    setRefName('');
    setRefDuration('');
    setRefPhone('');
  };

  const handleSaveReferences = async () => {
    setErrorMsg(null);
    if (!refNotApplicable && refItems.length === 0) {
      setErrorMsg('Add at least one reference or select Not applicable.');
      return;
    }
    setBusy(true);
    try {
      await saveEmployerReferences({
        notApplicable: refNotApplicable,
        items: refItems,
      });
      setSubScreen('overview');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to save references. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveConsent = async () => {
    setErrorMsg(null);
    if (!consentChecked) {
      setErrorMsg('Please confirm consent before saving.');
      return;
    }
    setBusy(true);
    try {
      await submitBackgroundConsent(true);
      setSubScreen('overview');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to save consent. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveFitness = async () => {
    setErrorMsg(null);
    if (!fitGeneral || !fitImmunity) {
      setErrorMsg('Confirm both fitness readiness checks to continue.');
      return;
    }
    setBusy(true);
    try {
      await submitFitnessVerification({
        generalFitnessDeclared: fitGeneral,
        immunizationReady: fitImmunity,
        hasFitnessNote: fitNoteUploaded,
      });
      setSubScreen('overview');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to save fitness verification. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleFinalSubmit = async () => {
    setErrorMsg(null);
    if (readyCount < total) {
      setErrorMsg(
        `Please complete all ${total} required items (${readyCount} of ${total} done) before submitting for review.`,
      );
      return;
    }
    setBusy(true);
    try {
      const ok = await submitVerificationForReview();
      if (ok) {
        onClose?.();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleOpenApprovedDemo = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const presetIds = new Set([
        'nan-lakshmi',
        'nan-anita',
        'nan-meera',
        'nan-kavya',
        'nan-pooja',
      ]);
      if (profile && !presetIds.has(profile.id)) {
        await approveCurrentDemoAccount();
      } else {
        await enterDemoSandbox('verified');
      }
      onClose?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to open approved demo.',
      );
    } finally {
      setBusy(false);
    }
  };

  const renderChecklistRow = (
    key: Exclude<SubScreen, 'overview'>,
    indexNum: number,
    title: string,
    subtitle: string,
    status: ScreeningChecklistStatus,
    icon: React.ReactNode,
  ) => {
    const badge = getChecklistBadge(status);
    const flagged = status === 'ACTION_REQUIRED';
    return (
      <TouchableOpacity
        key={key}
        style={[styles.checkRow, flagged && styles.checkRowFlagged]}
        onPress={() => {
          setErrorMsg(null);
          setSubScreen(key);
        }}
        activeOpacity={0.82}
        accessibilityRole="button"
        testID={`verif-row-${key}`}>
        <View style={styles.checkLeft}>
          <View
            style={[
              styles.checkIconBox,
              status === 'VERIFIED' && { backgroundColor: Colors.sagePale },
              flagged && { backgroundColor: Colors.dangerBg },
            ]}>
            {icon}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={Typography.bodyStrong}>
              {indexNum}. {title}
            </Text>
            <Text style={Typography.caption} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
        </View>
        <View style={styles.checkRight}>
          <StatusBadge
            compact
            tone={badge.tone}
            icon={badge.icon}
            label={badge.label}
          />
          <ChevronRight size={16} color={Colors.inkSubtle} />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.root}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        {subScreen !== 'overview' ? (
          <View style={styles.subTopLeft}>
            <TouchableOpacity
              onPress={() => {
                setErrorMsg(null);
                setSubScreen('overview');
              }}
              style={styles.iconAction}
              accessibilityRole="button"
              accessibilityLabel="Back to Your Verification">
              <ArrowLeft size={20} color={Colors.forestDeep} />
            </TouchableOpacity>
            <Text style={[Typography.sectionTitle, { flex: 1 }]} numberOfLines={1}>
              {subScreen === 'identity'
                ? 'Identity Proof'
                : subScreen === 'address'
                  ? 'Address Proof'
                  : subScreen === 'references'
                    ? 'Employer References'
                    : subScreen === 'consent'
                      ? 'Background Consent'
                      : subScreen === 'police'
                        ? 'Police Verification'
                        : subScreen === 'verificationPhoto'
                          ? 'Profile Photo'
                          : 'Fitness Verification'}
            </Text>
          </View>
        ) : (
          <Text style={Typography.screenTitle}>Your Verification</Text>
        )}

        {onClose ? (
          <TouchableOpacity
            onPress={onClose}
            style={styles.iconAction}
            accessibilityRole="button"
            accessibilityLabel="Close verification">
            <X size={20} color={Colors.forestDeep} />
          </TouchableOpacity>
        ) : null}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {subScreen === 'overview' && (
          <GentleEntrance style={styles.stack}>
            {/* Status Panel across all 8 states */}
            <View style={[styles.heroCard, { backgroundColor: hero.bg }]}>
              <View style={styles.heroTopRow}>
                <StatusBadge
                  tone={hero.tone}
                  icon={
                    isApproved
                      ? 'shield'
                      : verification.overallState === 'ADDITIONAL_INFO_REQUIRED' ||
                          verification.overallState === 'REJECTED'
                        ? 'alert'
                        : 'clock'
                  }
                  label={hero.badgeLabel}
                />
                <Text
                  style={[
                    Typography.captionStrong,
                    isApproved && { color: Colors.sageLight },
                  ]}>
                  {readyCount} of {total} items
                </Text>
              </View>

              <Text style={[styles.heroHeadline, { color: hero.titleColor }]}>
                {verification.statusHeadline}
              </Text>
              <Text
                style={[
                  Typography.body,
                  isApproved && { color: 'rgba(255,253,249,0.85)' },
                ]}>
                {verification.statusMessage}
              </Text>

              <ProgressBar
                progressPct={isApproved ? 100 : progressPct}
                tintColor={isApproved ? Colors.sand : Colors.forestDeep}
                trackColor={
                  isApproved ? 'rgba(255,253,249,0.2)' : Colors.ivoryDeep
                }
                height={6}
              />

              {verification.overallState === 'ADDITIONAL_INFO_REQUIRED' &&
              verification.actionRequiredReason ? (
                <View style={styles.actionHighlight}>
                  <AlertTriangle size={16} color={Colors.terracottaDeep} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={Typography.bodyStrong}>Item needing attention</Text>
                    <Text style={Typography.caption}>
                      {verification.actionRequiredReason}
                    </Text>
                  </View>
                  {verification.actionRequiredItemKey ? (
                    <TouchableOpacity
                      style={styles.fixPill}
                      onPress={() =>
                        setSubScreen(verification.actionRequiredItemKey!)
                      }>
                      <Text style={styles.fixPillText}>Fix now</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : null}

              {verification.overallState === 'REJECTED' &&
              verification.rejectionReason ? (
                <View style={styles.actionHighlight}>
                  <AlertTriangle size={16} color={Colors.dangerText} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={Typography.bodyStrong}>Reason from review team</Text>
                    <Text style={Typography.caption}>
                      {verification.rejectionReason}
                    </Text>
                    {onContactSupport ? (
                      <TouchableOpacity onPress={onContactSupport}>
                        <Text style={styles.supportLink}>
                          {verification.permittedNextAction || 'Contact Appuge Support'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              ) : null}
            </View>

            {/* Compact 5-item Screening Checklist */}
            <View style={styles.checklistWrap}>
              <Text style={Typography.label}>VERIFICATION CHECKLIST</Text>

              {renderChecklistRow(
                'identity',
                1,
                'Identity proof',
                verification.identityProof.reviewerNote ||
                  verification.identityProof.documentType ||
                  'Aadhaar Card or Voter ID',
                verification.identityProof.status,
                <ShieldCheck size={18} color={Colors.forestDeep} />,
              )}
              <HairlineDivider />

              {renderChecklistRow(
                'address',
                2,
                'Address proof',
                verification.addressProof.reviewerNote ||
                  verification.addressProof.documentType ||
                  'Rental agreement, bill, or ID',
                verification.addressProof.status,
                <Home size={18} color={Colors.forestDeep} />,
              )}
              <HairlineDivider />

              {renderChecklistRow(
                'references',
                3,
                'Employer references',
                verification.employerReferences.notApplicable
                  ? 'Marked as first-time applicant'
                  : verification.employerReferences.items.length > 0
                    ? `${verification.employerReferences.items.length} reference added`
                    : 'Prior family contact or N/A',
                verification.employerReferences.status,
                <UserCheck size={18} color={Colors.forestDeep} />,
              )}
              <HairlineDivider />

              {renderChecklistRow(
                'consent',
                4,
                'Background verification consent',
                verification.backgroundConsent.backgroundCheckCompleted
                  ? 'Screening completed by Appuge'
                  : verification.backgroundConsent.consentSubmitted
                    ? 'Consent saved · Ops verifies'
                    : 'Authorize safety screening',
                verification.backgroundConsent.status,
                <FileText size={18} color={Colors.forestDeep} />,
              )}
              <HairlineDivider />

              {renderChecklistRow(
                'fitness',
                5,
                'Fitness verification',
                verification.fitnessVerification.reviewerNote ||
                  (verification.fitnessVerification.generalFitnessDeclared
                    ? 'Work-fitness confirmed'
                    : 'Health readiness & immunization'),
                verification.fitnessVerification.status,
                <HeartPulse size={18} color={Colors.forestDeep} />,
              )}
              <HairlineDivider />

              {renderChecklistRow(
                'police',
                6,
                'Police verification',
                policeDocRecord?.reviewNote
                  ? policeDocRecord.reviewNote
                  : policeFileName
                    ? `Uploaded: ${policeFileName}`
                    : 'Upload police clearance certificate',
                policeChecklistStatus,
                <ShieldCheck size={18} color={Colors.forestDeep} />,
              )}
            </View>

            {/* Clear Backend Authority Note */}
            <View style={styles.authorityNote}>
              <CheckCircle2 size={15} color={Colors.sageDeep} />
              <Text style={[Typography.caption, { flex: 1 }]}>
                Final approval is confirmed solely by Appuge Trust & Safety Operations before profiles become visible to families.
              </Text>
            </View>

            {session?.mode === 'DEMO' && PARTNER_ENV_CONFIG.allowDemoSandbox ? (
              <>
                <Text style={Typography.caption}>
                  Demo only: opens a sample profile with all five checks approved and an active membership.
                </Text>
                {errorMsg ? (
                  <Text style={styles.errorText}>{errorMsg}</Text>
                ) : null}
                <AtelierButton
                  label="Preview Approved Demo Home"
                  variant="secondary"
                  onPress={handleOpenApprovedDemo}
                  loading={busy}
                  disabled={busy}
                  testID="demo-auto-approve-btn"
                />
              </>
            ) : null}

            {errorMsg &&
            !(session?.mode === 'DEMO' && PARTNER_ENV_CONFIG.allowDemoSandbox) ? (
              <Text style={styles.errorText}>{errorMsg}</Text>
            ) : null}

            {!isApproved ? (
              <AtelierButton
                label={
                  verification.overallState === 'UNDER_REVIEW' &&
                  readyCount >= total
                    ? 'Done · Under Review'
                    : 'Submit for Review'
                }
                onPress={
                  verification.overallState === 'UNDER_REVIEW' &&
                  readyCount >= total
                    ? () => onClose?.()
                    : handleFinalSubmit
                }
                loading={busy}
                disabled={busy}
                testID="verif-submit-review-btn"
              />
            ) : null}
          </GentleEntrance>
        )}

        {/* IDENTITY OR ADDRESS UPLOAD SUB-SCREEN */}
        {(subScreen === 'identity' || subScreen === 'address') && (
          <GentleEntrance style={styles.stack}>
            <Text style={Typography.body}>
              Select your document type and upload clear photos.
            </Text>

            <View style={styles.chipWrap}>
              {(subScreen === 'identity'
                ? IDENTITY_DOC_TYPES
                : ADDRESS_DOC_TYPES
              ).map(opt => (
                <SelectionChip
                  key={opt.type}
                  label={opt.type}
                  selected={
                    (subScreen === 'identity' ? idDocType : addrDocType) ===
                    opt.type
                  }
                  onPress={() => {
                    setErrorMsg(null);
                    if (subScreen === 'identity') {
                      setIdDocType(opt.type);
                    } else {
                      setAddrDocType(opt.type);
                    }
                  }}
                />
              ))}
            </View>

            <Text style={Typography.caption}>
              {subScreen === 'identity' ? idConfig.hint : addrConfig.hint}
            </Text>

            {activeReviewNote ? (
              <View style={styles.actionHighlight}>
                <AlertTriangle size={16} color={Colors.terracottaDeep} />
                <Text style={[Typography.caption, { flex: 1 }]}>
                  Review note: {activeReviewNote}
                </Text>
              </View>
            ) : null}

            <ProtectedDocumentPreview
              label={subScreen === 'identity' ? 'Identity Proof' : 'Address Proof'}
              record={activeDocRecord}
              accessToken={session?.accessToken}
              cacheVersion={profile?.updatedAt || profile?.submittedAt}
            />

            <View style={styles.uploadStack}>
              <UploadSlotCard
                sideLabel="Front side"
                uploaded={subScreen === 'identity' ? idFront : addrFront}
                previewText={
                  subScreen === 'identity'
                    ? `${idDocType} front ready for review`
                    : `${addrDocType} page ready for review`
                }
                onPress={async () => {
                  setErrorMsg(null);
                  const isIdentity = subScreen === 'identity';
                  const slotKey = isIdentity ? 'idFront' : 'addrFront';
                  if (uploadingSlot === slotKey) {
                    return;
                  }
                  const picked = await pickWithChooser({
                    title: isIdentity
                      ? `Upload ${idDocType} (Front)`
                      : `Upload ${addrDocType} (Front)`,
                  });
                  if (picked.cancelled) {
                    return;
                  }
                  if (picked.error || !picked.asset) {
                    setErrorMsg(picked.error || 'Unable to select file.');
                    return;
                  }
                  setUploadingSlot(slotKey);
                  try {
                    await uploadProfilePhoto({
                      uri: picked.asset.uri,
                      type: picked.asset.mimeType,
                      fileName: picked.asset.fileName,
                      documentType: isIdentity ? 'IDENTITY_PROOF' : 'ADDRESS_PROOF',
                    });
                    if (isIdentity) {
                      setIdFront(true);
                    } else {
                      setAddrFront(true);
                    }
                    const autoCompleteSingleSide = isIdentity
                      ? !idConfig.requiresBack
                      : !addrConfig.requiresBack;
                    const sideAlreadyReady = isIdentity
                      ? autoCompleteSingleSide || idBack
                      : autoCompleteSingleSide || addrBack;
                    if (sideAlreadyReady) {
                      await submitScreeningDocument(
                        isIdentity ? 'identity' : 'address',
                        {
                          status: 'SUBMITTED',
                          documentType: isIdentity ? idDocType : addrDocType,
                          hasFront: true,
                          hasBack: isIdentity ? idBack : addrBack,
                          requiresBack: isIdentity
                            ? idConfig.requiresBack
                            : addrConfig.requiresBack,
                          frontPreviewLabel: picked.asset.fileName,
                          backPreviewLabel: (isIdentity ? idBack : addrBack)
                            ? `${isIdentity ? idDocType : addrDocType} back attached`
                            : undefined,
                        },
                      );
                      setDocSaved(true);
                    } else {
                      setDocSaved(false);
                    }
                    setUploadSuccessMsg(
                      `Document uploaded successfully (${picked.asset.fileName})`,
                    );
                  } catch (err) {
                    setErrorMsg(
                      err instanceof Error
                        ? err.message
                        : 'Upload failed. Please try again.',
                    );
                  } finally {
                    setUploadingSlot(null);
                  }
                }}
              />

              {(subScreen === 'identity'
                ? idConfig.requiresBack
                : addrConfig.requiresBack) ? (
                <UploadSlotCard
                  sideLabel="Back side"
                  uploaded={subScreen === 'identity' ? idBack : addrBack}
                  previewText={
                    subScreen === 'identity'
                      ? `${idDocType} back ready for review`
                      : `${addrDocType} back ready for review`
                  }
                  onPress={async () => {
                    setErrorMsg(null);
                    const isIdentity = subScreen === 'identity';
                    const slotKey = isIdentity ? 'idBack' : 'addrBack';
                    if (uploadingSlot === slotKey) {
                      return;
                    }
                    const picked = await pickWithChooser({
                      title: isIdentity
                        ? `Upload ${idDocType} (Back)`
                        : `Upload ${addrDocType} (Back)`,
                    });
                    if (picked.cancelled) {
                      return;
                    }
                    if (picked.error || !picked.asset) {
                      setErrorMsg(picked.error || 'Unable to select file.');
                      return;
                    }
                    setUploadingSlot(slotKey);
                    try {
                      await uploadProfilePhoto({
                        uri: picked.asset.uri,
                        type: picked.asset.mimeType,
                        fileName: picked.asset.fileName,
                        documentType: isIdentity ? 'IDENTITY_PROOF' : 'ADDRESS_PROOF',
                      });
                      if (isIdentity) {
                        setIdBack(true);
                      } else {
                        setAddrBack(true);
                      }
                      if (isIdentity ? idFront : addrFront) {
                        await submitScreeningDocument(
                          isIdentity ? 'identity' : 'address',
                          {
                            status: 'SUBMITTED',
                            documentType: isIdentity ? idDocType : addrDocType,
                            hasFront: true,
                            hasBack: true,
                            requiresBack: isIdentity
                              ? idConfig.requiresBack
                              : addrConfig.requiresBack,
                            frontPreviewLabel: `${isIdentity ? idDocType : addrDocType} front attached`,
                            backPreviewLabel: picked.asset.fileName,
                          },
                        );
                        setDocSaved(true);
                      } else {
                        setDocSaved(false);
                      }
                      setUploadSuccessMsg(
                        `Document uploaded successfully (${picked.asset.fileName})`,
                      );
                    } catch (err) {
                      setErrorMsg(
                        err instanceof Error
                          ? err.message
                          : 'Upload failed. Please try again.',
                      );
                    } finally {
                      setUploadingSlot(null);
                    }
                  }}
                />
              ) : null}
            </View>

            {uploadingSlot ? (
              <Text style={styles.uploadingText}>Uploading document...</Text>
            ) : null}

            {uploadSuccessMsg && !errorMsg ? (
              <Text style={styles.successText}>{uploadSuccessMsg}</Text>
            ) : null}

            {errorMsg ? (
              <Text style={styles.errorText}>{errorMsg}</Text>
            ) : null}

            <AtelierButton
              label={
                uploadingSlot
                  ? 'Uploading document...'
                  : docSaved
                    ? 'Document Saved'
                    : 'Save Document'
              }
              onPress={() => handleSaveDoc(subScreen)}
              loading={busy || Boolean(uploadingSlot)}
              disabled={busy || Boolean(uploadingSlot)}
            />
          </GentleEntrance>
        )}

        {/* EMPLOYER REFERENCES SUB-SCREEN */}
        {subScreen === 'references' && (
          <GentleEntrance style={styles.stack}>
            <View style={styles.switchCard}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={Typography.bodyStrong}>Not applicable</Text>
                <Text style={Typography.caption}>
                  Select this if this is your first professional family placement.
                </Text>
              </View>
              <Switch
                value={refNotApplicable}
                onValueChange={v => {
                  setErrorMsg(null);
                  setRefNotApplicable(v);
                }}
                trackColor={{ false: Colors.border, true: Colors.sage }}
                thumbColor={Colors.ivory}
              />
            </View>

            {!refNotApplicable ? (
              <>
                {refItems.map(item => (
                  <View key={item.id} style={styles.refCard}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={Typography.bodyStrong}>
                        {item.contactName}
                      </Text>
                      <Text style={Typography.caption}>
                        {item.familyOrRole} · {item.durationText}
                      </Text>
                      <View style={styles.refPhoneRow}>
                        <PhoneCall size={12} color={Colors.sageDeep} />
                        <Text style={Typography.caption}>{item.phone}</Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      onPress={() =>
                        setRefItems(prev => prev.filter(r => r.id !== item.id))
                      }
                      hitSlop={10}
                      accessibilityLabel="Remove reference">
                      <Trash2 size={17} color={Colors.terracotta} />
                    </TouchableOpacity>
                  </View>
                ))}

                <View style={styles.refFormCard}>
                  <Text style={Typography.label}>ADD REFERENCE</Text>
                  <AtelierTextInput
                    value={refName}
                    onChangeText={setRefName}
                    placeholder="Parent / employer name"
                  />
                  <AtelierTextInput
                    value={refDuration}
                    onChangeText={setRefDuration}
                    placeholder="Duration worked (e.g. 1.5 years)"
                  />
                  <AtelierTextInput
                    value={refPhone}
                    onChangeText={setRefPhone}
                    placeholder="10-digit contact number"
                    keyboardType="phone-pad"
                    maxLength={10}
                  />
                  <AtelierButton
                    label="Add Reference"
                    variant="secondary"
                    onPress={handleAddReference}
                    leftIcon={<Plus size={16} color={Colors.forestDeep} />}
                  />
                </View>
              </>
            ) : null}

            {errorMsg ? (
              <Text style={styles.errorText}>{errorMsg}</Text>
            ) : null}

            <AtelierButton
              label="Save References"
              onPress={handleSaveReferences}
              loading={busy}
            />
          </GentleEntrance>
        )}

        {/* BACKGROUND CONSENT SUB-SCREEN */}
        {subScreen === 'consent' && (
          <GentleEntrance style={styles.stack}>
            <View style={styles.consentSummaryBox}>
              {BACKGROUND_CONSENT_SUMMARY.map((line, i) => (
                <View key={i} style={styles.bulletRow}>
                  <ShieldCheck size={16} color={Colors.sageDeep} />
                  <Text style={[Typography.body, { flex: 1 }]}>{line}</Text>
                </View>
              ))}
            </View>

            {/* Clear two-stage distinction */}
            <View style={styles.twoStageBox}>
              <View style={styles.stageRow}>
                <Clock size={16} color={Colors.forestDeep} />
                <Text style={[Typography.bodyStrong, { flex: 1 }]}>
                  1. Consent submitted by you
                </Text>
                <StatusBadge
                  compact
                  tone={consentChecked ? 'verified' : 'neutral'}
                  icon={consentChecked ? 'check' : 'clock'}
                  label={consentChecked ? 'Yes' : 'Pending'}
                />
              </View>
              <HairlineDivider />
              <View style={styles.stageRow}>
                <ShieldCheck size={16} color={Colors.sageDeep} />
                <Text style={[Typography.bodyStrong, { flex: 1 }]}>
                  2. Screening completed by Appuge
                </Text>
                <StatusBadge
                  compact
                  tone={
                    verification.backgroundConsent.backgroundCheckCompleted
                      ? 'verified'
                      : 'gold'
                  }
                  icon={
                    verification.backgroundConsent.backgroundCheckCompleted
                      ? 'check'
                      : 'clock'
                  }
                  label={
                    verification.backgroundConsent.backgroundCheckCompleted
                      ? 'Completed'
                      : 'Ops verifies'
                  }
                />
              </View>
            </View>

            <View style={styles.switchCard}>
              <Text style={[Typography.bodyStrong, { flex: 1 }]}>
                I authorize Appuge Operations to run my background screening
              </Text>
              <Switch
                value={consentChecked}
                onValueChange={v => {
                  setErrorMsg(null);
                  setConsentChecked(v);
                }}
                trackColor={{ false: Colors.border, true: Colors.sage }}
                thumbColor={Colors.ivory}
              />
            </View>

            {errorMsg ? (
              <Text style={styles.errorText}>{errorMsg}</Text>
            ) : null}

            <AtelierButton
              label="Save Consent"
              onPress={handleSaveConsent}
              loading={busy}
            />
          </GentleEntrance>
        )}

        {/* FITNESS VERIFICATION SUB-SCREEN */}
        {subScreen === 'fitness' && (
          <GentleEntrance style={styles.stack}>
            <View style={styles.consentSummaryBox}>
              {FITNESS_REQUIREMENTS.map((line, i) => (
                <View key={i} style={styles.bulletRow}>
                  <HeartPulse size={16} color={Colors.sageDeep} />
                  <Text style={[Typography.body, { flex: 1 }]}>{line}</Text>
                </View>
              ))}
            </View>

            <View style={styles.switchCard}>
              <Text style={[Typography.body, { flex: 1 }]}>
                I confirm I am physically fit for active childcare duties
              </Text>
              <Switch
                value={fitGeneral}
                onValueChange={v => {
                  setErrorMsg(null);
                  setFitGeneral(v);
                }}
                trackColor={{ false: Colors.border, true: Colors.sage }}
                thumbColor={Colors.ivory}
              />
            </View>

            <View style={styles.switchCard}>
              <Text style={[Typography.body, { flex: 1 }]}>
                My routine vaccinations are up to date with no contagious illness
              </Text>
              <Switch
                value={fitImmunity}
                onValueChange={v => {
                  setErrorMsg(null);
                  setFitImmunity(v);
                }}
                trackColor={{ false: Colors.border, true: Colors.sage }}
                thumbColor={Colors.ivory}
              />
            </View>

            <UploadSlotCard
              sideLabel="General physician fitness note (optional)"
              uploaded={fitNoteUploaded}
              previewText={
                fitNoteName
                  ? `Attached: ${fitNoteName}`
                  : 'Fitness certificate note attached'
              }
              onPress={async () => {
                setErrorMsg(null);
                if (uploadingSlot === 'fitness') {
                  return;
                }
                const picked = await pickWithChooser({
                  title: 'Upload Fitness Certificate',
                });
                if (picked.cancelled) {
                  return;
                }
                if (picked.error || !picked.asset) {
                  setErrorMsg(picked.error || 'Unable to select file.');
                  return;
                }
                setUploadingSlot('fitness');
                try {
                  await uploadProfilePhoto({
                    uri: picked.asset.uri,
                    type: picked.asset.mimeType,
                    fileName: picked.asset.fileName,
                    documentType: 'FITNESS_DOCUMENT',
                  });
                  setFitNoteName(picked.asset.fileName);
                  setFitNoteUploaded(true);
                } catch (err) {
                  setErrorMsg(
                    err instanceof Error
                      ? err.message
                      : 'Upload failed. Please try again.',
                  );
                } finally {
                  setUploadingSlot(null);
                }
              }}
            />

            {errorMsg ? (
              <Text style={styles.errorText}>{errorMsg}</Text>
            ) : null}

            <AtelierButton
              label="Save Fitness Confirmation"
              onPress={handleSaveFitness}
              loading={busy}
            />
          </GentleEntrance>
        )}

        {/* POLICE VERIFICATION SUB-SCREEN */}
        {subScreen === 'police' && (
          <GentleEntrance style={styles.stack}>
            <Text style={Typography.screenTitle}>Police verification</Text>
            <Text style={Typography.caption}>
              Upload your police clearance / verification certificate (PDF, JPEG, PNG, or WebP).
            </Text>

            {activeReviewNote ? (
              <View style={styles.actionHighlight}>
                <AlertTriangle size={16} color={Colors.terracottaDeep} />
                <Text style={[Typography.caption, { flex: 1 }]}>
                  Review note: {activeReviewNote}
                </Text>
              </View>
            ) : null}

            <ProtectedDocumentPreview
              label="Police Verification"
              record={activeDocRecord}
              accessToken={session?.accessToken}
              cacheVersion={profile?.updatedAt || profile?.submittedAt}
            />

            <UploadSlotCard
              sideLabel="Police verification certificate"
              uploaded={policeUploaded}
              previewText={
                policeFileName
                  ? `Uploaded: ${policeFileName}`
                  : 'Police verification document attached'
              }
              onPress={async () => {
                setErrorMsg(null);
                if (uploadingSlot === 'police') {
                  return;
                }
                const picked = await pickWithChooser({
                  title: 'Upload Police Verification',
                });
                if (picked.cancelled) {
                  return;
                }
                if (picked.error || !picked.asset) {
                  setErrorMsg(picked.error || 'Unable to select document.');
                  return;
                }
                if (!session?.accessToken) {
                  setErrorMsg('Please sign in to upload documents.');
                  return;
                }
                setUploadingSlot('police');
                try {
                  await uploadProfilePhoto({
                    uri: picked.asset.uri,
                    fileName: picked.asset.fileName,
                    type: picked.asset.mimeType,
                    documentType: 'POLICE_VERIFICATION',
                  });
                  setPoliceFileName(picked.asset.fileName);
                  setPoliceUploaded(true);
                  setUploadSuccessMsg(
                    `Document uploaded successfully (${picked.asset.fileName})`,
                  );
                } catch (err) {
                  setErrorMsg(
                    err instanceof Error
                      ? err.message
                      : 'Upload failed. Please try again.',
                  );
                } finally {
                  setUploadingSlot(null);
                }
              }}
            />

            {uploadingSlot === 'police' ? (
              <Text style={styles.uploadingText}>Uploading document...</Text>
            ) : null}
            {uploadSuccessMsg && !errorMsg ? (
              <Text style={styles.successText}>{uploadSuccessMsg}</Text>
            ) : null}
            {errorMsg ? (
              <Text style={styles.errorText}>{errorMsg}</Text>
            ) : null}

            <AtelierButton
              label={policeUploaded ? 'Document Saved' : 'Done'}
              onPress={() => setSubScreen('overview')}
              disabled={uploadingSlot === 'police'}
            />
          </GentleEntrance>
        )}
      </ScrollView>
      <FileSourcePickerSheet {...sheetProps} />
    </SafeAreaView>
  );
};

export const VerificationCentreModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  onContactSupport?: () => void;
}> = ({ visible, onClose, onContactSupport }) => (
  <Modal
    visible={visible}
    animationType="slide"
    presentationStyle="pageSheet"
    onRequestClose={onClose}>
    <VerificationCentreContent
      onClose={onClose}
      onContactSupport={onContactSupport}
    />
  </Modal>
);

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.ivory,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
  },
  subTopLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconAction: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: MIN_TOUCH_TARGET / 2,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.xxxl,
  },
  stack: {
    gap: Spacing.base,
  },
  heroCard: {
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    gap: Spacing.sm,
    ...Shadows.soft,
  },
  heroTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  heroHeadline: {
    fontFamily: FontFamilies.serif,
    fontSize: 22,
    lineHeight: 28,
    marginTop: 2,
  },
  actionHighlight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.ivory,
    borderRadius: Radii.md,
    padding: Spacing.md,
    marginTop: 4,
  },
  fixPill: {
    backgroundColor: Colors.terracotta,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  fixPillText: {
    ...Typography.captionStrong,
    color: Colors.inkInverse,
  },
  supportLink: {
    ...Typography.captionStrong,
    color: Colors.terracottaDeep,
    textDecorationLine: 'underline',
    marginTop: 2,
  },
  checklistWrap: {
    gap: 2,
    marginTop: Spacing.xs,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  checkRowFlagged: {
    backgroundColor: Colors.terracottaPale,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radii.md,
  },
  checkLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  checkIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: Colors.ivoryWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  authorityNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Colors.sagePale,
    borderRadius: Radii.lg,
    padding: Spacing.md,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  uploadStack: {
    gap: Spacing.sm,
  },
  switchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.lg,
    padding: Spacing.base,
  },
  refCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.lg,
    padding: Spacing.base,
  },
  refPhoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  refFormCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.base,
    gap: Spacing.sm,
    ...Shadows.soft,
  },
  consentSummaryBox: {
    backgroundColor: Colors.ivoryWarm,
    borderRadius: Radii.xl,
    padding: Spacing.base,
    gap: Spacing.md,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  twoStageBox: {
    backgroundColor: Colors.sagePale,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    gap: Spacing.sm,
  },
  stageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  errorText: {
    ...Typography.captionStrong,
    color: Colors.dangerText,
  },
  uploadingText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: Colors.forestDeep,
  },
  successText: {
    fontFamily: FontFamilies.sansMedium,
    fontSize: 13,
    color: '#2E7D32',
  },
});
