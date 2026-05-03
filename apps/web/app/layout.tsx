import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  title: "TicketFlow — Dynamic Event Ticketing",
  description:
    "Book tickets for the best events with real-time dynamic pricing. Powered by intelligent demand, time, and inventory signals.",
  keywords: ["ticketing", "events", "dynamic pricing", "concerts", "conferences"],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        <nav className="nav">
          <div className="nav-inner">
            <a href="/events" className="nav-brand">
              <span className="nav-logo">⚡</span>
              TicketFlow
            </a>
            <div className="nav-links">
              <a href="/events" className="nav-link">Events</a>
              <a href="/my-bookings" className="nav-link">My Bookings</a>
            </div>
          </div>
        </nav>
        <main className="main-content">{children}</main>
        <footer className="footer">
          <p>© 2026 TicketFlow · Dynamic pricing powered by real-time demand signals</p>
        </footer>
      </body>
    </html>
  );
}
