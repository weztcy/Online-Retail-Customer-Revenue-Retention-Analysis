import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: "Online Retail Customer & Revenue Retention Analysis",
  description:
    "Executive dashboard untuk analisis Net Revenue, retensi kohort pelanggan, segmentasi RFM, dan kebocoran pembatalan.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="dark">
      <body className={`${inter.className} bg-[#090D16] text-slate-100 antialiased`}>
        {children}
      </body>
    </html>
  );
}
