import {
  computeHomeWorkspaceState,
  isChildcareBooking,
  isPartnerEligibleForEnquiries,
  BroadcastCustomerRequestInput,
} from '../src/types/domain';
import { parsePartnerDeepLink } from '../src/services/deepLinkService';
import {
  calculateNetEarningsPaise,
  computeProfileCompletion,
  formatApproximateZone,
  formatINR,
  formatPaiseToINR,
} from '../src/utils/formatting';
import { demoSandboxGateway } from '../src/services/api/partnerGateway';
import { secureAuthStorage } from '../src/services/secureAuthStorage';
import { PARTNER_ENV_CONFIG } from '../src/services/api/config';
import {
  DEMO_INFO_REQUIRED_PARTNER,
  DEMO_INCOMPLETE_PARTNER,
  DEMO_PENDING_PARTNER,
  DEMO_UNSUBSCRIBED_PARTNER,
  DEMO_VERIFIED_PARTNER,
} from '../src/data/demoFixtures';

describe('Appuge Nanny Partner Domain, Eligibility & Privacy Contracts', () => {
  test('allows device demo testing while no live API URL is configured', () => {
    expect(PARTNER_ENV_CONFIG.apiBaseUrl).toBeNull();
    expect(PARTNER_ENV_CONFIG.allowDemoSandbox).toBe(true);
  });

  test('separates childcare enquiries from commerce product orders', () => {
    expect(isChildcareBooking({ recordKind: 'CHILDCARE_BOOKING' })).toBe(true);
    expect(isChildcareBooking({ recordKind: 'COMMERCE_ORDER' })).toBe(false);
    expect(isChildcareBooking(null)).toBe(false);
  });

  test('computes all 6 smart Home states truthfully from backend profile', () => {
    expect(computeHomeWorkspaceState(DEMO_INCOMPLETE_PARTNER)).toBe(
      'PROFILE_INCOMPLETE',
    );
    expect(computeHomeWorkspaceState(DEMO_PENDING_PARTNER)).toBe(
      'VERIFICATION_PENDING',
    );
    expect(computeHomeWorkspaceState(DEMO_INFO_REQUIRED_PARTNER)).toBe(
      'ADDITIONAL_INFO_REQUIRED',
    );
    expect(computeHomeWorkspaceState(DEMO_UNSUBSCRIBED_PARTNER)).toBe(
      'APPROVED_SUB_INACTIVE',
    );
    expect(
      computeHomeWorkspaceState({ ...DEMO_VERIFIED_PARTNER, isOnline: false }),
    ).toBe('APPROVED_SUB_ACTIVE_OFFLINE');
    expect(computeHomeWorkspaceState(DEMO_VERIFIED_PARTNER)).toBe(
      'APPROVED_SUB_ACTIVE_ONLINE',
    );
  });

  test('enforces verification approval AND ₹29 subscription eligibility gate', () => {
    expect(isPartnerEligibleForEnquiries(DEMO_VERIFIED_PARTNER)).toBe(true);
    expect(isPartnerEligibleForEnquiries(DEMO_PENDING_PARTNER)).toBe(false);
    expect(isPartnerEligibleForEnquiries(DEMO_UNSUBSCRIBED_PARTNER)).toBe(
      false,
    );
  });

  test('parses partner deep links across new 5-tab navigation', () => {
    expect(parsePartnerDeepLink('appugepartner://enquiries/enq-501')).toEqual({
      tab: 'Requests',
      enquiryId: 'enq-501',
    });
    expect(parsePartnerDeepLink('appugepartner://availability')).toEqual({
      tab: 'Home',
      openAvailability: true,
    });
    expect(parsePartnerDeepLink('appugepartner://bookings')).toEqual({
      tab: 'MyBookings',
    });
    expect(parsePartnerDeepLink('appugepartner://subscription')).toEqual({
      tab: 'Profile',
      section: 'subscription',
    });
    expect(parsePartnerDeepLink('appugepartner://payments')).toEqual({
      tab: 'Payments',
    });
    expect(parsePartnerDeepLink('appugepartner://verification')).toEqual({
      tab: 'Home',
      openVerification: true,
    });
  });

  test('formats approximate locality without exact residence address', () => {
    expect(formatApproximateZone('Indiranagar', 1.9)).toBe(
      'Indiranagar · ~1.9 km',
    );
    expect(formatINR(29)).toBe('₹29');
  });

  test('computes 7-step profile completion percentage accurately', () => {
    expect(
      computeProfileCompletion({
        fullName: 'Asha R.',
        city: 'Bengaluru',
        eligibilityConfirmed: true,
        skills: ['Newborn care'],
        experienceDuration: '3 – 5 years',
        languages: ['Kannada'],
        preferredCare: ['Newborn'],
        serviceAreas: ['Indiranagar'],
        bio: 'Dedicated newborn and infant caregiver with 4 years of gentle home support.',
      }),
    ).toBe(100);
  });

  test('secureAuthStorage rejects non-partner roles', async () => {
    await expect(
      secureAuthStorage.saveSession({
        accessToken: 'tok',
        refreshToken: 'ref',
        partnerId: 'usr-1',
        phone: '+91 9845000000',
        role: 'PARENT_USER' as never,
        mode: 'DEMO',
        expiresAt: new Date(Date.now() + 60000).toISOString(),
      }),
    ).rejects.toThrow('Unauthorized role');
  });
});

describe('Demo Gateway Verification, Enquiries & ₹29 Subscription Rules', () => {
  test('new partner registration & checklist review never auto-approve on client', async () => {
    const challenge = await demoSandboxGateway.requestOtp('+91 9880011223');
    const auth = await demoSandboxGateway.verifyOtp({
      phone: '+91 9880011223',
      otp: '123456',
      challengeId: challenge.challengeId,
    });

    expect(auth.isNewPartner).toBe(true);

    const submittedProfile = await demoSandboxGateway.submitProfile(
      auth.session,
      {
        currentStep: 7,
        fullName: 'Meenakshi K.',
        city: 'Bengaluru',
        eligibilityConfirmed: true,
        skills: ['Newborn care', 'First aid'],
        experienceDuration: '3 – 5 years',
        experienceYears: 4,
        languages: ['Kannada', 'English'],
        preferredCare: ['Newborn', 'Daytime'],
        serviceAreas: ['Indiranagar'],
        bio: 'Experienced newborn caregiver focused on calm routines and hygiene.',
      },
    );

    expect(submittedProfile.profileSubmitted).toBe(true);
    expect(submittedProfile.verification.overallState).toBe('NOT_STARTED');

    await demoSandboxGateway.submitScreeningDocument(auth.session, 'identity', {
      status: 'SUBMITTED',
      documentType: 'Aadhaar Card',
      hasFront: true,
      hasBack: true,
      requiresBack: true,
    });
    await demoSandboxGateway.submitScreeningDocument(auth.session, 'address', {
      status: 'SUBMITTED',
      documentType: 'Utility Bill',
      hasFront: true,
      hasBack: false,
      requiresBack: false,
    });
    await demoSandboxGateway.saveEmployerReferences(auth.session, {
      notApplicable: true,
      items: [],
    });
    await demoSandboxGateway.submitBackgroundConsent(auth.session, true);
    await demoSandboxGateway.submitFitnessVerification(auth.session, {
      generalFitnessDeclared: true,
      immunizationReady: true,
      hasFitnessNote: false,
    });

    const underReview = await demoSandboxGateway.submitVerificationForReview(
      auth.session,
    );
    expect(underReview.verification.overallState).toBe('UNDER_REVIEW');
    expect(
      underReview.verification.backgroundConsent.backgroundCheckCompleted,
    ).toBe(false);

    await expect(
      demoSandboxGateway.setOnlineAvailability(auth.session, true),
    ).rejects.toThrow('verification');
  });

  test('subscription payment requires backend verification and failure never activates', async () => {
    const { session } = await demoSandboxGateway.enterDemoSandbox(
      'unsubscribed',
    );
    const snapBefore = await demoSandboxGateway.fetchWorkspace(session);
    expect(snapBefore.profile.subscription.status).toBe('INACTIVE');
    expect(snapBefore.enquiries).toHaveLength(0);

    // Online is blocked while subscription is inactive
    await expect(
      demoSandboxGateway.setOnlineAvailability(session, true),
    ).rejects.toThrow('Membership');

    const orderFail = await demoSandboxGateway.initiateSubscriptionCheckout(
      session,
      'UPI',
    );
    expect(orderFail.amountInr).toBe(29);

    await expect(
      demoSandboxGateway.verifySubscriptionPayment(session, {
        checkoutOrderId: orderFail.checkoutOrderId,
        method: 'UPI',
        simulateFailure: true,
      }),
    ).rejects.toThrow('Payment was not confirmed');

    const snapStillInactive = await demoSandboxGateway.fetchWorkspace(session);
    expect(snapStillInactive.profile.subscription.status).toBe('INACTIVE');

    const orderSuccess = await demoSandboxGateway.initiateSubscriptionCheckout(
      session,
      'UPI',
    );
    const paid = await demoSandboxGateway.verifySubscriptionPayment(session, {
      checkoutOrderId: orderSuccess.checkoutOrderId,
      method: 'UPI',
      simulateFailure: false,
    });
    expect(paid.profile.subscription.status).toBe('ACTIVE');
    expect(paid.transaction.status).toBe('PAID');
    expect(paid.transaction.amountInr).toBe(29);
  });

  test('pre-authorization enquiries mask exact address until authorized', async () => {
    const { session } = await demoSandboxGateway.enterDemoSandbox('verified');
    const snap = await demoSandboxGateway.fetchWorkspace(session);
    const newEnq = snap.enquiries.find(e => e.status === 'NEW');
    expect(newEnq).toBeDefined();
    expect(newEnq!.addressAuthorized).toBe(false);
    expect(newEnq!.exactAddress).toBeUndefined();
    expect(newEnq!.familyContactPhone).toBeUndefined();

    const updated = await demoSandboxGateway.expressEnquiryInterest(
      session,
      newEnq!.id,
      'Available as scheduled.',
    );
    expect(updated.status).toBe('INTERESTED');
  });

  test('offline availability hides new requests without hiding confirmed bookings', async () => {
    const { session } = await demoSandboxGateway.enterDemoSandbox('verified');
    const before = await demoSandboxGateway.fetchWorkspace(session);
    const pendingRequest = before.enquiries.find(e => e.status === 'NEW');
    const bookingIds = before.managedBookings.map(booking => booking.id).sort();

    expect(pendingRequest).toBeDefined();
    await demoSandboxGateway.setOnlineAvailability(session, false);

    const offline = await demoSandboxGateway.fetchWorkspace(session);
    expect(offline.profile.isOnline).toBe(false);
    expect(offline.enquiries.some(e => e.status === 'NEW')).toBe(false);
    expect(offline.managedBookings.map(booking => booking.id).sort()).toEqual(
      bookingIds,
    );
    const newRequest: BroadcastCustomerRequestInput = {
      requestId: `offline-broadcast-${Date.now()}`,
      enquiryNumber: 'REQ-OFFLINE',
      careCategory: 'Infant care',
      preferredCareTags: ['Infant'],
      childAgeGroup: 'Infant (3 - 12 months)',
      serviceArea: 'Indiranagar',
      dateText: 'Tomorrow',
      timeText: '10:00 AM',
      durationLabel: '4 hours',
      requiredSkills: [],
      shortSummary: 'A new family request.',
      customerPreferences: [],
      expiresAtIso: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    };
    const dispatch = demoSandboxGateway.distributeCustomerBookingRequest(
      newRequest,
    );
    expect(dispatch.eligibleNannyIds).not.toContain(session.partnerId);
    expect(
      demoSandboxGateway
        .getDispatchesForRequest(newRequest.requestId)
        .some(record => record.nannyId === session.partnerId),
    ).toBe(false);
    await expect(
      demoSandboxGateway.acceptBookingRequest(session, {
        enquiryId: pendingRequest!.id,
        idempotencyKey: `offline-${pendingRequest!.id}`,
      }),
    ).rejects.toThrow('Available for Work');

    await demoSandboxGateway.setOnlineAvailability(session, true);
    const online = await demoSandboxGateway.fetchWorkspace(session);
    expect(online.profile.isOnline).toBe(true);
    expect(online.enquiries.some(e => e.status === 'NEW')).toBe(true);
  });

  test('Stage 1 Payments: integer paise math, idempotent booking credits, Admin commission & historical snapshots', async () => {
    const calc = calculateNetEarningsPaise(200000, 10, 0);
    expect(calc.commissionAmountPaise).toBe(20000);
    expect(calc.netNannyEarningsPaise).toBe(180000);
    expect(formatPaiseToINR(calc.netNannyEarningsPaise)).toBe('₹1,800');
    expect(formatPaiseToINR(12550)).toBe('₹125.50');

    const { session } = await demoSandboxGateway.enterDemoSandbox('verified');
    const before = await demoSandboxGateway.fetchPaymentsOverview(session);
    expect(before.wallet.withdrawalStage2Enabled).toBe(true);
    expect(before.activeCommissionRule.commissionPercent).toBe(10);

    // Non-admin user cannot modify commission rules
    await expect(
      demoSandboxGateway.updateAdminCommissionRule(session, {
        newPercent: 15,
        effectiveFromIso: new Date().toISOString(),
        reason: 'Unauthorized change attempt',
        adminAuthToken: 'partner-token-only',
      }),
    ).rejects.toThrow('Only authorised Appuge Admin');

    // Authorized Admin updates commission from 10% -> 15%
    const ruleUpdate = await demoSandboxGateway.updateAdminCommissionRule(
      session,
      {
        newPercent: 15,
        effectiveFromIso: '2026-12-01T00:00:00.000Z',
        reason: 'Updated marketplace support tier',
        adminAuthToken: 'admin-super-token-01',
      },
    );
    expect(ruleUpdate.activeRule.commissionPercent).toBe(15);
    expect(ruleUpdate.history[0].previousPercent).toBe(10);
    expect(ruleUpdate.history[0].newPercent).toBe(15);

    // Existing historical booking snapshots remain untouched at 10%
    const afterRuleChange = await demoSandboxGateway.fetchPaymentsOverview(session);
    const oldBooking = afterRuleChange.earnings.find(
      e => e.bookingReference === 'APG-CARE-8810',
    );
    expect(oldBooking?.snapshot.appliedCommissionPercent).toBe(10);
    expect(oldBooking?.snapshot.netNannyEarningsPaise).toBe(180000);

    // New booking credit applies 15% and is idempotent across duplicate retries
    const credit1 = await demoSandboxGateway.processCompletedBookingCredit(
      session,
      {
        bookingId: 'nbk-9901',
        bookingReference: 'APG-CARE-9901',
        bookingTitle: 'Evening Infant Routine',
        bookingDateLabel: '30 Nov 2026',
        eligibleBookingAmountPaise: 200000,
        idempotencyKey: 'idem-nbk-9901',
      },
    );
    const newBooking = credit1.earnings.find(
      e => e.bookingReference === 'APG-CARE-9901',
    );
    expect(newBooking?.snapshot.appliedCommissionPercent).toBe(15);
    expect(newBooking?.snapshot.commissionAmountPaise).toBe(30000);
    expect(newBooking?.snapshot.netNannyEarningsPaise).toBe(170000);
    expect(newBooking?.walletCreditStatus).toBe('PENDING');

    const pendingAfter1 = credit1.wallet.pendingEarningsPaise;

    // Duplicate credit with same idempotencyKey must NOT double-credit wallet
    const creditDuplicate =
      await demoSandboxGateway.processCompletedBookingCredit(session, {
        bookingId: 'nbk-9901',
        bookingReference: 'APG-CARE-9901',
        bookingTitle: 'Evening Infant Routine',
        bookingDateLabel: '30 Nov 2026',
        eligibleBookingAmountPaise: 200000,
        idempotencyKey: 'idem-nbk-9901',
      });
    expect(creditDuplicate.wallet.pendingEarningsPaise).toBe(pendingAfter1);

    // Settling moves ₹1,700 from Pending -> Available
    const settled = await demoSandboxGateway.settlePendingBookingEarning(
      session,
      'nbk-9901',
    );
    expect(settled.wallet.pendingEarningsPaise).toBe(pendingAfter1 - 170000);
    expect(settled.wallet.availableBalancePaise).toBe(
      before.wallet.availableBalancePaise + 170000,
    );
  });

  test('validates bank & UPI payout methods, masks details, reserves withdrawal, and restores on failure', async () => {
    const { session } = await demoSandboxGateway.enterDemoSandbox('verified');

    // Invalid IFSC fails cleanly
    await expect(
      demoSandboxGateway.addBankPayoutMethod(session, {
        accountHolderName: 'Lakshmi Rao',
        accountNumber: '123456789012',
        confirmAccountNumber: '123456789012',
        ifscCode: 'BADIFSC',
      }),
    ).rejects.toThrow();

    // Valid bank account is saved and masked
    const afterBank = await demoSandboxGateway.addBankPayoutMethod(session, {
      accountHolderName: 'Lakshmi Rao',
      accountNumber: '123456789012',
      confirmAccountNumber: '123456789012',
      ifscCode: 'HDFC0001234',
    });
    expect(afterBank.payoutMethods[0].maskedDetail).toBe('•••• 9012 · HDFC0001234');

    // Valid UPI ID is saved and masked
    const afterUpi = await demoSandboxGateway.addUpiPayoutMethod(session, {
      upiId: 'lakshmi@okicici',
    });
    expect(afterUpi.payoutMethods[0].maskedDetail).toBe('la***@okicici');

    const availableBefore = afterUpi.wallet.availableBalancePaise;
    const payoutMethodId = afterUpi.payoutMethods[0].id;

    // Cannot withdraw more than available balance
    await expect(
      demoSandboxGateway.requestWithdrawal(session, {
        payoutMethodId,
        amountPaise: availableBefore + 10000,
        idempotencyKey: 'wd-over-limit',
      }),
    ).rejects.toThrow();

    // Request withdrawal reserves balance in PROCESSING (never immediately TRANSFERRED)
    const processingSnap = await demoSandboxGateway.requestWithdrawal(session, {
      payoutMethodId,
      amountPaise: 100000,
      idempotencyKey: 'wd-test-1',
    });
    expect(processingSnap.activeWithdrawal?.status).toBe('PROCESSING');
    expect(processingSnap.wallet.availableBalancePaise).toBe(
      availableBefore - 100000,
    );
    expect(processingSnap.wallet.withdrawalProcessingPaise).toBe(100000);

    // Duplicate idempotencyKey does NOT double-deduct
    const duplicateSnap = await demoSandboxGateway.requestWithdrawal(session, {
      payoutMethodId,
      amountPaise: 100000,
      idempotencyKey: 'wd-test-1',
    });
    expect(duplicateSnap.wallet.availableBalancePaise).toBe(
      availableBefore - 100000,
    );

    // Failed transfer restores available balance cleanly
    const failedSnap = await demoSandboxGateway.confirmWithdrawalOutcome(
      session,
      {
        withdrawalId: processingSnap.activeWithdrawal!.id,
        simulateFailure: true,
      },
    );
    expect(failedSnap.activeWithdrawal?.status).toBe('FAILED');
    expect(failedSnap.wallet.availableBalancePaise).toBe(availableBefore);
    expect(failedSnap.wallet.withdrawalProcessingPaise).toBe(0);

    // Successful provider confirmation moves funds to totalWithdrawnPaise
    const wd2 = await demoSandboxGateway.requestWithdrawal(session, {
      payoutMethodId,
      amountPaise: 50000,
      idempotencyKey: 'wd-test-2',
    });
    const successSnap = await demoSandboxGateway.confirmWithdrawalOutcome(
      session,
      {
        withdrawalId: wd2.activeWithdrawal!.id,
        simulateFailure: false,
      },
    );
    expect(successSnap.activeWithdrawal?.status).toBe('TRANSFERRED');
    expect(successSnap.wallet.availableBalancePaise).toBe(
      availableBefore - 50000,
    );
    expect(successSnap.wallet.totalWithdrawnPaise).toBe(50000);
  });

  test('booking request accept/reject, concurrency guard, and start/complete attendance workflow', async () => {
    const { session } = await demoSandboxGateway.enterDemoSandbox('verified');
    const req1 = demoSandboxGateway.injectSimulatedEnquiry();
    const req2 = demoSandboxGateway.injectSimulatedEnquiry();

    // Accept req1 -> creates UPCOMING booking
    const accepted = await demoSandboxGateway.acceptBookingRequest(session, {
      enquiryId: req1.id,
      idempotencyKey: `accept-${req1.id}-1`,
    });
    expect(accepted.booking.status).toBe('UPCOMING');
    expect(accepted.enquiry.addressAuthorized).toBe(true);

    // Concurrent second accept fails with unavailable message
    await expect(
      demoSandboxGateway.acceptBookingRequest(session, {
        enquiryId: req1.id,
        idempotencyKey: `accept-${req1.id}-2`,
      }),
    ).rejects.toThrow('This request is no longer available.');

    // Reject req2 -> marks CLOSED without penalty
    const rejected = await demoSandboxGateway.rejectBookingRequest(session, {
      enquiryId: req2.id,
      reason: 'Schedule conflict',
    });
    expect(rejected.status).toBe('CLOSED');

    // Start work -> ONGOING -> Complete work -> COMPLETED + credits wallet
    const started = await demoSandboxGateway.startBookingWork(
      session,
      accepted.booking.id,
    );
    expect(started.status).toBe('ONGOING');
    expect(started.attendance.startedAtIso).toBeTruthy();

    const completed = await demoSandboxGateway.completeBookingWork(session, {
      bookingId: accepted.booking.id,
    });
    expect(completed.booking.status).toBe('COMPLETED');
    expect(completed.payments.earnings.some(e => e.bookingId === accepted.booking.id)).toBe(true);
  });

  test('new partner registration preserves own identity and does not switch to Lakshmi Devi', async () => {
    const challenge = await demoSandboxGateway.requestOtp('+91 7032496896');
    const auth = await demoSandboxGateway.verifyOtp({
      phone: '+91 7032496896',
      otp: '123456',
      challengeId: challenge.challengeId,
    });
    expect(auth.isNewPartner).toBe(true);

    const submitted = await demoSandboxGateway.submitProfile(auth.session, {
      currentStep: 7,
      fullName: 'Priya Sharma',
      city: 'Bengaluru',
      eligibilityConfirmed: true,
      skills: ['Newborn care'],
      experienceDuration: '3 – 5 years',
      experienceYears: 4,
      languages: ['English', 'Hindi'],
      preferredCare: ['Newborn'],
      serviceAreas: ['Indiranagar'],
      bio: 'Caring nanny.',
    });
    expect(submitted.fullName).toBe('Priya Sharma');
    expect(submitted.id).not.toBe('nan-lakshmi');

    const approved = await demoSandboxGateway.approveCurrentDemoAccount(
      auth.session,
    );
    expect(approved.fullName).toBe('Priya Sharma');
    expect(approved.phone).toBe('+91 7032496896');
    expect(approved.verification.overallState).toBe('APPROVED');
    expect(approved.id).not.toBe('nan-lakshmi');
  });
});
