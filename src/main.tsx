import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { openAppStore, type AppStore } from "./storage/storage";
import { supabaseConfig } from "./sync/config";
import type { SyncService } from "./sync/service";
import { App } from "./ui/App";
import "./ui/styles.css";

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  void navigator.serviceWorker.register("./sw.js");
}

const store = await openAppStore();

// Sync only when the build has a Supabase project (ADR-0003). Its code is
// loaded only then, so a build without one runs exactly as before.
const config = supabaseConfig();
let sync: SyncService | null = null;
if (config !== null) {
  const { createSyncService } = await import("./sync/service");
  sync = createSyncService(config, store.replica);
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App store={sync === null ? store : syncAfterWrites(store, sync)} sync={sync} />
  </StrictMode>,
);

/** `store`, syncing shortly after each of its writes. */
function syncAfterWrites(store: AppStore, sync: SyncService): AppStore {
  const after =
    <Args extends unknown[]>(write: (...args: Args) => Promise<void>) =>
    async (...args: Args) => {
      await write(...args);
      sync.afterWrite();
    };
  return {
    ...store,
    addLog: after(store.addLog),
    deleteLog: after(store.deleteLog),
    addPlan: after(store.addPlan),
    replaceCurrentPlan: after(store.replaceCurrentPlan),
    setDayStart: after(store.setDayStart),
    addPurchase: after(store.addPurchase),
    deletePurchase: after(store.deletePurchase),
    setCanPrice: after(store.setCanPrice),
    replaceAll: after(store.replaceAll),
  };
}
