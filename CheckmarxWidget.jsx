import { Fragment, useState } from "react";
import { Link } from "react-router-dom";
import { Minus, Plus } from "lucide-react";
import api from "../../api/client";
import { DISPLAY_TIMEZONE, formatDate, formatDateTime } from "../../utils/datetime";
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from "recharts";

const SEV_COLORS = {
  critical: "#dc2626",
  high:     "#ea580c",
  medium:   "#d97706",
  low:      "#16a34a",
  info:     "#2563eb",
};

const SEV_LABELS = {
  critical: "Critical",
  high:     "High",
  medium:   "Medium",
  low:      "Low",
  info:     "Info",
};

function shortWeek(d) {
  if (!d) return "";
  const dt = new Date(d);
  return `${dt.getMonth() + 1}/${dt.getDate()}`;
}

/** Format a Monday week-start date as "Mon D – Sun D" (or "– Today" for the current week) */
function weekRangeLabel(weekStart) {
  if (!weekStart) return "";
  const mon = new Date(weekStart);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  const fmt = (d) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const end = sun > today ? "Today" : fmt(sun);
  return `${fmt(mon)} – ${end}`;
}

function getMonday(value) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}

function buildWeeklyTrend(rows, dateFrom, dateTo) {
  const byWeek = new Map(rows.map((row) => [String(row.week).slice(0, 10), row]));
  if (!dateFrom || !dateTo) {
    return rows.map((row) => ({ ...row, weekStart: row.week, week: shortWeek(row.week) }));
  }

  const output = [];
  const endWeek = getMonday(dateTo);
  let week = getMonday(dateFrom);
  while (week <= endWeek) {
    const row = byWeek.get(week);
    output.push({
      ...(row || { critical: null, high: null, medium: null, low: null, total: null, scannedProjects: 0 }),
      weekStart: week,
      week: shortWeek(week),
    });
    const next = new Date(`${week}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 7);
    week = next.toISOString().slice(0, 10);
  }
  return output;
}

function WeeklyTooltip({ active, payload, cohortProjects = 0 }) {
  if (!active || !payload?.length) return null;
  const week = payload[0]?.payload;
  if (!week) return null;
  const scanned = Number(week.scannedProjects || 0);
  const cohort = Number(cohortProjects || 0);
  return (
    <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 6, padding: "8px 10px", fontSize: 11 }}>
      <strong>{weekRangeLabel(week.weekStart)}</strong>
      <div style={{ marginTop: 5, fontWeight: 600 }}>Latest project snapshots: {week.snapshotProjects ?? 0}</div>
      <div style={{ color: "#64748b", marginTop: 3 }}>New scans this week: {scanned}</div>
      {scanned === 0 && week.snapshotProjects > 0 ? <div style={{ color: "#64748b", marginTop: 3 }}>Using each project's latest available report</div> : null}
      {week.snapshotProjects < cohort ? <div style={{ color: "#64748b", marginTop: 3 }}>{cohort - week.snapshotProjects} projects have no report snapshot yet</div> : null}
      {[["critical", "Critical"], ["high", "High"], ["medium", "Medium"], ["low", "Low"]].map(([key, label]) => (
        <div key={key} style={{ display: "flex", gap: 12, justifyContent: "space-between", marginTop: 3 }}>
          <span style={{ color: SEV_COLORS[key] }}>{label}</span>
          <strong>{week[key] == null ? "-" : Number(week[key]).toLocaleString()}</strong>
        </div>
      ))}
    </div>
  );
}

const ENV_COLOR = { prod: "#16a34a", uat: "#d97706", dev: "#2563eb" };
const VULN_TOP_N = 5;

function historyKey(toolKey, row) {
  return `${toolKey}:${row.jobId}:${String(row.env || "").toLowerCase()}`;
}

function deviationDateLabel(row) {
  const value = String(row.deviationTillDate || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) return "NA";
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: DISPLAY_TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  return value >= today ? formatDate(value) : "NA";
}

function csvDeviationDate(row) {
  const value = String(row.deviationTillDate || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value ? "" : value;
}

function approvedDeviationCounts(row) {
  return deviationDateLabel(row) === "NA" ? null : row.approvedDeviationCounts;
}

function approvedDeviationTooltip(row) {
  const counts = approvedDeviationCounts(row);
  if (!counts) return "Approved deviation counts unavailable";
  return "Approved deviation counts (allowed limits)\n" + [
    ["critical", "Critical"], ["high", "High"], ["medium", "Medium"], ["low", "Low"], ["info", "Information"],
  ].map(([key, label]) => `${label}: ${counts[key] ?? "NA"}`).join("\n");
}

/** Download topVulnerable rows as CSV (base URL excluded — dev/uat/prod URLs cover it) */
function downloadVulnCsv(rows, toolKey) {
  const headers = [
    "Project", "Jenkins Job", "Env", "Technology", "Dev URL", "UAT URL", "Prod URL",
    "Critical", "High", "Medium", "Low", "Info", "Total", "Deviation Date", "Deviation Remark",
    "Approved Deviation Critical", "Approved Deviation High", "Approved Deviation Medium",
    "Approved Deviation Low", "Approved Deviation Information",
  ];
  const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [
    headers.join(","),
    ...rows.map((r) => [
      csvCell(r.projectName || ""),
      csvCell(r.jobName || "–"),
      csvCell(r.env        || "–"),
      csvCell(r.technology || "–"),
      csvCell(r.devUrl  || "NA"),
      csvCell(r.uatUrl  || "NA"),
      csvCell(r.prodUrl || "NA"),
      r.critical   ?? "NA",
      r.high       ?? "NA",
      r.medium     ?? "NA",
      r.low        ?? "NA",
      r.info       ?? "NA",
      r.total      ?? "NA",
      csvCell(csvDeviationDate(r)),
      csvCell(r.deviationRemark || ""),
      ...["critical", "high", "medium", "low", "info"].map((severity) => approvedDeviationCounts(r)?.[severity] ?? "NA"),
    ].join(",")),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = `${toolKey}-vulnerable-projects-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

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

function SortableHeader({ label, column, currentSort, currentOrder, onSort, filterValue, onFilter, inputWidth = 90 }) {
  const isActive = currentSort === column;
  return (
    <th style={{ minWidth: inputWidth, verticalAlign: "top" }}>
      <button
        type="button"
        onClick={() => onSort(column)}
        title={`Sort by ${label}`}
        style={{
          display: "flex", alignItems: "center", gap: 4, width: "100%", padding: 0,
          border: 0, background: "none", color: "inherit", font: "inherit", fontWeight: 700,
          cursor: "pointer", whiteSpace: "nowrap",
        }}
      >
        {label}
        <span style={{ fontSize: 10, opacity: isActive ? 1 : 0.4 }}>
          {isActive ? (currentOrder === "asc" ? "▲" : "▼") : "⇅"}
        </span>
      </button>
      <input
        type="text"
        value={filterValue}
        onChange={(event) => onFilter(column, event.target.value)}
        placeholder={`Search ${label}`}
        aria-label={`Filter by ${label}`}
        style={{
          display: "block", width: inputWidth, minWidth: 0, marginTop: 5, padding: "3px 5px",
          border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 10, fontWeight: 400,
          color: "var(--text)", background: "var(--bg)",
        }}
      />
    </th>
  );
}


export default function CheckmarxWidget({ data, toolName = "Checkmarx", toolKey = "checkmarx", dateFrom = "", dateTo = "", section = "severity" }) {
  const [showAllVuln, setShowAllVuln] = useState(false);
  const [expandedHistoryKey, setExpandedHistoryKey] = useState("");
  const [reportHistory, setReportHistory] = useState({});
  const [loadingHistoryKey, setLoadingHistoryKey] = useState("");
  const [historyErrors, setHistoryErrors] = useState({});
  const [sortColumn, setSortColumn] = useState("project");
  const [sortOrder, setSortOrder] = useState("asc");
  const [columnFilters, setColumnFilters] = useState({});
  const scanType = toolKey === "acunetix" ? "DAST" : toolKey === "prisma" ? "Container Security" : "SAST";

  const handleSort = (column) => {
    setSortColumn(column);
    setSortOrder(sortColumn === column && sortOrder === "asc" ? "desc" : "asc");
  };

  const handleFilter = (column, value) => {
    setColumnFilters((current) => ({ ...current, [column]: value }));
    setShowAllVuln(false);
  };

  const loadReportHistory = async (row, key = historyKey(toolKey, row)) => {
    if (loadingHistoryKey) return;
    setLoadingHistoryKey(key);
    setHistoryErrors((previous) => ({ ...previous, [key]: "" }));
    try {
      const { data: response } = await api.get(`/dashboard/v2/reports/${toolKey}/${row.jobId}/history`, {
        params: { env: String(row.env || "").toLowerCase() },
      });
      setReportHistory((previous) => ({ ...previous, [key]: response.items || [] }));
    } catch (error) {
      setHistoryErrors((previous) => ({ ...previous, [key]: error?.response?.data?.detail || "Unable to load report history." }));
    } finally {
      setLoadingHistoryKey("");
    }
  };

  const toggleReportHistory = async (row) => {
    const key = historyKey(toolKey, row);
    if (expandedHistoryKey === key) {
      setExpandedHistoryKey("");
      return;
    }
    setExpandedHistoryKey(key);
    if (Object.prototype.hasOwnProperty.call(reportHistory, key) || loadingHistoryKey === key) return;
    await loadReportHistory(row, key);
  };
  if (!data?.available) {
    return (
      <div className="dv2-widget" style={{ gridColumn: "1 / -1" }}>
        <div className="dv2-widget-title">{toolName} – {scanType}</div>
        <div className="dv2-empty">No {toolName} report data yet. Run the bootstrap endpoint to populate.</div>
      </div>
    );
  }

  const sev = data.severity ?? {};

  const sevData = Object.entries(sev)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => ({ name: SEV_LABELS[k] ?? k, value: v, key: k }));

  const trendData = buildWeeklyTrend(data.weeklyTrend ?? [], dateFrom, dateTo);

  return (
    <>
      {section === "severity" ? (
        <div className="dv2-widget">
          <div className="dv2-widget-title">{toolName}</div>
          <div className="dv2-widget-sub">
            Across {data.totalProjectsScanned} scanned project{data.totalProjectsScanned !== 1 ? "s" : ""} (latest scan per project)
          </div>

          {/* Mini stat row */}
          <div className="dv2-stat-row">
            {Object.entries(sev).map(([k, v]) => (
              <div key={k} className="dv2-stat-item">
                <div className="dv2-stat-item-label">{SEV_LABELS[k] ?? k}</div>
                <div
                  className="dv2-stat-item-value"
                  style={{ color: SEV_COLORS[k] }}
                >
                  {v.toLocaleString()}
                </div>
              </div>
            ))}
          </div>

          {sevData.length > 0 ? (
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie
                  data={sevData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={75}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {sevData.map((entry) => (
                    <Cell key={entry.key} fill={SEV_COLORS[entry.key] ?? "#94a3b8"} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => v.toLocaleString()} contentStyle={{ fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="dv2-empty">No vulnerabilities found</div>
          )}
        </div>
      ) : null}

      {section === "weekly" ? <div className="dv2-widget">
        <div className="dv2-widget-title">{toolName}</div>
        <div className="dv2-widget-sub">
          Projects identified in the selected range · each week carries the latest report available by week end
        </div>
        {trendData.length === 0 ? (
          <div className="dv2-empty">Not enough historical data yet</div>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={trendData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="week" tick={{ fontSize: 10, fill: "#64748b" }} />
              <YAxis tick={{ fontSize: 10, fill: "#64748b" }} allowDecimals={false} />
              <Tooltip content={<WeeklyTooltip cohortProjects={data.projectCohortCount ?? 0} />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {["critical", "high", "medium", "low"].map((k) => (
                <Bar key={k} dataKey={k} stackId="a" fill={SEV_COLORS[k]} name={SEV_LABELS[k]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        )}
        {trendData.length ? <div className="table-wrap" style={{ marginTop: 12 }}>
          <table className="dv2-top-table" aria-label={`${toolName} weekly project coverage`}>
            <thead><tr><th>Week</th><th>Snapshots Available</th><th>New Scans This Week</th><th>Findings at Week End</th></tr></thead>
            <tbody>{trendData.map((week) => <tr key={week.weekStart}>
              <td>{weekRangeLabel(week.weekStart)}</td>
              <td>{week.snapshotProjects ?? 0}</td>
              <td>{week.scannedProjects ?? 0}</td>
              <td>{week.snapshotProjects ? (week.total ?? 0).toLocaleString() : "No report snapshot"}</td>
            </tr>)}</tbody>
          </table>
        </div> : null}
      </div> : null}

      {section === "projects" ? <div className="dv2-widget" style={{ gridColumn: "1 / -1" }}>
        {(() => {
            const vulnRows = data.topVulnerable ?? [];
            const filterValues = (row) => ({
              project: row.projectName,
              job: row.jobName,
              technology: row.technology,
              url: row.baseUrl && row.baseUrl !== "–"
                ? `${row.baseUrl}${row.urlPath || "/"}`
                : "NA",
              critical: row.critical ?? "NA",
              high: row.high ?? "NA",
              medium: row.medium ?? "NA",
              low: row.low ?? "NA",
              info: row.info ?? "NA",
              total: row.total ?? "NA",
              deviation: deviationDateLabel(row),
            });
            const sortedRows = vulnRows.filter((row) => {
              const values = filterValues(row);
              return Object.entries(columnFilters).every(([column, filter]) =>
                String(values[column] ?? "").toLowerCase().includes(filter.trim().toLowerCase())
              );
            });

            sortedRows.sort((a, b) => {
              let valA, valB;
              switch (sortColumn) {
                case "project":
                  valA = (a.projectName || "").toLowerCase();
                  valB = (b.projectName || "").toLowerCase();
                  break;
                case "job":
                  valA = (a.jobName || "").toLowerCase();
                  valB = (b.jobName || "").toLowerCase();
                  break;
                case "technology":
                  valA = (a.technology || "").toLowerCase();
                  valB = (b.technology || "").toLowerCase();
                  break;
                case "url":
                  valA = (a.baseUrl || "").toLowerCase();
                  valB = (b.baseUrl || "").toLowerCase();
                  break;
                case "critical":
                  valA = Number(a.critical || 0);
                  valB = Number(b.critical || 0);
                  break;
                case "high":
                  valA = Number(a.high || 0);
                  valB = Number(b.high || 0);
                  break;
                case "medium":
                  valA = Number(a.medium || 0);
                  valB = Number(b.medium || 0);
                  break;
                case "low":
                  valA = Number(a.low || 0);
                  valB = Number(b.low || 0);
                  break;
                case "info":
                  valA = Number(a.info || 0);
                  valB = Number(b.info || 0);
                  break;
                case "total":
                  valA = Number(a.total || 0);
                  valB = Number(b.total || 0);
                  break;
                case "deviation":
                  valA = (a.deviationTillDate || "").slice(0, 10);
                  valB = (b.deviationTillDate || "").slice(0, 10);
                  return sortOrder === "asc" ? valA.localeCompare(valB) : valB.localeCompare(valA);
                default:
                  return 0;
              }
              
              if (typeof valA === "string" && typeof valB === "string") {
                return sortOrder === "asc" ? valA.localeCompare(valB) : valB.localeCompare(valA);
              }
              return sortOrder === "asc" ? valA - valB : valB - valA;
            });

            const shownRows = showAllVuln ? sortedRows : sortedRows.slice(0, VULN_TOP_N);
            const filteredRows = sortedRows;

            return (
              <>
                <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 12, gap: 12, flexWrap: "wrap" }}>
                  <div>
                    <div className="dv2-widget-title">{toolName}</div>
                    <div className="dv2-widget-sub">
                      Latest scan per project per env · click headers to sort
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0, flexWrap: "wrap" }}>
                    {vulnRows.length > 0 && (
                      <button
                        onClick={() => downloadVulnCsv(filteredRows, toolKey)}
                        title="Download data as CSV"
                        style={{
                          fontSize: 11, color: "#16a34a", background: "#f0fdf4",
                          border: "1px solid #bbf7d0", borderRadius: 4,
                          cursor: "pointer", padding: "2px 8px", whiteSpace: "nowrap",
                        }}
                      >
                        ⬇ CSV
                      </button>
                    )}
                    {sortedRows.length > VULN_TOP_N && (
                      <button
                        onClick={() => setShowAllVuln((s) => !s)}
                        style={{
                          fontSize: 11, color: "#2563eb", background: "none",
                          border: "none", cursor: "pointer", whiteSpace: "nowrap",
                          textDecoration: "underline", padding: 0,
                        }}
                      >
                        {showAllVuln ? "Show less" : `View more (${sortedRows.length})`}
                      </button>
                    )}
                  </div>
                </div>

                {vulnRows.length === 0 ? (
                  <div className="dv2-empty">No vulnerability data</div>
                ) : sortedRows.length === 0 ? (
                  <div className="dv2-empty">No projects match the selected filters</div>
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table className="dv2-top-table">
                      <thead>
                        <tr>
                          {[
                            ["Project", "project", 140],
                            ["Jenkins Job", "job", 130],
                            ["Technology", "technology", 110],
                            ["URL", "url", 170],
                            ["C", "critical", 55],
                            ["H", "high", 55],
                            ["M", "medium", 55],
                            ["L", "low", 55],
                            ["I", "info", 55],
                            ["Total", "total", 65],
                            ["Deviation Date", "deviation", 120],
                          ].map(([label, column, width]) => (
                            <SortableHeader
                              key={column}
                              label={label}
                              column={column}
                              currentSort={sortColumn}
                              currentOrder={sortOrder}
                              onSort={handleSort}
                              filterValue={columnFilters[column] || ""}
                              onFilter={handleFilter}
                              inputWidth={width}
                            />
                          ))}
                          <th style={{ cursor: "default" }}>History</th>
                        </tr>
                      </thead>
                      <tbody>
                        {shownRows.map((p, idx) => {
                            const key = historyKey(toolKey, p);
                            const isExpanded = expandedHistoryKey === key;
                            const historyLoading = loadingHistoryKey === key;
                            const historyItems = reportHistory[key] || [];
                            const displayUrl = p.baseUrl && p.baseUrl !== "–"
                              ? `${p.baseUrl}${p.urlPath || "/"}`
                              : "NA";
                            return (
                            <Fragment key={key}>
                            <tr>
                              <td style={{ fontWeight: 600, maxWidth: 160, overflow: "hidden",
                                textOverflow: "ellipsis", whiteSpace: "nowrap",
                                verticalAlign: "top" }}
                                title={p.projectName}>
                                <Link to={`/deployments/${p.jobId}`}
                                  style={{ color: "var(--brand)", textDecoration: "none" }}
                                  onMouseOver={e => e.currentTarget.style.textDecoration = "underline"}
                                  onMouseOut={e => e.currentTarget.style.textDecoration = "none"}>
                                  {p.projectName}
                                </Link>
                              </td>
                              <td style={{ fontSize: 11, color: "var(--muted)", maxWidth: 130, overflow: "hidden",
                                textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={p.jobName || "–"}>
                                {p.jobName || "–"}
                              </td>
                              <td style={{ fontSize: 11, color: "var(--muted)", textTransform: "capitalize" }}>
                                {p.technology || "–"}
                              </td>
                              <td style={{ fontSize: 11, color: "var(--muted)", maxWidth: 180, overflow: "hidden",
                                textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={displayUrl}>
                                {displayUrl}
                              </td>
                              <td style={{ color: SEV_COLORS.critical, fontWeight: 600 }}>{p.critical ?? "NA"}</td>
                              <td style={{ color: SEV_COLORS.high,     fontWeight: 600 }}>{p.high ?? "NA"}</td>
                              <td style={{ color: SEV_COLORS.medium,   fontWeight: 600 }}>{p.medium ?? "NA"}</td>
                              <td style={{ color: SEV_COLORS.low,      fontWeight: 600 }}>{p.low ?? "NA"}</td>
                              <td style={{ color: SEV_COLORS.info,     fontWeight: 600 }}>{p.info ?? "NA"}</td>
                              <td style={{ fontWeight: 700 }}>{p.total ?? "NA"}</td>
                              <td>{deviationDateLabel(p) === "NA" ? "NA" : (
                                <span
                                  tabIndex={0}
                                  title={approvedDeviationTooltip(p)}
                                  aria-label={`${deviationDateLabel(p)}. ${approvedDeviationTooltip(p)}`}
                                  style={{ cursor: "help", textDecoration: "underline dotted", textUnderlineOffset: 3 }}
                                >{deviationDateLabel(p)}</span>
                              )}</td>
                              <td>
                                <button
                                  type="button"
                                  className="dv2-history-toggle"
                                  aria-label={`${isExpanded ? "Hide" : "Show"} report history for ${p.projectName} ${p.env}`}
                                  aria-expanded={isExpanded}
                                  title={`${isExpanded ? "Hide" : "Show"} latest four reports`}
                                  disabled={Boolean(loadingHistoryKey && loadingHistoryKey !== key)}
                                  onClick={() => toggleReportHistory(p)}
                                >
                                  {isExpanded ? <Minus size={15} /> : <Plus size={15} />}
                                </button>
                              </td>
                            </tr>
                            {isExpanded ? <tr className="dv2-history-expanded-row">
                              <td colSpan={12}>
                                {historyLoading ? <div className="dv2-empty" role="status">Loading latest reports…</div> : null}
                                {historyErrors[key] ? <div className="dv2-history-error" role="alert">{historyErrors[key]} <button type="button" disabled={Boolean(loadingHistoryKey)} onClick={() => loadReportHistory(p, key)}>Retry</button></div> : null}
                                {!historyLoading && !historyErrors[key] && !historyItems.length ? <div className="dv2-empty">No report history for this environment</div> : null}
                                {!historyLoading && historyItems.length ? <div style={{ overflowX: "auto" }}>
                                  <table className="dv2-top-table dv2-history-table" aria-label={`${toolName} latest report history for ${p.projectName} ${p.env}`}>
                                    <thead><tr><th>Report Time</th><th>Report</th><th>Build</th><th>Critical</th><th>High</th><th>Medium</th><th>Low</th><th>Information</th><th>Total</th></tr></thead>
                                    <tbody>{historyItems.map((item) => <tr key={item.reportId}>
                                      <td>{formatDateTime(item.reportTime)}</td><td>{item.fileName || "-"}</td><td>{item.buildNumber || "-"}</td>
                                      <td>{item.critical}</td><td>{item.high}</td><td>{item.medium}</td><td>{item.low}</td><td>{item.info}</td><td>{item.total}</td>
                                    </tr>)}</tbody>
                                  </table>
                                </div> : null}
                              </td>
                            </tr> : null}
                            </Fragment>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      : null}
    </>
  );
}
