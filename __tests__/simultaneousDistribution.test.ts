import { DEMO_VERIFIED_PARTNER } from '../src/data/demoFixtures';
import { demoSandboxGateway } from '../src/services/api/partnerGateway';
import { ManagedBooking, PartnerProfile } from '../src/types/domain';

function makeNanny(
  id: string,
  fullName: string,
  overrides: Partial<PartnerProfile> = {},
): PartnerProfile {
  return {
    ...DEMO_VERIFIED_PARTNER,
    id,
    fullName,
    phone: `+91 98000 ${id.slice(-5).padStart(5, '0')}`,
    ...overrides,
  };
}

describe('Simultaneous Booking Distribution & Concurrent Acceptance', () => {
  test('notifies all eligible nannies in the service area simultaneously and excludes ineligible nannies', async () => {
    const nannyA = makeNanny('nan-sim-a', 'Priya Nair');
    const nannyB = makeNanny('nan-sim-b', 'Kavitha Shetty');
    const wrongAreaNanny = makeNanny('nan-sim-wrong-area', 'Meena Whitefield', {
      serviceAreas: ['Whitefield'],
    });
    const offlineNanny = makeNanny('nan-sim-offline', 'Asha Offline', {
      isOnline: false,
    });
    const conflictingNanny = makeNanny('nan-sim-busy', 'Divya Busy');
    const busyBooking: ManagedBooking = {
      id: 'mbk-conflict-1',
      recordKind: 'CHILDCARE_BOOKING',
      bookingReference: 'APG-CARE-CONFLICT',
      status: 'UPCOMING',
      serviceType: 'Morning Care',
      childAgeGroup: 'Newborn (0 - 3 months)',
      dateLabel: 'Tomorrow',
      timeLabel: '09:00 AM – 01:00 PM',
      durationLabel: '4 hrs',
      serviceArea: 'Indiranagar',
      customerFirstName: 'Riya',
      callAuthorized: true,
      careRequirements: ['Newborn care'],
      attendance: {},
      messages: [],
    };

    const sessA = demoSandboxGateway.registerDemoPartnerProfile(nannyA);
    const sessB = demoSandboxGateway.registerDemoPartnerProfile(nannyB);
    const sessWrong =
      demoSandboxGateway.registerDemoPartnerProfile(wrongAreaNanny);
    const sessOffline =
      demoSandboxGateway.registerDemoPartnerProfile(offlineNanny);
    const sessBusy = demoSandboxGateway.registerDemoPartnerProfile(
      conflictingNanny,
      [busyBooking],
    );

    const reqId = `req-sim-${Date.now()}`;
    const dispatch = demoSandboxGateway.distributeCustomerBookingRequest({
      requestId: reqId,
      enquiryNumber: 'ENQ-SIM-101',
      careCategory: 'Newborn Morning Care',
      preferredCareTags: ['Newborn'],
      childAgeGroup: 'Newborn (0 - 3 months)',
      serviceArea: 'Indiranagar',
      dateText: 'Tomorrow',
      timeText: '09:00 AM – 01:00 PM',
      durationLabel: '4 hrs',
      requiredSkills: ['Newborn care'],
      preferredLanguage: 'Kannada or English',
      shortSummary: 'Gentle newborn morning care.',
      customerPreferences: ['Calm demeanor'],
      proposedEarningsPaise: 180000,
      expiresAtIso: new Date(Date.now() + 3600 * 1000).toISOString(),
    });

    expect(dispatch.eligibleNannyIds).toContain(nannyA.id);
    expect(dispatch.eligibleNannyIds).toContain(nannyB.id);
    expect(dispatch.eligibleNannyIds).not.toContain(wrongAreaNanny.id);
    expect(dispatch.eligibleNannyIds).not.toContain(offlineNanny.id);
    expect(dispatch.eligibleNannyIds).not.toContain(conflictingNanny.id);

    // Re-running dispatch for same requestId prevents duplicate notifications
    const duplicateDispatch =
      demoSandboxGateway.distributeCustomerBookingRequest({
        requestId: reqId,
        enquiryNumber: 'ENQ-SIM-101',
        careCategory: 'Newborn Morning Care',
        preferredCareTags: ['Newborn'],
        childAgeGroup: 'Newborn (0 - 3 months)',
        serviceArea: 'Indiranagar',
        dateText: 'Tomorrow',
        timeText: '09:00 AM – 01:00 PM',
        durationLabel: '4 hrs',
        requiredSkills: ['Newborn care'],
        preferredLanguage: 'Kannada or English',
        shortSummary: 'Gentle newborn morning care.',
        customerPreferences: ['Calm demeanor'],
        proposedEarningsPaise: 180000,
        expiresAtIso: new Date(Date.now() + 3600 * 1000).toISOString(),
      });
    expect(duplicateDispatch.notifiedCount).toBe(0);

    // Both eligible nannies see the request simultaneously; ineligible ones do not
    const [wsA, wsB, wsWrong, wsOffline, wsBusy] = await Promise.all([
      demoSandboxGateway.fetchWorkspace(sessA),
      demoSandboxGateway.fetchWorkspace(sessB),
      demoSandboxGateway.fetchWorkspace(sessWrong),
      demoSandboxGateway.fetchWorkspace(sessOffline),
      demoSandboxGateway.fetchWorkspace(sessBusy),
    ]);

    expect(wsA.enquiries.some(e => e.id === reqId)).toBe(true);
    expect(wsB.enquiries.some(e => e.id === reqId)).toBe(true);
    expect(wsWrong.enquiries.some(e => e.id === reqId)).toBe(false);
    expect(wsOffline.enquiries.some(e => e.id === reqId)).toBe(false);
    expect(wsBusy.enquiries.some(e => e.id === reqId)).toBe(false);
  });

  test('rejecting removes request only for rejecting nanny; concurrent accept assigns exactly ONE winner', async () => {
    const nanny1 = makeNanny('nan-race-1', 'Lakshmi One');
    const nanny2 = makeNanny('nan-race-2', 'Priya Two');
    const nanny3 = makeNanny('nan-race-3', 'Anjali Three');

    const s1 = demoSandboxGateway.registerDemoPartnerProfile(nanny1);
    const s2 = demoSandboxGateway.registerDemoPartnerProfile(nanny2);
    const s3 = demoSandboxGateway.registerDemoPartnerProfile(nanny3);

    const reqId = `req-race-${Date.now()}`;
    demoSandboxGateway.distributeCustomerBookingRequest({
      requestId: reqId,
      enquiryNumber: 'ENQ-RACE-202',
      careCategory: 'Infant Full-Time Support',
      preferredCareTags: ['Infant'],
      childAgeGroup: 'Infant (3 - 12 months)',
      serviceArea: 'Indiranagar',
      dateText: 'Next Monday',
      timeText: '09:00 AM – 05:00 PM',
      durationLabel: '8 hrs',
      requiredSkills: ['Infant care'],
      preferredLanguage: 'English',
      shortSummary: 'Full-day infant care.',
      customerPreferences: ['First aid'],
      proposedEarningsPaise: 240000,
      expiresAtIso: new Date(Date.now() + 3600 * 1000).toISOString(),
    });

    // Nanny 1 rejects -> disappears for Nanny 1, remains active for Nanny 2 & Nanny 3
    await demoSandboxGateway.rejectBookingRequest(s1, {
      enquiryId: reqId,
      reason: 'Personal errand',
    });
    const ws1AfterReject = await demoSandboxGateway.fetchWorkspace(s1);
    const ws2AfterReject = await demoSandboxGateway.fetchWorkspace(s2);
    expect(ws1AfterReject.enquiries.some(e => e.id === reqId)).toBe(false);
    expect(ws2AfterReject.enquiries.some(e => e.id === reqId)).toBe(true);

    // Nanny 2 and Nanny 3 accept at the EXACT same time
    const results = await Promise.allSettled([
      demoSandboxGateway.acceptBookingRequest(s2, {
        enquiryId: reqId,
        idempotencyKey: `idem-${reqId}-2`,
      }),
      demoSandboxGateway.acceptBookingRequest(s3, {
        enquiryId: reqId,
        idempotencyKey: `idem-${reqId}-3`,
      }),
    ]);

    const fulfilled = results.filter(r => r.status === 'fulfilled');
    const rejected = results.filter(r => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    // Losing nanny's dispatch is invalidated, rejecting nanny stays REJECTED, zero remain NOTIFIED
    const dispatches = demoSandboxGateway.getDispatchesForRequest(reqId);
    expect(dispatches.filter(d => d.dispatchStatus === 'ACCEPTED')).toHaveLength(1);
    expect(
      dispatches.filter(d => d.dispatchStatus === 'INVALIDATED').length,
    ).toBeGreaterThanOrEqual(1);
    expect(dispatches.filter(d => d.dispatchStatus === 'REJECTED')).toHaveLength(1);
    expect(dispatches.filter(d => d.dispatchStatus === 'NOTIFIED')).toHaveLength(0);

    // Customer received confirmation notification
    const customerMsgs = demoSandboxGateway.getCustomerNotifications(reqId);
    expect(customerMsgs.some(m => m.includes('accepted your booking'))).toBe(true);
  });

  test('expires unclaimed requests and notifies customer when deadline passes', async () => {
    const nanny = makeNanny('nan-exp-1', 'Sita Exp');
    const sess = demoSandboxGateway.registerDemoPartnerProfile(nanny);

    const reqId = `req-exp-${Date.now()}`;
    demoSandboxGateway.distributeCustomerBookingRequest({
      requestId: reqId,
      enquiryNumber: 'ENQ-EXP-303',
      careCategory: 'Toddler Play Support',
      preferredCareTags: ['Toddler'],
      childAgeGroup: 'Toddler (1 - 3 years)',
      serviceArea: 'Indiranagar',
      dateText: 'Tomorrow',
      timeText: '02:00 PM – 06:00 PM',
      durationLabel: '4 hrs',
      requiredSkills: ['Toddler care'],
      preferredLanguage: 'English',
      shortSummary: 'Afternoon toddler play.',
      customerPreferences: ['Outdoor walk'],
      proposedEarningsPaise: 150000,
      expiresAtIso: new Date(Date.now() - 1000).toISOString(),
    });

    await expect(
      demoSandboxGateway.acceptBookingRequest(sess, {
        enquiryId: reqId,
        idempotencyKey: `idem-${reqId}`,
      }),
    ).rejects.toThrow('expired');

    const customerMsgs = demoSandboxGateway.getCustomerNotifications(reqId);
    expect(customerMsgs.some(m => m.includes('expired'))).toBe(true);
  });
});
