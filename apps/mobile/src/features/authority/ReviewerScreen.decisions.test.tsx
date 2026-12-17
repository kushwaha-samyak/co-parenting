import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { components } from "@/api/openapi.gen";
import {
  decideAccessReview,
  getAuthorityPolicy,
  getReviewerAccess,
  getStaffReview,
  listReviewQueue,
  proposeAccessReview,
} from "@/api/client";
import { ReviewerScreen } from "./ReviewerScreen";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-crypto", () => ({ randomUUID: () => "staff-command" }));
jest.mock("expo-router", () => ({ router: { back: jest.fn() } }));
jest.mock("@/features/auth/HostedGate", () => ({
  useAccount: () => ({ user: { id: "staff" }, group: { id: "workspace" } }),
}));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));
jest.mock("@/api/client", () => ({
  APIError: jest.requireActual("@/api/client").APIError,
  claimAccessReview: jest.fn(),
  decideAccessReview: jest.fn(),
  getAuthorityPolicy: jest.fn(),
  getReviewerAccess: jest.fn(),
  getStaffReview: jest.fn(),
  listReviewQueue: jest.fn(),
  proposeAccessReview: jest.fn(),
}));

type Detail = components["schemas"]["StaffAccessReview"];
const detail: Detail = {
  review: {
    id: "case",
    familyId: "family",
    childId: "child",
    caseReference: "R-CASE",
    revision: 4,
    expiresAt: "2026-12-18T00:00:00Z",
    status: "under_review",
    requesterConsented: true,
    otherConsented: true,
    canConsent: false,
    canCancel: false,
    canAppeal: false,
  },
  familyName: "Two homes",
  participants: [{ id: "a", email: "a@example.test", name: "Parent A" }],
  canPropose: true,
  canDecide: false,
  accessRevision: 7,
};
const receipt = { reviewId: "case", childId: "child", revision: 5 };
let client: QueryClient;
async function open(value: Detail) {
  jest.mocked(getStaffReview).mockResolvedValue(value);
  view();
  fireEvent.press(
    await screen.findByRole("button", { name: "Open assigned R-CASE" }),
  );
  await screen.findByRole("header", { name: "R-CASE · Two homes" });
}
function view() {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  render(
    <QueryClientProvider client={client}>
      <ReviewerScreen />
    </QueryClientProvider>,
  );
}
const tick = (name: string) =>
  fireEvent.press(screen.getByRole("checkbox", { name }));
const choose = (name: string) =>
  fireEvent.press(screen.getByRole("radio", { name }));
const button = (name: string) => screen.getByRole("button", { name });
const checks = [
  "Identity checked externally",
  "Authority scope checked externally",
  "Contact restrictions checked externally",
  "Jurisdiction checked externally",
  "Evidence and data minimisation checked",
];
const confirmProposal =
  "I confirm this scoped proposal; a different approver must decide";
beforeEach(() => {
  jest
    .mocked(getReviewerAccess)
    .mockResolvedValue({ canReview: true, canApprove: true });
  jest.mocked(getAuthorityPolicy).mockResolvedValue({} as never);
  jest.mocked(listReviewQueue).mockResolvedValue({
    items: [
      {
        id: "case",
        caseReference: "R-CASE",
        status: "under_review",
        revision: 4,
        canClaim: false,
        assignedToMe: true,
        canDecide: false,
        appeal: false,
        claimDuty: "reviewer",
      },
    ],
  });
});
afterEach(() => {
  client.clear();
  jest.useRealTimers();
});

test("approving access needs every external check and an explicit UTC expiry", async () => {
  // Only the clock is fixed; real timers still drive the requests.
  jest.useFakeTimers({
    now: new Date("2026-12-17T03:00:00Z"),
    doNotFake: [
      "hrtime",
      "nextTick",
      "performance",
      "queueMicrotask",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "requestIdleCallback",
      "cancelIdleCallback",
      "setImmediate",
      "clearImmediate",
      "setInterval",
      "clearInterval",
      "setTimeout",
      "clearTimeout",
    ],
  });
  jest.mocked(proposeAccessReview).mockResolvedValue(receipt);
  await open(detail);
  choose("approve access");
  choose("scope confirmed");
  fireEvent.changeText(
    screen.getByLabelText("Opaque external verification reference"),
    "REF-1",
  );
  tick(confirmProposal);
  checks.slice(1).forEach(tick);
  fireEvent.press(button("Access expiry date, not chosen"));
  expect(screen.getByRole("radio", { name: "16 December 2026" })).toBeDisabled();
  fireEvent.press(screen.getByRole("radio", { name: "31 December 2026" }));
  fireEvent.press(button("Use date"));
  expect(button("Submit review proposal")).toBeDisabled();
  tick(checks[0]);
  expect(button("Submit review proposal")).toBeDisabled();
  fireEvent.press(button("Access expiry time, not chosen"));
  fireEvent.press(screen.getByRole("radio", { name: "Hour 10" }));
  fireEvent.press(button("Use time"));
  fireEvent.press(button("Submit review proposal"));
  await waitFor(() =>
    expect(proposeAccessReview).toHaveBeenCalledWith(
      "case",
      {
        identityChecked: true,
        authorityChecked: true,
        contactChecked: true,
        jurisdictionChecked: true,
        minimisationChecked: true,
        confirmed: true,
        expectedRevision: 4,
        decision: "approve_access",
        reason: "scope_confirmed",
        verificationReference: "REF-1",
        expiresAt: "2026-12-31T10:00:00Z",
      },
      "staff-command",
    ),
  );
  await screen.findByText("Current result loaded.");
});

test("a denial records its reason and never carries an access expiry", async () => {
  jest.mocked(proposeAccessReview).mockResolvedValue(receipt);
  await open(detail);
  expect(screen.queryByRole("radio", { name: "uphold" })).toBeNull();
  choose("deny access");
  choose("contact restricted");
  fireEvent.changeText(
    screen.getByLabelText("Opaque external verification reference"),
    "REF-2",
  );
  tick(confirmProposal);
  fireEvent.press(button("Submit review proposal"));
  await waitFor(() => expect(proposeAccessReview).toHaveBeenCalledTimes(1));
  const input = jest.mocked(proposeAccessReview).mock.calls[0][1];
  expect(input).toMatchObject({
    decision: "deny_access",
    reason: "contact_restricted",
  });
  expect(input).not.toHaveProperty("expiresAt");
});

test("changing the outcome clears the earlier reason and confirmation", async () => {
  await open({ ...detail, review: { ...detail.review, appealOf: "earlier" } });
  choose("deny access");
  choose("not authorised");
  fireEvent.changeText(
    screen.getByLabelText("Opaque external verification reference"),
    "REF-3",
  );
  tick(confirmProposal);
  expect(button("Submit review proposal")).toBeEnabled();
  fireEvent.press(screen.getAllByRole("radio", { name: "uphold" })[0]);
  expect(button("Submit review proposal")).toBeDisabled();
  expect(
    screen.getByRole("checkbox", { name: confirmProposal }),
  ).not.toBeChecked();
});

const proposed: Detail = {
  ...detail,
  canPropose: false,
  canDecide: true,
  proposal: {
    id: "proposal",
    decision: "approve_access",
    reason: "scope_confirmed",
    verificationReference: "REF-1",
    checksPassed: true,
    expiresAt: "2026-12-31T10:00:00Z",
  },
};
const independent =
  "I independently confirm this proposal and its current access revision";

test("an approver confirms independently against the reviewed access revision", async () => {
  jest.mocked(decideAccessReview).mockResolvedValue(receipt);
  await open(proposed);
  expect(
    screen.getByText("Proposal: approve access · scope confirmed"),
  ).toBeTruthy();
  expect(button("Confirm independent decision")).toBeDisabled();
  tick(independent);
  fireEvent.press(button("Confirm independent decision"));
  await waitFor(() =>
    expect(decideAccessReview).toHaveBeenCalledWith(
      "case",
      { confirmed: true, expectedRevision: 4, expectedAccessRevision: 7 },
      "staff-command",
    ),
  );
});

test("an uncertain decision can only be retried as the same command", async () => {
  jest
    .mocked(decideAccessReview)
    .mockRejectedValueOnce(new Error("lost response"))
    .mockResolvedValue(receipt);
  await open(proposed);
  tick(independent);
  fireEvent.press(button("Confirm independent decision"));
  await screen.findByText(/The result is uncertain/);
  expect(button("Confirm independent decision")).toBeDisabled();
  fireEvent.press(button("Retry the same case command"));
  await screen.findByText("Current result loaded.");
  const [first, second] = jest.mocked(decideAccessReview).mock.calls;
  expect(second).toEqual(first);
});

test("an empty queue explains why requests may be absent", async () => {
  jest.mocked(listReviewQueue).mockResolvedValue({ items: [] });
  view();
  await screen.findByText(/No eligible requests/);
});

test("a withdrawn case shows no evidence", async () => {
  jest.mocked(getStaffReview).mockRejectedValue(new Error("not found"));
  view();
  fireEvent.press(
    await screen.findByRole("button", { name: "Open assigned R-CASE" }),
  );
  await screen.findByText(/This assigned case is unavailable/);
  expect(screen.queryByText(/Parent A/)).toBeNull();
});

test("a failed role check grants nothing until it succeeds", async () => {
  jest.mocked(getReviewerAccess).mockRejectedValueOnce(new Error("offline"));
  view();
  await screen.findByText("Staff role could not be checked.");
  expect(listReviewQueue).not.toHaveBeenCalled();
  fireEvent.press(button("Retry role check"));
  await screen.findByRole("button", { name: "Open assigned R-CASE" });
});
