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
    images: [{ url: "/casino888-share.jpg", width: 320, height: 168, alt: "คาสิโน 888" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "CASINO888 • เข้าสู่ระบบสมาชิก",
    description: "เข้าสู่ระบบสมาชิก CASINO888",
    images: ["/casino888-share.jpg"],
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
