import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Booking Confirmed — TicketFlow",
};

export default async function BookingSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ bookingId?: string; eventId?: string; quantity?: string; pricePaid?: string; email?: string }>;
}) {
  const params = await searchParams;
  const { bookingId, quantity, pricePaid, email } = params;

  const qty = Number(quantity ?? 1);
  const price = parseFloat(pricePaid ?? "0");
  const total = (price * qty).toFixed(2);

  return (
    <div className="success-container">
      <div className="success-icon">✓</div>

      <h1 className="success-title">You&apos;re booked!</h1>
      <p className="success-subtitle">
        Your tickets have been confirmed. A summary is shown below.
      </p>

      <div className="booking-receipt">
        {bookingId && (
          <div className="receipt-row">
            <span className="receipt-key">Booking ID</span>
            <span className="receipt-val" style={{ fontFamily: "var(--font-geist-mono)", fontSize: "0.8rem" }}>
              {bookingId.slice(0, 8)}…
            </span>
          </div>
        )}
        {email && (
          <div className="receipt-row">
            <span className="receipt-key">Email</span>
            <span className="receipt-val">{decodeURIComponent(email)}</span>
          </div>
        )}
        <div className="receipt-row">
          <span className="receipt-key">Tickets</span>
          <span className="receipt-val">{qty}</span>
        </div>
        <div className="receipt-row">
          <span className="receipt-key">Price per ticket</span>
          <span className="receipt-val">₹{price.toLocaleString("en-IN")}</span>
        </div>
        <div className="receipt-row">
          <span className="receipt-key">Total paid</span>
          <span className="receipt-val highlight">₹{Number(total).toLocaleString("en-IN")}</span>
        </div>
      </div>

      <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
        <Link href="/events" className="btn-outline">← Browse more events</Link>
        <Link href="/my-bookings" className="btn-outline">My bookings →</Link>
      </div>
    </div>
  );
}
