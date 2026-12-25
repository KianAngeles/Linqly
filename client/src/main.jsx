import React from "react";
import ReactDOM from "react-dom/client";
import { initializeTheme } from "./shared/ui/theme";
import App from "./App";
import { AuthProvider } from "./store/AuthContext";
import { CallProvider } from "./features/calls/store/CallContext.jsx";

import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap/dist/js/bootstrap.bundle.min.js";
import "mapbox-gl/dist/mapbox-gl.css";

initializeTheme();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthProvider>
      <CallProvider>
        <App />
      </CallProvider>
    </AuthProvider>
  </React.StrictMode>
);
