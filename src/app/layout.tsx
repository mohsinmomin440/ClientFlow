import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ThemeProvider } from "@/components/shared/theme-provider";
import { Toaster } from "sonner";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ClientFlow — Manage Leads. Build Relationships. Close Deals.",
  description:
    "Production-ready multi-tenant SaaS CRM platform for leads, customers, sales pipelines, follow-ups, and revenue analytics.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={inter.variable}>
      <body className="min-h-screen font-sans antialiased clientflow-backdrop text-foreground">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <Toaster
            position="top-right"
            richColors
            toastOptions={{
              className:
                "rounded-2xl border border-white/20 shadow-xl backdrop-blur-md",
            }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
