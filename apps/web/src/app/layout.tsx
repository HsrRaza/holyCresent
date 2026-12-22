import type { Metadata } from "next";
import "@fontsource-variable/inter/index.css";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "Holy Crescent English School | Academic Platform",
  description:
    "Academic Management & Learning Platform for Holy Crescent English School, Ramanagara (CBSE Affiliation No. 831083)",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
