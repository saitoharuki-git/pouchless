/**
 * The Supabase project in the build's config, or null when the build has none,
 * so sync is off. An empty value counts as missing: an unset GitHub variable
 * reaches the build as an empty string.
 */
export function supabaseConfig(): { url: string; publishableKey: string } | null {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
  return url && publishableKey ? { url, publishableKey } : null;
}
