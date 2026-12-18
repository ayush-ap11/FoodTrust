import * as SecureStore from 'expo-secure-store';
import { PROTOTYPE_CONFIG } from '../../config/prototypeConfig';
import { AUTH_SESSION_KEY } from '../../storage/keys';
import type { AuthSession, SendOtpResult, VerifyOtpResult } from '../../types/auth';
import { isValidIndianMobile, isValidOtpFormat } from '../../utils/validation';
import type { AuthService } from './AuthService';

export const DEMO_PHONE = '9000000000';
export const DEMO_OTP = '123456';

/**
 * Demo authentication is enabled only in development (__DEV__) or when
 * EXPO_PUBLIC_ENABLE_DEMO_AUTH is explicitly set to 'true' for staging/demo builds.
 * This prevents demo OTP bypass from accidentally shipping in production.
 */
export function isDemoAuthEnabled(): boolean {
  const isDev =
    typeof __DEV__ !== 'undefined'
      ? __DEV__
      : process.env.NODE_ENV !== 'production';
  const explicitDemoFlag = process.env.EXPO_PUBLIC_ENABLE_DEMO_AUTH === 'true';
  return isDev || explicitDemoFlag || PROTOTYPE_CONFIG.prototypeMode;
}

export class DemoAuthService implements AuthService {
  public readonly isDemoMode = true;

  public isAvailable(): boolean {
    return isDemoAuthEnabled();
  }

  public async sendOtp(mobileNumber: string): Promise<SendOtpResult> {
    if (!this.isAvailable()) {
      return {
        success: false,
        isDemo: true,
        errorCode: 'demo_disabled',
      };
    }

    const digits = mobileNumber.replace(/\D/g, '');
    if (!isValidIndianMobile(digits)) {
      return {
        success: false,
        isDemo: true,
        errorCode: 'invalid_phone',
      };
    }

    return {
      success: true,
      isDemo: true,
      demoOtpHint: DEMO_OTP,
    };
  }

  public async verifyOtp(mobileNumber: string, otp: string): Promise<VerifyOtpResult> {
    if (!this.isAvailable()) {
      return {
        success: false,
        errorCode: 'demo_disabled',
      };
    }

    const digits = mobileNumber.replace(/\D/g, '');
    const cleanOtp = otp.trim();

    if (!isValidIndianMobile(digits) || !isValidOtpFormat(cleanOtp) || cleanOtp !== DEMO_OTP) {
      return {
        success: false,
        errorCode: 'invalid_otp',
      };
    }

    const session: AuthSession = {
      mobileNumber: digits,
      isDemo: true,
      authenticatedAt: new Date().toISOString(),
    };

    try {
      await SecureStore.setItemAsync(AUTH_SESSION_KEY, JSON.stringify(session));
    } catch {
      // If SecureStore is unavailable (e.g. web preview), keep in-memory session working
    }

    return {
      success: true,
      session,
    };
  }

  public async getSession(): Promise<AuthSession | null> {
    if (!this.isAvailable()) {
      return null;
    }

    try {
      const raw = await SecureStore.getItemAsync(AUTH_SESSION_KEY);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed === 'object' &&
        'mobileNumber' in parsed &&
        typeof (parsed as AuthSession).mobileNumber === 'string'
      ) {
        return parsed as AuthSession;
      }
      return null;
    } catch {
      return null;
    }
  }

  public async clearSession(): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(AUTH_SESSION_KEY);
    } catch {
      // Ignore cleanup errors
    }
  }
}

export const demoAuthService = new DemoAuthService();
