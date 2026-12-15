export interface AuthSession {
  mobileNumber: string;
  isDemo: boolean;
  authenticatedAt: string;
}

export interface SendOtpResult {
  success: boolean;
  isDemo: boolean;
  demoOtpHint?: string;
  errorCode?: 'invalid_phone' | 'demo_disabled' | 'unknown';
}

export interface VerifyOtpResult {
  success: boolean;
  session?: AuthSession;
  errorCode?: 'invalid_otp' | 'demo_disabled' | 'unknown';
}
