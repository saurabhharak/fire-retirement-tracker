import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/globals.css";

// Warm up Render container while bundle and auth session initialize.
if (typeof fetch === "function") {
  fetch(`${import.meta.env.VITE_API_URL ?? ""}/api/health`, { mode: "cors" }).catch(() => {});
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
