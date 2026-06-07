import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Incident Management System",
  description: "SRE Incident Management Dashboard",
};

// RootLayout wraps every page. It's like a "shell" — the nav bar stays
// constant while {children} changes as you navigate between pages.
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-gray-50">
        {/* Navigation bar — always visible */}
        <nav className="bg-gray-900 text-white shadow">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-14">
              <div className="flex items-center gap-6">
                <Link href="/" className="text-lg font-bold tracking-tight">
                  IMS
                </Link>
                <Link href="/" className="text-sm text-gray-300 hover:text-white">
                  Incidents
                </Link>
                <Link href="/create" className="text-sm text-gray-300 hover:text-white">
                  New Incident
                </Link>
              </div>
            </div>
          </div>
        </nav>

        {/* Page content */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </body>
    </html>
  );
}
