import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import '@/app/globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'SentinelPay — AI-Powered UPI Security',
  description: 'AI-Powered Pre-Settlement Fraud Detection & Zero Double-Charge UPI Platform',
  viewport: 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no',
  themeColor: '#0F172A',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} antialiased`}>
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="SentinelPay" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </head>
      <body className="bg-desktop-bg min-h-screen">
        {children}
      </body>
    </html>
  );
}