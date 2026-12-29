import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Download,
  Eye,
  FileDown,
  LayoutDashboard,
  Pencil,
  RefreshCw,
} from "lucide-react";
import api, { downloadProtectedFile } from "../../api/client";
import Pagination from "../../components/common/Pagination";
import { DEFAULT_TABLE_PER_PAGE } from "../../constants/pagination";
import { useAuth } from "../../contexts/AuthContext";
import { resolveRole } from "../../utils/roles";
import { errorMessage, formatDate } from "./inventoryUtils";
import "./inventory.css";

const emptyFilterOptions = {
  statuses: [],
  sectors: [],
  application_types: [],
  business_functions: [],
  criticality: [],
  region: [],
  vapt_status: [],
  modernization_strategy: [],
  internet_facing: [],
  operational_status: [],
};

const advancedFilterKeys = [
  "business_function_id",
  "criticality",
  "region",
  "vapt_status",
  "strategy",
  "internet_facing",
  "operational_status",
];

function optionValue(option) {
  return String(option.value ?? option.id ?? "");
}

function FilterSelect({ label, value, onChange, options, allLabel = "All" }) {
  return (
    <label className="inv-filter-field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={optionValue(option)} value={optionValue(option)}>
            {option.label ?? option.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function InventoryCatalog() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const role = resolveRole(user);
  const canCreate = ["admin", "compliance_manager", "team_lead"].includes(role);
  const [data, setData] = useState({ items: [], total: 0 });
  const [filterOptions, setFilterOptions] = useState(emptyFilterOptions);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_TABLE_PER_PAGE);
  const [searchInput, setSearchInput] = useState(
    searchParams.get("search") || "",
  );
  const [businessOwnerInput, setBusinessOwnerInput] = useState(
    searchParams.get("business_owner") || "",
  );
  const [itOwnerInput, setItOwnerInput] = useState(
    searchParams.get("it_owner") || "",
  );
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(
    advancedFilterKeys.some((key) => searchParams.get(key)),
  );
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [reportingApplicationId, setReportingApplicationId] = useState("");
  const [error, setError] = useState("");
  const [filterOptionsError, setFilterOptionsError] = useState("");

  const search = searchParams.get("search") || "";
  const status = searchParams.get("status") || "";
  const sectorId = searchParams.get("sector_id") || "";
  const rolloutSectorId = searchParams.get("rollout_sector_id") || "";
  const businessOwner = searchParams.get("business_owner") || "";
  const itOwner = searchParams.get("it_owner") || "";
  const applicationTypeId = searchParams.get("application_type_id") || "";
  const businessFunctionId = searchParams.get("business_function_id") || "";
  const criticality = searchParams.get("criticality") || "";
  const region = searchParams.get("region") || "";
  const vaptStatus = searchParams.get("vapt_status") || "";
  const strategy = searchParams.get("strategy") || "";
  const internetFacing = searchParams.get("internet_facing") || "";
  const operationalStatus = searchParams.get("operational_status") || "";
  const sortBy = searchParams.get("sort_by") || "name";
  const sortOrder = searchParams.get("sort_order") || "asc";

  const updateQuery = useCallback(
    (changes) => {
      const next = new URLSearchParams(searchParams);
      Object.entries(changes).forEach(([key, value]) => {
        if (value === "" || value === null || value === undefined) {
          next.delete(key);
        } else {
          next.set(key, String(value));
        }
      });
      next.delete("sector");
      setSearchParams(next, { replace: true });
      setPage(1);
    },
    [searchParams, setSearchParams],
  );

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const nextSearch = searchInput.trim();
      if (nextSearch !== search) updateQuery({ search: nextSearch });
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [search, searchInput, updateQuery]);

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  useEffect(() => {
    setBusinessOwnerInput(businessOwner);
  }, [businessOwner]);

  useEffect(() => {
    setItOwnerInput(itOwner);
  }, [itOwner]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const nextBusinessOwner = businessOwnerInput.trim();
      const nextItOwner = itOwnerInput.trim();
      if (nextBusinessOwner !== businessOwner || nextItOwner !== itOwner) {
        updateQuery({
          business_owner: nextBusinessOwner,
          it_owner: nextItOwner,
        });
      }
    }, 400);
    return () => window.clearTimeout(timeout);
  }, [businessOwner, businessOwnerInput, itOwner, itOwnerInput, updateQuery]);

  useEffect(() => {
    let active = true;
    setFilterOptionsError("");
    api
      .get("/inventory/applications/filter-options")
      .then(({ data: options }) => {
        if (active) setFilterOptions({ ...emptyFilterOptions, ...options });
      })
      .catch((err) => {
        if (active) setFilterOptionsError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/inventory/applications", {
        params: {
          search,
          page,
          page_size: pageSize,
          status: status || undefined,
          sector_id: sectorId || undefined,
          rollout_sector_id: rolloutSectorId || undefined,
          business_owner: businessOwner || undefined,
          it_owner: itOwner || undefined,
          application_type_id: applicationTypeId || undefined,
          business_function_id: businessFunctionId || undefined,
          criticality: criticality || undefined,
          region: region || undefined,
          vapt_status: vaptStatus || undefined,
          strategy: strategy || undefined,
          internet_facing: internetFacing || undefined,
          operational_status: operationalStatus || undefined,
          sort_by: sortBy,
          sort_order: sortOrder,
        },
      });
      setData(response.data);
    } catch (err) {
      setError(errorMessage(err));
      setData({ items: [], total: 0 });
    } finally {
      setLoading(false);
    }
  }, [
    applicationTypeId,
    businessFunctionId,
    businessOwner,
    criticality,
    internetFacing,
    itOwner,
    operationalStatus,
    page,
    pageSize,
    region,
    rolloutSectorId,
    search,
    sectorId,
    sortBy,
    sortOrder,
    status,
    strategy,
    vaptStatus,
  ]);

  useEffect(() => {
    load();
  }, [load]);

  const activeFilters = [
    ["status", status],
    ["sector_id", sectorId],
    ["rollout_sector_id", rolloutSectorId],
    ["business_owner", businessOwner],
    ["it_owner", itOwner],
    ["application_type_id", applicationTypeId],
    ["business_function_id", businessFunctionId],
    ["criticality", criticality],
    ["region", region],
    ["vapt_status", vaptStatus],
    ["strategy", strategy],
    ["internet_facing", internetFacing],
    ["operational_status", operationalStatus],
  ].filter(([, value]) => value);

  const resetFilters = () => {
    setSearchInput("");
    setBusinessOwnerInput("");
    setItOwnerInput("");
    setSearchParams({}, { replace: true });
    setPage(1);
  };

  const activeFilterDisplayValue = (key, value) => {
    const optionCollections = {
      status: filterOptions.statuses,
      sector_id: filterOptions.sectors,
      rollout_sector_id: filterOptions.sectors,
      application_type_id: filterOptions.application_types,
      business_function_id: filterOptions.business_functions,
      criticality: filterOptions.criticality,
      region: filterOptions.region,
      vapt_status: filterOptions.vapt_status,
      strategy: filterOptions.modernization_strategy,
      internet_facing: filterOptions.internet_facing,
      operational_status: filterOptions.operational_status,
    };
    const selected = optionCollections[key]?.find(
      (option) => optionValue(option) === String(value),
    );
    return selected?.label ?? selected?.name ?? value.replaceAll("_", " ");
  };

  const totalPages = Math.max(1, Math.ceil(data.total / pageSize));
  const pageNumbers = useMemo(() => {
    const values = [];
    for (let index = 1; index <= totalPages; index += 1) {
      if (index === 1 || index === totalPages || Math.abs(index - page) <= 1) {
        values.push(index);
      } else if (values[values.length - 1] !== "...") {
        values.push("...");
      }
    }
    return values;
  }, [page, totalPages]);
  const start = data.total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, data.total);

  const downloadImportTemplate = async () => {
    setDownloadingTemplate(true);
    setError("");
    try {
      await downloadProtectedFile(
        "/inventory/applications/import-template",
        "application-inventory-import-template.xlsx",
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const exportInventory = async () => {
    setExporting(true);
    setError("");
    try {
      await downloadProtectedFile(
        "/inventory/applications/export/csv",
        "application-inventory-export.csv",
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const downloadApplicationReport = async (item) => {
    setReportingApplicationId(item.id);
    setError("");
    try {
      const fileName = `${item.name.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^[-_.]+|[-_.]+$/g, "") || "Application"}_Application_Inventory_Profile_${new Date().toISOString().slice(0, 10).replaceAll("-", "")}.pdf`;
      await downloadProtectedFile(
        `/inventory/applications/${item.id}/report.pdf`,
        fileName,
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setReportingApplicationId("");
    }
  };

  return (
    <div className="inv">
      <header className="inv-header">
        <div>
          <h1>Application Inventory</h1>
        </div>
        <div className="inv-catalog-header-actions">
          <Link className="inv-action-link" to="/inventory/dashboard">
            <LayoutDashboard size={16} aria-hidden="true" />
            View dashboard
          </Link>
          <button type="button" onClick={exportInventory} disabled={exporting}>
            <Download size={16} aria-hidden="true" />
            {exporting ? "Exporting..." : "Export CSV"}
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={downloadImportTemplate}
              disabled={downloadingTemplate}
            >
              <Download size={16} aria-hidden="true" />
              {downloadingTemplate
                ? "Preparing template..."
                : "Download Excel template"}
            </button>
          )}
          {canCreate && (
            <button
              className="inv-primary"
              type="button"
              onClick={() => navigate("/inventory/new")}
            >
              + New application
            </button>
          )}
        </div>
      </header>

      {error && (
        <div className="inv-error" role="alert">
          {error}
        </div>
      )}
      {filterOptionsError && (
        <div className="inv-error" role="alert">
          Filters unavailable: {filterOptionsError}
        </div>
      )}

      <section className="inv-panel">
        <div className="inv-section-head inv-catalog-title">
          <div>
            <h2>Application catalog</h2>
            <p>{data.total} applications available to you</p>
          </div>
          <div className="inv-catalog-results">
            <span>
              {activeFilters.length}{" "}
              {activeFilters.length === 1 ? "filter" : "filters"} active
            </span>
            <button
              type="button"
              onClick={resetFilters}
              disabled={!activeFilters.length && !search}
            >
              Reset all
            </button>
          </div>
        </div>

        <div className="inv-catalog-filters">
          <label className="inv-filter-field inv-filter-search">
            <span>Search</span>
            <input
              type="search"
              placeholder="Application, description or COE"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </label>
          <FilterSelect
            label="Status"
            value={status}
            onChange={(value) => updateQuery({ status: value })}
            options={filterOptions.statuses}
          />
          <FilterSelect
            label="Owner sector"
            value={sectorId}
            onChange={(value) => updateQuery({ sector_id: value })}
            options={filterOptions.sectors}
          />
          <FilterSelect
            label="Rollout sector"
            value={rolloutSectorId}
            onChange={(value) => updateQuery({ rollout_sector_id: value })}
            options={filterOptions.sectors}
          />
          <FilterSelect
            label="Application type"
            value={applicationTypeId}
            onChange={(value) => updateQuery({ application_type_id: value })}
            options={filterOptions.application_types}
          />
          <label className="inv-filter-field">
            <span>Business owner</span>
            <input
              value={businessOwnerInput}
              placeholder="Contains..."
              onChange={(event) => setBusinessOwnerInput(event.target.value)}
            />
          </label>
          <label className="inv-filter-field">
            <span>IT owner</span>
            <input
              value={itOwnerInput}
              placeholder="Contains..."
              onChange={(event) => setItOwnerInput(event.target.value)}
            />
          </label>
        </div>

        <div className="inv-filter-toolbar">
          <button
            className="inv-filter-toggle"
            type="button"
            aria-expanded={showAdvancedFilters}
            onClick={() => setShowAdvancedFilters((visible) => !visible)}
          >
            {showAdvancedFilters ? "Hide" : "Show"} advanced filters
          </button>
          <div className="inv-sort-controls">
            <label>
              <span>Sort by</span>
              <select
                value={sortBy}
                onChange={(event) =>
                  updateQuery({ sort_by: event.target.value })
                }
              >
                <option value="name">Application</option>
                <option value="sector">Sector</option>
                <option value="business_owner">Business owner</option>
                <option value="it_owner">IT owner</option>
                <option value="status">Status</option>
                <option value="updated_at">Last updated</option>
                <option value="created_at">Created</option>
              </select>
            </label>
            <label>
              <span>Order</span>
              <select
                value={sortOrder}
                onChange={(event) =>
                  updateQuery({ sort_order: event.target.value })
                }
              >
                <option value="asc">Ascending</option>
                <option value="desc">Descending</option>
              </select>
            </label>
          </div>
        </div>

        {showAdvancedFilters && (
          <div className="inv-catalog-filters inv-advanced-filters">
            <FilterSelect
              label="Business function"
              value={businessFunctionId}
              onChange={(value) => updateQuery({ business_function_id: value })}
              options={filterOptions.business_functions}
            />
            <FilterSelect
              label="Business criticality"
              value={criticality}
              onChange={(value) => updateQuery({ criticality: value })}
              options={filterOptions.criticality}
            />
            <FilterSelect
              label="Region"
              value={region}
              onChange={(value) => updateQuery({ region: value })}
              options={filterOptions.region}
            />
            <FilterSelect
              label="VAPT status"
              value={vaptStatus}
              onChange={(value) => updateQuery({ vapt_status: value })}
              options={filterOptions.vapt_status}
            />
            <FilterSelect
              label="6R strategy"
              value={strategy}
              onChange={(value) => updateQuery({ strategy: value })}
              options={filterOptions.modernization_strategy}
            />
            <FilterSelect
              label="Internet facing"
              value={internetFacing}
              onChange={(value) => updateQuery({ internet_facing: value })}
              options={filterOptions.internet_facing}
            />
            <FilterSelect
              label="Operational status"
              value={operationalStatus}
              onChange={(value) => updateQuery({ operational_status: value })}
              options={filterOptions.operational_status}
            />
          </div>
        )}

        {activeFilters.length > 0 && (
          <div
            className="inv-catalog-active-filters"
            aria-label="Active filters"
          >
            {activeFilters.map(([key, value]) => (
              <button
                key={key}
                type="button"
                onClick={() => updateQuery({ [key]: "" })}
              >
                {key.replaceAll("_id", "").replaceAll("_", " ")}:{" "}
                {activeFilterDisplayValue(key, value)}
                <span aria-hidden="true">×</span>
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <p>Loading applications...</p>
        ) : (
          <div className="inv-table-wrap">
            <table className="inv-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Application</th>
                  <th>Sector</th>
                  <th>Business owner</th>
                  <th>IT owner</th>
                  <th>Status</th>
                  <th>Created by</th>
                  <th>Last updated by</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item, index) => (
                  <tr key={item.id}>
                    <td>{(page - 1) * pageSize + index + 1}</td>
                    <td>
                      <Link to={`/inventory/${item.id}`}>{item.name}</Link>
                    </td>
                    <td>{item.sector_name || "Not set"}</td>
                    <td>{item.business_owner || "Not set"}</td>
                    <td>{item.it_owner || "Not set"}</td>
                    <td>
                      <span className={`inv-badge status-${item.status}`}>
                        {item.status}
                      </span>
                    </td>
                    <td>
                      {item.created_by_display || "Not available"}
                      <small>{formatDate(item.created_at)}</small>
                    </td>
                    <td>
                      {item.updated_by_display || "Not available"}
                      <small>{formatDate(item.updated_at)}</small>
                    </td>
                    <td>
                      <div className="inv-actions">
                        <Link
                          className="inv-action-link"
                          data-tip="View"
                          aria-label={`View ${item.name}`}
                          to={`/inventory/${item.id}`}
                        >
                          <Eye size={17} aria-hidden="true" />
                        </Link>
                        {canCreate && (
                          <Link
                            className="inv-action-link"
                            data-tip="Edit"
                            aria-label={`Edit ${item.name}`}
                            to={`/inventory/${item.id}?edit=1`}
                          >
                            <Pencil size={17} aria-hidden="true" />
                          </Link>
                        )}
                        <button
                          className="inv-action-link"
                          type="button"
                          data-tip={
                            reportingApplicationId === item.id
                              ? "Generating..."
                              : "PDF"
                          }
                          disabled={reportingApplicationId === item.id}
                          onClick={() => downloadApplicationReport(item)}
                          aria-label={`Download inventory report for ${item.name}`}
                        >
                          {reportingApplicationId === item.id ? (
                            <RefreshCw
                              size={17}
                              className="is-spinning"
                              aria-hidden="true"
                            />
                          ) : (
                            <FileDown size={17} aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.items.length && (
              <p className="inv-empty">
                No applications found. Adjust or reset the filters.
              </p>
            )}
          </div>
        )}

        <Pagination
          page={page}
          totalPages={totalPages}
          pageNumbers={pageNumbers}
          start={start}
          end={end}
          totalItems={data.total}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          }}
        />
      </section>
    </div>
  );
}
