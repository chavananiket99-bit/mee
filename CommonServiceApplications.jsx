import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../api/client";
import { useNotification } from "../contexts/NotificationContext";
import "../styles/admin-sector-master.css";

const pageSize = 20;

export default function CommonServiceApplications() {
  const { serviceId } = useParams();
  const { notifyError } = useNotification();
  const [service, setService] = useState(null);
  const [applications, setApplications] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState(null);

  const loadMappings = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(
        `/common-services/${serviceId}/applications`,
        { params: { page, page_size: pageSize, search } }
      );
      setService(data.service);
      setApplications(data.applications);
      setTotal(data.total);
    } catch (error) {
      notifyError(
        error.response?.data?.detail || "Failed to load mapped applications"
      );
    } finally {
      setLoading(false);
    }
  }, [notifyError, page, search, serviceId]);

  useEffect(() => {
    loadMappings();
  }, [loadMappings]);

  useEffect(() => {
    if (!dialog) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setDialog(null);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [dialog]);

  const openDetails = async (application, kind) => {
    setDialog({
      applicationName: application.name,
      kind,
      items: [],
      loading: true,
    });
    try {
      const { data } = await api.get(
        `/common-services/${serviceId}/applications/${application.id}/details`,
        { params: { kind } }
      );
      setDialog({
        applicationName: data.application_name,
        kind: data.kind,
        items: data.items,
        loading: false,
      });
    } catch (error) {
      setDialog(null);
      notifyError(
        error.response?.data?.detail || "Failed to load application details"
      );
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const dialogTitle =
    dialog?.kind === "cost_centers" ? "Cost centers" : "Application layers";

  return (
    <div className="sector-admin-container">
      <div className="common-service-detail-header">
        <Link className="common-service-detail-back" to="/admin/common-services">
          ← Back to Common Services
        </Link>
        <div className="sector-admin-header common-service-detail-heading">
          <h1>{service?.name || "Common Service"}</h1>
          <p>Applications mapped to this common service</p>
        </div>
        {service && (
          <div className="common-service-detail-summary">
            <span>
              Team owner: <strong>{service.team_owner || "-"}</strong>
            </span>
            <span className="common-service-detail-count">
              {total} {total === 1 ? "application" : "applications"}
            </span>
          </div>
        )}
      </div>

      <section className="common-service-table-panel">
        <div className="common-service-table-toolbar">
          <div>
            <h2>Mapped applications</h2>
            <p>{total} matching applications</p>
          </div>
          <form
            className="common-service-search"
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              setSearch(input.trim());
            }}
          >
            <label className="inv-sr-only" htmlFor="mapped-application-search">
              Search mapped applications
            </label>
            <input
              id="mapped-application-search"
              placeholder="Search application or owner"
              value={input}
              onChange={(event) => setInput(event.target.value)}
            />
            <button type="submit">Search</button>
          </form>
        </div>

        {loading ? (
          <div className="sector-loading">Loading mapped applications...</div>
        ) : (
          <div className="sector-table-wrap">
            <table className="sector-table common-service-table">
              <thead>
                <tr>
                  <th>Application name</th>
                  <th>Business owner</th>
                  <th>Cost centers</th>
                  <th>Application layers</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((application) => (
                  <tr key={application.id}>
                    <td>{application.name}</td>
                    <td>{application.business_owner || "-"}</td>
                    <td>
                      <button
                        className="common-service-view-button"
                        type="button"
                        disabled={application.cost_center_count === 0}
                        onClick={() => openDetails(application, "cost_centers")}
                        aria-label={`View cost centers for ${application.name}`}
                      >
                        {application.cost_center_count === 0
                          ? "None"
                          : `View (${application.cost_center_count})`}
                      </button>
                    </td>
                    <td>
                      <button
                        className="common-service-view-button"
                        type="button"
                        disabled={application.layer_count === 0}
                        onClick={() => openDetails(application, "layers")}
                        aria-label={`View application layers for ${application.name}`}
                      >
                        {application.layer_count === 0
                          ? "None"
                          : `View (${application.layer_count})`}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!applications.length && (
              <div className="sector-empty">
                <p>No mapped applications found.</p>
              </div>
            )}
          </div>
        )}

        <div className="sector-pagination common-service-pagination">
          <button
            type="button"
            disabled={page === 1 || loading}
            onClick={() => setPage((current) => current - 1)}
          >
            Previous
          </button>
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((current) => current + 1)}
          >
            Next
          </button>
        </div>
      </section>

      {dialog && (
        <div
          className="sector-modal-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDialog(null);
          }}
        >
          <section
            className="sector-modal common-service-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="common-service-dialog-title"
          >
            <div className="common-service-dialog-header">
              <div>
                <h2 id="common-service-dialog-title">{dialogTitle}</h2>
                <p>{dialog.applicationName}</p>
              </div>
              <button
                className="common-service-dialog-close"
                type="button"
                aria-label="Close details"
                onClick={() => setDialog(null)}
              >
                ×
              </button>
            </div>

            {dialog.loading ? (
              <div className="sector-loading">Loading details...</div>
            ) : dialog.kind === "cost_centers" ? (
              <div className="sector-table-wrap">
                <table className="sector-table common-service-dialog-table">
                  <thead>
                    <tr>
                      <th>Cost center name</th>
                      <th>Number</th>
                      <th>Percentage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dialog.items.map((item) => (
                      <tr key={item.id}>
                        <td>{item.name}</td>
                        <td>{item.number}</td>
                        <td>{item.percentage}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!dialog.items.length && <p>No cost centers assigned.</p>}
              </div>
            ) : (
              <>
                <ul className="common-service-layers common-service-dialog-layers">
                  {dialog.items.map((item) => (
                    <li className="common-service-layer" key={item.id}>
                      {item.name}
                    </li>
                  ))}
                </ul>
                {!dialog.items.length && <p>No application layers added.</p>}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
