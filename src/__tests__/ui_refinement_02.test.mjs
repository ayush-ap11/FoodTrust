import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { en } = require('../../.tmp-test/i18n/en.js');
const { hi } = require('../../.tmp-test/i18n/hi.js');
const { mr } = require('../../.tmp-test/i18n/mr.js');
const { isValidIndianMobile, isValidOtpFormat } = require('../../.tmp-test/utils/validation.js');

const ROOT = path.resolve(import.meta.dirname, '..', '..');

test('Step 02 login and otp translations are complete across en, hi, mr', () => {
  for (const [code, dict] of [
    ['en', en],
    ['hi', hi],
    ['mr', mr],
  ]) {
    assert.ok(dict.login.title.trim().length > 0, `${code} login.title missing`);
    assert.ok(dict.login.subtitleShort.trim().length > 0, `${code} login.subtitleShort missing`);
    assert.ok(dict.login.demoCompact.trim().length > 0, `${code} login.demoCompact missing`);
    assert.ok(dict.login.cta.trim().length > 0, `${code} login.cta missing`);
    assert.ok(dict.otp.title.trim().length > 0, `${code} otp.title missing`);
    assert.ok(dict.otp.demoCodeLabel.trim().length > 0, `${code} otp.demoCodeLabel missing`);
    assert.ok(dict.otp.editNumber.trim().length > 0, `${code} otp.editNumber missing`);
    assert.ok(dict.otp.resendTimer.includes('{time}'), `${code} otp.resendTimer missing {time}`);
    assert.ok(dict.otp.resendShort.trim().length > 0, `${code} otp.resendShort missing`);
    assert.ok(dict.otp.verifiedSuccess.trim().length > 0, `${code} otp.verifiedSuccess missing`);
  }

  assert.match(hi.login.title, /[\u0900-\u097F]/);
  assert.match(mr.login.title, /[\u0900-\u097F]/);
  assert.match(hi.otp.title, /[\u0900-\u097F]/);
  assert.match(mr.otp.title, /[\u0900-\u097F]/);
});

test('mobile login screen preserves demo auth, +91 India flag, glass panel, and keyboard handling', () => {
  const loginSrc = fs.readFileSync(path.join(ROOT, 'src/app/(auth)/login.tsx'), 'utf8');
  assert.match(loginSrc, /IndiaFlagSvg/);
  assert.match(loginSrc, /\+91/);
  assert.match(loginSrc, /DEMO_PHONE/);
  assert.match(loginSrc, /demoAuthService\.sendOtp/);
  assert.match(loginSrc, /GlassPanel/);
  assert.match(loginSrc, /PremiumActionButton/);
  assert.match(loginSrc, /Keyboard\.addListener/);
  assert.match(loginSrc, /BlurTargetView/);
});

test('OTP screen integrates locked OTPInput, background-accurate countdown, and success micro-interaction', () => {
  const otpSrc = fs.readFileSync(path.join(ROOT, 'src/app/(auth)/otp.tsx'), 'utf8');
  assert.match(otpSrc, /import \{ OTPInput \} from '@\/components\/forms\/OTPInput'/);
  assert.match(otpSrc, /<OTPInput/);
  assert.match(otpSrc, /DEMO_OTP/);
  assert.match(otpSrc, /demoAuthService\.verifyOtp/);
  assert.match(otpSrc, /AppState\.addEventListener/);
  assert.match(otpSrc, /OtpEnvelopeIllustration/);
  assert.match(otpSrc, /AuthTopBar/);
});

test('phone and OTP validation rules handle valid, invalid, and dummy values', () => {
  assert.equal(isValidIndianMobile('9000000000'), true);
  assert.equal(isValidIndianMobile('9876543210'), true);
  assert.equal(isValidIndianMobile('5123456789'), false);
  assert.equal(isValidIndianMobile('98765'), false);

  assert.equal(isValidOtpFormat('123456'), true);
  assert.equal(isValidOtpFormat('12345'), false);
  assert.equal(isValidOtpFormat('12ab56'), false);
});
