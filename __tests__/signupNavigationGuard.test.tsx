import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { PartnerProvider, usePartner } from '../src/context/PartnerContext';
import {
  canAccessApprovedHome,
  isRegistrationCompleteAndSubmitted,
  resolveAuthenticatedPhase,
} from '../src/utils/navigationGuards';
import { PartnerProfile, PartnerRegistrationDraft } from '../src/types/domain';
import { PREVIEW_NANNIES } from '../src/data/frontendPreviewData';
import { localPreferenceStorage } from '../src/services/secureAuthStorage';
import { setDevelopmentPreviewEnabled } from '../src/config/developmentPreview';
import { PARTNER_ENV_CONFIG } from '../src/services/api/config';

function makeBaseProfile(overrides: Partial<PartnerProfile> = {}): PartnerProfile {
  const sample = PREVIEW_NANNIES[0].profile;
  return {
    ...sample,
    id: 'nanny-test-1',
    fullName: 'Test Nanny',
    phone: '+919999988888',
    email: 'test.nanny@example.com',
    profileSubmitted: false,
    applicationStatus: 'draft',
    isOnline: false,
    informationAccuracyAccepted: false,
    policeConsentAccepted: false,
    verification: {
      ...sample.verification,
      overallState: 'NOT_STARTED',
    },
    ...overrides,
  };
}

describe('Centralized Navigation Guards (navigationGuards.ts)', () => {
  test('1, 7: new / unsubmitted draft profile cannot access Home even when developmentPreviewEnabled is true', () => {
    const draftProfile = makeBaseProfile({
      profileSubmitted: false,
      applicationStatus: 'draft',
      verification: {
        ...makeBaseProfile().verification,
        overallState: 'NOT_STARTED',
      },
    });

    expect(isRegistrationCompleteAndSubmitted(null)).toBe(false);
    expect(isRegistrationCompleteAndSubmitted(draftProfile)).toBe(false);
    expect(resolveAuthenticatedPhase(draftProfile)).toBe('REGISTRATION');
    expect(canAccessApprovedHome(draftProfile, false, true)).toBe(false);
    expect(canAccessApprovedHome(draftProfile, true, true)).toBe(false);
  });

  test('8, 9: submitted pending registration goes to Waiting for Approval unless development preview is enabled', () => {
    const submittedPending = makeBaseProfile({
      profileSubmitted: true,
      applicationStatus: 'pending',
      informationAccuracyAccepted: true,
      policeConsentAccepted: true,
      verification: {
        ...makeBaseProfile().verification,
        overallState: 'UNDER_REVIEW',
      },
    });

    expect(isRegistrationCompleteAndSubmitted(submittedPending)).toBe(true);
    expect(resolveAuthenticatedPhase(submittedPending)).toBe('MAIN');
    // Without development preview -> Waiting for Approval (cannot enter approved Home)
    expect(canAccessApprovedHome(submittedPending, false, true)).toBe(false);
    // With development preview in dev -> simulates admin approval ONLY AFTER submission
    expect(canAccessApprovedHome(submittedPending, true, true)).toBe(true);
    // Never enabled in production
    expect(canAccessApprovedHome(submittedPending, true, false)).toBe(false);
  });

  test('10: real approved registration can enter Home even with developmentPreviewEnabled=false', () => {
    const approved = makeBaseProfile({
      profileSubmitted: true,
      applicationStatus: 'verified',
      verification: {
        ...makeBaseProfile().verification,
        overallState: 'APPROVED',
      },
    });

    expect(resolveAuthenticatedPhase(approved)).toBe('MAIN');
    expect(canAccessApprovedHome(approved, false, false)).toBe(true);
    expect(canAccessApprovedHome(approved, false, true)).toBe(true);
  });

  test('rejected or correction_needed profile stays on status screen and is never auto-approved by preview', () => {
    const rejected = makeBaseProfile({
      profileSubmitted: true,
      applicationStatus: 'rejected',
      verification: {
        ...makeBaseProfile().verification,
        overallState: 'REJECTED',
      },
    });
    const correction = makeBaseProfile({
      profileSubmitted: true,
      applicationStatus: 'correction_needed',
      verification: {
        ...makeBaseProfile().verification,
        overallState: 'ADDITIONAL_INFO_REQUIRED',
      },
    });

    expect(resolveAuthenticatedPhase(rejected)).toBe('MAIN');
    expect(canAccessApprovedHome(rejected, true, true)).toBe(false);
    expect(resolveAuthenticatedPhase(correction)).toBe('MAIN');
    expect(canAccessApprovedHome(correction, true, true)).toBe(false);
  });
});

describe('Signup -> OTP -> Registration -> Logout & Demo Switcher Isolation', () => {
  const prevAllowDemo = PARTNER_ENV_CONFIG.allowDemoSandbox;
  beforeEach(() => {
    PARTNER_ENV_CONFIG.allowDemoSandbox = true;
  });
  afterEach(() => {
    PARTNER_ENV_CONFIG.allowDemoSandbox = prevAllowDemo;
  });

  test('2, 12, 13: OTP signup routes to REGISTRATION even when developmentPreviewEnabled is true, demo switcher stays separate, and logout clears state', async () => {
    setDevelopmentPreviewEnabled(true);

    let ctx!: ReturnType<typeof usePartner>;
    const Harness: React.FC = () => {
      ctx = usePartner();
      return null;
    };

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <PartnerProvider>
          <Harness />
        </PartnerProvider>,
      );
    });

    await act(async () => {
      await new Promise<void>(resolve => setTimeout(() => resolve(), 50));
    });

    // Simulate entering Demo Sandbox 'incomplete' (unregistered/draft nanny signup)
    await act(async () => {
      await ctx.enterDemoSandbox('incomplete');
    });

    // New nanny draft MUST route to REGISTRATION, never directly to MAIN/Home
    expect(ctx.phase).toBe('REGISTRATION');
    expect(ctx.profile?.profileSubmitted).toBe(false);
    expect(
      canAccessApprovedHome(ctx.profile, ctx.developmentPreviewEnabled, true),
    ).toBe(false);

    // Logout clears session and profile cleanly
    await act(async () => {
      await ctx.signOut();
    });

    expect(ctx.phase).toBe('AUTH');
    expect(ctx.session).toBeNull();
    expect(ctx.profile).toBeNull();

    // Demo nanny switcher still works independently
    await act(async () => {
      ctx.selectPreviewNanny('preview-lakshmi');
    });
    expect(ctx.selectedPreviewNannyId).toBe('preview-lakshmi');
    expect(ctx.profile?.profileSubmitted).toBe(true);
    expect(
      canAccessApprovedHome(ctx.profile, ctx.developmentPreviewEnabled, true),
    ).toBe(true);

    await act(async () => {
      ctx.selectPreviewNanny('preview-priya');
    });
    expect(ctx.selectedPreviewNannyId).toBe('preview-priya');
    expect(ctx.profile?.fullName).toBe(PREVIEW_NANNIES[1].profile.fullName);

    await act(async () => {
      tree?.unmount();
    });
  });

  test('11: partially completed registration draft resumes at the saved step per phone', async () => {
    const phone = '+919876543210';
    const sampleDraft: PartnerRegistrationDraft = {
      currentStep: 3,
      fullName: 'Asha Devi',
      city: 'Bengaluru',
      eligibilityConfirmed: true,
      skills: ['Newborn care'],
      experienceDuration: '3 – 5 years',
      experienceYears: 4,
      languages: ['Kannada', 'Hindi'],
      preferredCare: ['Newborn'],
      serviceAreas: ['Indiranagar'],
      bio: 'Experienced nanny',
      kycFiles: {},
      informationAccuracyAccepted: false,
      policeConsentAccepted: false,
    };
    await localPreferenceStorage.saveRegistrationDraft(phone, sampleDraft);

    const restored = await localPreferenceStorage.loadRegistrationDraft(phone);

    expect(restored?.currentStep).toBe(3);
    expect(restored?.fullName).toBe('Asha Devi');
    expect(restored?.languages).toEqual(['Kannada', 'Hindi']);

    // Different phone does not see Asha's draft
    const otherPhone = await localPreferenceStorage.loadRegistrationDraft(
      '+919111122222',
    );
    expect(otherPhone).toBeNull();

    await localPreferenceStorage.clearRegistrationDraft(phone);
  });

  test('4, 5, 6: incomplete registration / missing documents / missing consent cannot submit', async () => {
    let ctx!: ReturnType<typeof usePartner>;
    const Harness: React.FC = () => {
      ctx = usePartner();
      return null;
    };

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <PartnerProvider>
          <Harness />
        </PartnerProvider>,
      );
    });

    await act(async () => {
      await ctx.enterDemoSandbox('incomplete');
    });

    await expect(
      ctx.submitNannyApplication({
        informationAccuracyAccepted: false,
        policeConsentAccepted: false,
      }),
    ).rejects.toThrow();

    await expect(
      ctx.submitNannyApplication({
        informationAccuracyAccepted: true,
        policeConsentAccepted: true,
      }),
    ).rejects.toThrow();

    await act(async () => {
      tree?.unmount();
    });
  });
});
