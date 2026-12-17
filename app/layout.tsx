

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "CASINO888",
  description: "ระบบจัดการบัญชี รายรับ รายจ่าย และยอดเงินคงเหลือ",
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
