export type EarlyCheckoutReason =
  | 'Medical Emergency'
  | 'Personal Emergency'
  | 'Family Emergency'
  | 'Unexpected Health Issue'
  | 'Transportation Problem'
  | 'Safety Concern'
  | 'Other';

export const EARLY_CHECKOUT_REASONS: EarlyCheckoutReason[] = [
  'Medical Emergency',
  'Personal Emergency',
  'Family Emergency',
  'Unexpected Health Issue',
  'Transportation Problem',
  'Safety Concern',
  'Other',
];

export type Stage1ApprovalStatus =
  | 'AWAITING_PARENT_APPROVAL'
  | 'APPROVED'
  | 'REJECTED';

export type Stage2ReplacementStatus =
  | 'IDLE'
  | 'SEARCHING_REPLACEMENT'
  | 'REQUESTS_SENT'
  | 'REPLACEMENT_ACCEPTED'
  | 'PARENT_CONFIRMATION_PENDING'
  | 'REPLACEMENT_CONFIRMED'
  | 'NO_REPLACEMENT_FOUND';

export type Stage3HandoverStatus =
  | 'IDLE'
  | 'AWAITING_ARRIVAL'
  | 'REPLACEMENT_ARRIVED'
  | 'IDENTITY_VERIFIED'
  | 'HANDOVER_PENDING'
  | 'HANDOVER_COMPLETED';

export interface ReplacementCandidate {
  id: string;
  fullName: string;
  experienceYears: number;
  skills: string[];
  verificationStatus: 'Verified Partner';
  distanceKm: number;
  etaMinutes: number;
  phone: string;
}

export interface EarlyCheckoutActivityItem {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
}

export interface EarlyCheckoutRequestState {
  requestId: string;
  bookingId: string;
  reason: EarlyCheckoutReason;
  explanation: string;
  requestedDepartureTime: string;
  canSuperviseUntilArrival: boolean;
  attachmentNote?: string;
  submittedAtIso: string;

  stage1Status: Stage1ApprovalStatus;
  stage1UpdatedAt?: string;

  stage2Status: Stage2ReplacementStatus;
  searchDeadlineMs?: number;
  contactedCount: number;
  responsesCount: number;
  proposedReplacement?: ReplacementCandidate;

  stage3Status: Stage3HandoverStatus;
  originalCheckoutAt?: string;
  replacementArrivalAt?: string;
  replacementCheckInAt?: string;
  identityVerified: boolean;
  parentHandoverApproved: boolean;

  activityLog: EarlyCheckoutActivityItem[];
}
