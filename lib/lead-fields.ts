// The details a lead holds. Shared by the form, the table and the card reader.

export const LEAD_FIELDS = [
  { key: "full_name", label: "Full name" },
  { key: "job_title", label: "Job title" },
  { key: "company", label: "Company" },
  { key: "industry", label: "Industry" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "other_phone", label: "Other phone" },
  { key: "website", label: "Website" },
  { key: "address", label: "Address" },
  { key: "city", label: "City" },
  { key: "country", label: "Country" },
  { key: "notes", label: "Notes" },
] as const;
export type LeadField = (typeof LEAD_FIELDS)[number]["key"];
export type LeadValues = Record<LeadField, string | null>;

export const LEAD_STATUSES = ["new", "contacted", "qualified", "won", "lost"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export const STATUS_LABEL: Record<LeadStatus, string> = { new: "New", contacted: "Contacted", qualified: "Qualified", won: "Won", lost: "Lost" };

export type LeadRecord = LeadValues & {
  id: string; full_name: string; status: LeadStatus; source: "manual" | "business_card";
  unclear: LeadField[]; cardUrl: string | null; createdAt: number;
};

/** What the card reader reports back for one uploaded photo. */
export type CardResult = { created: { id: string; name: string; unclear: number }[]; duplicates: string[]; error?: string };

/** Trims every value and turns blanks into null. Limits length to keep rows sane. */
export function cleanValues(input: Partial<Record<LeadField, unknown>>): LeadValues {
  const out = {} as LeadValues;
  for (const { key } of LEAD_FIELDS) {
    const v = input[key];
    out[key] = typeof v === "string" && v.trim() ? v.trim().slice(0, key === "notes" ? 2000 : 300) : null;
  }
  return out;
}
