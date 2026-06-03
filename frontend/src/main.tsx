import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "@privy-io/wagmi";
import { PrivyProvider } from "@privy-io/react-auth";
import { wagmiConfig } from "./lib/wagmi";
import { privyConfig } from "./config/privy";
import App from "./App";
import "./index.css";

const queryClient = new QueryClient();
const privyAppId = import.meta.env.VITE_PRIVY_APP_ID?.trim();

if (!privyAppId) {
  throw new Error("Missing VITE_PRIVY_APP_ID environment variable. Create a .env file with VITE_PRIVY_APP_ID=your-privy-app-id");
}

function ErrorFallback({ error }: { error: Error }) {
  return (
    <div style={{ padding: 40, color: "red" }}>
      <h2>应用崩溃</h2>
      <pre style={{ whiteSpace: "pre-wrap", fontSize: 13 }}>
        {error.message}
        {"\n\n"}
        {error.stack}
      </pre>
    </div>
  );
}

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  state = { error: null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return <ErrorFallback error={this.state.error} />;
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <React.StrictMode>
      <PrivyProvider appId={privyAppId} config={privyConfig}>
        <QueryClientProvider client={queryClient}>
          <WagmiProvider config={wagmiConfig}>
            <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <App />
            </BrowserRouter>
          </WagmiProvider>
        </QueryClientProvider>
      </PrivyProvider>
    </React.StrictMode>
  </ErrorBoundary>
);