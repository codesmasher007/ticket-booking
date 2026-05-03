import { fetchEvents } from "../../lib/api";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Events — TicketFlow",
  description: "Browse all upcoming events with live dynamic pricing.",
};

export const revalidate = 30;

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getAvailabilityClass(available: number, total: number) {
  const pct = available / total;
  if (available === 0) return { cls: "avail-sold", label: "Sold Out" };
  if (pct < 0.1) return { cls: "avail-low", label: `${available} left!` };
  if (pct < 0.3) return { cls: "avail-medium", label: `${available} remaining` };
  return { cls: "avail-high", label: `${available} available` };
}

export default async function EventsPage() {
  let events;
  try {
    events = await fetchEvents();
  } catch {
    return (
      <div>
        <div className="page-header">
          <h1 className="page-title">Upcoming Events</h1>
        </div>
        <div className="empty-state">
          <div className="empty-icon">⚠️</div>
          <p className="empty-text">
            Could not connect to the API. Make sure the API server is running on port 3001.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Upcoming Events</h1>
        <p className="page-subtitle">
          Prices adjust in real-time based on demand, time until event, and remaining inventory.
        </p>
      </div>

      {events.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🎭</div>
          <p className="empty-text">No events yet. Seed the database to get started.</p>
        </div>
      ) : (
        <div className="events-grid">
          {events.map((event) => {
            const { cls, label } = getAvailabilityClass(event.availableTickets, event.totalTickets);
            const priceChanged = event.currentPrice !== event.basePrice;
            return (
              <Link key={event.id} href={`/events/${event.id}`} style={{ display: "contents" }}>
                <article className="event-card">
                  <div className="event-card-header">
                    <h2 className="event-name">{event.name}</h2>
                    {priceChanged && (
                      <span className="tag tag-accent">Dynamic</span>
                    )}
                  </div>

                  <div className="event-meta">
                    <div className="event-meta-item">
                      <span className="event-meta-icon">📅</span>
                      {formatDate(event.date)}
                    </div>
                    <div className="event-meta-item">
                      <span className="event-meta-icon">📍</span>
                      {event.venue}
                    </div>
                  </div>

                  <div className="event-card-footer">
                    <div className="price-block">
                      <div className="price-current">
                        ₹{event.currentPrice.toLocaleString("en-IN")}
                      </div>
                      {priceChanged && (
                        <div className="price-base">
                          Base ₹{event.basePrice.toLocaleString("en-IN")}
                        </div>
                      )}
                    </div>
                    <span className={`availability-badge ${cls}`}>{label}</span>
                  </div>
                </article>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
