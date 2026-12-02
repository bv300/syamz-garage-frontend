import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Icon, { type IconName } from "../components/Icon";
import {
  bootstrapSession,
  getAppointments,
  getCurrentUser,
  getStaffCustomers,
  getStaffReports,
  getStaffOffers,
  getStaffRewardCustomers,
  getStaffLeads,
  getStaffLeadAssignees,
  getStaffCampaigns,
  getJobs,
  getInventoryParts,
  getSuppliers,
  getPurchaseOrders,
  getStaffSupportTickets,
  getStaffSupportAssignees,
  getJobEstimate,
  getJobInvoice,
  getOverview,
  getTokenSessions,
  isMockMode,
  login,
  logout,
  createJobCard,
  createInventoryPart,
  createStaffOffer,
  createStaffCoupon,
  createStaffLead,
  createStaffCampaign,
  createSupplier,
  createPurchaseOrder,
  adjustInventoryStock,
  adjustStaffLoyaltyPoints,
  issueJobInvoice,
  revokeTokenSession,
  saveJobEstimate,
  recordJobPayment,
  sendJobEstimate,
  transitionPurchaseOrder,
  updateStaffSupportTicket,
  updateStaffOffer,
  updateStaffLead,
  updateStaffCampaign,
  updateAppointmentStatus,
} from "../lib/api";
import type { ApiUser, AppointmentRow, CustomerInvoice, InventoryPart, JobRow, LeadStage, Overview, PurchaseOrder, ReportSummary, StaffCampaign, StaffCustomer, StaffLead, StaffOffer, StaffRewardCustomer, StaffSupportAssignee, Supplier, SupportTicket, TokenSession } from "../types";

type Section = "overview" | "appointments" | "workshop" | "billing" | "customers" | "support" | "inventory" | "offers" | "leads" | "campaigns" | "reports" | "security";

const navigation: { id: Section; label: string; icon: IconName; group: string }[] = [
  { id: "overview", label: "Overview", icon: "grid", group: "WORKSPACE" },
  { id: "appointments", label: "Appointments", icon: "calendar", group: "WORKSPACE" },
  { id: "workshop", label: "Workshop jobs", icon: "wrench", group: "WORKSPACE" },
  { id: "billing", label: "Invoices & payments", icon: "chart", group: "MANAGE" },
  { id: "customers", label: "Customers", icon: "users", group: "MANAGE" },
  { id: "support", label: "Support tickets", icon: "bell", group: "MANAGE" },
  { id: "inventory", label: "Inventory", icon: "box", group: "MANAGE" },
  { id: "offers", label: "Loyalty & offers", icon: "gift", group: "GROW" },
  { id: "leads", label: "Lead pipeline", icon: "users", group: "GROW" },
  { id: "campaigns", label: "Campaign plans", icon: "bell", group: "GROW" },
  { id: "reports", label: "Reports", icon: "chart", group: "GROW" },
  { id: "security", label: "Security", icon: "shield", group: "SYSTEM" },
];

const leadStages: { value: LeadStage; label: string }[] = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "quote_sent", label: "Quote sent" },
  { value: "follow_up", label: "Follow-up" },
  { value: "booked", label: "Booked" },
  { value: "won", label: "Won" },
  { value: "lost", label: "Lost" },
];

const demoStaff: ApiUser = {
  id: 1,
  email: "owner@syamzgarage.test",
  full_name: "Garage Owner",
  role: "owner",
  phone_number: "",
};

const fallbackOverview: Overview = {
  appointments_today: 0,
  active_jobs: 0,
  estimates_waiting_approval: 0,
  month_revenue_aed: "0.00",
  monthly_revenue: Array(12).fill(0),
  service_mix: [],
  can_view_finance: true,
  can_view_operations: true,
};

function customerLabel(row: AppointmentRow | JobRow) {
  return row.customer || row.customer_email || "Customer";
}

function vehicleLabel(row: AppointmentRow | JobRow) {
  return row.vehicle || row.vehicle_summary || "Vehicle";
}

function serviceLabel(row: AppointmentRow | JobRow) {
  return row.service || row.service_name || "Workshop service";
}

function initials(name: string) {
  return name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");
}

function canSeeNavigation(section: Section, role: string) {
  if (section === "security") return role === "owner";
  if (section === "billing") return ["owner", "accountant"].includes(role);
  if (section === "customers") return ["owner", "advisor", "store_manager"].includes(role);
  if (section === "support") return ["owner", "advisor", "store_manager"].includes(role);
  if (section === "inventory") return ["owner", "store_manager"].includes(role);
  if (section === "offers") return ["owner", "marketing_manager"].includes(role);
  if (section === "leads") return ["owner", "advisor", "marketing_manager"].includes(role);
  if (section === "campaigns") return ["owner", "marketing_manager"].includes(role);
  if (section === "reports") return ["owner", "advisor", "store_manager", "accountant", "marketing_manager"].includes(role);
  if (section === "appointments" || section === "workshop") {
    return ["owner", "advisor", "store_manager", "technician"].includes(role);
  }
  return true;
}

function timeLabel(row: AppointmentRow) {
  if (row.time) return row.time;
  if (row.scheduled_for) {
    return new Date(row.scheduled_for).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return "—";
}

function StaffLogin({ onLogin }: { onLogin: (user: ApiUser) => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isMockMode) {
      onLogin(demoStaff);
      return;
    }
    setError("");
    setBusy(true);
    const data = new FormData(event.currentTarget);
    try {
      const user = await login(
        String(data.get("email") || "").trim(),
        String(data.get("password") || ""),
        String(data.get("otp_code") || "").trim(),
      );
      if (user.role === "customer") {
        await logout();
        setError("Use the customer portal to sign in with this account.");
        return;
      }
      onLogin(user);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="staff-login-page">
      <a className="brand brand-light" href="/"><span className="brand-mark">S</span><span className="brand-copy"><strong>SYAMZ</strong><small>GARAGE</small></span></a>
      <form className="staff-login-card" onSubmit={submit}>
        <span className="eyebrow eyebrow-red">STAFF CONSOLE</span>
        <h1>Workshop access</h1>
        <p>Sign in with your staff account and authenticator code.</p>
        {isMockMode && <p className="mock-login-note">Local demo session: credentials are not checked.</p>}
        <label>Email address<input name="email" type="email" autoComplete="username" required={!isMockMode} /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required={!isMockMode} /></label>
        <label>Authenticator code<input name="otp_code" inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={8} required={!isMockMode} /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-red button-full" disabled={busy}>{busy ? "Signing in..." : "Sign in securely"} <Icon name="arrow" size={16} /></button>
        <a className="setup-link" href="/account/login/?next=/account/two_factor/setup/">Set up a staff authenticator</a>
      </form>
    </main>
  );
}

function SecurityPanel() {
  const [state, setState] = useState<"outstanding" | "blacklisted">("outstanding");
  const [sessions, setSessions] = useState<TokenSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | number | null>(null);

  async function loadSessions() {
    setLoading(true);
    setError("");
    try {
      const result = await getTokenSessions(state);
      setSessions(result.results);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Token sessions could not be loaded.");
      setSessions([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadSessions();
  }, [state]);

  async function revoke(session: TokenSession) {
    if (!window.confirm(`Revoke the refresh session for ${session.user_email || "this account"}?`)) return;
    setBusyId(session.id);
    setError("");
    try {
      await revokeTokenSession(session.id);
      await loadSessions();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Session could not be revoked.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="security-page">
      <div className="security-intro">
        <div className="security-emblem"><Icon name="shield" size={23} /></div>
        <div><span className="eyebrow">ACCOUNT PROTECTION</span><h2>Refresh token sessions</h2><p>Review active refresh sessions and revoke access that should no longer continue.</p></div>
      </div>
      <div className="security-callout"><Icon name="check" size={17} /><span><strong>Raw tokens stay private.</strong> This view shows session metadata only. Revoking a refresh token prevents future refreshes; short-lived access tokens expire within five minutes.</span></div>
      <div className="session-toolbar">
        <div className="segmented-control" role="tablist" aria-label="Token session state">
          <button role="tab" aria-selected={state === "outstanding"} className={state === "outstanding" ? "selected" : ""} onClick={() => setState("outstanding")}>Outstanding</button>
          <button role="tab" aria-selected={state === "blacklisted"} className={state === "blacklisted" ? "selected" : ""} onClick={() => setState("blacklisted")}>Blacklisted</button>
        </div>
        <button className="quiet-button" onClick={() => void loadSessions()}><Icon name="clock" size={15} /> Refresh list</button>
      </div>
      {error && <div className="form-error notice-error" role="alert">{error}</div>}
      <div className="session-table-wrap">
        <table className="data-table session-table">
          <thead><tr><th>ACCOUNT</th><th>SESSION ID</th><th>ISSUED</th><th>EXPIRES</th><th>STATE</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="table-empty">Loading sessions...</td></tr>
            ) : sessions.length === 0 ? (
              <tr><td colSpan={6} className="table-empty">No {state} sessions are available.</td></tr>
            ) : sessions.map((session) => (
              <tr key={session.id}>
                <td><div className="account-cell"><span>{initials(session.user_email || "Deleted user")}</span><div><strong>{session.user_email || "Deleted user"}</strong><small>{session.label || "Refresh session"}</small></div></div></td>
                <td><code>{session.jti.slice(0, 14)}</code></td>
                <td>{new Date(session.created_at).toLocaleString()}</td>
                <td>{new Date(session.expires_at).toLocaleString()}</td>
                <td><span className={"token-state token-" + session.state}><i />{session.state}</span></td>
                <td className="session-action">
                  {session.state === "outstanding" && (
                    <button className="revoke-button" disabled={busyId === session.id} onClick={() => void revoke(session)}>
                      {busyId === session.id ? "Revoking..." : "Revoke"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="security-footnote"><span>Refresh sessions rotate after each use.</span><span>Expired records are cleaned up by the backend maintenance command.</span></div>
    </section>
  );
}

function MetricCard({ label, value, suffix, context, icon, tone }: {
  label: string; value: string; suffix: string; context: string; icon: IconName; tone: string;
}) {
  return (
    <article className="metric-card">
      <div className="metric-top"><span>{label}</span><span className={"metric-icon " + tone}><Icon name={icon} size={17} /></span></div>
      <div className="metric-value">{value}<small>{suffix}</small></div>
      <div className="metric-change"><span>{context}</span></div>
    </article>
  );
}

function OverviewPanel({ overview, appointments, jobs, onNavigate, onSetStatus, onCreateJob }: {
  overview: Overview;
  appointments: AppointmentRow[];
  jobs: JobRow[];
  onNavigate: (section: "appointments" | "workshop") => void;
  onSetStatus?: (id: string | number, status: "confirmed" | "cancelled") => void;
  onCreateJob?: (id: string | number) => void;
}) {
  const monthlyRevenue = overview.monthly_revenue || [];
  const maxMonthlyRevenue = Math.max(1, ...monthlyRevenue);
  const serviceMix = overview.service_mix || [];
  const serviceTotal = serviceMix.reduce((total, item) => total + item.value, 0);
  const segmentColors = ["#ce302a", "#555a5a", "#be9c59", "#9ca19a", "#d8d9d4"];
  let segmentEnd = 0;
  const donutSegments = serviceTotal
    ? serviceMix.map((item, index) => {
        const start = segmentEnd;
        segmentEnd += (item.value / serviceTotal) * 100;
        return `${segmentColors[index % segmentColors.length]} ${start}% ${segmentEnd}%`;
      })
    : ["#e9e9e5 0 100%"];
  const donutBackground = `conic-gradient(${donutSegments.join(", ")})`;

  return (
    <>
      <div className="metric-grid">
        {overview.can_view_operations && <MetricCard label="BOOKINGS TODAY" value={String(overview.appointments_today).padStart(2, "0")} suffix="visits" context="Scheduled today" icon="calendar" tone="metric-red" />}
        {overview.can_view_operations && <MetricCard label="ACTIVE JOBS" value={String(overview.active_jobs).padStart(2, "0")} suffix="in workshop" context="Not yet delivered" icon="wrench" tone="metric-dark" />}
        {overview.can_view_operations && <MetricCard label="AWAITING APPROVAL" value={String(overview.estimates_waiting_approval).padStart(2, "0")} suffix="estimates" context="Needs review" icon="clock" tone="metric-amber" />}
        {overview.can_view_finance && <MetricCard label="MONTH REVENUE" value={"AED " + Number(overview.month_revenue_aed).toLocaleString()} suffix="" context="Payments received" icon="chart" tone="metric-green" />}
      </div>
      {(overview.can_view_finance || overview.can_view_operations) && <div className={"analytics-grid " + (!(overview.can_view_finance && overview.can_view_operations) ? "analytics-single" : "")}>
        {overview.can_view_finance && (
        <section className="dashboard-card revenue-card">
          <div className="card-heading"><div><span className="eyebrow">PERFORMANCE</span><h2>Workshop revenue</h2></div><span className="card-period">This year <span>⌄</span></span></div>
          <div className="revenue-total"><strong>AED {Number(overview.month_revenue_aed).toLocaleString()}</strong><span className="positive-tag">Collected</span><small>Payments received this month</small></div>
          <div className="revenue-chart" role="img" aria-label="Monthly revenue trend">
            <div className="chart-y-labels"><span>100%</span><span>75%</span><span>50%</span><span>0</span></div>
            <div className="chart-bars">{monthlyRevenue.map((amount, index) => (
              <div className="chart-column" key={index}><span className={index === new Date().getMonth() ? "chart-bar chart-current" : "chart-bar"} style={{ height: (amount > 0 ? Math.max(2, amount / maxMonthlyRevenue * 100) : 0) + "%" }} /><small>{["J","F","M","A","M","J","J","A","S","O","N","D"][index]}</small></div>
            ))}</div>
          </div>
        </section>
        )}
        {overview.can_view_operations && <section className="dashboard-card mix-card">
          <div className="card-heading"><div><span className="eyebrow">SERVICE MIX</span><h2>What customers need</h2></div><button className="more-button" aria-label="More service mix options">···</button></div>
          <div className="mix-visual"><div className="mix-donut" style={{ background: donutBackground }}><div><strong>{serviceTotal ? "100%" : "—"}</strong><span>{serviceTotal ? "service share" : "no jobs yet"}</span></div></div></div>
          <div className="mix-legend">{serviceMix.map((item, index) => (
            <div className="legend-row" key={item.label}><span className={"legend-dot legend-" + index} /><span>{item.label}</span><strong>{item.value}%</strong></div>
          ))}</div>
        </section>
        }
      </div>}
      {overview.can_view_operations && <div className="dashboard-lower-grid">
        <section className="dashboard-card table-card">
          <div className="card-heading"><div><span className="eyebrow">TODAY</span><h2>Appointment schedule</h2></div><button type="button" onClick={() => onNavigate("appointments")} className="card-link">View schedule <Icon name="arrow" size={14} /></button></div>
          <AppointmentTable rows={appointments.slice(0, 4)} onSetStatus={onSetStatus} onCreateJob={onCreateJob} />
        </section>
        <section className="dashboard-card jobs-card">
          <div className="card-heading"><div><span className="eyebrow">LIVE WORKSHOP</span><h2>Job progress</h2></div><button type="button" onClick={() => onNavigate("workshop")} className="card-link">All jobs <Icon name="arrow" size={14} /></button></div>
          <JobList rows={jobs.slice(0, 3)} />
        </section>
      </div>}
    </>
  );
}

function AppointmentTable({ rows, onSetStatus, onCreateJob }: {
  rows: AppointmentRow[];
  onSetStatus?: (id: string | number, status: "confirmed" | "cancelled") => void;
  onCreateJob?: (id: string | number) => void;
}) {
  if (!rows.length) return <div className="table-empty">No appointment records to show.</div>;
  return (
    <div className="table-scroll"><table className="data-table"><thead><tr><th>VISIT</th><th>CUSTOMER</th><th>SERVICE</th><th>TIME</th><th>STATUS</th></tr></thead>
      <tbody>{rows.map((row) => {
        const name = customerLabel(row);
        return <tr key={row.id}>
          <td className="visit-id">{row.id}</td>
          <td><div className="customer-cell"><span className="avatar">{row.initials || initials(name)}</span><div><strong>{name}</strong><small>{vehicleLabel(row)}</small></div></div></td>
          <td>{serviceLabel(row)}</td><td>{timeLabel(row)}</td><td>
            <span className={"status-badge " + row.status.toLowerCase().replaceAll(" ", "-")}>{row.status.replaceAll("_", " ")}</span>
            {onSetStatus && row.status === "requested" && <div className="table-actions"><button type="button" className="table-status-action confirm" onClick={() => onSetStatus(row.id, "confirmed")}>Confirm</button><button type="button" className="table-status-action" onClick={() => onSetStatus(row.id, "cancelled")}>Cancel</button></div>}
            {onCreateJob && row.status === "confirmed" && !row.has_job_card && <div className="table-actions"><button type="button" className="table-status-action confirm" onClick={() => onCreateJob(row.id)}>Start job</button></div>}
          </td>
        </tr>;
      })}</tbody>
    </table></div>
  );
}

function JobList({ rows }: { rows: JobRow[] }) {
  if (!rows.length) return <div className="table-empty">No active workshop jobs.</div>;
  return <div className="job-list">{rows.map((row) => {
    const progress = row.progress ?? row.progress_percent ?? 0;
    return <article className="job-item" key={row.id}>
      <div className="job-item-top"><div><span className="job-id">{row.id}</span><strong>{serviceLabel(row)}</strong></div><span className="job-progress-label">{progress}%</span></div>
      <div className="job-customer"><span>{customerLabel(row)}</span><span>{vehicleLabel(row)}</span></div>
      <div className="progress-track"><span style={{ width: progress + "%" }} /></div>
      <div className="job-item-bottom"><span>{row.status}</span><span>{row.technician || "Workshop team"}</span></div>
    </article>;
  })}</div>;
}

type EstimateDraftLine = {
  description: string;
  quantity: string;
  unit_price_aed: string;
  discount_aed: string;
  tax_aed: string;
  is_labour: boolean;
};

const emptyEstimateLine = (): EstimateDraftLine => ({
  description: "",
  quantity: "1.00",
  unit_price_aed: "0.00",
  discount_aed: "0.00",
  tax_aed: "0.00",
  is_labour: false,
});

function moneyLabel(value: number) {
  return "AED " + value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function EstimateEditor({ job, onClose, onSent }: {
  job: JobRow;
  onClose: () => void;
  onSent: () => void;
}) {
  const [estimate, setEstimate] = useState<Awaited<ReturnType<typeof getJobEstimate>>>(null);
  const [lines, setLines] = useState<EstimateDraftLine[]>([emptyEstimateLine()]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    getJobEstimate(job.id)
      .then((result) => {
        if (!active) return;
        setEstimate(result);
        if (result?.items.length) {
          setLines(result.items.map((item) => ({
            description: item.description,
            quantity: item.quantity,
            unit_price_aed: item.unit_price_aed,
            discount_aed: item.discount_aed,
            tax_aed: item.tax_aed,
            is_labour: item.is_labour,
          })));
        }
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : "Estimate could not be loaded.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [job.id]);

  const editable = !estimate || estimate.status === "draft" || estimate.status === "rejected";
  const subtotal = lines.reduce((sum, line) => sum + Number(line.quantity || 0) * Number(line.unit_price_aed || 0), 0);
  const discount = lines.reduce((sum, line) => sum + Number(line.discount_aed || 0), 0);
  const tax = lines.reduce((sum, line) => sum + Number(line.tax_aed || 0), 0);
  const total = subtotal - discount + tax;

  function updateLine(index: number, key: keyof EstimateDraftLine, value: string | boolean) {
    setLines((current) => current.map((line, currentIndex) => currentIndex === index ? { ...line, [key]: value } : line));
    setDirty(true);
    setNotice("");
  }

  async function saveDraft() {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const result = await saveJobEstimate(job.id, lines);
      setEstimate(result);
      setDirty(false);
      setNotice(`Version ${result.version_number} saved as a draft.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Estimate could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function sendForApproval() {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      let saved = estimate;
      if (dirty || !saved || saved.status === "rejected") {
        saved = await saveJobEstimate(job.id, lines);
        setEstimate(saved);
        setDirty(false);
      }
      const result = await sendJobEstimate(job.id);
      setEstimate(result);
      setNotice(`Version ${result.version_number} sent to the customer.`);
      onSent();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Estimate could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="estimate-editor" aria-label={`Estimate for job ${job.id}`}>
    <div className="estimate-editor-heading"><div><span className="eyebrow">CUSTOMER QUOTE</span><h3>{serviceLabel(job)} · {vehicleLabel(job)}</h3></div><button type="button" className="quiet-button" onClick={onClose}>Close</button></div>
    {loading ? <div className="table-empty">Loading estimate...</div> : <>
      {estimate && <div className="estimate-state-line"><span>Version {estimate.version_number}</span><span className={`status-badge ${estimate.status.replaceAll("_", "-")}`}>{estimate.status.replaceAll("_", " ")}</span></div>}
      {!editable ? <p className="estimate-readonly-note">This estimate has already been sent or approved. The customer decision is shown in the portal.</p> : <>
        {lines.map((line, index) => <div className="estimate-edit-row" key={index}>
          <label className="estimate-description">Description<input required maxLength={240} value={line.description} onChange={(event) => updateLine(index, "description", event.target.value)} placeholder="Part, inspection or labour" /></label>
          <label>Qty<input required type="number" min="0.01" step="0.01" value={line.quantity} onChange={(event) => updateLine(index, "quantity", event.target.value)} /></label>
          <label>Unit AED<input required type="number" min="0" step="0.01" value={line.unit_price_aed} onChange={(event) => updateLine(index, "unit_price_aed", event.target.value)} /></label>
          <label>Discount<input type="number" min="0" step="0.01" value={line.discount_aed} onChange={(event) => updateLine(index, "discount_aed", event.target.value)} /></label>
          <label>Tax<input type="number" min="0" step="0.01" value={line.tax_aed} onChange={(event) => updateLine(index, "tax_aed", event.target.value)} /></label>
          <label className="estimate-labour-check"><input type="checkbox" checked={line.is_labour} onChange={(event) => updateLine(index, "is_labour", event.target.checked)} /> Labour</label>
          <button type="button" className="remove-estimate-line" aria-label={`Remove line ${index + 1}`} disabled={lines.length === 1} onClick={() => { setLines((current) => current.filter((_, row) => row !== index)); setDirty(true); }}>×</button>
        </div>)}
        <div className="estimate-editor-actions"><button type="button" className="quiet-button" onClick={() => { setLines((current) => [...current, emptyEstimateLine()]); setDirty(true); }}>+ Add line</button></div>
        <div className="estimate-editor-totals"><span>Tax amounts are entered per line using the garage’s approved tax policy.</span><div><small>Subtotal {moneyLabel(subtotal)}</small><small>Discount −{moneyLabel(discount)}</small><small>Tax +{moneyLabel(tax)}</small><strong>Total {moneyLabel(total)}</strong></div></div>
        <div className="estimate-editor-footer"><span>Save a draft to retain this quote. Sending makes this version visible to the customer for line by line approval.</span><div><button type="button" className="quiet-button" disabled={busy || loading} onClick={() => void saveDraft()}>{busy ? "Saving..." : "Save draft"}</button><button type="button" className="button button-red" disabled={busy || loading || total < 0} onClick={() => void sendForApproval()}>{busy ? "Working..." : "Send for approval"}</button></div></div>
      </>}
      {error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="estimate-success" role="status">{notice}</p>}
    </>}
  </section>;
}

function StaffInvoicePanel({ job, onRecorded }: { job: JobRow; onRecorded: () => void }) {
  const [invoice, setInvoice] = useState<CustomerInvoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [method, setMethod] = useState<"cash" | "card" | "bank_transfer">("cash");
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  useEffect(() => {
    let active = true;
    getJobInvoice(job.id)
      .then((result) => { if (active) setInvoice(result); })
      .catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : "Invoice could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [job.id]);

  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!invoice) return;
    const data = new FormData(event.currentTarget);
    const amount = String(data.get("amount_aed") || "").trim();
    const providerReference = String(data.get("provider_reference") || "").trim();
    if (!window.confirm(`Confirm AED ${amount} received by ${method.replaceAll("_", " ")}? This records funds already received; it does not process a charge.`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await recordJobPayment(job.id, {
        idempotency_key: idempotencyKey,
        method,
        amount_aed: amount,
        ...(providerReference ? { provider_reference: providerReference } : {}),
      });
      setInvoice(result.invoice);
      setNotice(`Payment ${result.payment.id} recorded. Balance due: ${moneyLabel(Number(result.invoice.balance_due_aed))}.`);
      onRecorded();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Payment could not be recorded.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="staff-invoice-panel table-empty">Loading invoice...</div>;
  if (!invoice) return <div className="staff-invoice-panel form-error" role="alert">{error || "Invoice could not be loaded."}</div>;
  return <section className="staff-invoice-panel">
    <div className="estimate-editor-heading"><div><span className="eyebrow">{invoice.invoice_number}</span><h3>{invoice.service_name} · {invoice.vehicle_summary}</h3></div><span className={`status-badge ${invoice.status.replaceAll("_", "-")}`}>{invoice.status.replaceAll("_", " ")}</span></div>
    <div className="estimate-editor-totals"><span>Record verified funds received only. Cash, terminal card, and bank transfer are supported; no gateway charge is made.</span><div><small>Invoice {moneyLabel(Number(invoice.total_aed))}</small><small>Paid {moneyLabel(Number(invoice.amount_paid_aed))}</small><strong>Balance {moneyLabel(Number(invoice.balance_due_aed))}</strong></div></div>
    {invoice.payments.map((payment) => <div className="finance-total staff-payment-row" key={payment.id}><span>{payment.method.replaceAll("_", " ")} · {payment.status.replaceAll("_", " ")} · {new Date(payment.created_at).toLocaleDateString()}</span><strong>{moneyLabel(Number(payment.amount_aed))}</strong></div>)}
    {["issued", "partially_paid"].includes(invoice.status) && Number(invoice.balance_due_aed) > 0 && <form className="staff-payment-form" onSubmit={submitPayment}>
      <label>Method<select value={method} onChange={(event) => setMethod(event.target.value as typeof method)}><option value="cash">Cash</option><option value="card">Card terminal</option><option value="bank_transfer">Bank transfer</option></select></label>
      <label>Amount AED<input name="amount_aed" type="number" min="0.01" max={invoice.balance_due_aed} step="0.01" required /></label>
      {method !== "cash" && <label>Receipt reference<input name="provider_reference" required maxLength={120} /></label>}
      <button className="button button-red" disabled={busy}>{busy ? "Recording..." : "Record received payment"}</button>
    </form>}
    {error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="estimate-success" role="status">{notice}</p>}
  </section>;
}

function WorkshopJobsPanel({ rows, canManageEstimates, canIssueInvoices, canRecordPayments = canIssueInvoices, onRefresh }: {
  rows: JobRow[];
  canManageEstimates: boolean;
  canIssueInvoices: boolean;
  canRecordPayments?: boolean;
  onRefresh: () => void;
}) {
  const [openJobId, setOpenJobId] = useState<string | number | null>(null);
  const [paymentJobId, setPaymentJobId] = useState<string | number | null>(null);
  const [busyInvoiceId, setBusyInvoiceId] = useState<string | number | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function issueInvoice(job: JobRow) {
    if (!window.confirm(`Issue an invoice for ${customerLabel(job)} from the approved estimate?`)) return;
    setBusyInvoiceId(job.id);
    setNotice("");
    setError("");
    try {
      const invoice = await issueJobInvoice(job.id);
      setNotice(`Invoice ${invoice.invoice_number} issued for ${moneyLabel(Number(invoice.total_aed))}.`);
      onRefresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Invoice could not be issued.");
    } finally {
      setBusyInvoiceId(null);
    }
  }

  return <section className="dashboard-card full-table-card workshop-workflow-card">
    <div className="card-heading"><div><span className="eyebrow">LIVE JOB CARDS</span><h2>Work in progress</h2></div><span className="record-count">{rows.length} records</span></div>
    {notice && <div className="estimate-success" role="status">{notice}</div>}{error && <div className="form-error notice-error" role="alert">{error}</div>}
    {!rows.length ? <div className="table-empty">No workshop jobs match this search.</div> : <div className="job-list">{rows.map((row) => {
      const normalizedStatus = row.status.toLowerCase().replaceAll(" ", "_");
      const estimateStage = ["inspection", "estimate_ready"].includes(normalizedStatus);
      const canEditEstimate = canManageEstimates && estimateStage;
      const canIssue = canIssueInvoices && normalizedStatus === "ready" && !row.invoice_status;
      const hasInvoice = Boolean(row.invoice_status);
      return <article className="workshop-job-entry" key={row.id}>
        <div className="job-item">
          <div className="job-item-top"><div><span className="job-id">{row.id}</span><strong>{serviceLabel(row)}</strong></div><span className="job-progress-label">{row.progress ?? row.progress_percent ?? 0}%</span></div>
          <div className="job-customer"><span>{customerLabel(row)}</span><span>{vehicleLabel(row)}</span></div>
          <div className="progress-track"><span style={{ width: (row.progress ?? row.progress_percent ?? 0) + "%" }} /></div>
          <div className="job-item-bottom"><span>{row.status}</span><span>{row.technician || row.assigned_technician_name || "Workshop team"}</span></div>
          {(canEditEstimate || canIssue || hasInvoice) && <div className="workshop-job-actions">
            {canEditEstimate && <button type="button" className="quiet-button" onClick={() => { setOpenJobId(openJobId === row.id ? null : row.id); setError(""); }}>Prepare estimate</button>}
            {canIssue && <button type="button" className="button button-red" disabled={busyInvoiceId === row.id} onClick={() => void issueInvoice(row)}>{busyInvoiceId === row.id ? "Issuing..." : "Issue invoice"}</button>}
            {hasInvoice && canRecordPayments && !isMockMode && <button type="button" className="quiet-button" onClick={() => setPaymentJobId(paymentJobId === row.id ? null : row.id)}>{paymentJobId === row.id ? "Close payment" : "View / record payment"}</button>}
            {hasInvoice && <span className="invoice-issued-label">{row.invoice_number || "Invoice"} · {row.invoice_status?.replaceAll("_", " ")}</span>}
          </div>}
        </div>
        {openJobId === row.id && <EstimateEditor job={row} onClose={() => setOpenJobId(null)} onSent={() => { setOpenJobId(null); onRefresh(); }} />}
        {paymentJobId === row.id && <StaffInvoicePanel job={row} onRecorded={onRefresh} />}
      </article>;
    })}</div>}
  </section>;
}

function CustomerTable({ rows }: { rows: StaffCustomer[] }) {
  if (!rows.length) return <div className="table-empty">No customer records to show.</div>;
  return <div className="table-scroll"><table className="data-table"><thead><tr><th>CUSTOMER</th><th>CONTACT</th><th>VEHICLES</th><th>APPOINTMENTS</th><th>JOINED</th></tr></thead>
    <tbody>{rows.map((customer) => <tr key={customer.id}>
      <td><div className="customer-cell"><span className="avatar">{initials(customer.full_name)}</span><div><strong>{customer.full_name}</strong><small>{customer.email}</small></div></div></td>
      <td>{customer.phone_number || "—"}</td><td>{customer.vehicle_count}</td><td>{customer.appointment_count}</td>
      <td>{new Date(customer.date_joined).toLocaleDateString()}</td>
    </tr>)}</tbody>
  </table></div>;
}

function SupportPanel() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [assignees, setAssignees] = useState<StaffSupportAssignee[]>([]);
  const [ticketCount, setTicketCount] = useState(0);
  const [ticketPage, setTicketPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [ticketStatus, setTicketStatus] = useState<"all" | SupportTicket["status"]>("all");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  async function reload(statusFilter = ticketStatus, pageNumber = ticketPage) {
    const page = await getStaffSupportTickets(statusFilter === "all" ? undefined : statusFilter, pageNumber);
    setTickets(page.results);
    setTicketCount(page.count);
    setHasNextPage(Boolean(page.next));
  }

  useEffect(() => {
    reload(ticketStatus, ticketPage).catch((caught) => setError(caught instanceof Error ? caught.message : "Support requests could not be loaded."));
  }, [ticketStatus, ticketPage]);

  useEffect(() => {
    getStaffSupportAssignees().then(setAssignees).catch((caught) => setError(caught instanceof Error ? caught.message : "Staff list could not be loaded."));
  }, []);

  async function updateTicket(ticket: SupportTicket, status: SupportTicket["status"]) {
    setBusyId(ticket.id);
    setError("");
    try {
      await updateStaffSupportTicket(ticket.id, { status });
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Support request could not be updated.");
    } finally {
      setBusyId(null);
    }
  }

  return <section className="dashboard-card full-table-card">
    <div className="card-heading"><div><span className="eyebrow">CUSTOMER CARE</span><h2>Support queue</h2></div><label className="support-filter">Status<select value={ticketStatus} onChange={(event) => { setTicketPage(1); setTicketStatus(event.target.value as typeof ticketStatus); }}><option value="all">All tickets</option><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select></label></div>
    {isMockMode && <div className="form-hint">Synthetic demo tickets live in local memory only.</div>}
    {error && <div className="form-error notice-error" role="alert">{error}</div>}
    {tickets.length === 0 ? <div className="table-empty">No support tickets match this filter.</div> : <div className="support-queue">{tickets.map((ticket) => <article className="support-queue-card" key={ticket.id}>
      <div className="support-queue-customer"><strong>{ticket.customer_name || ticket.customer_email || "Customer"}</strong><span>{ticket.customer_email}{ticket.customer_phone ? ` · ${ticket.customer_phone}` : ""}</span></div>
      <div className="support-queue-message"><strong>{ticket.subject}</strong><p>{ticket.description}</p><small>Received {new Date(ticket.created_at).toLocaleString()} · {ticket.assigned_to_name ? `Assigned to ${ticket.assigned_to_name}` : "Unassigned"}</small></div>
      <div className="support-queue-controls"><label>Priority<select value={ticket.priority} disabled={busyId === ticket.id} onChange={async (event) => {
        setBusyId(ticket.id);
        setError("");
        try { await updateStaffSupportTicket(ticket.id, { priority: Number(event.target.value) }); await reload(); }
        catch (caught) { setError(caught instanceof Error ? caught.message : "Priority could not be updated."); }
        finally { setBusyId(null); }
      }}><option value={1}>High</option><option value={2}>Normal</option><option value={3}>Low</option></select></label>
      <label>Status<select value={ticket.status} disabled={busyId === ticket.id} onChange={(event) => void updateTicket(ticket, event.target.value as SupportTicket["status"])}><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select></label>
      <label>Assigned to<select value={ticket.assigned_to ?? ""} disabled={busyId === ticket.id} onChange={async (event) => {
        setBusyId(ticket.id);
        setError("");
        try { await updateStaffSupportTicket(ticket.id, { assigned_to: event.target.value ? Number(event.target.value) : null }); await reload(); }
        catch (caught) { setError(caught instanceof Error ? caught.message : "Assignment could not be updated."); }
        finally { setBusyId(null); }
      }}><option value="">Unassigned</option>{assignees.map((assignee) => <option key={assignee.id} value={assignee.id}>{assignee.full_name} · {assignee.role.replaceAll("_", " ")}</option>)}</select></label></div>
    </article>)}</div>}
    {ticketCount > 100 && <div className="support-pagination"><span>Showing {(ticketPage - 1) * 100 + 1}–{Math.min(ticketPage * 100, ticketCount)} of {ticketCount}</span><div><button className="quiet-button" disabled={ticketPage <= 1} onClick={() => setTicketPage((page) => Math.max(1, page - 1))}>Previous</button><button className="quiet-button" disabled={!hasNextPage} onClick={() => setTicketPage((page) => page + 1)}>Next</button></div></div>}
  </section>;
}

function ReportsPanel() {
  const [period, setPeriod] = useState<ReportSummary["period"]>("30d");
  const [report, setReport] = useState<ReportSummary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    getStaffReports(period).then(setReport).catch((caught) => setError(caught instanceof Error ? caught.message : "Reports could not be loaded."));
  }, [period]);

  return <section className="report-page">
    <div className="card-heading"><div><span className="eyebrow">GARAGE PERFORMANCE</span><h2>Reports</h2></div><label className="support-filter">Period<select value={period} onChange={(event) => setPeriod(event.target.value as ReportSummary["period"])}><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="365d">Last 12 months</option></select></label></div>
    {isMockMode && <div className="form-hint">Synthetic report figures are for interface preview only.</div>}
    {error && <div className="form-error notice-error" role="alert">{error}</div>}
    {report && <>
      <p className="report-period">{new Date(report.start_date + "T00:00:00").toLocaleDateString()} – {new Date(report.end_date + "T00:00:00").toLocaleDateString()}</p>
      {report.operations && <>
        <h3 className="report-section-title">Operations</h3>
        <div className="report-metrics"><MetricCard label="SCHEDULED VISITS" value={String(report.operations.scheduled_visits)} suffix="" context="In selected period" icon="calendar" tone="metric-red" /><MetricCard label="JOBS CREATED" value={String(report.operations.jobs_created)} suffix="" context="In selected period" icon="wrench" tone="metric-dark" /><MetricCard label="ACTIVE JOBS" value={String(report.operations.active_jobs)} suffix="" context="Current workshop load" icon="clock" tone="metric-amber" /><MetricCard label="JOBS DELIVERED" value={String(report.operations.jobs_delivered)} suffix="" context="In selected period" icon="check" tone="metric-green" /></div>
        <div className="report-columns"><section className="dashboard-card"><h3>Bookings by status</h3>{report.operations.appointments_by_status.length ? report.operations.appointments_by_status.map((row) => <div className="report-row" key={row.status}><span>{row.status.replaceAll("_", " ")}</span><strong>{row.count}</strong></div>) : <div className="table-empty">No scheduled visits in this period.</div>}</section><section className="dashboard-card"><h3>Jobs by service category</h3>{report.operations.service_mix.length ? report.operations.service_mix.map((row) => <div className="report-row" key={row.category || "uncategorized"}><span>{row.category || "Uncategorized"}</span><strong>{row.count}</strong></div>) : <div className="table-empty">No jobs in this period.</div>}<div className="report-footnote">Customer feedback average: {report.operations.feedback_average == null ? "No reviews" : `${report.operations.feedback_average.toFixed(1)} / 5`}</div></section></div>
      </>}
      {report.finance && <><h3 className="report-section-title">Finance</h3><div className="report-metrics"><MetricCard label="PAYMENTS RECEIVED" value={`AED ${Number(report.finance.payments_received_aed).toLocaleString()}`} suffix="" context={`${report.finance.successful_payment_count} successful receipts`} icon="chart" tone="metric-green" /><MetricCard label="INVOICES ISSUED" value={String(report.finance.invoices_issued)} suffix="" context="In selected period" icon="box" tone="metric-dark" /><MetricCard label="OUTSTANDING" value={`AED ${Number(report.finance.outstanding_balance_aed).toLocaleString()}`} suffix="" context="Current issued balance" icon="clock" tone="metric-amber" /></div></>}
      {report.marketing && <><h3 className="report-section-title">Customer growth</h3><div className="report-metrics"><MetricCard label="NEW CUSTOMERS" value={String(report.marketing.new_customers)} suffix="" context="In selected period" icon="users" tone="metric-red" /><MetricCard label="NEW LEADS" value={String(report.marketing.new_leads)} suffix="" context="In selected period" icon="users" tone="metric-dark" /><MetricCard label="REFERRALS" value={String(report.marketing.referrals_attributed)} suffix="" context="Attributed sign-ups" icon="gift" tone="metric-amber" /><MetricCard label="ACTIVE CAMPAIGNS" value={String(report.marketing.active_campaigns)} suffix="" context={`${report.marketing.campaigns_created} created in period`} icon="bell" tone="metric-green" /></div><div className="form-hint">Delivery and conversion results appear after a messaging provider and campaign tracking are configured.</div></>}
    </>}
  </section>;
}

function localDateTimeInput(value: Date) {
  const local = new Date(value.getTime() - value.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function CouponForm({ offerId, onCreated }: { offerId: number; onCreated: () => void }) {
  const [code, setCode] = useState("");
  const [minimumBill, setMinimumBill] = useState("0.00");
  const [maximumDiscount, setMaximumDiscount] = useState("");
  const [totalLimit, setTotalLimit] = useState("");
  const [perCustomerLimit, setPerCustomerLimit] = useState("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await createStaffCoupon(offerId, {
        code: code.trim(),
        minimum_bill_aed: minimumBill,
        maximum_discount_aed: maximumDiscount || null,
        total_redemptions_limit: totalLimit ? Number(totalLimit) : null,
        per_customer_limit: Number(perCustomerLimit),
      });
      setCode("");
      onCreated();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Coupon could not be created.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="offer-coupon-form" onSubmit={(event) => void submit(event)}>
    <label>Coupon code<input value={code} onChange={(event) => setCode(event.target.value)} required maxLength={40} placeholder="SERVICE10" /></label>
    <label>Minimum bill AED<input type="number" min="0" step="0.01" value={minimumBill} onChange={(event) => setMinimumBill(event.target.value)} /></label>
    <label>Max discount AED<input type="number" min="0" step="0.01" value={maximumDiscount} onChange={(event) => setMaximumDiscount(event.target.value)} placeholder="No cap" /></label>
    <label>Total uses<input type="number" min="1" step="1" value={totalLimit} onChange={(event) => setTotalLimit(event.target.value)} placeholder="Unlimited" /></label>
    <label>Uses per customer<input type="number" min="1" step="1" value={perCustomerLimit} onChange={(event) => setPerCustomerLimit(event.target.value)} required /></label>
    <button className="quiet-button" disabled={busy}>{busy ? "Saving..." : "Add coupon"}</button>
    {error && <span className="form-error" role="alert">{error}</span>}
  </form>;
}

function RewardAdjustmentsPanel() {
  const [search, setSearch] = useState("");
  const [customers, setCustomers] = useState<StaffRewardCustomer[]>([]);
  const [selected, setSelected] = useState<StaffRewardCustomer | null>(null);
  const [pointsChange, setPointsChange] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const intent = useRef<{ fingerprint: string; key: string } | null>(null);

  async function findCustomers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = search.trim();
    if (term.length < 3 || term.length > 80) {
      setError("Enter 3 to 80 characters to search by customer name or email.");
      return;
    }
    setSearching(true);
    setError("");
    setNotice("");
    setSelected(null);
    try {
      const page = await getStaffRewardCustomers(term);
      setCustomers(page.results);
      if (page.results.length === 0) setNotice("No active customer matched that search.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Customer search failed.");
    } finally {
      setSearching(false);
    }
  }

  async function submitAdjustment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const points = Number(pointsChange);
    const trimmedReason = reason.trim();
    if (!Number.isInteger(points) || points === 0 || Math.abs(points) > 1000000 || !trimmedReason) {
      setError("Enter a non-zero whole number between −1,000,000 and 1,000,000 and a reason.");
      return;
    }
    const fingerprint = JSON.stringify({ customer: selected.id, points, reason: trimmedReason });
    const requestIntent = intent.current?.fingerprint === fingerprint
      ? intent.current
      : { fingerprint, key: crypto.randomUUID() };
    intent.current = requestIntent;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await adjustStaffLoyaltyPoints(selected.id, {
        idempotency_key: requestIntent.key,
        points,
        reason: trimmedReason,
      });
      const updated = { ...selected, points_balance: result.points_balance };
      setSelected(updated);
      setCustomers((current) => current.map((customer) => customer.id === updated.id ? updated : customer));
      intent.current = null;
      setPointsChange("");
      setReason("");
      setNotice(result.replayed ? "This request was already applied; the current balance is shown." : "Points adjustment recorded.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Points could not be adjusted.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="dashboard-card reward-adjustment-card">
    <div className="card-heading"><div><span className="eyebrow">LOYALTY CONTROL</span><h2>Adjust customer points</h2></div></div>
    <p className="form-hint">Search by name or email. Every signed adjustment needs a reason and is recorded in the audit log.</p>
    <form className="reward-search-form" onSubmit={(event) => void findCustomers(event)}>
      <label>Customer name or email<input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setSelected(null); setPointsChange(""); setReason(""); intent.current = null; }} minLength={3} maxLength={80} required /></label>
      <button className="quiet-button" disabled={searching}>{searching ? "Searching…" : "Find customer"}</button>
    </form>
    {customers.length > 0 && <div className="reward-customer-list" role="list" aria-label="Matching customers">{customers.map((customer) => <button type="button" role="listitem" aria-pressed={selected?.id === customer.id} className={selected?.id === customer.id ? "reward-customer selected" : "reward-customer"} key={customer.id} onClick={() => { setSelected(customer); setPointsChange(""); setReason(""); intent.current = null; setError(""); setNotice(""); }}>
      <span><strong>{customer.full_name}</strong><small>{customer.email}</small></span><span><strong>{customer.points_balance.toLocaleString()} pts</strong><small>{customer.loyalty_tier} tier</small></span>
    </button>)}</div>}
    {selected && <form className="reward-adjustment-form" onSubmit={(event) => void submitAdjustment(event)}>
      <div className="reward-current-balance"><span>Selected customer</span><strong>{selected.full_name}</strong><small>{selected.points_balance.toLocaleString()} points · {selected.loyalty_tier} tier</small></div>
      <label>Points change<input type="number" inputMode="numeric" step="1" min="-1000000" max="1000000" value={pointsChange} onChange={(event) => setPointsChange(event.target.value)} required aria-describedby="reward-points-help" /><small id="reward-points-help">Use a positive number to add points or a negative number to remove them.</small></label>
      <label>Adjustment reason<textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={240} rows={2} required /></label>
      <p className="form-hint reward-policy-note">Manual points changes do not change the tier or AED wallet balance.</p>
      <button className="button button-red" disabled={busy || !pointsChange || Number(pointsChange) === 0}>{busy ? "Recording…" : "Record adjustment"}</button>
    </form>}
    {error && <div className="form-error" role="alert">{error}</div>}{notice && <div className="estimate-success" role="status">{notice}</div>}
    {isMockMode && <div className="form-hint">Mock adjustments stay in the local Rust server memory and reset when it restarts.</div>}
  </section>;
}

function OffersPanel() {
  const [offers, setOffers] = useState<StaffOffer[]>([]);
  const [draft, setDraft] = useState(() => ({
    title: "",
    description: "",
    kind: "percentage" as StaffOffer["kind"],
    value: "10.00",
    starts_at: localDateTimeInput(new Date()),
    ends_at: localDateTimeInput(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)),
    is_active: false,
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function reload() {
    const page = await getStaffOffers();
    setOffers(page.results);
  }

  useEffect(() => {
    reload().catch((caught) => setError(caught instanceof Error ? caught.message : "Offers could not be loaded."));
  }, []);

  async function createOffer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await createStaffOffer({
        ...draft,
        starts_at: new Date(draft.starts_at).toISOString(),
        ends_at: new Date(draft.ends_at).toISOString(),
      });
      await reload();
      setNotice("Offer saved.");
      setDraft((current) => ({ ...current, title: "", description: "" }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Offer could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleOffer(offer: StaffOffer) {
    setBusy(true);
    setError("");
    try {
      await updateStaffOffer(offer.id, { is_active: !offer.is_active });
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Offer status could not be changed.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="offers-page">
    <RewardAdjustmentsPanel />
    <section className="dashboard-card"><div className="card-heading"><div><span className="eyebrow">CUSTOMER ENGAGEMENT</span><h2>Create an offer</h2></div></div>
      <form className="offer-form" onSubmit={(event) => void createOffer(event)}>
        <label>Offer name<input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} required maxLength={140} /></label>
        <label>Offer type<select value={draft.kind} onChange={(event) => setDraft({ ...draft, kind: event.target.value as StaffOffer["kind"] })}><option value="percentage">Percentage discount</option><option value="fixed">Fixed AED discount</option><option value="free_addon">Free add-on</option></select></label>
        <label>Value<input type="number" min="0" step="0.01" max={draft.kind === "percentage" ? "100" : undefined} value={draft.value} onChange={(event) => setDraft({ ...draft, value: event.target.value })} required /></label>
        <label>Starts<input type="datetime-local" value={draft.starts_at} onChange={(event) => setDraft({ ...draft, starts_at: event.target.value })} required /></label>
        <label>Ends<input type="datetime-local" value={draft.ends_at} onChange={(event) => setDraft({ ...draft, ends_at: event.target.value })} required /></label>
        <label className="offer-description-field">Customer description<textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} maxLength={500} rows={2} /></label>
        <label className="offer-publish-field"><input type="checkbox" checked={draft.is_active} onChange={(event) => setDraft({ ...draft, is_active: event.target.checked })} /> Publish when saved</label>
        <button className="button button-red" disabled={busy}>{busy ? "Saving..." : "Save offer"}</button>
      </form>
      {error && <div className="form-error" role="alert">{error}</div>}{notice && <div className="estimate-success" role="status">{notice}</div>}
      {isMockMode && <div className="form-hint">Demo offers are stored in local mock memory. No real coupon is redeemed.</div>}
    </section>
    <section className="dashboard-card"><div className="card-heading"><div><span className="eyebrow">OFFERS AND COUPONS</span><h2>Offer catalogue</h2></div><span className="record-count">{offers.length} records</span></div>
      {offers.length === 0 ? <div className="table-empty">No offers created yet.</div> : <div className="staff-offer-list">{offers.map((offer) => <article className="staff-offer-card" key={offer.id}>
        <div className="staff-offer-heading"><div><strong>{offer.title}</strong><span>{offer.kind.replaceAll("_", " ")} · {offer.value}{offer.kind === "percentage" ? "%" : " AED"} · {new Date(offer.starts_at).toLocaleDateString()}–{new Date(offer.ends_at).toLocaleDateString()}</span></div><button className="quiet-button" disabled={busy} onClick={() => void toggleOffer(offer)}>{offer.is_active ? "Pause" : "Activate"}</button></div>
        {offer.description && <p>{offer.description}</p>}
        <div className="staff-coupon-list">{offer.coupons.map((coupon) => <code key={coupon.id}>{coupon.code}{coupon.is_active ? "" : " · paused"}</code>)}</div>
        <CouponForm offerId={offer.id} onCreated={() => { void reload(); setNotice("Coupon created."); }} />
      </article>)}</div>}
    </section>
  </div>;
}

function LeadCard({ lead, assignees, onSave }: { lead: StaffLead; assignees: StaffSupportAssignee[]; onSave: (lead: StaffLead, patch: Partial<Pick<StaffLead, "stage" | "assigned_to" | "follow_up_at" | "lost_reason">>) => Promise<void> }) {
  const [stage, setStage] = useState<LeadStage>(lead.stage);
  const [assignedTo, setAssignedTo] = useState(lead.assigned_to == null ? "" : String(lead.assigned_to));
  const [followUp, setFollowUp] = useState(lead.follow_up_at ? localDateTimeInput(new Date(lead.follow_up_at)) : "");
  const [lostReason, setLostReason] = useState(lead.lost_reason);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setStage(lead.stage);
    setAssignedTo(lead.assigned_to == null ? "" : String(lead.assigned_to));
    setFollowUp(lead.follow_up_at ? localDateTimeInput(new Date(lead.follow_up_at)) : "");
    setLostReason(lead.lost_reason);
  }, [lead]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (stage === "lost" && !lostReason.trim()) {
      setError("Add a reason before marking this lead as lost.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onSave(lead, {
        stage,
        assigned_to: assignedTo ? Number(assignedTo) : null,
        follow_up_at: followUp ? new Date(followUp).toISOString() : null,
        lost_reason: lostReason,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Lead could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  return <article className="lead-card">
    <div className="lead-summary"><div><strong>{lead.name}</strong><span>{[lead.email, lead.phone].filter(Boolean).join(" · ")}</span></div><small>{lead.source || "Source not recorded"} · Added {new Date(lead.created_at).toLocaleDateString()}</small></div>
    <form className="lead-workflow-form" onSubmit={(event) => void submit(event)}>
      <label>Stage<select value={stage} onChange={(event) => setStage(event.target.value as LeadStage)}>{leadStages.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
      <label>Assigned to<select value={assignedTo} onChange={(event) => setAssignedTo(event.target.value)}><option value="">Unassigned</option>{assignees.map((assignee) => <option value={assignee.id} key={assignee.id}>{assignee.full_name}</option>)}</select></label>
      <label>Follow-up<input type="datetime-local" value={followUp} onChange={(event) => setFollowUp(event.target.value)} /></label>
      {stage === "lost" && <label className="lead-lost-reason">Lost reason<input value={lostReason} onChange={(event) => setLostReason(event.target.value)} maxLength={240} required /></label>}
      <button className="quiet-button" disabled={busy}>{busy ? "Saving..." : "Save changes"}</button>
    </form>
    {error && <div className="form-error" role="alert">{error}</div>}
  </article>;
}

function LeadsPanel() {
  const [leads, setLeads] = useState<StaffLead[]>([]);
  const [assignees, setAssignees] = useState<StaffSupportAssignee[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState<"all" | LeadStage>("all");
  const [leadPage, setLeadPage] = useState(1);
  const [leadCount, setLeadCount] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState({ name: "", email: "", phone: "", source: "", assigned_to: "", follow_up_at: "" });

  async function reload() {
    const page = await getStaffLeads(search.trim(), stage === "all" ? undefined : stage, leadPage);
    setLeads(page.results);
    setLeadCount(page.count);
    setHasNextPage(Boolean(page.next));
  }

  useEffect(() => {
    const timer = window.setTimeout(() => { setLeadPage(1); setSearch(searchInput.trim()); }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);
  useEffect(() => {
    reload().catch((caught) => setError(caught instanceof Error ? caught.message : "Leads could not be loaded."));
  }, [search, stage, leadPage]);
  useEffect(() => {
    getStaffLeadAssignees().then(setAssignees).catch((caught) => setError(caught instanceof Error ? caught.message : "Lead assignees could not be loaded."));
  }, []);

  async function createLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.email.trim() && !draft.phone.trim()) {
      setError("Add an email address or phone number so the team can contact this lead.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await createStaffLead({
        name: draft.name.trim(), email: draft.email.trim(), phone: draft.phone.trim(), source: draft.source.trim(),
        stage: "new", assigned_to: draft.assigned_to ? Number(draft.assigned_to) : null,
        follow_up_at: draft.follow_up_at ? new Date(draft.follow_up_at).toISOString() : null, lost_reason: "",
      });
      setDraft({ name: "", email: "", phone: "", source: "", assigned_to: "", follow_up_at: "" });
      setNotice("Lead added to the pipeline.");
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Lead could not be created.");
    } finally {
      setBusy(false);
    }
  }

  async function saveLead(lead: StaffLead, patch: Partial<Pick<StaffLead, "stage" | "assigned_to" | "follow_up_at" | "lost_reason">>) {
    await updateStaffLead(lead.id, patch);
    await reload();
  }

  return <div className="leads-page">
    <section className="dashboard-card"><div className="card-heading"><div><span className="eyebrow">CRM PIPELINE</span><h2>Add a lead</h2></div></div>
      <form className="lead-create-form" onSubmit={(event) => void createLead(event)}>
        <label>Name<input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} required maxLength={140} /></label>
        <label>Email<input type="email" value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} maxLength={254} /></label>
        <label>Phone<input type="tel" value={draft.phone} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} maxLength={32} /></label>
        <label>Source<input value={draft.source} onChange={(event) => setDraft({ ...draft, source: event.target.value })} maxLength={40} placeholder="Walk-in, referral..." /></label>
        <label>Assign to<select value={draft.assigned_to} onChange={(event) => setDraft({ ...draft, assigned_to: event.target.value })}><option value="">Unassigned</option>{assignees.map((assignee) => <option key={assignee.id} value={assignee.id}>{assignee.full_name}</option>)}</select></label>
        <label>Follow-up date<input type="datetime-local" value={draft.follow_up_at} onChange={(event) => setDraft({ ...draft, follow_up_at: event.target.value })} /></label>
        <button className="button button-red" disabled={busy}>{busy ? "Saving..." : "Add lead"}</button>
      </form>
      {error && <div className="form-error" role="alert">{error}</div>}{notice && <div className="estimate-success" role="status">{notice}</div>}
      {isMockMode && <div className="form-hint">Synthetic lead records remain in local mock memory.</div>}
    </section>
    <section className="dashboard-card"><div className="card-heading"><div><span className="eyebrow">FOLLOW-UP WORK</span><h2>Lead pipeline</h2></div><span className="record-count">{leads.length} shown</span></div>
      <div className="lead-filter-row"><label>Search<input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Name, email, or phone" /></label><label>Stage<select value={stage} onChange={(event) => { setLeadPage(1); setStage(event.target.value as typeof stage); }}><option value="all">All stages</option>{leadStages.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label></div>
      {leads.length ? <div className="lead-list">{leads.map((lead) => <LeadCard key={lead.id} lead={lead} assignees={assignees} onSave={saveLead} />)}</div> : <div className="table-empty">No leads match these filters.</div>}
      {leadCount > 100 && <div className="support-pagination"><span>Showing {(leadPage - 1) * 100 + 1}–{Math.min(leadPage * 100, leadCount)} of {leadCount}</span><div><button className="quiet-button" disabled={leadPage <= 1} onClick={() => setLeadPage((page) => Math.max(1, page - 1))}>Previous</button><button className="quiet-button" disabled={!hasNextPage} onClick={() => setLeadPage((page) => page + 1)}>Next</button></div></div>}
    </section>
  </div>;
}

function CampaignsPanel() {
  const [campaigns, setCampaigns] = useState<StaffCampaign[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState({ name: "", channel: "email" as StaffCampaign["channel"], segment: "", starts_at: localDateTimeInput(new Date()), is_active: false });

  async function reload() {
    const page = await getStaffCampaigns();
    setCampaigns(page.results);
  }

  useEffect(() => {
    reload().catch((caught) => setError(caught instanceof Error ? caught.message : "Campaign plans could not be loaded."));
  }, []);

  async function saveCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await createStaffCampaign({ ...draft, starts_at: draft.starts_at ? new Date(draft.starts_at).toISOString() : null });
      await reload();
      setDraft((current) => ({ ...current, name: "", segment: "" }));
      setNotice("Campaign plan saved. No message was sent.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Campaign plan could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleCampaign(campaign: StaffCampaign) {
    setBusy(true);
    setError("");
    try {
      await updateStaffCampaign(campaign.id, { is_active: !campaign.is_active });
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Campaign plan could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="campaigns-page">
    <section className="dashboard-card"><div className="card-heading"><div><span className="eyebrow">CAMPAIGN PLANNING</span><h2>Plan a customer campaign</h2></div></div>
      <div className="form-hint">These are planning records only. No customer messages are sent until a provider, consent filter, and delivery workflow are configured.</div>
      <form className="campaign-form" onSubmit={(event) => void saveCampaign(event)}>
        <label>Campaign name<input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} required maxLength={140} /></label>
        <label>Channel<select value={draft.channel} onChange={(event) => setDraft({ ...draft, channel: event.target.value as StaffCampaign["channel"] })}><option value="email">Email</option><option value="sms">SMS</option><option value="whatsapp">WhatsApp</option></select></label>
        <label>Audience segment<input value={draft.segment} onChange={(event) => setDraft({ ...draft, segment: event.target.value })} maxLength={120} placeholder="e.g. customers due for service" /></label>
        <label>Planned start<input type="datetime-local" value={draft.starts_at} onChange={(event) => setDraft({ ...draft, starts_at: event.target.value })} /></label>
        <label className="campaign-active-field"><input type="checkbox" checked={draft.is_active} onChange={(event) => setDraft({ ...draft, is_active: event.target.checked })} /> Mark plan active</label>
        <button className="button button-red" disabled={busy}>{busy ? "Saving..." : "Save plan"}</button>
      </form>
      {error && <div className="form-error" role="alert">{error}</div>}{notice && <div className="estimate-success" role="status">{notice}</div>}
    </section>
    <section className="dashboard-card"><div className="card-heading"><div><span className="eyebrow">CAMPAIGN CALENDAR</span><h2>Campaign plans</h2></div><span className="record-count">{campaigns.length} records</span></div>
      {campaigns.length ? <div className="campaign-list">{campaigns.map((campaign) => <article className="campaign-card" key={campaign.id}><div><strong>{campaign.name}</strong><span>{campaign.channel.toUpperCase()} · {campaign.segment || "No audience segment"} · {campaign.starts_at ? new Date(campaign.starts_at).toLocaleString() : "Start not set"}</span></div><button className="quiet-button" disabled={busy} onClick={() => void toggleCampaign(campaign)}>{campaign.is_active ? "Pause plan" : "Activate plan"}</button></article>)}</div> : <div className="table-empty">No campaign plans yet.</div>}
    </section>
  </div>;
}

function InventoryPanel() {
  const [parts, setParts] = useState<InventoryPart[]>([]);
  const [partCount, setPartCount] = useState(0);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [inventoryPage, setInventoryPage] = useState(1);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showPartForm, setShowPartForm] = useState(false);
  const [showSupplierForm, setShowSupplierForm] = useState(false);
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [orderLines, setOrderLines] = useState<{ part: string; quantity: string; unit_cost_aed: string }[]>([
    { part: "", quantity: "1", unit_cost_aed: "0.00" },
  ]);
  const stockIntentByPart = useRef(new Map<number, { fingerprint: string; key: string }>());

  async function reload(page = inventoryPage) {
    const [partPage, lowStockPage, supplierPage, orderPage] = await Promise.all([
      getInventoryParts(false, page), getInventoryParts(true, 1), getSuppliers(), getPurchaseOrders(),
    ]);
    setParts(partPage.results);
    setPartCount(partPage.count);
    setLowStockCount(lowStockPage.count);
    setSuppliers(supplierPage.results);
    setOrders(orderPage.results);
  }

  useEffect(() => {
    reload(inventoryPage).catch((caught) => setError(caught instanceof Error ? caught.message : "Inventory could not be loaded."));
  }, [inventoryPage]);

  async function handleCreatePart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError("");
    try {
      const part = await createInventoryPart({
        sku: String(data.get("sku") || "").trim(),
        name: String(data.get("name") || "").trim(),
        compatible_vehicles: String(data.get("compatible_vehicles") || "").trim(),
        cost_aed: String(data.get("cost_aed") || "0"),
        selling_price_aed: String(data.get("selling_price_aed") || "0"),
        reorder_level: Number(data.get("reorder_level") || 0),
      });
      setParts((current) => [...current, part].sort((left, right) => left.name.localeCompare(right.name)));
      setPartCount((count) => count + 1);
      if (inventoryPage > 1) setInventoryPage(1);
      form.reset();
      setShowPartForm(false);
      setNotice(`Part ${part.sku} added with zero opening stock. Record opening quantity as a stock adjustment.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Part could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function handleStockAdjustment(event: FormEvent<HTMLFormElement>, part: InventoryPart) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const quantityDelta = Number(data.get("quantity_delta"));
    const reason = String(data.get("reason") || "").trim();
    const fingerprint = JSON.stringify({ quantityDelta, reason });
    const previousIntent = stockIntentByPart.current.get(part.id);
    const intent = previousIntent?.fingerprint === fingerprint
      ? previousIntent
      : { fingerprint, key: crypto.randomUUID() };
    stockIntentByPart.current.set(part.id, intent);
    setBusy(true);
    setError("");
    try {
      const result = await adjustInventoryStock(part.id, {
        idempotency_key: intent.key,
        quantity_delta: quantityDelta,
        reason,
      });
      setParts((current) => current.map((row) => row.id === part.id
        ? { ...row, stock_quantity: result.stock_quantity, needs_reorder: result.stock_quantity <= row.reorder_level }
        : row));
      stockIntentByPart.current.delete(part.id);
      form.reset();
      setNotice(`${part.sku} stock updated to ${result.stock_quantity}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Stock could not be adjusted.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateSupplier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError("");
    try {
      const supplier = await createSupplier({
        name: String(data.get("name") || "").trim(),
        contact_email: String(data.get("contact_email") || "").trim(),
        contact_phone: String(data.get("contact_phone") || "").trim(),
      });
      setSuppliers((current) => [...current, supplier].sort((left, right) => left.name.localeCompare(right.name)));
      form.reset();
      setShowSupplierForm(false);
      setNotice(`${supplier.name} added as a supplier.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Supplier could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreatePurchaseOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError("");
    try {
      const order = await createPurchaseOrder({
        supplier: Number(data.get("supplier")),
        expected_at: data.get("expected_at") ? new Date(String(data.get("expected_at"))).toISOString() : null,
        items: orderLines.map((line) => ({
          part: Number(line.part), quantity: Number(line.quantity), unit_cost_aed: line.unit_cost_aed,
        })),
      });
      setOrders((current) => [order, ...current]);
      setOrderLines([{ part: "", quantity: "1", unit_cost_aed: "0.00" }]);
      form.reset();
      setShowOrderForm(false);
      setNotice(`Draft purchase order #${order.id} created.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Purchase order could not be created.");
    } finally {
      setBusy(false);
    }
  }

  async function handleOrderTransition(order: PurchaseOrder, action: "order" | "receive" | "cancel") {
    setBusy(true);
    setError("");
    try {
      const updated = await transitionPurchaseOrder(order.id, action);
      setOrders((current) => current.map((row) => row.id === updated.id ? updated : row));
      if (action === "receive") await reload();
      setNotice(`Purchase order #${updated.id} ${action === "order" ? "marked as ordered" : action === "receive" ? "received into stock" : "cancelled"}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Purchase order could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  const openOrders = orders.filter((order) => ["draft", "ordered"].includes(order.status)).length;
  const inventoryPageCount = Math.max(1, Math.ceil(partCount / 100));

  return <div className="inventory-workspace">
    {error && <div className="form-error notice-error" role="alert">{error}</div>}
    {notice && <div className="notice" role="status">{notice}</div>}
    {isMockMode && <div className="form-hint">Synthetic local inventory only. No supplier order is transmitted and no live stock is changed.</div>}
    <div className="inventory-metrics">
      <article><span>CATALOGUE PARTS</span><strong>{partCount}</strong></article>
      <article><span>AT OR BELOW REORDER</span><strong>{lowStockCount}</strong></article>
      <article><span>OPEN PURCHASE ORDERS</span><strong>{openOrders}</strong></article>
    </div>
    <section className="dashboard-card full-table-card">
      <div className="card-heading"><div><span className="eyebrow">PARTS CATALOGUE</span><h2>Stock on hand</h2><small className="form-hint">{partCount} parts · {lowStockCount} at or below reorder level</small></div><div className="inventory-toolbar"><button className="quiet-button" onClick={() => setShowSupplierForm((open) => !open)}>Supplier</button><button className="quiet-button" onClick={() => setShowOrderForm((open) => !open)}>New purchase order</button><button className="button button-red" onClick={() => setShowPartForm((open) => !open)}>Add part</button></div></div>
      {showPartForm && <form className="inventory-form" onSubmit={handleCreatePart}>
        <label>SKU<input name="sku" required maxLength={64} /></label><label>Part name<input name="name" required maxLength={160} /></label>
        <label>Compatible vehicles<input name="compatible_vehicles" maxLength={500} placeholder="Optional" /></label><label>Cost AED<input name="cost_aed" type="number" min="0" step="0.01" defaultValue="0.00" required /></label>
        <label>Sell AED<input name="selling_price_aed" type="number" min="0" step="0.01" defaultValue="0.00" required /></label><label>Reorder at<input name="reorder_level" type="number" min="0" step="1" defaultValue="0" required /></label>
        <button className="button button-red" disabled={busy}>Create part</button>
      </form>}
      {showSupplierForm && <form className="inventory-form supplier-form" onSubmit={handleCreateSupplier}>
        <label>Supplier name<input name="name" required maxLength={160} /></label><label>Email<input name="contact_email" type="email" maxLength={254} /></label><label>Phone<input name="contact_phone" type="tel" maxLength={32} /></label>
        <button className="button button-red" disabled={busy}>Save supplier</button>
      </form>}
      {parts.length === 0 ? <div className="table-empty">No inventory parts yet. Add a part to begin the catalogue.</div> : <div className="table-scroll"><table className="data-table inventory-table"><thead><tr><th>PART</th><th>ON HAND</th><th>REORDER</th><th>COST / SELL</th><th>STOCK ADJUSTMENT</th></tr></thead><tbody>{parts.map((part) => <tr key={part.id}>
        <td><div className="customer-cell"><div><strong>{part.name}</strong><small>{part.sku}{part.compatible_vehicles ? ` · ${part.compatible_vehicles}` : ""}</small></div></div></td>
        <td><strong>{part.stock_quantity}</strong></td><td><span className={part.needs_reorder ? "inventory-low-stock" : ""}>{part.needs_reorder ? "Reorder" : `At ${part.reorder_level}`}</span></td>
        <td>{moneyLabel(Number(part.cost_aed))} / {moneyLabel(Number(part.selling_price_aed))}</td>
        <td><form className="inventory-adjustment-form" onSubmit={(event) => void handleStockAdjustment(event, part)}><input name="quantity_delta" type="number" step="1" required placeholder="± Qty" aria-label={`Quantity change for ${part.sku}`} /><input name="reason" required maxLength={240} placeholder="Reason" aria-label={`Stock change reason for ${part.sku}`} /><button className="quiet-button" disabled={busy}>Apply</button></form></td>
      </tr>)}</tbody></table></div>}
      {partCount > 100 && <div className="inventory-pagination"><span>Page {inventoryPage} of {inventoryPageCount} · up to 100 parts per page</span><div><button className="quiet-button" disabled={busy || inventoryPage <= 1} onClick={() => setInventoryPage((page) => Math.max(1, page - 1))}>Previous</button><button className="quiet-button" disabled={busy || inventoryPage >= inventoryPageCount} onClick={() => setInventoryPage((page) => Math.min(inventoryPageCount, page + 1))}>Next</button></div></div>}
    </section>
    <section className="dashboard-card full-table-card">
      <div className="card-heading"><div><span className="eyebrow">SUPPLY CHAIN</span><h2>Purchase orders</h2></div><span className="record-count">{orders.length} records</span></div>
      {showOrderForm && <form className="purchase-order-form" onSubmit={handleCreatePurchaseOrder}>
        <label>Supplier<select name="supplier" required defaultValue=""><option value="" disabled>Select supplier</option>{suppliers.filter((supplier) => supplier.is_active).map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></label>
        <label>Expected delivery<input name="expected_at" type="datetime-local" /></label>
        {orderLines.map((line, index) => <div className="purchase-order-line" key={index}>
          <label>Part<select required value={line.part} onChange={(event) => setOrderLines((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, part: event.target.value } : row))}><option value="">Select part</option>{parts.filter((part) => part.is_active).map((part) => <option key={part.id} value={part.id} disabled={orderLines.some((row, rowIndex) => rowIndex !== index && row.part === String(part.id))}>{part.sku} · {part.name}</option>)}</select></label>
          <label>Qty<input required type="number" min="1" max="100000" value={line.quantity} onChange={(event) => setOrderLines((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, quantity: event.target.value } : row))} /></label>
          <label>Unit cost AED<input required type="number" min="0.01" step="0.01" value={line.unit_cost_aed} onChange={(event) => setOrderLines((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, unit_cost_aed: event.target.value } : row))} /></label>
          {orderLines.length > 1 && <button type="button" className="quiet-button" onClick={() => setOrderLines((current) => current.filter((_, rowIndex) => rowIndex !== index))}>Remove</button>}
        </div>)}
        <div className="inventory-toolbar"><button type="button" className="quiet-button" onClick={() => setOrderLines((current) => [...current, { part: "", quantity: "1", unit_cost_aed: "0.00" }])}>Add line</button><button className="button button-red" disabled={busy || suppliers.length === 0 || parts.length === 0}>Create draft order</button></div>
        {suppliers.length === 0 && <small className="form-hint">Add an active supplier before creating a purchase order.</small>}
      </form>}
      {orders.length === 0 ? <div className="table-empty">No purchase orders have been created.</div> : <div className="purchase-order-list">{orders.map((order) => <article className="purchase-order-card" key={order.id}>
        <div><strong>PO #{order.id} · {order.supplier_name}</strong><span>{order.status.replaceAll("_", " ")}{order.expected_at ? ` · Expected ${new Date(order.expected_at).toLocaleDateString()}` : ""}</span><small>{order.items.map((line) => `${line.part_sku} × ${line.quantity}`).join(" · ")}</small></div>
        <div className="inventory-toolbar">{order.status === "draft" && <button className="quiet-button" disabled={busy} onClick={() => void handleOrderTransition(order, "order")}>Mark ordered</button>}{order.status === "ordered" && <button className="button button-red" disabled={busy} onClick={() => void handleOrderTransition(order, "receive")}>Receive stock</button>}{["draft", "ordered"].includes(order.status) && <button className="quiet-button" disabled={busy} onClick={() => void handleOrderTransition(order, "cancel")}>Cancel</button>}</div>
      </article>)}</div>}
    </section>
  </div>;
}

function ModulePlaceholder({ section }: { section: Section }) {
  const labels: Record<Section, { title: string; description: string; phase: string }> = {
    overview: { title: "Overview", description: "", phase: "" },
    appointments: { title: "Appointments", description: "Review requests, confirmations and the daily schedule.", phase: "MVP" },
    workshop: { title: "Workshop jobs", description: "Follow job cards, assigned technicians and customer-visible status.", phase: "MVP" },
    billing: { title: "Invoices & payments", description: "Issue invoices from approved estimates and record verified in-person payments.", phase: "MVP" },
    customers: { title: "Customer records", description: "Customer profiles, vehicles, visits and consent preferences.", phase: "MVP" },
    support: { title: "Support tickets", description: "Customer requests, assignment, priority and resolution status.", phase: "MVP" },
    inventory: { title: "Parts and inventory", description: "Parts catalogue, stock levels, suppliers and purchase orders.", phase: "GROWTH" },
    offers: { title: "Loyalty and offers", description: "Points, tiers, coupons, cashback and referrals.", phase: "ENGAGEMENT" },
    reports: { title: "Workshop reports", description: "Finance, workshop operations, customer growth, and service quality summaries.", phase: "GROWTH" },
    leads: { title: "Lead pipeline", description: "Track customer enquiries, ownership, follow-up dates and outcomes.", phase: "GROWTH" },
    campaigns: { title: "Campaign plans", description: "Prepare consent-aware customer communication plans.", phase: "GROWTH" },
    security: { title: "Security", description: "", phase: "" },
  };
  const item = labels[section];
  if (section === "appointments" || section === "customers") return null;
  if (section === "workshop") return null;
  return <section className="module-placeholder">
    <span className="placeholder-icon"><Icon name={section === "customers" ? "users" : section === "inventory" ? "box" : section === "offers" ? "gift" : "chart"} size={21} /></span>
    <span className="eyebrow">{item.phase} MODULE</span>
    <h2>{item.title}</h2><p>{item.description}</p>
    <div className="placeholder-note"><Icon name="clock" size={16} />{section === "billing" ? "Payment recording is available when the staff console connects to the Django API. Mock data never posts financial records." : "The data models are in place. Workflow screens and permissions will be built in this phase."}</div>
  </section>;
}

export default function StaffDashboard() {
  const [section, setSection] = useState<Section>("overview");
  const [staff, setStaff] = useState<ApiUser | null>(isMockMode ? demoStaff : null);
  const [ready, setReady] = useState(isMockMode);
  const [overview, setOverview] = useState<Overview>(fallbackOverview);
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [customers, setCustomers] = useState<StaffCustomer[]>([]);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (isMockMode) return;
    bootstrapSession()
      .then(async (hasSession) => {
        if (hasSession) setStaff(await getCurrentUser());
      })
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (!staff) return;
    const appointmentRequest = isMockMode || ["owner", "advisor", "store_manager"].includes(staff.role)
      ? getAppointments()
      : Promise.resolve({ results: [] as AppointmentRow[] });
    Promise.all([getOverview(), appointmentRequest, getJobs()])
      .then(([nextOverview, appointmentPage, jobPage]) => {
        setOverview({ ...fallbackOverview, ...nextOverview });
        setAppointments(appointmentPage.results);
        setJobs(jobPage.results);
        setLoadError("");
      })
      .catch((caught) => setLoadError(caught instanceof Error ? caught.message : "Dashboard data is unavailable."));
  }, [staff]);

  const canBrowseCustomers = Boolean(staff && ["owner", "advisor", "store_manager"].includes(staff.role));
  const canManageAppointments = Boolean(staff && ["owner", "advisor", "store_manager"].includes(staff.role));
  const canManageEstimates = Boolean(staff && ["owner", "advisor"].includes(staff.role));
  const canIssueInvoices = Boolean(staff && ["owner", "accountant"].includes(staff.role));

  useEffect(() => {
    if (!staff || section !== "customers" || (!isMockMode && !canBrowseCustomers)) return;
    let currentRequest = true;
    const timeout = window.setTimeout(() => {
      getStaffCustomers(search)
        .then((page) => {
          if (!currentRequest) return;
          setCustomers(page.results);
          setLoadError("");
        })
        .catch((caught) => {
          if (currentRequest) setLoadError(caught instanceof Error ? caught.message : "Customer records are unavailable.");
        });
    }, 250);
    return () => {
      currentRequest = false;
      window.clearTimeout(timeout);
    };
  }, [staff, section, canBrowseCustomers, search]);

  async function staffLogin(user: ApiUser) {
    setStaff(user);
    setSection("overview");
  }

  async function signOut() {
    setLoggingOut(true);
    await logout();
    setStaff(null);
    setSection("overview");
    setLoggingOut(false);
  }

  async function reloadOperationalData() {
    const [overviewPage, appointmentPage, jobPage] = await Promise.all([getOverview(), getAppointments(), getJobs()]);
    setOverview({ ...fallbackOverview, ...overviewPage });
    setAppointments(appointmentPage.results);
    setJobs(jobPage.results);
  }

  async function setAppointmentStatus(id: string | number, status: "confirmed" | "cancelled") {
    try {
      await updateAppointmentStatus(id, status);
      await reloadOperationalData();
      setLoadError("");
    } catch (caught) {
      setLoadError(caught instanceof Error ? caught.message : "Appointment status could not be updated.");
    }
  }

  async function startJob(appointmentId: string | number) {
    try {
      await createJobCard(appointmentId);
      await reloadOperationalData();
      setLoadError("");
    } catch (caught) {
      setLoadError(caught instanceof Error ? caught.message : "Job card could not be created.");
    }
  }

  if (!ready) return <main className="portal-loading"><span className="loading-dot" /> Opening staff console...</main>;
  if (!staff) return <StaffLogin onLogin={(user) => void staffLogin(user)} />;

  const sectionInfo = navigation.find((item) => item.id === section);
  const visibleNavigation = navigation.filter((item) => canSeeNavigation(item.id, staff.role));
  const filteredAppointments = appointments.filter((row) =>
    [row.id, row.customer, row.customer_email, row.vehicle, row.vehicle_summary, row.service, row.service_name]
      .some((value) => String(value || "").toLowerCase().includes(search.toLowerCase())),
  );
  const filteredJobs = jobs.filter((row) =>
    [row.id, row.customer, row.customer_email, row.vehicle, row.vehicle_summary, row.service, row.service_name, row.status]
      .some((value) => String(value || "").toLowerCase().includes(search.toLowerCase())),
  );
  const filteredCustomers = isMockMode
    ? customers.filter((customer) =>
      [customer.full_name, customer.email, customer.phone_number]
        .concat(customer.vehicle_plate_numbers || [])
        .some((value) => String(value || "").toLowerCase().includes(search.toLowerCase())),
    )
    : customers;

  return (
    <main className="staff-app">
      <aside className="sidebar">
        <a className="brand brand-light sidebar-brand" href="/"><span className="brand-mark">S</span><span className="brand-copy"><strong>SYAMZ</strong><small>GARAGE</small></span></a>
        <div className="branch-select"><span className="branch-dot" /><span><strong>Main workshop</strong><small>Dubai · Primary</small></span><span className="branch-chevron">⌄</span></div>
        <nav className="sidebar-nav" aria-label="Workshop management">
          {["WORKSPACE", "MANAGE", "GROW", "SYSTEM"].map((group) => (
            <div className="nav-group" key={group}>
              <span className="nav-group-label">{group}</span>
              {visibleNavigation.filter((item) => item.group === group).map((item) => (
                <button className={"nav-link " + (section === item.id ? "active" : "")} onClick={() => setSection(item.id)} key={item.id}>
                  <Icon name={item.icon} size={17} /><span>{item.label}</span>
                  {item.id === "appointments" && overview.appointments_today > 0 && <small>{overview.appointments_today}</small>}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <a className="help-link" href="/customer"><span className="help-icon">?</span><span><strong>Customer portal</strong><small>Open the public experience</small></span><Icon name="external" size={14} /></a>
          <div className="staff-user"><span className="staff-avatar">{initials(staff.full_name)}</span><span><strong>{staff.full_name}</strong><small>{staff.role.replaceAll("_", " ")}</small></span><button aria-label="Sign out" onClick={() => void signOut()} disabled={loggingOut}><Icon name="external" size={15} /></button></div>
        </div>
      </aside>

      <section className="workspace">
        <header className="workspace-topbar">
          <div className="breadcrumbs"><span>Syamz Garage</span><span>/</span><strong>{sectionInfo?.label}</strong>{isMockMode && <span className="mock-pill">MOCK API</span>}</div>
          <div className="topbar-actions">
            <label className="global-search"><Icon name="search" size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={section === "customers" ? "Search customers, phone or plate..." : "Search vehicles, bookings..."} /><kbd>⌘ K</kbd></label>
            <button className="icon-button" aria-label="Notifications"><Icon name="bell" size={18} /><i /></button>
            <span className="topbar-avatar">{initials(staff.full_name)}</span>
          </div>
        </header>
        <div className="workspace-content">
          <div className="page-heading">
            <div><span className="eyebrow">{sectionInfo?.group} / SYAMZ GARAGE</span><h1>{section === "overview" ? "Workshop overview" : sectionInfo?.label}</h1><p>{section === "overview" ? "A clear view of today, your team and the work moving through the garage." : "Manage the details that keep your workshop moving."}</p></div>
            <div className="heading-actions"><span className="date-chip"><Icon name="calendar" size={15} /> {new Date().toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span><a href="/customer?book=1" className="button button-red"><Icon name="plus" size={16} /> New booking</a></div>
          </div>
          {loadError && <div className="form-error notice-error" role="alert">{loadError}</div>}
          {section === "overview" && <OverviewPanel overview={overview} appointments={filteredAppointments} jobs={filteredJobs} onNavigate={setSection} onSetStatus={!isMockMode && canManageAppointments ? setAppointmentStatus : undefined} onCreateJob={!isMockMode && canManageAppointments ? startJob : undefined} />}
          {section === "appointments" && <section className="dashboard-card full-table-card"><div className="card-heading"><div><span className="eyebrow">WORKSHOP SCHEDULE</span><h2>Appointment requests</h2></div><span className="record-count">{filteredAppointments.length} records</span></div><AppointmentTable rows={filteredAppointments} onSetStatus={!isMockMode && canManageAppointments ? setAppointmentStatus : undefined} onCreateJob={!isMockMode && canManageAppointments ? startJob : undefined} /></section>}
          {section === "workshop" && <WorkshopJobsPanel rows={filteredJobs} canManageEstimates={isMockMode || canManageEstimates} canIssueInvoices={!isMockMode && canIssueInvoices} canRecordPayments={!isMockMode && canIssueInvoices} onRefresh={() => void reloadOperationalData()} />}
          {section === "billing" && isMockMode && <ModulePlaceholder section="billing" />}
          {section === "billing" && !isMockMode && <WorkshopJobsPanel rows={filteredJobs} canManageEstimates={false} canIssueInvoices={canIssueInvoices} canRecordPayments={canIssueInvoices} onRefresh={() => void reloadOperationalData()} />}
          {section === "customers" && (isMockMode || canBrowseCustomers) && <section className="dashboard-card full-table-card"><div className="card-heading"><div><span className="eyebrow">CUSTOMER DIRECTORY</span><h2>Customer records</h2></div><span className="record-count">{filteredCustomers.length} records</span></div><CustomerTable rows={filteredCustomers} /></section>}
          {section === "customers" && !isMockMode && !canBrowseCustomers && <section className="dashboard-card full-table-card"><div className="table-empty">Your role cannot browse customer records.</div></section>}
          {section === "support" && <SupportPanel />}
          {section === "inventory" && <InventoryPanel />}
          {section === "reports" && <ReportsPanel />}
          {section === "offers" && <OffersPanel />}
          {section === "leads" && <LeadsPanel />}
          {section === "campaigns" && <CampaignsPanel />}
          {section === "security" && <SecurityPanel />}
          {["customers"].includes(section) && <ModulePlaceholder section={section} />}
          <footer className="workspace-footer"><span>Syamz Garage · Workshop console</span><span>API v1 <i /> {isMockMode ? "Synthetic local data" : "Connected to Django REST API"}</span></footer>
        </div>
      </section>
    </main>
  );
}
