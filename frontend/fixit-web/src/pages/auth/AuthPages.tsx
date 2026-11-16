import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { authApi } from '../../services/api';
import fixitLogo from '../../assets/fixit-logo.png';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('admin@fixit.gov.za');
  const [password, setPassword] = useState('Admin@Fixit2026!');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const profile = await login(email.trim(), password);
      showToast('Welcome', `Signed in as ${profile.fullName}.`, 'success');
      if (profile.roles.includes('Resident') && profile.roles.length === 1) {
        navigate('/reports');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      showToast('Login Failed', err instanceof Error ? err.message : 'Invalid credentials', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fillDemoRole = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
  };

  return (
    <div
      className="min-vh-100 d-flex align-items-center justify-content-center p-3"
      style={{ backgroundColor: '#252B2B' }}
    >
      <div className="card w-100" style={{ maxWidth: '460px' }}>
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
              Community Issue Reporting & Operations Management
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
                  placeholder="name@fixit.gov.za"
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
                  Login
                </>
              )}
            </button>
          </form>

          <hr className="my-4" />

          <div className="small text-muted mb-2 fw-semibold">
            Quick Demo Role Switcher (Seeded Accounts):
          </div>
          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-sm btn-outline-charcoal"
              onClick={() => fillDemoRole('admin@fixit.gov.za', 'Admin@Fixit2026!')}
            >
              Administrator
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-charcoal"
              onClick={() => fillDemoRole('staff@fixit.gov.za', 'Staff@Fixit2026!')}
            >
              Municipal Staff
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-charcoal"
              onClick={() => fillDemoRole('worker@fixit.gov.za', 'Worker@Fixit2026!')}
            >
              Worker
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-charcoal"
              onClick={() => fillDemoRole('resident@fixit.co.za', 'Resident@Fixit2026!')}
            >
              Resident
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [resetTokenHint, setResetTokenHint] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      if (res.resetCodeDemoHint) {
        setResetTokenHint(res.resetCodeDemoHint);
        setTokenInput(res.resetCodeDemoHint);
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

          {!resetTokenHint ? (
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
                {loading ? 'Sending...' : 'Request'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword}>
              <div className="p-2 mb-3 rounded border bg-light small">
                <strong>Verification Token:</strong> <code>{resetTokenHint}</code>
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
                {loading ? 'Updating...' : 'Reset'}
              </button>
            </form>
          )}

          <div className="mt-3 text-center">
            <Link to="/login" className="small text-decoration-none">
              <i className="bi bi-arrow-left me-1" /> Back to Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

