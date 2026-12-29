/**
 * InfraResourcesWidget
 *
 * DATA LOGIC
 * ──────────
 * Source table : jenkins_job_build (latest build per project × env in date range)
 * Fields shown : technology, env, resources_limits_cpu, resources_limits_memory,
 *                resources_requests_cpu, resources_requests_memory,
 *                autoscaling_minreplicas, autoscaling_maxreplicas
 * Summary      : CPU requests/limits and memory requests/limits grouped by environment
 * Tech chart   : Unique projects grouped by technology from latest DEV builds
 * Env grouping : dev / uat / prod shown per project in chart and table
 */

import { useState } from "react";
import { Link } from "react-router-dom";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import { ChevronDown, ChevronUp } from "lucide-react";

const ENV_COLOR  = { prod: "#16a34a", uat: "#d97706", dev: "#2563eb" };
const TECH_COLORS = ["#2563eb", "#7c3aed", "#e31837", "#16a34a", "#d97706", "#0891b2", "#db2777"];
const CPU_TOP_N   = 8;  // projects shown in CPU chart before "View all"
const TABLE_TOP_N = 5;  // projects shown in table before "View all"

function EnvPill({ env }) {
  const color = ENV_COLOR[env?.toLowerCase()] ?? "#94a3b8";
  return (
    <span style={{
      fontSize: 9, fontWeight: 700, padding: "1px 7px",
      borderRadius: 999, textTransform: "uppercase",
      background: color + "22", color, letterSpacing: "0.04em",
    }}>
      {env || "–"}
    </span>
  );
}

/** Group flat project rows (one per project×env) into map keyed by projectName */
function groupByProject(projects) {
  const map = new Map();
  for (const p of projects) {
    if (!map.has(p.projectName)) map.set(p.projectName, []);
    map.get(p.projectName).push(p);
  }
  return map;  // Map<string, row[]>
}

/** Build CPU chart data: one entry per project, bars for dev/uat/prod */
function buildCpuChartData(projects, topN) {
  const grouped = groupByProject(projects);
  const result = [];
  for (const [name, rows] of grouped) {
    const entry = { fullName: name, name: name.length > 15 ? name.slice(0, 13) + "…" : name, dev: 0, uat: 0, prod: 0, total: 0 };
    for (const r of rows) {
      const env = r.env?.toLowerCase();
      const cores = r.cpuLimitMilli != null ? +(r.cpuLimitMilli / 1000).toFixed(2) : 0;
      if (env === "dev" || env === "uat" || env === "prod") entry[env] = cores;
      entry.total += r.cpuLimitMilli ?? 0;
    }
    result.push(entry);
  }
  return result.sort((a, b) => b.total - a.total).slice(0, topN);
}

function ToggleLink({ showAll, setShowAll, total, topN }) {
  if (total <= topN) return null;
  return (
    <button
      onClick={() => setShowAll((s) => !s)}
      style={{
        fontSize: 11, color: "#2563eb", background: "none", border: "none",
        cursor: "pointer", textDecoration: "underline", padding: 0,
      }}
    >
      {showAll ? "Show less" : `View all (${total})`}
    </button>
  );
}

export default function InfraResourcesWidget({ data }) {
  const [cpuShowAll,   setCpuShowAll]   = useState(false);
  const [tableShowAll, setTableShowAll] = useState(false);
  const [expandedTech, setExpandedTech] = useState("");

  if (!data) return <div className="dv2-loading">Loading…</div>;

  const projects      = data.projects      ?? [];
  const environmentSummary = data.summaryByEnvironment ?? {};
  const techBreakdown = data.techBreakdown ?? [];
  const technologyProjectCount = techBreakdown.reduce((total, item) => total + item.count, 0);
  const environmentProjectCounts = Object.fromEntries(["dev", "uat", "prod"].map((env) => [
    env,
    new Set(projects.filter((project) => String(project.env || "").toLowerCase() === env).map((project) => project.jobId)).size,
  ]));

  if (projects.length === 0) {
    return (
      <div className="dv2-widget">
        <div className="dv2-widget-title">Infrastructure Resources</div>
        <div className="dv2-empty">No build data in selected range</div>
      </div>
    );
  }

  // ── CPU grouped bar chart ──────────────────────────────────────
  const allCpuData     = buildCpuChartData(projects.filter((p) => p.cpuLimitMilli != null), 999);
  const cpuChartData   = cpuShowAll ? allCpuData : allCpuData.slice(0, CPU_TOP_N);
  const chartHeight    = Math.max(180, cpuChartData.length * 28);

  // ── Per-project table (grouped) ────────────────────────────────
  const grouped        = groupByProject(projects);
  const allProjectKeys = [...grouped.keys()];
  const shownKeys      = tableShowAll ? allProjectKeys : allProjectKeys.slice(0, TABLE_TOP_N);

  return (
    <div>
      <div className="dv2-infra-env-section">
        <div className="dv2-widget-title">Resource Totals by Environment</div>
        <div className="dv2-widget-sub">Latest build per project in the selected date range</div>
        <div className="dv2-infra-env-grid">
          {["dev", "uat", "prod"].map((env) => {
            const totals = environmentSummary[env] ?? {};
            return (
              <section key={env} className="dv2-infra-env-card" style={{ "--infra-env-accent": ENV_COLOR[env] }}>
                <header className="dv2-infra-env-header">
                  <EnvPill env={env} />
                  <span>{environmentProjectCounts[env]} project{environmentProjectCounts[env] === 1 ? "" : "s"}</span>
                </header>
                <div className="dv2-infra-env-metrics">
                  <div><span>CPU request</span><strong>{totals.totalCpuReqCores == null ? "–" : `${totals.totalCpuReqCores} cores`}</strong></div>
                  <div><span>CPU limit</span><strong>{totals.totalCpuLimitCores == null ? "–" : `${totals.totalCpuLimitCores} cores`}</strong></div>
                  <div><span>Memory request</span><strong>{totals.totalMemReqGiB == null ? "–" : `${totals.totalMemReqGiB} GiB`}</strong></div>
                  <div><span>Memory limit</span><strong>{totals.totalMemLimitGiB == null ? "–" : `${totals.totalMemLimitGiB} GiB`}</strong></div>
                </div>
              </section>
            );
          })}
        </div>
      </div>

      <div className="dv2-row-2">
        {/* CPU limit grouped bar chart (dev / uat / prod per project) */}
        <div className="dv2-widget">
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
            <div>
              <div className="dv2-widget-title">CPU Limit by Project</div>
              <div className="dv2-widget-sub">
                resources_limits_cpu — latest build per env · CPU cores
              </div>
            </div>
            <ToggleLink showAll={cpuShowAll} setShowAll={setCpuShowAll}
              total={allCpuData.length} topN={CPU_TOP_N} />
          </div>
          {cpuChartData.length === 0 ? (
            <div className="dv2-empty">No CPU limit data set</div>
          ) : (
            <ResponsiveContainer width="100%" height={chartHeight}>
              <BarChart data={cpuChartData} layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: "#64748b" }}
                  label={{ value: "CPU cores", position: "insideBottom", offset: -6, fontSize: 10, fill: "#94a3b8" }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: "#64748b" }} width={110} />
                <Tooltip
                  formatter={(v, name) => [`${v} cores`, name.toUpperCase()]}
                  labelFormatter={(label) => cpuChartData.find((d) => d.name === label)?.fullName ?? label}
                  contentStyle={{ fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="dev"  name="dev"  fill={ENV_COLOR.dev}  radius={[0, 3, 3, 0]} barSize={7} />
                <Bar dataKey="uat"  name="uat"  fill={ENV_COLOR.uat}  radius={[0, 3, 3, 0]} barSize={7} />
                <Bar dataKey="prod" name="prod" fill={ENV_COLOR.prod} radius={[0, 3, 3, 0]} barSize={7} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Technology breakdown */}
        <div className="dv2-widget">
          <div className="dv2-widget-title">Technology Counts</div>
          <div className="dv2-widget-sub">
            {technologyProjectCount} DEV projects across {techBreakdown.length} technologies · latest DEV build in range
          </div>
          {techBreakdown.length === 0 ? (
            <div className="dv2-empty">No technology data</div>
          ) : (
            <div className="dv2-hbar-list" style={{ marginTop: 8 }}>
              {techBreakdown.map((t, i) => (
                <div key={t.tech} className="dv2-tech-entry">
                  <div className="dv2-tech-count-row">
                    <div className="dv2-hbar-label" title={t.tech}
                      style={{ textTransform: "capitalize" }}>{t.tech}</div>
                    <div className="dv2-hbar-track">
                      <div className="dv2-hbar-fill"
                        style={{ width: `${technologyProjectCount ? Math.round((t.count / technologyProjectCount) * 100) : 0}%`,
                                 background: TECH_COLORS[i % TECH_COLORS.length] }} />
                    </div>
                    <strong className="dv2-tech-count">{t.count}</strong>
                    <button
                      type="button"
                      className="dv2-tech-expand"
                      aria-expanded={expandedTech === t.tech}
                      aria-label={`${expandedTech === t.tech ? "Hide" : "Show"} ${t.tech} projects`}
                      onClick={() => setExpandedTech((current) => current === t.tech ? "" : t.tech)}
                    >
                      {expandedTech === t.tech ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </button>
                  </div>
                  {expandedTech === t.tech ? (
                    <ul className="dv2-tech-project-list">
                      {(t.projects ?? []).map((project) => (
                        <li key={project.jobId}>
                          <Link to={`/deployments/${project.jobId}`}>{project.projectName}</Link>
                        </li>
                      ))}
                      {!(t.projects ?? []).length ? <li>No project details available</li> : null}
                    </ul>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Per-Project Resource Configuration (dev/uat/prod sub-rows) ── */}
      <div className="dv2-widget" style={{ marginTop: 0 }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 6 }}>
          <div>
            <div className="dv2-widget-title">Per-Project Resource Configuration</div>
            <div className="dv2-widget-sub">
              Latest build per project per environment · CPU and Memory in Kubernetes resource notation
            </div>
          </div>
          <ToggleLink showAll={tableShowAll} setShowAll={setTableShowAll}
            total={allProjectKeys.length} topN={TABLE_TOP_N} />
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="dv2-top-table">
            <thead>
              <tr>
                <th>Project</th>
                <th>Env</th>
                <th>Tech</th>
                <th>CPU Request</th>
                <th>CPU Limit</th>
                <th>Mem Request</th>
                <th>Mem Limit</th>
                <th>Replicas (min→max)</th>
                <th>Build #</th>
              </tr>
            </thead>
            <tbody>
              {shownKeys.map((projectName) => {
                const rows = grouped.get(projectName) ?? [];
                // always render dev → uat → prod; fill missing with null
                const envMap = Object.fromEntries(rows.map((r) => [r.env?.toLowerCase(), r]));
                const jobId  = rows[0]?.jobId;
                return ["dev", "uat", "prod"].map((env, idx) => {
                  const p = envMap[env] ?? null;
                  return (
                    <tr key={`${projectName}-${env}`}
                      style={idx === 0 ? { borderTop: "2px solid #e2e8f0" } : {}}>
                      {idx === 0 ? (
                        <td rowSpan={3}
                          style={{ fontWeight: 600, maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis",
                                   whiteSpace: "nowrap", verticalAlign: "top", paddingTop: 8 }}
                          title={projectName}>
                          <Link to={`/deployments/${jobId}`}
                            style={{ color: "var(--brand)", textDecoration: "none" }}
                            onMouseOver={e => e.currentTarget.style.textDecoration = "underline"}
                            onMouseOut={e => e.currentTarget.style.textDecoration = "none"}>
                            {projectName}
                          </Link>
                        </td>
                      ) : null}
                      <td><EnvPill env={env} /></td>
                      <td style={{ fontSize: 11, color: "var(--muted)", textTransform: "capitalize" }}>
                        {p?.technology || "–"}
                      </td>
                      <td style={{ fontFamily: "monospace", fontSize: 12 }}>{p?.cpuRequest || "–"}</td>
                      <td style={{ fontFamily: "monospace", fontSize: 12, fontWeight: 600, color: "#7c3aed" }}>
                        {p?.cpuLimit || "–"}
                      </td>
                      <td style={{ fontFamily: "monospace", fontSize: 12 }}>{p?.memRequest || "–"}</td>
                      <td style={{ fontFamily: "monospace", fontSize: 12, fontWeight: 600, color: "#2563eb" }}>
                        {p?.memLimit || "–"}
                      </td>
                      <td style={{ fontSize: 12, textAlign: "center" }}>
                        {p && (p.minReplicas !== "–" || p.maxReplicas !== "–")
                          ? `${p.minReplicas} → ${p.maxReplicas}`
                          : "–"}
                      </td>
                      <td style={{ fontSize: 11, color: "var(--muted-2)" }}>
                        {p?.buildNumber || "–"}
                      </td>
                    </tr>
                  );
                });
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

