import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./app/app";
import "./tailwind.css";
import "./shared/ui/workspace.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
