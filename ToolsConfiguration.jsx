import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ChevronRight,
  Download,
  Eye,
  History,
  Shield,
  SlidersHorizontal,
} from "lucide-react";
import Select from "react-select";

import api, { API_BASE_URL, downloadProtectedFile } from "../api/client";
import ConfirmModal from "../components/common/ConfirmModal";
import DeviationDetails from "../components/deviations/DeviationDetails";
import { useAuth } from "../contexts/AuthContext";
import { useNotification } from "../contexts/NotificationContext";
import { DISPLAY_TIMEZONE_LABEL, formatDate, formatDateTime } from "../utils/datetime";
import { getJenkinsJobUrl } from "../utils/jenkins";
import { canManageLicensePolicy, canManageUsers } from "../utils/roles";

const DEFAULT_THRESHOLD_FIELDS = [
  { key: "critical_max", label: "Critical", color: "#DC2626", bg: "#FEE2E2" },
  { key: "high_max", label: "High", color: "#D97706", bg: "#FEF3C7" },
  { key: "medium_max", label: "Medium", color: "#2563EB", bg: "#DBEAFE" },
  { key: "low_max", label: "Low", color: "#64748B", bg: "#F1F5F9" },
  { key: "information_max", label: "Information", color: "#0F766E", bg: "#CCFBF1" },
];

const CHECKMARK_THRESHOLD_FIELDS = [
  { key: "critical_max", label: "Critical", color: "#DC2626", bg: "#FEE2E2" },
  { key: "high_max", label: "High", color: "#D97706", bg: "#FEF3C7" },
  { key: "medium_max", label: "Medium", color: "#2563EB", bg: "#DBEAFE" },
  { key: "low_max", label: "Low", color: "#64748B", bg: "#F1F5F9" },
  { key: "information_max", label: "Information", color: "#0F766E", bg: "#CCFBF1" },
];

const TOOL_LABEL_BY_KEY = {
  checkmark: "Checkmark",
  licenseAudit: "License Audit",
  checkov: "Checkov",
  prisma: "Prisma Cloud",
  acunetix: "Acunetix",
};

const THRESHOLD_LABEL_BY_KEY = {
  critical_max: "Critical",
  high_max: "High",
  medium_max: "Medium",
  low_max: "Low",
  information_max: "Information",
  deviation_till_date: "Deviation Till Date",
};

const TOOLS = [
  {
    id: "checkmark",
    label: "Checkmarx",
    emoji: "🔍",
    description:
      "Static Application Security Testing (SAST) thresholds used for quality-gate comparison.",
    gate: "DEV -> UAT Gate",
    gateColor: "blue",
  },
  {
    id: "licenseAudit",
    label: "License Audit",
    emoji: "📋",
    description:
      "Open-source license compliance thresholds used during gate evaluation.",
    gate: "DEV -> UAT Gate",
    gateColor: "blue",
  },
  {
    id: "checkov",
    label: "Checkov",
    emoji: "🏗️",
    description:
      "IaC security threshold limits used to evaluate infrastructure scan severity.",
    gate: "DEV -> UAT Gate",
    gateColor: "blue",
  },
  {
    id: "prisma",
    label: "Prisma Cloud",
    emoji: "☁️",
    description:
      "Container vulnerability thresholds and project-specific deviation settings.",
    gate: "DEV -> UAT Gate",
    gateColor: "blue",
  },
  {
    id: "acunetix",
    label: "Acunetix",
    emoji: "🌐",
    description:
      "DAST severity thresholds used for promotion to production stage.",
    gate: "UAT -> PROD Gate",
    gateColor: "warn",
  },
];

const EMPTY_THRESHOLD = {
  critical_max: "",
  high_max: "",
  medium_max: "",
  low_max: "",
  information_max: "",
};

const JOB_SCOPED_TOOLS = new Set(["checkmark", "acunetix", "prisma"]);

const THRESHOLD_MIN = 0;
const DEFAULT_THRESHOLD_MAX_BY_FIELD = {
  critical_max: 100,
  high_max: 100,
  medium_max: 100,
  low_max: 2000,
  information_max: 5000,
};
const TOOL_SPECIFIC_THRESHOLD_MAX_BY_FIELD = {
  checkmark: {
    critical_max: 2000,
    high_max: 2000,
    medium_max: 2000,
    low_max: 8000,
    information_max: 8000,
  },
  acunetix: {
    critical_max: 2000,
    high_max: 2000,
    medium_max: 2000,
    low_max: 2000,
    information_max: 5000,
  },
  prisma: {
    critical_max: 2000,
    high_max: 2000,
    medium_max: 2000,
    low_max: 2000,
    information_max: 5000,
  },
};
const JOB_SCOPED_REMARK_MAX_LENGTH = 200;
const DEVIATION_MAX_DAYS = 90;

function formatDateToYmd(dateValue) {
  const year = dateValue.getFullYear();
  const month = String(dateValue.getMonth() + 1).padStart(2, "0");
  const day = String(dateValue.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDeviationDateRange() {
  const now = new Date();
  const minDate = new Date(now.getTime());
  const maxDate = new Date(now.getTime());
  maxDate.setDate(maxDate.getDate() + DEVIATION_MAX_DAYS);
  return {
    min: formatDateToYmd(minDate),
    max: formatDateToYmd(maxDate),
  };
}

function toolRequiresRemark(toolId) {
  return JOB_SCOPED_TOOLS.has(toolId);
}

function getThresholdMax(field, toolId) {
  const toolSpecific = toolId ? TOOL_SPECIFIC_THRESHOLD_MAX_BY_FIELD[toolId] : null;
  if (toolSpecific && field in toolSpecific) {
    return toolSpecific[field];
  }
  return DEFAULT_THRESHOLD_MAX_BY_FIELD[field] ?? 100;
}

function buildThresholdInfoText(toolId) {
  const criticalMax = getThresholdMax("critical_max", toolId);
  const highMax = getThresholdMax("high_max", toolId);
  const mediumMax = getThresholdMax("medium_max", toolId);
  const lowMax = getThresholdMax("low_max", toolId);
  const infoMax = getThresholdMax("information_max", toolId);

  return `Info: Critical allows ${THRESHOLD_MIN}-${criticalMax}, High allows ${THRESHOLD_MIN}-${highMax}, Medium allows ${THRESHOLD_MIN}-${mediumMax}, Low allows ${THRESHOLD_MIN}-${lowMax}, and Information allows ${THRESHOLD_MIN}-${infoMax}.`;
}

function GateBadge({ gate, color }) {
  const styles =
    color === "warn"
      ? { background: "var(--warn-bg)", color: "var(--warn)" }
      : { background: "var(--blue-bg)", color: "var(--blue)" };

  return (
    <span
      style={{
        ...styles,
        fontSize: 11,
        fontWeight: 700,
        padding: "2px 9px",
        borderRadius: 9999,
        letterSpacing: "0.04em",
        whiteSpace: "nowrap",
      }}
    >
      {gate}
    </span>
  );
}

function toInputThreshold(threshold, toolId) {
  if (toolRequiresRemark(toolId)) {
    return {
      critical_max: threshold?.critical_max !== undefined ? String(threshold.critical_max) : "",
      high_max: threshold?.high_max !== undefined ? String(threshold.high_max) : "",
      medium_max: threshold?.medium_max !== undefined ? String(threshold.medium_max) : "",
      low_max: threshold?.low_max !== undefined ? String(threshold.low_max) : "",
      information_max:
        threshold?.information_max !== undefined
          ? String(threshold.information_max)
          : "",
      remark: threshold?.remark !== undefined ? String(threshold.remark) : "",
      deviation_till_date:
        threshold?.deviation_till_date !== undefined
          ? String(threshold.deviation_till_date || "")
          : "",
    };
  }

  return {
    critical_max: threshold?.critical_max !== undefined ? String(threshold.critical_max) : "",
    high_max: threshold?.high_max !== undefined ? String(threshold.high_max) : "",
    medium_max: threshold?.medium_max !== undefined ? String(threshold.medium_max) : "",
    low_max: threshold?.low_max !== undefined ? String(threshold.low_max) : "",
    information_max:
      threshold?.information_max !== undefined
        ? String(threshold.information_max)
        : "",
  };
}

function normalizeDraftForComparison(toolId, draft, thresholdFields) {
  const normalized = {};
  for (const { key } of thresholdFields) {
    normalized[key] = String(draft?.[key] ?? "").trim();
  }
  if (toolRequiresRemark(toolId)) {
    normalized.remark = String(draft?.remark ?? "").trim();
    normalized.deviation_till_date = String(draft?.deviation_till_date ?? "").trim();
  }
  return normalized;
}

function getThresholdFieldsForTool(toolId) {
  return toolId === "checkmark" ? CHECKMARK_THRESHOLD_FIELDS : DEFAULT_THRESHOLD_FIELDS;
}

function toolSupportsJobScope(toolId) {
  return JOB_SCOPED_TOOLS.has(toolId);
}

function getJobOptionLabel(job) {
  const jobName = String(job?.job_name || "").trim();
  const projectName = String(job?.project_name || "").trim();
  return projectName ? `${jobName} - ${projectName}` : jobName;
}

function normalizeSummary(summary) {
  if (!summary) return [];
  const styleByField = [...DEFAULT_THRESHOLD_FIELDS, ...CHECKMARK_THRESHOLD_FIELDS].reduce((acc, item) => {
    acc[item.key] = { color: item.color, bg: item.bg };
    return acc;
  }, {});

  return String(summary)
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [rawField, change] = part.split(":");
      const prettyField = THRESHOLD_LABEL_BY_KEY[rawField] || rawField;
      const style = styleByField[rawField] || { color: "#334155", bg: "#E2E8F0" };
      return {
        key: rawField,
        label: prettyField,
        change: rawField === "deviation_till_date"
          ? (change || "").replace(/\b\d{4}-\d{2}-\d{2}\b/g, (value) => formatDate(value))
          : change || "",
        color: style.color,
        bg: style.bg,
      };
    });
}

const historyHeaderStyle = {
  fontSize: 12,
  fontWeight: 700,
  color: "#344050",
  textAlign: "left",
  padding: "10px 12px",
  borderBottom: "1px solid #E2E8F0",
  background: "#F8FAFC",
};

const historyCellStyle = {
  fontSize: 12.5,
  color: "#1A2332",
  textAlign: "left",
  padding: "10px 12px",
  borderBottom: "1px solid #F1F5F9",
  verticalAlign: "top",
};

export default function ToolsConfigurationPage() {
  const { user } = useAuth();
  const { notifySuccess, notifyError } = useNotification();
  const canAccessToolsConfig = canManageLicensePolicy(user);
  const [searchParams, setSearchParams] = useSearchParams();
  const requestId = searchParams.get("deviationRequest");
  const requestMode = requestId !== null;
  const [review, setReview] = useState(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [reviewRevision, setReviewRevision] = useState(0);
  const reviewReady = requestMode && String(review?.id) === requestId && review?.can_complete && review?.current && !review?.evidence_changed && !reviewLoading && !reviewError;

  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [selectedTool, setSelectedTool] = useState(TOOLS[0]);
  const [thresholdsByToolDraft, setThresholdsByToolDraft] = useState({});
  const [thresholdDraft, setThresholdDraft] = useState({ ...EMPTY_THRESHOLD });
  const [thresholdErrors, setThresholdErrors] = useState({});
  const [historyByTool, setHistoryByTool] = useState({});
  const [jobScopedTargets, setJobScopedTargets] = useState({ checkmark: [], acunetix: [], prisma: [] });
  const [selectedJobIdByTool, setSelectedJobIdByTool] = useState({ checkmark: "", acunetix: "", prisma: "" });
  const [jobScopedConfigByTool, setJobScopedConfigByTool] = useState({});
  const [jobScopedLoadingByTool, setJobScopedLoadingByTool] = useState({});
  const [jobScopedErrorByTool, setJobScopedErrorByTool] = useState({});
  const [downloadingReportKey, setDownloadingReportKey] = useState("");

  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const deviationDateRange = useMemo(() => getDeviationDateRange(), []);

  const selectedToolJobId = selectedJobIdByTool[selectedTool.id] || "";
  const selectedJobScopedConfig = jobScopedConfigByTool[selectedTool.id] || null;
  const selectedToolHistory = useMemo(() => {
    if (toolSupportsJobScope(selectedTool.id)) {
      return Array.isArray(selectedJobScopedConfig?.history) ? selectedJobScopedConfig.history : [];
    }
    return (historyByTool[selectedTool.id] || []).slice(0, 20);
  }, [historyByTool, selectedJobScopedConfig, selectedTool.id]);
  const selectedThresholdFields = useMemo(() => getThresholdFieldsForTool(selectedTool.id), [selectedTool.id]);
  const selectedTargets = useMemo(() => jobScopedTargets[selectedTool.id] || [], [jobScopedTargets, selectedTool.id]);
  const selectedJobForLinks = useMemo(
    () => selectedTargets.find((job) => String(job.jenkins_job_id || job.id) === String(selectedToolJobId)) || null,
    [selectedTargets, selectedToolJobId]
  );
  const canShowPostSaveLinks = canManageUsers(user) && toolSupportsJobScope(selectedTool.id);
 /* const tollgateProcessUrl = selectedJobForLinks
    ? `${API_BASE_URL}/tollgate/process?sourceEnv=dev&projectName=${encodeURIComponent(
        selectedJobForLinks.project_name || selectedJobForLinks.display_name || selectedJobForLinks.job_name || ""
      )}`
    : "";*/
  const tollgateProcessUrl = selectedJobForLinks
    ? `${API_BASE_URL}/tollgate/process`
    : "";
  const jenkinsJobUrl = getJenkinsJobUrl(selectedJobForLinks?.job_name);
  const selectedJobScopedLoading = Boolean(jobScopedLoadingByTool[selectedTool.id]);
  const selectedJobScopedError = jobScopedErrorByTool[selectedTool.id] || "";
  const selectedLoadedThresholdDraft = useMemo(() => {
    if (toolSupportsJobScope(selectedTool.id)) {
      if (selectedJobScopedConfig?.threshold) {
        return toInputThreshold(selectedJobScopedConfig.threshold, selectedTool.id);
      }
      return { ...EMPTY_THRESHOLD, remark: "", deviation_till_date: "" };
    }
    return toInputThreshold(config?.qg_thresholds?.[selectedTool.id], selectedTool.id);
  }, [config?.qg_thresholds, selectedJobScopedConfig, selectedTool.id]);
  const isCurrentToolDirty = useMemo(() => {
    const current = normalizeDraftForComparison(selectedTool.id, thresholdDraft, selectedThresholdFields);
    const loaded = normalizeDraftForComparison(selectedTool.id, selectedLoadedThresholdDraft, selectedThresholdFields);
    return JSON.stringify(current) !== JSON.stringify(loaded);
  }, [selectedLoadedThresholdDraft, selectedThresholdFields, selectedTool.id, thresholdDraft]);

  const loadConfig = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const { data } = await api.get("/quality-gate/admin/config");
      setConfig(data);

      const allThresholds = data.qg_thresholds || {};
      const allHistory = data.qg_threshold_history || {};

      const normalizedThresholds = {};
      for (const tool of TOOLS) {
        normalizedThresholds[tool.id] = toInputThreshold(allThresholds[tool.id], tool.id);
      }

      setThresholdsByToolDraft(normalizedThresholds);
      setThresholdDraft(normalizedThresholds[selectedTool.id] || { ...EMPTY_THRESHOLD });
      setHistoryByTool(allHistory);

      for (const toolId of ["checkmark", "acunetix", "prisma"]) {
        if (toolSupportsJobScope(toolId)) {
          const resolvedJobId = await loadJobScopedTargets(toolId);
          if (resolvedJobId) {
            await loadJobScopedConfig(toolId, resolvedJobId);
          }
        }
      }
    } catch (err) {
      setLoadError(err?.response?.data?.detail || "Failed to load configuration.");
    } finally {
      setLoading(false);
    }
  };

  const loadJobScopedTargets = async (toolId, preferredJobId = "") => {
    try {
      const { data } = await api.get(`/quality-gate/admin/tool-jobs/${toolId}`);
      const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
      setJobScopedTargets((prev) => ({ ...prev, [toolId]: jobs }));

      const preferred = String(preferredJobId || "");
      const current = String(selectedJobIdByTool[toolId] || "");
      const nextJobId = preferred && jobs.some((job) => String(job.jenkins_job_id || job.id) === preferred)
        ? preferred
        : current && jobs.some((job) => String(job.jenkins_job_id || job.id) === current)
          ? current
          : jobs[0]
            ? String(jobs[0].jenkins_job_id || jobs[0].id)
            : "";

      setSelectedJobIdByTool((prev) => ({ ...prev, [toolId]: nextJobId }));
      return nextJobId;
    } catch (err) {
      setJobScopedTargets((prev) => ({ ...prev, [toolId]: [] }));
      setJobScopedErrorByTool((prev) => ({
        ...prev,
        [toolId]: err?.response?.data?.detail || "Failed to load project names.",
      }));
      return "";
    }
  };

  const loadJobScopedConfig = async (toolId, jobId) => {
    const normalizedJobId = String(jobId || "").trim();
    if (!normalizedJobId) {
      setJobScopedConfigByTool((prev) => ({ ...prev, [toolId]: null }));
      setJobScopedErrorByTool((prev) => ({ ...prev, [toolId]: "" }));
      return;
    }

    setJobScopedLoadingByTool((prev) => ({ ...prev, [toolId]: true }));
    setJobScopedErrorByTool((prev) => ({ ...prev, [toolId]: "" }));
    try {
      const { data } = await api.get(`/quality-gate/admin/tool-thresholds/${toolId}`, {
        params: { jenkinsJobId: normalizedJobId, historyLimit: 20 },
      });
      setJobScopedConfigByTool((prev) => ({ ...prev, [toolId]: data }));

      const normalizedThreshold = toInputThreshold(data?.threshold, toolId);
      setThresholdsByToolDraft((prev) => ({ ...prev, [toolId]: normalizedThreshold }));
      if (selectedTool.id === toolId) {
        setThresholdDraft(normalizedThreshold);
      }
    } catch (err) {
      setJobScopedConfigByTool((prev) => ({ ...prev, [toolId]: null }));
      setJobScopedErrorByTool((prev) => ({
        ...prev,
        [toolId]: err?.response?.data?.detail || "Failed to load job-specific configuration.",
      }));
    } finally {
      setJobScopedLoadingByTool((prev) => ({ ...prev, [toolId]: false }));
    }
  };

  useEffect(() => {
    if (canAccessToolsConfig) loadConfig();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canAccessToolsConfig]);

  useEffect(() => {
    if (loading || !requestMode || !canAccessToolsConfig) return;
    let cancelled = false;
    setReview(null); setReviewError(""); setReviewLoading(true); setThresholdErrors({}); setConfirmOpen(false);
    const loadReview = async () => {
      try {
        const { data } = await api.get(`/deviations/${requestId}/review`);
        if (cancelled) return;
        const tool = TOOLS.find((item) => item.id === data.tool_name);
        if (!tool || !toolSupportsJobScope(tool.id)) throw new Error("This request does not match an existing project-specific form.");
        setSelectedTool(tool);
        await loadJobScopedTargets(tool.id, data.jenkins_job_id);
        if (cancelled) return;
        await loadJobScopedConfig(tool.id, data.jenkins_job_id);
        if (cancelled) return;
        setSelectedJobIdByTool((previous) => ({ ...previous, [tool.id]: String(data.jenkins_job_id) }));
        setThresholdDraft(toInputThreshold({ ...data.snapshot.evidence.counts, remark: data.requested_remark, deviation_till_date: data.requested_date }, tool.id));
        setReview(data);
      } catch (failure) {
        if (!cancelled) setReviewError(failure?.response?.data?.detail || failure.message || "Unable to load request review.");
      } finally { if (!cancelled) setReviewLoading(false); }
    };
    loadReview();
    return () => { cancelled = true; };
  }, [requestId, loading, canAccessToolsConfig, reviewRevision]);

  const selectTool = (tool) => {
    if (requestMode) return;
    setSelectedTool(tool);
    setThresholdErrors({});

    if (toolSupportsJobScope(tool.id)) {
      const selectedJobId = selectedJobIdByTool[tool.id] || "";
      const jobConfig = jobScopedConfigByTool[tool.id];
      if (jobConfig?.threshold) {
        setThresholdDraft(toInputThreshold(jobConfig.threshold, tool.id));
      } else {
        const fallbackDraft = thresholdsByToolDraft[tool.id];
        setThresholdDraft(
          fallbackDraft || {
            ...EMPTY_THRESHOLD,
            remark: toolRequiresRemark(tool.id) ? "" : undefined,
            deviation_till_date: toolRequiresRemark(tool.id) ? "" : undefined,
          },
        );
      }

      if (!jobConfig && !selectedJobId && (jobScopedTargets[tool.id] || []).length > 0) {
        const nextJobId = String(jobScopedTargets[tool.id][0].jenkins_job_id || jobScopedTargets[tool.id][0].id || "");
        if (nextJobId) {
          setSelectedJobIdByTool((prev) => ({ ...prev, [tool.id]: nextJobId }));
          loadJobScopedConfig(tool.id, nextJobId);
        }
      }
      return;
    }

    const fromDraft = thresholdsByToolDraft[tool.id];
    const fromConfig = config?.qg_thresholds?.[tool.id];
    setThresholdDraft(fromDraft || toInputThreshold(fromConfig, tool.id));
  };

  const updateThreshold = (field, value) => {
    const onlyDigits = String(value || "").replace(/\D/g, "");
    const max = getThresholdMax(field, selectedTool.id);

    setThresholdDraft((prev) => {
      const next = { ...prev, [field]: onlyDigits };
      setThresholdsByToolDraft((all) => ({ ...all, [selectedTool.id]: next }));
      return next;
    });

    if (!onlyDigits) {
      setThresholdErrors((prev) => ({ ...prev, [field]: "" }));
    } else {
      const parsed = parseInt(onlyDigits, 10);
      if (parsed > max) {
        const label = THRESHOLD_LABEL_BY_KEY[field] || field;
        setThresholdErrors((prev) => ({
          ...prev,
          [field]: `${label} must be between ${THRESHOLD_MIN} and ${max}.`,
        }));
      } else {
        setThresholdErrors((prev) => ({ ...prev, [field]: "" }));
      }
    }
  };

  const updateRemark = (value) => {
    const nextRemark = String(value || "").slice(0, JOB_SCOPED_REMARK_MAX_LENGTH);
    setThresholdDraft((prev) => {
      const next = { ...prev, remark: nextRemark };
      setThresholdsByToolDraft((all) => ({ ...all, [selectedTool.id]: next }));
      return next;
    });

    setThresholdErrors((prev) => ({
      ...prev,
      remark: nextRemark.trim() ? "" : "Remark is required.",
    }));
  };

  const updateDeviationTillDate = (value) => {
    const nextDate = String(value || "").trim();
    setThresholdDraft((prev) => {
      const next = { ...prev, deviation_till_date: nextDate };
      setThresholdsByToolDraft((all) => ({ ...all, [selectedTool.id]: next }));
      return next;
    });

    if (!nextDate) {
      setThresholdErrors((prev) => ({ ...prev, deviation_till_date: "Deviation till date is required." }));
      return;
    }

    if (nextDate < deviationDateRange.min || nextDate > deviationDateRange.max) {
      setThresholdErrors((prev) => ({
        ...prev,
        deviation_till_date: `Deviation till date must be between ${deviationDateRange.min} and ${deviationDateRange.max}.`,
      }));
      return;
    }

    setThresholdErrors((prev) => ({ ...prev, deviation_till_date: "" }));
  };

  const validateThresholdDraft = () => {
    const errors = {};

    for (const { key, label } of selectedThresholdFields) {
      const raw = String(thresholdDraft[key] ?? "").trim();
      const max = getThresholdMax(key, selectedTool.id);
      if (!raw) {
        errors[key] = `${label} is required.`;
        continue;
      }
      if (!/^\d+$/.test(raw)) {
        errors[key] = `${label} must contain numbers only.`;
        continue;
      }
      const parsed = parseInt(raw, 10);
      if (parsed < THRESHOLD_MIN || parsed > max) {
        errors[key] = `${label} must be between ${THRESHOLD_MIN} and ${max}.`;
      }
    }

    if (toolRequiresRemark(selectedTool.id)) {
      const remark = String(thresholdDraft.remark || "").trim();
      if (!remark) {
        errors.remark = "Remark is required.";
      } else if (remark.length > JOB_SCOPED_REMARK_MAX_LENGTH) {
        errors.remark = `Remark must be at most ${JOB_SCOPED_REMARK_MAX_LENGTH} characters.`;
      }

      const deviationTillDate = String(thresholdDraft.deviation_till_date || "").trim();
      if (!deviationTillDate) {
        errors.deviation_till_date = "Deviation till date is required.";
      } else if (deviationTillDate < deviationDateRange.min || deviationTillDate > deviationDateRange.max) {
        errors.deviation_till_date = `Deviation till date must be between ${deviationDateRange.min} and ${deviationDateRange.max}.`;
      }
    }

    setThresholdErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const buildSavePayload = () => {
    const selectedThresholdPayload = {};
    for (const { key } of selectedThresholdFields) {
      selectedThresholdPayload[key] = parseInt(thresholdDraft[key], 10);
    }
    if (toolRequiresRemark(selectedTool.id)) {
      selectedThresholdPayload.remark = String(thresholdDraft.remark || "").trim();
      selectedThresholdPayload.deviation_till_date = String(thresholdDraft.deviation_till_date || "").trim();
    }

    return {
      qg_thresholds: {
        [selectedTool.id]: selectedThresholdPayload,
      },
    };
  };

  const openConfirmSave = () => {
    if (requestMode && !reviewReady) {
      notifyError("This request is not available for configuration approval.");
      return;
    }
    if (!requestMode && !isCurrentToolDirty) {
      notifyError("No changes detected.");
      return;
    }

    if (toolSupportsJobScope(selectedTool.id) && !selectedToolJobId) {
      notifyError("Project Name is required.");
      return;
    }
    if (!validateThresholdDraft()) return;
    setConfirmOpen(true);
  };

  const handleDownloadReport = async (jobId, fileName, keySuffix = "current") => {
    const normalizedJobId = String(jobId || "").trim();
    const normalizedFileName = String(fileName || "").trim();
    if (!normalizedJobId || !normalizedFileName) return;

    const downloadKey = `${normalizedJobId}:${normalizedFileName}:${keySuffix}`;
    setDownloadingReportKey(downloadKey);
    try {
      const query = `?f=${encodeURIComponent(normalizedFileName)}`;
      await downloadProtectedFile(`/deployments/${normalizedJobId}/download/${selectedTool.id}${query}`, normalizedFileName);
    } catch (err) {
      notifyError(err?.response?.data?.detail || "Unable to download report.");
    } finally {
      setDownloadingReportKey("");
    }
  };

  const save = async () => {
    setConfirmOpen(false);
    setSaving(true);

    try {
      if (requestMode) {
        if (!reviewReady) throw new Error("Refresh the request before saving.");
        const threshold = Object.fromEntries(selectedThresholdFields.map(({ key }) => [key, parseInt(thresholdDraft[key], 10)]));
        const { data } = await api.post(`/deviations/${review.id}/complete`, {
          ...threshold, remark: String(thresholdDraft.remark || "").trim(),
          deviation_till_date: thresholdDraft.deviation_till_date, config_version: review.current.config_version,
        });
        setReview(data);
        notifySuccess("Threshold configuration saved and deviation request approved.");
        // After successful save, update quality-gate-report.json
        try {
          const projectName =  selectedJobForLinks?.job_name || "";
          if (projectName) {
            await api.get(`/tollgate/process`);
          }
        } catch (tollgateErr) {
          console.warn("Quality gate report update completed with warning:", tollgateErr?.response?.data?.detail || tollgateErr.message);
        }
        await loadJobScopedConfig(selectedTool.id, selectedToolJobId);
      } else if (toolSupportsJobScope(selectedTool.id)) {
        const selectedThresholdPayload = {};
        for (const { key } of selectedThresholdFields) {
          selectedThresholdPayload[key] = parseInt(thresholdDraft[key], 10);
        }
        if (toolRequiresRemark(selectedTool.id)) {
          selectedThresholdPayload.remark = String(thresholdDraft.remark || "").trim();
          selectedThresholdPayload.deviation_till_date = String(thresholdDraft.deviation_till_date || "").trim();
        }

        await api.put(`/quality-gate/admin/tool-thresholds/${selectedTool.id}`, {
          jenkins_job_id: Number(selectedToolJobId),
          threshold: selectedThresholdPayload,
          latest_report_file: selectedJobScopedConfig?.latest_report_file || "",
        });
        notifySuccess("Threshold configuration saved and deviation request approved.");
        
        // After successful save, update quality-gate-report.json
        try {
          const projectName =  selectedJobForLinks?.job_name || "";
          if (projectName) {
            await api.get(`/tollgate/process`);
          }
        } catch (tollgateErr) {
          console.warn("Quality gate report update completed with warning:", tollgateErr?.response?.data?.detail || tollgateErr.message);
        }
        
        // Trigger Jenkins job if enabled
       /* try {
          await api.post(`/quality-gate/admin/trigger-jenkins-job`, {
            jenkins_job_id: Number(selectedToolJobId),
            tool_name: selectedTool.id,
            job_name: selectedJobForLinks?.job_name || "",
          });
          notifySuccess("Jenkins job triggered successfully.");
        } catch (jenkinsErr) {
          console.warn("Jenkins trigger completed with status:", jenkinsErr?.response?.data?.message || jenkinsErr.message);
        }*/
        
        await loadJobScopedConfig(selectedTool.id, selectedToolJobId);
      } else {
        await api.put("/quality-gate/admin/config", buildSavePayload());
        notifySuccess("Threshold configuration saved successfully.");
        await loadConfig();
      }
    } catch (err) {
      notifyError(err?.response?.data?.detail || "Failed to save configuration.");
      if (requestMode && err?.response?.status === 409) setReviewError(err.response.data.detail);
    } finally {
      setSaving(false);
    }
  };

  const discardSelectedToolChanges = () => {
    setThresholdErrors({});
    if (requestMode && review) {
      setThresholdDraft(toInputThreshold({ ...review.snapshot.evidence.counts, remark: review.requested_remark, deviation_till_date: review.requested_date }, review.tool_name));
      return;
    }
    setThresholdDraft(selectedLoadedThresholdDraft);
    setThresholdsByToolDraft((all) => ({
      ...all,
      [selectedTool.id]: selectedLoadedThresholdDraft,
    }));
  };

  if (!canAccessToolsConfig) {
    return (
      <div className="portal-page-shell">
        <div
          style={{
            padding: "20px 18px",
            background: "var(--danger-light)",
            border: "1px solid var(--danger-bg)",
            borderRadius: "var(--r)",
            color: "var(--danger)",
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontSize: 14,
          }}
        >
          <AlertCircle size={16} />
          Access denied. Admin or Security Manager role is required.
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="portal-page-shell">
        <div style={{ padding: 40, textAlign: "center", color: "var(--muted)", fontSize: 14 }}>
          Loading configuration...
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="portal-page-shell">
        <div
          style={{
            padding: "16px 18px",
            background: "var(--danger-light)",
            border: "1px solid var(--danger-bg)",
            borderRadius: "var(--r)",
            color: "var(--danger)",
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontSize: 14,
          }}
        >
          <AlertCircle size={16} />
          {loadError}
        </div>
      </div>
    );
  }

  return (
    <div className="portal-page-shell">
      {requestMode ? <section className="deviation-panel" aria-label="Deviation request review">
        <div className="deviation-section-head"><h3>Deviation Request Review</h3><div className="deviation-actions"><button type="button" className="btn btn-outline btn-sm" disabled={reviewLoading || saving} onClick={() => setReviewRevision((value) => value + 1)}>Refresh Review</button><button type="button" className="btn btn-outline btn-sm" disabled={saving} onClick={() => { setSearchParams({}); setReview(null); setReviewError(""); loadConfig(); }}>Manual Configuration</button></div></div>
        {reviewLoading ? <p role="status">Loading request and prefilled values...</p> : null}
        {reviewError ? <p className="deviation-error" role="alert">{reviewError}</p> : null}
        {review?.evidence_error ? <p className="deviation-error" role="alert">{review.evidence_error}</p> : null}
        {review?.configuration_changed ? <p className="deviation-notice">Configuration was updated after this request. Review the current allowed values below before saving.</p> : null}
        {review?.evidence_changed ? <p className="deviation-error" role="alert">The report evidence has changed. Cancel this request and raise a fresh request.</p> : null}
        {review ? <><DeviationDetails key={review.id} request={review} current={review.current} busy={saving} onAction={async (action, body) => {
          setSaving(true);
          try { const { data } = await api.post(`/deviations/${review.id}/${action}`, body); setReview(data); notifySuccess("Request cancelled."); }
          catch (failure) { notifyError(failure?.response?.data?.detail || "Unable to cancel request."); }
          finally { setSaving(false); }
        }} /><Link className="btn btn-outline" to={`/deployments/${review.jenkins_job_id}?deviationRequest=${review.id}#project-deviations`}>Project Request History</Link></> : null}
      </section> : null}
      <div className="portal-table-block" style={{ marginBottom: 14 }}>
        <div className="portal-green-header">
          <SlidersHorizontal size={17} style={{ color: "#fff", marginRight: 10, flexShrink: 0 }} />
          <span className="portal-green-title">Tools Threshold Configuration</span>
        </div>
        <div
          style={{
            padding: "9px 18px",
            fontSize: 13,
            color: "var(--muted)",
            borderBottom: "1px solid #d2d2d2",
          }}
        >
          Configure required threshold values for each quality gate tool and review full change
          history using the eye icon in each tool configuration.
        </div>
      </div>

      <div className="tools-config-layout" style={{ display: "grid", gap: 14, alignItems: "start" }}>
        <div className="portal-table-block">
          <div
            className="portal-overview-header"
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: "#5a7080",
              textTransform: "uppercase",
              letterSpacing: "0.07em",
              height: 36,
            }}
          >
            All Tools ({TOOLS.length})
          </div>

          <div>
            {TOOLS.map((tool, index) => {
              const isSelected = selectedTool.id === tool.id;
              const isLast = index === TOOLS.length - 1;

              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => selectTool(tool)}
                  disabled={requestMode}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "11px 14px",
                    background: isSelected ? "#E31837" : "transparent",
                    color: isSelected ? "#fff" : "#3d4d63",
                    border: "none",
                    borderBottom: isLast ? "none" : "1px solid #d2d2d2",
                    cursor: "pointer",
                    textAlign: "left",
                    transition: "background 140ms ease",
                  }}
                >
                  <span
                    style={{
                      fontSize: 17,
                      lineHeight: 1,
                      flexShrink: 0,
                      width: 22,
                      textAlign: "center",
                    }}
                  >
                    {tool.emoji}
                  </span>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: 13,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {tool.label}
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        marginTop: 2,
                        color: isSelected ? "rgba(255,255,255,0.7)" : "var(--muted-2)",
                      }}
                    >
                      {tool.gate}
                    </div>
                  </div>

                  <ChevronRight size={13} style={{ opacity: 0.45, flexShrink: 0 }} />
                </button>
              );
            })}
          </div>
        </div>

        <div className="portal-table-block">
          <div
            style={{
              padding: "14px 20px 12px",
              borderBottom: "1px solid #d2d2d2",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", gap: 14, flex: 1 }}>
              <span
                style={{
                  fontSize: 34,
                  lineHeight: 1,
                  flexShrink: 0,
                  width: 40,
                  textAlign: "center",
                }}
              >
                {selectedTool.emoji}
              </span>
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 17, fontWeight: 700, color: "#1D3557" }}>{selectedTool.label}</span>
                  <GateBadge gate={selectedTool.gate} color={selectedTool.gateColor} />
                </div>
                <div style={{ marginTop: 5, fontSize: 13, color: "var(--muted)", lineHeight: 1.55 }}>
                  {selectedTool.description}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setHistoryOpen(true)}
              title="View threshold history"
              aria-label="View threshold history"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                marginTop: 2,
              }}
            >
              <Eye size={14} />
              History
            </button>
          </div>

          <div style={{ padding: "20px 22px" }}>
            {toolSupportsJobScope(selectedTool.id) ? (
              <div style={{ marginBottom: 18 }}>
                <div className="tools-config-job-grid" style={{ display: "grid", gap: 14, alignItems: "start" }}>
                  <div>
                    <label
                      htmlFor={`job-scope-${selectedTool.id}`}
                      style={{
                        display: "block",
                        fontSize: 12,
                        fontWeight: 700,
                        color: "#344050",
                        marginBottom: 8,
                        textTransform: "uppercase",
                        letterSpacing: "0.06em",
                      }}
                    >
                      Project Name
                    </label>
                    <Select
                      key={`job-scope-select-${selectedTool.id}`}
                      id={`job-scope-${selectedTool.id}`}
                      className="react-select"

                      value={
                        selectedTargets
                          .map((job) => ({
                            value: String(job.jenkins_job_id || job.id),
                            label: getJobOptionLabel(job),
                          }))
                          .find((option) => option.value === selectedToolJobId) || null
                      }

                      options={selectedTargets.map((job) => ({
                        value: String(job.jenkins_job_id || job.id),
                        label: getJobOptionLabel(job),
                      }))}

                      isDisabled={selectedJobScopedLoading || requestMode}
                      isSearchable={true}

                      // hide selected text when opening
                      controlShouldRenderValue={true}

                      placeholder="Search project name..."

                      openMenuOnClick
                      openMenuOnFocus
                      blurInputOnSelect={false}

                      onChange={(selectedOption) => {
                        const nextJobId = selectedOption?.value || "";

                        setSelectedJobIdByTool((prev) => ({
                          ...prev,
                          [selectedTool.id]: nextJobId,
                        }));

                        setThresholdErrors({});

                        loadJobScopedConfig(
                          selectedTool.id,
                          nextJobId
                        );
                      }}

                      styles={{
                        control: (base) => ({
                          ...base,
                          minHeight: 38,
                          width: "100%",
                          borderRadius: 6,
                        }),

                        menu: (base) => ({
                          ...base,
                          zIndex: 9999,
                        }),

                        input: (base) => ({
                          ...base,
                          cursor: "text",
                        }),

                        placeholder: (base) => ({
                          ...base,
                          color: "#64748b",
                        }),
                      }}
                    />
                  </div>

                  <div
                    style={{
                      padding: "12px 14px",
                      background: "#F8FAFC",
                      border: "1px solid #E2E8F0",
                      borderRadius: "var(--r-sm)",
                      minHeight: 80,
                    }}
                  >
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#344050", marginBottom: 8 }}>Latest Scanned Report</div>

                    {selectedJobScopedLoading ? (
                      <div style={{ fontSize: 13, color: "var(--muted)" }}>Loading latest report...</div>
                    ) : selectedJobScopedError ? (
                      <div style={{ fontSize: 13, color: "var(--danger)" }}>{selectedJobScopedError}</div>
                    ) : selectedJobScopedConfig?.latest_report_file ? (
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                        <div style={{ fontSize: 13, color: "#1A2332", wordBreak: "break-word" }}>
                          {selectedJobScopedConfig.latest_report_file}
                        </div>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => handleDownloadReport(selectedToolJobId, selectedJobScopedConfig.latest_report_file)}
                          disabled={!selectedJobScopedConfig.latest_report_exists || downloadingReportKey === `${selectedToolJobId}:${selectedJobScopedConfig.latest_report_file}:current`}
                        >
                          <Download size={14} />
                          {selectedJobScopedConfig.latest_report_exists ? "Download" : "Report not found"}
                        </button>
                      </div>
                    ) : (
                      <div style={{ fontSize: 13, color: "var(--muted)" }}>No scanned report found</div>
                    )}

                    {selectedJobScopedConfig?.threshold_source === "global" ? (
                      <div
                        style={{
                          marginTop: 10,
                          fontSize: 12,
                          color: "#1E3A8A",
                          background: "#DBEAFE",
                          border: "1px solid #BFDBFE",
                          borderRadius: "var(--r-sm)",
                          padding: "8px 10px",
                          lineHeight: 1.5,
                        }}
                      >
                        No job-specific threshold exists for this project yet. The current values are using the global fallback until you save this project-specific configuration.
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}

            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 8 }}>
                <Shield size={14} style={{ color: "#344050" }} />
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: "#344050",
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                  }}
                >
                  Severity Thresholds - Maximum Allowed
                </span>
              </div>
              <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 16, lineHeight: 1.55 }}>
                All fields are required. Only numeric values are allowed.
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: "#1E3A8A",
                  background: "#DBEAFE",
                  border: "1px solid #BFDBFE",
                  borderRadius: "var(--r-sm)",
                  padding: "8px 10px",
                  marginBottom: 16,
                  lineHeight: 1.5,
                }}
              >
                {buildThresholdInfoText(selectedTool.id)}
              </div>

              <div className="tools-config-threshold-grid" style={{ display: "grid", gap: 14 }}>
                {selectedThresholdFields.map(({ key, label, color, bg }) => {
                  const error = thresholdErrors[key];

                  return (
                    <div
                      key={key}
                      style={{
                        background: bg,
                        border: `1px solid ${error ? "#DC2626" : `${color}30`}`,
                        borderTop: `3px solid ${error ? "#DC2626" : color}`,
                        borderRadius: "var(--r)",
                        padding: "14px 16px",
                      }}
                    >
                      <label
                        htmlFor={`threshold-${selectedTool.id}-${key}`}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                          fontSize: 11,
                          fontWeight: 700,
                          color: error ? "#DC2626" : color,
                          marginBottom: 10,
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                        }}
                      >
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            background: error ? "#DC2626" : color,
                            display: "inline-block",
                            flexShrink: 0,
                          }}
                        />
                        {label} Max *
                      </label>

                      <input
                        id={`threshold-${selectedTool.id}-${key}`}
                        type="text"
                        inputMode="numeric"
                        required
                        className="input"
                        value={thresholdDraft[key] ?? ""}
                        disabled={requestMode && !reviewReady}
                        onChange={(e) => updateThreshold(key, e.target.value)}
                        placeholder="Enter numeric value"
                        style={{
                          width: "100%",
                          textAlign: "center",
                          fontWeight: 700,
                          fontSize: 18,
                          color: error ? "#DC2626" : color,
                          background: "#fff",
                          border: `1.5px solid ${error ? "#DC2626" : `${color}40`}`,
                        }}
                      />

                      {error ? (
                        <div
                          style={{
                            marginTop: 6,
                            fontSize: 12,
                            color: "#DC2626",
                            fontWeight: 600,
                            lineHeight: 1.45,
                          }}
                        >
                          {error}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {toolRequiresRemark(selectedTool.id) ? (
                <div style={{ marginTop: 14 }}>
                  <label
                    htmlFor={`threshold-${selectedTool.id}-remark`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      fontSize: 12,
                      fontWeight: 700,
                      color: thresholdErrors.remark ? "#DC2626" : "#344050",
                      marginBottom: 8,
                    }}
                  >
                    <span>Remark *</span>
                    <span style={{ fontWeight: 600, color: "#64748B" }}>
                      {String(thresholdDraft.remark || "").length}/{JOB_SCOPED_REMARK_MAX_LENGTH}
                    </span>
                  </label>
                  <textarea
                    id={`threshold-${selectedTool.id}-remark`}
                    className="input"
                    rows={3}
                    maxLength={JOB_SCOPED_REMARK_MAX_LENGTH}
                    value={thresholdDraft.remark || ""}
                    disabled={requestMode && !reviewReady}
                    onChange={(event) => updateRemark(event.target.value)}
                    placeholder="Enter reason for threshold change"
                    style={{
                      width: "100%",
                      resize: "vertical",
                      border: `1.5px solid ${thresholdErrors.remark ? "#DC2626" : "#CBD5E1"}`,
                    }}
                  />
                  {thresholdErrors.remark ? (
                    <div
                      style={{
                        marginTop: 6,
                        fontSize: 12,
                        color: "#DC2626",
                        fontWeight: 600,
                        lineHeight: 1.45,
                      }}
                    >
                      {thresholdErrors.remark}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {toolRequiresRemark(selectedTool.id) ? (
                <div style={{ marginTop: 14 }}>
                  <label
                    htmlFor={`threshold-${selectedTool.id}-deviation-till-date`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      fontSize: 12,
                      fontWeight: 700,
                      color: thresholdErrors.deviation_till_date ? "#DC2626" : "#344050",
                      marginBottom: 8,
                    }}
                  >
                    <span>Deviation Till Date *</span>
                    <span style={{ fontWeight: 600, color: "#64748B" }}>
                      {deviationDateRange.min} to {deviationDateRange.max}
                    </span>
                  </label>
                  <input
                    id={`threshold-${selectedTool.id}-deviation-till-date`}
                    type="date"
                    className="input"
                    min={deviationDateRange.min}
                    max={deviationDateRange.max}
                    value={thresholdDraft.deviation_till_date || ""}
                    disabled={requestMode && !reviewReady}
                    onChange={(event) => updateDeviationTillDate(event.target.value)}
                    style={{
                      width: "100%",
                      border: `1.5px solid ${thresholdErrors.deviation_till_date ? "#DC2626" : "#CBD5E1"}`,
                    }}
                  />
                  {thresholdErrors.deviation_till_date ? (
                    <div
                      style={{
                        marginTop: 6,
                        fontSize: 12,
                        color: "#DC2626",
                        fontWeight: 600,
                        lineHeight: 1.45,
                      }}
                    >
                      {thresholdErrors.deviation_till_date}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div
              className="tools-config-footer"
              style={{
                marginTop: 22,
                paddingTop: 16,
                borderTop: "1px solid #e2e8f0",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "flex-end",
                gap: 10,
              }}
            >
              {!requestMode && !loading && !saving && !isCurrentToolDirty ? (
                <div
                  className="tools-config-no-changes"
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
                onClick={discardSelectedToolChanges}
                disabled={saving || loading || (requestMode ? !reviewReady : !isCurrentToolDirty)}
              >
                Discard Changes
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={openConfirmSave}
                disabled={saving || (requestMode ? !reviewReady : !isCurrentToolDirty)}
                style={{ minWidth: 130 }}
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
              {canShowPostSaveLinks && jenkinsJobUrl ? (
                <a
                  className="btn btn-outline btn-sm"
                  href={jenkinsJobUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  View Jenkins Job
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={confirmOpen}
        title="Confirm Threshold Update"
        message={toolSupportsJobScope(selectedTool.id)
          ? `Apply threshold changes for ${selectedTool.label} on ${selectedJobScopedConfig?.project_name || "the selected project"}?`
          : `Apply threshold changes for ${selectedTool.label}? This will update global configuration.`}
        confirmLabel="Yes, Save"
        cancelLabel="Cancel"
        loading={saving}
        onClose={() => setConfirmOpen(false)}
        onConfirm={save}
      />

      {historyOpen ? (
        <div
          className="modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) setHistoryOpen(false);
          }}
        >
          <div className="modal" style={{ maxWidth: 920, width: "92vw" }} role="dialog" aria-modal="true" aria-labelledby="history-modal-title">
            <div className="modal-header">
              <h2 className="modal-title" id="history-modal-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <History size={16} />
                Threshold History - {TOOL_LABEL_BY_KEY[selectedTool.id] || selectedTool.label} (Last 20)
              </h2>
              <button className="modal-close" onClick={() => setHistoryOpen(false)} aria-label="Close">
                x
              </button>
            </div>

            <div className="modal-body" style={{ paddingTop: 0 }}>
              <div style={{ overflowX: "auto", border: "1px solid #E2E8F0", borderRadius: "var(--r-sm)" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: toolSupportsJobScope(selectedTool.id) ? 980 : 760 }}>
                  <thead>
                    <tr>
                      {toolSupportsJobScope(selectedTool.id) ? <th style={{ ...historyHeaderStyle, width: 200 }}>Project Name</th> : null}
                      <th style={{ ...historyHeaderStyle, width: 180 }}>When ({DISPLAY_TIMEZONE_LABEL})</th>
                      <th style={{ ...historyHeaderStyle, width: 250 }}>Who (Changed By)</th>
                      {toolSupportsJobScope(selectedTool.id) ? <th style={{ ...historyHeaderStyle, width: 260 }}>Remark</th> : null}
                      {toolSupportsJobScope(selectedTool.id) ? <th style={{ ...historyHeaderStyle, width: 170 }}>Deviation Till Date</th> : null}
                      <th style={historyHeaderStyle}>What Changed</th>
                     {/* {toolSupportsJobScope(selectedTool.id) ? <th style={{ ...historyHeaderStyle, width: 240 }}>Report File</th> : null} */}
                    </tr>
                  </thead>
                  <tbody>
                    {selectedToolHistory.length === 0 ? (
                      <tr>
                        <td colSpan={toolSupportsJobScope(selectedTool.id) ? 6 : 3} style={{ ...historyCellStyle, color: "var(--muted)", textAlign: "center" }}>
                          No threshold changes recorded yet.
                        </td>
                      </tr>
                    ) : (
                      selectedToolHistory.map((entry) => (
                        <tr key={`history-modal-${selectedTool.id}-${entry.id}`}>
                          {toolSupportsJobScope(selectedTool.id) ? <td style={historyCellStyle}>{entry.project_name || "-"}</td> : null}
                          <td style={historyCellStyle}>{formatDateTime(entry.created_at)}</td>
                          <td style={historyCellStyle}>{entry.updated_by || "-"}</td>
                          {toolSupportsJobScope(selectedTool.id) ? <td style={historyCellStyle}>{entry.remark || "-"}</td> : null}
                          {toolSupportsJobScope(selectedTool.id) ? <td style={historyCellStyle}>{formatDate(entry.deviation_till_date)}</td> : null}
                          <td style={historyCellStyle}>
                            {normalizeSummary(entry.change_summary).length ? (
                              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                                {normalizeSummary(entry.change_summary).map((item, idx) => (
                                  <span
                                    key={`history-chip-${entry.id}-${item.key}-${idx}`}
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: 6,
                                      fontSize: 11,
                                      fontWeight: 700,
                                      borderRadius: 9999,
                                      padding: "3px 8px",
                                      color: item.color,
                                      background: item.bg,
                                      border: `1px solid ${item.color}33`,
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    <span>{item.label}</span>
                                    <span style={{ opacity: 0.85 }}>{item.change}</span>
                                  </span>
                                ))}
                              </div>
                            ) : (
                              "-"
                            )}
                          </td>
                          {/*toolSupportsJobScope(selectedTool.id) ? (
                            <td style={historyCellStyle}>
                              {entry.latest_report_file ? (
                                entry.report_file_exists ? (
                                  <button
                                    type="button"
                                    className="btn btn-outline btn-sm"
                                    onClick={() => handleDownloadReport(entry.jenkins_job_id, entry.latest_report_file, `history-${entry.id}`)}
                                    disabled={downloadingReportKey === `${entry.jenkins_job_id}:${entry.latest_report_file}:history-${entry.id}`}
                                  >
                                    <Download size={14} />
                                    {entry.latest_report_file}
                                  </button>
                                ) : (
                                  "Report not found"
                                )
                              ) : (
                                "Report not found"
                              )}
                            </td>
                          ) : null*/}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn btn-outline" onClick={() => setHistoryOpen(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
