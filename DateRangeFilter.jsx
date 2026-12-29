/**
 * DateRangeFilter
 * Pure native HTML — no extra library, only open-source tools used.
 *
 * Props:
 *   dateFrom  {string}   YYYY-MM-DD or ""
 *   dateTo    {string}   YYYY-MM-DD or ""
 *   onChange  {fn}       ({dateFrom, dateTo}) => void
 */

export function getPresetDateRange(days) {
  const end = new Date();
  const start = new Date(end);
  start.setUTCDate(end.getUTCDate() - (days - 1));
  return { dateFrom: start.toISOString().slice(0, 10), dateTo: end.toISOString().slice(0, 10) };
}

const PRESETS = [
  { label: "7 days", range: () => getPresetDateRange(7) },
  { label: "30 days", range: () => getPresetDateRange(30) },
  { label: "90 days", range: () => getPresetDateRange(90) },
  { label: "All time", range: () => ({ dateFrom: "", dateTo: "" }) },
];

export default function DateRangeFilter({ dateFrom, dateTo, onChange }) {
  const today = getPresetDateRange(1).dateTo;
  function apply(from, to) {
    onChange({ dateFrom: from, dateTo: to });
  }

  const isPresetActive = (preset) => {
    const range = preset.range();
    return dateFrom === range.dateFrom && dateTo === range.dateTo;
  };

  const activeLabel = dateFrom || dateTo
    ? `${dateFrom || "earliest"} → ${dateTo || "today"}`
    : "All time";

  return (
    <div className="dv2-date-filter">
      <div style={{ display: "flex", flexDirection: "column", gap: 2, marginRight: 4 }}>
        <span className="dv2-date-filter-label">Date Filter</span>
        <span style={{ fontSize: 10, color: "var(--muted-2)", whiteSpace: "nowrap" }}>
          Deployments · Checkmarx · Acunetix · License Audit · Infrastructure · Team KPIs
        </span>
      </div>

      {/* Preset buttons */}
      <div className="dv2-date-presets">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            className={`dv2-date-preset-btn${isPresetActive(p) ? " active" : ""}`}
            onClick={() => onChange(p.range())}
            type="button"
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Custom range */}
      <div className="dv2-date-inputs">
        <input
          type="date"
          aria-label="Start date"
          className="dv2-date-input"
          value={dateFrom}
          max={dateTo || today}
          onChange={(e) => apply(e.target.value, dateTo)}
        />
        <span className="dv2-date-sep">→</span>
        <input
          type="date"
          aria-label="End date"
          className="dv2-date-input"
          value={dateTo}
          min={dateFrom || undefined}
          max={today}
          onChange={(e) => apply(dateFrom, e.target.value)}
        />
      </div>

      {/* Active range — right-aligned prominent badge */}
      <span className="dv2-date-active-label" style={{
        marginLeft: "auto", fontStyle: "normal", fontWeight: 600,
        fontSize: 12, color: "var(--brand)",
      }}>
        📅 {activeLabel}
      </span>
    </div>
  );
}
