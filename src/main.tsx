import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { openAppStore } from "./storage/storage";
import { App } from "./ui/App";
import "./ui/styles.css";

// Ask the browser not to evict the Logs under storage pressure (ADR-0002).
// iOS may decline; the export in a later ticket is the backstop.
void navigator.storage?.persist?.();

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  void navigator.serviceWorker.register("./sw.js");
}

const store = await openAppStore();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
);
