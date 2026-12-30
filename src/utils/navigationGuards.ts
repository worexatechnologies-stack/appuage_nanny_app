import { PartnerProfile } from '../types/domain';

/**
 * Returns true ONLY when the nanny has completed and submitted registration
 * (or has a post-submission review status from the backend).
 * Never treats a draft or incomplete profile as submitted.
 */
export function isRegistrationCompleteAndSubmitted(
  profile: PartnerProfile | null | undefined,
): boolean {
  if (!profile) {
    return false;
  }
  const rawStatus = (profile.applicationStatus || '').trim().toLowerCase();
  if (rawStatus === 'draft' || rawStatus === 'incomplete') {
    return false;
  }
  const overallState = profile.verification?.overallState;
  if (
    Boolean(profile.profileSubmitted) ||
    rawStatus === 'pending' ||
    rawStatus === 'verified' ||
    rawStatus === 'correction_needed' ||
    rawStatus === 'rejected' ||
    overallState === 'UNDER_REVIEW' ||
    overallState === 'APPROVED' ||
    overallState === 'ADDITIONAL_INFO_REQUIRED' ||
    overallState === 'REJECTED'
  ) {
    return true;
  }
  return false;
}

/**
 * Resolves the authenticated root phase:
 * - Incomplete / draft / unsubmitted registration -> 'REGISTRATION'
 * - Submitted / under review / approved / action-required / rejected -> 'MAIN'
 *   (where HomeScreen / OfflineHomeScreen / WaitingForApprovalView handles status).
 */
export function resolveAuthenticatedPhase(
  profile: PartnerProfile | null | undefined,
): 'REGISTRATION' | 'MAIN' {
  return isRegistrationCompleteAndSubmitted(profile) ? 'MAIN' : 'REGISTRATION';
}

/**
 * Returns true only if the nanny is allowed to enter the approved Home experience:
 * - Registration MUST be completed & submitted first (never bypassed!).
 * - Either real backend verification is APPROVED, OR development preview approval
 *   is enabled in dev for a submitted non-rejected/non-correction profile.
 */
export function canAccessApprovedHome(
  profile: PartnerProfile | null | undefined,
  developmentPreviewEnabled: boolean,
  isDevelopmentPreviewAvailable: boolean,
): boolean {
  if (!isRegistrationCompleteAndSubmitted(profile) || !profile) {
    return false;
  }
  const overallState = profile.verification?.overallState;
  if (overallState === 'APPROVED') {
    return true;
  }
  if (
    isDevelopmentPreviewAvailable &&
    developmentPreviewEnabled &&
    Boolean(profile.profileSubmitted) &&
    overallState !== 'REJECTED' &&
    overallState !== 'ADDITIONAL_INFO_REQUIRED'
  ) {
    return true;
  }
  return false;
}
