import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fetchEvent } from "../../../lib/api";
import BookingForm from "./BookingForm";

export const revalidate = 30;

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtPct(adj: number, weight: number) {
  const pct = (adj * weight * 100).toFixed(0);
  return adj > 0 ? `+${pct}%` : "No adjustment";
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  try {
    const { id } = await params;
    const event = await fetchEvent(id);
    return {
      title: `${event.name} — TicketFlow`,
      description: event.description ?? undefined,
    };
  } catch {
    return { title: "Event — TicketFlow" };
  }
}

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let event;
  try {
    event = await fetchEvent(id);
  } catch {
    notFound();
  }

  const bd = event.priceBreakdown;
  const availablePct = (
    (event.availableTickets / event.totalTickets) *
    100
  ).toFixed(0);
  const isLow = event.availableTickets / event.totalTickets < 0.2;

  return (
    <div className="event-detail">
      <Link href="/events" className="back-link">
        ← Back to Events
      </Link>

      <div className="detail-hero">
        <h1 className="detail-title">{event.name}</h1>
        <div className="detail-meta">
          <span className="detail-meta-chip">📅 {formatDate(event.date)}</span>
          <span className="detail-meta-chip">📍 {event.venue}</span>
          <span className="detail-meta-chip">
            🎟 {event.totalTickets.toLocaleString()} total tickets
          </span>
        </div>
        {event.description && (
          <p className="detail-description">{event.description}</p>
        )}
      </div>

      <div className="panels-row">
        <div className="panel">
          <p className="panel-title">Live Price Breakdown</p>
          <div className="price-display">
            <div className="price-big">
              ₹{bd.currentPrice.toLocaleString("en-IN")}
            </div>
            <div className="price-from">per ticket</div>
          </div>

          <div className="breakdown-rows">
            <div className="breakdown-row">
              <span className="breakdown-label">Base price</span>
              <span className="breakdown-val">
                ₹{bd.basePrice.toLocaleString("en-IN")}
              </span>
            </div>
            <div className="breakdown-row">
              <span className="breakdown-label">⏱ Time adjustment</span>
              <span
                className={`breakdown-val ${bd.timeAdjustment > 0 ? "positive" : "zero"}`}
              >
                {fmtPct(bd.timeAdjustment, event.pricingRules.timeWeight)}
              </span>
            </div>
            <div className="breakdown-row">
              <span className="breakdown-label">📈 Demand adjustment</span>
              <span
                className={`breakdown-val ${bd.demandAdjustment > 0 ? "positive" : "zero"}`}
              >
                {fmtPct(bd.demandAdjustment, event.pricingRules.demandWeight)}
              </span>
            </div>
            <div className="breakdown-row">
              <span className="breakdown-label">🎟 Inventory adjustment</span>
              <span
                className={`breakdown-val ${bd.inventoryAdjustment > 0 ? "positive" : "zero"}`}
              >
                {fmtPct(
                  bd.inventoryAdjustment,
                  event.pricingRules.inventoryWeight,
                )}
              </span>
            </div>
            <div className="breakdown-row">
              <span className="breakdown-label">Floor / Ceiling</span>
              <span className="breakdown-val zero">
                ₹{bd.floorPrice.toLocaleString()} / ₹
                {bd.ceilingPrice.toLocaleString()}
              </span>
            </div>
            <div className="breakdown-row">
              <span className="breakdown-label">Current price</span>
              <span className="breakdown-val final">
                ₹{bd.currentPrice.toLocaleString("en-IN")}
              </span>
            </div>
          </div>

          <div style={{ marginTop: "24px" }}>
            <div className="inventory-label">
              <span>Tickets remaining</span>
              <span>
                {event.availableTickets} / {event.totalTickets}
              </span>
            </div>
            <div className="inventory-bar">
              <div
                className={`inventory-fill${isLow ? " low" : ""}`}
                style={{ width: `${availablePct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="panel">
          <p className="panel-title">Book Tickets</p>
          {event.availableTickets === 0 ? (
            <div className="empty-state" style={{ padding: "40px 0" }}>
              <div className="empty-icon">😔</div>
              <p className="empty-text">This event is sold out.</p>
            </div>
          ) : (
            <BookingForm
              eventId={event.id}
              currentPrice={bd.currentPrice}
              availableTickets={event.availableTickets}
            />
          )}
        </div>
      </div>
    </div>
  );
}
