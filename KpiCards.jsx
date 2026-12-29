/**
 * KPI cards driven by the selected date range.
 *
 * DATA LOGIC
 * ──────────
 * activeProjects   : COUNT(DISTINCT jenkins_job_id) FROM jenkins_job_build WHERE created_at IN range
 *                    Shows projects that actually fired a build in the selected period.
 *
 * buildsInRange    : COUNT(*) FROM jenkins_job_build WHERE created_at IN range, grouped by env.
 *
 */
export default function KpiCards({ overview, resources, ranged = false }) {
  const builds    = overview?.buildsInRange ?? {};
  const res       = resources ?? {};

  const coveragePct = res.coveragePct ?? null;

  const cards = [
    {
      label: "Active Projects",
      value: overview?.activeProjects ?? "-",
      sub: "Projects with builds in selected period",
      accent: "accent-navy",
    },
    {
      label: "Builds in Period",
      value: builds.total ?? "-",
      sub: `Dev ${builds.dev ?? 0} · UAT ${builds.uat ?? 0} · Prod ${builds.prod ?? 0}`,
      accent: "accent-red",
    },
    {
      label: ranged ? "Project Team Users" : "Active Users",
      value: res.totalActiveUsers ?? "-",
      sub: ranged ? "Active users assigned to projects with builds in period" : `${res.assignedUsers ?? 0} assigned · ${res.unassignedUsers ?? 0} without projects`,
      accent: "accent-blue",
    },
    {
      label: "Project Coverage",
      value: coveragePct !== null ? `${coveragePct}%` : "-",
      sub: `${res.projectsWithUsers ?? 0} of ${res.totalProjects ?? 0} ${ranged ? "projects active in period" : "projects"} have a team`,
      accent: coveragePct !== null && coveragePct >= 80 ? "accent-ok" : "accent-warn",
    },
  ];

  return (
    <div className="dv2-kpi-grid">
      {cards.map((c) => (
        <div key={c.label} className={`dv2-kpi-card ${c.accent}`}>
          <div className="dv2-kpi-label">{c.label}</div>
          <div className="dv2-kpi-value">{c.value}</div>
          <div className="dv2-kpi-sub">{c.sub}</div>
        </div>
      ))}
    </div>
  );
}

