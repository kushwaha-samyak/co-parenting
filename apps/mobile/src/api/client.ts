import {
  getAccessToken,
  getActiveGroup,
  getAccountVersion,
  hosted,
  invalidateAccessToken,
} from "@/features/auth/session";
import { connection } from "@/features/auth/runtime";
import type { components } from "./openapi.gen";
import { admitRequest } from "./admission";

type Schemas = components["schemas"];
export type LocalParent = "alex" | "jordan";
const baseURL = connection.baseURL;

export class APIError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  const requestAccount = getAccountVersion();
  const requestGroup = getActiveGroup();
  const scopeChanged = () =>
    getAccountVersion() !== requestAccount || getActiveGroup() !== requestGroup;
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (init.signal?.aborted) controller.abort();
  init.signal?.addEventListener("abort", abort);
  const timer = setTimeout(abort, 10000);
  let release: (() => void) | undefined;
  try {
    const admission = admitRequest(controller.signal);
    release = typeof admission === "function" ? admission : await admission;
    if (hosted && scopeChanged())
      throw new Error("Account changed. Retry from your current account.");
    const headers = new Headers(init.headers);
    let accessToken: string | undefined;
    if (hosted) {
      const group = getActiveGroup();
      if (group && !headers.has("X-Group-ID")) headers.set("X-Group-ID", group);
      headers.delete("X-Local-Parent");
      accessToken = await getAccessToken();
      if (scopeChanged())
        throw new Error("Account changed. Retry from your current account.");
      headers.set("Authorization", `Bearer ${accessToken}`);
    }
    const fetchResponse = async () => {
      try {
        return await fetch(baseURL + path, {
          ...init,
          headers,
          signal: controller.signal,
        });
      } catch {
        if (controller.signal.aborted)
          throw new Error(
            "The request was cancelled or timed out. Retry the same action.",
          );
        throw new Error(
          "This request could not be confirmed. Check your connection and retry the same action.",
        );
      }
    };
    let response = await fetchResponse();
    if (hosted && scopeChanged())
      throw new Error("Account changed. Retry from your current account.");
    if (accessToken && response.status === 401) {
      const renewed = await getAccessToken(accessToken);
      if (scopeChanged())
        throw new Error("Account changed. Retry from your current account.");
      headers.set("Authorization", `Bearer ${renewed}`);
      response = await fetchResponse();
      if (response.status === 401) await invalidateAccessToken(renewed);
    }
    if (hosted && scopeChanged())
      throw new Error("Account changed. Retry from your current account.");
    const decodeResponse = async () => {
      try {
        return await response.json();
      } catch {
        throw new Error(
          "The server response could not be confirmed. Retry the same action.",
        );
      }
    };
    if (!response.ok) {
      const error = (await decodeResponse()) as Schemas["Error"];
      if (hosted && scopeChanged())
        throw new Error("Account changed. Retry from your current account.");
      throw new APIError(error.message, response.status, error.code);
    }
    if (response.status === 204) return undefined as T;
    const result = (await decodeResponse()) as T;
    if (hosted && scopeChanged())
      throw new Error("Account changed. Retry from your current account.");
    return result;
  } finally {
    release?.();
    clearTimeout(timer);
    init.signal?.removeEventListener("abort", abort);
  }
}

export function checkDraft(input: Schemas["CheckInput"], signal: AbortSignal) {
  return request<Schemas["CheckResult"]>("/api/v1/message-checks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal,
  });
}

export function listMessages(parent: LocalParent, signal: AbortSignal) {
  return request<Schemas["Message"][]>("/api/v1/messages", {
    headers: { "X-Local-Parent": parent },
    signal,
  });
}

export async function sendMessage(
  parent: LocalParent,
  draft: Schemas["Draft"],
  commandId: string,
) {
  try {
    return await request<Schemas["Message"]>("/api/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Local-Parent": parent,
        "Idempotency-Key": commandId,
      },
      body: JSON.stringify(draft),
    });
  } catch (error) {
    if (error instanceof APIError) throw error;
    throw new Error("Connection interrupted. Retry the same message.");
  }
}

export function listDocuments(parent: LocalParent, signal: AbortSignal) {
  return request<Schemas["DocumentLibrary"]>("/api/v1/documents", {
    headers: { "X-Local-Parent": parent },
    signal,
  });
}
export function saveDocument(
  parent: LocalParent,
  input: Schemas["DocumentInput"],
  commandId: string,
) {
  return request<Schemas["DocumentResult"]>("/api/v1/documents", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Local-Parent": parent,
      "Idempotency-Key": commandId,
    },
    body: JSON.stringify(input),
  });
}
export function applyDocument(
  parent: LocalParent,
  id: string,
  input: Schemas["ApplyDocumentInput"],
  commandId: string,
) {
  return request<Schemas["DocumentResult"]>(
    `/api/v1/documents/${encodeURIComponent(id)}/apply`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Local-Parent": parent,
        "Idempotency-Key": commandId,
      },
      body: JSON.stringify(input),
    },
  );
}
export function getCareMonth(
  parent: LocalParent,
  month: string,
  signal: AbortSignal,
) {
  return request<Schemas["CareMonth"]>(
    `/api/v1/care-calendar?month=${encodeURIComponent(month)}`,
    {
      headers: { "X-Local-Parent": parent },
      signal,
    },
  );
}

export function currentSession(signal: AbortSignal) {
  return request<Schemas["Session"]>("/api/v1/session", {
    headers: { "X-Local-Parent": "alex" },
    signal,
  });
}

export function listGroups(signal?: AbortSignal) {
  return request<Schemas["Group"][]>("/api/v1/groups", { signal });
}
export function createGroup(name: string, commandId: string) {
  return request<Schemas["Group"]>("/api/v1/groups", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": commandId,
    },
    body: JSON.stringify({ name }),
  });
}
export function createFamilySetup(name: string, commandId: string) {
  return request<Schemas["Group"]>("/api/v1/families", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": commandId,
    },
    body: JSON.stringify({ name }),
  });
}
export function listGroupMembers(groupId: string, signal?: AbortSignal) {
  return request<Schemas["User"][]>(
    `/api/v1/groups/${encodeURIComponent(groupId)}/members`,
    { signal },
  );
}
export function inviteMember(
  groupId: string,
  email: string,
  commandId: string,
) {
  return request<Schemas["Invitation"]>(
    `/api/v1/groups/${encodeURIComponent(groupId)}/invitations`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": commandId,
      },
      body: JSON.stringify({ email }),
    },
  );
}
export function searchParents(query: string, signal?: AbortSignal) {
  return request<Schemas["ParentMatch"][]>(
    `/api/v1/parents?q=${encodeURIComponent(query)}`,
    { signal },
  );
}
export function inviteParent(
  groupId: string,
  input: Schemas["InvitationInput"],
  commandId: string,
) {
  return request<Schemas["Invitation"]>(
    `/api/v1/groups/${encodeURIComponent(groupId)}/invitations`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": commandId,
      },
      body: JSON.stringify(input),
    },
  );
}
export function listInvitations(signal?: AbortSignal) {
  return request<Schemas["Invitation"][]>("/api/v1/invitations", { signal });
}
export function acceptInvitation(id: string) {
  return request<Schemas["Group"]>(
    `/api/v1/invitations/${encodeURIComponent(id)}/accept`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmed: true }),
    },
  );
}
export function removeMember(groupId: string, userId: string) {
  return request<void>(
    `/api/v1/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(userId)}`,
    { method: "DELETE" },
  );
}
export type GalleryQuery = {
  familyId?: string;
  scope?: "personal";
  cursor?: string;
  sort?: "date" | "name" | "size" | "kind";
  order?: "asc" | "desc";
  kind?: "all" | "image" | "document";
  q?: string;
};
export function listFiles(
  groupId: string,
  query: GalleryQuery,
  signal?: AbortSignal,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query))
    if (value) params.set(key, value);
  const text = params.toString();
  return request<Schemas["FilePage"]>(
    `/api/v1/files${text ? `?${text}` : ""}`,
    { headers: { "X-Group-ID": groupId }, signal },
  );
}
export function prepareUpload(
  groupId: string,
  input: Schemas["FileInput"],
  commandId: string,
) {
  return request<Schemas["FileUpload"]>("/api/v1/files/uploads", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Group-ID": groupId,
      "Idempotency-Key": commandId,
    },
    body: JSON.stringify(input),
  });
}
export function retryUpload(groupId: string, id: string) {
  return request<Schemas["FileUpload"]>(
    `/api/v1/files/${encodeURIComponent(id)}/retry`,
    { method: "POST", headers: { "X-Group-ID": groupId } },
  );
}
export function completeUpload(groupId: string, id: string) {
  return request<Schemas["FileRecord"]>(
    `/api/v1/files/${encodeURIComponent(id)}/complete`,
    { method: "POST", headers: { "X-Group-ID": groupId } },
  );
}
export function fileDownload(
  groupId: string,
  id: string,
  disposition: "inline" | "attachment" = "attachment",
) {
  return request<Schemas["FileLink"]>(
    `/api/v1/files/${encodeURIComponent(id)}/download?disposition=${disposition}`,
    { method: "POST", headers: { "X-Group-ID": groupId } },
  );
}

export function listEvents(
  parent: LocalParent,
  month: string,
  signal: AbortSignal,
) {
  return request<Schemas["CalendarEvent"][]>(
    `/api/v1/events?month=${encodeURIComponent(month)}`,
    { headers: { "X-Local-Parent": parent }, signal },
  );
}
export function listEventAttachments(eventId: string, signal: AbortSignal) {
  return request<Schemas["FileRecord"][]>(
    `/api/v1/events/${encodeURIComponent(eventId)}/attachments`,
    { signal },
  );
}
export function attachEventFile(eventId: string, fileId: string) {
  return request<Schemas["FileRecord"]>(
    `/api/v1/events/${encodeURIComponent(eventId)}/attachments`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileId }),
    },
  );
}
export function listTravelRegions(country: string, signal: AbortSignal) {
  return request<Schemas["TravelRegions"]>(
    `/api/v1/travel-regions?country=${encodeURIComponent(country)}`,
    { headers: { "X-Local-Parent": "alex" }, signal },
  );
}
export function listTravelCities(
  country: string,
  region: string,
  signal: AbortSignal,
) {
  return request<Schemas["TravelCities"]>(
    `/api/v1/travel-cities?country=${encodeURIComponent(country)}&region=${encodeURIComponent(region)}`,
    { headers: { "X-Local-Parent": "alex" }, signal },
  );
}
export function checkEvent(
  parent: LocalParent,
  input: Schemas["EventInput"],
  signal: AbortSignal,
) {
  return request<Schemas["EventReview"]>("/api/v1/event-checks", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Local-Parent": parent },
    body: JSON.stringify(input),
    signal,
  });
}
export function saveEvent(
  parent: LocalParent,
  input: Schemas["EventInput"],
  key: string,
) {
  return request<Schemas["CalendarEvent"]>("/api/v1/events", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Local-Parent": parent,
      "Idempotency-Key": key,
    },
    body: JSON.stringify(input),
  });
}
export function listEventInvitations(
  parent: LocalParent,
  signal?: AbortSignal,
) {
  return request<Schemas["CalendarEvent"][]>("/api/v1/event-invitations", {
    headers: { "X-Local-Parent": parent },
    signal,
  });
}
export function decideEventInvitation(
  parent: LocalParent,
  eventId: string,
  input: Schemas["EventInvitationDecisionInput"],
  key: string,
) {
  return request<Schemas["CalendarEvent"]>(
    `/api/v1/events/${encodeURIComponent(eventId)}/invitation-decision`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Local-Parent": parent,
        "Idempotency-Key": key,
      },
      body: JSON.stringify(input),
    },
  );
}
export function listSwaps(
  parent: LocalParent,
  month: string,
  signal: AbortSignal,
) {
  return request<Schemas["CareSwap"][]>(
    `/api/v1/swaps?month=${encodeURIComponent(month)}`,
    { headers: { "X-Local-Parent": parent }, signal },
  );
}
export function checkSwap(
  parent: LocalParent,
  input: Schemas["SwapInput"],
  signal: AbortSignal,
) {
  return request<Schemas["SwapPreview"]>("/api/v1/swap-checks", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Local-Parent": parent },
    body: JSON.stringify(input),
    signal,
  });
}
export function requestSwap(
  parent: LocalParent,
  input: Schemas["SwapInput"],
  key: string,
) {
  return request<Schemas["CareSwap"]>("/api/v1/swaps", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Local-Parent": parent,
      "Idempotency-Key": key,
    },
    body: JSON.stringify(input),
  });
}
export function decideSwap(
  parent: LocalParent,
  id: string,
  input: Schemas["SwapDecisionInput"],
  key: string,
) {
  return request<Schemas["CareSwap"]>(
    `/api/v1/swaps/${encodeURIComponent(id)}/decision`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Local-Parent": parent,
        "Idempotency-Key": key,
      },
      body: JSON.stringify(input),
    },
  );
}

export function currentProfile(signal?: AbortSignal) {
  return request<Schemas["Profile"]>("/api/v1/profile", { signal });
}
export function updateProfilePhoto(input: Schemas["ProfilePhotoInput"]) {
  return request<Schemas["Profile"]>("/api/v1/profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export function updateProfileName(input: Schemas["ProfileNameInput"]) {
  return request<Schemas["Profile"]>("/api/v1/profile", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export function listActivity(cursor: string, signal: AbortSignal) {
  return request<Schemas["ActivityPage"]>(
    `/api/v1/activity${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`,
    { signal },
  );
}

export function fileShares(groupId: string, id: string, signal: AbortSignal) {
  return request<Schemas["FileShare"][]>(
    `/api/v1/files/${encodeURIComponent(id)}/shares`,
    { headers: { "X-Group-ID": groupId }, signal },
  );
}
export function manageFile(
  groupId: string,
  id: string,
  input: Schemas["FileCommand"],
  command: string,
) {
  return request<Schemas["FileCommandResult"]>(
    `/api/v1/files/${encodeURIComponent(id)}/manage`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Group-ID": groupId,
        "Idempotency-Key": command,
      },
      body: JSON.stringify(input),
    },
  );
}

export function listSentInvitations(groupId: string, signal: AbortSignal) {
  return request<Schemas["Invitation"][]>(
    `/api/v1/groups/${encodeURIComponent(groupId)}/invitations`,
    { signal },
  );
}
export function revokeInvitation(id: string) {
  return request<void>(`/api/v1/invitations/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function getOnboarding(signal: AbortSignal) {
  return request<Schemas["GovernanceOnboarding"]>("/api/v1/onboarding", {
    signal,
  });
}
export function getLocationOptions(signal: AbortSignal) {
  return request<Schemas["LocationCatalogue"]>("/api/v1/location-options", {
    signal,
  });
}
export function getPolicyAcceptance(signal: AbortSignal) {
  return request<Schemas["PolicyAcceptance"]>(
    "/api/v1/profile/policy-acceptance",
    { signal },
  );
}
export function acceptPolicies(
  input: Schemas["PolicyAcceptanceInput"],
  key: string,
) {
  return request<Schemas["PolicyAcceptance"]>(
    "/api/v1/profile/policy-acceptance",
    {
      method: "PUT",
      headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify(input),
    },
  );
}
export function setResidence(input: Schemas["ResidenceInput"], key: string) {
  return request<Schemas["GovernanceReceipt"]>("/api/v1/profile/residence", {
    method: "PUT",
    headers: { "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify(input),
  });
}
export function setCareDeclaration(
  groupId: string,
  input: Schemas["CareDeclarationInput"],
  key: string,
) {
  return request<Schemas["GovernanceReceipt"]>(
    `/api/v1/groups/${encodeURIComponent(groupId)}/care-declaration`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify(input),
    },
  );
}

export const getAuthorityPolicy = (signal: AbortSignal) =>
  request<Schemas["AuthorityReviewPolicy"]>("/api/v1/authority-policy", {
    signal,
  });
export const listAccessReviews = (family: string, signal: AbortSignal) =>
  request<Schemas["ParentAccessReviewList"]>(
    `/api/v1/families/${encodeURIComponent(family)}/access-reviews`,
    { signal },
  );
export const listReviewedChildren = (family: string, signal: AbortSignal) =>
  request<Schemas["ReviewedChildProfiles"]>(
    `/api/v1/families/${encodeURIComponent(family)}/children`,
    { signal },
  );
function reviewCommand<T>(
  path: string,
  input: unknown,
  key: string,
  method = "POST",
) {
  return request<T>(path, {
    method,
    headers: { "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify(input),
  });
}
export const requestAccessReview = (
  family: string,
  input: Schemas["AccessReviewRequestInput"],
  key: string,
) =>
  reviewCommand<Schemas["AccessReviewReceipt"]>(
    `/api/v1/families/${encodeURIComponent(family)}/access-reviews`,
    input,
    key,
  );
export const consentAccessReview = (
  id: string,
  input: Schemas["AccessReviewConsentInput"],
  key: string,
) =>
  reviewCommand<Schemas["AccessReviewReceipt"]>(
    `/api/v1/access-reviews/${encodeURIComponent(id)}/consent`,
    input,
    key,
  );
export const cancelAccessReview = (
  id: string,
  input: Schemas["AccessReviewActionInput"],
  key: string,
) =>
  reviewCommand<Schemas["AccessReviewReceipt"]>(
    `/api/v1/access-reviews/${encodeURIComponent(id)}/cancel`,
    input,
    key,
  );
export const appealAccessReview = (
  id: string,
  input: Schemas["AccessReviewAppealInput"],
  key: string,
) =>
  reviewCommand<Schemas["AccessReviewReceipt"]>(
    `/api/v1/access-reviews/${encodeURIComponent(id)}/appeals`,
    input,
    key,
  );
export const saveReviewedChild = (
  id: string,
  input: Schemas["ReviewedChildProfileInput"],
  key: string,
) =>
  reviewCommand<Schemas["ChildProfileReceipt"]>(
    `/api/v1/children/${encodeURIComponent(id)}`,
    input,
    key,
    "PUT",
  );
export const getReviewerAccess = (signal: AbortSignal) =>
  request<Schemas["ReviewerAccess"]>("/api/v1/reviewer/access", { signal });
export const listReviewQueue = (cursor: string, signal: AbortSignal) =>
  request<Schemas["ReviewerQueue"]>(
    `/api/v1/reviewer/reviews?cursor=${encodeURIComponent(cursor)}`,
    { signal },
  );
export const getStaffReview = (id: string, signal: AbortSignal) =>
  request<Schemas["StaffAccessReview"]>(
    `/api/v1/reviewer/reviews/${encodeURIComponent(id)}`,
    { signal },
  );
export const claimAccessReview = (
  id: string,
  input: Schemas["AccessReviewClaimInput"],
  key: string,
) =>
  reviewCommand<Schemas["AccessReviewReceipt"]>(
    `/api/v1/reviewer/reviews/${encodeURIComponent(id)}/claim`,
    input,
    key,
  );
export const proposeAccessReview = (
  id: string,
  input: Schemas["AccessReviewProposalInput"],
  key: string,
) =>
  reviewCommand<Schemas["AccessReviewReceipt"]>(
    `/api/v1/reviewer/reviews/${encodeURIComponent(id)}/proposal`,
    input,
    key,
  );
export const decideAccessReview = (
  id: string,
  input: Schemas["AccessReviewDecisionInput"],
  key: string,
) =>
  reviewCommand<Schemas["AccessReviewReceipt"]>(
    `/api/v1/reviewer/reviews/${encodeURIComponent(id)}/decision`,
    input,
    key,
  );

export function getCalendarConnection(signal?: AbortSignal) {
  return request<Schemas["CalendarConnection"]>("/api/v1/calendar-connection", {
    signal,
  });
}
export function saveCalendarPreferences(input: Schemas["CalendarPreferences"]) {
  return request<Schemas["CalendarConnection"]>("/api/v1/calendar-connection", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}
export function startCalendarAuthorization() {
  return request<Schemas["CalendarAuthorization"]>(
    "/api/v1/calendar-connection/authorizations",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmed: true }),
    },
  );
}
export function completeCalendarAuthorization(
  input: Schemas["CalendarAuthorizationComplete"],
) {
  return request<Schemas["CalendarConnection"]>(
    "/api/v1/calendar-connection/authorizations/complete",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
}
export function disconnectCalendar() {
  return request<Schemas["CalendarConnection"]>("/api/v1/calendar-connection", {
    method: "DELETE",
  });
}
export function getCalendarExports(signal?: AbortSignal) {
  return request<Schemas["CalendarExports"]>("/api/v1/calendar-exports", {
    signal,
  });
}
export function registerNotificationDevice(id: string, token: string) {
  return request<void>(
    `/api/v1/notification-devices/${encodeURIComponent(id)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    },
  );
}
export function unregisterNotificationDevice(id: string) {
  return request<void>(
    `/api/v1/notification-devices/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}
