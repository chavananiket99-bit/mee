import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  Clock3,
  LayoutDashboard,
  RefreshCw,
  ServerCog,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../../api/client";
import { errorMessage, formatDate } from "./inventoryUtils";
import "./inventory.css";

const CHART_COLORS = [
  "#E31837",
  "#1D3557",
  "#D97706",
  "#64748B",
  "#2563EB",
  "#059669",
];

function countLabel(value) {
  return new Intl.NumberFormat().format(value || 0);
}

function displayLabel(value) {
  return String(value || "Not specified")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function KpiCard({ icon: Icon, label, value, detail, tone = "navy", to }) {
  const content = (
    <>
      <span className={`inv-dashboard-kpi-icon ${tone}`}>
        <Icon size={20} />
      </span>
      <span className="inv-dashboard-kpi-copy">
        <span className="inv-dashboard-kpi-label">{label}</span>
        <strong>{countLabel(value)}</strong>
        <small>{detail}</small>
      </span>
      {to && <ArrowRight className="inv-dashboard-kpi-arrow" size={18} />}
    </>
  );
  return to ? (
    <Link className={`inv-dashboard-kpi ${tone}`} to={to}>
      {content}
    </Link>
  ) : (
    <article className={`inv-dashboard-kpi ${tone}`}>{content}</article>
  );
}

function EmptyChart({ children = "No inventory data available yet." }) {
  return <div className="inv-dashboard-empty-chart">{children}</div>;
}

function DistributionBars({ data, colors = CHART_COLORS, onSelect }) {
  if (!data?.length) return <EmptyChart />;
  const total = data.reduce((sum, item) => sum + item.count, 0);
  return (
    <div className="inv-dashboard-bars">
      {data.map((item, index) => {
        const percentage = total ? Math.round((item.count / total) * 100) : 0;
        const body = (
          <>
            <div className="inv-dashboard-bar-label">
              <span>{item.label}</span>
              <strong>{item.count}</strong>
            </div>
            <div className="inv-dashboard-bar-track">
              <span
                style={{
                  width: `${percentage}%`,
                  backgroundColor: colors[index % colors.length],
                }}
              />
            </div>
          </>
        );
        return onSelect ? (
          <button
            key={`${item.label}-${index}`}
            type="button"
            className={`inv-dashboard-bar-row${item.id ? " is-link" : ""}`}
            onClick={() => onSelect(item)}
            disabled={!item.id}
          >
            {body}
          </button>
        ) : (
          <div key={`${item.label}-${index}`} className="inv-dashboard-bar-row">
            {body}
          </div>
        );
      })}
    </div>
  );
}

function SixRStrategyCards({ sixRData, options, onSelect }) {
  return (
    <div className="inv-dashboard-six-r-cards">
      {options
        .filter((strategy) => strategy.id <= 6)
        .map((strategy) => {
          const count = sixRData?.[strategy.id] || 0;
          return (
            <button
              key={strategy.id}
              type="button"
              className="inv-dashboard-six-r-card"
              onClick={() => onSelect(strategy)}
              disabled={!count}
              aria-label={`View ${count} applications with ${strategy.dashboard_label || strategy.label} strategy`}
            >
              <div className="inv-dashboard-six-r-header">
                <h3>{strategy.dashboard_label || strategy.label}</h3>
                <span className="inv-dashboard-six-r-count">
                  {countLabel(count)}
                </span>
              </div>
              <p className="inv-dashboard-six-r-description">
                {strategy.description}
              </p>
            </button>
          );
        })}
    </div>
  );
}

function VaptStatusCards({ vaptData, options, onSelect }) {
  return (
    <div className="inv-dashboard-six-r-cards">
      {options.map((status) => {
        const count = vaptData?.[status.id] || 0;
        return (
          <button
            key={status.id}
            type="button"
            className="inv-dashboard-six-r-card"
            onClick={() => onSelect(status)}
            disabled={!count}
            aria-label={`View ${count} applications with ${status.label} VAPT status`}
          >
            <div className="inv-dashboard-six-r-header">
              <h3>{status.label}</h3>
              <span className="inv-dashboard-six-r-count">
                {countLabel(count)}
              </span>
            </div>
            <p className="inv-dashboard-six-r-description">
              {status.description}
            </p>
          </button>
        );
      })}
    </div>
  );
}

function InternetFacingCards({ internetFacingData, options, onSelect }) {
  return (
    <div className="inv-dashboard-six-r-cards">
      {options.map((option) => {
        const count = internetFacingData?.[String(option.id)] || 0;
        return (
          <button
            key={option.id}
            type="button"
            className="inv-dashboard-six-r-card"
            onClick={() => onSelect(option)}
            disabled={!count}
            aria-label={`View ${count} ${option.dashboard_label || option.label} applications`}
          >
            <div className="inv-dashboard-six-r-header">
              <h3>{option.dashboard_label || option.label}</h3>
              <span className="inv-dashboard-six-r-count">
                {countLabel(count)}
              </span>
            </div>
            <p className="inv-dashboard-six-r-description">
              {option.description}
            </p>
          </button>
        );
      })}
    </div>
  );
}

function ApplicationTypeCards({ appTypeData, onSelect }) {
  const applicationTypes = appTypeData?.items || appTypeData?.top_5 || [];

  return (
    <div className="inv-dashboard-six-r-cards">
      {applicationTypes.map((type) => (
        <button
          key={type.id}
          type="button"
          className="inv-dashboard-six-r-card"
          onClick={() => onSelect(type)}
          disabled={!type.count}
          aria-label={`View ${type.count} ${type.name} applications`}
        >
          <div className="inv-dashboard-six-r-header">
            <h3>{type.name}</h3>
            <span className="inv-dashboard-six-r-count">
              {countLabel(type.count)}
            </span>
          </div>
          <p className="inv-dashboard-six-r-description">
            Applications of this type
          </p>
        </button>
      ))}
    </div>
  );
}

function ChartPanel({ title, subtitle, action, className = "", children }) {
  return (
    <section className={`inv-dashboard-panel ${className}`}>
      <div className="inv-dashboard-panel-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function InventoryStatusChart({ data }) {
  const chartData = data.map((item) => ({
    ...item,
    label: displayLabel(item.label),
  }));
  if (!chartData.length) return <EmptyChart />;
  return (
    <div className="inv-dashboard-status-chart">
      <div
        className="inv-dashboard-pie-wrap"
        aria-label="Application status distribution"
      >
        <ResponsiveContainer width="100%" height={230}>
          <PieChart>
            <Pie
              data={chartData}
              dataKey="count"
              nameKey="label"
              innerRadius={66}
              outerRadius={91}
              paddingAngle={3}
            >
              {chartData.map((item, index) => (
                <Cell
                  key={item.label}
                  fill={CHART_COLORS[index % CHART_COLORS.length]}
                />
              ))}
            </Pie>
            <Tooltip
              formatter={(value) => [countLabel(value), "Applications"]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="inv-dashboard-chart-legend">
        {chartData.map((item, index) => (
          <div key={item.label}>
            <span
              className="inv-dashboard-legend-dot"
              style={{
                backgroundColor: CHART_COLORS[index % CHART_COLORS.length],
              }}
            />
            <span>{item.label}</span>
            <strong>{item.count}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function InventoryDashboard() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/inventory/applications/dashboard");
      setSummary(data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const statusCounts = useMemo(
    () =>
      Object.fromEntries(
        (summary?.by_status || []).map((item) => [item.label, item.count]),
      ),
    [summary],
  );

  const goToStatus = (status) =>
    navigate(`/inventory?status=${encodeURIComponent(status)}`);
  const goToSector = (sector) => {
    if (!sector.id) return;
    navigate(
      `/inventory?rollout_sector_id=${encodeURIComponent(sector.id)}&sector=${encodeURIComponent(sector.label)}`,
    );
  };
  const goToApplicationType = (type) =>
    navigate(`/inventory?application_type_id=${encodeURIComponent(type.id)}`);
  const goToStrategy = (item) =>
    navigate(`/inventory?strategy=${encodeURIComponent(item.id)}`);
  const goToVaptStatus = (item) =>
    navigate(`/inventory?vapt_status=${encodeURIComponent(item.id)}`);
  const goToInternetFacing = (item) =>
    navigate(`/inventory?internet_facing=${encodeURIComponent(item.id)}`);

  return (
    <div className="inv inv-dashboard">
      <header className="inv-dashboard-header">
        <div className="inv-dashboard-title">
          <div className="inv-eyebrow">APPLICATION PORTFOLIO</div>
          <h1>Inventory Dashboard</h1>
          <p>
            See ownership, technology and environment coverage across your
            application inventory.
          </p>
        </div>
        <div className="inv-dashboard-actions">
          <button type="button" onClick={load} disabled={loading}>
            <RefreshCw size={15} className={loading ? "is-spinning" : ""} />
            {loading ? "Refreshing" : "Refresh"}
          </button>
          <Link className="inv-dashboard-primary-link" to="/inventory">
            <Boxes size={16} />
            Application catalog
          </Link>
        </div>
      </header>

      {error && (
        <div className="inv-error" role="alert">
          {error}
        </div>
      )}

      {loading && !summary ? (
        <div
          className="inv-dashboard-loading"
          role="status"
          aria-label="Loading inventory dashboard"
        >
          <div className="inv-dashboard-loading-hero" />
          <div className="inv-dashboard-loading-grid">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} />
            ))}
          </div>
        </div>
      ) : (
        summary && (
          <>
            {/*<section className="inv-dashboard-hero">
            <div className="inv-dashboard-hero-copy">
              <span><LayoutDashboard size={17} /> Portfolio snapshot</span>
              <h2>Your application landscape in one view</h2>
              <p>
                {summary.total_components
                  ? `${countLabel(summary.total_components)} components are mapped across ${countLabel(summary.total_applications)} applications.`
                  : "Add component and environment details to enrich your portfolio insights."}
              </p>
            </div>
            <Link to="/inventory">
              Review inventory <ArrowRight size={16} />
            </Link>
          </section>*/}

            <section
              className="inv-dashboard-kpis"
              aria-label="Inventory key metrics"
            >
              <KpiCard
                icon={Boxes}
                label="Total applications"
                value={summary.total_applications}
                detail="Applications in your scope"
                tone="navy"
                to="/inventory"
              />
              <KpiCard
                icon={CheckCircle2}
                label="Published"
                value={statusCounts.published}
                detail="Ready and published"
                tone="green"
                to="/inventory?status=published"
              />
              {/* <KpiCard icon={ServerCog} label="Components" value={summary.total_components} detail="Tracked application layers" tone="blue" />*/}
              <KpiCard
                icon={AlertTriangle}
                label="Needs attention"
                value={summary.attention_count}
                detail="Missing profile or environment data"
                tone="red"
              />
            </section>
            <ChartPanel
              title="Application Type"
              subtitle="Distribution across different application categories and types"
            >
              <ApplicationTypeCards
                appTypeData={summary.by_application_type}
                onSelect={goToApplicationType}
              />
            </ChartPanel>
            <ChartPanel
              title="6 R Strategy"
              subtitle="Application distribution across migration strategies"
            >
              <SixRStrategyCards
                sixRData={summary.by_strategy}
                options={summary.inventory_options.modernization_strategy}
                onSelect={goToStrategy}
              />
            </ChartPanel>

            <ChartPanel
              title="VAPT Status"
              subtitle="Application vulnerability assessment and penetration testing status"
            >
              <VaptStatusCards
                vaptData={summary.by_vapt_status}
                options={summary.inventory_options.vapt_status}
                onSelect={goToVaptStatus}
              />
            </ChartPanel>

            <ChartPanel
              title="Internet Facing"
              subtitle="Applications classification by internet exposure"
            >
              <InternetFacingCards
                internetFacingData={summary.by_internet_facing}
                options={summary.inventory_options.internet_facing}
                onSelect={goToInternetFacing}
              />
            </ChartPanel>

            <div className="inv-dashboard-grid inv-dashboard-grid-main">
              <ChartPanel
                title="Application status"
                subtitle="Lifecycle state across accessible applications"
              >
                <InventoryStatusChart data={summary.by_status} />
                <div className="inv-dashboard-status-actions">
                  {summary.by_status.map((item) => (
                    <button
                      type="button"
                      key={item.label}
                      onClick={() => goToStatus(item.label)}
                    >
                      View {displayLabel(item.label)} <ArrowRight size={13} />
                    </button>
                  ))}
                </div>
              </ChartPanel>

              <ChartPanel
                title="Application rollout sector"
                subtitle="Application usage by sector"
              >
                <DistributionBars
                  data={summary.by_sector}
                  onSelect={goToSector}
                />
              </ChartPanel>
            </div>

            <ChartPanel
              title="Environment readiness"
              subtitle="Current lifecycle coverage of each component environment"
              className="inv-dashboard-environment-panel"
              action={
                <Link to="/inventory">
                  View all applications <ArrowRight size={14} />
                </Link>
              }
            >
              {summary.by_environment.some((item) => item.total) ? (
                <div className="inv-dashboard-table-wrap">
                  <table className="inv-dashboard-table">
                    <thead>
                      <tr>
                        <th>Environment</th>
                        {summary.inventory_options.environment_status.map(
                          (status) => (
                            <th key={status.id}>{status.label}</th>
                          ),
                        )}
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.by_environment.map((environment) => (
                        <tr key={environment.stage}>
                          <td>
                            <span
                              className={`inv-dashboard-env-tag ${environment.stage.toLowerCase()}`}
                            >
                              {environment.stage}
                            </span>
                          </td>
                          {summary.inventory_options.environment_status.map(
                            (status) => {
                              const key = status.value;
                              return (
                                <td key={status.id}>
                                  <span
                                    className={
                                      environment[key]
                                        ? `env-status-${key}`
                                        : ""
                                    }
                                  >
                                    {environment[key]}
                                  </span>
                                </td>
                              );
                            },
                          )}
                          <td>
                            <strong>{environment.total}</strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyChart>
                  Environment records will appear after components are
                  configured.
                </EmptyChart>
              )}
            </ChartPanel>

            <div className="inv-dashboard-grid">
              <ChartPanel
                title="Technology mix"
                subtitle="Technologies recorded on active components"
              >
                {summary.by_technology.length ? (
                  <div className="inv-dashboard-horizontal-chart">
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart
                        data={summary.by_technology.slice(0, 7)}
                        layout="vertical"
                        margin={{ left: 8, right: 28, top: 8, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          horizontal={false}
                          stroke="#E2E8F0"
                        />
                        <XAxis
                          type="number"
                          allowDecimals={false}
                          tick={{ fill: "#64748B", fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="label"
                          width={96}
                          tick={{ fill: "#1D3557", fontSize: 12 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip cursor={{ fill: "#FFF5F7" }} />
                        <Bar
                          dataKey="count"
                          fill="#E31837"
                          radius={[0, 5, 5, 0]}
                          maxBarSize={26}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <EmptyChart>
                    Technology details will appear as components are recorded.
                  </EmptyChart>
                )}
              </ChartPanel>

              <ChartPanel
                title="Infrastructure footprint"
                subtitle="Hosting and provider information from environments"
              >
                <div className="inv-dashboard-infrastructure">
                  <div>
                    <h3>Hosting model</h3>
                    <DistributionBars data={summary.by_hosting.slice(0, 5)} />
                  </div>
                  <div>
                    <h3>Cloud / infrastructure provider</h3>
                    <DistributionBars
                      data={summary.by_provider.slice(0, 5)}
                      colors={["#1D3557", "#2563EB", "#64748B", "#D97706"]}
                    />
                  </div>
                </div>
              </ChartPanel>
            </div>

            <div className="inv-dashboard-grid inv-dashboard-grid-lower">
              <ChartPanel
                title="Inventory completeness"
                subtitle="Coverage of core application and environment fields"
              >
                <div className="inv-dashboard-quality">
                  {summary.data_quality.map((item) => (
                    <div key={item.label} className="inv-dashboard-quality-row">
                      <div>
                        <span>{item.label}</span>
                        <strong>{item.percentage}%</strong>
                      </div>
                      <div className="inv-dashboard-quality-track">
                        <span
                          className={item.percentage < 60 ? "warning" : ""}
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                      <small>
                        {item.complete} of {item.total} complete
                      </small>
                    </div>
                  ))}
                </div>
              </ChartPanel>

              <ChartPanel
                title="Recently updated"
                subtitle="Applications with the latest inventory changes"
                action={
                  <Link to="/inventory">
                    Open catalog <ArrowRight size={14} />
                  </Link>
                }
              >
                {summary.recent_updates.length ? (
                  <div className="inv-dashboard-recent">
                    {summary.recent_updates.map((item) => (
                      <Link key={item.id} to={`/inventory/${item.id}`}>
                        <span className="inv-dashboard-app-mark">
                          {item.name.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="inv-dashboard-recent-copy">
                          <strong>{item.name}</strong>
                          <small>
                            {item.sector_name || "Unassigned sector"}
                          </small>
                        </span>
                        <span className="inv-dashboard-recent-meta">
                          <span className={`inv-badge status-${item.status}`}>
                            {displayLabel(item.status)}
                          </span>
                          <small>
                            <Clock3 size={12} /> {formatDate(item.updated_at)}
                          </small>
                        </span>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <EmptyChart>No application updates are available.</EmptyChart>
                )}
              </ChartPanel>
            </div>

            {summary.attention_items.length > 0 && (
              <ChartPanel
                title="Applications needing attention"
                subtitle={`${summary.attention_count} applications have missing ownership or environment details`}
                className="inv-dashboard-attention-panel"
              >
                <div className="inv-dashboard-attention-list">
                  {summary.attention_items.map((item) => (
                    <Link key={item.id} to={`/inventory/${item.id}`}>
                      <span className="inv-dashboard-attention-icon">
                        <AlertTriangle size={16} />
                      </span>
                      <span>
                        <strong>{item.name}</strong>
                        <small>{item.reasons.join(" · ")}</small>
                      </span>
                      <ArrowRight size={16} />
                    </Link>
                  ))}
                </div>
              </ChartPanel>
            )}
          </>
        )
      )}
    </div>
  );
}
