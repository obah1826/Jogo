import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Geist_Mono } from "next/font/google";
import { PartyProvider } from "@/components/party/PartyProvider";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Jogo — Minijuegos Party Local",
  description:
    "Plataforma minimalista de minijuegos Pass & Play para jugar en grupo: Torneos, Draft de Ligas por turnos y más.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${plusJakartaSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-[#09090B] selection:bg-blue-100 selection:text-blue-900">
        <PartyProvider>{children}</PartyProvider>
      </body>
    </html>
  );
}
