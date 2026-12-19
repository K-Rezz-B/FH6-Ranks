import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { DigestGate } from "@/components/digest-gate";
import { Header } from "@/components/header";

const sans = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: { default: "FH6 Ranks", template: "%s · FH6 Ranks" },
  description: "Nos records sur les PR Stunts de Forza Horizon 6, zone par zone",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-dvh">
        <Header />
        <main className="mx-auto w-full max-w-[1520px] px-4 pb-16 sm:px-8">{children}</main>
        <DigestGate />
      </body>
    </html>
  );
}
