import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { brand } from "@/config/brand";
import { LanguageProvider } from "@/i18n/LanguageProvider";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: { default: `${brand.name} | Smart OPD Booking`, template: `%s | ${brand.name}` },
  description: "Book OPD appointments and track digital tokens in real time.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} h-full w-full antialiased`}
    >
      <body className="flex min-h-full w-full min-w-0 flex-col" suppressHydrationWarning>
        <LanguageProvider>
          <Header />
          <main className="min-w-0 w-full max-w-full flex-1 pt-[70px]">{children}</main>
          <Footer />
        </LanguageProvider>
      </body>
    </html>
  );
}
