import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
    plugins: [react()],
    server: {
        port: 5173,
        proxy: {
            "/api": {
                target: "http://localhost:5000",
                changeOrigin: true,
                // Longer timeout so slow backend starts don't immediately fail
                proxyTimeout: 10000,
                timeout: 10000,
                configure: (proxy) => {
                    // Retry up to 3 times on ECONNREFUSED / ECONNRESET
                    proxy.on("error", (err, req, res) => {
                        const retryable = ["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT"];
                        if (!retryable.includes(err.code)) return;

                        const attempts = (req._retryCount = (req._retryCount || 0) + 1);
                        if (attempts > 3) {
                            if (!res.headersSent) {
                                res.writeHead(503, { "Content-Type": "application/json" });
                                res.end(JSON.stringify({ error: "Backend unavailable — please start the server." }));
                            }
                            return;
                        }

                        // Wait 600 ms then retry
                        setTimeout(() => {
                            try { proxy.web(req, res, { target: "http://localhost:5000" }); }
                            catch { /* swallow */ }
                        }, 600);
                    });
                },
            },
        },
    },
});

