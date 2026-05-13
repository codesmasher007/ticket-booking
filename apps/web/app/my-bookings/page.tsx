"use client";

import Link from "next/link";
import { useState } from "react";
import type { Booking } from "../../lib/api";

export default function MyBookingsPage() {
  const [email, setEmail] = useState("");
  const [query, setQuery] = useState("");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError("");
    setSearched(false);

    try {
      const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
      const res = await fetch(`${API}/bookings?eventId=all`);
      const summaryRes = await fetch(`${API}/analytics/summary`);
      if (!summaryRes.ok) throw new Error("API not available");

      const eventsRes = await fetch(`${API}/events`);
      const eventsJson = (await eventsRes.json()) as {
        data: Array<{ id: string; name: string }>;
      };

      const allBookings: (Booking & { eventName: string })[] = [];
      await Promise.all(
        eventsJson.data.map(async (ev) => {
          const bRes = await fetch(`${API}/bookings?eventId=${ev.id}`);
          const bJson = (await bRes.json()) as { data: Booking[] };
          bJson.data.forEach((b) => {
            if (b.userEmail.toLowerCase() === email.trim().toLowerCase()) {
              (
                allBookings as unknown as Array<Booking & { eventName: string }>
              ).push({
                ...b,
                eventName: ev.name,
              });
            }
          });
        }),
      );

      allBookings.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );

      setBookings(allBookings as unknown as Booking[]);
      setQuery(email.trim());
      setSearched(true);
    } catch {
      setError("Could not fetch bookings. Make sure the API is running.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">My Bookings</h1>
        <p className="page-subtitle">
          Enter your email to view all your bookings.
        </p>
      </div>

      <form onSubmit={handleSearch} className="search-box">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="your@email.com"
          className="search-input"
          required
          id="email-search"
        />
        <button type="submit" className="search-btn" disabled={loading}>
          {loading ? "Searching…" : "Find Bookings"}
        </button>
      </form>

      {error && (
        <div className="form-error" style={{ marginBottom: "24px" }}>
          {error}
        </div>
      )}

      {searched && bookings.length === 0 && (
        <div className="empty-state">
          <div className="empty-icon">🔍</div>
          <p className="empty-text">
            No bookings found for <strong>{query}</strong>.
          </p>
        </div>
      )}

      {bookings.length > 0 && (
        <div>
          <p
            style={{
              color: "var(--text-muted)",
              fontSize: "0.85rem",
              marginBottom: "16px",
            }}
          >
            {bookings.length} booking{bookings.length > 1 ? "s" : ""} found for{" "}
            {query}
          </p>
          <div className="bookings-list">
            {bookings.map((b) => {
              const bWithName = b as Booking & { eventName?: string };
              const price = parseFloat(b.pricePaid);
              const total = price * b.quantity;
              return (
                <div key={b.id} className="booking-card">
                  <div className="booking-info">
                    <div className="booking-event-name">
                      {bWithName.eventName ?? "Event"}
                    </div>
                    <div className="booking-meta">
                      Booked{" "}
                      {new Date(b.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}{" "}
                      · {b.quantity} ticket{b.quantity > 1 ? "s" : ""}
                    </div>
                  </div>
                  <div className="booking-price-block">
                    <div className="booking-price">
                      ₹{total.toLocaleString("en-IN")}
                    </div>
                    <div className="booking-qty">
                      ₹{price.toLocaleString("en-IN")} × {b.quantity}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {!searched && !loading && (
        <div className="empty-state">
          <div className="empty-icon">🎟</div>
          <p className="empty-text">
            Enter your email above to look up your bookings.
            <br />
            <Link
              href="/events"
              style={{
                color: "var(--accent-light)",
                marginTop: "12px",
                display: "inline-block",
              }}
            >
              Browse events →
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}
