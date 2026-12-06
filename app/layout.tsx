import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vishva — Infinite",
  description: "A particle universe made for Vishva."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
