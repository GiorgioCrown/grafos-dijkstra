import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";

import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "Grafos y Dijkstra",
  description: "Gestiona un grafo ponderado y calcula la ruta más corta.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${GeistSans.variable} ${GeistMono.variable} dark antialiased`}
    >
      <body>
        {children}
        <Toaster
          theme="dark"
          position="top-right"
          offset={{ top: 120, right: 16 }}
          mobileOffset={{ top: 190 }}
        />
      </body>
    </html>
  );
}
