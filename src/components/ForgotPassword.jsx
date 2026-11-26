// ForgotPassword.jsx - Three-step wizard for email OTP-based password reset
import React, { useState, useEffect, useRef } from 'react';
import { forgotPasswordApi, resetPasswordApi, resendOtpApi } from '../api';

// Time constants for OTP countdown and resend cooldown.
const OTP_EXPIRY_SECONDS = 300;
const RESEND_COOLDOWN_SECONDS = 60;

// ForgotPassword component: collects email, verifies OTP, then resets password.
function ForgotPassword({ onResetSuccess, onBackToLogin }) {
  // Step can be 'email' | 'otp' | 'newPassword'
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [otpCountdown, setOtpCountdown] = useState(OTP_EXPIRY_SECONDS);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isResending, setIsResending] = useState(false);
  const countdownRef = useRef(null);
  const resendRef = useRef(null);

  // Clears both interval timers when component unmounts.
  useEffect(() => {
    return () => {
      clearInterval(countdownRef.current);
      clearInterval(resendRef.current);
    };
  }, []);

  // Starts the OTP expiry countdown timer from 300 seconds.
  const startOtpCountdown = () => {
    setOtpCountdown(OTP_EXPIRY_SECONDS);
    clearInterval(countdownRef.current);
    countdownRef.current = setInterval(() => {
      setOtpCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(countdownRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // Starts the resend cooldown timer from 60 seconds.
  const startResendCooldown = () => {
    setResendCooldown(RESEND_COOLDOWN_SECONDS);
    clearInterval(resendRef.current);
    resendRef.current = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(resendRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // Formats a seconds value into MM:SS display string.
  const formatCountdown = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    const paddedSecs = String(secs).padStart(2, '0');
    return `${mins}:${paddedSecs}`;
  };

  // Clears error and success messages when user starts typing.
  const clearMessages = () => {
    setErrorMessage('');
    setSuccessMessage('');
  };

  // Handles email field input change.
  const handleEmailChange = (e) => {
    setEmail(e.target.value);
    clearMessages();
  };

  // Handles OTP field input change, allowing only digits up to 6 characters.
  const handleOtpChange = (e) => {
    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
    setOtp(digitsOnly);
    clearMessages();
  };

  // Handles new password field input change.
  const handleNewPasswordChange = (e) => {
    setNewPassword(e.target.value);
    clearMessages();
  };

  // Handles confirm password field input change.
  const handleConfirmPasswordChange = (e) => {
    setConfirmPassword(e.target.value);
    clearMessages();
  };

  // Submits the email to request a password reset OTP from the backend.
  const handleEmailSubmit = async (e) => {
    e.preventDefault();

    const trimmedEmail = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!trimmedEmail) {
      setErrorMessage('Email address is required.');
      return;
    }

    if (!emailRegex.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setIsLoading(true);
    setErrorMessage('');

    try {
      await forgotPasswordApi({ email: trimmedEmail });
      setEmail(trimmedEmail);
      setStep('otp');
      startOtpCountdown();
      startResendCooldown();
      setSuccessMessage('A 6-digit reset code has been sent to your email.');
    } catch (err) {
      setErrorMessage(err.message || 'Failed to send reset code. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Resends a fresh password reset OTP respecting the 60-second cooldown.
  const handleResendOtp = async () => {
    if (resendCooldown > 0 || isResending) {
      return;
    }

    setIsResending(true);
    setErrorMessage('');

    try {
      await resendOtpApi({ email: email, purpose: 'password_reset' });
      startOtpCountdown();
      startResendCooldown();
      setSuccessMessage('A new reset code has been sent to your email.');
    } catch (err) {
      setErrorMessage(err.message || 'Failed to resend code. Please try again.');
    } finally {
      setIsResending(false);
    }
  };

  // Advances from OTP step to new-password step after basic local validation.
  const handleOtpNext = (e) => {
    e.preventDefault();

    if (!otp || otp.length < 6) {
      setErrorMessage('Please enter the full 6-digit verification code.');
      return;
    }

    if (otpCountdown === 0) {
      setErrorMessage('The verification code has expired. Please request a new one.');
      return;
    }

    clearMessages();
    setStep('newPassword');
  };

  // Submits the OTP and new password together to the backend reset endpoint.
  const handlePasswordReset = async (e) => {
    e.preventDefault();

    if (!newPassword) {
      setErrorMessage('New password is required.');
      return;
    }

    if (newPassword.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    setErrorMessage('');

    try {
      await resetPasswordApi({
        email: email,
        otp: otp,
        newPassword: newPassword,
        confirmPassword: confirmPassword,
      });

      clearInterval(countdownRef.current);
      clearInterval(resendRef.current);
      onResetSuccess();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to reset password. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Renders the email entry step of the forgot password wizard.
  const renderEmailStep = () => {
    return (
      <div className="auth-wrapper">
        <div className="auth-card">
          <div className="auth-brand-header">
            <span className="auth-brand-badge">PBL</span>
            <h2 className="auth-title">Forgot Password</h2>
            <p className="auth-subtitle">
              Enter your registered email address and we will send you a reset code.
            </p>
          </div>

          {errorMessage && (
            <div className="auth-error-banner" role="alert">
              <span>⚠️</span>
              <span>{errorMessage}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={handleEmailSubmit}>
            <div className="auth-field-group">
              <label className="auth-label" htmlFor="fp-email">
                Email Address
              </label>
              <input
                id="fp-email"
                type="email"
                className="auth-input"
                placeholder="name@example.com"
                value={email}
                onChange={handleEmailChange}
                disabled={isLoading}
                autoFocus
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary auth-btn-submit"
              disabled={isLoading}
            >
              {isLoading ? 'Sending Reset Code...' : 'Send Reset Code'}
            </button>
          </form>

          <div className="auth-footer">
            <span>Remembered your password?</span>
            <button
              type="button"
              className="auth-link-btn"
              onClick={onBackToLogin}
              disabled={isLoading}
            >
              Back to Sign In
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Renders the OTP entry step of the forgot password wizard.
  const renderOtpStep = () => {
    return (
      <div className="auth-wrapper">
        <div className="auth-card">
          <div className="auth-brand-header">
            <span className="auth-brand-badge">PBL</span>
            <h2 className="auth-title">Enter Reset Code</h2>
            <p className="auth-subtitle">
              A 6-digit code was sent to <strong>{email}</strong>. Enter it below to continue.
            </p>
          </div>

          {successMessage && (
            <div className="auth-success-banner" role="status">
              <span>✅</span>
              <span>{successMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="auth-error-banner" role="alert">
              <span>⚠️</span>
              <span>{errorMessage}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={handleOtpNext}>
            <div className="auth-field-group">
              <label className="auth-label" htmlFor="fp-otp">
                Verification Code
              </label>
              <input
                id="fp-otp"
                type="text"
                inputMode="numeric"
                className="auth-input"
                placeholder="123456"
                value={otp}
                onChange={handleOtpChange}
                disabled={isLoading}
                autoFocus
                maxLength={6}
              />
            </div>

            <div className="otp-meta-row">
              <span className={otpCountdown <= 60 ? 'otp-countdown otp-countdown-urgent' : 'otp-countdown'}>
                {otpCountdown > 0 ? `Expires in ${formatCountdown(otpCountdown)}` : 'Code expired'}
              </span>
              <button
                type="button"
                className="auth-link-btn"
                onClick={handleResendOtp}
                disabled={resendCooldown > 0 || isResending || isLoading}
              >
                {isResending
                  ? 'Sending...'
                  : resendCooldown > 0
                  ? `Resend in ${resendCooldown}s`
                  : 'Resend Code'}
              </button>
            </div>

            <button
              type="submit"
              className="btn btn-primary auth-btn-submit"
              disabled={isLoading || otp.length < 6}
            >
              Continue
            </button>
          </form>

          <div className="auth-footer">
            <button
              type="button"
              className="auth-link-btn"
              onClick={() => {
                clearInterval(countdownRef.current);
                clearInterval(resendRef.current);
                setStep('email');
                setOtp('');
                clearMessages();
              }}
              disabled={isLoading}
            >
              ← Change Email
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Renders the new password entry step of the forgot password wizard.
  const renderNewPasswordStep = () => {
    return (
      <div className="auth-wrapper">
        <div className="auth-card">
          <div className="auth-brand-header">
            <span className="auth-brand-badge">PBL</span>
            <h2 className="auth-title">Set New Password</h2>
            <p className="auth-subtitle">
              Choose a strong new password for your account.
            </p>
          </div>

          {errorMessage && (
            <div className="auth-error-banner" role="alert">
              <span>⚠️</span>
              <span>{errorMessage}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={handlePasswordReset}>
            <div className="auth-field-group">
              <label className="auth-label" htmlFor="fp-new-password">
                New Password
              </label>
              <input
                id="fp-new-password"
                type="password"
                className="auth-input"
                placeholder="At least 6 characters"
                value={newPassword}
                onChange={handleNewPasswordChange}
                disabled={isLoading}
                autoFocus
              />
            </div>

            <div className="auth-field-group">
              <label className="auth-label" htmlFor="fp-confirm-password">
                Confirm Password
              </label>
              <input
                id="fp-confirm-password"
                type="password"
                className="auth-input"
                placeholder="Repeat your new password"
                value={confirmPassword}
                onChange={handleConfirmPasswordChange}
                disabled={isLoading}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary auth-btn-submit"
              disabled={isLoading}
            >
              {isLoading ? 'Resetting Password...' : 'Reset Password'}
            </button>
          </form>

          <div className="auth-footer">
            <button
              type="button"
              className="auth-link-btn"
              onClick={() => {
                setStep('otp');
                clearMessages();
              }}
              disabled={isLoading}
            >
              ← Back to Code Entry
            </button>
          </div>
        </div>
      </div>
    );
  };

  if (step === 'email') {
    return renderEmailStep();
  }

  if (step === 'otp') {
    return renderOtpStep();
  }

  return renderNewPasswordStep();
}

export default ForgotPassword;
