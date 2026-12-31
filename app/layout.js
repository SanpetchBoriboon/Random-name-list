import { Sarabun } from "next/font/google";
import "./globals.css";

const sarabun = Sarabun({ subsets: ["thai", "latin"], weight: ["400", "500", "700"] });

export const metadata = { title: "วงล้อสุ่มรายชื่อ" };

export default function RootLayout({ children }) {
    return (
        <html lang="th">
            <body className={sarabun.className}>{children}</body>
        </html>
    );
}
