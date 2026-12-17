/**
 * Live NestJS OpenAPI 3.0 Endpoint Map
 * Base URL configured in src/services/api/config.ts
 */
export const LIVE_API_PATHS = {
  health: '/api/v1/health',
  partnerAuth: {
    otpRequest: '/api/v1/partner/auth/otp/request',
    otpVerify: '/api/v1/partner/auth/otp/verify',
    login: '/api/v1/partner/auth/login',
    googleIdToken: '/api/v1/partner/auth/google/id-token',
    verify: '/api/v1/partner/auth/verify',
    logout: '/api/v1/partner/auth/logout',
    logoutAll: '/api/v1/partner/auth/logout-all',
    register: '/api/v1/partner/auth/register',
    checkAvailability: '/api/nanny-auth/check-availability',
  },
  nannyAuth: {
    register: '/api/v1/auth/nanny/register',
    login: '/api/v1/auth/nanny/login',
    logout: '/api/v1/auth/nanny/logout',
    logoutAll: '/api/v1/auth/nanny/logout-all',
    verify: '/api/v1/auth/nanny/verify',
    upgradeSession: '/api/v1/auth/nanny/upgrade-session',
    refresh: '/api/v1/auth/refresh',
    sessions: '/api/v1/auth/sessions',
    pushTokens: '/api/v1/auth/push-tokens',
  },
  nanny: {
    me: '/api/v1/nanny/me',
    profile: '/api/v1/nanny/profile',
    applicationDraft: '/api/v1/nanny/application/draft',
    applicationSubmit: '/api/v1/nanny/application/submit',
    applications: '/api/v1/nanny/applications',
    kycUpload: '/api/v1/nanny/kyc/upload',
    verificationReferences: '/api/v1/nanny/verification/references',
    verificationConsent: '/api/v1/nanny/verification/consent',
    availability: '/api/v1/nanny/availability',
    bookings: '/api/v1/nanny-bookings',
    careServices: '/api/v1/care-services',
    kycFile: (docId: string) => `/api/v1/nanny/kyc/${docId}/file`,
  },
  notifications: {
    list: '/api/v1/notifications',
    readAll: '/api/v1/notifications/read-all',
    markRead: (itemId: string) => `/api/v1/notifications/${itemId}/read`,
  },
  support: {
    list: '/api/v1/support',
    reply: (itemId: string) => `/api/v1/support/${itemId}/reply`,
  },
  payments: {
    razorpayConfig: '/api/v1/payments/razorpay/config',
    createOrder: '/api/v1/payments/razorpay/create-order',
    verifyPayment: '/api/v1/payments/razorpay/verify',
  },
} as const;
