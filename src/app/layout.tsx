import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady — Evidence-backed scope assurance by Code Armour",
  description: "Turn vague client requests into evidence-backed briefs with ScopeGuard, Build Readiness Radar, Secure Intake Shield and human-reviewed client decisions.",
  applicationName: "BriefReady",
  authors: [{ name: "Team Code Armour" }],
  creator: "Team Code Armour",
  publisher: "Team Code Armour",
  category: "productivity",
  icons: { icon: "/favicon.svg" },
  keywords: ["project brief", "requirements analysis", "freelancers", "scope clarification", "AI", "evidence traceability", "scope integrity", "secure AI intake", "technical readiness", "requirements traceability"],
  robots: { index: false, follow: false }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0A0E13"
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  );
}
