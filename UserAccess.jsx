import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AppWindow,
  Eye,
  FolderTree,
  Pencil,
  Search,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";

import api from "../api/client";
import ConfirmModal from "../components/common/ConfirmModal";
import Pagination from "../components/common/Pagination";
import { useAuth } from "../contexts/AuthContext";
import { useNotification } from "../contexts/NotificationContext";
import { DISPLAY_TIMEZONE_LABEL, formatDateTime } from "../utils/datetime";
import {
  ROLE_ADMIN,
  ROLE_USER,
  ROLE_COMPLIANCE_MANAGER,
  ROLE_TEAM_LEAD,
  canManageUsers,
  resolveRole,
} from "../utils/roles";

const emptyForm = {
  token_id: "",
  name: "",
  email: "",
  role: ROLE_USER,
  status: "1",
};

function getInitials(name) {
  if (!name) return "U";
  return name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function getRoleBadge(row) {
  const role = resolveRole(row);
  if (role === ROLE_ADMIN) return { label: "Admin", cls: "badge badge-red" };
  if (role === ROLE_TEAM_LEAD)
    return { label: "Team Lead", cls: "badge badge-green" };
  if (role === ROLE_COMPLIANCE_MANAGER)
    return { label: "Compliance Manager", cls: "badge badge-blue" };
  return { label: "User", cls: "badge badge-gray" };
}

function UserModal({
  open,
  onClose,
  editId,
  initialForm,
  onSaved,
  onSaveError,
}) {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    setForm(initialForm || emptyForm);
    setConfirmOpen(false);
  }, [initialForm, open]);

  useEffect(() => {
    if (!open) return undefined;
    const handler = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;

  const isEdit = Boolean(editId);
  const updateField = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setConfirmOpen(true);
  };

  const confirmSave = async () => {
    setSaving(true);
    try {
      if (isEdit) {
        await api.put(`/users/${editId}`, form);
      } else {
        await api.post("/users", form);
      }
      await onSaved(
        isEdit ? "User updated successfully." : "User created successfully.",
      );
      onClose();
    } catch (err) {
      onSaveError?.(err?.response?.data?.detail || "Unable to save user");
    } finally {
      setSaving(false);
      setConfirmOpen(false);
    }
  };

  const roleValue = form.role || resolveRole(form);

  const onRoleChange = (value) => {
    updateField("role", value);
  };

  return (
    <div
      className="modal-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-modal-title"
      >
        <div className="modal-header">
          <h2 className="modal-title" id="user-modal-title">
            {isEdit ? "Edit User" : "Add New User"}
          </h2>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={submit}>
          <div className="modal-body">
            <div className="form-row">
              <div className="form-group">
                <label className="form-label required">Token ID</label>
                {isEdit ? (
                  <div
                    className="input"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      minHeight: 38,
                      background: "var(--panel-2)",
                      color: "var(--muted)",
                    }}
                  >
                    {form.token_id || "-"}
                  </div>
                ) : (
                  <input
                    className="input"
                    value={form.token_id}
                    onChange={(event) =>
                      updateField("token_id", event.target.value)
                    }
                    placeholder="EMP001"
                    required
                  />
                )}
              </div>
              <div className="form-group">
                <label className="form-label required">Full Name</label>
                {isEdit ? (
                  <div
                    className="input"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      minHeight: 38,
                      background: "var(--panel-2)",
                      color: "var(--muted)",
                    }}
                  >
                    {form.name || "-"}
                  </div>
                ) : (
                  <input
                    className="input"
                    value={form.name}
                    onChange={(event) =>
                      updateField("name", event.target.value)
                    }
                    placeholder="Utpal Kant"
                    required
                  />
                )}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label required">Email</label>
              {isEdit ? (
                <div
                  className="input"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    minHeight: 38,
                    background: "var(--panel-2)",
                    color: "var(--muted)",
                  }}
                >
                  {form.email || "-"}
                </div>
              ) : (
                <input
                  className="input"
                  type="email"
                  value={form.email}
                  onChange={(event) => updateField("email", event.target.value)}
                  placeholder="kumar.utpalkant@mahindra.com"
                  required
                />
              )}
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Role</label>
                <select
                  className="select"
                  value={roleValue}
                  onChange={(event) => onRoleChange(event.target.value)}
                >
                  <option value={ROLE_USER}>User</option>
                  <option value={ROLE_TEAM_LEAD}>Team Lead</option>
                  <option value={ROLE_COMPLIANCE_MANAGER}>
                    Compliance Manager
                  </option>
                  <option value={ROLE_ADMIN}>Admin</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Status</label>
                <select
                  className="select"
                  value={form.status}
                  onChange={(event) =>
                    updateField("status", event.target.value)
                  }
                >
                  <option value="1">Active</option>
                  <option value="0">Inactive</option>
                </select>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : isEdit ? "Update User" : "Create User"}
            </button>
          </div>
        </form>
      </div>

      <ConfirmModal
        open={confirmOpen}
        title={isEdit ? "Confirm User Update" : "Confirm User Creation"}
        message={isEdit ? "Apply these user changes?" : "Create this new user?"}
        confirmLabel={isEdit ? "Update User" : "Create User"}
        loading={saving}
        onClose={() => setConfirmOpen(false)}
        onConfirm={confirmSave}
      />
    </div>
  );
}

function UserHistoryModal({ open, onClose, userId, userName, onHistoryError }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !userId) return;

    const loadHistory = async () => {
      setLoading(true);
      setError("");
      try {
        const { data } = await api.get(`/users/${userId}/history`, {
          params: { page: 1, page_size: 20 },
        });
        const sortedRows = [...(data.rows || [])].sort((a, b) => {
          const aTime = a?.created_at ? Date.parse(a.created_at) : 0;
          const bTime = b?.created_at ? Date.parse(b.created_at) : 0;
          return bTime - aTime;
        });
        setRows(sortedRows);
      } catch (err) {
        setRows([]);
        const message =
          err?.response?.data?.detail || "Unable to load user update history";
        setError(message);
        onHistoryError?.(message);
      } finally {
        setLoading(false);
      }
    };

    loadHistory();
  }, [open, userId]);

  if (!open) return null;

  const actionLabel = (action) => {
    const map = {
      user_created: "User Created",
      user_updated: "Profile Updated",
      user_activated: "Activated",
      user_deactivated: "Deactivated",
      user_status_updated: "Status Updated",
      access_request_raised: "Access Request Raised",
      sso_onboarded_inactive: "SSO Onboarded (Inactive)",
    };
    return map[action] || String(action || "-").replaceAll("_", " ");
  };

  return (
    <div
      className="modal-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal"
        style={{ maxWidth: 780 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-history-modal-title"
      >
        <div className="modal-header">
          <h2 className="modal-title" id="user-history-modal-title">
            Update History - {userName || "User"}
          </h2>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div
            className="table-wrap"
            style={{ border: "1px solid var(--line)", marginTop: 8 }}
          >
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Action</th>
                  <th>Changed By</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={4}>
                      <div className="spinner-wrap">
                        <div className="spinner" />
                      </div>
                    </td>
                  </tr>
                ) : null}
                {!loading && rows.length === 0 ? (
                  <tr>
                    <td colSpan={4}>
                      <div
                        className="empty-state"
                        style={{ padding: "14px 0" }}
                      >
                        <p className="empty-title" style={{ fontSize: 13 }}>
                          No update history found
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : null}
                {!loading
                  ? rows.map((row) => (
                      <tr key={row.id}>
                        <td>
                          {row.created_at
                            ? `${formatDateTime(row.created_at)} (${DISPLAY_TIMEZONE_LABEL})`
                            : "-"}
                        </td>
                        <td>{actionLabel(row.action)}</td>
                        <td>{row.created_by_display || "System"}</td>
                        <td>{row.details || "-"}</td>
                      </tr>
                    ))
                  : null}
              </tbody>
            </table>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default function UserAccessPage() {
  const { user } = useAuth();
  const { notifyError, notifySuccess } = useNotification();
  const isAdmin = canManageUsers(user);

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalItems, setTotalItems] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [historyUser, setHistoryUser] = useState(null);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setPage(1);
      setSearchQuery(search.trim());
    }, 300);
    return () => window.clearTimeout(handle);
  }, [search]);

  const load = useCallback(
    async (
      targetPage = page,
      targetPageSize = pageSize,
      targetSearch = searchQuery,
      targetRole = roleFilter,
      targetStatus = statusFilter,
    ) => {
      setLoading(true);
      try {
        const { data } = await api.get("/users", {
          params: {
            page: targetPage,
            page_size: targetPageSize,
            search: targetSearch,
            role: targetRole,
            status: targetStatus,
          },
        });
        setRows(data.data || []);
        setTotalItems(Number(data?.pagination?.total || 0));
      } catch (err) {
        notifyError(err?.response?.data?.detail || "Unable to load users");
        setRows([]);
        setTotalItems(0);
      } finally {
        setLoading(false);
      }
    },
    [notifyError, page, pageSize, roleFilter, searchQuery, statusFilter],
  );

  useEffect(() => {
    load(page, pageSize, searchQuery, roleFilter, statusFilter);
  }, [load, page, pageSize, roleFilter, searchQuery, statusFilter]);

  useEffect(() => {
    setPage(1);
  }, [roleFilter, statusFilter]);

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

  const openCreate = () => {
    setEditId(null);
    setEditForm(null);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditId(row.id);
    setEditForm({
      token_id: row.token_id || "",
      name: row.name || "",
      email: row.email || "",
      role: resolveRole(row),
      status: String(row.status || "1"),
    });
    setModalOpen(true);
  };

  const colSpan = isAdmin ? 7 : 6;

  return (
    <div className="portal-page-shell users-page-shell">
      <div className="" />

      <div className="page-header">
        <div>
          <h1 className="page-title">User Management</h1>
          <p className="page-subtitle">
            Create, update, and manage user roles and account access
            {!loading ? (
              <>
                {" "}
                - <strong>{totalItems}</strong> users
              </>
            ) : null}
          </p>
        </div>
        {isAdmin ? (
          <button className="btn btn-primary" onClick={openCreate}>
            <UserPlus size={15} />
            Add User
          </button>
        ) : null}
      </div>

      <div className="panel" style={{ padding: 0, overflow: "hidden" }}>
        <div
          className="toolbar users-toolbar-grid"
          style={{
            padding: "14px 16px",
            borderBottom: "1px solid var(--line)",
            display: "grid",
            gridTemplateColumns: "1fr auto auto",
            gap: 16,
          }}
        >
          <div>
            <label
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "var(--ink)",
                display: "block",
                marginBottom: 6,
              }}
            >
              Search
            </label>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                position: "relative",
              }}
            >
              <Search
                size={14}
                style={{
                  position: "absolute",
                  left: 10,
                  color: "var(--muted)",
                }}
              />
              <input
                className="input search-input"
                placeholder="Search name, email, token ID..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                style={{ paddingLeft: 34 }}
              />
            </div>
          </div>
          <div>
            <label
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "var(--ink)",
                display: "block",
                marginBottom: 6,
              }}
            >
              Role
            </label>
            <select
              className="filter-select"
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
            >
              <option value="all">All Roles</option>
              <option value="admin">Admin</option>
              <option value="team_lead">Team Lead</option>
              <option value="compliance_manager">Compliance Manager</option>
              <option value="user">User</option>
            </select>
          </div>
          <div>
            <label
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "var(--ink)",
                display: "block",
                marginBottom: 6,
              }}
            >
              Status
            </label>
            <select
              className="filter-select"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        <div className="table-wrap" style={{ border: "none", borderRadius: 0 }}>
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Token ID</th>
                <th>Role</th>
                <th>Status</th>
                <th>Access Request</th>
                {isAdmin ? <th style={{ width: 130 }}>Actions</th> : null}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={colSpan}>
                    <div className="spinner-wrap">
                      <div className="spinner" />
                    </div>
                  </td>
                </tr>
              ) : null}
              {!loading && rows.length === 0 ? (
                <tr>
                  <td colSpan={colSpan}>
                    <div className="empty-state">
                      <Users size={36} className="empty-icon" />
                      <p className="empty-title">No users found</p>
                      <p className="empty-desc">
                        Try adjusting your search or filters
                      </p>
                    </div>
                  </td>
                </tr>
              ) : null}
              {!loading
                ? rows.map((row) => {
                    const { label, cls } = getRoleBadge(row);
                    const statusValue = String(row.status || "0");
                    const isActive = statusValue === "1";
                    const accessRequested = Boolean(row.access_requested);
                    const statusLabel = isActive ? "Active" : "Inactive";
                    const statusBadgeClass = isActive
                      ? "badge-green"
                      : "badge-gray";
                    return (
                      <tr key={row.id}>
                        <td>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                            }}
                          >
                            <div
                              className="avatar-circle sm"
                              style={{ flexShrink: 0 }}
                            >
                              {getInitials(row.name)}
                            </div>
                            <span style={{ fontWeight: 600 }}>{row.name}</span>
                          </div>
                        </td>
                        <td>
                          <span className="muted">{row.email}</span>
                        </td>
                        <td>
                          <code
                            style={{
                              fontSize: 12,
                              background: "var(--panel-2)",
                              padding: "2px 6px",
                              borderRadius: 4,
                              border: "1px solid var(--line)",
                              fontFamily: "monospace",
                            }}
                          >
                            {row.token_id}
                          </code>
                        </td>
                        <td>
                          <span className={cls}>{label}</span>
                        </td>
                        <td>
                          <span className={`badge ${statusBadgeClass}`}>
                            {statusLabel}
                          </span>
                        </td>
                        <td>
                          {accessRequested ? (
                            <span className="badge badge-blue">Requested</span>
                          ) : (
                            <span className="muted">-</span>
                          )}
                        </td>
                        {isAdmin ? (
                          <td>
                            <div style={{ display: "flex", gap: 5 }}>
                              <button
                                className="btn btn-outline btn-sm btn-icon"
                                onClick={() =>
                                  setHistoryUser({ id: row.id, name: row.name })
                                }
                                title="View update history"
                              >
                                <Eye size={13} />
                              </button>
                              <Link
                                className="btn btn-outline btn-sm btn-icon"
                                to={`/users/${row.id}/assigned-projects`}
                                title="Manage assigned namespaces"
                              >
                                <FolderTree size={13} />
                              </Link>
                              {row.role === ROLE_USER ? (
                                <Link
                                  className="btn btn-outline btn-sm btn-icon"
                                  to={`/users/${row.id}/assigned-inventory`}
                                  title="Manage assigned application inventory"
                                >
                                  <AppWindow size={13} />
                                </Link>
                              ) : null}
                              {row.id !== user?.id ? (
                                <button
                                  className="btn btn-outline btn-sm btn-icon"
                                  onClick={() => openEdit(row)}
                                  title="Edit user"
                                >
                                  <Pencil size={13} />
                                </button>
                              ) : (
                                <span
                                  className="badge badge-gray"
                                  title="Current user cannot edit own account"
                                >
                                  Self
                                </span>
                              )}
                            </div>
                          </td>
                        ) : null}
                      </tr>
                    );
                  })
                : null}
            </tbody>
          </table>
        </div>

        {!loading && totalItems > 0 ? (
          <Pagination
            page={page}
            totalPages={totalPages}
            pageNumbers={pageNumbers}
            start={start}
            end={end}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            style={{ padding: "0 16px" }}
          />
        ) : null}
      </div>

      <UserModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editId={editId}
        initialForm={editForm || emptyForm}
        onSaveError={(message) => notifyError(message || "Unable to save user")}
        onSaved={async (message) => {
          notifySuccess(message || "Changes saved successfully.");
          await load(page, pageSize, searchQuery, roleFilter, statusFilter);
        }}
      />
      <UserHistoryModal
        open={Boolean(historyUser?.id)}
        onClose={() => setHistoryUser(null)}
        userId={historyUser?.id}
        userName={historyUser?.name}
        onHistoryError={(message) =>
          notifyError(message || "Unable to load user update history")
        }
      />
    </div>
  );
}
