// Staff profile completion. Think of this as a checklist: which required details
// are still blank, and whether the person has agreed to the portal changes.
// SIN digits never belong in this file's output.
// Job title, start date, and work type are admin-filled, so they stay off the staff list.

export const STAFF_COMPLETION_VERSION = "portal-2026-12-payroll";

export const STAFF_COMPLETION_SUMMARY =
  "Timesheets now follow the new standard. Payroll and paystubs live in the portal. Vacation pay accrues at 4%.";

export type StaffMissingField =
  | "address"
  | "phone"
  | "date_of_birth"
  | "emergency_contact"
  | "payment_method"
  | "payment_email"
  | "sin_on_file";

export type AdminMissingField = "job_title" | "started_at" | "work_type";

export type StaffProfileBits = {
  address?: string | null;
  phone?: string | null;
  date_of_birth?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_relation?: string | null;
  emergency_contact_phone?: string | null;
  payment_method?: string | null;
  payment_email?: string | null;
  sin_on_file?: boolean | null;
  sin_last4?: string | null;
};

export type AdminProfileBits = {
  job_title?: string | null;
  started_at?: string | null;
  work_type?: string | null;
};

const FIELD_COPY: Record<StaffMissingField, { label: string; href: string; domId: string }> = {
  // Hash routing already uses # for the page, so the field rides in the query string.
  address: { label: "Home address", href: "/settings?tab=personal&field=address", domId: "field-address" },
  phone: { label: "Phone", href: "/settings?tab=personal&field=phone", domId: "field-phone" },
  date_of_birth: { label: "Date of birth", href: "/settings?tab=personal&field=dob", domId: "field-dob" },
  emergency_contact: { label: "Emergency contact", href: "/settings?tab=personal&field=emergency-contact", domId: "field-emergency-contact" },
  payment_method: { label: "Payment method", href: "/time?view=stubs&field=payment-method", domId: "field-payment-method" },
  payment_email: { label: "Payment email", href: "/time?view=stubs&field=payment-email", domId: "field-payment-email" },
  sin_on_file: { label: "SIN given privately to the owner", href: "/time?view=stubs&field=sin", domId: "field-sin" },
};

const ADMIN_FIELD_LABEL: Record<AdminMissingField, string> = {
  job_title: "Job title",
  started_at: "Start date",
  work_type: "Work type",
};

function filled(value: string | null | undefined) {
  return !!value && String(value).trim().length > 0;
}

/** Details the staff member fills in themselves. */
export function missingStaffFields(profile: StaffProfileBits): StaffMissingField[] {
  const missing: StaffMissingField[] = [];
  if (!filled(profile.address)) missing.push("address");
  if (!filled(profile.phone)) missing.push("phone");
  if (!filled(profile.date_of_birth)) missing.push("date_of_birth");
  if (
    !filled(profile.emergency_contact_name)
    || !filled(profile.emergency_contact_relation)
    || !filled(profile.emergency_contact_phone)
  ) {
    missing.push("emergency_contact");
  }
  if (!filled(profile.payment_method)) missing.push("payment_method");
  if (!filled(profile.payment_email)) missing.push("payment_email");
  // Last 4 is not enough for a T4. Finance marks the full SIN received.
  if (!profile.sin_on_file) missing.push("sin_on_file");
  return missing;
}

/** Details an admin fills. Staff are not asked for these. */
export function missingAdminFields(profile: AdminProfileBits): AdminMissingField[] {
  const missing: AdminMissingField[] = [];
  if (!filled(profile.job_title)) missing.push("job_title");
  if (!filled(profile.started_at)) missing.push("started_at");
  if (!filled(profile.work_type)) missing.push("work_type");
  return missing;
}

export function staffFieldLink(field: StaffMissingField, preview = false) {
  const item = FIELD_COPY[field];
  if (!preview) return { label: item.label, href: item.href };
  const join = item.href.includes("?") ? "&" : "?";
  return { label: item.label, href: `${item.href}${join}preview=1` };
}

export function staffFieldDomId(field: string | null | undefined) {
  if (!field) return "";
  const known = (Object.values(FIELD_COPY) as { href: string; domId: string }[]).find((item) => item.href.includes(`field=${field}`) || item.domId === field || item.domId === `field-${field}`);
  if (known) return known.domId;
  return field.startsWith("field-") ? field : `field-${field}`;
}

/** Scroll the missing field into view and put the cursor in it. */
export function scrollToStaffField(field: string | null | undefined) {
  const id = staffFieldDomId(field);
  if (!id || typeof document === "undefined") return false;
  const node = document.getElementById(id);
  if (!node) return false;
  node.scrollIntoView({ behavior: "smooth", block: "center" });
  const input = node.querySelector("input, textarea, select") as HTMLElement | null;
  input?.focus();
  return true;
}

export function staffFieldLabel(field: StaffMissingField) {
  return FIELD_COPY[field].label;
}

export function adminFieldLabel(field: AdminMissingField) {
  return ADMIN_FIELD_LABEL[field];
}

export function completionNoticeBody() {
  return "There are new changes in the team portal. Please update any missing profile details, then confirm you understand and agree.";
}

/** Preview sample for Alex Rivera. Fake data only. */
export const PREVIEW_STAFF_COMPLETION = {
  eligible: true,
  launched: true,
  version: STAFF_COMPLETION_VERSION,
  summary: STAFF_COMPLETION_SUMMARY,
  missing: ["address", "phone", "date_of_birth", "payment_method", "payment_email", "sin_on_file"] as StaffMissingField[],
  agreed_at: null as string | null,
  notified_at: "2026-12-29T12:00:00Z",
};

export const PREVIEW_COMPLETION_ROSTER = [
  { user_id: "preview-member-alex", display_name: "Alex Rivera", missing: ["address", "phone", "date_of_birth", "payment_method", "payment_email", "sin_on_file"], admin_missing: ["job_title", "started_at"], profile_complete: false, agreed_at: null, notified_at: "2026-12-29T12:00:00Z", version: STAFF_COMPLETION_VERSION },
  { user_id: "preview-member-jordan", display_name: "Jordan Hale", missing: ["emergency_contact"], admin_missing: ["work_type"], profile_complete: false, agreed_at: "2026-12-29T13:10:00Z", version: STAFF_COMPLETION_VERSION, notified_at: "2026-12-29T12:00:00Z" },
  { user_id: "preview-admin-sam", display_name: "Sam Chen", missing: [], admin_missing: [], profile_complete: true, agreed_at: "2026-12-29T12:40:00Z", notified_at: "2026-12-29T12:00:00Z", version: STAFF_COMPLETION_VERSION },
];
