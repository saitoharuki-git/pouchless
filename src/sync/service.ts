import type { Session, SupabaseClient } from "@supabase/supabase-js";
import type { SupabaseConfig } from "./config";
import { createSyncEngine, type Replica } from "./engine";
import { connectSupabase, supabaseRemote } from "./supabase";

/** What Settings shows about sync. */
export type SyncStatus =
  /** The stored session is still being read. */
  | { kind: "starting" }
  | { kind: "signedOut" }
  | {
      kind: "signedIn";
      email: string;
      syncing: boolean;
      /** When the last successful sync started; null before the first. */
      lastSyncedAt: Date | null;
      /** Why the last sync failed; null when it succeeded. */
      error: string | null;
    };

/** Sync with sign-in, as the UI uses it (ADR-0003). */
export type SyncService = {
  getStatus(): SyncStatus;
  /** Calls `listener` whenever the status changes; returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
  /**
   * Syncs now and on every trigger: becoming visible, coming online and after
   * a local write. `onChangedLocally` runs when a sync changed this device's
   * data, to reload it, and runs again if a local write lands meanwhile, so
   * the reload can't hide that write. Returns the stop.
   */
  start(onChangedLocally: () => Promise<void>): () => void;
  /** Call after every local write: syncs shortly after, once a burst of writes has settled. */
  afterWrite(): void;
  /**
   * When signed in, syncs now and resolves once that sync and any reload it
   * caused are done, whether it succeeded or not. Resolves at once otherwise.
   */
  syncNow(): Promise<void>;
  /** Emails a sign-in code to `email`; resolves to an error message, or null when sent. */
  sendCode(email: string): Promise<string | null>;
  /** Signs in with the emailed code; resolves to an error message, or null when signed in. */
  verifyCode(email: string, code: string): Promise<string | null>;
  /** Signs this device out, keeping its data. */
  signOut(): Promise<void>;
};

/** How long after a local write to sync, so a burst of taps syncs once. */
const AFTER_WRITE_DELAY_MS = 2_000;

export function createSyncService(config: SupabaseConfig, replica: Replica): SyncService {
  const client: SupabaseClient = connectSupabase(config);
  const engine = createSyncEngine({
    replica,
    remote: supabaseRemote(client),
    now: () => new Date(),
  });
  const listeners = new Set<() => void>();
  let status: SyncStatus = { kind: "starting" };
  let onChanged: (() => Promise<void>) | null = null;
  let localWrites = 0;
  let afterWriteTimer: ReturnType<typeof setTimeout> | undefined;
  let syncing: Promise<void> = Promise.resolve();

  function setStatus(next: SyncStatus) {
    status = next;
    for (const listener of listeners) listener();
  }

  function updateSignedIn(change: Partial<Extract<SyncStatus, { kind: "signedIn" }>>) {
    if (status.kind === "signedIn") setStatus({ ...status, ...change });
  }

  async function showSession(session: Session | null) {
    if (session === null) {
      setStatus({ kind: "signedOut" });
      return;
    }
    const { lastSyncedAt } = await replica.readSyncState();
    const previous = status.kind === "signedIn" ? status : null;
    setStatus({
      kind: "signedIn",
      email: session.user.email ?? "",
      syncing: previous?.syncing ?? false,
      lastSyncedAt,
      error: previous?.error ?? null,
    });
  }

  function sync() {
    if (status.kind !== "signedIn") return;
    updateSignedIn({ syncing: true });
    syncing = engine.sync().then(async (result) => {
      if (result.ok) {
        const { lastSyncedAt } = await replica.readSyncState();
        updateSignedIn({ syncing: false, lastSyncedAt, error: null });
        if (result.changedLocally) await reload();
      } else {
        updateSignedIn({ syncing: false, error: describeError(result.error) });
      }
    });
  }

  async function reload() {
    for (let before = -1; before !== localWrites;) {
      before = localWrites;
      await onChanged?.();
    }
  }

  return {
    getStatus: () => status,

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    start(onChangedLocally) {
      onChanged = onChangedLocally;
      const { data } = client.auth.onAuthStateChange((event, session) => {
        // Supabase's callback must not await its own client, so act after it.
        setTimeout(() => {
          void showSession(session).then(() => {
            if (event === "INITIAL_SESSION" || event === "SIGNED_IN") sync();
          });
        });
      });
      function syncIfVisible() {
        if (document.visibilityState === "visible") sync();
      }
      document.addEventListener("visibilitychange", syncIfVisible);
      window.addEventListener("online", sync);
      return () => {
        onChanged = null;
        clearTimeout(afterWriteTimer);
        data.subscription.unsubscribe();
        document.removeEventListener("visibilitychange", syncIfVisible);
        window.removeEventListener("online", sync);
      };
    },

    afterWrite() {
      localWrites += 1;
      clearTimeout(afterWriteTimer);
      afterWriteTimer = setTimeout(sync, AFTER_WRITE_DELAY_MS);
    },

    async syncNow() {
      sync();
      // A failed reload mustn't stop what the caller does next.
      await syncing.catch(() => {});
    },

    async sendCode(email) {
      // No redirect: the email shows a 6-digit code, typed back into the app.
      const { error } = await client.auth.signInWithOtp({ email });
      return error ? describeError(error) : null;
    },

    async verifyCode(email, code) {
      const { error } = await client.auth.verifyOtp({ email, token: code, type: "email" });
      return error ? describeError(error) : null;
    },

    async signOut() {
      // Only this device: signing out here mustn't sign out the others.
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
      await syncing;
      // Start afresh at the next sign-in: push everything and pull everything,
      // which merges both ways even if it's another account.
      await replica.saveSyncState({ cursor: null, lastSyncedAt: null });
    },
  };
}

/** What went wrong, for the user. */
function describeError(error: unknown): string {
  if (!navigator.onLine) return "You're offline.";
  const message =
    typeof error === "object" && error !== null && "message" in error
      ? String(error.message)
      : String(error);
  // A network failure: fetch's message differs by browser ("Failed to fetch",
  // "Load failed", "NetworkError when attempting to fetch resource.").
  if (/fetch|load failed|network/i.test(message)) return "Couldn't reach the sync server.";
  return message;
}
