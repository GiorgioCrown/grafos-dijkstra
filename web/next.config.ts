import type { NextConfig } from "next";

/** Dirección del backend en Python (python app.py). */
const PYTHON_API_URL = process.env.PYTHON_API_URL ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  agentRules: false,
  devIndicators: false,
  // El navegador llama a /api y Next lo reenvía al backend en Python.
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${PYTHON_API_URL}/api/:path*` },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
