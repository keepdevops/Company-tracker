import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { ThemeProvider } from "./lib/canvas-kit";
import App from "./HubApp";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </StrictMode>
);
