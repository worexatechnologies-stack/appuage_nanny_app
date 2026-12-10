import {
  PartnerRegistrationDraft,
  PartnerVerificationDetails,
} from '../types/domain';

/**
 * Formatting, privacy masking, and completion progress helpers for Appuge Nanny Partner.
 */

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  try {
    return `₹${safe.toLocaleString('en-IN')}`;
  } catch {
    return `₹${safe}`;
  }
}

/**
 * Formats integer paise to INR string without floating-point rounding bugs.
 * Whole rupees omit `.00`; non-zero paise display exact 2 decimals.
 */
export function formatPaiseToINR(paise: number): string {
  const safePaise = Number.isFinite(paise) ? Math.round(paise) : 0;
  const sign = safePaise < 0 ? '-' : '';
  const abs = Math.abs(safePaise);
  const rupees = Math.floor(abs / 100);
  const remPaise = abs % 100;
  let formattedRupees: string;
  try {
    formattedRupees = rupees.toLocaleString('en-IN');
  } catch {
    formattedRupees = `${rupees}`;
  }
  if (remPaise === 0) {
    return `${sign}₹${formattedRupees}`;
  }
  return `${sign}₹${formattedRupees}.${String(remPaise).padStart(2, '0')}`;
}

/**
 * Safe integer-paise commission and net nanny earnings calculation.
 * Basis-point arithmetic avoids IEEE-754 floating-point drift.
 */
export function calculateNetEarningsPaise(
  eligibleBookingAmountPaise: number,
  commissionPercent: number,
  deductionsPaise = 0,
): {
  commissionAmountPaise: number;
  deductionsPaise: number;
  netNannyEarningsPaise: number;
} {
  const safeGross = Math.max(0, Math.round(eligibleBookingAmountPaise));
  const clampedPercent = Math.max(0, Math.min(100, commissionPercent));
  const basisPoints = Math.round(clampedPercent * 100);
  const commissionAmountPaise = Math.round((safeGross * basisPoints) / 10000);
  const safeDeductions = Math.max(0, Math.round(deductionsPaise));
  const netNannyEarningsPaise = Math.max(
    0,
    safeGross - commissionAmountPaise - safeDeductions,
  );
  return {
    commissionAmountPaise,
    deductionsPaise: safeDeductions,
    netNannyEarningsPaise,
  };
}

export function formatTimeWindow(startTime: string, endTime: string): string {
  return `${startTime} – ${endTime}`;
}

export function getTimeGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) {
    return 'Good morning';
  }
  if (hour < 17) {
    return 'Good afternoon';
  }
  return 'Good evening';
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) {
    return 'AP';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Ensures un-authorized enquiry views only display approximate locality & distance,
 * never exact residence numbers, streets, or family contact details.
 */
export function formatApproximateZone(area: string, distanceKm?: number): string {
  const cleanArea = area?.trim() || 'Bengaluru Zone';
  if (typeof distanceKm === 'number' && Number.isFinite(distanceKm)) {
    return `${cleanArea} · ~${distanceKm.toFixed(1)} km`;
  }
  return `${cleanArea} · Approximate locality`;
}

export function formatRelativeDateDisplay(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) {
    return isoTimestamp;
  }
  const diffMins = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60000));
  if (diffMins < 1) {
    return 'Just now';
  }
  if (diffMins < 60) {
    return `${diffMins}m ago`;
  }
  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24) {
    return `${diffHrs}h ago`;
  }
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function computeProfileCompletion(
  draft: Partial<PartnerRegistrationDraft>,
): number {
  let score = 0;
  if (draft.fullName?.trim() && draft.city?.trim() && draft.eligibilityConfirmed) {
    score += 20;
  }
  if ((draft.skills?.length || 0) > 0 && draft.experienceDuration) {
    score += 15;
  }
  if ((draft.languages?.length || 0) > 0) {
    score += 15;
  }
  if ((draft.preferredCare?.length || 0) > 0) {
    score += 15;
  }
  if ((draft.serviceAreas?.length || 0) > 0) {
    score += 15;
  }
  if ((draft.bio?.trim().length || 0) >= 20) {
    score += 20;
  }
  return Math.min(100, score);
}

export function countVerificationItemsReady(
  verification: PartnerVerificationDetails,
): { readyCount: number; total: number } {
  const items = [
    verification.identityProof.status,
    verification.addressProof.status,
    verification.employerReferences.status,
    verification.backgroundConsent.status,
    verification.fitnessVerification.status,
  ];
  const readyCount = items.filter(
    s =>
      s === 'VERIFIED' ||
      s === 'SUBMITTED' ||
      s === 'UNDER_REVIEW' ||
      s === 'NOT_APPLICABLE',
  ).length;
  return { readyCount, total: items.length };
}

export function getRemainingTimeLabel(
  expiresAtIso?: string,
  fallbackLabel?: string,
  nowMs: number = Date.now(),
): string | undefined {
  if (!expiresAtIso) {
    return fallbackLabel;
  }
  const diffMs = Date.parse(expiresAtIso) - nowMs;
  if (!Number.isFinite(diffMs)) {
    return fallbackLabel;
  }
  if (diffMs <= 0) {
    return 'Expired';
  }
  const totalMins = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return `Closes in ${days}d ${hours % 24}h`;
  }
  if (hours > 0) {
    return `Closes in ${hours}h ${mins}m`;
  }
  return `Closes in ${Math.max(1, mins)}m`;
}
