import type { Metadata } from "next";
import { Be_Vietnam_Pro, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";

// D21: Be Vietnam Pro cho toàn bộ chữ trong app; Bricolage chỉ cho logo.
const sans = Be_Vietnam_Pro({
  variable: "--font-be-vietnam",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

const display = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin", "vietnamese"],
  weight: ["700"],
});

export const metadata: Metadata = {
  title: "PostPilot",
  description: "Công cụ điều phối nội dung đa kênh: chuyển thể, duyệt, lên lịch, đăng.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      // Grammarly và một số extension chèn thuộc tính vào <html>/<body> trước khi
      // hydrate (vd. data-gr-ext-installed). Chỉ bỏ qua đúng tầng thuộc tính này.
      suppressHydrationWarning
      className={`${sans.variable} ${display.variable} h-full antialiased`}
    >
      <body suppressHydrationWarning className="min-h-full flex flex-col">
        {children}
      </body>
    </html>
  );
}
