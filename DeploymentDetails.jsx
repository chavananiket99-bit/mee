import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ChevronLeft, Download, ExternalLink, Eye, FileText, X } from "lucide-react";

import api, { downloadProtectedFile } from "../api/client";
import ConfirmModal from "../components/common/ConfirmModal";
import ProjectDeviations from "../components/deviations/ProjectDeviations";
import { useAuth } from "../contexts/AuthContext";
import { useNotification } from "../contexts/NotificationContext";
import { DISPLAY_TIMEZONE_LABEL, formatDate, formatDateTime } from "../utils/datetime";
import { getJenkinsJobUrl } from "../utils/jenkins";
import { canManageLicensePolicy } from "../utils/roles";

const reportSections = [
  { key: "checkov", label: "Checkov Reports" },
  { key: "prisma", label: "Prisma Reports" },
  { key: "checkmark", label: "Checkmarx Reports" },
  { key: "acunetix", label: "Acunetix Reports" },
  { key: "license-audit", label: "License Reports" },
];

const thresholdFields = {
  critical_max: { label: "Critical", color: "#DC2626", bg: "#FEE2E2" },
  high_max: { label: "High", color: "#D97706", bg: "#FEF3C7" },
  medium_max: { label: "Medium", color: "#2563EB", bg: "#DBEAFE" },
  low_max: { label: "Low", color: "#64748B", bg: "#F1F5F9" },
  information_max: { label: "Information", color: "#0F766E", bg: "#CCFBF1" },
  deviation_till_date: { label: "Deviation Till Date", color: "#334155", bg: "#E2E8F0" },
};
const jobScopedThresholdTools = new Set(["checkmark", "prisma", "acunetix"]);

function normalizeBitbucketRepoUrl(url) {
  if (!url) return "";
  const trimmed = String(url).trim().replace(/\/+$/, "");
  return trimmed.endsWith(".git") ? trimmed.slice(0, -4) : trimmed;
}

function getBitbucketCommitUrl(bitbucketUrl, commitId) {
  const repoUrl = normalizeBitbucketRepoUrl(bitbucketUrl);
  if (!repoUrl || !commitId) return "";
  return `${repoUrl}/commits/${encodeURIComponent(commitId)}`;
}

function getReportDisplayName(toolKey, fileName) {
  const name = String(fileName || "").trim();
  if (!name) return "-";

  // Checkov/Prisma downloads are generated as PDF, so present PDF-friendly names in UI.
  if (toolKey === "checkov" || toolKey === "prisma") {
    if (name.toLowerCase().endsWith(".pdf")) return name;
    const base = name.replace(/\.[^.]+$/, "");
    return `${base}.pdf`;
  }

  return name;
}

function toToggleBool(value, defaultValue = false) {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  const raw = String(value ?? "").trim().toLowerCase();
  if (!raw) return defaultValue;
  if (["true", "1", "on", "enabled", "yes"].includes(raw)) return true;
  if (["false", "0", "off", "disabled", "no"].includes(raw)) return false;
  return defaultValue;
}

function formatChangedBy(name, email) {
  const safeName = String(name || "").trim();
  const safeEmail = String(email || "").trim();
  if (safeName && safeEmail) return `${safeName} (${safeEmail})`;
  if (safeName) return safeName;
  if (safeEmail) return safeEmail;
  return "-";
}

function normalizeDetailsPayload(data) {
  if (!data) return null;
  return {
    ...data,
    contacts: data?.contacts || {},
    assigned_users: Array.isArray(data?.assigned_users) ? data.assigned_users : [],
    job: {
      ...(data.job || {}),
      uat_tollgate_enabled: toToggleBool(data?.job?.uat_tollgate_enabled, false),
      prod_tollgate_enabled: toToggleBool(data?.job?.prod_tollgate_enabled, false),
    },
  };
}

function flattenAssignedUsers(assignedUsers) {
  const rows = Array.isArray(assignedUsers) ? assignedUsers : [];
  return rows
    .map((item) => {
      const name = String(item?.name || "").trim();
      const email = String(item?.email || "").trim();
      if (name && email) return `${name} (${email})`;
      if (name) return name;
      if (email) return email;
      return "";
    })
    .filter(Boolean);
}

function extractApiErrorMessage(error, fallbackMessage) {
  const payload = error?.response?.data;
  const detail = payload?.detail;
  if (typeof detail === "string" && detail.trim()) return detail.trim();
  if (Array.isArray(detail) && detail.length) {
    const first = detail[0];
    if (typeof first === "string" && first.trim()) return first.trim();
    if (first && typeof first === "object" && typeof first.msg === "string" && first.msg.trim()) return first.msg.trim();
  }
  if (detail && typeof detail === "object" && typeof detail.message === "string" && detail.message.trim()) return detail.message.trim();
  if (typeof payload?.message === "string" && payload.message.trim()) return payload.message.trim();
  if (typeof error?.message === "string" && error.message.trim()) return error.message.trim();
  return fallbackMessage;
}

export default function DeploymentDetailsPage() {
  const { user } = useAuth();
  const { notifyError, notifySuccess } = useNotification();
  const canEditTollgate = canManageLicensePolicy(user);
  const { id } = useParams();
  const [details, setDetails] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [downloading, setDownloading] = useState("");
  const [toggling, setToggling] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyEnv, setHistoryEnv] = useState("uat");
  const [historyRows, setHistoryRows] = useState([]);
  const [historyError, setHistoryError] = useState("");
  const [permissionOpen, setPermissionOpen] = useState(false);
  const [toggleConfirmOpen, setToggleConfirmOpen] = useState(false);
  const [pendingToggle, setPendingToggle] = useState({ target: "", enabled: true });
  const [thresholdTool, setThresholdTool] = useState(null);
  const [thresholdHistory, setThresholdHistory] = useState({ rows: [], loading: false, error: "" });

  useEffect(() => {
    if (!thresholdTool || thresholdTool.jobId !== id) return;
    const controller = new AbortController();
    const load = async () => {
      try {
        const { data } = await api.get(`/deployments/${id}/threshold-history/${thresholdTool.key}`, {
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setThresholdHistory({
            rows: Array.isArray(data?.history) ? data.history.slice(0, 5) : [],
            loading: false,
            error: "",
          });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setThresholdHistory({ rows: [], loading: false, error: extractApiErrorMessage(error, "Unable to load threshold history") });
        }
      }
    };
    load();
    return () => controller.abort();
  }, [id, thresholdTool]);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await api.get(`/deployments/${id}`);
        setDetails(normalizeDetailsPayload(data));
      } catch (_err) {
        const message = "Unable to load deployment details";
        setLoadError(message);
        notifyError(message);
      }
    };
    load();
  }, [id, notifyError]);

  if (loadError) {
    return (
      <div>
        <div className="page-header">
          <Link to="/deployments" className="btn btn-outline btn-sm">
            <ChevronLeft size={13} /> Back
          </Link>
        </div>
        <div className="panel" style={{ padding: 16, color: "var(--danger)" }}>{loadError}</div>
      </div>
    );
  }

  if (!details) {
    return (
      <div>
        <div className="page-header">
          <Link to="/deployments" className="btn btn-outline btn-sm">
            <ChevronLeft size={13} /> Back
          </Link>
        </div>
        <div className="panel">
          <div className="spinner-wrap"><div className="spinner" /></div>
        </div>
      </div>
    );
  }

  const { job, builds, latestReports } = details;
  const securityReports = reportSections.map((tool) => ({ ...tool, files: latestReports?.[tool.key] || [] }));
  const jenkinsJobUrl = getJenkinsJobUrl(job?.job_name);
  const assignedUsers = flattenAssignedUsers(details?.assigned_users);
  const thresholdHistoryJobScoped = thresholdTool
    ? jobScopedThresholdTools.has(thresholdTool.key)
    : false;

  const handleDownload = async (toolKey, fileName) => {
    const key = `${toolKey}:${fileName || "latest"}`;
    setDownloading(key);
    try {
      const query = fileName ? `?f=${encodeURIComponent(fileName)}` : "";
      await downloadProtectedFile(`/deployments/${id}/download/${toolKey}${query}`, fileName || `${toolKey}-report`);
    } catch (_err) {
      notifyError(extractApiErrorMessage(_err, "Unable to download report"));
    } finally {
      setDownloading("");
    }
  };

  const updateTollgateSetting = async (target, enabled) => {
    if (!details?.job?.id) return;

    if (!canEditTollgate) {
      setPermissionOpen(true);
      return;
    }

    const field = target === "uat" ? "uat_tollgate_enabled" : "prod_tollgate_enabled";
    const stateKey = target;

    setToggling(stateKey);
    try {
      const { data } = await api.put(`/deployments/${details.job.id}/tollgate-settings`, {
        [field]: Boolean(enabled),
      });

      setDetails((current) => {
        if (!current) return current;
        const nextUat = target === "uat" ? enabled : toToggleBool(current?.job?.uat_tollgate_enabled, false);
        const nextProd = target === "prod" ? enabled : toToggleBool(current?.job?.prod_tollgate_enabled, false);
        return {
          ...current,
          job: {
            ...current.job,
            uat_tollgate_validation: data?.uat_tollgate_validation,
            prod_tollgate_validation: data?.prod_tollgate_validation,
            uat_tollgate_enabled: toToggleBool(data?.uat_tollgate_enabled, nextUat),
            prod_tollgate_enabled: toToggleBool(data?.prod_tollgate_enabled, nextProd),
          },
        };
      });

      notifySuccess(`${target.toUpperCase()} tollgate is ${enabled ? "enabled" : "disabled"}.`);
    } catch (err) {
      if (err?.response?.status === 403) {
        setPermissionOpen(true);
      }
      notifyError(extractApiErrorMessage(err, "Unable to update tollgate setting"));
    } finally {
      setToggling("");
    }
  };

  const requestToggleChange = (target, enabled) => {
    if (!canEditTollgate) {
      setPermissionOpen(true);
      return;
    }
    setPendingToggle({ target, enabled: Boolean(enabled) });
    setToggleConfirmOpen(true);
  };

  const confirmToggleChange = async () => {
    if (!pendingToggle?.target) {
      setToggleConfirmOpen(false);
      return;
    }
    setToggleConfirmOpen(false);
    await updateTollgateSetting(pendingToggle.target, pendingToggle.enabled);
  };

  const openTollgateHistory = async (targetEnv) => {
    if (!details?.job?.id) return;

    setHistoryOpen(true);
    setHistoryEnv(targetEnv);
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const { data } = await api.get(`/deployments/${details.job.id}/tollgate-settings/history`, {
        params: { env: targetEnv, limit: 100 },
      });
      setHistoryRows(Array.isArray(data?.history) ? data.history : []);
    } catch (err) {
      if (err?.response?.status === 403) {
        setPermissionOpen(true);
      }
      const message = extractApiErrorMessage(err, "Unable to load tollgate history");
      setHistoryError(message);
      notifyError(message);
      setHistoryRows([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const renderBuildsSection = (env, label) => {
    const envBuilds = builds?.[env] || [];
    if (!envBuilds.length) {
      return (
        <section className="panel portal-section-panel deployment-detail-section">
          <h4 className="deployment-detail-section-title">{label}</h4>
          <div className="empty-state" style={{ padding: "24px 0" }}>
            <p className="empty-title" style={{ fontSize: 13 }}>No {env.toUpperCase()} builds found</p>
          </div>
        </section>
      );
    }

    return (
      <section className="panel portal-section-panel deployment-detail-section">
        <h4 className="deployment-detail-section-title">{label}</h4>
        <div className="table-wrap detail-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Jenkins Build</th>
                <th>Technology</th>
                <th>CPU Limit</th>
                <th>Memory Limit</th>
                <th>CPU Request</th>
                <th>Memory Request</th>
                <th>Min Replicas</th>
                <th>Max Replicas</th>
                <th>Last Commit</th>
                <th>Release Number</th>
                <th>Release Type</th>
                <th>Remarks</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {envBuilds.map((b) => (
                <tr key={b.id}>
                  <td>{b.jenkins_job_build_number || "-"}</td>
                  <td>{b.technology || "-"}</td>
                  <td>{b.resources_limits_cpu || "-"}</td>
                  <td>{b.resources_limits_memory || "-"}</td>
                  <td>{b.resources_requests_cpu || "-"}</td>
                  <td>{b.resources_requests_memory || "-"}</td>
                  <td>{b.autoscaling_minreplicas || "-"}</td>
                  <td>{b.autoscaling_maxreplicas || "-"}</td>
                  <td>
                    {b.bitbucket_commit_id ? (() => {
                      const commitId = String(b.bitbucket_commit_id);
                      const commitUrl = getBitbucketCommitUrl(job?.bitbucket_url, commitId);
                      if (!commitUrl) {
                        return commitId.slice(0, 7);
                      }
                      return (
                        <a
                          className="portal-commit-link"
                          href={commitUrl}
                          target="_blank"
                          rel="noreferrer"
                          title={commitId}
                        >
                          View Commit ({commitId.slice(0, 7)})
                        </a>
                      );
                    })() : "-"}
                  </td>
                  <td>{b.release_number || "-"}</td>
                  <td>{b.release_type || "-"}</td>
                  <td title={b.remark || ""}>{b.remark || "-"}</td>
                  <td>{formatDateTime(b.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  };

  return (
    <div className="portal-page-shell deployment-details-page">
      <div className="" />
      <section className="panel portal-section-panel deployment-title-band">
        <div className="deployment-title-band-inner">
          <div className="deployment-title-group">
            <span className="deployment-title-icon" />
            <div>
              <strong className="deployment-title-main">Deployment Details</strong>
              <p className="deployment-title-sub">View project details, build history, and security scan reports</p>
              <p className="deployment-title-sub">Project: {job?.project_name || "-"} | Job ID: #{job?.id || "-"}</p>
            </div>
          </div>
          <Link
            to="/deployments"
            className="btn btn-outline btn-sm deployment-back-btn"
            title="Back to Deployments"
            aria-label="Back to Deployments"
          >
            <ChevronLeft size={14} />
            <span>Back</span>
          </Link>
        </div>
      </section>

      <section className="panel portal-section-panel deployment-detail-section">
        <h3 className="deployment-detail-section-title">Project Details</h3>
        <div className="table-wrap">
          <table>
            <tbody>
              <tr>
                <th>Namespace Name</th>
                <td>{job?.project_name || "-"}</td>
              </tr>
              <tr>
                <th>Jenkins URL</th>
                <td>
                  {jenkinsJobUrl ? (
                    <a className="link-chip" href={jenkinsJobUrl} target="_blank" rel="noreferrer">
                      <ExternalLink size={11} />View Jenkins Job
                    </a>
                  ) : "-"}
                </td>
              </tr>
              <tr>
                <th>Jenkins Job Name</th>
                <td>{job?.job_name || "-"}</td>
              </tr>
              <tr>
                <th>Bitbucket URL</th>
                <td>
                  {job?.bitbucket_url ? (
                    <a className="link-chip" href={job.bitbucket_url} target="_blank" rel="noreferrer">
                      <ExternalLink size={11} />{job.bitbucket_url}
                    </a>
                  ) : "-"}
                </td>
              </tr>
              <tr>
                <th>Dev URL</th>
                <td>
                  {job?.project_dev_url ? (
                    <a className="link-chip" href={`https://${job.project_dev_url}`} target="_blank" rel="noreferrer">
                      <ExternalLink size={11} />{job.project_dev_url}
                    </a>
                  ) : "-"}
                </td>
              </tr>
              <tr>
                <th>UAT URL</th>
                <td>
                  {job?.project_uat_url ? (
                    <a className="link-chip" href={`https://${job.project_uat_url}`} target="_blank" rel="noreferrer">
                      <ExternalLink size={11} />{job.project_uat_url}
                    </a>
                  ) : "-"}
                </td>
              </tr>
              <tr>
                <th>Prod URL</th>
                <td>
                  {job?.project_prod_url ? (
                    <a className="link-chip" href={`https://${job.project_prod_url}`} target="_blank" rel="noreferrer">
                      <ExternalLink size={11} />{job.project_prod_url}
                    </a>
                  ) : "-"}
                </td>
              </tr>
              <tr>
                <th>UAT Toll Validation</th>
                <td>
                  <div className="tollgate-toggle-wrap">
                    <button
                      type="button"
                      className={`tollgate-toggle ${toToggleBool(job?.uat_tollgate_enabled, false) ? "on" : "off"}`}
                      role="switch"
                      aria-checked={toToggleBool(job?.uat_tollgate_enabled, false)}
                      onClick={() => requestToggleChange("uat", !toToggleBool(job?.uat_tollgate_enabled, false))}
                      disabled={toggling === "uat"}
                      title={canEditTollgate ? "Toggle UAT tollgate" : "No permission to update tollgate"}
                    >
                      <span className="tollgate-toggle-knob" />
                    </button>
                    <span className={`badge ${toToggleBool(job?.uat_tollgate_enabled, false) ? "badge-green" : "badge-red"}`}>
                      {toToggleBool(job?.uat_tollgate_enabled, false) ? "ON" : "OFF"}
                    </span>
                    {canEditTollgate ? (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm tollgate-history-btn"
                        onClick={() => openTollgateHistory("uat")}
                        title="View UAT tollgate history"
                      >
                        <Eye size={12} />
                      </button>
                    ) : null}
                    {toggling === "uat" ? <small className="tollgate-toggle-saving">Saving...</small> : null}
                  </div>
                </td>
              </tr>
              <tr>
                <th>Prod Toll Validation</th>
                <td>
                  <div className="tollgate-toggle-wrap">
                    <button
                      type="button"
                      className={`tollgate-toggle ${toToggleBool(job?.prod_tollgate_enabled, false) ? "on" : "off"}`}
                      role="switch"
                      aria-checked={toToggleBool(job?.prod_tollgate_enabled, false)}
                      onClick={() => requestToggleChange("prod", !toToggleBool(job?.prod_tollgate_enabled, false))}
                      disabled={toggling === "prod"}
                      title={canEditTollgate ? "Toggle PROD tollgate" : "No permission to update tollgate"}
                    >
                      <span className="tollgate-toggle-knob" />
                    </button>
                    <span className={`badge ${toToggleBool(job?.prod_tollgate_enabled, false) ? "badge-green" : "badge-red"}`}>
                      {toToggleBool(job?.prod_tollgate_enabled, false) ? "ON" : "OFF"}
                    </span>
                    {canEditTollgate ? (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm tollgate-history-btn"
                        onClick={() => openTollgateHistory("prod")}
                        title="View PROD tollgate history"
                      >
                        <Eye size={12} />
                      </button>
                    ) : null}
                    {toggling === "prod" ? <small className="tollgate-toggle-saving">Saving...</small> : null}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <ProjectDeviations key={id} jobId={id} />

      <section className="panel portal-section-panel deployment-detail-section">
        <h4 className="deployment-detail-section-title">Security Scan Reports (Last 5)</h4>
        <div className="deployment-report-grid">
          {securityReports.map((tool) => (
            <article className="deployment-report-card" key={tool.key}>
              <header className="deployment-report-card-head" style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <span>{tool.label}</span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ marginLeft: "auto" }}
                  title={`View ${tool.label.replace(/ Reports$/, "")} threshold history`}
                  aria-label={`View ${tool.label.replace(/ Reports$/, "")} threshold history`}
                  onClick={() => {
                    setThresholdHistory({ rows: [], loading: true, error: "" });
                    setThresholdTool({ ...tool, jobId: id });
                  }}
                >
                  <Eye size={13} />
                </button>
              </header>
              {tool.files.length ? (
                <ul className="deployment-report-list">
                  {tool.files.map((file) => (
                    <li key={file.name} className="deployment-report-list-item">
                      <div className="deployment-report-file-meta">
                        <span><FileText size={13} /> {formatDateTime(file.created_at)}</span>
                        <small>{getReportDisplayName(tool.key, file.name)}</small>
                      </div>
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => handleDownload(tool.key, file.name)}
                        disabled={downloading === `${tool.key}:${file.name}`}
                      >
                        <Download size={13} />
                        Download
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="empty-state" style={{ padding: "16px 0" }}>
                  <p className="empty-title" style={{ fontSize: 13 }}>No reports found</p>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="panel portal-section-panel deployment-detail-section">
        <h4 className="deployment-detail-section-title">Last 5 Builds per Environment</h4>
        {renderBuildsSection("prod", "Production Builds")}
        {renderBuildsSection("uat", "UAT Builds")}
        {renderBuildsSection("dev", "Dev Builds")}
      </section>

      <section className="panel portal-section-panel deployment-detail-section">
        <h4 className="deployment-detail-section-title">Assigned Users</h4>
        {assignedUsers.length ? (
          <div className="table-wrap">
            <table>
              <tbody>
                {assignedUsers.map((userLabel) => (
                  <tr key={userLabel}>
                    <td>{userLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state" style={{ padding: "16px 0" }}>
            <p className="empty-title" style={{ fontSize: 13 }}>No assigned users</p>
          </div>
        )}
      </section>

      {thresholdTool?.jobId === id ? (
        <div className="modal-overlay" onClick={(event) => {
          if (event.target === event.currentTarget) setThresholdTool(null);
        }}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="threshold-history-title" style={{ maxWidth: 920, width: "92vw" }}>
            <div className="modal-header">
              <h2 className="modal-title" id="threshold-history-title">
                Threshold History - {thresholdTool.label.replace(/ Reports$/, "")} (Last 5)
              </h2>
              <button type="button" className="modal-close" onClick={() => setThresholdTool(null)} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" aria-busy={thresholdHistory.loading}>
              {thresholdHistory.loading ? (
                <div className="spinner-wrap" role="status" aria-label="Loading threshold history"><div className="spinner" /></div>
              ) : thresholdHistory.error ? (
                <div role="alert" style={{ color: "var(--danger)" }}>
                  <p>{thresholdHistory.error}</p>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => {
                    setThresholdHistory({ rows: [], loading: true, error: "" });
                    setThresholdTool({ ...thresholdTool });
                  }}>Retry</button>
                </div>
              ) : (
                <div className="table-wrap detail-table-wrap">
                  <table style={{ minWidth: thresholdHistoryJobScoped ? 980 : 760 }}>
                    <thead>
                      <tr>
                        {thresholdHistoryJobScoped ? <th>Project Name</th> : null}
                        <th>When ({DISPLAY_TIMEZONE_LABEL})</th>
                        <th>Who (Changed By)</th>
                        {thresholdHistoryJobScoped ? <th>Remark</th> : null}
                        {thresholdHistoryJobScoped ? <th>Deviation Till Date</th> : null}
                        <th>What Changed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {thresholdHistory.rows.length ? thresholdHistory.rows.map((entry) => (
                        <tr key={entry.id}>
                          {thresholdHistoryJobScoped ? <td>{entry.project_name || "-"}</td> : null}
                          <td>{formatDateTime(entry.created_at)}</td>
                          <td>{entry.updated_by || "-"}</td>
                          {thresholdHistoryJobScoped ? <td style={{ whiteSpace: "normal", overflowWrap: "anywhere" }}>{entry.remark || "-"}</td> : null}
                          {thresholdHistoryJobScoped ? <td>{formatDate(entry.deviation_till_date)}</td> : null}
                          <td>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                              {String(entry.change_summary || "").split(",").map((part) => part.trim()).filter(Boolean).map((part, index) => {
                                const [field, change] = part.split(":");
                                const style = thresholdFields[field] || { label: field, color: "#334155", bg: "#E2E8F0" };
                                return (
                                  <span key={`${field}-${index}`} style={{ display: "inline-flex", flexWrap: "wrap", gap: 6, fontSize: 11, fontWeight: 700, borderRadius: 9999, padding: "3px 8px", color: style.color, background: style.bg, border: `1px solid ${style.color}33` }}>
                                    <span>{style.label}</span>
                                    <span>{field === "deviation_till_date" ? (change || "").replace(/\b\d{4}-\d{2}-\d{2}\b/g, (value) => formatDate(value)) : change || ""}</span>
                                  </span>
                                );
                              })}
                              {!String(entry.change_summary || "").trim() ? "-" : null}
                            </div>
                          </td>
                        </tr>
                      )) : (
                        <tr><td colSpan={thresholdHistoryJobScoped ? 6 : 3} style={{ textAlign: "center", color: "var(--muted)" }}>No threshold changes recorded yet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setThresholdTool(null)}>Close</button>
            </div>
          </div>
        </div>
      ) : null}

      {historyOpen ? (
        <div className="modal-overlay" onClick={(event) => {
          if (event.target === event.currentTarget) setHistoryOpen(false);
        }}>
          <div className="modal" role="dialog" aria-modal="true" style={{ maxWidth: 760 }}>
            <div className="modal-header">
              <h2 className="modal-title">{historyEnv.toUpperCase()} Tollgate Toggle History</h2>
              <button className="modal-close" onClick={() => setHistoryOpen(false)} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              {historyLoading ? (
                <div className="spinner-wrap"><div className="spinner" /></div>
              ) : historyRows.length ? (
                <div className="table-wrap detail-table-wrap tollgate-history-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>When</th>
                        <th>Changed By</th>
                        <th>What Changed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {historyRows.map((row) => (
                        <tr key={row.id}>
                          <td>{formatDateTime(row.created_at)}</td>
                          <td>{formatChangedBy(row.created_by_name, row.created_by_email)}</td>
                          <td>
                            {String(row.env || historyEnv).toUpperCase()} tollgate changed from {row.old_enabled ? "ON" : "OFF"} to {row.new_enabled ? "ON" : "OFF"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty-state" style={{ padding: "16px 0" }}>
                  <p className="empty-title" style={{ fontSize: 13 }}>No history found for this tollgate</p>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setHistoryOpen(false)}>Close</button>
            </div>
          </div>
        </div>
      ) : null}

      {permissionOpen ? (
        <div className="modal-overlay" onClick={(event) => {
          if (event.target === event.currentTarget) setPermissionOpen(false);
        }}>
          <div className="modal" role="alertdialog" aria-modal="true" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <h2 className="modal-title">Permission Required</h2>
              <button className="modal-close" onClick={() => setPermissionOpen(false)} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <p style={{ margin: 0, fontSize: 14, color: "var(--muted)", lineHeight: 1.6 }}>
                You don't have enough permission.
              </p>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-primary" onClick={() => setPermissionOpen(false)}>OK</button>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={toggleConfirmOpen}
        title="Confirm Tollgate Update"
        message={`${(pendingToggle.target || "").toUpperCase()} tollgate will be ${pendingToggle.enabled ? "enabled" : "disabled"}. Continue?`}
        confirmLabel="Confirm"
        loading={Boolean(toggling)}
        onClose={() => setToggleConfirmOpen(false)}
        onConfirm={confirmToggleChange}
      />
    </div>
  );
}
