import { useCallback, useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import api from "../../api/client";
import { useAuth } from "../../contexts/AuthContext";
import { resolveRole } from "../../utils/roles";
import InventoryComponents from "./InventoryComponents";
import InventoryKnowledge from "./InventoryKnowledge";
import InventoryIntegrations from "./InventoryIntegrations";
import InventoryApplicationForm from "./InventoryApplicationForm";
import { errorMessage, formatDate } from "./inventoryUtils";
import "./inventory.css";

function History({ base }) {
  const [events, setEvents] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api
      .get(`${base}/history`)
      .then(({ data }) => setEvents(data))
      .catch((err) => setError(errorMessage(err)));
  }, [base]);
  return (
    <section className="inv-panel">
      <h2>Audit Trail</h2>
      {error && (
        <div className="inv-error" role="alert">
          {error}
        </div>
      )}
      {!events && !error ? (
        <p>Loading history...</p>
      ) : events?.length ? (
        <div className="inv-table-wrap">
          <table className="inv-table">
            <thead>
              <tr>
                <th>Action</th>
                <th>User</th>
                <th>Date</th>
                <th>Changes</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id}>
                  <td>{event.action.replaceAll("_", " ")}</td>
                  <td>{event.actor_display || `User ${event.actor_id}`}</td>
                  <td>{formatDate(event.created_at)}</td>
                  <td>
                    <details>
                      <summary>View details</summary>
                      <pre>{JSON.stringify(event.changes, null, 2)}</pre>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        !error && <p>No history available.</p>
      )}
    </section>
  );
}

export default function InventoryDetail({ createMode = false }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const role = resolveRole(user);
  const canEdit = ["admin", "team_lead", "compliance_manager"].includes(role);
  const [application, setApplication] = useState(null);
  const [applicationSections, setApplicationSections] = useState([]);
  const [editing, setEditing] = useState(
    () => createMode || (canEdit && searchParams.get("edit") === "1"),
  );
  const requestedTab = searchParams.get("tab");
  const [tab, setTab] = useState(() =>
    requestedTab === "profile" ? "overview" : requestedTab || "overview",
  );
  const [openComponentForm, setOpenComponentForm] = useState(
    () =>
      canEdit &&
      searchParams.get("tab") === "components" &&
      searchParams.get("add") === "1",
  );
  const [error, setError] = useState("");
  const base = id ? `/inventory/applications/${id}` : "";
  const applicationProfileActive = ![
    "components",
    "integrations",
    "knowledge",
    "history",
  ].includes(tab);
  const load = useCallback(async () => {
    if (!id || createMode) return;
    try {
      const { data } = await api.get(base);
      setApplication(data);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [base, createMode, id]);
  useEffect(() => {
    setError("");
    if (createMode) {
      setApplication(null);
      return;
    }
    setApplication(null);
    load();
  }, [createMode, load]);
  useEffect(() => {
    let active = true;
    api
      .get("/inventory/applications/registration-fields")
      .then(({ data }) => {
        if (active) setApplicationSections(data);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, []);
  const componentFormOpened = useCallback(() => {
    setOpenComponentForm(false);
    if (searchParams.has("add")) {
      const next = new URLSearchParams(searchParams);
      next.delete("add");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);
  return (
    <div className="inv">
      <Link to="/inventory" className="inv-back">
        ← Application catalog
      </Link>
      {error && (
        <div className="inv-error" role="alert">
          {error}
        </div>
      )}
      {!createMode && !application ? (
        !error && <p>Loading application...</p>
      ) : (
        <>
          <header className="inv-header">
            <div>
              <h1>{createMode ? "New application" : application.name}</h1>
              {!createMode && (
                <p>
                  <span className="inv-badge">{application.status}</span>
                </p>
              )}
            </div>
            {!createMode && applicationProfileActive && canEdit && (
              <button
                type="button"
                className={editing ? "" : "inv-primary"}
                onClick={() => setEditing((current) => !current)}
              >
                {editing ? "View profile" : "Edit profile"}
              </button>
            )}
          </header>
          <nav
            className="inv-tabs inv-primary-tabs"
            aria-label="Inventory application sections"
          >
            {[
              ["overview", "Overview"],
              ...applicationSections.map((section) => [
                section.key,
                section.title,
              ]),
              ["components", "Application Layer"],
              ["integrations", "Integrations"],
              ["knowledge", "Attachments"],
              ["history", "Audit Trail"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-current={tab === value ? "page" : undefined}
                onClick={() => setTab(value)}
              >
                {label}
              </button>
            ))}
          </nav>
          {applicationProfileActive && (
            <InventoryApplicationForm
              key={`${id || "new"}-${editing ? "edit" : "view"}`}
              mode={createMode ? "create" : editing ? "edit" : "view"}
              application={application}
              activeSection={tab}
              showSectionTabs={false}
              onValidationTab={setTab}
              onSaved={(data) => {
                if (createMode) {
                  navigate(
                    `/inventory/${data.id}${tab === "overview" ? "" : `?tab=${tab}`}`,
                  );
                  return;
                }
                setApplication(data);
                setEditing(false);
                setSearchParams({});
              }}
              onCancel={() => {
                if (createMode) navigate("/inventory");
                else {
                  setEditing(false);
                  setSearchParams({});
                }
              }}
            />
          )}
          {!applicationProfileActive && !application && (
            <section className="inv-panel inv-save-first">
              <h2>
                {tab === "components"
                  ? "Application Layer"
                  : tab === "integrations"
                    ? "Integrations"
                    : tab === "knowledge"
                      ? "Attachments"
                      : "Audit Trail"}
              </h2>
              <p>
                Save the application profile first. The same{" "}
                {tab === "knowledge"
                  ? "folder and file"
                  : tab === "components"
                    ? "layer"
                    : "section"}{" "}
                controls will then be available here.
              </p>
              <button
                type="button"
                className="inv-primary"
                onClick={() => setTab("overview")}
              >
                Complete application profile
              </button>
            </section>
          )}
          {application && tab === "components" && (
            <InventoryComponents
              applicationId={id}
              canEdit={canEdit}
              openAdd={openComponentForm}
              onAddOpened={componentFormOpened}
            />
          )}
          {application && tab === "integrations" && (
            <InventoryIntegrations applicationId={id} canEdit={canEdit} />
          )}
          {application && tab === "knowledge" && (
            <InventoryKnowledge
              applicationId={id}
              canEdit={canEdit}
              isAdmin={role === "admin"}
            />
          )}
          {application && tab === "history" && <History base={base} />}
        </>
      )}
    </div>
  );
}
