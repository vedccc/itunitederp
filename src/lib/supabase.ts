import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
/** Meant to be public. Row level security is what protects the data. */
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const db = createClient<Database>(SUPABASE_URL, SUPABASE_KEY);
