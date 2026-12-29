import { useState } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from "recharts";

const ENV_COLORS = { dev: "#2563eb", uat: "#d97706", prod: "#16a34a" };
const TOP_N = 5;

function shortDate(d) {
  if (!d) return "";
  const dt = new Date(d);
  return `${dt.getMonth() + 1}/${dt.getDate()}`;
}

/** Tooltip shown on hover — dark card with dev/uat/prod breakdown */
function EnvTooltip({ p }) {
  return (
    <div style={{
      position: "absolute", right: "calc(100% + 8px)", top: "50%",
      transform: "translateY(-50%)", zIndex: 200,
      background: "#1e293b", color: "#f8fafc",
      borderRadius: 6, padding: "7px 12px",
      fontSize: 11, whiteSpace: "nowrap",
      boxShadow: "0 4px 16px rgba(0,0,0,0.22)",
      pointerEvents: "none",
    }}>
      <div style={{ fontWeight: 700, marginBottom: 4, color: "#cbd5e1", fontSize: 10 }}>
        ENV BREAKDOWN
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {[["Dev", "dev"], ["UAT", "uat"], ["Prod", "prod"]].map(([label, key]) => (
          <div key={key} style={{ display: "flex", justifyContent: "space-between", gap: 20 }}>
            <span style={{ color: ENV_COLORS[key] }}>{label}</span>
            <span style={{ fontWeight: 700 }}>{p[key] ?? 0}</span>
          </div>
        ))}
        <div style={{ borderTop: "1px solid #334155", marginTop: 3, paddingTop: 3,
          display: "flex", justifyContent: "space-between", gap: 20 }}>
          <span style={{ color: "#94a3b8" }}>Total</span>
          <span style={{ fontWeight: 700 }}>{p.buildCount}</span>
        </div>
      </div>
    </div>
  );
}

export default function DeploymentTrend({ trend = [], topProjects = [] }) {
  const [showAll,        setShowAll]        = useState(false);
  const [hoveredProject, setHoveredProject] = useState(null);

  const chartData = trend.map((d) => ({ ...d, date: shortDate(d.date) }));
  const displayed = showAll ? topProjects : topProjects.slice(0, TOP_N);
  const maxBuild  = Math.max(...(topProjects.map((p) => p.buildCount) || [1]), 1);

  return (
    <div className="dv2-row-2">
      {/* Line chart */}
      <div className="dv2-widget">
        <div className="dv2-widget-title">Deployment Trend</div>
        <div className="dv2-widget-sub">Daily builds by environment – selected date range</div>
        {chartData.length === 0 ? (
          <div className="dv2-empty">No deployment data for this period</div>
        ) : (
          <div className="dv2-chart-area">
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={chartData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#64748b" }} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 10, fill: "#64748b" }} allowDecimals={false} />
                <Tooltip contentStyle={{ fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {["dev", "uat", "prod"].map((env) => (
                  <Line
                    key={env}
                    type="monotone"
                    dataKey={env}
                    stroke={ENV_COLORS[env]}
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Top active projects — hover for env breakdown */}
      <div className="dv2-widget">
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
          <div>
            <div className="dv2-widget-title">Most Active Projects</div>
            <div className="dv2-widget-sub">
              Top {TOP_N} by build count · hover for dev / uat / prod breakdown
            </div>
          </div>
          {topProjects.length > TOP_N && (
            <button
              onClick={() => setShowAll((s) => !s)}
              style={{
                fontSize: 11, color: "#2563eb", background: "none",
                border: "none", cursor: "pointer", whiteSpace: "nowrap",
                textDecoration: "underline", padding: 0,
              }}
            >
              {showAll ? "Show less" : `View all (${topProjects.length})`}
            </button>
          )}
        </div>

        {topProjects.length === 0 ? (
          <div className="dv2-empty">No build activity recorded</div>
        ) : (
          <div className="dv2-hbar-list" style={{ marginTop: 8 }}>
            {displayed.map((p) => (
              <div
                key={p.projectName}
                className="dv2-hbar-row"
                style={{ alignItems: "center", cursor: "default" }}
                onMouseEnter={() => setHoveredProject(p.projectName)}
                onMouseLeave={() => setHoveredProject(null)}
              >
                <div className="dv2-hbar-label" title={p.projectName}>{p.projectName}</div>
                <div className="dv2-hbar-track">
                  <div
                    className="dv2-hbar-fill"
                    style={{ width: `${Math.round((p.buildCount / maxBuild) * 100)}%` }}
                  />
                </div>
                {/* Count + env tooltip anchor */}
                <div style={{ position: "relative", flexShrink: 0 }}>
                  <span
                    className="dv2-hbar-count"
                    style={{ cursor: "help", borderBottom: "1px dashed var(--muted-2)" }}
                  >
                    {p.buildCount}
                  </span>
                  {hoveredProject === p.projectName && <EnvTooltip p={p} />}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
