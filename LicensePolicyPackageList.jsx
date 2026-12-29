import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";

import api from "../api/client";
import Pagination from "../components/common/Pagination";
import { useNotification } from "../contexts/NotificationContext";

function PackageProjectsModal({
  open,
  selectedPackage,
  loading,
  rows,
  totalItems,
  page,
  pageSize,
  totalPages,
  pageNumbers,
  start,
  end,
  searchInput,
  onSearchChange,
  onPageChange,
  onPageSizeChange,
  onClose,
}) {
  if (!open || !selectedPackage) return null;

  return (
    <div
      className="modal-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal" style={{ maxWidth: 1120, width: "96vw", maxHeight: "92vh" }} role="dialog" aria-modal="true" aria-labelledby="package-projects-title">
        <div className="modal-header">
          <h2 className="modal-title" id="package-projects-title">
            Package Usage by Projects - {selectedPackage.package_name} {selectedPackage.package_version ? `(${selectedPackage.package_version})` : ""}
          </h2>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ display: "grid", gap: 12 }}>
          <div className="responsive-filter-row" style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <div className="responsive-search-block" style={{ minWidth: 260, flex: "1 1 260px", maxWidth: 420 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: "var(--ink)", display: "block", marginBottom: 6 }}>
                Search
              </label>
              <div style={{ display: "flex", alignItems: "center", position: "relative" }}>
                <Search size={14} style={{ position: "absolute", left: 10, color: "var(--muted)" }} />
                <input
                  className="input search-input"
                  placeholder="Search project, origin, source file, license"
                  value={searchInput}
                  onChange={(event) => onSearchChange(event.target.value)}
                  style={{ paddingLeft: 34 }}
                />
              </div>
            </div>
            <div style={{ fontSize: 13, color: "var(--muted)" }}>Total Matches: <strong>{totalItems}</strong></div>
          </div>

          <div className="table-wrap detail-table-wrap" style={{ margin: 0 }}>
            <table>
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Licenses</th>
                  <th>Origin</th>
                  <th>Source File</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={4}><div className="spinner-wrap"><div className="spinner" /></div></td>
                  </tr>
                ) : rows.length ? (
                  rows.map((row, idx) => (
                    <tr key={`${row.project_name}-${row.package_name}-${row.package_version}-${idx}`}>
                      <td>{row.project_name}</td>
                      <td>{(row.licenses || []).join(", ") || "-"}</td>
                      <td>{row.origin || "-"}</td>
                      <td>{row.source_file_name || "-"}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4}>
                      <div className="empty-state" style={{ padding: "18px 0" }}>
                        <p className="empty-title" style={{ fontSize: 13 }}>No project usage found for selected package</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            page={page}
            totalPages={totalPages}
            pageNumbers={pageNumbers}
            start={start}
            end={end}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
          />
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-outline" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

function getPageNumbers(page, totalPages) {
  const values = [];
  for (let index = 1; index <= totalPages; index += 1) {
    if (index === 1 || index === totalPages || Math.abs(index - page) <= 1) {
      values.push(index);
    } else if (values[values.length - 1] !== "...") {
      values.push("...");
    }
  }
  return values;
}

export default function LicensePolicyPackagesListPage() {
  const { notifyError } = useNotification();
  const [packages, setPackages] = useState([]);
  const [selectedPackage, setSelectedPackage] = useState(null);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalItems, setTotalItems] = useState(0);

  const [packageProjects, setPackageProjects] = useState([]);
  const [projectsSearchInput, setProjectsSearchInput] = useState("");
  const [projectsSearchQuery, setProjectsSearchQuery] = useState("");
  const [projectsModalOpen, setProjectsModalOpen] = useState(false);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectsPage, setProjectsPage] = useState(1);
  const [projectsPageSize, setProjectsPageSize] = useState(20);
  const [projectsTotalItems, setProjectsTotalItems] = useState(0);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setProjectsPage(1);
      setProjectsSearchQuery(projectsSearchInput.trim());
    }, 300);
    return () => window.clearTimeout(handle);
  }, [projectsSearchInput]);

  const loadPackages = async (targetPage = page, targetSize = pageSize, targetSearch = searchQuery) => {
    setLoading(true);
    try {
      const { data } = await api.get("/license-audit-mgmt/inventory/central/packages", {
        params: {
          page: targetPage,
          page_size: targetSize,
          search: targetSearch,
        },
      });
      setPackages(data.rows || []);
      setTotalItems(Number(data?.pagination?.total || 0));
    } catch (_err) {
      notifyError("Unable to load package policy list");
      setPackages([]);
      setTotalItems(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPackages(page, pageSize, searchQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, searchQuery]);

  const loadPackageProjects = async (
    pkg,
    targetPage = projectsPage,
    targetPageSize = projectsPageSize,
    targetSearch = projectsSearchQuery
  ) => {
    setSelectedPackage(pkg);
    setProjectsLoading(true);
    setError("");
    try {
      const { data } = await api.get("/license-audit-mgmt/inventory/central/package-projects", {
        params: {
          package_name: pkg.package_name,
          package_version: pkg.package_version || "",
          page: targetPage,
          page_size: targetPageSize,
          search: targetSearch,
        },
      });
      setPackageProjects(data.rows || []);
      setProjectsTotalItems(Number(data?.pagination?.total || 0));
    } catch (_err) {
      notifyError("Unable to load package usage by project");
      setPackageProjects([]);
      setProjectsTotalItems(0);
    } finally {
      setProjectsLoading(false);
    }
  };

  useEffect(() => {
    if (!projectsModalOpen || !selectedPackage) return;
    loadPackageProjects(selectedPackage, projectsPage, projectsPageSize, projectsSearchQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectsModalOpen, selectedPackage, projectsPage, projectsPageSize, projectsSearchQuery]);

  const openProjectsModal = (pkg) => {
    setSelectedPackage(pkg);
    setProjectsModalOpen(true);
    setProjectsPage(1);
    setProjectsSearchInput("");
    setProjectsSearchQuery("");
    loadPackageProjects(pkg, 1, projectsPageSize, "");
  };

  const closeProjectsModal = () => {
    setProjectsModalOpen(false);
  };

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);
  const pageNumbers = useMemo(() => getPageNumbers(page, totalPages), [page, totalPages]);

  const projectsTotalPages = Math.max(1, Math.ceil(projectsTotalItems / projectsPageSize));
  const projectsStart = projectsTotalItems === 0 ? 0 : (projectsPage - 1) * projectsPageSize + 1;
  const projectsEnd = Math.min(projectsPage * projectsPageSize, projectsTotalItems);
  const projectsPageNumbers = useMemo(() => getPageNumbers(projectsPage, projectsTotalPages), [projectsPage, projectsTotalPages]);

  return (
    <div className="portal-page-shell deployment-details-page">
      <section className="panel portal-section-panel deployment-title-band">
        <div className="deployment-title-band-inner">
          <div className="deployment-title-group">
            <span className="deployment-title-icon" />
            <div>
              <strong className="deployment-title-main">Package Inventory</strong>
              <p className="deployment-title-sub">Browse unique packages and see where they are used</p>
            </div>
          </div>
        </div>
      </section>

      {loading ? (
        <section className="panel portal-section-panel deployment-detail-section" style={{ marginTop: 16 }}>
          <div className="spinner-wrap"><div className="spinner" /></div>
        </section>
      ) : (
        <section className="panel portal-section-panel deployment-detail-section" style={{ marginTop: 16 }}>
          <h4 className="deployment-detail-section-title">All Packages</h4>
          <div className="responsive-filter-row" style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", marginBottom: 12, flexWrap: "wrap" }}>
            <div className="responsive-search-block" style={{ minWidth: 280, flex: "1 1 280px", maxWidth: 420 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: "var(--ink)", display: "block", marginBottom: 6 }}>
                Search
              </label>
              <div style={{ display: "flex", alignItems: "center", position: "relative" }}>
                <Search size={14} style={{ position: "absolute", left: 10, color: "var(--muted)" }} />
                <input
                  className="input search-input"
                  placeholder="Search package, version, project count"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  style={{ paddingLeft: 34 }}
                />
              </div>
            </div>
            <div style={{ fontSize: 13, color: "var(--muted)" }}>Total Packages: <strong>{totalItems}</strong></div>
          </div>
          <div className="table-wrap detail-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Package</th>
                  <th>Version</th>
                  <th>Projects</th>
                  <th>Licenses</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {packages.length ? (
                  packages.map((row, idx) => (
                    <tr key={`${row.package_name}-${row.package_version}-${idx}`}>
                      <td>{row.package_name}</td>
                      <td>{row.package_version || "-"}</td>
                      <td>{row.project_count}</td>
                      <td>{row.license_count}</td>
                      <td>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => openProjectsModal(row)}>
                          View Projects
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5}>
                      <div className="empty-state" style={{ padding: "18px 0" }}>
                        <p className="empty-title" style={{ fontSize: 13 }}>
                          {totalItems ? "No matching packages found" : "No package data found for this project"}
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            page={page}
            totalPages={totalPages}
            pageNumbers={pageNumbers}
            start={start}
            end={end}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
          />
        </section>
      )}

      <PackageProjectsModal
        open={projectsModalOpen}
        selectedPackage={selectedPackage}
        loading={projectsLoading}
        rows={packageProjects}
        totalItems={projectsTotalItems}
        page={projectsPage}
        pageSize={projectsPageSize}
        totalPages={projectsTotalPages}
        pageNumbers={projectsPageNumbers}
        start={projectsStart}
        end={projectsEnd}
        searchInput={projectsSearchInput}
        onSearchChange={setProjectsSearchInput}
        onPageChange={setProjectsPage}
        onPageSizeChange={(nextSize) => {
          setProjectsPageSize(nextSize);
          setProjectsPage(1);
        }}
        onClose={closeProjectsModal}
      />
    </div>
  );
}
