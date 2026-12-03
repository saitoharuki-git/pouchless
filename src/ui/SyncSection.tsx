import { useState } from "react";
import type { SyncService, SyncStatus } from "../sync/service";
import { formatSyncedAt } from "./format";
import { SignIn } from "./SignIn";

/** Settings' sync section: sign-in, or who is signed in and how sync is going. */
export function SyncSection({ sync, status }: { sync: SyncService; status: SyncStatus }) {
  const [signOutError, setSignOutError] = useState(false);

  async function signOut() {
    setSignOutError(false);
    try {
      await sync.signOut();
    } catch {
      setSignOutError(true);
    }
  }

  return (
    <section className="plan-action" aria-label="Sync">
      <h2>Sync</h2>
      {status.kind === "signedOut" && (
        <>
          <p className="note">
            Sign in on each of your devices to keep the same Logs, Plan and Purchases on all of
            them.
          </p>
          <SignIn onSignIn={sync.signIn} onCreateAccount={sync.createAccount} />
        </>
      )}
      {status.kind === "signedIn" && (
        <>
          <dl className="plan-facts">
            <dt>Signed in as</dt>
            <dd>{status.email}</dd>
            <dt>Last synced</dt>
            <dd>
              {status.syncing
                ? "Syncing…"
                : status.lastSyncedAt === null
                  ? "Not yet"
                  : formatSyncedAt(status.lastSyncedAt)}
            </dd>
          </dl>
          {status.error !== null && (
            <p className="error" role="alert">
              Sync failed and will try again: {status.error}
            </p>
          )}
          <button onClick={() => void signOut()}>Sign out</button>
          {signOutError && (
            <p className="error" role="alert">
              Couldn't sign out. Try again.
            </p>
          )}
        </>
      )}
    </section>
  );
}
