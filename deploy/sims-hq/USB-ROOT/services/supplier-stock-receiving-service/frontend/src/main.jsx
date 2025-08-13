import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import queryClient from "./app/queryClient";
import Routes from "./app/routes";
import { Toaster } from "sonner";
import "./assets/index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <Routes />
      <Toaster richColors position="top-right" />
    </QueryClientProvider>
  </React.StrictMode>
);
