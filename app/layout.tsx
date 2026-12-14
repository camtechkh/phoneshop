import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ប្រព័ន្ធគ្រប់គ្រងហាងលក់ទូរស័ព្ទ',
  description: 'Phone Shop Management System',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="km">
      <body>{children}</body>
    </html>
  );
}
