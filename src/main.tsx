import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { openStorage } from "./storage/storage";
import { App } from "./ui/App";
import "./ui/styles.css";

const storage = await openStorage();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App storage={storage} />
  </StrictMode>,
);
