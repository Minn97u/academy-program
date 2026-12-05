import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/features/shell/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Academy Program",
  description: "학원 선생님을 위한 정규반·학생·시험·출결 관리",
  icons: {
    icon: [16, 32, 48].map((size) => ({
      url: `/math-brand/favicons/favicon-${size}.png`,
      sizes: `${size}x${size}`,
      type: "image/png",
    })),
    apple: { url: "/math-brand/app-icons/app-icon-180.png", sizes: "180x180", type: "image/png" },
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <AppShell>
          <Suspense fallback={null}>{children}</Suspense>
        </AppShell>
      </body>
    </html>
  );
}
