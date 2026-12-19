import React, { useEffect, useState } from 'react';
import { authApi, notificationsApi, usersApi } from '../../services/api';
import type { NotificationPreference } from '../../types/models';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

export const SettingsPage: React.FC = () => {
  const { user, refreshProfile, logout, hasRole } = useAuth();
  const { showToast } = useToast();
  const isAdmin = hasRole('Administrator');

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || '');
  const [residentialArea, setResidentialArea] = useState(user?.residentialArea || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [prefs, setPrefs] = useState<NotificationPreference>({
    enableInAppNotifications: true,
    enablePushNotifications: true,
    enableEmailNotifications: true,
    notifyOnStatusChange: true,
    notifyOnComments: true,
    notifyOnResolution: true,
  });

  useEffect(() => {
    notificationsApi.getPreferences().then(setPrefs).catch(() => {});
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await usersApi.updateMe({
        fullName,
        phoneNumber: phoneNumber || undefined,
        residentialArea: residentialArea || undefined,
      });
      await refreshProfile();
      showToast('Profile Saved', 'Personal information updated.', 'success');
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      await authApi.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      showToast('Password Updated', 'Your password was changed securely.', 'success');
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Password change failed', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await notificationsApi.updatePreferences(prefs);
      setPrefs(updated);
      showToast('Preferences Saved', 'Notification settings updated.', 'success');
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Could not save preferences', 'error');
    }
  };

  return (
    <div>
      <div className="fixit-page-header">
        <h1 className="mb-0">{isAdmin ? 'Settings' : 'My Profile'}</h1>
        <button
          type="button"
          className="btn btn-sm btn-outline-charcoal d-lg-none"
          onClick={() => logout()}
        >
          <i className="bi bi-box-arrow-right me-1" /> Logout
        </button>
      </div>

      <div className="row g-3">
        <div className="col-lg-6">
          <div className="card mb-3">
            <div className="card-header">Personal Profile Information</div>
            <form onSubmit={handleSaveProfile} className="card-body">
              <div className="mb-3">
                <label className="form-label fw-medium">Email Address (Read-only)</label>
                <input
                  type="email"
                  className="form-control bg-light"
                  value={user?.email || ''}
                  disabled
                />
              </div>
              <div className="mb-3">
                <label className="form-label fw-medium">Full Name</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="mb-3">
                <label className="form-label fw-medium">Phone Number</label>
                <input
                  type="text"
                  className="form-control"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                />
              </div>
              <div className="mb-3">
                <label className="form-label fw-medium">Residential Area / Ward</label>
                <input
                  type="text"
                  className="form-control"
                  value={residentialArea}
                  onChange={(e) => setResidentialArea(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-orange" disabled={savingProfile}>
                {savingProfile ? 'Saving...' : 'Save'}
              </button>
            </form>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="card mb-3">
            <div className="card-header">Change Password</div>
            <form onSubmit={handleChangePassword} className="card-body">
              <div className="mb-3">
                <label className="form-label fw-medium">Current Password</label>
                <input
                  type="password"
                  className="form-control"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div className="mb-3">
                <label className="form-label fw-medium">
                  New Password (min 8 chars, upper, lower, digit)
                </label>
                <input
                  type="password"
                  className="form-control"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-charcoal" disabled={savingPassword}>
                {savingPassword ? 'Updating...' : 'Update'}
              </button>
            </form>
          </div>

          <div className="card">
            <div className="card-header">Notification Preferences</div>
            <form onSubmit={handleSavePrefs} className="card-body">
              <div className="form-check mb-2">
                <input
                  id="prefInApp"
                  type="checkbox"
                  className="form-check-input"
                  checked={prefs.enableInAppNotifications}
                  onChange={(e) =>
                    setPrefs({ ...prefs, enableInAppNotifications: e.target.checked })
                  }
                />
                <label htmlFor="prefInApp" className="form-check-label">
                  Enable in-app notifications
                </label>
              </div>
              <div className="form-check mb-2">
                <input
                  id="prefPush"
                  type="checkbox"
                  className="form-check-input"
                  checked={prefs.enablePushNotifications}
                  onChange={(e) =>
                    setPrefs({ ...prefs, enablePushNotifications: e.target.checked })
                  }
                />
                <label htmlFor="prefPush" className="form-check-label">
                  Enable push notifications
                </label>
              </div>
              <div className="form-check mb-2">
                <input
                  id="prefStatus"
                  type="checkbox"
                  className="form-check-input"
                  checked={prefs.notifyOnStatusChange}
                  onChange={(e) =>
                    setPrefs({ ...prefs, notifyOnStatusChange: e.target.checked })
                  }
                />
                <label htmlFor="prefStatus" className="form-check-label">
                  Notify when report status changes
                </label>
              </div>
              <div className="form-check mb-3">
                <input
                  id="prefRes"
                  type="checkbox"
                  className="form-check-input"
                  checked={prefs.notifyOnResolution}
                  onChange={(e) =>
                    setPrefs({ ...prefs, notifyOnResolution: e.target.checked })
                  }
                />
                <label htmlFor="prefRes" className="form-check-label">
                  Notify when report is resolved
                </label>
              </div>
              <button type="submit" className="btn btn-orange">
                Save
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

