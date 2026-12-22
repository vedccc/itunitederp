/** Product name and locale, in one place so the app is easy to rebrand. */
export const BRAND = {
  name: "IT United",
  product: "ERP",
  agent: "Qualifier Agent",
  timeZone: "Asia/Kolkata",
  /** The mailbox campaign emails are sent from (set as SMTP_USER in Supabase). */
  mailFrom: "prayag@theitunited.com",
} as const;
