export type ApiPage<T> = {
  count: number;
  next?: string | null;
  previous?: string | null;
  results: T[];
};

export type ApiUser = {
  id: number;
  email: string;
  full_name: string;
  role: string;
  phone_number: string;
};

export type CustomerProfile = {
  full_name: string;
  email: string;
  phone_number: string;
  whatsapp_number: string;
  preferred_language: "en" | "ar" | "ml" | "hi";
  marketing_email_consent: boolean;
  marketing_sms_consent: boolean;
  marketing_whatsapp_consent: boolean;
  consent_updated_at?: string | null;
  updated_at: string;
};

export type CustomerDataDeletionRequest = {
  id: number;
  status: "requested" | "in_review" | "approved" | "fulfilled" | "rejected";
  requested_at: string;
  resolved_at: string | null;
};

export type CustomerNotification = {
  id: number;
  event: string;
  title: string;
  message: string;
  resource_type: string;
  resource_id: string;
  created_at: string;
  read_at: string | null;
};

export type GarageService = {
  id: number;
  slug: string;
  name: string;
  category: string | { name: string };
  description: string;
  starting_price_aed: string | null;
  estimated_minutes: number;
};

export type TokenSession = {
  id: string | number;
  label?: string;
  user_email: string | null;
  jti: string;
  created_at: string;
  expires_at: string;
  state: "outstanding" | "blacklisted" | "expired";
};

export type Overview = {
  appointments_today: number;
  active_jobs: number;
  estimates_waiting_approval: number;
  month_revenue_aed: string;
  monthly_revenue: number[];
  service_mix: { label: string; value: number }[];
  can_view_finance: boolean;
  can_view_operations: boolean;
};

export type ReportSummary = {
  period: "30d" | "90d" | "365d";
  start_date: string;
  end_date: string;
  operations: null | {
    scheduled_visits: number;
    appointments_by_status: { status: string; count: number }[];
    jobs_created: number;
    active_jobs: number;
    jobs_delivered: number;
    service_mix: { category: string | null; count: number }[];
    feedback_average: number | null;
  };
  finance: null | {
    payments_received_aed: string;
    successful_payment_count: number;
    invoices_issued: number;
    outstanding_balance_aed: string;
  };
  marketing: null | {
    new_customers: number;
    new_leads: number;
    campaigns_created: number;
    active_campaigns: number;
    referrals_attributed: number;
  };
};

export type AppointmentRow = {
  id: string | number;
  customer?: string;
  customer_email?: string;
  vehicle?: string;
  vehicle_summary?: string;
  service?: string;
  service_name?: string;
  scheduled_for?: string;
  time?: string;
  status: string;
  has_job_card?: boolean;
  initials?: string;
};

export type JobRow = {
  id: string | number;
  customer?: string;
  customer_email?: string;
  vehicle?: string;
  vehicle_summary?: string;
  plate?: string;
  service?: string;
  service_name?: string;
  status: string;
  progress?: number;
  progress_percent?: number;
  technician?: string;
  assigned_technician_name?: string | null;
  assigned_technician?: number | null;
  expected_completion?: string | null;
  customer_visible_note?: string;
  invoice_status?: "draft" | "issued" | "partially_paid" | "paid" | "void" | null;
  invoice_number?: string | null;
  updated_at?: string;
};

export type Vehicle = {
  id: number;
  make: string;
  model: string;
  variant?: string;
  year: number;
  plate_number: string;
  emirate?: string;
  current_odometer_km: number;
  fuel?: string;
  registration_expiry?: string | null;
  insurance_expiry?: string | null;
  warranty_expiry?: string | null;
  next_service_due_on?: string | null;
  next_service_due_km?: number | null;
  last_service_at?: string | null;
  health_status?: "unknown" | "ok" | "due_soon" | "overdue";
};

export type CustomerAppointment = {
  id: number | string;
  service_name: string;
  estimated_minutes: number;
  scheduled_for: string;
  status: string;
  vehicle_summary: string;
};

export type CustomerServiceHistory = {
  id: number;
  vehicle: number;
  service_name: string;
  vehicle_summary: string;
  delivered_at: string | null;
  timeline: { status: string; created_at: string }[];
};

export type CustomerEstimate = {
  id: number;
  job_card_id: number;
  service_name: string;
  vehicle_summary: string;
  status: "draft" | "sent" | "approved" | "partially_approved" | "rejected";
  version_number: number;
  subtotal_aed: string;
  discount_aed: string;
  tax_aed: string;
  total_aed: string;
  approved_subtotal_aed: string | null;
  approved_discount_aed: string | null;
  approved_tax_aed: string | null;
  approved_total_aed: string | null;
  items: {
    id: number;
    description: string;
    quantity: string;
    unit_price_aed: string;
    discount_aed: string;
    tax_aed: string;
    line_total_aed: string;
    is_labour: boolean;
    customer_approved: boolean | null;
  }[];
  revisions: {
    id: number;
    version_number: number;
    subtotal_aed: string;
    discount_aed: string;
    tax_aed: string;
    total_aed: string;
    items_snapshot: { id: number; description: string; quantity: string; unit_price_aed: string; discount_aed: string; tax_aed: string; is_labour: boolean }[];
    created_at: string;
  }[];
  created_at: string;
  updated_at: string;
  customer_approved_at: string | null;
  customer_decided_at: string | null;
};

export type CustomerInvoice = {
  id: number;
  invoice_number: string;
  service_name: string;
  vehicle_summary: string;
  status: "draft" | "issued" | "partially_paid" | "paid" | "void";
  subtotal_aed: string;
  discount_aed: string;
  tax_aed: string;
  total_aed: string;
  amount_paid_aed: string;
  balance_due_aed: string;
  issued_at: string | null;
  payments: { id: number; method: string; status: string; amount_aed: string; created_at: string }[];
};

export type CustomerRewards = {
  loyalty: { tier: string; points_balance: number; updated_at: string; transactions: { kind: string; points: number; reason: string; created_at: string }[] };
  wallet: { balance_aed: string; updated_at: string; transactions: { kind: string; amount_aed: string; reason: string; expires_at: string | null; created_at: string }[] };
};

export type CustomerOffer = {
  id: number;
  title: string;
  description: string;
  kind: "percentage" | "fixed" | "free_addon";
  value: string;
  starts_at: string;
  ends_at: string;
  coupons: { code: string; minimum_bill_aed: string; maximum_discount_aed: string | null }[];
};

export type StaffOffer = {
  id: number;
  title: string;
  description: string;
  kind: CustomerOffer["kind"];
  value: string;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  created_at: string;
  coupons: {
    id: number;
    code: string;
    minimum_bill_aed: string;
    maximum_discount_aed: string | null;
    total_redemptions_limit: number | null;
    per_customer_limit: number;
    is_active: boolean;
    created_at: string;
  }[];
};

export type StaffRewardCustomer = {
  id: number;
  full_name: string;
  email: string;
  points_balance: number;
  loyalty_tier: string;
};

export type StaffLoyaltyAdjustment = {
  customer: StaffRewardCustomer;
  transaction: { kind: "adjusted"; points: number; reason: string; created_at: string };
  points_balance: number;
  replayed: boolean;
};

export type LeadStage = "new" | "contacted" | "quote_sent" | "follow_up" | "booked" | "won" | "lost";
export type StaffLead = {
  id: number;
  name: string;
  email: string;
  phone: string;
  source: string;
  stage: LeadStage;
  assigned_to: number | null;
  assigned_to_name: string | null;
  follow_up_at: string | null;
  lost_reason: string;
  created_at: string;
};
export type StaffCampaign = {
  id: number;
  name: string;
  channel: "email" | "sms" | "whatsapp";
  segment: string;
  starts_at: string | null;
  is_active: boolean;
  created_at: string;
};

export type CustomerReferral = { code: string; referral_count: number; created_at: string };

export type SupportTicket = {
  id: number;
  customer?: number;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  subject: string;
  description: string;
  priority: number;
  status: "open" | "in_progress" | "resolved" | "closed";
  assigned_to?: number | null;
  assigned_to_name?: string | null;
  assigned_to_email?: string | null;
  created_at: string;
  updated_at: string;
};

export type StaffSupportAssignee = { id: number; full_name: string; email: string; role: string };

export type CustomerFeedback = { id: number; job_card: number; rating: number; comment: string; created_at: string };

export type InventoryPart = {
  id: number;
  sku: string;
  name: string;
  compatible_vehicles: string;
  cost_aed: string;
  selling_price_aed: string;
  stock_quantity: number;
  reorder_level: number;
  needs_reorder: boolean;
  is_active: boolean;
  updated_at: string;
};

export type Supplier = { id: number; name: string; contact_email: string; contact_phone: string; is_active: boolean; created_at: string };

export type PurchaseOrder = {
  id: number;
  supplier: number;
  supplier_name: string;
  status: "draft" | "ordered" | "received" | "cancelled";
  created_by_email: string;
  ordered_at: string | null;
  expected_at: string | null;
  created_at: string;
  items: { id: number; part: number; part_sku: string; part_name: string; quantity: number; unit_cost_aed: string }[];
};

export type InventoryAdjustment = {
  id: number;
  part: number;
  part_sku: string;
  purchase_order: number | null;
  quantity_delta: number;
  stock_quantity_after: number;
  reason: string;
  idempotency_key: string;
  performed_by: string;
  created_at: string;
};

export type StaffCustomer = {
  id: number;
  email: string;
  full_name: string;
  phone_number: string;
  vehicle_plate_numbers?: string[];
  date_joined: string;
  vehicle_count: number;
  appointment_count: number;
};
