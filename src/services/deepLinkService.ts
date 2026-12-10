export type DeepLinkRoute =
  | {
      tab: 'Home';
      openVerification?: boolean;
      openNotifications?: boolean;
      openAvailability?: boolean;
    }
  | { tab: 'Requests'; enquiryId?: string }
  | { tab: 'MyBookings' }
  | { tab: 'Payments' }
  | {
      tab: 'Profile';
      section?:
        | 'verification'
        | 'notifications'
        | 'support'
        | 'payments'
        | 'subscription'
        | 'reviews';
    };

/**
 * Parses partner deep links (`appugepartner://...`) into destination tabs or modals.
 */
export function parsePartnerDeepLink(
  url: string | null | undefined,
): DeepLinkRoute | null {
  if (!url || typeof url !== 'string') {
    return null;
  }

  const trimmed = url.trim();
  const withoutScheme = trimmed
    .replace(/^appugepartner:\/\//i, '')
    .replace(/^\/+/, '');
  const [rawPath] = withoutScheme.split('?');
  const parts = rawPath.split('/').filter(Boolean);

  if (parts.length === 0) {
    return { tab: 'Home' };
  }

  const root = parts[0].toLowerCase();
  const entityId = parts[1];

  switch (root) {
    case 'home':
      return { tab: 'Home' };
    case 'enquiries':
    case 'enquiry':
    case 'requests':
    case 'request':
      return { tab: 'Requests', enquiryId: entityId };
    case 'bookings':
    case 'booking':
      return { tab: 'MyBookings' };
    case 'availability':
    case 'schedule':
      return { tab: 'Home', openAvailability: true };
    case 'subscription':
    case 'membership':
      return { tab: 'Profile', section: 'subscription' };
    case 'payments':
    case 'wallet':
    case 'earnings':
      return { tab: 'Payments' };
    case 'verification':
      return { tab: 'Home', openVerification: true };
    case 'notifications':
      return { tab: 'Home', openNotifications: true };
    case 'support':
      return { tab: 'Profile', section: 'support' };
    case 'profile':
      return { tab: 'Profile' };
    default:
      return { tab: 'Home' };
  }
}
