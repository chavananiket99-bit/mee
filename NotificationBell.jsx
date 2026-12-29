import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Bell, Check, CheckCheck, ChevronDown, RefreshCw, X } from "lucide-react";

import api from "../api/client";
import { useAuth } from "../contexts/AuthContext";
import { formatDateTime } from "../utils/datetime";
import { DEVIATION_STATUS, DEVIATION_TOOLS } from "./deviations/DeviationDetails";

export default function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [marking, setMarking] = useState(false);
  const [error, setError] = useState("");
  const wrapRef = useRef(null);
  const bellRef = useRef(null);
  const panelRef = useRef(null);
  const requestRef = useRef(false);

  const refreshCount = async () => {
    try {
      const { data } = await api.get("/notifications/unread-count");
      setUnread(data.unread_count);
    } catch {}
  };

  useEffect(() => {
    if (!user?.id) return;
    const refresh = () => { if (document.visibilityState === "visible") refreshCount(); };
    refresh();
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [user?.id]);

  const close = () => { setOpen(false); bellRef.current?.focus(); };
  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector("button")?.focus();
    const outside = (event) => { if (!wrapRef.current?.contains(event.target)) setOpen(false); };
    const keyboard = (event) => { if (event.key === "Escape") { event.preventDefault(); close(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", keyboard);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", keyboard); };
  }, [open]);

  const load = async (append = false) => {
    if (requestRef.current) return;
    requestRef.current = true; setLoading(true); setError("");
    try {
      const { data } = await api.get("/notifications", { params: { limit: 20, ...(append ? { before: cursor } : {}) } });
      setItems((previous) => append ? [...previous, ...data.items.filter((item) => !previous.some((existing) => existing.id === item.id))] : data.items);
      setCursor(data.next_cursor); setLoaded(true);
    } catch (failure) { setError(failure?.response?.data?.detail || "Unable to load notifications."); }
    finally { setLoading(false); requestRef.current = false; }
  };

  const toggle = () => {
    if (!open) { refreshCount(); load(); }
    setOpen((value) => !value);
  };

  const markRead = async (item) => {
    if (marking) return false;
    setMarking(true);
    try {
      const { data } = await api.post(`/notifications/${item.id}/read`);
      setItems((previous) => previous.map((entry) => entry.id === item.id ? { ...entry, read_at: new Date().toISOString() } : entry));
      setUnread(data.unread_count);
      return true;
    } catch (failure) { setError(failure?.response?.data?.detail || "Unable to mark notification as read."); return false; }
    finally { setMarking(false); }
  };

  const visit = async (item) => {
    if (!item.read_at && !(await markRead(item))) return;
    setOpen(false);
    navigate(item.destination === "configuration"
      ? `/admin/tools-configuration?deviationRequest=${item.request_id}`
      : `/deployments/${item.jenkins_job_id}?deviationRequest=${item.request_id}#project-deviations`);
  };

  const markAll = async () => {
    setMarking(true); setError("");
    try {
      await api.post("/notifications/read-all");
      setItems((previous) => previous.map((item) => ({ ...item, read_at: item.read_at || new Date().toISOString() })));
      await refreshCount();
    } catch (failure) { setError(failure?.response?.data?.detail || "Unable to mark all notifications as read."); }
    finally { setMarking(false); }
  };

  return <div className="workflow-notification-wrap" ref={wrapRef}>
    <button ref={bellRef} type="button" className="workflow-bell" title="Notifications" aria-label={`Notifications, ${unread} unread`} aria-expanded={open} aria-controls="workflow-notifications" onClick={toggle}><Bell size={20} />{unread ? <span className="workflow-unread-count">{unread > 99 ? "99+" : unread}</span> : null}</button>
    {open ? <section ref={panelRef} id="workflow-notifications" className="workflow-notification-panel" role="region" aria-label="Notifications">
      <header className="workflow-notification-header"><h3>Notifications <span aria-live="polite">({unread} unread)</span></h3><button type="button" className="btn btn-outline btn-sm" title="Close notifications" aria-label="Close notifications" onClick={close}><X size={15} /></button></header>
      <div className="workflow-notification-toolbar"><button type="button" className="btn btn-outline btn-sm" disabled={!unread || marking} onClick={markAll}><CheckCheck size={14} />Mark All as Read</button><button type="button" className="btn btn-outline btn-sm" disabled={loading} title="Refresh notifications" aria-label="Refresh notifications" onClick={() => load()}><RefreshCw size={14} /></button></div>
      <div className="workflow-notification-scroll" tabIndex={0} aria-label="Notification list" aria-busy={loading}>
        {items.map((item) => <article key={item.id} className={`workflow-notification-item${item.read_at ? "" : " unread"}`}><button type="button" className="workflow-notification-open" onClick={() => visit(item)} disabled={marking}><span className="workflow-notification-project">{item.project_name} · {DEVIATION_TOOLS[item.tool_name]}</span><span>{item.summary}</span><small>{DEVIATION_STATUS[item.status]} · {formatDateTime(item.created_at)}</small><ArrowRight size={15} aria-hidden="true" /></button>{!item.read_at ? <button type="button" className="btn btn-outline btn-sm" title="Mark as read" aria-label={`Mark notification for ${item.project_name} as read`} disabled={marking} onClick={() => markRead(item)}><Check size={14} /></button> : null}</article>)}
        {!loading && loaded && !items.length ? <p className="deviation-empty">No notifications yet.</p> : null}
        {loading ? <p className="deviation-empty" role="status">Loading notifications...</p> : null}
        {error ? <div className="deviation-error" role="alert"><p>{error}</p><button type="button" className="btn btn-outline btn-sm" disabled={loading} onClick={() => load(loaded && !!cursor)}><RefreshCw size={14} />Retry</button></div> : null}
        {cursor ? <button type="button" className="btn btn-outline deviation-load-more" disabled={loading} onClick={() => load(true)}><ChevronDown size={15} />Load More</button> : null}
      </div>
    </section> : null}
  </div>;
}
