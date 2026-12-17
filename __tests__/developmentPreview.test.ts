import {
  getDevelopmentPreviewEnabled,
  isDevelopmentPreviewAvailable,
  setDevelopmentPreviewEnabled,
} from '../src/config/developmentPreview';
import {
  PREVIEW_NANNIES,
  PREVIEW_REQUESTS,
  PREVIEW_BOOKINGS,
  PREVIEW_NOTIFICATIONS,
} from '../src/data/frontendPreviewData';

describe('Development Home preview', () => {
  test('toggle is reversible and cannot enable outside development', () => {
    const initial = getDevelopmentPreviewEnabled();
    const disabled = setDevelopmentPreviewEnabled(false);
    expect(disabled).toBe(false);

    const requested = setDevelopmentPreviewEnabled(true);
    expect(requested).toBe(isDevelopmentPreviewAvailable);
    expect(getDevelopmentPreviewEnabled()).toBe(isDevelopmentPreviewAvailable);

    setDevelopmentPreviewEnabled(initial);
  });

  test('provides exactly 10 nannies and 15 requests in the frontend catalog', () => {
    expect(PREVIEW_NANNIES).toHaveLength(10);
    expect(PREVIEW_REQUESTS).toHaveLength(15);
    expect(PREVIEW_BOOKINGS.length).toBeGreaterThanOrEqual(4);
    expect(PREVIEW_NOTIFICATIONS.length).toBeGreaterThanOrEqual(4);
    expect(new Set(PREVIEW_NANNIES.map(nanny => nanny.profile.fullName)).size).toBe(10);
    expect(new Set(PREVIEW_REQUESTS.map(request => request.enquiryNumber)).size).toBe(15);
  });
});
