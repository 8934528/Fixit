import React from 'react';
import type { ChartItem, TeamPerformance, TimeSeriesPoint } from '../../types/models';

export const HorizontalBarChart: React.FC<{
  title: string;
  icon: string;
  items: ChartItem[];
  variant?: 'orange' | 'charcoal';
}> = ({ title, icon, items, variant = 'orange' }) => {
  const maxVal = Math.max(1, ...items.map((i) => i.count));

  return (
    <div className="card h-100">
      <div className="card-header d-flex align-items-center gap-2">
        <i className={`bi ${icon}`} style={{ color: '#E88B32' }} />
        <span className="small fw-semibold">{title}</span>
      </div>
      <div className="card-body">
        {items.length === 0 ? (
          <p className="text-muted small mb-0">No data recorded yet.</p>
        ) : (
          <div className="d-flex flex-column gap-3">
            {items.map((item) => {
              const pct = Math.round((item.count / maxVal) * 100);
              return (
                <div key={item.label}>
                  <div className="d-flex justify-content-between small mb-1">
                    <span className="fw-medium text-truncate me-2">{item.label}</span>
                    <span className="fw-semibold">{item.count}</span>
                  </div>
                  <div className="fixit-bar-track">
                    <div
                      className={variant === 'orange' ? 'fixit-bar-fill' : 'fixit-bar-fill-charcoal'}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export const TimeSeriesComparisonChart: React.FC<{
  submitted: TimeSeriesPoint[];
  resolved: TimeSeriesPoint[];
}> = ({ submitted, resolved }) => {
  const maxVal = Math.max(
    1,
    ...submitted.map((s) => s.count),
    ...resolved.map((r) => r.count)
  );

  return (
    <div className="card h-100">
      <div className="card-header d-flex align-items-center gap-2">
        <i className="bi bi-bar-chart-line" style={{ color: '#E88B32' }} />
        <span className="small fw-semibold">Reports Submitted vs Resolved Over Time</span>
      </div>
      <div className="card-body d-flex flex-column justify-content-between">
        <div className="d-flex align-items-center gap-3 small mb-2">
          <span className="d-inline-flex align-items-center gap-1">
            <span
              style={{
                width: 10,
                height: 10,
                backgroundColor: '#E88B32',
                display: 'inline-block',
                borderRadius: 2,
              }}
            />
            Submitted
          </span>
          <span className="d-inline-flex align-items-center gap-1">
            <span
              style={{
                width: 10,
                height: 10,
                backgroundColor: '#252B2B',
                display: 'inline-block',
                borderRadius: 2,
              }}
            />
            Resolved
          </span>
        </div>

        <div className="row g-1 align-items-end" style={{ minHeight: '170px' }}>
          {submitted.map((point, idx) => {
            const resCount = resolved[idx]?.count ?? 0;
            const subHeight = Math.max(8, Math.round((point.count / maxVal) * 120));
            const resHeight = Math.max(8, Math.round((resCount / maxVal) * 120));

            return (
              <div key={point.period} className="col text-center">
                <div
                  className="d-flex align-items-end justify-content-center gap-1"
                  style={{ height: '130px' }}
                >
                  <div
                    title={`Submitted: ${point.count}`}
                    style={{
                      width: '10px',
                      height: `${subHeight}px`,
                      backgroundColor: '#E88B32',
                      borderRadius: '3px 3px 0 0',
                    }}
                  />
                  <div
                    title={`Resolved: ${resCount}`}
                    style={{
                      width: '10px',
                      height: `${resHeight}px`,
                      backgroundColor: '#252B2B',
                      borderRadius: '3px 3px 0 0',
                    }}
                  />
                </div>
                <div className="text-muted mt-1" style={{ fontSize: '0.7rem' }}>
                  {point.period.split(' ')[0]}
                </div>
                <div className="fw-semibold" style={{ fontSize: '0.72rem' }}>
                  {point.count}/{resCount}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const TeamPerformanceTable: React.FC<{ teams: TeamPerformance[] }> = ({ teams }) => (
  <div className="card h-100">
    <div className="card-header d-flex align-items-center gap-2">
      <i className="bi bi-people" style={{ color: '#E88B32' }} />
      <span>Maintenance Team Performance</span>
    </div>
    <div className="card-body p-0">
      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light">
            <tr>
              <th className="ps-3">Team</th>
              <th className="text-center">Active Tasks</th>
              <th className="text-center">Resolved</th>
              <th className="text-end pe-3">Avg Resolution</th>
            </tr>
          </thead>
          <tbody>
            {teams.map((t) => (
              <tr key={t.teamId}>
                <td className="ps-3 fw-medium">{t.teamName}</td>
                <td className="text-center">
                  <span className="fixit-badge fixit-badge-soft-orange">{t.activeAssigned}</span>
                </td>
                <td className="text-center">
                  <span className="fixit-badge fixit-badge-charcoal">{t.completedCount}</span>
                </td>
                <td className="text-end pe-3 text-muted small">
                  {t.averageResolutionHours > 0 ? `${t.averageResolutionHours} hrs` : 'N/A'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  </div>
);
