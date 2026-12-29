import { useEffect, useMemo, useState } from "react";
import { Bell, Download, Eye, Plus, Search, X } from "lucide-react";

import api, { downloadProtectedFile } from "../api/client";
import ConfirmModal from "../components/common/ConfirmModal";
import Pagination from "../components/common/Pagination";
import { useAuth } from "../contexts/AuthContext";
import { useNotification } from "../contexts/NotificationContext";
import { DEFAULT_TABLE_PER_PAGE } from "../constants/pagination";
import { canManageDeploymentContacts } from "../utils/roles";
import { DISPLAY_TIMEZONE_LABEL, formatDateTime } from "../utils/datetime";

const emptyContacts = {
  developer: [{ name: "", email: "" }],
  tl: [{ name: "", email: "" }],
  manager: [{ name: "", email: "" }],
  client: [{ name: "", email: "" }],
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getFieldError(errors, role, index, field) {
  return errors[`${role}-${index}-${field}`] || "";
}

function validateContactsForm(form) {
  const errors = {};
  let hasAnyFilledData = false;
  let hasDeveloperData = false;
  let hasOtherRoleData = false;

  ["developer", "tl", "manager", "client"].forEach((role) => {
    (form[role] || []).forEach((row, index) => {
      const name = String(row?.name || "").trim();
      const email = String(row?.email || "").trim();
      const rowHasData = Boolean(name || email);

      if (!rowHasData) return;

      hasAnyFilledData = true;
      if (role === "developer") {
        hasDeveloperData = true;
      } else {
        hasOtherRoleData = true;
      }

      if (!name) {
        errors[`${role}-${index}-name`] =
          "Name is required when email is entered";
      } else if (name.length < 3) {
        errors[`${role}-${index}-name`] = "Name must be at least 3 characters";
      } else if (!/[A-Za-z]/.test(name)) {
        errors[`${role}-${index}-name`] = "Name cannot be only numbers";
      }

      if (!email) {
        errors[`${role}-${index}-email`] =
          "Email is required when name is entered";
      } else if (!emailRegex.test(email)) {
        errors[`${role}-${index}-email`] = "Enter a valid email format";
      }
    });
  });

  // Developer email cannot be blank if any other role has data
  if (hasOtherRoleData && !hasDeveloperData) {
    errors["developer-required"] =
      "Add at least one Developer contact before saving.";
  }

  return {
    errors,
    hasAnyFilledData,
    isValid: Object.keys(errors).length === 0,
  };
}

function normalizeContactsPayload(payload) {
  const normalizeRole = (rows) => {
    const list = Array.isArray(rows) ? rows : [];
    const cleaned = list
      .map((item) => ({
        name: String(item?.name || "").trim(),
        email: String(item?.email || "").trim(),
      }))
      .filter((item) => item.name || item.email);
    return cleaned.length ? cleaned : [{ name: "", email: "" }];
  };

  const contacts = payload?.contacts || {};
  return {
    developer: normalizeRole(contacts.developer),
    tl: normalizeRole(contacts.tl),
    manager: normalizeRole(contacts.manager),
    client: normalizeRole(contacts.client),
  };
}

function canonicalizeContacts(form) {
  const normalizeRole = (rows) => {
    const list = Array.isArray(rows) ? rows : [];
    return list
      .map((item) => ({
        name: String(item?.name || "").trim(),
        email: String(item?.email || "").trim(),
      }))
      .filter((item) => item.name || item.email);
  };

  return {
    developer: normalizeRole(form?.developer),
    tl: normalizeRole(form?.tl),
    manager: normalizeRole(form?.manager),
    client: normalizeRole(form?.client),
  };
}

export default function DeploymentsPage() {
  const { user } = useAuth();
  const { notifyError, notifySuccess } = useNotification();
  const canEditContacts = canManageDeploymentContacts(user);

  const [rows, setRows] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_TABLE_PER_PAGE);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [uatTollgateFilter, setUatTollgateFilter] = useState("all");
  const [prodTollgateFilter, setProdTollgateFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [onboardModalOpen, setOnboardModalOpen] = useState(false);

  const [contactsModalOpen, setContactsModalOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState(null);
  const [contactsForm, setContactsForm] = useState(emptyContacts);
  const [initialContactsForm, setInitialContactsForm] = useState(emptyContacts);
  const [contactsLoading, setContactsLoading] = useState(false);
  const [contactsSaving, setContactsSaving] = useState(false);
  const [contactsError, setContactsError] = useState("");
  const [contactsFieldErrors, setContactsFieldErrors] = useState({});
  const [saveConfirmOpen, setSaveConfirmOpen] = useState(false);
  const [contactsHistoryOpen, setContactsHistoryOpen] = useState(false);
  const [contactsHistoryLoading, setContactsHistoryLoading] = useState(false);
  const [contactsHistoryRows, setContactsHistoryRows] = useState([]);
  const [contactsHistoryError, setContactsHistoryError] = useState("");
  const [highlightedNotifyProjectId, setHighlightedNotifyProjectId] =
    useState(null);

  const roleTitles = useMemo(
    () => ({
      developer: "Developer Email IDs",
      tl: "TL Email IDs",
      manager: "Manager Email IDs",
      client: "Client Email IDs",
    }),
    [],
  );

  const hasContactsChanges = useMemo(() => {
    return (
      JSON.stringify(canonicalizeContacts(contactsForm)) !==
      JSON.stringify(canonicalizeContacts(initialContactsForm))
    );
  }, [contactsForm, initialContactsForm]);

  useEffect(() => {
    if (!onboardModalOpen) return undefined;

    const trigger = document.activeElement;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setOnboardModalOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      trigger?.focus();
    };
  }, [onboardModalOpen]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 350);

    return () => window.clearTimeout(handle);
  }, [searchInput]);

  useEffect(() => {
    if (!highlightedNotifyProjectId) return undefined;
    const timer = window.setTimeout(() => {
      setHighlightedNotifyProjectId(null);
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [highlightedNotifyProjectId]);

  const loadDeployments = async (
    targetPage = page,
    targetSize = pageSize,
    targetSearch = searchQuery,
    targetUatTollgate = uatTollgateFilter,
    targetProdTollgate = prodTollgateFilter,
  ) => {
    setLoading(true);
    try {
      const { data } = await api.get("/deployments", {
        params: {
          page: targetPage,
          page_size: targetSize,
          search: targetSearch,
          uat_tollgate: targetUatTollgate,
          prod_tollgate: targetProdTollgate,
        },
      });

      setRows(data.data || []);
      setTotalItems(Number(data?.pagination?.total || 0));
    } catch (_err) {
      notifyError("Unable to load deployments");
      setRows([]);
      setTotalItems(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeployments(
      page,
      pageSize,
      searchQuery,
      uatTollgateFilter,
      prodTollgateFilter,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, searchQuery, uatTollgateFilter, prodTollgateFilter]);

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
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

  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);

  const openContactsModal = async (row) => {
    setSelectedProject({
      id: row.id,
      name: row.project_name || row.job_name || "",
    });
    setContactsError("");
    setContactsFieldErrors({});
    setSaveConfirmOpen(false);
    setContactsLoading(true);
    setContactsModalOpen(true);
    try {
      const { data } = await api.get(`/deployments/${row.id}/contacts`);
      const normalized = normalizeContactsPayload(data);
      setContactsForm(normalized);
      setInitialContactsForm(normalized);
    } catch (_err) {
      notifyError("Unable to load notification contacts");
      setContactsForm(emptyContacts);
      setInitialContactsForm(emptyContacts);
    } finally {
      setContactsLoading(false);
    }
  };

  const updateContactField = (role, index, field, value) => {
    setContactsForm((current) => {
      const next = {
        ...current,
        [role]: [...(current[role] || [])],
      };
      next[role][index] = {
        ...(next[role][index] || { name: "", email: "" }),
        [field]: value,
      };

      const validation = validateContactsForm(next);
      setContactsFieldErrors(validation.errors);
      return next;
    });
  };

  const addContactRow = (role) => {
    setContactsForm((current) => ({
      ...current,
      [role]: [...(current[role] || []), { name: "", email: "" }],
    }));
  };

  const removeContactRow = (role, index) => {
    setContactsForm((current) => {
      const roleRows = [...(current[role] || [])];
      roleRows.splice(index, 1);
      const next = {
        ...current,
        [role]: roleRows.length ? roleRows : [{ name: "", email: "" }],
      };
      const validation = validateContactsForm(next);
      setContactsFieldErrors(validation.errors);
      return next;
    });
  };

  const closeContactsModal = () => {
    setContactsModalOpen(false);
    setContactsError("");
    setContactsLoading(false);
    setContactsSaving(false);
    setSaveConfirmOpen(false);
    setContactsFieldErrors({});
    setSelectedProject(null);
    setContactsForm(emptyContacts);
    setInitialContactsForm(emptyContacts);
    setContactsHistoryOpen(false);
    setContactsHistoryRows([]);
    setContactsHistoryLoading(false);
    setContactsHistoryError("");
  };

  const formatChangedBy = (name, email) => {
    const safeName = String(name || "").trim();
    const safeEmail = String(email || "").trim();
    if (safeName && safeEmail) return `${safeName} (${safeEmail})`;
    if (safeName) return safeName;
    if (safeEmail) return safeEmail;
    return "System";
  };

  const openContactsHistory = async () => {
    if (!selectedProject?.id) return;
    setContactsHistoryOpen(true);
    setContactsHistoryLoading(true);
    setContactsHistoryError("");
    try {
      const { data } = await api.get(
        `/deployments/${selectedProject.id}/contacts/history`,
        {
          params: { limit: 100 },
        },
      );
      setContactsHistoryRows(Array.isArray(data?.history) ? data.history : []);
    } catch (err) {
      setContactsHistoryRows([]);
      const message =
        err?.response?.data?.detail || "Unable to load notification history";
      setContactsHistoryError(message);
      notifyError(message);
    } finally {
      setContactsHistoryLoading(false);
    }
  };

  const openSaveContactsConfirm = () => {
    if (!hasContactsChanges) {
      notifyError("No changes detected in notification contacts.");
      return;
    }

    const validation = validateContactsForm(contactsForm);
    setContactsFieldErrors(validation.errors);

    if (!validation.hasAnyFilledData) {
      notifyError("Please add at least one notification contact before saving");
      return;
    }

    if (!validation.isValid) {
      if (validation.errors["developer-required"]) {
        notifyError(validation.errors["developer-required"]);
        return;
      }
      notifyError("Fix the highlighted contact fields before saving");
      return;
    }

    setContactsError("");
    setSaveConfirmOpen(true);
  };

  const saveContacts = async () => {
    if (!selectedProject?.id) return;

    setContactsSaving(true);
    setContactsError("");

    const payload = {
      developer: (contactsForm.developer || []).filter(
        (item) => item.name || item.email,
      ),
      tl: (contactsForm.tl || []).filter((item) => item.name || item.email),
      manager: (contactsForm.manager || []).filter(
        (item) => item.name || item.email,
      ),
      client: (contactsForm.client || []).filter(
        (item) => item.name || item.email,
      ),
    };

    try {
      await api.put(`/deployments/${selectedProject.id}/contacts`, payload);
      const totalContacts = [
        payload.developer.length,
        payload.tl.length,
        payload.manager.length,
        payload.client.length,
      ].reduce((sum, count) => sum + Number(count || 0), 0);

      setRows((currentRows) =>
        currentRows.map((row) => {
          if (row.id !== selectedProject.id) return row;
          return {
            ...row,
            has_notification_contacts: totalContacts > 0,
            notification_contact_count: totalContacts,
          };
        }),
      );
      setHighlightedNotifyProjectId(selectedProject.id);
      setSaveConfirmOpen(false);
      closeContactsModal();
      notifySuccess("Notification contacts saved successfully.");
    } catch (err) {
      const message =
        err?.response?.data?.detail || "Unable to save notification contacts";
      setContactsError(message);
      notifyError(message);
    } finally {
      setContactsSaving(false);
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const queryParts = [];
      if (searchQuery)
        queryParts.push(`search=${encodeURIComponent(searchQuery)}`);
      if (uatTollgateFilter)
        queryParts.push(
          `uat_tollgate=${encodeURIComponent(uatTollgateFilter)}`,
        );
      if (prodTollgateFilter)
        queryParts.push(
          `prod_tollgate=${encodeURIComponent(prodTollgateFilter)}`,
        );
      const query = queryParts.length ? `?${queryParts.join("&")}` : "";
      await downloadProtectedFile(
        `/deployments/export/csv${query}`,
        "deployments.csv",
      );
    } catch (_err) {
      notifyError("Unable to export CSV");
    } finally {
      setExporting(false);
    }
  };

  const resetFilters = () => {
    setSearchInput("");
    setSearchQuery("");
    setUatTollgateFilter("all");
    setProdTollgateFilter("all");
    setPage(1);
  };

  return (
    <div className="portal-page-shell deployment-details-page">
      <section className="panel portal-section-panel deployment-title-band deployment-list-title-band">
        <div className="deployment-title-band-inner">
          <div className="deployment-title-group">
            {/* <span className="deployment-title-icon" /> */}
            <div>
              <span className="deployment-title-main">
                Deployment Management
              </span>
              <p className="deployment-title-sub">
                Manage release deployments, build history, and environment URLs
                across Dev, UAT, and Prod
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary deployment-onboard-btn"
            onClick={() => setOnboardModalOpen(true)}
          >
            <Plus size={16} aria-hidden="true" />
            On-board new project
          </button>
        </div>
      </section>

      <section
        className="panel portal-section-panel deployment-detail-section"
        style={{ marginTop: 16 }}
      >
        <div
          className="responsive-filter-row"
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            alignItems: "center",
            marginBottom: 12,
            flexWrap: "wrap",
          }}
        >
          <div
            className="responsive-search-block"
            style={{ minWidth: 280, flex: "1 1 280px", maxWidth: 420 }}
          >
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
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search job name, project name, URLs"
                style={{
                  paddingLeft: 34,
                  paddingRight: searchInput ? 34 : undefined,
                }}
              />
              {searchInput ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  className="btn btn-ghost btn-icon"
                  onClick={() => {
                    setSearchInput("");
                    setSearchQuery("");
                    setPage(1);
                  }}
                  style={{ position: "absolute", right: 6, padding: 4 }}
                >
                  <X size={14} />
                </button>
              ) : null}
            </div>
          </div>
          <div style={{ minWidth: 170, flex: "0 0 170px" }}>
            <label
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "var(--ink)",
                display: "block",
                marginBottom: 6,
              }}
            >
              UAT Tollgate
            </label>
            <select
              className="input"
              value={uatTollgateFilter}
              onChange={(event) => {
                setUatTollgateFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All</option>
              <option value="enabled">Enabled</option>
              <option value="disabled">Disabled</option>
            </select>
          </div>
          <div style={{ minWidth: 170, flex: "0 0 170px" }}>
            <label
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "var(--ink)",
                display: "block",
                marginBottom: 6,
              }}
            >
              Prod Tollgate
            </label>
            <select
              className="input"
              value={prodTollgateFilter}
              onChange={(event) => {
                setProdTollgateFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All</option>
              <option value="enabled">Enabled</option>
              <option value="disabled">Disabled</option>
            </select>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <div style={{ fontSize: 13, color: "var(--muted)" }}>
              Total Rows: <strong>{totalItems}</strong>
            </div>
            <button
              type="button"
              className="btn btn-outline"
              onClick={resetFilters}
              disabled={
                loading ||
                (!searchInput &&
                  uatTollgateFilter === "all" &&
                  prodTollgateFilter === "all")
              }
            >
              Reset Filters
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={exportCsv}
              disabled={exporting || loading}
              data-tip={exporting ? "Exporting..." : "Export CSV"}
              aria-label={exporting ? "Exporting..." : "Export CSV"}
            >
              <Download size={17} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="table-wrap detail-table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Jenkins Job Name</th>
                <th>Namespace Name</th>
                <th>Dev URL</th>
                <th>UAT URL</th>
                <th>Prod URL</th>
                <th>Assigned</th>
                <th>Updated At ({DISPLAY_TIMEZONE_LABEL})</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9}>
                    <div className="spinner-wrap">
                      <div className="spinner" />
                    </div>
                  </td>
                </tr>
              ) : rows.length ? (
                rows.map((row, index) => (
                  <tr key={row.id}>
                    <td>{(page - 1) * pageSize + index + 1}</td>
                    <td>{row.job_name || "-"}</td>
                    <td>{row.project_name || "-"}</td>
                    <td>
                      {row.project_dev_url ? (
                        <a
                          href={`https://${row.project_dev_url}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          https://{row.project_dev_url}
                        </a>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td>
                      {row.project_uat_url ? (
                        <a
                          href={`https://${row.project_uat_url}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          https://{row.project_uat_url}
                        </a>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td>
                      {row.project_prod_url ? (
                        <a
                          href={`https://${row.project_prod_url}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          https://{row.project_prod_url}
                        </a>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td
                      className={
                        highlightedNotifyProjectId === row.id
                          ? "deployment-notify-cell-updated"
                          : undefined
                      }
                    >
                      {row.has_assignee ? (
                        <span className="deployment-notify-pill ok">Yes</span>
                      ) : (
                        <span className="deployment-notify-pill pending">
                          No
                        </span>
                      )}
                    </td>
                    <td>
                      {formatDateTime(row.latest_build_updated_at, {
                        fallback: "WIP",
                      })}
                    </td>
                    <td>
                      <div className="deployment-list-actions">
                        <a
                          href={`/devsecops/deployments/${row.id}`}
                          className="btn btn-primary btn-sm deployment-list-action-view"
                          data-tip="View Details"
                          aria-label="View deployment details"
                        >
                          <Eye size={17} aria-hidden="true" />
                        </a>
                        {canEditContacts ? (
                          <button
                            type="button"
                            className={`btn btn-outline btn-sm deployment-list-action-edit ${row.has_notification_contacts ? "deployment-list-action-notify" : "deployment-list-action-configure"}`}
                            onClick={() => openContactsModal(row)}
                            data-tip={
                              row.has_notification_contacts
                                ? "Edit Notify"
                                : "Configure Notify"
                            }
                            aria-label={
                              row.has_notification_contacts
                                ? "Edit notification settings"
                                : "Configure notification settings"
                            }
                          >
                            <Bell size={17} aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={9}>
                    <div className="empty-state" style={{ padding: "18px 0" }}>
                      <p className="empty-title" style={{ fontSize: 13 }}>
                        No matching deployments found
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

      {onboardModalOpen ? (
        <div
          className="modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget)
              setOnboardModalOpen(false);
          }}
        >
          <div
            className="modal"
            style={{ maxWidth: 420 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="onboard-modal-title"
            aria-describedby="onboard-modal-message"
          >
            <div className="modal-header">
              <h2 className="modal-title" id="onboard-modal-title">
                On-board new project
              </h2>
              <button
                type="button"
                className="modal-close"
                onClick={() => setOnboardModalOpen(false)}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <p
                id="onboard-modal-message"
                style={{
                  margin: 0,
                  fontSize: 14,
                  color: "var(--muted)",
                  lineHeight: 1.6,
                }}
              >
                For new project onboarding, please contact the DevOps team:
                devops@mahindra.com.
              </p>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-primary"
                autoFocus
                onClick={() => setOnboardModalOpen(false)}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {contactsModalOpen ? (
        <div
          className="modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeContactsModal();
          }}
        >
          <div
            className="modal deployment-contact-modal"
            role="dialog"
            aria-modal="true"
          >
            <div className="modal-header">
              <h2 className="modal-title">
                Notification Emails -{" "}
                {selectedProject?.name ||
                  `Project #${selectedProject?.id || ""}`}
              </h2>
              <div className="deployment-contact-modal-actions">
                <button
                  type="button"
                  className="btn btn-outline btn-sm btn-icon"
                  onClick={openContactsHistory}
                  title="View notification update history"
                  aria-label="View notification update history"
                >
                  <Eye size={14} />
                </button>
                <button
                  className="modal-close"
                  onClick={closeContactsModal}
                  aria-label="Close"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="modal-body">
              {contactsLoading ? (
                <div className="spinner-wrap">
                  <div className="spinner" />
                </div>
              ) : (
                ["developer", "tl", "manager", "client"].map((role) => (
                  <section
                    key={role}
                    className="deployment-contact-role-block"
                    style={
                      role === "developer" &&
                      contactsFieldErrors["developer-required"]
                        ? {
                            border: "1px solid #fecaca",
                            borderRadius: "10px",
                            padding: "10px",
                            background: "#fef2f2",
                          }
                        : undefined
                    }
                  >
                    <div className="deployment-contact-role-head">
                      <h4>{roleTitles[role]}</h4>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm deployment-list-action-add"
                        onClick={() => addContactRow(role)}
                      >
                        <Plus size={14} /> Add
                      </button>
                    </div>

                    {role === "developer" &&
                    contactsFieldErrors["developer-required"] ? (
                      <div
                        className="field-error-text"
                        style={{ marginBottom: 8 }}
                      >
                        {contactsFieldErrors["developer-required"]}
                      </div>
                    ) : null}

                    {(contactsForm[role] || []).map((row, index) => (
                      <div
                        className="deployment-contact-row"
                        key={`${role}-${index}`}
                      >
                        <div>
                          <input
                            className="input"
                            placeholder="Name"
                            value={row.name || ""}
                            onChange={(event) =>
                              updateContactField(
                                role,
                                index,
                                "name",
                                event.target.value,
                              )
                            }
                          />
                          {getFieldError(
                            contactsFieldErrors,
                            role,
                            index,
                            "name",
                          ) ? (
                            <div className="field-error-text">
                              {getFieldError(
                                contactsFieldErrors,
                                role,
                                index,
                                "name",
                              )}
                            </div>
                          ) : null}
                        </div>
                        <div>
                          <input
                            className="input"
                            type="email"
                            placeholder="Email"
                            value={row.email || ""}
                            onChange={(event) =>
                              updateContactField(
                                role,
                                index,
                                "email",
                                event.target.value,
                              )
                            }
                          />
                          {getFieldError(
                            contactsFieldErrors,
                            role,
                            index,
                            "email",
                          ) ? (
                            <div className="field-error-text">
                              {getFieldError(
                                contactsFieldErrors,
                                role,
                                index,
                                "email",
                              )}
                            </div>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => removeContactRow(role, index)}
                          title="Remove row"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </section>
                ))
              )}
            </div>

            <div className="modal-footer">
              {!contactsLoading && !contactsSaving && !hasContactsChanges ? (
                <div
                  style={{
                    marginRight: "auto",
                    fontSize: 12,
                    color: "var(--muted)",
                    fontWeight: 500,
                  }}
                >
                  No changes yet.
                </div>
              ) : null}
              <button
                type="button"
                className="btn btn-outline"
                onClick={closeContactsModal}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={openSaveContactsConfirm}
                disabled={
                  contactsSaving || contactsLoading || !hasContactsChanges
                }
              >
                {contactsSaving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={saveConfirmOpen}
        title="Confirm Notify Contacts"
        message={`Save notification contacts for ${selectedProject?.name || "this project"}?`}
        confirmLabel="Confirm Save"
        loading={contactsSaving}
        onClose={() => setSaveConfirmOpen(false)}
        onConfirm={saveContacts}
      />

      {contactsHistoryOpen ? (
        <div
          className="modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget)
              setContactsHistoryOpen(false);
          }}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            style={{ maxWidth: 860 }}
          >
            <div className="modal-header">
              <h2 className="modal-title">
                Notify Contacts History - {selectedProject?.name || "Project"}
              </h2>
              <button
                className="modal-close"
                onClick={() => setContactsHistoryOpen(false)}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              {contactsHistoryLoading ? (
                <div className="spinner-wrap">
                  <div className="spinner" />
                </div>
              ) : contactsHistoryRows.length ? (
                <div className="table-wrap detail-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>When ({DISPLAY_TIMEZONE_LABEL})</th>
                        <th>Changed By</th>
                        <th>What</th>
                      </tr>
                    </thead>
                    <tbody>
                      {contactsHistoryRows.map((item) => (
                        <tr key={item.id}>
                          <td>{formatDateTime(item.created_at)}</td>
                          <td>
                            {formatChangedBy(
                              item.created_by_name,
                              item.created_by_email,
                            )}
                          </td>
                          <td>{item.what || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty-state" style={{ padding: "16px 0" }}>
                  <p className="empty-title" style={{ fontSize: 13 }}>
                    No notify history found
                  </p>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setContactsHistoryOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
