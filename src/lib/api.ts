import type {
  ApiPage,
  ApiUser,
  AppointmentRow,
  CustomerAppointment,
  CustomerEstimate,
  CustomerInvoice,
  CustomerProfile,
  CustomerDataDeletionRequest,
  CustomerNotification,
  CustomerServiceHistory,
  InventoryAdjustment,
  InventoryPart,
  PurchaseOrder,
  CustomerFeedback,
  CustomerOffer,
  CustomerReferral,
  CustomerRewards,
  GarageService,
  JobRow,
  Overview,
  ReportSummary,
  StaffOffer,
  StaffRewardCustomer,
  StaffLoyaltyAdjustment,
  StaffLead,
  LeadStage,
  StaffCampaign,
  StaffCustomer,
  SupportTicket,
  StaffSupportAssignee,
  Supplier,
  TokenSession,
  Vehicle,
} from "../types";

const mockMode = import.meta.env.DEV && import.meta.env.VITE_SYAMZ_API_MODE === "mock";
const backendBase = (import.meta.env.VITE_SYAMZ_API_BASE_URL || "/api/v1").replace(/\/$/, "");
const mockBase = (import.meta.env.VITE_SYAMZ_MOCK_API_BASE_URL || "http://127.0.0.1:4000").replace(/\/$/, "");
const mockRoutes: Record<string, string> = {
  "/api/v1/services/": "/mock/v1/services/",
  "/api/v1/admin/dashboard/": "/mock/v1/admin/dashboard/",
  "/api/v1/admin/customers/": "/mock/v1/admin/customers/",
  "/api/v1/me/appointments/": "/mock/v1/me/appointments/",
  "/api/v1/admin/appointments/": "/mock/v1/admin/appointments/",
  "/api/v1/me/service-history/": "/mock/v1/me/service-history/",
  "/api/v1/jobs/": "/mock/v1/admin/jobs/",
  "/api/v1/admin/security/tokens/": "/mock/v1/admin/security/tokens/",
  "/api/v1/me/estimates/": "/mock/v1/me/estimates/",
  "/api/v1/me/invoices/": "/mock/v1/me/invoices/",
  "/api/v1/me/rewards/": "/mock/v1/me/rewards/",
  "/api/v1/me/offers/": "/mock/v1/me/offers/",
  "/api/v1/me/referrals/": "/mock/v1/me/referrals/",
  "/api/v1/me/support/": "/mock/v1/me/support/",
  "/api/v1/me/feedback/": "/mock/v1/me/feedback/",
  "/api/v1/admin/inventory/parts/": "/mock/v1/admin/inventory/parts/",
  "/api/v1/admin/inventory/suppliers/": "/mock/v1/admin/inventory/suppliers/",
  "/api/v1/admin/inventory/purchase-orders/": "/mock/v1/admin/inventory/purchase-orders/",
  "/api/v1/admin/inventory/adjustments/": "/mock/v1/admin/inventory/adjustments/",
  "/api/v1/admin/support/": "/mock/v1/admin/support/",
  "/api/v1/mock-bookings/": "/mock/v1/mock-bookings/",
};

let accessToken: string | null = null;

function csrfToken() {
  const cookie = document.cookie
    .split("; ")
    .find((item) => item.startsWith("csrftoken="));
  return cookie ? decodeURIComponent(cookie.split("=")[1] || "") : "";
}

async function getCsrfCookie() {
  await fetch(backendBase + "/auth/csrf/", { credentials: "include" });
}

async function refreshAccessToken() {
  await getCsrfCookie();
  const response = await fetch(backendBase + "/auth/refresh/", {
    method: "POST",
    credentials: "include",
    headers: { "X-CSRFToken": csrfToken() },
  });
  if (!response.ok) {
    accessToken = null;
    return false;
  }
  const data = (await response.json()) as { access: string };
  accessToken = data.access;
  return true;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  canRefresh = true,
): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  let url: string;
  if (mockMode) {
    const [pathname, search = ""] = path.split("?");
    const mockPath = mockRoutes[pathname] || pathname.replace("/api/v1", "/mock/v1");
    url = mockBase + mockPath + (search ? "?" + search : "");
  } else {
    url = backendBase + path.replace("/api/v1", "");
    headers.set("X-Requested-With", "XMLHttpRequest");
    if (accessToken) headers.set("Authorization", "Bearer " + accessToken);
    if (method !== "GET" && method !== "HEAD") {
      const token = csrfToken();
      if (token) headers.set("X-CSRFToken", token);
    }
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: mockMode ? "omit" : "include",
  });
  if (response.status === 401 && !mockMode && canRefresh && !path.includes("/auth/")) {
    if (await refreshAccessToken()) return request<T>(path, options, false);
  }
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    const fieldMessage = error && typeof error === "object"
      ? Object.values(error).flat(2).find((value) => typeof value === "string")
      : undefined;
    throw new Error(error?.detail || fieldMessage || "The request could not be completed.");
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

async function requestBlob(path: string, canRefresh = true): Promise<Blob> {
  const headers = new Headers();
  let url: string;
  if (mockMode) {
    const [pathname, search = ""] = path.split("?");
    const mockPath = mockRoutes[pathname] || pathname.replace("/api/v1", "/mock/v1");
    url = mockBase + mockPath + (search ? "?" + search : "");
  } else {
    url = backendBase + path.replace("/api/v1", "");
    headers.set("X-Requested-With", "XMLHttpRequest");
    if (accessToken) headers.set("Authorization", "Bearer " + accessToken);
  }

  const response = await fetch(url, {
    headers,
    credentials: mockMode ? "omit" : "include",
  });
  if (response.status === 401 && !mockMode && canRefresh && !path.includes("/auth/")) {
    if (await refreshAccessToken()) return requestBlob(path, false);
  }
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.detail || "The data export could not be downloaded.");
  }
  return response.blob();
}

export async function downloadCustomerDataExport() {
  const blob = await requestBlob("/api/v1/me/data-export/");
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = "syamz-garage-data-export.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
}

export async function bootstrapSession() {
  if (mockMode) return true;
  return refreshAccessToken();
}

export const getCurrentUser = () => request<ApiUser>("/api/v1/auth/me/");

export async function login(email: string, password: string, otpCode = "") {
  await getCsrfCookie();
  const response = await request<{ access: string }>(
    "/api/v1/auth/token/",
    {
      method: "POST",
      body: JSON.stringify({ email, password, otp_code: otpCode }),
    },
    false,
  );
  accessToken = response.access;
  return request<ApiUser>("/api/v1/auth/me/");
}

export async function register(input: {
  email: string;
  password: string;
  full_name: string;
  phone_number: string;
  referral_code?: string;
  company_website?: string;
}) {
  await getCsrfCookie();
  await request("/api/v1/auth/register/", { method: "POST", body: JSON.stringify(input) }, false);
  return login(input.email, input.password);
}

export async function logout() {
  if (!mockMode) {
    await getCsrfCookie();
    await request("/api/v1/auth/logout/", { method: "POST" }, false);
  }
  accessToken = null;
}

export const getOverview = () => request<Overview>("/api/v1/admin/dashboard/");
export const getStaffReports = (period: ReportSummary["period"]) =>
  request<ReportSummary>("/api/v1/admin/reports/?period=" + encodeURIComponent(period));
export const getStaffOffers = () => request<ApiPage<StaffOffer>>("/api/v1/admin/offers/?page_size=100");
export const getStaffRewardCustomers = (search: string) =>
  request<ApiPage<StaffRewardCustomer>>("/api/v1/admin/rewards/customers/?search=" + encodeURIComponent(search) + "&page_size=100");
export const adjustStaffLoyaltyPoints = (customerId: number, input: { idempotency_key: string; points: number; reason: string }) =>
  request<StaffLoyaltyAdjustment>(`/api/v1/admin/rewards/customers/${customerId}/loyalty-adjustments/`, {
    method: "POST",
    body: JSON.stringify(input),
  });
export const createStaffOffer = (input: Omit<StaffOffer, "id" | "created_at" | "coupons">) =>
  request<StaffOffer>("/api/v1/admin/offers/", { method: "POST", body: JSON.stringify(input) });
export const updateStaffOffer = (id: number, input: Partial<Pick<StaffOffer, "is_active">>) =>
  request<StaffOffer>("/api/v1/admin/offers/" + encodeURIComponent(String(id)) + "/", { method: "PATCH", body: JSON.stringify(input) });
export const createStaffCoupon = (offerId: number, input: {
  code: string;
  minimum_bill_aed: string;
  maximum_discount_aed: string | null;
  total_redemptions_limit: number | null;
  per_customer_limit: number;
}) => request<StaffOffer["coupons"][number]>(
  "/api/v1/admin/offers/" + encodeURIComponent(String(offerId)) + "/coupons/",
  { method: "POST", body: JSON.stringify(input) },
);
export const getStaffLeads = (search = "", stage?: LeadStage, page = 1) => {
  const params = new URLSearchParams({ page_size: "100", page: String(page) });
  if (search) params.set("search", search);
  if (stage) params.set("stage", stage);
  return request<ApiPage<StaffLead>>("/api/v1/admin/leads/?" + params.toString());
};
export const getStaffLeadAssignees = () => request<StaffSupportAssignee[]>("/api/v1/admin/leads/assignees/");
export const createStaffLead = (input: Omit<StaffLead, "id" | "assigned_to_name" | "created_at">) =>
  request<StaffLead>("/api/v1/admin/leads/", { method: "POST", body: JSON.stringify(input) });
export const updateStaffLead = (id: number, input: Partial<Pick<StaffLead, "stage" | "assigned_to" | "follow_up_at" | "lost_reason">>) =>
  request<StaffLead>("/api/v1/admin/leads/" + encodeURIComponent(String(id)) + "/", { method: "PATCH", body: JSON.stringify(input) });
export const getStaffCampaigns = () => request<ApiPage<StaffCampaign>>("/api/v1/admin/campaigns/?page_size=100");
export const createStaffCampaign = (input: Omit<StaffCampaign, "id" | "created_at">) =>
  request<StaffCampaign>("/api/v1/admin/campaigns/", { method: "POST", body: JSON.stringify(input) });
export const updateStaffCampaign = (id: number, input: Partial<Pick<StaffCampaign, "is_active">>) =>
  request<StaffCampaign>("/api/v1/admin/campaigns/" + encodeURIComponent(String(id)) + "/", { method: "PATCH", body: JSON.stringify(input) });
export const getStaffCustomers = (search = "") => {
  const query = new URLSearchParams({ page_size: "100" });
  if (search.trim()) query.set("search", search.trim());
  return request<ApiPage<StaffCustomer>>("/api/v1/admin/customers/?" + query.toString());
};
export const getInventoryParts = (lowStock = false, page = 1) => request<ApiPage<InventoryPart>>(
  "/api/v1/admin/inventory/parts/?page=" + page + "&page_size=100" + (lowStock ? "&low_stock=true" : ""),
);
export const createInventoryPart = (input: Pick<InventoryPart, "sku" | "name" | "compatible_vehicles" | "cost_aed" | "selling_price_aed" | "reorder_level">) =>
  request<InventoryPart>("/api/v1/admin/inventory/parts/", { method: "POST", body: JSON.stringify(input) });
export const adjustInventoryStock = (partId: number, input: { idempotency_key: string; quantity_delta: number; reason: string }) =>
  request<{ adjustment: InventoryAdjustment; stock_quantity: number }>(`/api/v1/admin/inventory/parts/${partId}/adjustments/`, { method: "POST", body: JSON.stringify(input) });
export const getInventoryAdjustments = (partId?: number) => request<ApiPage<InventoryAdjustment>>("/api/v1/admin/inventory/adjustments/" + (partId ? `?part=${partId}` : ""));
export const getSuppliers = () => request<ApiPage<Supplier>>("/api/v1/admin/inventory/suppliers/?page_size=100");
export const createSupplier = (input: Pick<Supplier, "name" | "contact_email" | "contact_phone">) =>
  request<Supplier>("/api/v1/admin/inventory/suppliers/", { method: "POST", body: JSON.stringify(input) });
export const getPurchaseOrders = () => request<ApiPage<PurchaseOrder>>("/api/v1/admin/inventory/purchase-orders/?page_size=100");
export const createPurchaseOrder = (input: { supplier: number; expected_at: string | null; items: { part: number; quantity: number; unit_cost_aed: string }[] }) =>
  request<PurchaseOrder>("/api/v1/admin/inventory/purchase-orders/", { method: "POST", body: JSON.stringify(input) });
export const transitionPurchaseOrder = (id: number, action: "order" | "receive" | "cancel") =>
  request<PurchaseOrder>(`/api/v1/admin/inventory/purchase-orders/${id}/${action}/`, { method: "POST" });
export const getAppointments = () => request<ApiPage<AppointmentRow>>("/api/v1/admin/appointments/");
export const updateAppointmentStatus = (id: string | number, status: "confirmed" | "cancelled") =>
  request<AppointmentRow>("/api/v1/admin/appointments/" + encodeURIComponent(String(id)) + "/status/", {
    method: "POST",
    body: JSON.stringify({ status }),
  });
export const createJobCard = (appointmentId: string | number) =>
  request<JobRow>("/api/v1/admin/appointments/" + encodeURIComponent(String(appointmentId)) + "/create-job/", {
    method: "POST",
  });
export const getJobs = () => request<ApiPage<JobRow>>("/api/v1/jobs/");
export const getServices = () => request<ApiPage<GarageService>>("/api/v1/services/");

export async function getJobEstimate(jobId: string | number) {
  try {
    return await request<CustomerEstimate>("/api/v1/jobs/" + encodeURIComponent(String(jobId)) + "/estimate/");
  } catch (error) {
    if (error instanceof Error && error.message === "Estimate not found.") return null;
    throw error;
  }
}

export const saveJobEstimate = (jobId: string | number, items: {
  description: string;
  quantity: string;
  unit_price_aed: string;
  discount_aed: string;
  tax_aed: string;
  is_labour: boolean;
}[]) => request<CustomerEstimate>("/api/v1/jobs/" + encodeURIComponent(String(jobId)) + "/estimate/", {
  method: "POST",
  body: JSON.stringify({ items }),
});

export const sendJobEstimate = (jobId: string | number) =>
  request<CustomerEstimate>("/api/v1/jobs/" + encodeURIComponent(String(jobId)) + "/estimate/send/", { method: "POST" });

export const issueJobInvoice = (jobId: string | number) =>
  request<{ invoice_number: string; status: string; total_aed: string; issued_at: string }>(
    "/api/v1/jobs/" + encodeURIComponent(String(jobId)) + "/invoice/issue/",
    { method: "POST" },
  );

export const getJobInvoice = (jobId: string | number) =>
  request<CustomerInvoice>("/api/v1/jobs/" + encodeURIComponent(String(jobId)) + "/invoice/");

export const recordJobPayment = (jobId: string | number, input: {
  idempotency_key: string;
  method: "cash" | "card" | "bank_transfer";
  amount_aed: string;
  provider_reference?: string;
}) => request<{ payment: { id: number; method: string; status: string; amount_aed: string }; invoice: CustomerInvoice }>(
  "/api/v1/jobs/" + encodeURIComponent(String(jobId)) + "/invoice/payments/",
  { method: "POST", body: JSON.stringify(input) },
);

export const getTokenSessions = (state: "outstanding" | "blacklisted") =>
  request<ApiPage<TokenSession>>(
    "/api/v1/admin/security/tokens/?state=" + encodeURIComponent(state),
  );

export const revokeTokenSession = (id: string | number) =>
  request<{ state: string }>(
    "/api/v1/admin/security/tokens/" + encodeURIComponent(String(id)) + "/revoke/",
    { method: "POST" },
  );

export const getVehicles = () => request<ApiPage<Vehicle>>("/api/v1/me/vehicles/");
export const getCustomerProfile = () => request<CustomerProfile>("/api/v1/me/profile/");
export const getCustomerDeletionRequests = () =>
  request<ApiPage<CustomerDataDeletionRequest>>("/api/v1/me/deletion-requests/");
export const getCustomerNotifications = () =>
  request<ApiPage<CustomerNotification>>("/api/v1/me/notifications/");
export const markCustomerNotificationRead = (id: number) =>
  request<CustomerNotification>(`/api/v1/me/notifications/${encodeURIComponent(String(id))}/read/`, { method: "POST" });
export const markAllCustomerNotificationsRead = () =>
  request<{ updated: number }>("/api/v1/me/notifications/read-all/", { method: "POST" });
export const createCustomerDeletionRequest = () =>
  request<CustomerDataDeletionRequest>("/api/v1/me/deletion-requests/", {
    method: "POST",
    body: JSON.stringify({}),
  });
export const updateCustomerProfile = (input: Partial<Pick<CustomerProfile,
  "full_name" | "phone_number" | "whatsapp_number" | "preferred_language" |
  "marketing_email_consent" | "marketing_sms_consent" | "marketing_whatsapp_consent"
>>) => request<CustomerProfile>("/api/v1/me/profile/", {
  method: "PATCH",
  body: JSON.stringify(input),
});
export const getCustomerAppointments = () =>
  request<ApiPage<CustomerAppointment>>("/api/v1/me/appointments/");
export const cancelCustomerAppointment = (id: number | string) =>
  request<CustomerAppointment>(`/api/v1/me/appointments/${encodeURIComponent(String(id))}/cancel/`, { method: "POST" });
export const rescheduleCustomerAppointment = (id: number | string, scheduled_for: string) =>
  request<CustomerAppointment>(`/api/v1/me/appointments/${encodeURIComponent(String(id))}/reschedule/`, {
    method: "POST",
    body: JSON.stringify({ scheduled_for }),
  });
export const getCustomerEstimates = () =>
  request<ApiPage<CustomerEstimate>>("/api/v1/me/estimates/");
export const decideCustomerEstimate = (
  id: number,
  decision: "approved" | "rejected",
  approvedItemIds?: number[],
) =>
  request<CustomerEstimate>("/api/v1/me/estimates/" + encodeURIComponent(String(id)) + "/decision/", {
    method: "POST",
    body: JSON.stringify({ decision, ...(approvedItemIds ? { approved_item_ids: approvedItemIds } : {}) }),
  });
export const getCustomerInvoices = () =>
  request<ApiPage<CustomerInvoice>>("/api/v1/me/invoices/");
export const getCustomerRewards = () => request<CustomerRewards>("/api/v1/me/rewards/");
export const getCustomerOffers = () => request<ApiPage<CustomerOffer>>("/api/v1/me/offers/");
export const getCustomerReferral = () => request<CustomerReferral | null>("/api/v1/me/referrals/");
export const createCustomerReferral = () => request<CustomerReferral>("/api/v1/me/referrals/", { method: "POST" });
export const getCustomerSupportTickets = () => request<ApiPage<SupportTicket>>("/api/v1/me/support/");
export const createCustomerSupportTicket = (input: { subject: string; description: string }) =>
  request<SupportTicket>("/api/v1/me/support/", { method: "POST", body: JSON.stringify(input) });
export const getStaffSupportTickets = (ticketStatus?: SupportTicket["status"], page = 1) => request<ApiPage<SupportTicket>>(
  "/api/v1/admin/support/?page_size=100&page=" + page + (ticketStatus ? "&status=" + encodeURIComponent(ticketStatus) : ""),
);
export const getStaffSupportAssignees = () => request<StaffSupportAssignee[]>("/api/v1/admin/support/assignees/");
export const updateStaffSupportTicket = (id: number, input: Partial<Pick<SupportTicket, "status" | "priority" | "assigned_to">>) =>
  request<SupportTicket>("/api/v1/admin/support/" + encodeURIComponent(String(id)) + "/", { method: "PATCH", body: JSON.stringify(input) });
export const getCustomerFeedback = () => request<ApiPage<CustomerFeedback>>("/api/v1/me/feedback/");
export const createCustomerFeedback = (input: { job_card: number; rating: number; comment: string }) =>
  request<CustomerFeedback>("/api/v1/me/feedback/", { method: "POST", body: JSON.stringify(input) });
export const getCustomerJobs = () => request<ApiPage<JobRow>>("/api/v1/jobs/");
export const getCustomerServiceHistory = (
  page = 1,
  filters: { vehicle?: number; from?: string; to?: string } = {},
) => {
  const query = new URLSearchParams({ page: String(page) });
  if (filters.vehicle) query.set("vehicle", String(filters.vehicle));
  if (filters.from) query.set("from", filters.from);
  if (filters.to) query.set("to", filters.to);
  return request<ApiPage<CustomerServiceHistory>>(`/api/v1/me/service-history/?${query.toString()}`);
};

export const createVehicle = (vehicle: Omit<Vehicle, "id">) =>
  request<Vehicle>("/api/v1/me/vehicles/", { method: "POST", body: JSON.stringify(vehicle) });
export const updateVehicleSchedule = (vehicleId: number, input: Pick<Vehicle,
  "current_odometer_km" | "registration_expiry" | "insurance_expiry" | "warranty_expiry" | "next_service_due_on" | "next_service_due_km"
>) => request<Partial<Vehicle>>(`/api/v1/me/vehicles/${vehicleId}/`, { method: "PATCH", body: JSON.stringify(input) });

export const createAppointment = (input: {
  vehicle: number;
  service: number;
  scheduled_for: string;
  mode: "dropoff" | "pickup" | "mobile";
  customer_notes: string;
}) =>
  request("/api/v1/me/appointments/", { method: "POST", body: JSON.stringify(input) });

export const createMockBooking = (input: { service_slug: string; requested_date: string }) =>
  request<{ reference: string; status: string; mock: true }>(
    "/api/v1/mock-bookings/",
    { method: "POST", body: JSON.stringify(input) },
  );

export const isMockMode = mockMode;
