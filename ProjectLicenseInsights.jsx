import { useEffect, useMemo, useState } from "react";
import { Eye, Pencil, Search, X } from "lucide-react";

import api from "../api/client";
import ConfirmModal from "../components/common/ConfirmModal";
import Pagination from "../components/common/Pagination";
import { useAuth } from "../contexts/AuthContext";
import { useNotification } from "../contexts/NotificationContext";
import { DISPLAY_TIMEZONE_LABEL, formatDateTime } from "../utils/datetime";
import { canManageLicensePolicy } from "../utils/roles";

const REMARK_CHAR_LIMIT = 50;

function actionBadgeClass(action) {
  const normalized = String(action || "").trim().toUpperCase();
  if (normalized === "ALLOW") return "badge badge-green";
  if (normalized === "WARN") return "badge badge-amber";
  if (normalized === "BLOCK") return "badge badge-red";
  return "badge badge-gray";
}

function ActionBadge({ action }) {
  const normalized = String(action || "UNKNOWN").trim().toUpperCase() || "UNKNOWN";
  const label = normalized === "UNKNOWN" ? "NEWLY ADDED" : normalized;
  return <span className={actionBadgeClass(normalized)}>{label}</span>;
}

function formatDateInput(dateValue) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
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

export default function ProjectLicenseInsightsPage() {
  const { user } = useAuth();
  const { notifyError, notifySuccess } = useNotification();
  const isPolicyManager = canManageLicensePolicy(user);

  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [originFilter, setOriginFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalItems, setTotalItems] = useState(0);
  const [listSummary, setListSummary] = useState({ newlyAddedCount: 0, staleNewlyAddedCount: 0, staleThresholdDays: 7 });

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editDraft, setEditDraft] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmState, setConfirmState] = useState({ message: "", error: "" });
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [exceptionHistoryRows, setExceptionHistoryRows] = useState([]);
  const [historyTitle, setHistoryTitle] = useState("");

  const minDate = formatDateInput(new Date());
  const maxDateObj = new Date();
  maxDateObj.setMonth(maxDateObj.getMonth() + 2);
  const maxDate = formatDateInput(maxDateObj);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  const loadProjects = async (preferredProject = "") => {
    const { data } = await api.get("/license-audit-mgmt/projects");
    const available = data.availableProjects || [];
    setProjects(available);

    if (preferredProject && available.includes(preferredProject)) {
      setSelectedProject(preferredProject);
      return preferredProject;
    }

    if (!selectedProject && available.length) {
      setSelectedProject(available[0]);
      return available[0];
    }

    return selectedProject;
  };

  const loadProjectRows = async (
    project,
    targetPage = page,
    targetPageSize = pageSize,
    targetSearch = searchQuery,
    targetAction = actionFilter,
    targetOrigin = originFilter,
  ) => {
    if (!project) {
      setRows([]);
      setTotalItems(0);
      return;
    }

    const { data } = await api.get("/license-audit-mgmt/inventory/project", {
      params: {
        project,
        page: targetPage,
        page_size: targetPageSize,
        search: targetSearch,
        action: targetAction,
        origin: targetOrigin,
      },
    });
    setRows(data.rows || []);
    setTotalItems(Number(data?.pagination?.total || 0));
    setListSummary(data?.summary || { newlyAddedCount: 0, staleNewlyAddedCount: 0, staleThresholdDays: 7 });
  };

  const refresh = async (
    preferredProject = "",
    targetPage = page,
    targetPageSize = pageSize,
    targetSearch = searchQuery,
    targetAction = actionFilter,
    targetOrigin = originFilter,
  ) => {
    setLoading(true);
    setError("");
    try {
      const projectToLoad = await loadProjects(preferredProject);
      await loadProjectRows(projectToLoad, targetPage, targetPageSize, targetSearch, targetAction, targetOrigin);
    } catch (_err) {
      const message = "Unable to load project license insights";
      setError(message);
      notifyError(message);
      setRows([]);
      setTotalItems(0);
      setListSummary({ newlyAddedCount: 0, staleNewlyAddedCount: 0, staleThresholdDays: 7 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh("", page, pageSize, searchQuery, actionFilter, originFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedProject) return;
    refresh(selectedProject, page, pageSize, searchQuery, actionFilter, originFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProject, page, pageSize, searchQuery, actionFilter, originFilter]);

  const rowKey = (row) => `${row.package_name}|${row.package_version}|${row.license_name}`;

  const updateProjectRule = async (row, action, remark) => {
    const key = rowKey(row);
    setConfirmState((current) => ({ ...current, error: "" }));
    try {
      await api.post("/license-audit-mgmt/policy/project/rule", {
        project: selectedProject,
        license_name: row.license_name,
        action,
        notes: remark,
      });
      setRows((currentRows) => {
        const updated = currentRows.map((currentRow) => (
          rowKey(currentRow) === key
            ? { ...currentRow, policy_action: action }
            : currentRow
        ));
        return updated;
      });
    } catch (err) {
      setConfirmState((current) => ({
        ...current,
        error: err?.response?.data?.detail || "Unable to update project license rule",
      }));
      throw err;
    }
  };

  const updateException = async (row, allow, exceptionDate, remark) => {
    const key = rowKey(row);
    setError("");
    try {
      await api.post("/license-audit-mgmt/exceptions/toggle", {
        project_name: selectedProject,
        package_name: row.package_name,
        package_version: row.package_version || "",
        license_name: row.license_name,
        exception_action: allow ? "allow" : "disallow",
        expires_at: allow ? (exceptionDate || minDate) : null,
        reason: remark,
      });
      setRows((currentRows) => {
        const updated = currentRows.map((currentRow) => (
          rowKey(currentRow) === key
            ? {
                ...currentRow,
                is_allowed_exception: allow,
                exception_expires_at: allow ? (exceptionDate || minDate) : null,
              }
            : currentRow
        ));
        return updated;
      });
    } catch (err) {
      const message = err?.response?.data?.detail || "Unable to update exception";
      setError(message);
      notifyError(message);
      throw err;
    }
  };

  const beginRowEdit = (row) => {
    const currentAction = String(row.policy_action || "").trim().toUpperCase();
    const nextAction = ["ALLOW", "WARN", "BLOCK"].includes(currentAction) ? currentAction : "WARN";
    setEditDraft({
      row,
      ruleAction: nextAction,
      exceptionDate: minDate,
      remark: "",
    });
    setEditModalOpen(true);
  };

  const closeEditModal = () => {
    setEditModalOpen(false);
    setConfirmOpen(false);
    setConfirmState({ message: "", error: "" });
    setEditDraft(null);
  };

  const openConfirm = () => {
    if (!editDraft?.row) return;
    const row = editDraft.row;
    const remark = String(editDraft.remark || "").trim();
    if (!editDraft.ruleAction || !editDraft.exceptionDate || !remark) {
      notifyError("Action, exception expiry date, and remark are mandatory.");
      return;
    }

    setConfirmState({
      message: `Save update for ${row.license_name}: action ${editDraft.ruleAction}, date ${editDraft.exceptionDate}, remark \"${remark}\"?`,
      error: "",
    });

    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    if (!editDraft?.row) return;

    const row = editDraft.row;
    const allowException = editDraft.ruleAction === "ALLOW";
    const remark = String(editDraft.remark || "").trim();

    if (!editDraft.ruleAction || !editDraft.exceptionDate || !remark) {
      notifyError("Action, exception expiry date, and remark are mandatory.");
      return;
    }

    setSavingEdit(true);
    try {
      await updateProjectRule(row, editDraft.ruleAction, remark);
      await updateException(row, allowException, editDraft.exceptionDate, remark);
      notifySuccess("Project rule and exception updated successfully.");
      setConfirmOpen(false);
      closeEditModal();
    } catch (_err) {
      // Keep the confirm modal open and show the action error there.
    } finally {
      setSavingEdit(false);
    }
  };

  const openHistory = async (row) => {
    setHistoryOpen(true);
    setHistoryLoading(true);
    setHistoryError("");
    setHistoryTitle(`${row.package_name} | ${row.license_name}`);
    try {
      const { data } = await api.get("/license-audit-mgmt/exceptions/history", {
        params: {
          project_name: selectedProject,
          package_name: row.package_name,
          package_version: row.package_version || "",
          license_name: row.license_name,
          page: 1,
          page_size: 50,
        },
      });
      const sortedRows = [...(data?.rows || [])].sort((a, b) => {
        const aTime = a?.changed_at ? Date.parse(a.changed_at) : 0;
        const bTime = b?.changed_at ? Date.parse(b.changed_at) : 0;
        return bTime - aTime;
      });
      setExceptionHistoryRows(sortedRows);
    } catch (err) {
      setExceptionHistoryRows([]);
      const message = err?.response?.data?.detail || "Unable to load history";
      setHistoryError(message);
      notifyError(message);
    } finally {
      setHistoryLoading(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);
  const pageNumbers = useMemo(() => getPageNumbers(page, totalPages), [page, totalPages]);
  const historyRows = useMemo(() => {
    return (exceptionHistoryRows || []).map((item) => ({
      id: `exception-${item.id}`,
      changedAt: item.changed_at || null,
      changedBy: item.changed_by || "System",
      effectivePolicy: String(item.new_status || "").toLowerCase() === "active" ? "ALLOW" : "BLOCK",
      exceptionExpiryDate: item.expires_at || null,
      remark: item.reason || "-",
    }));
  }, [exceptionHistoryRows]);

  return (
    <div className="portal-page-shell deployment-details-page">
      <section className="panel portal-section-panel deployment-title-band">
        <div className="deployment-title-band-inner">
          <div className="deployment-title-group">
            <span className="deployment-title-icon" />
            <div>
              <strong className="deployment-title-main">Project Rules & Exceptions</strong>
              <p className="deployment-title-sub">Review package licenses by project and manage project-specific exceptions</p>
            </div>
          </div>
        </div>
      </section>

      <section className="panel portal-section-panel deployment-detail-section" style={{ marginTop: 16 }}>
        <div className="project-insights-project-select" style={{ minWidth: 280 }}>
          <label className="form-label">Project</label>
          <select
            className="select"
            value={selectedProject}
            onChange={(event) => {
              setSelectedProject(event.target.value);
              setPage(1);
            }}
          >
            {projects.map((project) => (
              <option key={project} value={project}>{project}</option>
            ))}
          </select>
        </div>

      </section>

      <section className="panel portal-section-panel deployment-detail-section" style={{ marginTop: 16 }}>
          <h4 className="deployment-detail-section-title">Project License Matrix</h4>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, marginBottom: 12 }}>
            <div><strong>Newly Added</strong><div>{Number(listSummary?.newlyAddedCount || 0)}</div></div>
            <div><strong>Needs Attention</strong><div>{Number(listSummary?.staleNewlyAddedCount || 0)} ({">"}{Number(listSummary?.staleThresholdDays || 7)} days)</div></div>
          </div>
          <div className="responsive-filter-row" style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", marginBottom: 12, flexWrap: "wrap" }}>
            <div className="responsive-search-block" style={{ minWidth: 280, flex: "1 1 280px", maxWidth: 420 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: "var(--ink)", display: "block", marginBottom: 6 }}>
                Search
              </label>
              <div style={{ display: "flex", alignItems: "center", position: "relative" }}>
                <Search size={14} style={{ position: "absolute", left: 10, color: "var(--muted)" }} />
                <input
                  className="input search-input"
                  placeholder="Search package, license, origin, policy"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  style={{ paddingLeft: 34 }}
                />
              </div>
            </div>
            <div style={{ minWidth: 180 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: "var(--ink)", display: "block", marginBottom: 6 }}>
                Action
              </label>
              <select
                className="select"
                value={actionFilter}
                onChange={(event) => {
                  setActionFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All</option>
                <option value="unknown">Newly Added</option>
                <option value="block">Block</option>
                <option value="allow">Allow</option>
                <option value="warn">Warning</option>
              </select>
            </div>
            <div style={{ minWidth: 180 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: "var(--ink)", display: "block", marginBottom: 6 }}>
                Origin
              </label>
              <select
                className="select"
                value={originFilter}
                onChange={(event) => {
                  setOriginFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All</option>
                <option value="os">OS</option>
                <option value="application">Application</option>
              </select>
            </div>
            <div style={{ fontSize: 13, color: "var(--muted)" }}>Total Rows: <strong>{totalItems}</strong></div>
          </div>
          <div className="table-wrap detail-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Package</th>
                  <th>Version</th>
                  <th>License</th>
                  <th>Origin</th>
                  <th>Action</th>
                  <th>Edit</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7}>
                      <div className="spinner-wrap"><div className="spinner" /></div>
                    </td>
                  </tr>
                ) : null}
                {!loading && rows.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      <div className="empty-state" style={{ padding: "18px 0" }}>
                        <p className="empty-title" style={{ fontSize: 13 }}>
                          {totalItems ? "No matching project inventory rows" : "No project inventory rows found"}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : null}
                {!loading ? (
                  rows.map((row, idx) => {
                    const key = `${row.package_name}|${row.package_version}|${row.license_name}`;
                    return (
                      <tr key={`${key}-${idx}`}>
                        <td>{row.package_name}</td>
                        <td>{row.package_version || "-"}</td>
                        <td>{row.license_name}</td>
                        <td>{row.origin || "-"}</td>
                        <td>
                          <ActionBadge action={row.policy_action} />
                          {String(row.policy_action || "").toUpperCase() === "UNKNOWN" ? (
                            <div style={{ fontSize: 11, color: row.is_stale_newly_added ? "#dc2626" : "var(--muted)", marginTop: 4 }}>
                              Pending {Number(row.pending_days || 0)} days
                            </div>
                          ) : null}
                        </td>
                        <td>
                          {isPolicyManager ? (
                            <div style={{ display: "flex", gap: 6 }}>
                              <button type="button" className="btn btn-outline btn-sm btn-icon" onClick={() => openHistory(row)} title="View history">
                                <Eye size={14} />
                              </button>
                              <button type="button" className="btn btn-outline btn-sm btn-icon" onClick={() => beginRowEdit(row)} title="Edit row">
                                <Pencil size={14} />
                              </button>
                            </div>
                          ) : (
                            row.is_allowed_exception ? "Allowed" : "-"
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : null}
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

      {editModalOpen && editDraft?.row ? (
        <div
          className="modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeEditModal();
          }}
        >
          <div className="modal" style={{ maxWidth: 620 }} role="dialog" aria-modal="true" aria-labelledby="project-insights-edit-title">
            <div className="modal-header">
              <h2 className="modal-title" id="project-insights-edit-title">Edit Project Rule & Exception</h2>
              <button className="modal-close" onClick={closeEditModal} aria-label="Close">
                <X size={16} />
              </button>
            </div>

            <div className="modal-body" style={{ display: "grid", gap: 12 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
                <div><strong>Project</strong><div>{selectedProject || "-"}</div></div>
                <div><strong>Package</strong><div>{editDraft.row.package_name}</div></div>
                <div><strong>Version</strong><div>{editDraft.row.package_version || "-"}</div></div>
                <div><strong>License</strong><div>{editDraft.row.license_name}</div></div>
                <div><strong>Origin</strong><div>{editDraft.row.origin || "-"}</div></div>
                <div><strong>Current Policy</strong><div>{editDraft.row.policy_action || "-"}</div></div>
              </div>

              <div style={{ borderTop: "1px solid var(--line)", paddingTop: 12 }}>
                <label className="form-label required">Rule Action</label>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <select
                    className="select"
                    value={editDraft.ruleAction}
                    onChange={(event) => setEditDraft((current) => ({ ...current, ruleAction: event.target.value }))}
                    disabled={savingEdit}
                  >
                    <option value="ALLOW">ALLOW</option>
                    <option value="WARN">WARN</option>
                    <option value="BLOCK">BLOCK</option>
                  </select>
                </div>
              </div>

              <div style={{ borderTop: "1px solid var(--line)", paddingTop: 12 }}>
                <label className="form-label required">Exception Expiry Date</label>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <input
                    type="date"
                    className="input"
                    min={minDate}
                    max={maxDate}
                    value={editDraft.exceptionDate || minDate}
                    onChange={(event) => setEditDraft((current) => ({ ...current, exceptionDate: event.target.value }))}
                    style={{ minWidth: 150 }}
                    disabled={savingEdit}
                  />
                </div>
              </div>

              <div style={{ borderTop: "1px solid var(--line)", paddingTop: 12 }}>
                <label className="form-label required">Remark</label>
                <textarea
                  className="input"
                  rows={3}
                  maxLength={REMARK_CHAR_LIMIT}
                  value={editDraft.remark || ""}
                  onChange={(event) => setEditDraft((current) => ({
                    ...current,
                    remark: event.target.value.slice(0, REMARK_CHAR_LIMIT),
                  }))}
                  placeholder="Add remark (max 50 characters)"
                  style={{ resize: "vertical" }}
                  disabled={savingEdit}
                />
                <div style={{ textAlign: "right", fontSize: 12, color: "var(--muted)", marginTop: 4 }}>
                  {(editDraft.remark || "").length}/{REMARK_CHAR_LIMIT}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={closeEditModal} disabled={savingEdit}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={openConfirm} disabled={savingEdit}>Save</button>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={confirmOpen}
        title="Confirm Update"
        message={confirmState.message || "Confirm this update?"}
        error={confirmState.error}
        confirmLabel="Confirm"
        loading={savingEdit}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
      />

      {historyOpen ? (
        <div
          className="modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) setHistoryOpen(false);
          }}
        >
          <div className="modal" style={{ maxWidth: 900 }} role="dialog" aria-modal="true" aria-labelledby="project-history-title">
            <div className="modal-header">
              <h2 className="modal-title" id="project-history-title">Change History - {historyTitle}</h2>
              <button className="modal-close" onClick={() => setHistoryOpen(false)} aria-label="Close">
                <X size={16} />
              </button>
            </div>

            <div className="modal-body" style={{ display: "grid", gap: 16 }}>
              <div>
                <h4 className="deployment-detail-section-title" style={{ marginBottom: 8 }}>Change History</h4>
                <div className="table-wrap" style={{ border: "1px solid var(--line)" }}>
                  <table>
                    <thead>
                      <tr>
                        <th>When</th>
                        <th>Changed By</th>
                        <th>Action</th>
                        <th>Exception Expiry Date</th>
                        <th>Remark</th>
                      </tr>
                    </thead>
                    <tbody>
                      {historyLoading ? (
                        <tr><td colSpan={5}><div className="spinner-wrap"><div className="spinner" /></div></td></tr>
                      ) : null}
                      {!historyLoading && historyRows.length === 0 ? (
                        <tr><td colSpan={5}><div className="empty-state" style={{ padding: "12px 0" }}><p className="empty-title" style={{ fontSize: 13 }}>No change history found</p></div></td></tr>
                      ) : null}
                      {!historyLoading ? historyRows.map((item) => (
                        <tr key={item.id}>
                          <td>{item.changedAt ? `${formatDateTime(item.changedAt)} (${DISPLAY_TIMEZONE_LABEL})` : "-"}</td>
                          <td>{item.changedBy || "System"}</td>
                          <td><ActionBadge action={item.effectivePolicy || "UNKNOWN"} /></td>
                          <td>{item.exceptionExpiryDate ? `${formatDateTime(item.exceptionExpiryDate)} (${DISPLAY_TIMEZONE_LABEL})` : "-"}</td>
                          <td>{item.remark || "-"}</td>
                        </tr>
                      )) : null}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setHistoryOpen(false)}>Close</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
