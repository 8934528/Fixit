import React, { useEffect, useState } from 'react';
import { authApi, notificationsApi, usersApi } from '../../services/api';
import { PROVINCE_LABELS, type NotificationPreference } from '../../types/models';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  MunicipalitySelector,
  type MunicipalitySelectionValue,
} from '../../components/common/MunicipalitySelector';

export const SettingsPage: React.FC = () => {
  const { user, refreshProfile, logout, hasRole } = useAuth();
  const { showToast } = useToast();
  const isAdmin = hasRole('Administrator');
  const isResident =
    hasRole('Resident') &&
    !hasRole('Administrator') &&
    !hasRole('MunicipalStaff') &&
    !hasRole('MaintenanceWorker');

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || '');
  const [residentialArea, setResidentialArea] = useState(user?.residentialArea || '');
  const [changingMunicipality, setChangingMunicipality] = useState(false);
  const [munSelection, setMunSelection] = useState<MunicipalitySelectionValue>({
    province: user?.province || '',
    districtMunicipalityId: '',
    municipalityId: user?.municipalityId || '',
    wardId: user?.wardId || '',
    townOrSuburb: user?.townOrSuburb || '',
    municipalityNotListed: false,
    suggestedMunicipalityName: '',
    suggestedProvince: user?.province || '',
    suggestedMunicipalityType: '',
  });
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
        townOrSuburb: isResident ? munSelection.townOrSuburb.trim() || undefined : undefined,
        municipalityId:
          isResident && changingMunicipality && !munSelection.municipalityNotListed
            ? munSelection.municipalityId || undefined
            : undefined,
        wardId:
          isResident && changingMunicipality && !munSelection.municipalityNotListed
            ? munSelection.wardId || undefined
            : undefined,
        municipalityNotListed:
          isResident && changingMunicipality && munSelection.municipalityNotListed,
        suggestedMunicipalityName:
          isResident && changingMunicipality && munSelection.municipalityNotListed
            ? munSelection.suggestedMunicipalityName.trim()
            : undefined,
        suggestedProvince:
          isResident && changingMunicipality && munSelection.municipalityNotListed
            ? munSelection.suggestedProvince || undefined
            : undefined,
      });
      await refreshProfile();
      setChangingMunicipality(false);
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
                <label className="form-label fw-medium">Residential Area / Locality</label>
                <input
                  type="text"
                  className="form-control"
                  value={residentialArea}
                  onChange={(e) => setResidentialArea(e.target.value)}
                />
              </div>

              {!isAdmin && (
                <div className="border rounded p-3 mb-3 bg-light">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="small fw-bold">
                      <i className="bi bi-building me-1" style={{ color: '#E88B32' }} />
                      Assigned Municipality
                    </span>
                    {isResident && (
                      <button
                        type="button"
                        className="btn btn-link btn-sm p-0 text-decoration-none"
                        onClick={() => setChangingMunicipality((prev) => !prev)}
                      >
                        {changingMunicipality ? 'Cancel Change' : 'Change Municipality'}
                      </button>
                    )}
                  </div>
                  <div className="small">
                    {user?.municipalityName ? (
                      <>
                        <strong>{user.municipalityName}</strong>{' '}
                        {user.municipalityCode && (
                          <span className="text-muted">({user.municipalityCode})</span>
                        )}
                        {user.province && (
                          <span className="text-muted"> · {PROVINCE_LABELS[user.province]}</span>
                        )}
                        {user.wardName && <div className="text-muted">Ward: {user.wardName}</div>}
                        {user.townOrSuburb && (
                          <div className="text-muted">Town / Suburb: {user.townOrSuburb}</div>
                        )}
                      </>
                    ) : user?.municipalityVerificationStatus === 'PendingVerification' ? (
                      <span className="text-warning-emphasis fw-medium">
                        Awaiting Administrator verification of your suggested municipality.
                      </span>
                    ) : (
                      <span className="text-muted">Not assigned to a verified municipality yet.</span>
                    )}
                  </div>

                  {isResident && changingMunicipality && (
                    <div className="mt-3 pt-2 border-top">
                      <MunicipalitySelector
                        value={munSelection}
                        onChange={setMunSelection}
                        allowNotListed
                        showWardAndTown
                        required
                      />
                      <div className="form-text small mt-2">
                        <i className="bi bi-shield-check me-1" />
                        Changing your municipality preserves all previously submitted reports under
                        their original municipality and records an audit entry.
                      </div>
                    </div>
                  )}
                </div>
              )}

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

