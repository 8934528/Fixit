import React, { useEffect, useState } from 'react';
import { municipalitiesApi } from '../../services/api';
import {
  PROVINCE_LABELS,
  type Municipality,
  type MunicipalityType,
  type SouthAfricanProvince,
  type Ward,
} from '../../types/models';
import '../../styles/pages/municipalities.css';

const PROVINCES = (Object.keys(PROVINCE_LABELS) as SouthAfricanProvince[]).sort((a, b) =>
  PROVINCE_LABELS[a].localeCompare(PROVINCE_LABELS[b])
);

export interface MunicipalitySelectionValue {
  province: SouthAfricanProvince | '';
  districtMunicipalityId: string;
  municipalityId: string;
  wardId: string;
  townOrSuburb: string;
  municipalityNotListed: boolean;
  suggestedMunicipalityName: string;
  suggestedProvince: SouthAfricanProvince | '';
  suggestedMunicipalityType: MunicipalityType | '';
}

interface MunicipalitySelectorProps {
  value: MunicipalitySelectionValue;
  onChange: (next: MunicipalitySelectionValue) => void;
  allowNotListed?: boolean;
  showWardAndTown?: boolean;
  required?: boolean;
}

export const MunicipalitySelector: React.FC<MunicipalitySelectorProps> = ({
  value,
  onChange,
  allowNotListed = true,
  showWardAndTown = true,
  required = true,
}) => {
  const [districts, setDistricts] = useState<Municipality[]>([]);
  const [loadedDistrictKey, setLoadedDistrictKey] = useState('');
  const [locals, setLocals] = useState<Municipality[]>([]);
  const [loadedLocalKey, setLoadedLocalKey] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [wards, setWards] = useState<Ward[]>([]);
  const [loadedWardKey, setLoadedWardKey] = useState('');

  const districtQueryKey = value.province || '';
  const loadingDistricts = Boolean(districtQueryKey) && loadedDistrictKey !== districtQueryKey;
  const visibleDistricts = districtQueryKey ? districts : [];

  const localQueryKey =
    value.province && value.districtMunicipalityId
      ? `${value.province}|${value.districtMunicipalityId}`
      : '';
  const loadingLocals = Boolean(localQueryKey) && loadedLocalKey !== localQueryKey;
  const visibleLocals = localQueryKey ? locals : [];

  const wardQueryKey =
    showWardAndTown && value.municipalityId && !value.municipalityNotListed
      ? value.municipalityId
      : '';
  const loadingWards = Boolean(wardQueryKey) && loadedWardKey !== wardQueryKey;
  const visibleWards = wardQueryKey ? wards : [];

  useEffect(() => {
    if (!districtQueryKey || !value.province) {
      return;
    }

    let active = true;
    municipalitiesApi
      .getAll({
        province: value.province,
        type: 'District',
      })
      .then((list) => {
        if (active) {
          setDistricts([...list].sort((a, b) => a.name.localeCompare(b.name)));
          setLoadError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setDistricts([]);
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Unable to load district municipalities. Ensure the latest Fixit.API backend is running.'
          );
        }
      })
      .finally(() => {
        if (active) setLoadedDistrictKey(districtQueryKey);
      });

    return () => {
      active = false;
    };
  }, [districtQueryKey, value.province]);

  useEffect(() => {
    if (!localQueryKey || !value.province || !value.districtMunicipalityId) {
      return;
    }

    let active = true;
    municipalitiesApi
      .getAll({
        province: value.province,
        type: 'Local',
        districtMunicipalityId: value.districtMunicipalityId,
      })
      .then((list) => {
        if (active) {
          setLocals([...list].sort((a, b) => a.name.localeCompare(b.name)));
          setLoadError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setLocals([]);
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Unable to load local municipalities. Ensure the latest Fixit.API backend is running.'
          );
        }
      })
      .finally(() => {
        if (active) setLoadedLocalKey(localQueryKey);
      });

    return () => {
      active = false;
    };
  }, [localQueryKey, value.province, value.districtMunicipalityId]);

  useEffect(() => {
    if (!wardQueryKey) {
      return;
    }

    let active = true;
    municipalitiesApi
      .getWards(wardQueryKey)
      .then((list) => {
        if (active) {
          setWards(
            [...list].sort((a, b) => a.wardNumber - b.wardNumber || a.name.localeCompare(b.name))
          );
        }
      })
      .catch(() => {
        if (active) setWards([]);
      })
      .finally(() => {
        if (active) setLoadedWardKey(wardQueryKey);
      });

    return () => {
      active = false;
    };
  }, [wardQueryKey]);

  const handleProvinceChange = (province: SouthAfricanProvince | '') => {
    onChange({
      ...value,
      province,
      districtMunicipalityId: '',
      municipalityId: '',
      wardId: '',
      suggestedProvince: value.municipalityNotListed ? province : value.suggestedProvince,
    });
  };

  const handleDistrictChange = (districtMunicipalityId: string) => {
    onChange({
      ...value,
      districtMunicipalityId,
      municipalityId: '',
      wardId: '',
      municipalityNotListed: false,
    });
  };

  const handleLocalChange = (rawVal: string) => {
    if (rawVal === '__NOT_LISTED__') {
      onChange({
        ...value,
        municipalityId: '',
        wardId: '',
        municipalityNotListed: true,
        suggestedProvince: value.province || value.suggestedProvince,
        suggestedMunicipalityType: value.suggestedMunicipalityType || 'Local',
      });
      return;
    }

    onChange({
      ...value,
      municipalityId: rawVal,
      wardId: '',
      municipalityNotListed: false,
    });
  };

  return (
    <div>
      <div className="row g-2 mb-2">
        <div className="col-md-6">
          <label className="form-label small fw-semibold mb-1">
            1. Province {required ? '*' : ''}
          </label>
          <select
            className="form-select form-select-sm"
            required={required && !value.municipalityNotListed}
            value={value.province}
            onChange={(e) => handleProvinceChange(e.target.value as SouthAfricanProvince | '')}
          >
            <option value="">-- Select Province --</option>
            {PROVINCES.map((p) => (
              <option key={p} value={p}>
                {PROVINCE_LABELS[p]}
              </option>
            ))}
          </select>
        </div>

        <div className="col-md-6">
          <label className="form-label small fw-semibold mb-1">
            2. District Municipality {required && !value.municipalityNotListed ? '*' : ''}
          </label>
          <select
            className="form-select form-select-sm"
            required={required && !value.municipalityNotListed}
            disabled={!value.province}
            value={value.districtMunicipalityId}
            onChange={(e) => handleDistrictChange(e.target.value)}
          >
            <option value="">
              {loadingDistricts
                ? 'Loading district municipalities...'
                : !value.province
                ? '-- Select Province first --'
                : `-- Select District (${visibleDistricts.length} available) --`}
            </option>
            {visibleDistricts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.officialCode})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mb-2">
        <label className="form-label small fw-semibold mb-1">
          3. Local Municipality {required ? '*' : ''}
        </label>
        <select
          className="form-select form-select-sm"
          required={required}
          disabled={!value.districtMunicipalityId && !allowNotListed}
          value={value.municipalityNotListed ? '__NOT_LISTED__' : value.municipalityId}
          onChange={(e) => handleLocalChange(e.target.value)}
        >
          <option value="">
            {loadingLocals
              ? 'Loading local municipalities...'
              : !value.districtMunicipalityId
              ? '-- Select District Municipality first --'
              : `-- Select Local Municipality (${visibleLocals.length} available) --`}
          </option>
          {visibleLocals.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} ({m.officialCode})
            </option>
          ))}
          {allowNotListed && (
            <option value="__NOT_LISTED__">Other / Municipality not listed</option>
          )}
        </select>

        {loadError && districtQueryKey && (
          <div className="text-danger small mt-1">
            <i className="bi bi-exclamation-triangle me-1" />
            {loadError}
          </div>
        )}
      </div>

      {allowNotListed && value.municipalityNotListed && (
        <div className="municipality-banner mb-2">
          <div className="small fw-semibold mb-2">
            <i className="bi bi-exclamation-circle me-1" style={{ color: '#E88B32' }} />
            Suggest a Missing Municipality
          </div>
          <div className="row g-2 mb-2">
            <div className="col-md-5">
              <label className="form-label small mb-1">Municipality Name *</label>
              <input
                type="text"
                className="form-control form-control-sm"
                required
                maxLength={150}
                value={value.suggestedMunicipalityName}
                onChange={(e) =>
                  onChange({ ...value, suggestedMunicipalityName: e.target.value })
                }
                placeholder="Enter official municipality name"
              />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Province *</label>
              <select
                className="form-select form-select-sm"
                required
                value={value.suggestedProvince}
                onChange={(e) =>
                  onChange({
                    ...value,
                    suggestedProvince: e.target.value as SouthAfricanProvince | '',
                  })
                }
              >
                <option value="">-- Select Province --</option>
                {PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {PROVINCE_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label small mb-1">Type</label>
              <select
                className="form-select form-select-sm"
                value={value.suggestedMunicipalityType}
                onChange={(e) =>
                  onChange({
                    ...value,
                    suggestedMunicipalityType: e.target.value as MunicipalityType | '',
                  })
                }
              >
                <option value="Local">Local</option>
                <option value="District">District</option>
              </select>
            </div>
          </div>
          <div className="small text-muted">
            Your suggestion will be reviewed by a System Administrator. Until your municipality is
            verified, any reports you submit will be routed to central review.
          </div>
        </div>
      )}

      {showWardAndTown && !value.municipalityNotListed && (
        <div className="row g-2">
          {visibleWards.length > 0 && (
            <div className="col-md-6">
              <label className="form-label small fw-semibold mb-1">
                Ward {loadingWards ? '(Loading...)' : '(Optional)'}
              </label>
              <select
                className="form-select form-select-sm"
                value={value.wardId}
                onChange={(e) => onChange({ ...value, wardId: e.target.value })}
              >
                <option value="">-- Select Ward --</option>
                {visibleWards.map((w) => (
                  <option key={w.id} value={w.id}>
                    Ward {w.wardNumber} — {w.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className={visibleWards.length > 0 ? 'col-md-6' : 'col-12'}>
            <label className="form-label small fw-semibold mb-1">Town or Suburb (Optional)</label>
            <input
              type="text"
              className="form-control form-control-sm"
              maxLength={120}
              value={value.townOrSuburb}
              onChange={(e) => onChange({ ...value, townOrSuburb: e.target.value })}
              placeholder="e.g., Vereeniging, Stellenbosch, Polokwane"
            />
          </div>
        </div>
      )}
    </div>
  );
};
