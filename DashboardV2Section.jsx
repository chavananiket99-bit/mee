import { useEffect, useState, useCallback } from "react";
import {
  ShieldCheck, GitBranch, Bug, Scale, Server, Clock,
} from "lucide-react";

import api from "../../api/client";
import { useNotification } from "../../contexts/NotificationContext";

import "./dashboard-v2.css";
import DateRangeFilter, { getPresetDateRange } from "./DateRangeFilter";
import KpiCards           from "./KpiCards";
import DeploymentTrend    from "./DeploymentTrend";
import CheckmarxWidget    from "./CheckmarxWidget";
import LicenseAuditWidget from "./LicenseAuditWidget";
import InfraResourcesWidget from "./InfraResourcesWidget";
import ComingSoonWidget   from "./ComingSoonWidget";

function SectionHeader({ icon: Icon, label, variant, badge }) {
  return (
    <div className={`dv2-section-header dv2-sh-${variant}`}>
      {Icon && <Icon size={15} className="dv2-sh-icon" />}
      <span className="dv2-sh-text">{label}</span>
      {badge && <span className="dv2-data-logic">{badge}</span>}
    </div>
  );
}

const SECURITY_REPORT_TOOLS = [
  { key: "checkmark", toolName: "Checkmarx" },
  { key: "acunetix", toolName: "Acunetix" },
  { key: "prisma", toolName: "Prisma Cloud" },
];

export default function DashboardV2Section() {
  const { notifyError } = useNotification();

  const [dateFrom, setDateFrom] = useState(() => getPresetDateRange(30).dateFrom);
  const [dateTo,   setDateTo]   = useState(() => getPresetDateRange(30).dateTo);

  const [overview,   setOverview]   = useState(null);
  const [security,   setSecurity]   = useState(null);
  const [resources,  setResources]  = useState(null);
  const [infra,      setInfra]      = useState(null);

  const [loadingOv,  setLoadingOv]  = useState(true);
  const [loadingSec, setLoadingSec] = useState(true);
  const [loadingRes, setLoadingRes] = useState(true);
  const [loadingInfra, setLoadingInfra] = useState(true);

  const fetchRanged = useCallback((from, to) => {
    const controller = new AbortController();
    const params = {};
    if (from) params.dateFrom = from;
    if (to)   params.dateTo   = to;

    setLoadingOv(true);
    setLoadingSec(true);
    setLoadingInfra(true);
    setLoadingRes(true);
    setOverview(null);
    setSecurity(null);
    setInfra(null);
    setResources(null);

    api.get("/dashboard/v2/overview", { params, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setOverview(data); })
      .catch(() => { if (!controller.signal.aborted) notifyError("Unable to load deployment overview"); })
      .finally(() => { if (!controller.signal.aborted) setLoadingOv(false); });

    api.get("/dashboard/v2/security", { params, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setSecurity(data); })
      .catch(() => { if (!controller.signal.aborted) notifyError("Unable to load security summary"); })
      .finally(() => { if (!controller.signal.aborted) setLoadingSec(false); });

    api.get("/dashboard/v2/infra", { params, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setInfra(data); })
      .catch(() => { if (!controller.signal.aborted) notifyError("Unable to load infrastructure data"); })
      .finally(() => { if (!controller.signal.aborted) setLoadingInfra(false); });

    api.get("/dashboard/v2/resources", { params, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setResources(data); })
      .catch(() => { if (!controller.signal.aborted) notifyError("Unable to load resource data"); })
      .finally(() => { if (!controller.signal.aborted) setLoadingRes(false); });
    return () => controller.abort();
  }, [notifyError]);

  useEffect(() => fetchRanged(dateFrom, dateTo), [dateFrom, dateTo, fetchRanged]);

  function handleRangeChange({ dateFrom: f, dateTo: t }) {
    setDateFrom(f);
    setDateTo(t);
  }

  return (
    <div style={{ marginTop: 28 }}>

      {/* ── Date range filter ──────────────────────────────────── */}
      <DateRangeFilter dateFrom={dateFrom} dateTo={dateTo} onChange={handleRangeChange} />

      {/* ── KPI Cards ─────────────────────────────────────────── */}
      <SectionHeader icon={ShieldCheck} label="Deployment Overview" variant="overview" />
      {loadingOv || loadingSec || loadingRes ? (
        <div className="dv2-loading">Loading…</div>
      ) : (
        <KpiCards overview={overview} security={security} resources={resources} ranged={Boolean(dateFrom || dateTo)} />
      )}

      {/* ── Deployment Trend ──────────────────────────────────── */}
      <hr className="dv2-section-divider" />
      <SectionHeader
        icon={GitBranch}
        label="Deployment Activity"
        variant="deploy"
        badge="jenkins_job_build · created_at in range"
      />
      {loadingOv ? (
        <div className="dv2-loading">Loading…</div>
      ) : (
        <DeploymentTrend
          trend={overview?.deploymentTrend ?? []}
          topProjects={overview?.topProjects ?? []}
        />
      )}

      {/* ── Security findings by category ─────────────────────── */}
      <hr className="dv2-section-divider" />
      <SectionHeader icon={Bug} label="Severity Distribution" variant="sast" />
      {loadingSec ? <div className="dv2-loading">Loading…</div> : (
        <div className="dv2-row-3">
          {SECURITY_REPORT_TOOLS.map((tool) => (
            <CheckmarxWidget
              key={`${tool.key}-severity`}
              data={security?.[tool.key]}
              toolName={tool.toolName}
              toolKey={tool.key}
              dateFrom={dateFrom}
              dateTo={dateTo}
              section="severity"
            />
          ))}
        </div>
      )}

      <hr className="dv2-section-divider" />
      <SectionHeader icon={Bug} label="Weekly Findings Trend" variant="sast" />
      {loadingSec ? <div className="dv2-loading">Loading…</div> : (
        <div className="dv2-weekly-trend-stack">
          {SECURITY_REPORT_TOOLS.map((tool) => (
            <CheckmarxWidget
              key={`${tool.key}-weekly`}
              data={security?.[tool.key]}
              toolName={tool.toolName}
              toolKey={tool.key}
              dateFrom={dateFrom}
              dateTo={dateTo}
              section="weekly"
            />
          ))}
        </div>
      )}

      <hr className="dv2-section-divider" />
      <SectionHeader icon={Bug} label="Projects to Review" variant="sast" />
      {loadingSec ? <div className="dv2-loading">Loading…</div> : (
        <div>
          {SECURITY_REPORT_TOOLS.map((tool) => (
            <CheckmarxWidget
              key={`${tool.key}-projects`}
              data={security?.[tool.key]}
              toolName={tool.toolName}
              toolKey={tool.key}
              dateFrom={dateFrom}
              dateTo={dateTo}
              section="projects"
            />
          ))}
        </div>
      )}

      {/* ── License Audit ─────────────────────────────────────── */}
      <hr className="dv2-section-divider" />
      <SectionHeader
        icon={Scale}
        label="License Audit (Live)"
        variant="license"
        badge="license_audit_report · latest per project in range"
      />
      {loadingSec ? (
        <div className="dv2-loading">Loading…</div>
      ) : (
        <LicenseAuditWidget data={security?.licenseAudit} />
      )}


      {/* ── Infrastructure Resources ──────────────────────────── */}
      <hr className="dv2-section-divider" />
      <SectionHeader
        icon={Server}
        label="Infrastructure Resources"
        variant="resources"
        badge="jenkins_job_build · CPU/memory/replicas · latest build per project in range"
      />
      {loadingInfra ? (
        <div className="dv2-loading">Loading…</div>
      ) : (
        <InfraResourcesWidget data={infra} />
      )}

      {/* ── Coming soon ───────────────────────────────────────── */}
      <hr className="dv2-section-divider" />
      <SectionHeader icon={Clock} label="Upcoming Security Tools" variant="coming" />
      <div className="dv2-row-2" style={{ gridTemplateColumns: "1fr" }}>
        <ComingSoonWidget tool="Checkov" phase={3} icon="📋"
          description="Infrastructure-as-Code static analysis — Terraform, Helm, Kubernetes manifests" />
      </div>
    </div>
  );
}
