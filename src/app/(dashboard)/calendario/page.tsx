import { Suspense } from "react";
import { requireProfile } from "@/lib/auth";
import { isCalendarConnected } from "@/lib/google/calendar";
import { CalendarioClient } from "./calendario-client";

export default async function CalendarioPage() {
  const { profile } = await requireProfile();
  const connected = await isCalendarConnected();

  // Los eventos se piden desde el navegador según el mes visible (así respeta la hora local).
  return (
    <Suspense>
      <CalendarioClient isAdmin={profile.role === "admin"} connected={connected} />
    </Suspense>
  );
}
