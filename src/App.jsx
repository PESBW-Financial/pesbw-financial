import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";
import Auth from "./Auth";

const modules = {
  overview: { label: "Overview", table: null },
  accounts: { label: "Credit Accounts", table: "credit_accounts", fields: [
    ["account_name","Account name","text"],["account_type","Account type","text"],["credit_bureau","Credit bureau","text"],["account_balance","Current balance","number"],["credit_limit","Credit limit","number"],["payment_status","Payment status","text"],["date_opened","Date opened","date"],["account_number_last4","Last 4 digits","text"],["account_remarks","Remarks","textarea"],["last_reported_date","Last reported","date"],["notes","Notes","textarea"]
  ]},
  collections: { label: "Collections", table: "collections", fields: [
    ["collection_agency","Collection agency","text"],["original_creditor","Original creditor","text"],["account_number_last4","Last 4 digits","text"],["original_balance","Original balance","number"],["current_balance","Current balance","number"],["date_opened","Date opened","date"],["date_reported","Date reported","date"],["date_of_first_delinquency","Date of first delinquency","date"],["account_status","Account status","text"],["credit_bureau","Credit bureau","text"],["debt_validation_requested","Debt validation requested","boolean"],["dispute_status","Dispute status","text"],["settlement_amount","Settlement amount","number"],["settlement_status","Settlement status","text"],["notes","Notes","textarea"]
  ]},
  scores: { label: "Credit Scores", table: "credit_scores", fields: [
    ["credit_bureau","Credit bureau","text"],["credit_score","Credit score","number"],["score_model","Score model","text"],["score_date","Score date","date"],["previous_score","Previous score","number"],["score_source","Score source","text"],["report_date","Report date","date"],["notes","Notes","textarea"]
  ]},
  disputes: { label: "Disputes", table: "credit_disputes", fields: [
    ["credit_bureau","Credit bureau","text"],["account_name","Account name","text"],["account_number_last4","Last 4 digits","text"],["dispute_reason","Dispute reason","textarea"],["dispute_type","Dispute type","text"],["dispute_status","Dispute status","text"],["date_submitted","Date submitted","date"],["date_received","Date received","date"],["response_deadline","Response deadline","date"],["date_resolved","Date resolved","date"],["outcome_details","Outcome details","textarea"],["letter_content","Letter content","textarea"],["tracking_number","Tracking number","text"],["round_number","Dispute round","number"],["notes","Notes","textarea"]
  ]},
  documents: { label: "Documents", table: "customer_documents", fields: [
    ["document_name","Document name","text"],["document_type","Document type","text"],["description","Description","textarea"],["expiration_date","Expiration date","date"]
  ]}
};

const empty = fields => Object.fromEntries(fields.map(([key]) => [key, ""]));
const pretty = value => value == null || value === "" ? "—" : String(value);

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState("overview");
  const [rows, setRows] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [upload, setUpload] = useState(null);
  const [monitoringConnection, setMonitoringConnection] = useState(null);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      if (error) setError(error.message);
      setSession(data.session);
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  async function loadData() {
    if (!session?.user) return;
    setBusy(true); setError("");
    try {
      const entries = await Promise.all(Object.entries(modules).filter(([,m]) => m.table).map(async ([key,m]) => {
        const { data, error } = await supabase.from(m.table).select("*").order("created_at", { ascending: false });
        if (error) throw error;
        return [key, data || []];
      }));
      setRows(Object.fromEntries(entries));
      const { data: connection, error: connectionError } = await supabase.from("credit_monitoring_connections").select("*").maybeSingle();
      if (connectionError) throw connectionError;
      setMonitoringConnection(connection || null);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  useEffect(() => { if (session) loadData(); }, [session]);

  const current = modules[section];
  const data = rows[section] || [];
  const totals = useMemo(() => Object.fromEntries(Object.keys(modules).filter(k => modules[k].table).map(k => [k, (rows[k] || []).length])), [rows]);

  function startNew() { setEditing("new"); setForm(empty(current.fields)); setNotice(""); }
  function startEdit(row) {
    setEditing(row.id); setForm(Object.fromEntries(current.fields.map(([key]) => [key, row[key] ?? ""])));
    setNotice("");
  }
  function cancelEdit() { setEditing(null); setForm({}); setUpload(null); }
  async function saveRecord(event) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const payload = {};
      current.fields.forEach(([key,,type]) => {
        const value = form[key];
        if (type === "boolean") payload[key] = value === true || value === "true";
        else if (value !== "" && value !== null && value !== undefined) payload[key] = type === "number" ? Number(value) : value;
      });
      if (section === "documents" && upload) {
        const path = session.user.id + "/" + Date.now() + "-" + upload.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const { data: stored, error: uploadError } = await supabase.storage.from("customer-documents").upload(path, upload, { upsert: false });
        if (uploadError) throw uploadError;
        payload.file_path = stored.path;
        payload.file_size = upload.size;
        payload.mime_type = upload.type;
        payload.upload_status = "uploaded";
      }
      const query = current.table;
      const result = editing === "new"
        ? await supabase.from(query).insert(payload)
        : await supabase.from(query).update(payload).eq("id", editing);
      if (result.error) throw result.error;
      setNotice(editing === "new" ? "Saved successfully." : "Changes saved.");
      cancelEdit(); await loadData();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function removeRecord(row) {
    if (!window.confirm("Delete this record? This cannot be undone.")) return;
    setBusy(true); setError("");
    try {
      if (section === "documents" && row.file_path) {
        const { error: storageError } = await supabase.storage.from("customer-documents").remove([row.file_path]);
        if (storageError) throw storageError;
      }
      const { error } = await supabase.from(current.table).delete().eq("id", row.id);
      if (error) throw error;
      await loadData();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function openDocument(row) {
    const { data, error } = await supabase.storage.from("customer-documents").createSignedUrl(row.file_path, 60);
    if (error) setError(error.message);
    else window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }
  async function signOut() { await supabase.auth.signOut(); }

  if (loading) return <div className="loading-screen">Loading PE$BW Financial…</div>;
  if (!session) return <Auth />;

  return <div className="app">
    <aside className="sidebar">
      <div className="brand"><h2>PESBW</h2><span>FINANCIAL</span></div>
      <nav>{Object.entries(modules).map(([key,m]) => <button key={key} className={section === key ? "active" : ""} onClick={() => { setSection(key); cancelEdit(); setError(""); setNotice(""); }}>{key === "overview" ? "⌂" : key === "accounts" ? "▣" : key === "collections" ? "◈" : key === "scores" ? "↗" : "▧"} {m.label}</button>)}<button className={section === "monitoring" ? "active" : ""} onClick={() => { setSection("monitoring"); cancelEdit(); setError(""); setNotice(""); }}>↻ Credit Monitoring</button></nav>
      <button className="logout-button" onClick={signOut}>Sign Out</button>
      <div className="sidebar-footer"><span>YOUR CREDIT.</span><span>YOUR MONEY.</span><span>YOUR FUTURE.</span></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><p className="eyebrow">YOUR FINANCIAL OVERVIEW</p><h1>{section === "overview" ? "Your Financial Dashboard" : section === "monitoring" ? "Credit Monitoring" : current.label}</h1></div><div className="profile-icon">{(session.user.email || "P").slice(0,1).toUpperCase()}</div></header>
      {error && <div className="alert error" role="alert">{error}</div>}
      {notice && <div className="alert success">{notice}</div>}
      {section === "monitoring" ? <section className="monitoring-panel"><div className="section-heading"><h2>Connect your credit profile</h2><p>Securely authorize ongoing credit-profile updates through Spinwheel.</p></div><div className="record-form"><p><strong>Connection status:</strong> {monitoringConnection?.connection_status?.replaceAll("_"," ") || "Not connected"}</p><p><strong>Monitoring status:</strong> {monitoringConnection?.monitoring_status?.replaceAll("_"," ") || "Not subscribed"}</p><p><strong>Provider:</strong> Spinwheel</p><p className="muted">Automatic monitoring will become available after PESBW completes provider authorization, configures its secure API credentials, and enables the customer consent flow.</p><div className="alert">Sandbox setup is in progress. No real credit report has been requested and no live monitoring is active.</div><a className="text-button" href="https://docs.spinwheel.io/reference/api-authentication" target="_blank" rel="noreferrer">View Spinwheel API setup instructions ↗</a></div></section> : section === "overview" ? <>
        <section className="welcome"><div><p className="gold-label">FINANCIAL EMPOWERMENT</p><h2>Take control of your financial future.</h2><p>Organize your credit information, track accounts and collections, record score changes, manage disputes, and keep documents together.</p></div></section>
        <section className="section-heading"><h2>Your Snapshot</h2><p>Your private records, in one place.</p></section>
        <section className="feature-grid">{Object.entries(modules).filter(([key]) => key !== "overview").map(([key,m]) => <button className="feature-card dashboard-card" key={key} onClick={() => setSection(key)}><div className="feature-icon">{key === "accounts" ? "💳" : key === "collections" ? "📁" : key === "scores" ? "📈" : key === "disputes" ? "⚖️" : "🔒"}</div><h3>{m.label}</h3><p>Records saved in your secure account.</p><span className="view-link">{totals[key] ?? 0} records · Open →</span></button>)}</section>
      </> : <>
        <section className="section-heading section-actions"><div><h2>{current.label}</h2><p>Add and manage information in your private account.</p></div><button className="primary-button" onClick={startNew}>+ Add {section === "scores" ? "Score" : section === "documents" ? "Document" : "Record"}</button></section>
        {editing !== null && <form className="record-form" onSubmit={saveRecord}><div className="form-heading"><h3>{editing === "new" ? "Add new record" : "Edit record"}</h3><button type="button" className="text-button" onClick={cancelEdit}>Cancel</button></div><div className="form-grid">
          {current.fields.map(([key,label,type]) => <label key={key}>{label}{type === "textarea" ? <textarea value={form[key] ?? ""} onChange={e => setForm({...form,[key]:e.target.value})} rows="3" /> : type === "boolean" ? <select value={String(form[key] ?? false)} onChange={e => setForm({...form,[key]:e.target.value})}><option value="false">No</option><option value="true">Yes</option></select> : <input type={type} step={type === "number" ? "0.01" : undefined} value={form[key] ?? ""} onChange={e => setForm({...form,[key]:e.target.value})} />}</label>)}
          {section === "documents" && <label className="file-field">Choose file (PDF, JPG or PNG; max 10 MB)<input type="file" accept="application/pdf,image/jpeg,image/png" onChange={e => setUpload(e.target.files?.[0] || null)} /></label>}
        </div><button className="primary-button" disabled={busy}>{busy ? "Saving…" : "Save record"}</button></form>}
        {busy && !editing && <p className="muted">Loading…</p>}
        {!busy && data.length === 0 && editing === null && <div className="empty-state"><div>✦</div><h3>No records yet</h3><p>Add your first {current.label.toLowerCase()} record to get started.</p><button className="primary-button" onClick={startNew}>Add first record</button></div>}
        {data.length > 0 && <div className="records-list">{data.map(row => <article className="record-card" key={row.id}><div className="record-main"><h3>{section === "accounts" ? pretty(row.account_name) : section === "collections" ? pretty(row.collection_agency || row.original_creditor) : section === "scores" ? pretty(row.credit_bureau) + " · " + pretty(row.credit_score) : section === "disputes" ? pretty(row.account_name) + " · " + pretty(row.credit_bureau) : pretty(row.document_name)}</h3><p>{section === "accounts" ? "Balance: " + pretty(row.account_balance) + " · Status: " + pretty(row.payment_status) : section === "collections" ? "Balance: " + pretty(row.current_balance) + " · Status: " + pretty(row.account_status) : section === "scores" ? pretty(row.score_model) + " · Date: " + pretty(row.score_date) : section === "disputes" ? "Status: " + pretty(row.dispute_status) + " · Deadline: " + pretty(row.response_deadline) : pretty(row.document_type) + " · " + pretty(row.description)}</p></div><div className="record-actions">{section === "documents" && row.file_path && <button onClick={() => openDocument(row)}>Open</button>}<button onClick={() => startEdit(row)}>Edit</button><button className="danger-button" onClick={() => removeRecord(row)}>Delete</button></div></article>)}</div>}
      </>}
      <footer><strong>PESBW FINANCIAL</strong><p>Your Credit. Your Money. Your Future.</p><small>© {new Date().getFullYear()} PESBW LLC.</small></footer>
    </main>
  </div>;
}
