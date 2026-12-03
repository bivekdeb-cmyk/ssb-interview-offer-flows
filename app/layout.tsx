import type { Metadata } from "next";
import "./globals.css";
import "./css/portal.css";
import "./css/ticket.css";
import "./css/info.css";
import "./css/ssat.css";
import "./css/fee.css";
import "./css/academic.css";
import "./css/extra.css";
import { StoreProvider } from "@/lib/store";
import { Shell } from "@/components/shell";

export const metadata: Metadata = {
  title: "SSB · UG admissions v2",
  description: "Interactive prototype of the SSB UG (BBA) applicant dashboard and application flow.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body>
        <StoreProvider>
          <Shell>{children}</Shell>
        </StoreProvider>
      </body>
    </html>
  );
}
