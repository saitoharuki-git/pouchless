import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { openAppStore } from "./storage/storage";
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
  store.onWrite(sync.afterWrite);
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App store={store} sync={sync} />
  </StrictMode>,
);
