import * as client from "./client";
import type { paths } from "./openapi.gen";

jest.mock("@/features/auth/runtime", () => ({
  connection: { baseURL: "http://127.0.0.1:8080", authRequired: false },
}));

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type Call = [
  name: string,
  method: Method,
  path: keyof paths,
  invoke: () => Promise<unknown>,
  keyed?: boolean,
];
const signal = new AbortController().signal;
const body = {} as never;
const id = "a/b ?1";
const calls: Call[] = [
  ["checkDraft", "POST", "/api/v1/message-checks", () => client.checkDraft(body, signal)],
  ["listMessages", "GET", "/api/v1/messages", () => client.listMessages("alex", signal)],
  ["sendMessage", "POST", "/api/v1/messages", () => client.sendMessage("alex", body, "key"), true],
  ["listDocuments", "GET", "/api/v1/documents", () => client.listDocuments("alex", signal)],
  ["saveDocument", "POST", "/api/v1/documents", () => client.saveDocument("alex", body, "key"), true],
  ["applyDocument", "POST", "/api/v1/documents/{documentId}/apply", () => client.applyDocument("alex", id, body, "key"), true],
  ["getCareMonth", "GET", "/api/v1/care-calendar", () => client.getCareMonth("alex", "2026-12", signal)],
  ["currentSession", "GET", "/api/v1/session", () => client.currentSession(signal)],
  ["listGroups", "GET", "/api/v1/groups", () => client.listGroups()],
  ["createGroup", "POST", "/api/v1/groups", () => client.createGroup("Home", "key"), true],
  ["createFamilySetup", "POST", "/api/v1/families", () => client.createFamilySetup("Home", "key"), true],
  ["listGroupMembers", "GET", "/api/v1/groups/{groupId}/members", () => client.listGroupMembers(id)],
  ["removeMember", "DELETE", "/api/v1/groups/{groupId}/members/{userId}", () => client.removeMember(id, id)],
  ["inviteMember", "POST", "/api/v1/groups/{groupId}/invitations", () => client.inviteMember(id, "a@example.test", "key"), true],
  ["inviteParent", "POST", "/api/v1/groups/{groupId}/invitations", () => client.inviteParent(id, body, "key"), true],
  ["listSentInvitations", "GET", "/api/v1/groups/{groupId}/invitations", () => client.listSentInvitations(id, signal)],
  ["searchParents", "GET", "/api/v1/parents", () => client.searchParents("sam")],
  ["listInvitations", "GET", "/api/v1/invitations", () => client.listInvitations()],
  ["acceptInvitation", "POST", "/api/v1/invitations/{invitationId}/accept", () => client.acceptInvitation(id)],
  ["revokeInvitation", "DELETE", "/api/v1/invitations/{invitationId}", () => client.revokeInvitation(id)],
  ["listFiles", "GET", "/api/v1/files", () => client.listFiles("group", {})],
  ["prepareUpload", "POST", "/api/v1/files/uploads", () => client.prepareUpload("group", body, "key"), true],
  ["retryUpload", "POST", "/api/v1/files/{fileId}/retry", () => client.retryUpload("group", id)],
  ["completeUpload", "POST", "/api/v1/files/{fileId}/complete", () => client.completeUpload("group", id)],
  ["fileDownload", "POST", "/api/v1/files/{fileId}/download", () => client.fileDownload("group", id)],
  ["fileShares", "GET", "/api/v1/files/{fileId}/shares", () => client.fileShares("group", id, signal)],
  ["manageFile", "POST", "/api/v1/files/{fileId}/manage", () => client.manageFile("group", id, body, "key"), true],
  ["listEvents", "GET", "/api/v1/events", () => client.listEvents("alex", "2026-12", signal)],
  ["listEventAttachments", "GET", "/api/v1/events/{eventId}/attachments", () => client.listEventAttachments(id, signal)],
  ["attachEventFile", "POST", "/api/v1/events/{eventId}/attachments", () => client.attachEventFile(id, id)],
  ["listTravelRegions", "GET", "/api/v1/travel-regions", () => client.listTravelRegions("ID", signal)],
  ["listTravelCities", "GET", "/api/v1/travel-cities", () => client.listTravelCities("ID", "Bali", signal)],
  ["checkEvent", "POST", "/api/v1/event-checks", () => client.checkEvent("alex", body, signal)],
  ["saveEvent", "POST", "/api/v1/events", () => client.saveEvent("alex", body, "key"), true],
  ["listEventInvitations", "GET", "/api/v1/event-invitations", () => client.listEventInvitations("alex")],
  ["decideEventInvitation", "POST", "/api/v1/events/{eventId}/invitation-decision", () => client.decideEventInvitation("alex", id, body, "key"), true],
  ["listSwaps", "GET", "/api/v1/swaps", () => client.listSwaps("alex", "2026-12", signal)],
  ["checkSwap", "POST", "/api/v1/swap-checks", () => client.checkSwap("alex", body, signal)],
  ["requestSwap", "POST", "/api/v1/swaps", () => client.requestSwap("alex", body, "key"), true],
  ["decideSwap", "POST", "/api/v1/swaps/{swapId}/decision", () => client.decideSwap("alex", id, body, "key"), true],
  ["currentProfile", "GET", "/api/v1/profile", () => client.currentProfile()],
  ["updateProfilePhoto", "PUT", "/api/v1/profile", () => client.updateProfilePhoto(body)],
  ["updateProfileName", "PATCH", "/api/v1/profile", () => client.updateProfileName(body)],
  ["listActivity", "GET", "/api/v1/activity", () => client.listActivity("next", signal)],
  ["getOnboarding", "GET", "/api/v1/onboarding", () => client.getOnboarding(signal)],
  ["getLocationOptions", "GET", "/api/v1/location-options", () => client.getLocationOptions(signal)],
  ["getPolicyAcceptance", "GET", "/api/v1/profile/policy-acceptance", () => client.getPolicyAcceptance(signal)],
  ["acceptPolicies", "PUT", "/api/v1/profile/policy-acceptance", () => client.acceptPolicies(body, "key"), true],
  ["setResidence", "PUT", "/api/v1/profile/residence", () => client.setResidence(body, "key"), true],
  ["setCareDeclaration", "PUT", "/api/v1/groups/{groupId}/care-declaration", () => client.setCareDeclaration(id, body, "key"), true],
  ["getAuthorityPolicy", "GET", "/api/v1/authority-policy", () => client.getAuthorityPolicy(signal)],
  ["listAccessReviews", "GET", "/api/v1/families/{familyId}/access-reviews", () => client.listAccessReviews(id, signal)],
  ["listReviewedChildren", "GET", "/api/v1/families/{familyId}/children", () => client.listReviewedChildren(id, signal)],
  ["requestAccessReview", "POST", "/api/v1/families/{familyId}/access-reviews", () => client.requestAccessReview(id, body, "key"), true],
  ["consentAccessReview", "POST", "/api/v1/access-reviews/{reviewId}/consent", () => client.consentAccessReview(id, body, "key"), true],
  ["cancelAccessReview", "POST", "/api/v1/access-reviews/{reviewId}/cancel", () => client.cancelAccessReview(id, body, "key"), true],
  ["appealAccessReview", "POST", "/api/v1/access-reviews/{reviewId}/appeals", () => client.appealAccessReview(id, body, "key"), true],
  ["saveReviewedChild", "PUT", "/api/v1/children/{childId}", () => client.saveReviewedChild(id, body, "key"), true],
  ["getReviewerAccess", "GET", "/api/v1/reviewer/access", () => client.getReviewerAccess(signal)],
  ["listReviewQueue", "GET", "/api/v1/reviewer/reviews", () => client.listReviewQueue("", signal)],
  ["getStaffReview", "GET", "/api/v1/reviewer/reviews/{reviewId}", () => client.getStaffReview(id, signal)],
  ["claimAccessReview", "POST", "/api/v1/reviewer/reviews/{reviewId}/claim", () => client.claimAccessReview(id, body, "key"), true],
  ["proposeAccessReview", "POST", "/api/v1/reviewer/reviews/{reviewId}/proposal", () => client.proposeAccessReview(id, body, "key"), true],
  ["decideAccessReview", "POST", "/api/v1/reviewer/reviews/{reviewId}/decision", () => client.decideAccessReview(id, body, "key"), true],
  ["getCalendarConnection", "GET", "/api/v1/calendar-connection", () => client.getCalendarConnection()],
  ["saveCalendarPreferences", "PUT", "/api/v1/calendar-connection", () => client.saveCalendarPreferences(body)],
  ["disconnectCalendar", "DELETE", "/api/v1/calendar-connection", () => client.disconnectCalendar()],
  ["startCalendarAuthorization", "POST", "/api/v1/calendar-connection/authorizations", () => client.startCalendarAuthorization()],
  ["completeCalendarAuthorization", "POST", "/api/v1/calendar-connection/authorizations/complete", () => client.completeCalendarAuthorization(body)],
  ["getCalendarExports", "GET", "/api/v1/calendar-exports", () => client.getCalendarExports()],
  ["registerNotificationDevice", "PUT", "/api/v1/notification-devices/{installationId}", () => client.registerNotificationDevice(id, "token")],
  ["unregisterNotificationDevice", "DELETE", "/api/v1/notification-devices/{installationId}", () => client.unregisterNotificationDevice(id)],
];

afterEach(() => jest.restoreAllMocks());

test("every exported API operation is covered", () => {
  const operations = Object.entries(client)
    .filter(([name, value]) => typeof value === "function" && name !== "APIError")
    .map(([name]) => name);
  expect(calls.map(([name]) => name).sort()).toEqual(operations.sort());
});

test.each(calls)(
  "%s calls %s %s with escaped identifiers",
  async (_, method, path, invoke, keyed = false) => {
    const fetch = jest.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({}),
    } as Response);
    await invoke();
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0];
    expect(new URL(String(url)).pathname).toBe(
      path.replace(/\{\w+\}/g, encodeURIComponent(id)),
    );
    expect(init?.method ?? "GET").toBe(method);
    expect(new Headers(init?.headers).get("Idempotency-Key")).toBe(
      keyed ? "key" : null,
    );
  },
);

test("a definite rejection keeps its status and code for recovery decisions", async () => {
  jest.spyOn(globalThis, "fetch").mockResolvedValue({
    ok: false,
    status: 409,
    json: async () => ({ code: "library_changed", message: "Reload." }),
  } as Response);
  await expect(client.listGroups()).rejects.toMatchObject({
    status: 409,
    code: "library_changed",
    message: "Reload.",
  });
});

test.each([
  ["lost connection", () => Promise.reject(new TypeError("socket 10.0.0.1")), /could not be confirmed/],
  ["unreadable response", () => Promise.resolve({ ok: true, status: 200, json: () => Promise.reject(new Error("bad json")) } as unknown as Response), /server response could not be confirmed/],
])("%s is uncertain and hides technical detail", async (_, respond, message) => {
  jest.spyOn(globalThis, "fetch").mockImplementation(respond);
  const failure = await client.listGroups().catch((error) => error);
  expect(failure).not.toBeInstanceOf(client.APIError);
  expect(failure.message).toMatch(message);
  expect(failure.message).not.toMatch(/socket|bad json/);
});
