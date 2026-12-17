import {
  PartnerProfile,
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

/**
 * Formats an ISO date/timestamp (YYYY-MM-DD or ISO8601) or DD/MM/YYYY string into DD/MM/YYYY.
 */
export function formatDateDDMMYYYY(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') {
    return '';
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return '';
  }
  const ddmmyyyy = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (ddmmyyyy) {
    return trimmed;
  }
  const yyyymmdd = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (yyyymmdd) {
    return `${yyyymmdd[3]}/${yyyymmdd[2]}/${yyyymmdd[1]}`;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return trimmed;
  }
  const day = String(parsed.getDate()).padStart(2, '0');
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const year = parsed.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Parses DD/MM/YYYY or YYYY-MM-DD into YYYY-MM-DD ISO string, validating real calendar date and not in future.
 */
export function parseDobToIso(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  let day = 0;
  let month = 0;
  let year = 0;

  const dm = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const ym = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (dm) {
    day = Number(dm[1]);
    month = Number(dm[2]);
    year = Number(dm[3]);
  } else if (ym) {
    year = Number(ym[1]);
    month = Number(ym[2]);
    day = Number(ym[3]);
  } else {
    return null;
  }

  if (month < 1 || month > 12 || day < 1 || year < 1920) {
    return null;
  }
  const dateObj = new Date(year, month - 1, day);
  if (
    dateObj.getFullYear() !== year ||
    dateObj.getMonth() !== month - 1 ||
    dateObj.getDate() !== day
  ) {
    return null;
  }
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  if (dateObj.getTime() > today.getTime()) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Computes age in full years from DOB (YYYY-MM-DD or DD/MM/YYYY). Returns null if invalid or future date.
 */
export function calculateAgeFromDob(raw?: string | null): number | null {
  const iso = parseDobToIso(raw);
  if (!iso) {
    return null;
  }
  const [yearStr, monthStr, dayStr] = iso.split('-');
  const birthYear = Number(yearStr);
  const birthMonth = Number(monthStr);
  const birthDay = Number(dayStr);

  const now = new Date();
  let age = now.getFullYear() - birthYear;
  const currentMonth = now.getMonth() + 1;
  const currentDay = now.getDate();
  if (
    currentMonth < birthMonth ||
    (currentMonth === birthMonth && currentDay < birthDay)
  ) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

/**
 * Formats an INR decimal string or number, returning "Not set" when null/empty/zero.
 */
export function formatRateINR(
  value?: string | number | null,
  suffix?: string,
): string {
  if (value === null || value === undefined || value === '') {
    return 'Not set';
  }
  const rawStr = String(value).trim();
  if (!rawStr) {
    return 'Not set';
  }
  const num = Number(rawStr);
  if (!Number.isFinite(num) || num <= 0) {
    return 'Not set';
  }
  const [wholePart, fracPart] = rawStr.split('.');
  const wholeNum = Number(wholePart || '0');
  let formattedWhole: string;
  try {
    formattedWhole = wholeNum.toLocaleString('en-IN');
  } catch {
    formattedWhole = wholePart;
  }
  const hasNonZeroFrac = Boolean(fracPart && !/^0+$/.test(fracPart));
  const formatted = hasNonZeroFrac
    ? `₹${formattedWhole}.${fracPart.slice(0, 2).padEnd(2, '0')}`
    : `₹${formattedWhole}`;
  return suffix ? `${formatted}${suffix}` : formatted;
}

/**
 * Calculates real profile completion percentage & missing fields from hydrated PartnerProfile data.
 */
export function computeDetailedProfileCompletion(profile: PartnerProfile): {
  percentage: number;
  missingFields: string[];
} {
  const checks: Array<{ label: string; weight: number; done: boolean }> = [
    {
      label: 'Full Name',
      weight: 10,
      done: Boolean(profile.fullName?.trim()),
    },
    {
      label: 'Profile Photo',
      weight: 10,
      done: Boolean(
        profile.photoUri && profile.photoUri !== 'portrait-attached',
      ),
    },
    {
      label: 'Date of Birth',
      weight: 8,
      done: Boolean(profile.dateOfBirth?.trim()),
    },
    {
      label: 'Gender',
      weight: 7,
      done: Boolean(profile.gender?.trim()),
    },
    {
      label: 'Address & PIN Code',
      weight: 10,
      done: Boolean(
        (profile.address?.trim() || profile.locality?.trim()) &&
          profile.city?.trim() &&
          profile.pincode?.trim(),
      ),
    },
    {
      label: 'Emergency Contact',
      weight: 8,
      done: Boolean(
        profile.emergencyContact?.name?.trim() &&
          profile.emergencyContact?.phone?.trim(),
      ),
    },
    {
      label: 'Experience & Skills',
      weight: 10,
      done: Boolean(
        profile.experienceYears > 0 ||
          profile.skills?.length > 0 ||
          profile.previousExperience?.trim(),
      ),
    },
    {
      label: 'Languages & Care Types',
      weight: 10,
      done: Boolean(
        (profile.languages?.length || 0) > 0 &&
          ((profile.preferredCare?.length || 0) > 0 ||
            (profile.careTypes?.length || 0) > 0),
      ),
    },
    {
      label: 'Care Bio',
      weight: 10,
      done: Boolean(profile.bio && profile.bio.trim().length >= 15),
    },
    {
      label: 'Pricing / Work Arrangements',
      weight: 7,
      done: Boolean(
        (profile.workArrangements?.length || 0) > 0 ||
          profile.hourlyRate ||
          profile.eightHourRate ||
          profile.twelveHourRate ||
          profile.dayShiftMonthlySalary ||
          profile.nightShiftRate ||
          profile.nightShiftMonthlySalary ||
          profile.liveInMonthlySalary ||
          profile.expectedMonthlySalary,
      ),
    },
    {
      label: 'KYC Verification',
      weight: 10,
      done:
        countVerificationItemsReady(profile.verification).readyCount >= 3 ||
        Boolean(
          profile.kycDocuments?.identityProof &&
            profile.kycDocuments?.addressProof &&
            profile.kycDocuments?.medicalFitness,
        ),
    },
  ];

  const earned = checks.reduce((sum, c) => (c.done ? sum + c.weight : sum), 0);
  const missingFields = checks.filter(c => !c.done).map(c => c.label);
  return {
    percentage: Math.min(100, Math.round(earned)),
    missingFields,
  };
}
