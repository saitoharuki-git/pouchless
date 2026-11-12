import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { openLogStore } from "./storage/storage";
import { App } from "./ui/App";
import "./ui/styles.css";

const store = await openLogStore();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
);
