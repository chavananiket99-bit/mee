import { useEffect, useState } from "react";

import api from "../api/client";
import { useNotification } from "../contexts/NotificationContext";
import DashboardV2Section from "../components/dashboard/DashboardV2Section";

export default function DashboardPage() {
  const { notifyError } = useNotification();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api
      .get("/dashboard/stats")
      .then(({ data }) => setStats(data))
      .catch(() => notifyError("Unable to load dashboard stats"));
  }, [notifyError]);

  return (
    <div className="portal-page-shell">
      <section
        className="panel portal-section-panel deployment-title-band"
        style={{ marginBottom: 16 }}
      >
        <div className="deployment-title-band-inner">
          <div className="deployment-title-group">
            {/* <span className="deployment-title-icon" /> */}
            <div>
              <span className="deployment-title-main">Dashboard Overview</span>
              <p className="deployment-title-sub">
                Track deployment activity, build counts, and release trends at a
                glance
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="portal-overview-card">
        <div className="portal-overview-header">
          <span>DEPLOYMENT OVERVIEW</span>
        </div>

        <div className="portal-overview-grid">
          <div className="portal-overview-item">
            <h3 className="all-job">All Job Count</h3>
            <p>Total across all time</p>
            <strong>{stats ? (stats.totalJobs ?? 0) : "-"}</strong>
          </div>
          <div className="portal-overview-item">
            <h3 className="dev">Dev Deployments</h3>
            <p>Last 15 days</p>
            <strong>{stats ? (stats.devBuilds15Days ?? 0) : "-"}</strong>
          </div>
          <div className="portal-overview-item">
            <h3 className="uat">UAT Deployments</h3>
            <p>Last 15 days</p>
            <strong>{stats ? (stats.uatBuilds15Days ?? 0) : "-"}</strong>
          </div>
          <div className="portal-overview-item">
            <h3 className="prod">Prod Deployments</h3>
            <p>Last 15 days</p>
            <strong>{stats ? (stats.prodBuilds15Days ?? 0) : "-"}</strong>
          </div>
        </div>
      </div>

      {/* ── V2 Extended Dashboard ── new section, zero changes above ── */}
      <DashboardV2Section />
    </div>
  );
}
