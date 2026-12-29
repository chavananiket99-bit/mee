import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";

const COLORS = { pass: "#16a34a", fail: "#dc2626", allowed: "#2563eb", blocked: "#dc2626", unknown: "#d97706" };

export default function LicenseAuditWidget({ data }) {
  if (!data?.available) {
    return (
      <div className="dv2-widget">
        <div className="dv2-widget-title">License Audit</div>
        <div className="dv2-empty">No license audit data yet.</div>
      </div>
    );
  }

  const decisionData = [
    { name: "Pass", value: data.passCount ?? 0, fill: COLORS.pass },
    { name: "Fail", value: data.failCount ?? 0, fill: COLORS.fail },
  ].filter((d) => d.value > 0);

  const packageData = [
    { name: "Allowed",  value: data.allowedPackages ?? 0, fill: COLORS.allowed },
    { name: "Blocked",  value: data.blockedPackages ?? 0, fill: COLORS.blocked },
    { name: "Unknown",  value: data.unknownLicenses ?? 0, fill: COLORS.unknown },
  ].filter((d) => d.value > 0);

  return (
    <div className="dv2-row-2">
      {/* Project decision */}
      <div className="dv2-widget">
        <div className="dv2-widget-title">License Audit – Project Decision</div>
        <div className="dv2-widget-sub">
          PASS / FAIL per project — {data.totalProjects} project{data.totalProjects !== 1 ? "s" : ""} evaluated
        </div>

        <div className="dv2-stat-row">
          <div className="dv2-stat-item">
            <div className="dv2-stat-item-label">Pass</div>
            <div className="dv2-stat-item-value ok">{data.passCount ?? 0}</div>
          </div>
          <div className="dv2-stat-item">
            <div className="dv2-stat-item-label">Fail</div>
            <div className="dv2-stat-item-value red">{data.failCount ?? 0}</div>
          </div>
          <div className="dv2-stat-item">
            <div className="dv2-stat-item-label">Total</div>
            <div className="dv2-stat-item-value">{data.totalProjects ?? 0}</div>
          </div>
        </div>

        {decisionData.length > 0 ? (
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie
                data={decisionData}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={75}
                paddingAngle={4}
                dataKey="value"
              >
                {decisionData.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="dv2-empty">All projects passing</div>
        )}
      </div>

      {/* Package breakdown */}
      <div className="dv2-widget">
        <div className="dv2-widget-title">License Audit – Package Breakdown</div>
        <div className="dv2-widget-sub">
          {(data.totalPackages ?? 0).toLocaleString()} total packages across all scanned projects
        </div>

        <div className="dv2-stat-row">
          <div className="dv2-stat-item">
            <div className="dv2-stat-item-label">Allowed</div>
            <div className="dv2-stat-item-value blue">{(data.allowedPackages ?? 0).toLocaleString()}</div>
          </div>
          <div className="dv2-stat-item">
            <div className="dv2-stat-item-label">Blocked</div>
            <div className="dv2-stat-item-value red">{(data.blockedPackages ?? 0).toLocaleString()}</div>
          </div>
          <div className="dv2-stat-item">
            <div className="dv2-stat-item-label">Unknown</div>
            <div className="dv2-stat-item-value warn">{(data.unknownLicenses ?? 0).toLocaleString()}</div>
          </div>
        </div>

        {packageData.length > 0 ? (
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie
                data={packageData}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={75}
                paddingAngle={4}
                dataKey="value"
              >
                {packageData.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="dv2-empty">No package data</div>
        )}
      </div>
    </div>
  );
}
