import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { authApi } from '../../services/api';
import { getRoleHomeRoute } from '../../config/navigation';
import fixitLogo from '../../assets/fixit-logo.png';
import fixitBackground from '../../assets/fixit-background.jpg';
import {
  MunicipalitySelector,
  type MunicipalitySelectionValue,
} from '../../components/common/MunicipalitySelector';
import '../../styles/pages/auth.css';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const profile = await login(email.trim(), password);
      showToast('Welcome', `Signed in as ${profile.fullName}.`, 'success');
      navigate(getRoleHomeRoute(profile.roles));
    } catch (err) {
      showToast('Login Failed', err instanceof Error ? err.message : 'Invalid credentials', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-bg-page">
      <div
        className="auth-bg-image"
        style={{ backgroundImage: `url(${fixitBackground})` }}
        aria-hidden="true"
      />
      <div className="auth-bg-overlay" aria-hidden="true" />
      <div className="card w-100 auth-bg-card" style={{ maxWidth: '460px' }}>
        <div className="card-body p-4">
          <div className="text-center mb-4">
            <img
              src={fixitLogo}
              alt="Fixit Logo"
              className="rounded mb-2"
              style={{ width: 52, height: 52, objectFit: 'contain' }}
            />
            <h1 className="h4 mb-1">Fixit Municipal Portal</h1>
            <p className="text-muted small mb-0">
              Community Issue Reporting &amp; Operations Management
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label className="form-label fw-medium">Email Address</label>
              <div className="input-group">
                <span className="input-group-text bg-light">
                  <i className="bi bi-envelope" />
                </span>
                <input
                  type="email"
                  className="form-control"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.co.za"
                />
              </div>
            </div>

            <div className="mb-3">
              <div className="d-flex justify-content-between">
                <label className="form-label fw-medium">Password</label>
                <Link to="/forgot-password" className="small text-decoration-none">
                  Forgot password?
                </Link>
              </div>
              <div className="input-group">
                <span className="input-group-text bg-light">
                  <i className="bi bi-lock" />
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-control"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary bg-light"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-orange w-100 py-2 mt-2"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" />
                  Signing in...
                </>
              ) : (
                <>
                  <i className="bi bi-box-arrow-in-right me-2" />
                  Sign In
                </>
              )}
            </button>
          </form>

          <hr className="my-4" />

          <div className="text-center small">
            <span className="text-muted">Community resident without an account?</span>{' '}
            <Link to="/register" className="fw-semibold text-decoration-none">
              Register as a Resident
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [residentialArea, setResidentialArea] = useState('');
  const [munSelection, setMunSelection] = useState<MunicipalitySelectionValue>({
    province: '',
    districtMunicipalityId: '',
    municipalityId: '',
    wardId: '',
    townOrSuburb: '',
    municipalityNotListed: false,
    suggestedMunicipalityName: '',
    suggestedProvince: '',
    suggestedMunicipalityType: '',
  });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      showToast('Validation Error', 'Passwords do not match.', 'error');
      return;
    }

    if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
      showToast(
        'Password Requirements',
        'Password must be at least 8 characters and include uppercase, lowercase, and a number.',
        'error'
      );
      return;
    }

    if (!munSelection.municipalityNotListed && !munSelection.municipalityId) {
      showToast('Municipality Required', 'Please select your municipality or choose "Other / Municipality not listed".', 'error');
      return;
    }

    if (
      munSelection.municipalityNotListed &&
      (!munSelection.suggestedMunicipalityName.trim() || !munSelection.suggestedProvince)
    ) {
      showToast('Suggestion Required', 'Please enter the municipality name and province.', 'error');
      return;
    }

    setLoading(true);
    try {
      const profile = await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        phoneNumber: phoneNumber.trim() || undefined,
        residentialArea: residentialArea.trim() || undefined,
        municipalityId: munSelection.municipalityNotListed ? undefined : munSelection.municipalityId,
        wardId: munSelection.municipalityNotListed ? undefined : munSelection.wardId || undefined,
        townOrSuburb: munSelection.townOrSuburb.trim() || undefined,
        municipalityNotListed: munSelection.municipalityNotListed,
        suggestedMunicipalityName: munSelection.municipalityNotListed
          ? munSelection.suggestedMunicipalityName.trim()
          : undefined,
        suggestedProvince: munSelection.municipalityNotListed
          ? munSelection.suggestedProvince || undefined
          : undefined,
        suggestedMunicipalityType: munSelection.municipalityNotListed
          ? munSelection.suggestedMunicipalityType || undefined
          : undefined,
      });
      showToast(
        'Account Registered',
        profile.municipalityVerificationStatus === 'PendingVerification'
          ? `Welcome, ${profile.fullName}! Your municipality suggestion has been submitted for verification.`
          : `Welcome, ${profile.fullName}! You can now submit and track community reports.`,
        'success'
      );
      navigate(getRoleHomeRoute(profile.roles));
    } catch (err) {
      showToast(
        'Registration Failed',
        err instanceof Error ? err.message : 'Unable to complete registration',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-bg-page">
      <div
        className="auth-bg-image"
        style={{ backgroundImage: `url(${fixitBackground})` }}
        aria-hidden="true"
      />
      <div className="auth-bg-overlay" aria-hidden="true" />
      <div className="card w-100 auth-bg-card" style={{ maxWidth: '960px' }}>
        <div className="card-body p-4">
          <div className="text-center mb-4">
            <img
              src={fixitLogo}
              alt="Fixit Logo"
              className="rounded mb-2"
              style={{ width: 48, height: 48, objectFit: 'contain' }}
            />
            <h1 className="h4 mb-1">Resident Self-Registration</h1>
            <p className="text-muted small mb-0">
              Create your resident account to report municipal infrastructure issues and track repairs
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            {/* Row 1: Two columns — Personal details (left) & Municipality selection (right) */}
            <div className="row g-4 mb-3">
              <div className="col-lg-6">
                <div className="mb-3">
                  <label className="form-label fw-medium">Full Name *</label>
                  <div className="input-group">
                    <span className="input-group-text bg-light">
                      <i className="bi bi-person" />
                    </span>
                    <input
                      type="text"
                      className="form-control"
                      required
                      maxLength={120}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Thandiwe Nkosi"
                    />
                  </div>
                </div>

                <div className="mb-3">
                  <label className="form-label fw-medium">Email Address *</label>
                  <div className="input-group">
                    <span className="input-group-text bg-light">
                      <i className="bi bi-envelope" />
                    </span>
                    <input
                      type="email"
                      className="form-control"
                      required
                      maxLength={180}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.co.za"
                    />
                  </div>
                </div>

                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label fw-medium">Phone Number</label>
                    <div className="input-group">
                      <span className="input-group-text bg-light">
                        <i className="bi bi-telephone" />
                      </span>
                      <input
                        type="tel"
                        className="form-control"
                        maxLength={30}
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="+27 72 000 0000"
                      />
                    </div>
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-medium">Residential Area / Street</label>
                    <div className="input-group">
                      <span className="input-group-text bg-light">
                        <i className="bi bi-geo-alt" />
                      </span>
                      <input
                        type="text"
                        className="form-control"
                        maxLength={120}
                        value={residentialArea}
                        onChange={(e) => setResidentialArea(e.target.value)}
                        placeholder="e.g., Extension 4"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-lg-6">
                <div className="border rounded p-3 bg-light h-100">
                  <div className="small fw-bold mb-2">
                    <i className="bi bi-building me-1" style={{ color: '#E88B32' }} />
                    South African Municipality Selection
                  </div>
                  <MunicipalitySelector
                    value={munSelection}
                    onChange={setMunSelection}
                    allowNotListed
                    showWardAndTown
                    required
                  />
                </div>
              </div>
            </div>

            {/* Row 2: Passwords, submit button, and sign-in link */}
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label fw-medium">Password *</label>
                <div className="input-group">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="form-control"
                    required
                    minLength={8}
                    maxLength={100}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min. 8 characters"
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary bg-light"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                  </button>
                </div>
              </div>

              <div className="col-md-6">
                <label className="form-label fw-medium">Confirm Password *</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-control"
                  required
                  minLength={8}
                  maxLength={100}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                />
              </div>

              <div className="col-12">
                <div className="form-text small">
                  Password must be at least 8 characters long and include uppercase, lowercase, and numeric characters.
                </div>
              </div>

              <div className="col-12">
                <button
                  type="submit"
                  className="btn btn-orange w-100 py-2"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" />
                      Creating Account...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-person-plus me-2" />
                      Create Resident Account
                    </>
                  )}
                </button>
              </div>

              <div className="col-12">
                <hr className="my-2" />
                <div className="text-center small">
                  <span className="text-muted">Already have an account?</span>{' '}
                  <Link to="/login" className="fw-semibold text-decoration-none">
                    Sign In
                  </Link>
                </div>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [verificationCode, setVerificationCode] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      if (res.verificationCode) {
        setVerificationCode(res.verificationCode);
        setTokenInput(res.verificationCode);
      }
      showToast('Reset Requested', 'Verification code generated.', 'success');
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Request failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.resetPassword(email.trim(), tokenInput.trim(), newPassword);
      showToast('Password Reset', 'Your password has been updated. Please sign in.', 'success');
      navigate('/login');
    } catch (err) {
      showToast('Reset Failed', err instanceof Error ? err.message : 'Could not reset password', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-vh-100 d-flex align-items-center justify-content-center p-3"
      style={{ backgroundColor: '#252B2B' }}
    >
      <div className="card w-100" style={{ maxWidth: '460px' }}>
        <div className="card-body p-4">
          <div className="text-center mb-3">
            <img
              src={fixitLogo}
              alt="Fixit Logo"
              className="rounded mb-2"
              style={{ width: 48, height: 48, objectFit: 'contain' }}
            />
            <h1 className="h5 mb-1">Account Password Recovery</h1>
            <p className="text-muted small mb-0">
              Enter your registered email address to request a password reset code.
            </p>
          </div>

          {!verificationCode ? (
            <form onSubmit={handleRequestCode}>
              <div className="mb-3">
                <label className="form-label fw-medium">Email Address</label>
                <input
                  type="email"
                  className="form-control"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-orange w-100" disabled={loading}>
                {loading ? 'Sending...' : 'Request Reset Code'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword}>
              <div className="p-2 mb-3 rounded border bg-light small">
                <strong>Verification Code:</strong> <code>{verificationCode}</code>
              </div>
              <div className="mb-3">
                <label className="form-label fw-medium">Reset Code</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                />
              </div>
              <div className="mb-3">
                <label className="form-label fw-medium">New Password</label>
                <div className="input-group">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    className="form-control"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary bg-light"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    title={showNewPassword ? 'Hide password' : 'Show password'}
                  >
                    <i className={`bi ${showNewPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                  </button>
                </div>
              </div>
              <button type="submit" className="btn btn-orange w-100" disabled={loading}>
                {loading ? 'Updating...' : 'Reset Password'}
              </button>
            </form>
          )}

          <div className="mt-3 text-center">
            <Link to="/login" className="small text-decoration-none">
              <i className="bi bi-arrow-left me-1" /> Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
