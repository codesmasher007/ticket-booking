"use client";

import { useActionState, useEffect, useState } from "react";
import { bookTickets } from "../../actions/booking";

interface BookingFormProps {
  eventId: string;
  currentPrice: number;
  availableTickets: number;
}

const initialState = { error: "" };

export default function BookingForm({
  eventId,
  currentPrice,
  availableTickets,
}: BookingFormProps) {
  const [state, formAction, isPending] = useActionState<
    { error: string },
    FormData
  >(bookTickets, initialState);

  const [quantity, setQuantity] = useState(1);
  const [livePrice, setLivePrice] = useState(currentPrice);

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001"}/events/${eventId}`,
        );
        if (res.ok) {
          const json = (await res.json()) as {
            data: { priceBreakdown: { currentPrice: number } };
          };
          setLivePrice(json.data.priceBreakdown.currentPrice);
        }
      } catch {
        return;
      }
    }, 30_000);
    return () => clearInterval(interval);
  }, [eventId]);

  const total = (livePrice * quantity).toFixed(2);
  const maxQty = Math.min(availableTickets, 10);

  return (
    <form action={formAction} className="booking-form">
      <input type="hidden" name="eventId" value={eventId} />

      <div className="form-group">
        <label className="form-label" htmlFor="userEmail">
          Your Email
        </label>
        <input
          id="userEmail"
          name="userEmail"
          type="email"
          required
          placeholder="you@example.com"
          className="form-input"
          autoComplete="email"
        />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="quantity">
          Quantity
        </label>
        <select
          id="quantity"
          name="quantity"
          className="form-select"
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
        >
          {Array.from({ length: maxQty }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n} ticket{n > 1 ? "s" : ""}
            </option>
          ))}
        </select>
      </div>

      <div
        style={{
          padding: "16px",
          background: "rgba(124,111,255,0.08)",
          border: "1px solid rgba(124,111,255,0.2)",
          borderRadius: "10px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <div
            style={{
              fontSize: "0.75rem",
              color: "var(--text-muted)",
              marginBottom: "4px",
            }}
          >
            {quantity} × ₹{livePrice.toLocaleString("en-IN")}
          </div>
          <div
            style={{
              fontSize: "1.4rem",
              fontWeight: 800,
              color: "var(--accent-light)",
              letterSpacing: "-0.03em",
            }}
          >
            ₹{Number(total).toLocaleString("en-IN")}
          </div>
        </div>
        <div
          style={{
            fontSize: "0.75rem",
            color: "var(--text-muted)",
            textAlign: "right",
          }}
        >
          Total
          <br />
          incl. all charges
        </div>
      </div>

      {state?.error && (
        <div className="form-error" role="alert">
          {state.error}
        </div>
      )}

      <button type="submit" className="btn btn-primary" disabled={isPending}>
        {isPending
          ? "Processing…"
          : `Book ${quantity} Ticket${quantity > 1 ? "s" : ""}`}
      </button>

      <p className="price-note">
        🔄 Price refreshes every 30 seconds · Final price locked at checkout
      </p>
    </form>
  );
}
