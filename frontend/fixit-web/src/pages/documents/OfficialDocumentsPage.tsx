import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { municipalitiesApi, officialDocumentsApi } from '../../services/api';
import {
  PROVINCE_LABELS,
  type Municipality,
  type OfficialDocumentCategory,
  type OfficialDocumentCategoryInfo,
  type OfficialDocumentRecord,
  type PagedResult,
} from '../../types/models';
import { EmptyState, LoadingState, PaginationBar } from '../../components/common/CommonUi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import '../../styles/pages/official-documents.css';

export const OfficialDocumentsPage: React.FC = () => {
  const { user, hasRole } = useAuth();
  const { showToast } = useToast();
  const isAdmin = hasRole('Administrator');

  const [categories, setCategories] = useState<OfficialDocumentCategoryInfo[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [generatingCategory, setGeneratingCategory] = useState<OfficialDocumentCategory | null>(null);

  // Admin optional municipality filter (sorted A–Z)
  const [municipalities, setMunicipalities] = useState<Municipality[]>([]);
  const [selectedDistrictId, setSelectedDistrictId] = useState('');
  const [selectedMunicipalityId, setSelectedMunicipalityId] = useState('');

  // Document generation history
  const [history, setHistory] = useState<PagedResult<OfficialDocumentRecord> | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [historyPage, setHistoryPage] = useState(1);

  const districtMunicipalities = useMemo(
    () =>
      municipalities
        .filter((m) => m.type === 'District')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [municipalities]
  );

  const localMunicipalities = useMemo(
    () =>
      selectedDistrictId
        ? municipalities
            .filter((m) => m.type === 'Local' && m.districtMunicipalityId === selectedDistrictId)
            .sort((a, b) => a.name.localeCompare(b.name))
        : [],
    [municipalities, selectedDistrictId]
  );

  useEffect(() => {
    officialDocumentsApi
      .getCategories()
      .then(setCategories)
      .catch((err) =>
        showToast(
          'Access Error',
          err instanceof Error ? err.message : 'Unable to load official document categories.',
          'error'
        )
      )
      .finally(() => setLoadingCategories(false));
  }, [showToast]);

  useEffect(() => {
    if (!isAdmin) return;
    municipalitiesApi
      .getAll()
      .then(setMunicipalities)
      .catch(() => {});
  }, [isAdmin]);

  const loadHistory = useCallback(
    (page = 1) => {
      officialDocumentsApi
        .getHistory({
          municipalityId: isAdmin && selectedMunicipalityId ? selectedMunicipalityId : undefined,
          pageNumber: page,
          pageSize: 8,
        })
        .then((res) => {
          setHistory(res);
          setHistoryPage(page);
        })
        .catch(() => {})
        .finally(() => setLoadingHistory(false));
    },
    [isAdmin, selectedMunicipalityId]
  );

  useEffect(() => {
    loadHistory(1);
  }, [loadHistory]);

  const handleGeneratePdf = async (item: OfficialDocumentCategoryInfo) => {
    if (generatingCategory) return;
    setGeneratingCategory(item.category);

    try {
      const targetMunicipalityId =
        isAdmin && item.supportsMunicipalityFilter && selectedMunicipalityId
          ? selectedMunicipalityId
          : undefined;

      const { blob, fileName, documentNumber } = await officialDocumentsApi.generatePdf(
        item.category,
        targetMunicipalityId
      );

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      showToast(
        'PDF Generated',
        documentNumber
          ? `Document ${documentNumber} downloaded.`
          : `${item.title} PDF downloaded.`,
        'success'
      );
      loadHistory(1);
    } catch (err) {
      showToast(
        'Document Generation Failed',
        err instanceof Error ? err.message : 'Unable to generate the requested PDF document.',
        'error'
      );
    } finally {
      setGeneratingCategory(null);
    }
  };

  return (
    <div className="official-docs-page">
      <div className="fixit-page-header">
        <div>
          <h1 className="mb-1">Official Documents</h1>
          <p className="text-muted small mb-0">Generate and download official Fixit documents.</p>
        </div>
        <div className="small text-muted">
          <i className="bi bi-person-check me-1 fixit-accent-icon" />
          Generated as <strong>{user?.fullName || user?.email}</strong>
          {isAdmin ? ' · Administrator' : user?.municipalityName ? ` · ${user.municipalityName}` : ' · Municipal Staff'}
        </div>
      </div>

      {isAdmin ? (
        <div className="official-doc-toolbar">
          <div className="row g-2 align-items-end">
            <div className="col-md-5">
              <label className="form-label small fw-semibold mb-1">
                District Municipality Filter (Optional)
              </label>
              <select
                className="form-select form-select-sm"
                value={selectedDistrictId}
                onChange={(e) => {
                  setSelectedDistrictId(e.target.value);
                  setSelectedMunicipalityId('');
                }}
              >
                <option value="">All Municipalities (System-Wide)</option>
                {districtMunicipalities.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.officialCode}) — {PROVINCE_LABELS[d.province]}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-5">
              <label className="form-label small fw-semibold mb-1">
                Local Municipality Filter (Optional)
              </label>
              <select
                className="form-select form-select-sm"
                disabled={!selectedDistrictId}
                value={selectedMunicipalityId}
                onChange={(e) => setSelectedMunicipalityId(e.target.value)}
              >
                <option value="">
                  {!selectedDistrictId
                    ? '-- Select District first --'
                    : `-- Select Local Municipality (${localMunicipalities.length}) --`}
                </option>
                {localMunicipalities.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.officialCode})
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-2">
              <button
                type="button"
                className="btn btn-sm btn-outline-charcoal w-100"
                disabled={!selectedDistrictId && !selectedMunicipalityId}
                onClick={() => {
                  setSelectedDistrictId('');
                  setSelectedMunicipalityId('');
                }}
              >
                Reset Scope
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="official-doc-toolbar small">
          <i className="bi bi-building me-2 fixit-accent-icon" />
          All documents are automatically restricted to your assigned municipality:{' '}
          <strong>{user?.municipalityName || 'Assigned Municipality'}</strong>.
        </div>
      )}

      {loadingCategories ? (
        <LoadingState message="Loading available document categories..." />
      ) : categories.length === 0 ? (
        <EmptyState
          icon="bi-file-earmark-pdf"
          title="No Document Categories Available"
          description="Your account does not currently have access to generate official documents."
        />
      ) : (
        <div className="row g-3">
          {categories.map((cat) => {
            const isBusy = generatingCategory === cat.category;
            return (
              <div key={cat.category} className="col-md-6 col-xl-4">
                <section className="official-doc-panel">
                  <div>
                    <h2 className="official-doc-panel-title">{cat.title}</h2>
                    <p className="official-doc-panel-desc">{cat.description}</p>
                  </div>
                  <div className="official-doc-panel-footer">
                    <span className="official-doc-scope-tag">
                      {isAdmin
                        ? cat.supportsMunicipalityFilter && selectedMunicipalityId
                          ? 'Selected municipality'
                          : 'System-wide'
                        : user?.municipalityName || 'My municipality'}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-orange"
                      disabled={generatingCategory !== null}
                      onClick={() => void handleGeneratePdf(cat)}
                    >
                      {isBusy ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-1" />
                          Generating...
                        </>
                      ) : (
                        <>
                          <i className="bi bi-file-earmark-pdf me-1" />
                          Generate PDF
                        </>
                      )}
                    </button>
                  </div>
                </section>
              </div>
            );
          })}
        </div>
      )}

      {/* Document Generation History */}
      <section className="official-doc-history">
        <div className="official-doc-history-header">
          <div>
            <h2 className="h6 mb-0 fw-bold">Document Generation History</h2>
            <div className="small text-muted">
              {isAdmin
                ? 'Audit trail of official PDFs generated across the system.'
                : 'Official PDFs generated for your municipality.'}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-outline-charcoal"
            onClick={() => loadHistory(historyPage)}
          >
            <i className="bi bi-arrow-clockwise me-1" /> Refresh
          </button>
        </div>

        {loadingHistory ? (
          <div className="p-3">
            <LoadingState message="Loading document history..." />
          </div>
        ) : !history || history.items.length === 0 ? (
          <div className="p-3 text-muted small">
            No official documents have been generated yet.
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="table table-hover mb-0 official-doc-table">
                <thead className="table-light">
                  <tr>
                    <th className="ps-3">Document No.</th>
                    <th>Category</th>
                    <th>Scope / Municipality</th>
                    <th>Generated By</th>
                    <th className="text-end">Records</th>
                    <th>Status</th>
                    <th className="pe-3">Generated On</th>
                  </tr>
                </thead>
                <tbody>
                  {history.items.map((rec) => (
                    <tr key={rec.id}>
                      <td className="ps-3 font-monospace fw-semibold">{rec.documentNumber}</td>
                      <td>{rec.categoryLabel}</td>
                      <td>{rec.municipalityName || 'System-Wide'}</td>
                      <td>
                        <div>{rec.generatedByFullName}</div>
                        <div className="small text-muted">{rec.generatedByRole}</div>
                      </td>
                      <td className="text-end">{rec.recordCount}</td>
                      <td>
                        <span
                          className={`fixit-badge ${
                            rec.status === 'Completed' ? 'fixit-badge-charcoal' : 'fixit-badge-soft-orange'
                          }`}
                        >
                          {rec.status}
                        </span>
                      </td>
                      <td className="pe-3 small text-muted">
                        {new Date(rec.generatedAtUtc).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="p-2 border-top">
              <PaginationBar
                pageNumber={history.pageNumber}
                totalPages={history.totalPages}
                totalCount={history.totalCount}
                onPageChange={(p) => loadHistory(p)}
              />
            </div>
          </>
        )}
      </section>
    </div>
  );
};
