"use server";

import { redirect } from "next/navigation";
import { createBooking } from "../../lib/api";

export async function bookTickets(
  _prevState: { error: string },
  formData: FormData
): Promise<{ error: string }> {
  const eventId = formData.get("eventId") as string;
  const userEmail = formData.get("userEmail") as string;
  const quantity = parseInt(formData.get("quantity") as string, 10);

  if (!eventId || !userEmail || !quantity) {
    return { error: "All fields are required" };
  }

  const result = await createBooking({ eventId, userEmail, quantity });

  if (!result.success) {
    return { error: result.error };
  }

  redirect(
    `/bookings/success?bookingId=${result.data.id}&eventId=${eventId}&quantity=${quantity}&pricePaid=${result.data.pricePaid}&email=${encodeURIComponent(userEmail)}`
  );
}
