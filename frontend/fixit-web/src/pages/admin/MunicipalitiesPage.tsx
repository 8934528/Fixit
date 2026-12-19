import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { municipalitiesApi } from '../../services/api';
import {
  PROVINCE_LABELS,
  type Municipality,
  type MunicipalitySummary,
  type MunicipalityType,
  type ReferenceDataImport,
  type SouthAfricanProvince,
  type Ward,
} from '../../types/models';
import { EmptyState, LoadingState, PaginationBar } from '../../components/common/CommonUi';
import { useToast } from '../../contexts/ToastContext';
import '../../styles/pages/municipalities.css';

const PROVINCES = Object.keys(PROVINCE_LABELS) as SouthAfricanProvince[];
const PAGE_SIZE = 15;

export const MunicipalitiesPage: React.FC = () => {
  const { showToast } = useToast();
  const [municipalities, setMunicipalities] = useState<Municipality[]>([]);
  const [seedMeta, setSeedMeta] = useState<ReferenceDataImport[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [provinceFilter, setProvinceFilter] = useState<SouthAfricanProvince | ''>('');
  const [typeFilter, setTypeFilter] = useState<MunicipalityType | ''>('');
  const [includeInactive, setIncludeInactive] = useState(true);
  const [pageNumber, setPageNumber] = useState(1);

  // Add/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Municipality | null>(null);
  const [officialCode, setOfficialCode] = useState('');
  const [name, setName] = useState('');
  const [province, setProvince] = useState<SouthAfricanProvince>('Gauteng');
  const [type, setType] = useState<MunicipalityType>('Local');
  const [districtMunicipalityId, setDistrictMunicipalityId] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  // Municipality Summary / Detail Modal
  const [summaryModal, setSummaryModal] = useState<MunicipalitySummary | null>(null);
  const [summaryWards, setSummaryWards] = useState<Ward[]>([]);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [newWardNumber, setNewWardNumber] = useState('');
  const [newWardName, setNewWardName] = useState('');
  const [addingWard, setAddingWard] = useState(false);

  const loadData = useCallback(() => {
    Promise.all([
      municipalitiesApi.getAll({
        province: provinceFilter || undefined,
        type: typeFilter || undefined,
        search: search.trim() || undefined,
        includeInactive,
      }),
      municipalitiesApi.getSeedMetadata().catch(() => []),
    ])
      .then(([list, meta]) => {
        setMunicipalities(list);
        setSeedMeta(meta);
        setPageNumber(1);
      })
      .catch((err) =>
        showToast('Error', err instanceof Error ? err.message : 'Failed to load municipalities', 'error')
      )
      .finally(() => setLoading(false));
  }, [provinceFilter, typeFilter, search, includeInactive, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Districts available for the selected province in the Add/Edit modal
  const provinceDistricts = useMemo(
    () =>
      municipalities.filter(
        (m) => m.type === 'District' && m.province === province && m.isActive
      ),
    [municipalities, province]
  );

  const openCreateModal = () => {
    setEditing(null);
    setOfficialCode('');
    setName('');
    setProvince(provinceFilter || 'Gauteng');
    setType('Local');
    setDistrictMunicipalityId('');
    setIsActive(true);
    setModalOpen(true);
  };

  const openEditModal = (m: Municipality) => {
    setEditing(m);
    setOfficialCode(m.officialCode);
    setName(m.name);
    setProvince(m.province);
    setType(m.type);
    setDistrictMunicipalityId(m.districtMunicipalityId || '');
    setIsActive(m.isActive);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        officialCode: officialCode.trim().toUpperCase(),
        name: name.trim(),
        province,
        type,
        districtMunicipalityId: type === 'Local' ? districtMunicipalityId || undefined : undefined,
        isActive,
      };
      if (editing) {
        await municipalitiesApi.update(editing.id, payload);
        showToast('Municipality Updated', `${payload.name} updated.`, 'success');
      } else {
        await municipalitiesApi.create(payload);
        showToast('Municipality Created', `${payload.name} created.`, 'success');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (m: Municipality) => {
    try {
      if (m.isActive) {
        await municipalitiesApi.deactivate(m.id, false);
        showToast('Deactivated', `${m.name} has been deactivated. Existing records are preserved.`, 'success');
      } else {
        await municipalitiesApi.activate(m.id);
        showToast('Activated', `${m.name} is now active.`, 'success');
      }
      loadData();
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Status change failed', 'error');
    }
  };

  const openSummary = async (m: Municipality) => {
    setLoadingSummary(true);
    setSummaryModal(null);
    setSummaryWards([]);
    try {
      const [summary, wards] = await Promise.all([
        municipalitiesApi.getSummary(m.id),
        municipalitiesApi.getWards(m.id, true),
      ]);
      setSummaryModal(summary);
      setSummaryWards(wards);
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Failed to load municipality details', 'error');
    } finally {
      setLoadingSummary(false);
    }
  };

  const handleAddWard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summaryModal) return;
    const wardNum = Number(newWardNumber);
    if (!wardNum || wardNum < 1) return;
    setAddingWard(true);
    try {
      const created = await municipalitiesApi.createWard(summaryModal.municipality.id, {
        wardNumber: wardNum,
        name: newWardName.trim() || `Ward ${wardNum}`,
        isActive: true,
      });
      setSummaryWards((prev) => [...prev, created].sort((a, b) => a.wardNumber - b.wardNumber));
      setNewWardNumber('');
      setNewWardName('');
      showToast('Ward Added', `Ward ${created.wardNumber} created.`, 'success');
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Could not add ward', 'error');
    } finally {
      setAddingWard(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(municipalities.length / PAGE_SIZE));
  const safePage = Math.min(pageNumber, totalPages);
  const paged = municipalities.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const districtCount = municipalities.filter((m) => m.type === 'District').length;
  const localCount = municipalities.filter((m) => m.type === 'Local').length;

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h1 className="mb-1">Municipality Management</h1>
          <p className="text-muted small mb-0">
            Manage official South African District and Local municipalities and review operational summaries.
            {seedMeta[0] && (
              <span className="ms-2">
                <strong>Source:</strong> {seedMeta[0].source} ({seedMeta[0].version})
              </span>
            )}
          </p>
        </div>
        <button type="button" className="btn btn-orange" onClick={openCreateModal}>
          <i className="bi bi-building-add me-1" /> Add Municipality
        </button>
      </div>

      {/* Quick Counters */}
      <div className="row g-3 mb-3">
        <div className="col-md-4">
          <div className="card h-100">
            <div className="card-body py-2">
              <div className="small text-muted">Matching Total</div>
              <div className="fs-4 fw-bold">{municipalities.length}</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-md-4">
          <div className="card h-100">
            <div className="card-body py-2">
              <div className="small text-muted">District Municipalities</div>
              <div className="fs-4 fw-bold">{districtCount}</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-md-4">
          <div className="card h-100">
            <div className="card-body py-2">
              <div className="small text-muted">Local Municipalities</div>
              <div className="fs-4 fw-bold">{localCount}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card mb-3">
        <div className="card-body py-2">
          <div className="row g-2 align-items-center">
            <div className="col-md-4">
              <div className="input-group input-group-sm">
                <span className="input-group-text bg-light">
                  <i className="bi bi-search" />
                </span>
                <input
                  type="text"
                  className="form-control"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name or MDB code (e.g., GT421, DC42)..."
                />
              </div>
            </div>
            <div className="col-sm-6 col-md-3">
              <select
                className="form-select form-select-sm"
                value={provinceFilter}
                onChange={(e) => setProvinceFilter(e.target.value as SouthAfricanProvince | '')}
              >
                <option value="">All Provinces (9)</option>
                {PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {PROVINCE_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-sm-6 col-md-3">
              <select
                className="form-select form-select-sm"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as MunicipalityType | '')}
              >
                <option value="">All Municipality Types</option>
                <option value="District">District</option>
                <option value="Local">Local</option>
              </select>
            </div>
            <div className="col-md-2">
              <div className="form-check">
                <input
                  id="incInactiveMun"
                  type="checkbox"
                  className="form-check-input"
                  checked={includeInactive}
                  onChange={(e) => setIncludeInactive(e.target.checked)}
                />
                <label htmlFor="incInactiveMun" className="form-check-label small">
                  Show inactive
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading South African municipalities..." />
      ) : paged.length === 0 ? (
        <EmptyState
          icon="bi-building"
          title="No Municipalities Found"
          description="Try clearing your search or province/type filter."
        />
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Code</th>
                  <th>Municipality Name</th>
                  <th>Province</th>
                  <th>Type</th>
                  <th>Parent District</th>
                  <th>Status</th>
                  <th className="text-end pe-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((m) => (
                  <tr key={m.id}>
                    <td className="ps-3 font-monospace small fw-semibold">{m.officialCode}</td>
                    <td>
                      <div className="fw-semibold">{m.name}</div>
                      <div className="small text-muted">
                        {m.wardCount > 0 ? `${m.wardCount} ward(s)` : ''}
                        {m.localMunicipalityCount > 0
                          ? `${m.wardCount > 0 ? ' · ' : ''}${m.localMunicipalityCount} local municipalities`
                          : ''}
                      </div>
                    </td>
                    <td className="small">{PROVINCE_LABELS[m.province]}</td>
                    <td>
                      <span
                        className={`municipality-type-pill ${
                          m.type === 'District'
                            ? 'municipality-type-district'
                            : 'municipality-type-local'
                        }`}
                      >
                        {m.type}
                      </span>
                    </td>
                    <td className="small text-muted">
                      {m.districtMunicipalityName
                        ? `${m.districtMunicipalityName} (${m.districtMunicipalityCode})`
                        : '—'}
                    </td>
                    <td>
                      <span
                        className={`fixit-badge ${
                          m.isActive ? 'fixit-badge-charcoal' : 'fixit-badge-muted'
                        }`}
                      >
                        {m.isArchived ? 'Archived' : m.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="text-end pe-3">
                      <div className="d-inline-flex gap-1">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-charcoal"
                          onClick={() => openSummary(m)}
                          title="Review municipality overview"
                        >
                          <i className="bi bi-eye" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-charcoal"
                          onClick={() => openEditModal(m)}
                          title="Edit municipality"
                        >
                          <i className="bi bi-pencil" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-charcoal"
                          onClick={() => handleToggleActive(m)}
                          title={m.isActive ? 'Deactivate municipality' : 'Activate municipality'}
                        >
                          <i className={`bi ${m.isActive ? 'bi-pause-circle' : 'bi-play-circle'}`} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card-body border-top py-2">
            <PaginationBar
              pageNumber={safePage}
              totalPages={totalPages}
              totalCount={municipalities.length}
              onPageChange={(p) => setPageNumber(p)}
            />
          </div>
        </div>
      )}

      {/* Add / Edit Municipality Modal */}
      {modalOpen && (
        <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
          <div className="fixit-modal-dialog">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>{editing ? `Edit ${editing.name}` : 'Add Municipality'}</span>
              <button type="button" className="btn-close" onClick={() => setModalOpen(false)} />
            </div>
            <form onSubmit={handleSave} className="card-body">
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label fw-medium">Province *</label>
                  <select
                    className="form-select"
                    value={province}
                    onChange={(e) => {
                      setProvince(e.target.value as SouthAfricanProvince);
                      setDistrictMunicipalityId('');
                    }}
                  >
                    {PROVINCES.map((p) => (
                      <option key={p} value={p}>
                        {PROVINCE_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Municipality Type *</label>
                  <select
                    className="form-select"
                    value={type}
                    onChange={(e) => {
                      setType(e.target.value as MunicipalityType);
                      setDistrictMunicipalityId('');
                    }}
                  >
                    <option value="District">District</option>
                    <option value="Local">Local</option>
                  </select>
                </div>
              </div>

              <div className="row g-3 mb-3">
                <div className="col-md-8">
                  <label className="form-label fw-medium">Official Municipality Name *</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    maxLength={150}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Emfuleni Local Municipality"
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-medium">Official MDB Code *</label>
                  <input
                    type="text"
                    className="form-control font-monospace"
                    required
                    maxLength={20}
                    value={officialCode}
                    onChange={(e) => setOfficialCode(e.target.value)}
                    placeholder="e.g., GT421, DC42"
                  />
                </div>
              </div>

              {type === 'Local' && (
                <div className="mb-3">
                  <label className="form-label fw-medium">Parent District Municipality *</label>
                  <select
                    className="form-select"
                    required
                    value={districtMunicipalityId}
                    onChange={(e) => setDistrictMunicipalityId(e.target.value)}
                  >
                    <option value="">-- Select District Municipality --</option>
                    {provinceDistricts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.officialCode})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="form-check mb-3">
                <input
                  id="munActiveCheck"
                  type="checkbox"
                  className="form-check-input"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <label htmlFor="munActiveCheck" className="form-check-label">
                  Active municipality
                </label>
              </div>

              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-outline-charcoal"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-orange" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Municipality'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Municipality Operational Summary Modal */}
      {(loadingSummary || summaryModal) && (
        <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
          <div className="fixit-modal-dialog municipality-summary-drawer">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>
                <i className="bi bi-building me-2" style={{ color: '#E88B32' }} />
                {summaryModal
                  ? `${summaryModal.municipality.name} (${summaryModal.municipality.officialCode})`
                  : 'Loading Municipality Details...'}
              </span>
              <button
                type="button"
                className="btn-close"
                onClick={() => {
                  setSummaryModal(null);
                  setLoadingSummary(false);
                }}
              />
            </div>
            <div className="card-body" style={{ maxHeight: '78vh', overflowY: 'auto' }}>
              {loadingSummary || !summaryModal ? (
                <LoadingState message="Loading municipality summary..." />
              ) : (
                <>
                  {/* Report & Resident Stats */}
                  <div className="row g-2 mb-3">
                    <div className="col-6 col-md-3">
                      <div className="border rounded p-2 text-center">
                        <div className="small text-muted">Total Reports</div>
                        <div className="fs-5 fw-bold">{summaryModal.totalReports}</div>
                      </div>
                    </div>
                    <div className="col-6 col-md-3">
                      <div className="border rounded p-2 text-center">
                        <div className="small text-muted">Open / In Progress</div>
                        <div className="fs-5 fw-bold">
                          {summaryModal.openReports + summaryModal.inProgressReports}
                        </div>
                      </div>
                    </div>
                    <div className="col-6 col-md-3">
                      <div className="border rounded p-2 text-center">
                        <div className="small text-muted">Resolved</div>
                        <div className="fs-5 fw-bold">{summaryModal.resolvedReports}</div>
                      </div>
                    </div>
                    <div className="col-6 col-md-3">
                      <div className="border rounded p-2 text-center">
                        <div className="small text-muted">Residents</div>
                        <div className="fs-5 fw-bold">{summaryModal.residentCount}</div>
                      </div>
                    </div>
                  </div>

                  {/* Municipal Staff */}
                  <div className="mb-3">
                    <h2 className="h6 fw-bold mb-2">
                      Municipal Staff ({summaryModal.municipalStaff.length})
                    </h2>
                    {summaryModal.municipalStaff.length === 0 ? (
                      <div className="small text-muted">No Municipal Staff assigned yet.</div>
                    ) : (
                      <div className="list-group list-group-flush border rounded">
                        {summaryModal.municipalStaff.map((s) => (
                          <div
                            key={s.id}
                            className="list-group-item py-2 d-flex justify-content-between align-items-center small"
                          >
                            <div>
                              <strong>{s.fullName}</strong> · {s.email}
                            </div>
                            <span className="fixit-badge fixit-badge-charcoal">{s.status}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Maintenance Teams (Read-Only) */}
                  <div className="mb-3">
                    <h2 className="h6 fw-bold mb-2">
                      Maintenance Teams — Read-Only ({summaryModal.maintenanceTeams.length})
                    </h2>
                    {summaryModal.maintenanceTeams.length === 0 ? (
                      <div className="small text-muted">No maintenance teams created by staff yet.</div>
                    ) : (
                      <div className="list-group list-group-flush border rounded">
                        {summaryModal.maintenanceTeams.map((t) => (
                          <div
                            key={t.id}
                            className="list-group-item py-2 d-flex justify-content-between align-items-center small"
                          >
                            <div>
                              <strong>{t.name}</strong> ({t.code}) · {t.department}
                            </div>
                            <span className="text-muted">
                              {t.members.length} worker(s) · {t.activeReportCount} active
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Maintenance Workers (Read-Only) */}
                  <div className="mb-3">
                    <h2 className="h6 fw-bold mb-2">
                      Maintenance Workers — Read-Only ({summaryModal.maintenanceWorkers.length})
                    </h2>
                    {summaryModal.maintenanceWorkers.length === 0 ? (
                      <div className="small text-muted">No maintenance workers registered in this municipality.</div>
                    ) : (
                      <div className="list-group list-group-flush border rounded">
                        {summaryModal.maintenanceWorkers.map((w) => (
                          <div
                            key={w.id}
                            className="list-group-item py-2 d-flex justify-content-between align-items-center small"
                          >
                            <div>
                              <strong>{w.fullName}</strong> · {w.email}
                            </div>
                            <span className="fixit-badge fixit-badge-neutral">{w.status}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Wards Management */}
                  <div className="border-top pt-3">
                    <h2 className="h6 fw-bold mb-2">Wards ({summaryWards.length})</h2>
                    <form onSubmit={handleAddWard} className="row g-2 mb-2">
                      <div className="col-3">
                        <input
                          type="number"
                          min={1}
                          className="form-control form-control-sm"
                          placeholder="Ward #"
                          required
                          value={newWardNumber}
                          onChange={(e) => setNewWardNumber(e.target.value)}
                        />
                      </div>
                      <div className="col-6">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Ward Name (e.g., Ward 12 - Rosebank)"
                          required
                          value={newWardName}
                          onChange={(e) => setNewWardName(e.target.value)}
                        />
                      </div>
                      <div className="col-3">
                        <button
                          type="submit"
                          className="btn btn-sm btn-orange w-100"
                          disabled={addingWard}
                        >
                          Add Ward
                        </button>
                      </div>
                    </form>
                    {summaryWards.length > 0 && (
                      <div className="d-flex flex-wrap gap-1">
                        {summaryWards.map((w) => (
                          <span key={w.id} className="fixit-badge fixit-badge-neutral">
                            Ward {w.wardNumber}: {w.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
