import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronDown, Eye, Plus, RefreshCw, Send, X } from "lucide-react";

import api from "../../api/client";
import { useNotification } from "../../contexts/NotificationContext";
import { formatDateTime } from "../../utils/datetime";
import DeviationDetails, { CountComparison, DEVIATION_STATUS, DEVIATION_TOOLS } from "./DeviationDetails";

export default function ProjectDeviations({ jobId }) {
  const { notifySuccess, notifyError } = useNotification();
  const [params, setParams] = useSearchParams();
  const requestId = params.get("deviationRequest");
  const [data, setData] = useState({ items: [], team_leads: [], tools: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [tool, setTool] = useState("checkmark");
  const [tl, setTl] = useState("");
  const [remark, setRemark] = useState("");
  const [date, setDate] = useState("");
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [previewRevision, setPreviewRevision] = useState(0);
  const [selected, setSelected] = useState(null);
  const closeButtonRef = useRef(null);
  const returnFocusRef = useRef(null);

  const load = async (append = false) => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get(`/deviations/projects/${jobId}`, { params: append ? { before: data.next_cursor } : {} });
      setData((previous) => ({ ...response.data, items: append ? [...previous.items, ...response.data.items] : response.data.items }));
    } catch (failure) {
      setError(failure?.response?.data?.detail || "Unable to load deviation requests.");
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [jobId]);
  useEffect(() => {
    const controller = new AbortController();
    setSelected(null);
    if (requestId) api.get(`/deviations/${requestId}`, { signal: controller.signal }).then(({ data: request }) => {
      if (String(request.jenkins_job_id) !== String(jobId)) { setError("This request belongs to another project."); return; }
      setSelected(request);
      document.getElementById("project-deviations")?.scrollIntoView({ block: "start" });
    }).catch((failure) => { if (!controller.signal.aborted) setError(failure?.response?.data?.detail || "Unable to load this request."); });
    return () => controller.abort();
  }, [requestId, jobId]);

  useEffect(() => {
    if (!selected) return undefined;
    closeButtonRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRequest();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [selected?.id]);

  useEffect(() => {
    if (!formOpen) return;
    const controller = new AbortController();
    setPreview(null); setPreviewError(""); setPreviewLoading(true);
    api.get(`/deviations/projects/${jobId}/preview`, { params: { tool }, signal: controller.signal }).then(({ data: result }) => setPreview(result)).catch((failure) => {
      if (!controller.signal.aborted) setPreviewError(failure?.response?.data?.detail || "Unable to capture report evidence.");
    }).finally(() => { if (!controller.signal.aborted) setPreviewLoading(false); });
    return () => controller.abort();
  }, [formOpen, tool, jobId, previewRevision]);

  const openRequest = (id) => {
    returnFocusRef.current = document.activeElement;
    setFormOpen(false);
    setParams((previous) => { const next = new URLSearchParams(previous); next.set("deviationRequest", id); return next; });
  };
  const closeRequest = () => {
    setSelected(null);
    setParams((previous) => { const next = new URLSearchParams(previous); next.delete("deviationRequest"); return next; });
    window.requestAnimationFrame(() => returnFocusRef.current?.focus?.());
  };
  const pending = (data.pending_requests || data.items).find((item) => item.tool_name === tool && ["pending_tl", "pending_compliance"].includes(item.status));

  const submit = async (event) => {
    event.preventDefault();
    if (!preview || busy || pending) return;
    setBusy(true);
    try {
      const response = await api.post(`/deviations/projects/${jobId}`, { tool_name: tool, selected_tl_id: Number(tl), remark: remark.trim(), deviation_till_date: date, evidence_version: preview.evidence_version, config_version: preview.config_version });
      notifySuccess("Deviation request sent to the selected TL.");
      setRemark(""); setDate("");
      await load(); openRequest(response.data.id);
    } catch (failure) { notifyError(failure?.response?.data?.detail || "Unable to submit request."); }
    finally { setBusy(false); }
  };

  const act = async (action, body = {}) => {
    if (!selected || busy) return;
    setBusy(true);
    try {
      const response = await api.post(`/deviations/${selected.id}/${action}`, body);
      setSelected(response.data); await load();
      notifySuccess(action === "tl-approve" ? "Request forwarded to Compliance/Admin." : action === "cancel" ? "Request cancelled." : "Team Lead updated.");
    } catch (failure) { notifyError(failure?.response?.data?.detail || "Unable to update request."); }
    finally { setBusy(false); }
  };

  const today = new Date();
  const maxDate = new Date(today); maxDate.setDate(today.getDate() + 90);
  const ymd = (value) => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;

  return <><section id="project-deviations" className="deviation-panel" aria-labelledby="project-deviations-title">
    <div className="deviation-section-head"><h3 id="project-deviations-title">Deviations</h3><div className="deviation-actions"><button type="button" className="btn btn-outline btn-sm" title="Refresh deviation requests" aria-label="Refresh deviation requests" onClick={() => load()} disabled={loading}><RefreshCw size={15} /></button><button type="button" className="btn btn-primary" onClick={() => setFormOpen((value) => !value)} disabled={loading || !!error}>{formOpen ? <X size={15} /> : <Plus size={15} />}{formOpen ? "Close" : "Raise Deviation Request"}</button></div></div>
    {error ? <p role="alert" className="deviation-error">{error}</p> : null}
    {loading && !data.items.length ? <p role="status">Loading requests...</p> : null}
    {formOpen ? <form className="deviation-request-form" onSubmit={submit}>
      <div className="deviation-form-grid"><div><label htmlFor="deviation-tool">Tool</label><select id="deviation-tool" className="input" value={tool} onChange={(event) => setTool(event.target.value)} disabled={busy}>{data.tools.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}</select></div><div><label htmlFor="deviation-tl">Approver</label><select id="deviation-tl" className="input" value={tl} onChange={(event) => setTl(event.target.value)} required disabled={busy}><option value="">Select Approver</option>{data.team_leads.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></div></div>
      {!data.team_leads.length ? <p className="deviation-error">No active Team Lead is assigned to this project.</p> : null}
      {pending ? <div className="deviation-notice"><span>A request for this scope is already pending.</span><button type="button" className="btn btn-outline" onClick={() => openRequest(pending.id)}><Eye size={15} />View Pending Request</button></div> : null}
      {previewLoading ? <p role="status">Capturing latest evidence...</p> : null}
      {previewError ? <p role="alert" className="deviation-error">{previewError}</p> : null}
      {preview ? <><div className="deviation-notice"><span>{preview.evidence.file_name} · {preview.evidence.environment.toUpperCase()} · Scan: {formatDateTime(preview.evidence.scan_time)}</span><button type="button" className="btn btn-outline btn-sm" title="Refresh report evidence" aria-label="Refresh report evidence" onClick={() => setPreviewRevision((value) => value + 1)} disabled={previewLoading || busy}><RefreshCw size={14} /></button></div><CountComparison snapshot={preview} />{!preview.requires_deviation ? <p className="deviation-notice">Current findings are covered by existing allowances. {preview.allowed.deviation_till_date ? `Deviation until ${preview.allowed.deviation_till_date}.` : "No deviation is required."}</p> : null}</> : null}
      <div className="deviation-form-grid"><div><label htmlFor="deviation-date">Requested Deviation Until</label><input id="deviation-date" className="input" type="date" required min={ymd(today)} max={ymd(maxDate)} value={date} onChange={(event) => setDate(event.target.value)} disabled={busy} /></div></div>
      <label htmlFor="deviation-remark">Remarks</label><textarea id="deviation-remark" className="input" required rows={3} maxLength={200} value={remark} onChange={(event) => setRemark(event.target.value)} disabled={busy} />
      <div className="deviation-actions"><button type="submit" className="btn btn-primary" disabled={busy || previewLoading || !preview?.requires_deviation || !data.team_leads.length || !!pending || !tl || !remark.trim() || !date}><Send size={15} />{busy ? "Submitting..." : "Submit Request"}</button></div>
    </form> : null}
    {!loading && !error && !data.items.length ? <p className="deviation-empty">No deviation requests yet.</p> : null}
    {data.items.length ? <div className="table-wrap"><table><thead><tr><th>Request / Tool</th><th>Report</th><th>Requester / TL</th><th>Status / Pending With</th><th>Submitted</th><th>Outcome</th><th>Details</th></tr></thead><tbody>{data.items.map((item) => {
      const reassigned = [...item.history].reverse().find((entry) => entry.action === "tl_reassigned");
      const selectedTl = reassigned?.details?.selected_tl?.name || item.snapshot.selected_tl?.name || item.selected_tl_id;
      return <tr key={item.id}><td>#{item.id} · {DEVIATION_TOOLS[item.tool_name]}<small>{item.snapshot.evidence.environment?.toUpperCase()}</small></td><td className="deviation-file-cell">{item.snapshot.evidence.file_name}</td><td>{item.snapshot.requester?.name}<small>TL: {selectedTl}</small></td><td><span className={`deviation-status deviation-status-${item.status}`}>{DEVIATION_STATUS[item.status]}</span><small>{item.status === "pending_tl" ? selectedTl : item.status === "pending_compliance" ? "Compliance / Admin" : "-"}</small></td><td>{formatDateTime(item.created_at)}</td><td>{item.final_actor ? <>{item.final_actor.name}<small>{item.final_actor.role.replaceAll("_", " ")} · {formatDateTime(item.resolved_at)}</small></> : "-"}</td><td><button type="button" className="btn btn-outline btn-sm" title={`View request ${item.id}`} aria-label={`View request ${item.id}`} onClick={() => openRequest(item.id)}><Eye size={15} /></button></td></tr>;
    })}</tbody></table></div> : null}
    {data.next_cursor ? <button type="button" className="btn btn-outline deviation-load-more" disabled={loading} onClick={() => load(true)}><ChevronDown size={15} />{loading ? "Loading..." : "Load More"}</button> : null}
    </section>
    {selected ? <div className="modal-overlay deviation-modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeRequest(); }}>
      <div className="modal deviation-modal" role="dialog" aria-modal="true" aria-labelledby="deviation-modal-title" onMouseDown={(event) => event.stopPropagation()}>
        <header className="modal-header">
          <div className="deviation-modal-heading">
            <h2 className="modal-title" id="deviation-modal-title">Deviation Request #{selected.id}</h2>
            <span>{DEVIATION_TOOLS[selected.tool_name]} · {selected.snapshot.project_name}</span>
          </div>
          <button ref={closeButtonRef} type="button" className="modal-close" aria-label="Close deviation request details" title="Close" onClick={closeRequest}>
            <X size={18} />
          </button>
        </header>
        <div className="modal-body deviation-modal-body">
          <DeviationDetails key={selected.id} request={selected} teamLeads={data.team_leads} onAction={act} busy={busy} />
          {selected.can_complete ? <Link className="btn btn-primary deviation-review-configuration" to={`/admin/tools-configuration?deviationRequest=${selected.id}`} onClick={closeRequest}><Eye size={15} />Review Configuration</Link> : null}
        </div>
      </div>
    </div> : null}
  </>;
}
