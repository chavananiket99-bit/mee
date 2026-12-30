import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Select from "react-select";
import api from "../../api/client";
import { useAuth } from "../../contexts/AuthContext";
import { resolveRole } from "../../utils/roles";
import InventoryFields from "./InventoryFields";
import InventoryMarkdownEditor, {
  InventoryMarkdown,
} from "./InventoryMarkdown";
import { errorMessage } from "./inventoryUtils";

const initialForm = (application) => ({
  name: application?.name || "",
  business_owner: application?.business_owner || "",
  it_owner: application?.it_owner || "",
  coe: application?.coe || "",
  sector_id: application?.sector_id || "",
  sector_rollout_ids: application?.sector_rollout_ids || [],
  description: application?.description || "",
  status: application?.status || "draft",
  sections: {},
});

export default function InventoryApplicationForm({
  application,
  mode = application ? "edit" : "create",
  onSaved,
  onCancel,
  onEdit,
  hideHeading = false,
  activeSection = "overview",
  showSectionTabs = true,
  onValidationTab,
}) {
  const { user } = useAuth();
  const role = resolveRole(user);
  const readOnly = mode === "view";
  const [form, setForm] = useState(() => initialForm(application));
  const [original, setOriginal] = useState(() => initialForm(application));
  const [fields, setFields] = useState(null);
  const [optionCatalog, setOptionCatalog] = useState(null);
  const [sectors, setSectors] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [validationActive, setValidationActive] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState(activeSection);
  const applicationId = application?.id;

  useEffect(() => {
    setTab(activeSection);
  }, [activeSection]);

  useEffect(() => {
    setForm(initialForm(application));
    setOriginal(initialForm(application));
  }, [application?.id]);

  useEffect(() => {
    let active = true;
    setLoadError("");
    setFields(null);
    const load = async () => {
      try {
        const [{ data: schema }, { data: sectorList }, { data: catalog }] =
          await Promise.all([
            api.get("/inventory/applications/registration-fields"),
            api.get("/sectors/published"),
            api.get("/inventory/applications/option-catalog"),
          ]);
        if (
          application?.sector_id &&
          !sectorList.some((sector) => sector.id === application.sector_id)
        ) {
          try {
            const { data: currentSector } = await api.get(
              `/sectors/${application.sector_id}`,
            );
            sectorList.push({
              id: currentSector.id,
              name: `${currentSector.name} (unpublished)`,
            });
          } catch (sectorError) {
            if (sectorError.response?.status !== 404) throw sectorError;
          }
        }
        setSectors(sectorList);

        const sections = applicationId
          ? await Promise.all(
              schema.map(async (section) => {
                const { data } = await api.get(
                  `/inventory/applications/${applicationId}/details/application/${applicationId}/${section.key}`,
                );
                return [section.key, data.values, data.fields];
              }),
            )
          : [];
        if (active) {
          const values = Object.fromEntries(
            sections.map(([key, sectionValues]) => [key, sectionValues]),
          );
          const sectionFields = Object.fromEntries(
            sections.map(([key, , sectionDefinition]) => [
              key,
              sectionDefinition,
            ]),
          );
          setForm((current) => ({ ...current, sections: values }));
          setOriginal((current) => ({ ...current, sections: values }));
          setFields(
            schema.map((section) =>
              sectionFields[section.key]
                ? { ...section, fields: sectionFields[section.key] }
                : section,
            ),
          );
          setOptionCatalog(catalog);
        }
      } catch (err) {
        if (active) setLoadError(errorMessage(err));
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [applicationId, application?.sector_id, attempt]);

  const save = async (event) => {
    event.preventDefault();
    if (readOnly) return;
    const formElement = event.currentTarget;
    const invalid = formElement.querySelector(":invalid");
    if (invalid) {
      setValidationActive(true);
      const invalidTab =
        invalid.closest("[data-form-tab]")?.dataset.formTab || "overview";
      const invalidLabel =
        invalid.closest("label")?.querySelector(".inv-field-label")
          ?.textContent ||
        invalid.closest("label")?.firstChild?.textContent?.trim() ||
        invalid.getAttribute("aria-label") ||
        "the required field";
      const tabTitle =
        invalidTab === "overview"
          ? "Overview"
          : fields?.find((section) => section.key === invalidTab)?.title ||
            "the relevant tab";
      setTab(invalidTab);
      onValidationTab?.(invalidTab);
      setError(`Complete ${invalidLabel} in ${tabTitle}.`);
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const currentInvalid = formElement.querySelector(
            `[data-form-tab="${invalidTab}"] :invalid`,
          );
          if (currentInvalid) {
            currentInvalid.focus();
            currentInvalid.reportValidity();
          }
        }),
      );
      return;
    }
    setValidationActive(false);
    setBusy(true);
    setError("");

    try {
      let payload = form;
      if (applicationId) {
        const changed = Object.fromEntries(
          Object.entries(form).filter(
            ([key, value]) => key !== "sections" && value !== original[key],
          ),
        );
        const sections = Object.fromEntries(
          Object.entries(form.sections).filter(
            ([key, values]) =>
              JSON.stringify(values) !==
              JSON.stringify(original.sections[key] || {}),
          ),
        );
        payload = Object.keys(sections).length
          ? { ...changed, sections }
          : changed;
      }

      const request = applicationId
        ? api.patch(`/inventory/applications/${applicationId}`, payload)
        : api.post("/inventory/applications", payload);

      const { data } = await request;
      onSaved(data);
    } catch (err) {
      let errorMsg = "The request failed. Please try again.";

      if (
        err.code === "ECONNABORTED" ||
        err.message === "timeout of 60000ms exceeded"
      ) {
        errorMsg =
          "The request took too long. The server may be overloaded. Please try again in a moment.";
      } else if (err.response?.status === 409) {
        errorMsg =
          err.response?.data?.detail ||
          "Application name already exists in this sector.";
      } else if (err.response?.status === 422) {
        errorMsg =
          err.response?.data?.detail ||
          "Invalid data. Please check your inputs.";
      } else if (err.response?.status === 403) {
        errorMsg = "You don't have permission to save this application.";
      } else if (err.response?.data?.detail) {
        errorMsg = err.response.data.detail;
      } else if (!err.response && err.message) {
        errorMsg = `Connection error: ${err.message}`;
      }

      setError(errorMsg);
    } finally {
      setBusy(false);
    }
  };

  const sectorName =
    sectors.find((sector) => sector.id === form.sector_id)?.name ||
    application?.sector_name ||
    "Not set";
  const rolloutSectorNames =
    form.sector_rollout_ids
      .map((id) => sectors.find((sector) => sector.id === id)?.name || id)
      .filter(Boolean)
      .join(", ") || "Not set";
  const basics = [
    ["Application name", form.name || "Not set"],
    ["Application Owner Sector", sectorName],
    ["Application rollout sector", rolloutSectorNames],
    ["Business owner", form.business_owner || "Not set"],
    ["IT owner", form.it_owner || "Not set"],
    ["COE", form.coe || "Not set"],
    ["Publication status", form.status.replace("_", " ")],
  ];
  const activeTitle =
    tab === "overview"
      ? "Overview"
      : fields?.find((section) => section.key === tab)?.title ||
        "Application profile";
  const heading = showSectionTabs
    ? readOnly
      ? "Application profile"
      : applicationId
        ? "Edit application"
        : "New application"
    : activeTitle;

  return (
    <section className="inv-panel inv-application-profile">
      {!hideHeading && (
        <div className="inv-section-head">
          <div>
            <h2>{heading}</h2>
          </div>
          {readOnly && onEdit && (
            <button type="button" onClick={onEdit}>
              Edit application
            </button>
          )}
        </div>
      )}
      {loadError && (
        <div className="inv-error" role="alert">
          Could not load application fields: {loadError}{" "}
          <button type="button" onClick={() => setAttempt(attempt + 1)}>
            Retry
          </button>
        </div>
      )}
      {error && (
        <div className="inv-error" role="alert">
          {error}
        </div>
      )}
      {!fields && !loadError && <p>Loading application fields...</p>}
      {fields && (
        <form
          className={validationActive ? "inv-validation-active" : undefined}
          onSubmit={save}
          noValidate
        >
          {showSectionTabs && (
            <nav className="inv-tabs" aria-label="Application detail sections">
              {[{ key: "overview", title: "Overview" }, ...fields].map(
                (section) => (
                  <button
                    key={section.key}
                    type="button"
                    aria-current={tab === section.key ? "page" : undefined}
                    onClick={() => setTab(section.key)}
                  >
                    {section.title}
                  </button>
                ),
              )}
            </nav>
          )}
          <div
            className="inv-form"
            data-form-tab="overview"
            hidden={tab !== "overview"}
          >
            {readOnly ? (
              <>
                {basics.map(([label, value]) => (
                  <div className="inv-readonly-field" key={label}>
                    <span className="inv-field-label">{label}</span>
                    <span className="inv-field-value">{value}</span>
                  </div>
                ))}
                <div className="inv-readonly-field inv-wide">
                  <span className="inv-field-label">Description</span>
                  {form.description ? (
                    <InventoryMarkdown>{form.description}</InventoryMarkdown>
                  ) : (
                    <span className="inv-field-value">Not set</span>
                  )}
                </div>
              </>
            ) : (
              <>
                <label>
                  Application name *{" "}
                  <input
                    required
                    maxLength={255}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </label>
                <div className="inv-field-with-action">
                  <label className="inv-multiselect-label">
                    Application Owner Sector
                    <Select
                      classNamePrefix="inv-multi-select"
                      isMulti={false}
                      isSearchable
                      isClearable
                      options={sectors.map((sector) => ({
                        value: sector.id,
                        label: sector.name,
                      }))}
                      value={
                        sectors
                          .filter(
                            (sector) =>
                              String(sector.id) === String(form.sector_id),
                          )
                          .map((sector) => ({
                            value: sector.id,
                            label: sector.name,
                          }))[0] || null
                      }
                      placeholder="Search and select a sector"
                      noOptionsMessage={() => "No sectors available"}
                      onChange={(selected) =>
                        setForm({
                          ...form,
                          sector_id: selected ? selected.value : "",
                        })
                      }
                    />
                  </label>

                  {role === "admin" && (
                    <Link to="/admin/sectors">Manage sectors</Link>
                  )}
                </div>

                <label className="inv-multiselect-label">
                  Application rollout sector
                  <Select
                    classNamePrefix="inv-multi-select"
                    isMulti
                    isSearchable
                    isClearable
                    closeMenuOnSelect={false}
                    options={sectors.map((sector) => ({
                      value: sector.id,
                      label: sector.name,
                    }))}
                    value={form.sector_rollout_ids.map((id) => ({
                      value: id,
                      label: sectors.find((s) => s.id === id)?.name || id,
                    }))}
                    placeholder="Select sectors for application rollout"
                    noOptionsMessage={() => "No published sectors available"}
                    onChange={(selected) =>
                      setForm({
                        ...form,
                        sector_rollout_ids: (selected || []).map(
                          (option) => option.value,
                        ),
                      })
                    }
                  />
                </label>
                <label>
                  Business owner {form.status === "published" && "*"}{" "}
                  <input
                    required={form.status === "published"}
                    maxLength={255}
                    value={form.business_owner}
                    onChange={(e) =>
                      setForm({ ...form, business_owner: e.target.value })
                    }
                  />
                </label>
                <label>
                  IT owner {form.status === "published" && "*"}{" "}
                  <input
                    required={form.status === "published"}
                    maxLength={255}
                    value={form.it_owner}
                    onChange={(e) =>
                      setForm({ ...form, it_owner: e.target.value })
                    }
                  />
                </label>
                <label>
                  COE{" "}
                  <input
                    maxLength={255}
                    value={form.coe}
                    onChange={(e) => setForm({ ...form, coe: e.target.value })}
                  />
                </label>
                <label>
                  Publication status *{" "}
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value })
                    }
                  >
                    {(optionCatalog?.application_status || [])
                      .filter(
                        (option) => applicationId || option.creation_allowed,
                      )
                      .map((option) => (
                        <option key={option.id} value={option.value}>
                          {option.label} — {option.description.toLowerCase()}
                        </option>
                      ))}
                  </select>
                </label>
                <div className="inv-wide">
                  <label
                    className="inv-field-label"
                    htmlFor="application-description"
                  >
                    Description
                  </label>
                  <InventoryMarkdownEditor
                    id="application-description"
                    value={form.description}
                    onChange={(description) =>
                      setForm({ ...form, description })
                    }
                  />
                </div>
              </>
            )}
          </div>
          {fields.map((section) => (
            <section
              key={section.key}
              className="inv-subpanel"
              data-form-tab={section.key}
              hidden={tab !== section.key}
            >
              <div className="inv-form">
                <InventoryFields
                  fields={section.fields}
                  values={form.sections[section.key] || {}}
                  existingValues={original.sections[section.key] || {}}
                  onChange={(values) =>
                    setForm({
                      ...form,
                      sections: { ...form.sections, [section.key]: values },
                    })
                  }
                  readOnly={readOnly}
                />
              </div>
            </section>
          ))}
          {!readOnly && (
            <>
              <div className="inv-actions">
                <button className="inv-primary" type="submit" disabled={busy}>
                  {busy
                    ? "Saving..."
                    : applicationId
                      ? "Save changes"
                      : form.status === "published"
                        ? "Create and publish"
                        : "Save draft"}
                </button>
                <button type="button" disabled={busy} onClick={onCancel}>
                  Cancel
                </button>
              </div>
            </>
          )}
        </form>
      )}
      {!fields && !readOnly && (
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      )}
    </section>
  );
}
