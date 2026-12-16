import type { components } from "@/api/openapi.gen";

export type ParentLabels = Record<"alex" | "jordan", string>;
export const parentNames: ParentLabels = { alex: "Alex", jordan: "Jordan" };
export function careInstantLabel(value: string, timezone: string) {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: timezone,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
}

export function calendarActorLabel(value: string) {
 return value === "alex" ? "Alex" : value === "jordan" ? "Jordan" : "Workspace member";
}

export function calendarDateLabel(date: string) {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00Z`));
}

export const exportStateLabels: Record<
  components["schemas"]["CalendarExport"]["state"],
  string
> = {
  pending: "Google Calendar sync pending",
  leased: "Google Calendar sync pending",
  done: "Google Calendar accepted this event",
  attention: "Google Calendar sync needs review",
  failed: "Google Calendar sync needs review",
  skipped: "Calendar export stopped",
};

export const invitationStateLabels: Record<
  components["schemas"]["EventInvitation"]["state"],
  string
> = {
  pending: "Awaiting invitation response",
  accepted: "Invitation accepted",
  declined: "Invitation declined",
  expired: "Invitation expired",
};

export function participantLabel(
  participant: components["schemas"]["EventInput"]["participant"],
  parents: ParentLabels = parentNames,
) {
  if (participant === "child") return "Child with school or carer";
  if (participant === "both") return `${parents.alex} and ${parents.jordan}`;
  return parents[participant];
}

export const travelScopes = {
  within_state: "Within state",
  interstate: "Interstate",
  overseas: "Overseas",
};
