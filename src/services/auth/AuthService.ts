import type { AuthSession, SendOtpResult, VerifyOtpResult } from '../../types/auth';

export interface AuthService {
  readonly isDemoMode: boolean;
  isAvailable(): boolean;
  sendOtp(mobileNumber: string): Promise<SendOtpResult>;
  verifyOtp(mobileNumber: string, otp: string): Promise<VerifyOtpResult>;
  getSession(): Promise<AuthSession | null>;
  clearSession(): Promise<void>;
}
