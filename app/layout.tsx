import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HASTKALA | Handmade in India",
  description: "Discover handmade treasures from India's artisan communities."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
