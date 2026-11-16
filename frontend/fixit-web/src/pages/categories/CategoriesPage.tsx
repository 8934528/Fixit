import React, { useCallback, useEffect, useState } from 'react';
import { categoriesApi } from '../../services/api';
import type { Category, ReportPriority } from '../../types/models';
import {
  EmptyState,
  LoadingState,
  PaginationBar,
  PriorityBadge,
} from '../../components/common/CommonUi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

const CATEGORIES_PAGE_SIZE = 8;

export const CategoriesPage: React.FC = () => {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const isAdmin = hasRole('Administrator');

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [pageNumber, setPageNumber] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [defaultPriority, setDefaultPriority] = useState<ReportPriority>('Medium');
  const [targetHours, setTargetHours] = useState(72);
  const [isActive, setIsActive] = useState(true);

  const loadCategories = useCallback(() => {
    categoriesApi
      .getAll(true)
      .then(setCategories)
      .catch((err) =>
        showToast('Error', err instanceof Error ? err.message : 'Failed to load categories', 'error')
      )
      .finally(() => setLoading(false));
  }, [showToast]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCode('');
    setDescription('');
    setDefaultPriority('Medium');
    setTargetHours(72);
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (c: Category) => {
    setEditing(c);
    setName(c.name);
    setCode(c.code);
    setDescription(c.description);
    setDefaultPriority(c.defaultPriority);
    setTargetHours(c.targetResolutionHours);
    setIsActive(c.isActive);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name,
        code,
        description,
        defaultPriority,
        targetResolutionHours: targetHours,
        isActive,
      };
      if (editing) {
        await categoriesApi.update(editing.id, payload);
        showToast('Category Updated', `${name} updated.`, 'success');
      } else {
        await categoriesApi.create(payload);
        showToast('Category Created', `${name} created.`, 'success');
      }
      setModalOpen(false);
      loadCategories();
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Save failed', 'error');
    }
  };

  if (loading) {
    return <LoadingState message="Loading report categories..." />;
  }

  const filtered = categories.filter((c) => {
    if (!search.trim()) return true;
    const term = search.trim().toLowerCase();
    return (
      c.name.toLowerCase().includes(term) ||
      c.code.toLowerCase().includes(term) ||
      c.description.toLowerCase().includes(term)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / CATEGORIES_PAGE_SIZE));
  const safePage = Math.min(pageNumber, totalPages);
  const pagedCategories = filtered.slice(
    (safePage - 1) * CATEGORIES_PAGE_SIZE,
    safePage * CATEGORIES_PAGE_SIZE
  );

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h1 className="mb-1">Report Categories & Priority Rules</h1>
          <p className="text-muted small mb-0">
            {isAdmin
              ? 'Configure municipal report categories, default priority levels, and SLA resolution windows.'
              : 'Reference guide of municipal report categories, default priorities, and target SLA hours.'}
          </p>
        </div>
        {isAdmin && (
          <button type="button" className="btn btn-orange" onClick={openCreate}>
            <i className="bi bi-plus-lg me-1" /> Create
          </button>
        )}
      </div>

      <div className="card mb-3">
        <div className="card-body py-2">
          <div className="row g-2 align-items-center">
            <div className="col-md-6">
              <input
                type="text"
                className="form-control"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPageNumber(1);
                }}
                placeholder="Search category by name, code, or description..."
              />
            </div>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon="bi-tags"
          title="No Categories Found"
          description="No report categories match your search filter."
        />
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Category Name</th>
                  <th>Code</th>
                  <th>Default Priority</th>
                  <th>Target SLA</th>
                  <th>Reports Logged</th>
                  <th>Status</th>
                  {isAdmin && <th className="text-end pe-3">Action</th>}
                </tr>
              </thead>
              <tbody>
                {pagedCategories.map((c) => (
                  <tr key={c.id}>
                    <td className="ps-3">
                      <div className="fw-semibold">{c.name}</div>
                      <div className="small text-muted">{c.description}</div>
                    </td>
                    <td>
                      <span className="fixit-badge fixit-badge-neutral">{c.code}</span>
                    </td>
                    <td>
                      <PriorityBadge priority={c.defaultPriority} />
                    </td>
                    <td className="small">{c.targetResolutionHours} hours</td>
                    <td>
                      <span className="fw-semibold">{c.totalReportsCount}</span>
                    </td>
                    <td>
                      <span
                        className={`fixit-badge ${
                          c.isActive ? 'fixit-badge-charcoal' : 'fixit-badge-muted'
                        }`}
                      >
                        {c.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="text-end pe-3">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-charcoal"
                          onClick={() => openEdit(c)}
                          title="Edit category"
                        >
                          <i className="bi bi-pencil" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card-body border-top py-2">
            <PaginationBar
              pageNumber={safePage}
              totalPages={totalPages}
              totalCount={filtered.length}
              onPageChange={(p) => setPageNumber(p)}
            />
          </div>
        </div>
      )}

      {modalOpen && isAdmin && (
        <div className="fixit-modal-backdrop" role="dialog" aria-modal="true">
          <div className="fixit-modal-dialog">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>{editing ? 'Update Category' : 'Create Category'}</span>
              <button type="button" className="btn-close" onClick={() => setModalOpen(false)} />
            </div>
            <form onSubmit={handleSave} className="card-body">
              <div className="row g-3 mb-3">
                <div className="col-md-8">
                  <label className="form-label fw-medium">Category Name</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-medium">Short Code</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                  />
                </div>
              </div>
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label fw-medium">Default Priority</label>
                  <select
                    className="form-select"
                    value={defaultPriority}
                    onChange={(e) => setDefaultPriority(e.target.value as ReportPriority)}
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Target SLA (Hours)</label>
                  <input
                    type="number"
                    className="form-control"
                    min={1}
                    max={720}
                    required
                    value={targetHours}
                    onChange={(e) => setTargetHours(Number(e.target.value))}
                  />
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label fw-medium">Description</label>
                <textarea
                  className="form-control"
                  rows={2}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="form-check mb-3">
                <input
                  id="catActiveCheck"
                  type="checkbox"
                  className="form-check-input"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <label htmlFor="catActiveCheck" className="form-check-label">
                  Category is active and selectable by residents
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
                <button type="submit" className="btn btn-orange">
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
