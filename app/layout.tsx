import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Aditi — Infinite",
  description: "A particle universe made for Aditi."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
