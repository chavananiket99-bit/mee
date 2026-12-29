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

function GroupPolicyEditModal({ open, draft, loading, remarkError, onClose, onActionChange, onRemarkChange, onSaveClick }) {
  if (!open || !draft) return null;

  return (
    <div
      className="modal-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal" style={{ maxWidth: 460 }} role="dialog" aria-modal="true" aria-labelledby="group-policy-edit-title">
        <div className="modal-header">
          <h2 className="modal-title" id="group-policy-edit-title">Edit Group Policy Action</h2>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="form-group">
            <label className="form-label">License</label>
            <input className="input" value={draft.license_name} disabled />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label required">Action</label>
            <select
              className="select"
              value={draft.action}
              onChange={(event) => onActionChange(event.target.value)}
            >
              <option value="ALLOW">ALLOW</option>
              <option value="WARN">WARN</option>
              <option value="BLOCK">BLOCK</option>
            </select>
          </div>

          <div className="form-group" style={{ marginTop: 12, marginBottom: 0 }}>
            <label className="form-label required">Remark</label>
            <textarea
              className="input"
              rows={3}
              maxLength={REMARK_CHAR_LIMIT}
              value={draft.remark || ""}
              onChange={(event) => onRemarkChange(event.target.value.slice(0, REMARK_CHAR_LIMIT))}
              placeholder="Add remark (max 50 characters)"
              style={{ resize: "vertical" }}
            />
            {remarkError ? (
              <div style={{ marginTop: 6, fontSize: 12, color: "#dc2626" }}>{remarkError}</div>
            ) : null}
            <div style={{ textAlign: "right", fontSize: 12, color: "var(--muted)", marginTop: 4 }}>
              {(draft.remark || "").length}/{REMARK_CHAR_LIMIT}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={loading}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={onSaveClick} disabled={loading}>
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

function GroupPolicyHistoryModal({ open, licenseName, rows, loading, onClose }) {
  if (!open) return null;

  return (
    <div
      className="modal-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal" style={{ maxWidth: 820 }} role="dialog" aria-modal="true" aria-labelledby="group-policy-history-title">
        <div className="modal-header">
          <h2 className="modal-title" id="group-policy-history-title">Rule History - {licenseName || "License"}</h2>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div className="modal-body">
          <div className="table-wrap" style={{ border: "1px solid var(--line)", marginTop: 8 }}>
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Changed By</th>
                  <th>Old Action</th>
                  <th>New Action</th>
                  <th>Remark</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={5}><div className="spinner-wrap"><div className="spinner" /></div></td></tr>
                ) : null}
                {!loading && rows.length === 0 ? (
                  <tr><td colSpan={5}><div className="empty-state" style={{ padding: "14px 0" }}><p className="empty-title" style={{ fontSize: 13 }}>No history found</p></div></td></tr>
                ) : null}
                {!loading ? rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.changed_at ? `${formatDateTime(row.changed_at)} (${DISPLAY_TIMEZONE_LABEL})` : "-"}</td>
                    <td>{row.changed_by || "System"}</td>
                    <td>{row.old_action ? <ActionBadge action={row.old_action} /> : "-"}</td>
                    <td>{row.new_action ? <ActionBadge action={row.new_action} /> : "-"}</td>
                    <td>{row.notes || "-"}</td>
                  </tr>
                )) : null}
              </tbody>
            </table>
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

export default function LicensePolicyGroupPolicyPage() {
  const { user } = useAuth();
  const { notifyError, notifySuccess } = useNotification();
  const isPolicyManager = canManageLicensePolicy(user);

  const [licenseRows, setLicenseRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [syncStatus, setSyncStatus] = useState(null);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalItems, setTotalItems] = useState(0);
  const [listSummary, setListSummary] = useState({ newlyAddedCount: 0, staleNewlyAddedCount: 0, staleThresholdDays: 7 });
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editDraft, setEditDraft] = useState(null);
  const [editRemarkError, setEditRemarkError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmError, setConfirmError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRows, setHistoryRows] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [historyLicense, setHistoryLicense] = useState("");

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  const loadSyncStatus = async () => {
    try {
      const { data } = await api.get("/license-audit/index-sync/status");
      setSyncStatus(data);
    } catch (_err) {
      // keep main page usable even if status call fails
    }
  };

  const refresh = async (
    targetPage = page,
    targetPageSize = pageSize,
    targetSearch = searchQuery,
    targetAction = actionFilter,
  ) => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/license-audit-mgmt/inventory/central/licenses", {
        params: {
          page: targetPage,
          page_size: targetPageSize,
          search: targetSearch,
          action: targetAction,
        },
      });
      setLicenseRows(data.rows || []);
      setTotalItems(Number(data?.pagination?.total || 0));
      setListSummary(data?.summary || { newlyAddedCount: 0, staleNewlyAddedCount: 0, staleThresholdDays: 7 });
      await loadSyncStatus();
    } catch (_err) {
      const message = "Unable to load group policy data";
      setError(message);
      notifyError(message);
      setLicenseRows([]);
      setTotalItems(0);
      setListSummary({ newlyAddedCount: 0, staleNewlyAddedCount: 0, staleThresholdDays: 7 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh(page, pageSize, searchQuery, actionFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, searchQuery, actionFilter]);

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);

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

  const updateCentralActionInPlace = async (licenseName, action, remark) => {
    setSavingEdit(true);
    try {
      setConfirmError("");
      await api.post("/license-audit-mgmt/policy/central/rule", {
        license_name: licenseName,
        action,
        notes: remark || "",
      });
      setLicenseRows((currentRows) => {
        const updated = currentRows.map((row) => (
          row.license_name === licenseName
            ? { ...row, central_action: action }
            : row
        ));
        return updated;
      });
    } catch (err) {
      setConfirmError(err?.response?.data?.detail || "Unable to update central license action");
      throw err;
    } finally {
      setSavingEdit(false);
    }
  };

  const startEdit = (rule) => {
    setEditRemarkError("");
    setConfirmError("");
    setEditDraft({
      license_name: rule.license_name,
      action: rule.central_action || rule.action || "WARN",
      remark: "",
    });
    setEditModalOpen(true);
  };

  const closeEditModal = () => {
    setEditModalOpen(false);
    setConfirmOpen(false);
    setEditRemarkError("");
    setConfirmError("");
    setEditDraft(null);
  };

  const validateEditRemarkAndOpenConfirm = () => {
    if (!editDraft) return;
    const remark = String(editDraft.remark || "").trim();
    if (!remark) {
      setEditRemarkError("Remark is required.");
      return;
    }
    setEditRemarkError("");
    setConfirmError("");
    setConfirmOpen(true);
  };

  const confirmSaveEdit = async () => {
    if (!editDraft) return;
    const remark = String(editDraft.remark || "").trim();
    if (!remark) {
      setEditRemarkError("Remark is required.");
      return;
    }
    setEditRemarkError("");
    try {
      await updateCentralActionInPlace(editDraft.license_name, editDraft.action, remark);
      notifySuccess("Group policy updated successfully.");
      closeEditModal();
    } catch (_err) {
      // Keep confirmation modal open so the error stays scoped to the action.
    }
  };

  const openHistory = async (licenseName) => {
    setHistoryOpen(true);
    setHistoryLicense(licenseName);
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const { data } = await api.get("/license-audit-mgmt/policy/history", {
        params: {
          scope: "central",
          license_name: licenseName,
          page: 1,
          page_size: 50,
        },
      });
      const sortedRows = [...(data.rows || [])].sort((a, b) => {
        const aTime = a?.changed_at ? Date.parse(a.changed_at) : 0;
        const bTime = b?.changed_at ? Date.parse(b.changed_at) : 0;
        return bTime - aTime;
      });
      setHistoryRows(sortedRows);
    } catch (err) {
      setHistoryRows([]);
      const message = err?.response?.data?.detail || "Unable to load rule history";
      setHistoryError(message);
      notifyError(message);
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <div className="portal-page-shell deployment-details-page">
      <section className="panel portal-section-panel deployment-title-band">
        <div className="deployment-title-band-inner">
          <div className="deployment-title-group">
            <span className="deployment-title-icon" />
            <div>
              <strong className="deployment-title-main">Global License Rules</strong>
              <p className="deployment-title-sub">Define central allow, warn, and block rules for all projects</p>
              <p className="deployment-title-sub" style={{ marginTop: 4 }}>
                Last Executed Date & Time: {syncStatus?.lastRun?.evaluatedAt ? `${formatDateTime(syncStatus.lastRun.evaluatedAt)} (${DISPLAY_TIMEZONE_LABEL})` : "-"}
              </p>
            </div>
          </div>
        </div>
      </section>

      {syncStatus?.lastRun ? (
        <section className="panel portal-section-panel deployment-detail-section" style={{ marginTop: 16 }}>
          <h4 className="deployment-detail-section-title">Sync Status</h4>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
            <div><strong>Last Executed Date & Time</strong><div>{syncStatus.lastRun.evaluatedAt ? `${formatDateTime(syncStatus.lastRun.evaluatedAt)} (${DISPLAY_TIMEZONE_LABEL})` : "-"}</div></div>
            
            <div><strong>Total Licenses</strong><div>{syncStatus.totals?.distinctLicenses ?? 0}</div></div>
            {/*
            <div><strong>Projects Processed</strong><div>{syncStatus.lastRun.summary?.projectsProcessed ?? 0}</div></div>
            <div><strong>Rows Written</strong><div>{syncStatus.lastRun.summary?.rowsWritten ?? 0}</div></div>
            <div><strong>Quality Reports</strong><div>{syncStatus.lastRun.summary?.qualityReportsGenerated ?? 0}</div></div>
            <div><strong>Total Projects</strong><div>{syncStatus.totals?.distinctProjects ?? 0}</div></div>
            <div><strong>Total Packages</strong><div>{syncStatus.totals?.distinctPackages ?? 0}</div></div>
            
            <div><strong>Inventory Rows</strong><div>{syncStatus.totals?.inventoryRows ?? 0}</div></div>*/}
          </div>
        </section>
      ) : null}

      <section className="panel portal-section-panel deployment-detail-section" style={{ marginTop: 16 }}>
          <h4 className="deployment-detail-section-title">License Rule Matrix</h4>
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
                  placeholder="Search by license or action"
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
            <div style={{ fontSize: 13, color: "var(--muted)" }}>Total Rules: <strong>{totalItems}</strong></div>
          </div>
          <div className="table-wrap detail-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>License</th>
                  <th>Projects</th>
                  <th>Occurrences</th>
                  <th>Action</th>
                  {isPolicyManager ? <th>Edit</th> : null}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={isPolicyManager ? 5 : 4}>
                      <div className="spinner-wrap"><div className="spinner" /></div>
                    </td>
                  </tr>
                ) : null}
                {!loading && licenseRows.length ? (
                  licenseRows.map((rule) => (
                    <tr key={`${rule.license_name}-${rule.license_name}`}>
                      <td>{rule.license_name}</td>
                      <td>{rule.project_count}</td>
                      <td>{rule.occurrence_count}</td>
                      <td>
                        <ActionBadge action={rule.central_action || rule.action || "UNKNOWN"} />
                        {String(rule.central_action || rule.action || "").toUpperCase() === "UNKNOWN" ? (
                          <div style={{ fontSize: 11, color: rule.is_stale_newly_added ? "#dc2626" : "var(--muted)", marginTop: 4 }}>
                            Pending {Number(rule.pending_days || 0)} days
                          </div>
                        ) : null}
                      </td>
                      {isPolicyManager ? (
                        <td>
                          <div style={{ display: "flex", gap: 6 }}>
                            <button type="button" className="btn btn-outline btn-sm btn-icon" onClick={() => openHistory(rule.license_name)} title="View history">
                              <Eye size={14} />
                            </button>
                            <button type="button" className="btn btn-outline btn-sm btn-icon" onClick={() => startEdit(rule)} title="Edit">
                              <Pencil size={14} />
                            </button>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))
                ) : null}
                {!loading ? (
                  <tr>
                    <td colSpan={isPolicyManager ? 5 : 4}>
                      <div className="empty-state" style={{ padding: "18px 0" }}>
                        <p className="empty-title" style={{ fontSize: 13 }}>
                          {totalItems ? "No matching policy rules" : "No policy rules configured"}
                        </p>
                      </div>
                    </td>
                  </tr>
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

      <GroupPolicyEditModal
        open={editModalOpen}
        draft={editDraft}
        loading={savingEdit}
        remarkError={editRemarkError}
        onClose={closeEditModal}
        onActionChange={(action) => setEditDraft((current) => ({ ...current, action }))}
        onRemarkChange={(remark) => {
          setEditRemarkError("");
          setEditDraft((current) => ({ ...current, remark }));
        }}
        onSaveClick={validateEditRemarkAndOpenConfirm}
      />

      <ConfirmModal
        open={confirmOpen}
        title="Confirm Policy Update"
        message={editDraft ? `Update action for ${editDraft.license_name} to ${editDraft.action}?` : "Update this policy rule?"}
        error={confirmError}
        confirmLabel="Confirm Update"
        loading={savingEdit}
        onClose={() => setConfirmOpen(false)}
        onConfirm={confirmSaveEdit}
      />

      <GroupPolicyHistoryModal
        open={historyOpen}
        licenseName={historyLicense}
        rows={historyRows}
        loading={historyLoading}
        onClose={() => setHistoryOpen(false)}
      />
    </div>
  );
}
