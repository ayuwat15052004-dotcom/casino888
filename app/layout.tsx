import type { Metadata } from "next";

const siteUrl = "https://casino8888-git-feature-cave-queen-slot-888-d722.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "CASINO888",
  description: "เข้าสู่ระบบสมาชิก CASINO888",
  openGraph: {
    type: "website",
    locale: "th_TH",
    siteName: "CASINO888",
    title: "CASINO888 • เข้าสู่ระบบสมาชิก",
    description: "เข้าสู่ระบบสมาชิก CASINO888",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "กระต่ายแสนซน • CASINO888" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "CASINO888 • เข้าสู่ระบบสมาชิก",
    description: "เข้าสู่ระบบสมาชิก CASINO888",
    images: ["/opengraph-image"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <body style={{ margin: 0, fontFamily: "Arial, sans-serif" }}>
        {children}
      </body>
    </html>
  );
}
