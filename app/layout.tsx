import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { ToastHost } from "@/components/toast";
import { BRAND } from "@/lib/brand";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: `${BRAND.name} ${BRAND.product}`, template: `%s | ${BRAND.name} ${BRAND.product}` },
  description: "Lead qualification across WhatsApp, email, LinkedIn and Indeed.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable} antialiased`}>
      <body>
        {children}
        <ToastHost />
      </body>
    </html>
  );
}
