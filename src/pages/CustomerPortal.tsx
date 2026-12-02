import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Icon from "../components/Icon";
import {
  bootstrapSession,
  createAppointment,
  createMockBooking,
  createCustomerReferral,
  createCustomerSupportTicket,
  createCustomerFeedback,
  createCustomerDeletionRequest,
  createVehicle,
  decideCustomerEstimate,
  getCurrentUser,
  getCustomerProfile,
  getCustomerAppointments,
  getCustomerEstimates,
  getCustomerInvoices,
  getCustomerFeedback,
  getCustomerDeletionRequests,
  getCustomerNotifications,
  getCustomerJobs,
  getCustomerOffers,
  getCustomerReferral,
  getCustomerRewards,
  getCustomerSupportTickets,
  getServices,
  getVehicles,
  updateCustomerProfile,
  updateVehicleSchedule,
  downloadCustomerDataExport,
  markAllCustomerNotificationsRead,
  markCustomerNotificationRead,
  isMockMode,
  login,
  logout,
  register,
} from "../lib/api";
import type {
  ApiUser,
  CustomerAppointment,
  CustomerEstimate,
  CustomerInvoice,
  CustomerProfile,
  CustomerDataDeletionRequest,
  CustomerNotification,
  CustomerFeedback,
  CustomerOffer,
  CustomerReferral,
  CustomerRewards,
  GarageService,
  JobRow,
  SupportTicket,
  Vehicle,
} from "../types";

const demoVehicle: Vehicle = {
  id: 1,
  make: "Toyota",
  model: "Land Cruiser",
  year: 2023,
  plate_number: "D 48291",
  emirate: "Dubai",
  current_odometer_km: 28450,
};

function categoryName(category: GarageService["category"]) {
  return typeof category === "string" ? category : category.name;
}

const aedFormatter = new Intl.NumberFormat("en-AE", { style: "currency", currency: "AED" });

function formatAed(amount: string) {
  return aedFormatter.format(Number(amount));
}

function calendarDay(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
}

function todayCalendarDay() {
  const today = new Date();
  return Math.floor(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86400000);
}

function vehicleHealthStatus(vehicle: Vehicle): NonNullable<Vehicle["health_status"]> {
  if (vehicle.health_status) return vehicle.health_status;
  if (!vehicle.next_service_due_on && vehicle.next_service_due_km == null) return "unknown";
  const dueByDate = Boolean(vehicle.next_service_due_on && calendarDay(vehicle.next_service_due_on) <= todayCalendarDay());
  const dueByOdometer = vehicle.next_service_due_km != null && vehicle.current_odometer_km >= vehicle.next_service_due_km;
  if (dueByDate || dueByOdometer) return "overdue";
  if (vehicle.next_service_due_on && calendarDay(vehicle.next_service_due_on) - todayCalendarDay() <= 30) return "due_soon";
  return "ok";
}

function vehicleReminderRows(vehicle: Vehicle) {
  const rows: { key: string; label: string; warning: boolean }[] = [];
  for (const [key, label, value] of [
    ["registration", "Registration", vehicle.registration_expiry],
    ["insurance", "Insurance", vehicle.insurance_expiry],
  ] as const) {
    if (!value) continue;
    const days = calendarDay(value) - todayCalendarDay();
    const text = days < 0
      ? `${label} expired ${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} ago`
      : days === 0
        ? `${label} expires today`
        : days <= 30
          ? `${label} expires in ${days} day${days === 1 ? "" : "s"}`
          : `${label} expires ${new Date(`${value}T00:00:00`).toLocaleDateString()}`;
    rows.push({ key, label: text, warning: days <= 30 });
  }
  if (vehicle.warranty_expiry) {
    const days = calendarDay(vehicle.warranty_expiry) - todayCalendarDay();
    rows.push({
      key: "warranty",
      label: days < 0 ? "Warranty expired" : `Warranty ends ${new Date(`${vehicle.warranty_expiry}T00:00:00`).toLocaleDateString()}`,
      warning: false,
    });
  }
  if (vehicle.last_service_at) {
    rows.push({
      key: "last-service",
      label: `Last service · ${new Date(vehicle.last_service_at).toLocaleDateString()}`,
      warning: false,
    });
  }
  if (vehicle.next_service_due_on || vehicle.next_service_due_km != null) {
    const health = vehicleHealthStatus(vehicle);
    const details = [
      vehicle.next_service_due_on ? `date ${new Date(`${vehicle.next_service_due_on}T00:00:00`).toLocaleDateString()}` : "",
      vehicle.next_service_due_km != null ? `${vehicle.next_service_due_km.toLocaleString()} km` : "",
    ].filter(Boolean).join(" · ");
    rows.push({
      key: "service",
      label: `${health === "overdue" ? "Service overdue" : health === "due_soon" ? "Service due soon" : "Next service"} · ${details}`,
      warning: health === "overdue" || health === "due_soon",
    });
  } else {
    rows.push({ key: "service", label: "Next service date or mileage not set", warning: false });
  }
  return rows;
}

export default function CustomerPortal() {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [services, setServices] = useState<GarageService[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>(isMockMode ? [demoVehicle] : []);
  const [appointments, setAppointments] = useState<CustomerAppointment[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [estimates, setEstimates] = useState<CustomerEstimate[]>([]);
  const [invoices, setInvoices] = useState<CustomerInvoice[]>([]);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [rewards, setRewards] = useState<CustomerRewards | null>(null);
  const [offers, setOffers] = useState<CustomerOffer[]>([]);
  const [referral, setReferral] = useState<CustomerReferral | null>(null);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [feedback, setFeedback] = useState<CustomerFeedback[]>([]);
  const [deletionRequests, setDeletionRequests] = useState<CustomerDataDeletionRequest[]>([]);
  const [notifications, setNotifications] = useState<CustomerNotification[]>([]);
  const [selectedEstimateItems, setSelectedEstimateItems] = useState<Record<number, { version: number; ids: number[] }>>({});
  const [authReady, setAuthReady] = useState(isMockMode);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showVehicleForm, setShowVehicleForm] = useState(false);
  const [editingVehicleId, setEditingVehicleId] = useState<number | null>(null);
  const [selectedService, setSelectedService] = useState("");
  const [selectedVehicle, setSelectedVehicle] = useState("");
  const [requestedDate, setRequestedDate] = useState("");

  async function loadCustomerData() {
    const [vehiclePage, appointmentPage, estimatePage, invoicePage, jobPage, customerProfile] = await Promise.all([
      getVehicles(),
      getCustomerAppointments(),
      getCustomerEstimates(),
      getCustomerInvoices(),
      getCustomerJobs(),
      getCustomerProfile(),
    ]);
    setVehicles(vehiclePage.results);
    setAppointments(appointmentPage.results);
    setEstimates(estimatePage.results);
    setInvoices(invoicePage.results);
    setJobs(jobPage.results);
    setProfile(customerProfile);
    setSelectedVehicle((current) => current || String(vehiclePage.results[0]?.id || ""));
    const optional = await Promise.allSettled([
      getCustomerRewards(),
      getCustomerOffers(),
      getCustomerReferral(),
      getCustomerSupportTickets(),
      getCustomerFeedback(),
      getCustomerDeletionRequests(),
      getCustomerNotifications(),
    ]);
    if (optional[0].status === "fulfilled") setRewards(optional[0].value);
    if (optional[1].status === "fulfilled") setOffers(optional[1].value.results);
    if (optional[2].status === "fulfilled") setReferral(optional[2].value);
    if (optional[3].status === "fulfilled") setTickets(optional[3].value.results);
    if (optional[4].status === "fulfilled") setFeedback(optional[4].value.results);
    if (optional[5].status === "fulfilled") setDeletionRequests(optional[5].value.results);
    if (optional[6].status === "fulfilled") setNotifications(optional[6].value.results);
  }

  useEffect(() => {
    getServices().then((page) => setServices(page.results)).catch(() => setServices([]));
    if (isMockMode) {
      loadCustomerData().catch(() => undefined);
      return;
    }
    bootstrapSession()
      .then(async (hasSession) => {
        if (hasSession) {
          const currentUser = await getCurrentUser();
          setUser(currentUser);
          await loadCustomerData();
        }
      })
      .catch(() => undefined)
      .finally(() => setAuthReady(true));
  }, []);

  useEffect(() => {
    if (!user && !isMockMode) return;
    const interval = window.setInterval(() => {
      getCustomerJobs().then((page) => setJobs(page.results)).catch(() => undefined);
      getCustomerNotifications().then((page) => setNotifications(page.results)).catch(() => undefined);
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [user]);

  useEffect(() => {
    setSelectedEstimateItems((current) => {
      const next = { ...current };
      estimates.forEach((estimate) => {
        if (next[estimate.id]?.version !== estimate.version_number) {
          next[estimate.id] = { version: estimate.version_number, ids: estimate.items.map((item) => item.id) };
        }
      });
      return next;
    });
  }, [estimates]);

  function selectedItemIds(estimate: CustomerEstimate) {
    const selected = selectedEstimateItems[estimate.id];
    return selected?.version === estimate.version_number ? selected.ids : estimate.items.map((item) => item.id);
  }

  function toggleEstimateItem(estimate: CustomerEstimate, itemId: number, checked: boolean) {
    const ids = selectedItemIds(estimate);
    setSelectedEstimateItems((current) => ({
      ...current,
      [estimate.id]: {
        version: estimate.version_number,
        ids: checked ? [...ids, itemId] : ids.filter((id) => id !== itemId),
      },
    }));
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    const data = new FormData(event.currentTarget);
    try {
      const email = String(data.get("email") || "").trim();
      const password = String(data.get("password") || "");
      const currentUser =
        authMode === "register"
          ? await register({
              email,
              password,
              full_name: String(data.get("full_name") || "").trim(),
              phone_number: String(data.get("phone_number") || "").trim(),
              referral_code: String(data.get("referral_code") || "").trim(),
            })
          : await login(email, password);
      setUser(currentUser);
      await loadCustomerData();
      setNotice("Welcome to your garage.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function handleBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!selectedService || !requestedDate) {
      setError("Choose a service and a time to continue.");
      return;
    }
    setBusy(true);
    try {
      if (isMockMode) {
        const response = await createMockBooking({
          service_slug: selectedService,
          requested_date: requestedDate,
        });
        setNotice("Demo request " + response.reference + " is ready. No real booking was created.");
      } else {
        if (!selectedVehicle) {
          setError("Add a vehicle to your garage before booking.");
          return;
        }
        const service = services.find((item) => item.slug === selectedService);
        if (!service) {
          setError("That service is not available right now.");
          return;
        }
        await createAppointment({
          vehicle: Number(selectedVehicle),
          service: service.id,
          scheduled_for: new Date(requestedDate).toISOString(),
          mode: "dropoff",
          customer_notes: "",
        });
        setNotice("Your appointment request has been sent.");
        await loadCustomerData();
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create the request.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddVehicle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const data = new FormData(event.currentTarget);
    try {
      const vehicle = await createVehicle({
        make: String(data.get("make") || ""),
        model: String(data.get("model") || ""),
        year: Number(data.get("year")),
        plate_number: String(data.get("plate_number") || ""),
        emirate: String(data.get("emirate") || ""),
        current_odometer_km: Number(data.get("current_odometer_km") || 0),
        fuel: "petrol",
        registration_expiry: String(data.get("registration_expiry") || "") || null,
        insurance_expiry: String(data.get("insurance_expiry") || "") || null,
        warranty_expiry: String(data.get("warranty_expiry") || "") || null,
        next_service_due_on: String(data.get("next_service_due_on") || "") || null,
        next_service_due_km: String(data.get("next_service_due_km") || "").trim()
          ? Number(data.get("next_service_due_km"))
          : null,
      });
      setVehicles((current) => [vehicle, ...current]);
      setSelectedVehicle(String(vehicle.id));
      setShowVehicleForm(false);
      setNotice("Vehicle added to your garage.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not add the vehicle.");
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateVehicleSchedule(event: FormEvent<HTMLFormElement>, vehicle: Vehicle) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError("");
    setBusy(true);
    try {
      const updated = await updateVehicleSchedule(vehicle.id, {
        current_odometer_km: Number(data.get("current_odometer_km")),
        registration_expiry: String(data.get("registration_expiry") || "") || null,
        insurance_expiry: String(data.get("insurance_expiry") || "") || null,
        warranty_expiry: String(data.get("warranty_expiry") || "") || null,
        next_service_due_on: String(data.get("next_service_due_on") || "") || null,
        next_service_due_km: String(data.get("next_service_due_km") || "").trim()
          ? Number(data.get("next_service_due_km"))
          : null,
      });
      setVehicles((current) => current.map((row) => row.id === vehicle.id
        ? { ...row, ...updated, health_status: undefined }
        : row));
      setEditingVehicleId(null);
      setNotice("Vehicle service dates and odometer saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Vehicle schedule could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSupportRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const ticket = await createCustomerSupportTicket({
        subject: String(data.get("subject") || "").trim(),
        description: String(data.get("description") || "").trim(),
      });
      setTickets((current) => [ticket, ...current]);
      form.reset();
      setNotice(`Support request ${ticket.id} sent.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not send your support request.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    setBusy(true);
    setError("");
    try {
      const updated = await updateCustomerProfile({
        full_name: profile.full_name,
        phone_number: profile.phone_number,
        whatsapp_number: profile.whatsapp_number,
        preferred_language: profile.preferred_language,
        marketing_email_consent: profile.marketing_email_consent,
        marketing_sms_consent: profile.marketing_sms_consent,
        marketing_whatsapp_consent: profile.marketing_whatsapp_consent,
      });
      setProfile(updated);
      setNotice("Your profile and communication preferences are saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save your profile.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDataExport() {
    setBusy(true);
    setError("");
    try {
      await downloadCustomerDataExport();
      setNotice("Your data export has been downloaded.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not download your data.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeletionRequest() {
    const activeStatuses = new Set(["requested", "in_review", "approved"]);
    if (deletionRequests.some((item) => activeStatuses.has(item.status))) return;
    if (!window.confirm("Submit a request for the garage to review deletion of your account data? This will not delete anything immediately.")) return;
    setBusy(true);
    setError("");
    try {
      const result = await createCustomerDeletionRequest();
      setDeletionRequests((current) => [result, ...current.filter((item) => item.id !== result.id)]);
      setNotice("Your data deletion request was submitted for owner review.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not submit your request.");
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkNotificationRead(id: number) {
    try {
      const updated = await markCustomerNotificationRead(id);
      setNotifications((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update this notification.");
    }
  }

  async function handleMarkAllNotificationsRead() {
    try {
      await markAllCustomerNotificationsRead();
      const readAt = new Date().toISOString();
      setNotifications((current) => current.map((item) => item.read_at ? item : { ...item, read_at: readAt }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update your notifications.");
    }
  }

  async function handleFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const selectedJob = jobs.find((job) => String(job.id) === String(data.get("job_card")));
    if (!selectedJob) return;
    const rawId = String(selectedJob.id).split("-").pop() || "";
    setBusy(true);
    setError("");
    try {
      const review = await createCustomerFeedback({
        job_card: Number(rawId),
        rating: Number(data.get("rating")),
        comment: String(data.get("comment") || "").trim(),
      });
      setFeedback((current) => [review, ...current]);
      setNotice("Thank you for reviewing your workshop visit.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save your feedback.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateReferral() {
    setBusy(true);
    setError("");
    try {
      setReferral(await createCustomerReferral());
      setNotice("Your referral code is ready to share.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create your referral code.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEstimateDecision(
    estimate: CustomerEstimate,
    decision: "approved" | "rejected",
    approvedItemIds?: number[],
  ) {
    if (decision === "approved" && !approvedItemIds?.length) {
      setError("Select at least one estimate item to approve.");
      return;
    }
    const confirmation = decision === "approved"
      ? `Approve ${approvedItemIds?.length} selected estimate item(s)?`
      : `Decline all items in this estimate?`;
    if (!window.confirm(confirmation)) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const updated = await decideCustomerEstimate(estimate.id, decision, approvedItemIds);
      setEstimates((current) => current.map((item) => item.id === updated.id ? updated : item));
      getCustomerJobs().then((page) => setJobs(page.results)).catch(() => undefined);
      setNotice(`Estimate ${decision}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update this estimate.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await logout();
    setUser(null);
    setVehicles([]);
    setAppointments([]);
    setJobs([]);
    setEstimates([]);
    setInvoices([]);
    setProfile(null);
    setRewards(null);
    setOffers([]);
    setReferral(null);
    setTickets([]);
    setFeedback([]);
    setDeletionRequests([]);
    setNotifications([]);
    setSelectedEstimateItems({});
    setNotice("You are signed out.");
  }

  if (!authReady) {
    return <main className="portal-loading"><span className="loading-dot" /> Opening your garage...</main>;
  }

  return (
    <main className="customer-portal">
      <header className="portal-header">
        <a className="brand brand-dark" href="/">
          <span className="brand-mark">S</span><span className="brand-copy"><strong>SYAMZ</strong><small>GARAGE</small></span>
        </a>
        <div className="portal-header-right">
          {isMockMode && <span className="mock-pill">DEMO DATA</span>}
          {user ? (
            <button className="quiet-button" onClick={handleLogout}>Sign out</button>
          ) : (
            <a className="quiet-button" href="/">Back to website</a>
          )}
        </div>
      </header>

      {!user && !isMockMode ? (
        <section className="portal-auth">
          <div className="portal-auth-copy">
            <span className="eyebrow eyebrow-red">YOUR GARAGE, IN ONE PLACE</span>
            <h1>Keep your car<br />care <em>close.</em></h1>
            <p>Manage vehicles, request service and follow workshop updates from your Syamz account.</p>
            <div className="auth-benefit"><Icon name="check" size={16} /> Service history that stays with your car</div>
            <div className="auth-benefit"><Icon name="check" size={16} /> Estimates and approvals in one place</div>
          </div>
          <form className="auth-card" onSubmit={handleAuth}>
            <span className="eyebrow">CUSTOMER PORTAL</span>
            <h2>{authMode === "login" ? "Welcome back" : "Create your account"}</h2>
            <p>Use your email and password to continue.</p>
            {authMode === "register" && (
              <>
                <label>Full name<input name="full_name" autoComplete="name" required maxLength={150} /></label>
                <label>Mobile number<input name="phone_number" type="tel" autoComplete="tel" maxLength={32} /></label>
                <label>Referral code <span className="optional-label">Optional</span><input name="referral_code" maxLength={24} autoCapitalize="characters" /></label>
              </>
            )}
            <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
            <label>Password<input name="password" type="password" autoComplete={authMode === "login" ? "current-password" : "new-password"} required minLength={12} /></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-red button-full" disabled={busy}>
              {busy ? "Please wait..." : authMode === "login" ? "Sign in" : "Create account"}
              <Icon name="arrow" size={16} />
            </button>
            <p className="auth-switch">
              {authMode === "login" ? "New to Syamz?" : "Already have an account?"}
              <button type="button" onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}>
                {authMode === "login" ? "Create account" : "Sign in"}
              </button>
            </p>
          </form>
        </section>
      ) : (
        <section className="portal-content">
          <div className="portal-welcome">
            <div><span className="eyebrow eyebrow-red">CUSTOMER DASHBOARD</span><h1>Good to see you{user?.full_name ? ", " + user.full_name.split(" ")[0] : ""}.</h1><p>Your vehicles, visits and next steps, all together.</p></div>
            <a className="button button-red" href="#book-service"><Icon name="plus" size={16} /> Request a service</a>
          </div>
          {notice && <div className="notice" role="status">{notice}</div>}
          {error && <div className="form-error notice-error" role="alert">{error}</div>}
          <div className="portal-summary-grid">
            <article className="portal-summary-card"><span>MY VEHICLES</span><strong>{isMockMode ? "01" : String(vehicles.length).padStart(2, "0")}</strong><small>Cars in your garage</small></article>
            <article className="portal-summary-card"><span>UPCOMING VISITS</span><strong>{String(appointments.length).padStart(2, "0")}</strong><small>Confirmed and requested</small></article>
            <article className="portal-summary-card summary-accent"><span>LOYALTY POINTS</span><strong>{isMockMode ? "480" : "—"}</strong><small>{isMockMode ? "Demo balance" : "Program setup pending"}</small></article>
          </div>
          <section className="portal-panel notification-panel" aria-labelledby="notification-heading">
            <div className="panel-heading"><div><span className="eyebrow">IN-APP UPDATES</span><h2 id="notification-heading">Recent notifications</h2></div><span className="panel-number">{notifications.filter((item) => !item.read_at).length} unread</span></div>
            {notifications.some((item) => !item.read_at) && <button className="quiet-button notification-read-all" type="button" onClick={() => void handleMarkAllNotificationsRead()}>Mark all read</button>}
            {notifications.length === 0 ? <div className="empty-state compact-empty"><strong>No notifications yet</strong><span>Appointment and workshop updates will appear here.</span></div> : <div className="customer-notification-list">
              {notifications.map((item) => <article className={item.read_at ? "customer-notification read" : "customer-notification unread"} key={item.id}>
                <div><strong>{item.title}</strong><p>{item.message}</p><small>{new Date(item.created_at).toLocaleString()}</small></div>
                {!item.read_at && <button className="quiet-button" type="button" aria-label={`Mark ${item.title} as read`} onClick={() => void handleMarkNotificationRead(item.id)}>Mark read</button>}
              </article>)}
            </div>}
          </section>
          <div className="portal-columns">
            <section className="portal-panel">
              <div className="panel-heading"><div><span className="eyebrow">YOUR VEHICLES</span><h2>In your garage</h2></div><button className="quiet-button" onClick={() => setShowVehicleForm((shown) => !shown)}><Icon name="plus" size={15} /> Add vehicle</button></div>
              {showVehicleForm && (
                <form className="vehicle-form" onSubmit={handleAddVehicle}>
                  <label>Make<input name="make" required maxLength={80} /></label>
                  <label>Model<input name="model" required maxLength={80} /></label>
                  <label>Year<input name="year" type="number" min={1950} max={2100} required /></label>
                  <label>Plate<input name="plate_number" required maxLength={24} /></label>
                  <label>Emirate<input name="emirate" maxLength={24} /></label>
                  <label>Current odometer (km)<input name="current_odometer_km" type="number" min={0} max={2147483647} step={1} defaultValue={0} /></label>
                  <label>Registration expiry<input name="registration_expiry" type="date" /></label>
                  <label>Insurance expiry<input name="insurance_expiry" type="date" /></label>
                  <label>Warranty expiry<input name="warranty_expiry" type="date" /></label>
                  <label>Next service date<input name="next_service_due_on" type="date" /></label>
                  <label>Next service due (km)<input name="next_service_due_km" type="number" min={0} max={2147483647} step={1} /></label>
                  <button className="button button-red" disabled={busy}>Save vehicle</button>
                </form>
              )}
              {vehicles.length === 0 ? (
                <div className="empty-state"><Icon name="car" size={22} /><strong>Your garage is ready</strong><span>Add a vehicle to request a service.</span></div>
              ) : vehicles.map((vehicle) => (
                <article className="vehicle-card" key={vehicle.id}>
                  <span className="vehicle-icon"><Icon name="car" size={24} /></span>
                  <div className="vehicle-main-copy"><strong>{vehicle.make} {vehicle.model}</strong><span>{vehicle.year} · {vehicle.plate_number}{vehicle.emirate ? " · " + vehicle.emirate : ""}</span><span className={`vehicle-health vehicle-health-${vehicleHealthStatus(vehicle)}`}>Service health · {vehicleHealthStatus(vehicle).replace("_", " ")}</span><div className="vehicle-reminder-list">{vehicleReminderRows(vehicle).map((row) => <small className={row.warning ? "vehicle-reminder warning" : "vehicle-reminder"} key={row.key}>{row.label}</small>)}</div></div>
                  <span className="vehicle-km">{vehicle.current_odometer_km.toLocaleString()} km</span>
                  <button className="quiet-button vehicle-edit-button" type="button" aria-expanded={editingVehicleId === vehicle.id} onClick={() => setEditingVehicleId((current) => current === vehicle.id ? null : vehicle.id)}>Update dates</button>
                  {editingVehicleId === vehicle.id && <form className="vehicle-schedule-form" onSubmit={(event) => void handleUpdateVehicleSchedule(event, vehicle)}>
                    <label>Current odometer (km)<input name="current_odometer_km" type="number" min={vehicle.current_odometer_km} max={2147483647} step={1} required defaultValue={vehicle.current_odometer_km} /></label>
                    <label>Registration expiry<input name="registration_expiry" type="date" defaultValue={vehicle.registration_expiry || ""} /></label>
                    <label>Insurance expiry<input name="insurance_expiry" type="date" defaultValue={vehicle.insurance_expiry || ""} /></label>
                    <label>Warranty expiry<input name="warranty_expiry" type="date" defaultValue={vehicle.warranty_expiry || ""} /></label>
                    <label>Next service date<input name="next_service_due_on" type="date" defaultValue={vehicle.next_service_due_on || ""} /></label>
                    <label>Next service due (km)<input name="next_service_due_km" type="number" min={0} max={2147483647} step={1} defaultValue={vehicle.next_service_due_km ?? ""} /></label>
                    <button className="quiet-button" disabled={busy}>Save dates</button>
                  </form>}
                </article>
              ))}
            </section>
            <section className="portal-panel booking-panel" id="book-service">
              <div className="panel-heading"><div><span className="eyebrow">BOOKING</span><h2>Plan your next visit</h2></div><span className="panel-number">01 / 02</span></div>
              <form className="booking-form" onSubmit={handleBooking}>
                <label>Service
                  <select value={selectedService} onChange={(event) => setSelectedService(event.target.value)} required>
                    <option value="">Choose a service</option>
                    {services.map((service) => <option value={service.slug} key={service.id}>{service.name} · {categoryName(service.category)}</option>)}
                  </select>
                </label>
                {!isMockMode && (
                  <label>Vehicle
                    <select value={selectedVehicle} onChange={(event) => setSelectedVehicle(event.target.value)} required>
                      <option value="">Choose a vehicle</option>
                      {vehicles.map((vehicle) => <option value={vehicle.id} key={vehicle.id}>{vehicle.make} {vehicle.model} · {vehicle.plate_number}</option>)}
                    </select>
                  </label>
                )}
                <label>Preferred date and time<input type="datetime-local" value={requestedDate} onChange={(event) => setRequestedDate(event.target.value)} required /></label>
                <button className="button button-red button-full" disabled={busy || services.length === 0}>
                  {busy ? "Sending request..." : "Request appointment"} <Icon name="arrow" size={16} />
                </button>
                <small className="form-hint">{isMockMode ? "Demo mode only. This request is not sent to a workshop." : "The workshop will confirm your requested time."}</small>
              </form>
            </section>
          </div>
          {appointments.length > 0 && (
            <section className="portal-panel history-panel">
              <div className="panel-heading"><div><span className="eyebrow">YOUR VISITS</span><h2>Appointment requests</h2></div></div>
              {appointments.map((appointment) => (
                <div className="history-row" key={appointment.id}>
                  <span className="history-date"><Icon name="calendar" size={17} /></span>
                  <div><strong>{appointment.service_name}</strong><span>{appointment.vehicle_summary} · {new Date(appointment.scheduled_for).toLocaleString()}</span></div>
                  <span className="status-badge">{appointment.status}</span>
                </div>
              ))}
            </section>
          )}
          {jobs.length > 0 && (
            <section className="portal-panel history-panel">
              <div className="panel-heading"><div><span className="eyebrow">WORKSHOP UPDATES</span><h2>Live service status</h2></div><span className="panel-number">Refreshes every 30 seconds</span></div>
              {jobs.map((job) => {
                const progress = Math.max(0, Math.min(100, job.progress_percent ?? job.progress ?? 0));
                return <article className="live-job-card" key={job.id}>
                  <div className="customer-finance-heading"><div><strong>{job.service_name || job.service || "Workshop service"}</strong><span>{job.vehicle_summary || job.vehicle}</span></div><span className={"status-badge " + job.status.toLowerCase().replaceAll("_", "-")}>{job.status.replaceAll("_", " ")}</span></div>
                  <div className="live-progress" aria-label={`Service progress ${progress}%`}><span style={{ width: `${progress}%` }} /></div>
                  <div className="live-progress-meta"><span>{progress}% complete</span>{job.expected_completion && <span>Expected {new Date(job.expected_completion).toLocaleString()}</span>}</div>
                  {(job.assigned_technician_name || job.technician) && <p className="live-job-note">Technician: {job.assigned_technician_name || job.technician}</p>}
                  {job.customer_visible_note && <p className="live-job-note">{job.customer_visible_note}</p>}
                </article>;
              })}
            </section>
          )}
          <div className="portal-columns portal-financial-columns">
            <section className="portal-panel">
              <div className="panel-heading"><div><span className="eyebrow">WORKSHOP APPROVAL</span><h2>Your estimates</h2></div><span className="panel-number">{String(estimates.length).padStart(2, "0")}</span></div>
              {estimates.length === 0 ? (
                <div className="empty-state"><strong>No estimates to review</strong><span>Estimates from the workshop will appear here.</span></div>
              ) : estimates.map((estimate) => {
                const selected = selectedItemIds(estimate);
                return <article className="customer-finance-card" key={estimate.id}>
                  <div className="customer-finance-heading"><div><strong>{estimate.service_name} · v{estimate.version_number}</strong><span>{estimate.vehicle_summary} · Job #{estimate.job_card_id}</span></div><span className={`status-badge ${estimate.status.replaceAll("_", "-")}`}>{estimate.status.replaceAll("_", " ")}</span></div>
                  <ul className="estimate-items">
                    {estimate.items.map((item) => (
                      <li className="estimate-line-item" key={item.id}>
                        {estimate.status === "sent" ? (
                          <input type="checkbox" checked={selected.includes(item.id)} aria-label={`Approve ${item.description}`} onChange={(event) => toggleEstimateItem(estimate, item.id, event.target.checked)} />
                        ) : (
                          <span className={`line-approval-state ${item.customer_approved ? "accepted" : "declined"}`}>{item.customer_approved ? "Accepted" : "Not accepted"}</span>
                        )}
                        <div className="estimate-line-copy">
                          <strong>{item.description}</strong>
                          <span>{item.is_labour ? "Labour" : "Part/service"} · Qty {item.quantity} · Unit {formatAed(item.unit_price_aed)}</span>
                          <small>Discount {formatAed(item.discount_aed)} · Tax {formatAed(item.tax_aed)}</small>
                        </div>
                        <strong>{formatAed(item.line_total_aed)}</strong>
                      </li>
                    ))}
                  </ul>
                  <div className="finance-total"><span>Subtotal</span><strong>{formatAed(estimate.subtotal_aed)}</strong></div>
                  <div className="finance-total"><span>Discount</span><strong>{formatAed(estimate.discount_aed)}</strong></div>
                  <div className="finance-total"><span>Tax</span><strong>{formatAed(estimate.tax_aed)}</strong></div>
                  <div className="finance-total finance-grand-total"><span>Quote total</span><strong>{formatAed(estimate.total_aed)}</strong></div>
                  {estimate.approved_total_aed !== null && <div className="finance-total finance-grand-total"><span>Approved amount</span><strong>{formatAed(estimate.approved_total_aed)}</strong></div>}
                  {isMockMode && <small className="form-hint">Synthetic demo figures only. No live price is quoted.</small>}
                  {estimate.status !== "sent" && <small className="form-hint">Decision recorded {new Date(estimate.customer_decided_at || estimate.updated_at).toLocaleString()}.</small>}
                  {estimate.status === "sent" && <div className="estimate-actions"><button className="quiet-button" disabled={busy} onClick={() => handleEstimateDecision(estimate, "rejected")}>Decline all</button><button className="button button-red" disabled={busy || selected.length === 0} onClick={() => handleEstimateDecision(estimate, "approved", selected)}>Approve {selected.length} selected</button></div>}
                  {estimate.revisions.length > 0 && <details className="estimate-revisions"><summary>Previous quote versions ({estimate.revisions.length})</summary>{estimate.revisions.map((revision) => <div className="finance-total" key={revision.id}><span>v{revision.version_number} · {new Date(revision.created_at).toLocaleDateString()}</span><strong>{formatAed(revision.total_aed)}</strong></div>)}</details>}
                </article>;
              })}
            </section>
            <section className="portal-panel">
              <div className="panel-heading"><div><span className="eyebrow">BILLING</span><h2>Invoices</h2></div><span className="panel-number">{String(invoices.length).padStart(2, "0")}</span></div>
              {invoices.length === 0 ? (
                <div className="empty-state"><strong>No invoices yet</strong><span>Issued workshop invoices will appear here.</span></div>
              ) : invoices.map((invoice) => (
                <article className="customer-finance-card" key={invoice.id}>
                  <div className="customer-finance-heading"><div><strong>{invoice.invoice_number}</strong><span>{invoice.service_name} · {invoice.vehicle_summary}{invoice.issued_at ? " · Issued " + new Date(invoice.issued_at).toLocaleDateString() : ""}</span></div><span className={`status-badge ${invoice.status.replaceAll("_", "-")}`}>{invoice.status.replaceAll("_", " ")}</span></div>
                  <div className="finance-total"><span>Invoice total</span><strong>{formatAed(invoice.total_aed)}</strong></div>
                  <div className="finance-total"><span>Subtotal · discount · tax</span><strong>{formatAed(invoice.subtotal_aed)} · −{formatAed(invoice.discount_aed)} · +{formatAed(invoice.tax_aed)}</strong></div>
                  <div className="finance-total"><span>Paid</span><strong>{formatAed(invoice.amount_paid_aed)}</strong></div>
                  <div className="finance-total finance-grand-total"><span>Balance due</span><strong>{formatAed(invoice.balance_due_aed)}</strong></div>
                  {invoice.payments.length > 0 && <ul className="payment-history">{invoice.payments.map((payment) => <li key={payment.id}><span>{payment.method.replaceAll("_", " ")} · {payment.status.replaceAll("_", " ")} · {new Date(payment.created_at).toLocaleDateString()}</span><strong>{formatAed(payment.amount_aed)}</strong></li>)}</ul>}
                  {invoice.payments.length === 0 && <small className="form-hint">No payment records are attached to this invoice.</small>}
                  {isMockMode && <small className="form-hint">Synthetic demo record only. No payment can be made here.</small>}
                </article>
              ))}
            </section>
          </div>
          <div className="portal-columns portal-engagement-columns">
            <section className="portal-panel">
              <div className="panel-heading"><div><span className="eyebrow">REWARDS & OFFERS</span><h2>Your membership</h2></div></div>
              {isMockMode && <small className="form-hint">Synthetic demo values only. No real reward, discount, or referral credit is applied.</small>}
              <div className="reward-summary-grid">
                <article><span>LOYALTY TIER</span><strong>{rewards?.loyalty.tier || "—"}</strong><small>{rewards ? `${rewards.loyalty.points_balance} points` : "Rewards balance unavailable"}</small></article>
                <article><span>GARAGE WALLET</span><strong>{rewards ? formatAed(rewards.wallet.balance_aed) : "—"}</strong><small>Available wallet balance</small></article>
              </div>
              {offers.length > 0 ? <div className="offer-list">{offers.map((offer) => <article className="customer-offer" key={offer.id}><div><strong>{offer.title}</strong><span>{offer.description || `${offer.value}${offer.kind === "percentage" ? "%" : " AED"} offer`} · Ends {new Date(offer.ends_at).toLocaleDateString()}</span></div>{offer.coupons.map((coupon) => <code key={coupon.code}>{coupon.code}</code>)}</article>)}</div> : <div className="empty-state compact-empty"><strong>No active offers</strong><span>New garage offers will appear here.</span></div>}
              <div className="referral-card"><div><span className="eyebrow">REFER A FRIEND</span><p>Share a referral code. Rewards are applied only when the garage’s program rules are configured.</p></div>{referral ? <div className="referral-code"><code>{referral.code}</code><span>{referral.referral_count} referred customer{referral.referral_count === 1 ? "" : "s"}</span></div> : <button className="quiet-button" disabled={busy} onClick={() => void handleCreateReferral()}>Create referral code</button>}</div>
              {rewards?.loyalty.transactions.map((transaction, index) => <div className="finance-total reward-transaction" key={`${transaction.created_at}-${index}`}><span>{transaction.reason} · {new Date(transaction.created_at).toLocaleDateString()}</span><strong>{transaction.points > 0 ? "+" : ""}{transaction.points} pts</strong></div>)}
            </section>
            <section className="portal-panel">
              <div className="panel-heading"><div><span className="eyebrow">CARE & FEEDBACK</span><h2>How can we help?</h2></div></div>
              {isMockMode && <small className="form-hint">Demo requests stay in local memory and are not sent to a workshop team.</small>}
              <form className="customer-support-form" onSubmit={handleSupportRequest}><label>Subject<input name="subject" required maxLength={180} placeholder="How can our team help?" /></label><label>Message<textarea name="description" required maxLength={5000} rows={3} placeholder="Tell us what you need help with." /></label><button className="button button-red" disabled={busy}>Send support request</button></form>
              {tickets.map((ticket) => <div className="support-ticket-row" key={ticket.id}><strong>#{ticket.id} · {ticket.subject}</strong><span>{ticket.status.replaceAll("_", " ")} · Updated {new Date(ticket.updated_at).toLocaleDateString()}</span></div>)}
              {jobs.some((job) => job.status.toLowerCase().replaceAll(" ", "_") === "delivered" && !feedback.some((review) => review.job_card === Number(String(job.id).split("-").pop()))) && <form className="customer-feedback-form" onSubmit={handleFeedback}><span className="eyebrow">RATE A COMPLETED VISIT</span><label>Workshop job<select name="job_card" required defaultValue=""><option value="" disabled>Choose a delivered visit</option>{jobs.filter((job) => job.status.toLowerCase().replaceAll(" ", "_") === "delivered" && !feedback.some((review) => review.job_card === Number(String(job.id).split("-").pop()))).map((job) => <option key={job.id} value={job.id}>{job.service_name || job.service} · {job.vehicle_summary || job.vehicle}</option>)}</select></label><label>Rating<select name="rating" defaultValue="5"><option value="5">5 · Excellent</option><option value="4">4 · Good</option><option value="3">3 · Fine</option><option value="2">2 · Needs work</option><option value="1">1 · Poor</option></select></label><label>Comment<textarea name="comment" maxLength={1500} rows={2} placeholder="Share a note about your visit." /></label><button className="quiet-button" disabled={busy}>Send feedback</button></form>}
            </section>
            <section className="portal-panel">
              <div className="panel-heading"><div><span className="eyebrow">ACCOUNT SETTINGS</span><h2>Your profile</h2></div></div>
              {isMockMode && <small className="form-hint">Synthetic demo profile. Changes stay in local mock memory.</small>}
              {profile ? <form className="customer-profile-form" onSubmit={handleSaveProfile}>
                <label>Full name<input required maxLength={150} value={profile.full_name} onChange={(event) => setProfile({ ...profile, full_name: event.target.value })} /></label>
                <label>Email address<input value={profile.email} readOnly /></label>
                <label>Mobile number<input type="tel" maxLength={32} value={profile.phone_number} onChange={(event) => setProfile({ ...profile, phone_number: event.target.value })} /></label>
                <label>WhatsApp number<input type="tel" maxLength={32} value={profile.whatsapp_number} onChange={(event) => setProfile({ ...profile, whatsapp_number: event.target.value })} /></label>
                <label>Preferred language<select value={profile.preferred_language} onChange={(event) => setProfile({ ...profile, preferred_language: event.target.value as CustomerProfile["preferred_language"] })}><option value="en">English</option><option value="ar">العربية</option><option value="ml">മലയാളം</option><option value="hi">हिन्दी</option></select></label>
                <fieldset><legend>Optional updates</legend>
                  <label><input type="checkbox" checked={profile.marketing_email_consent} onChange={(event) => setProfile({ ...profile, marketing_email_consent: event.target.checked })} /> Email</label>
                  <label><input type="checkbox" checked={profile.marketing_sms_consent} onChange={(event) => setProfile({ ...profile, marketing_sms_consent: event.target.checked })} /> SMS</label>
                  <label><input type="checkbox" checked={profile.marketing_whatsapp_consent} onChange={(event) => setProfile({ ...profile, marketing_whatsapp_consent: event.target.checked })} /> WhatsApp</label>
                </fieldset>
                <small className="form-hint">Marketing consent last changed: {profile.consent_updated_at ? new Date(profile.consent_updated_at).toLocaleString() : "not recorded yet"}.</small>
                <button className="button button-red" disabled={busy}>Save profile</button>
              </form> : <div className="empty-state compact-empty"><strong>Profile is loading</strong><span>Account details are not available yet.</span></div>}
              <div className="privacy-controls">
                <div><strong>Your data</strong><p>Download a copy of your current platform records, or send an account-data deletion request for owner review.</p></div>
                <div className="privacy-control-actions">
                  <button className="quiet-button" type="button" disabled={busy} onClick={() => void handleDataExport()}>Download my data</button>
                  <button className="quiet-button" type="button" disabled={busy || deletionRequests.some((item) => ["requested", "in_review", "approved"].includes(item.status))} onClick={() => void handleDeletionRequest()}>Request data deletion</button>
                </div>
                <small className="form-hint">A request does not erase your account immediately. The garage will review it and may retain records where required by its confirmed policies.</small>
                {deletionRequests.map((item) => <div className="support-ticket-row" key={item.id}><strong>Deletion request #{item.id}</strong><span>{item.status.replaceAll("_", " ")} · Submitted {new Date(item.requested_at).toLocaleDateString()}{item.resolved_at ? ` · Reviewed ${new Date(item.resolved_at).toLocaleDateString()}` : ""}</span></div>)}
              </div>
            </section>
          </div>
        </section>
      )}
      <footer className="portal-footer"><span>SYAMZ GARAGE</span><span>Vehicle care, made clear.</span><a href="/dashboard">Workshop team <Icon name="external" size={14} /></a></footer>
    </main>
  );
}
