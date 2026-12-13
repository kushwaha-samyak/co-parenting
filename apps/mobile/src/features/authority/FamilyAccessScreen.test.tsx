import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { FamilyAccessScreen } from "./FamilyAccessScreen";
import {
  requestAccessReview,
  listAccessReviews,
  consentAccessReview,
} from "@/api/client";
jest.mock("expo-router", () => ({ router: { back: jest.fn() } }));
jest.mock("expo-crypto", () => ({
  randomUUID: jest.fn(() => "stable-review-key"),
}));
jest.mock("@/features/auth/HostedGate", () => ({
  useAccount: () => ({
    user: { id: "parent" },
    group: { id: "family", name: "Two homes", kind: "family_setup" },
  }),
}));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));
jest.mock("@/api/client", () => ({
  APIError: jest.requireActual("@/api/client").APIError,
  getAuthorityPolicy: jest.fn().mockResolvedValue({
    version: "v1",
    contentHash: "hash",
    text: "Both parents must independently consent.",
    title: "Review policy",
  }),
  listAccessReviews: jest.fn().mockResolvedValue({ items: [] }),
  listReviewedChildren: jest.fn().mockResolvedValue({ children: [] }),
  requestAccessReview: jest.fn(),
  consentAccessReview: jest.fn(),
  cancelAccessReview: jest.fn(),
  appealAccessReview: jest.fn(),
  saveReviewedChild: jest.fn(),
}));
function open() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <FamilyAccessScreen />
    </QueryClientProvider>,
  );
  return client;
}
test("request needs own explicit consent and uncertain retry preserves the same command", async () => {
  jest
    .mocked(requestAccessReview)
    .mockRejectedValueOnce(new Error("timeout"))
    .mockResolvedValueOnce({
      reviewId: "review",
      childId: "child",
      revision: 1,
    });
  const client = open();
  await screen.findByText("Both parents must independently consent.");
  expect(
    screen.getByRole("button", { name: "Request a child profile review" }),
  ).toBeDisabled();
  expect(screen.queryByLabelText("Child preferred name")).toBeNull();
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I consent to this review using my own account",
    }),
  );
  fireEvent.press(
    screen.getByRole("button", { name: "Request a child profile review" }),
  );
  fireEvent.press(
    await screen.findByRole("button", {
      name: "Retry the same review command",
    }),
  );
  await waitFor(() => expect(requestAccessReview).toHaveBeenCalledTimes(2));
  expect(jest.mocked(requestAccessReview).mock.calls[1]).toEqual(
    jest.mocked(requestAccessReview).mock.calls[0],
  );
  client.clear();
});
test("other parent separately reviews and consents to the current request revision", async () => {
  jest.mocked(listAccessReviews).mockResolvedValue({
    items: [
      {
        id: "review",
        childId: "child",
        familyId: "family",
        caseReference: "R-CASE",
        status: "waiting_for_parent",
        revision: 3,
        expiresAt: "2026-12-15T00:00:00Z",
        requesterConsented: true,
        otherConsented: false,
        canConsent: true,
        canCancel: true,
        canAppeal: false,
      },
    ],
  });
  jest
    .mocked(consentAccessReview)
    .mockResolvedValue({ reviewId: "review", childId: "child", revision: 4 });
  const client = open();
  fireEvent.press(await screen.findByRole("button", { name: "Review R-CASE" }));
  expect(consentAccessReview).not.toHaveBeenCalled();
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I consent to this review using my own account",
    }),
  );
  fireEvent.press(
    screen.getByRole("button", { name: "Consent to this request" }),
  );
  await waitFor(() =>
    expect(consentAccessReview).toHaveBeenCalledWith(
      "review",
      {
        consented: true,
        expectedRevision: 3,
        policyVersion: "v1",
        policyHash: "hash",
      },
      "stable-review-key",
    ),
  );
  client.clear();
});

test("expired request offers a fresh request for the same child with new own consent", async () => {
  jest.mocked(listAccessReviews).mockResolvedValue({
    items: [
      {
        id: "expired",
        childId: "same-child",
        familyId: "family",
        caseReference: "R-EXPIRED",
        status: "expired",
        revision: 4,
        expiresAt: "2026-12-13T00:00:00Z",
        requesterConsented: true,
        otherConsented: true,
        canConsent: false,
        canCancel: false,
        canAppeal: false,
      },
    ],
  });
  const client = open();
  fireEvent.press(
    await screen.findByRole("button", { name: "Review R-EXPIRED" }),
  );
  expect(
    screen.queryByRole("button", { name: "Consent to this request" }),
  ).toBeNull();
  const fresh = screen.getByRole("button", {
    name: "Request a fresh review for this child profile",
  });
  expect(fresh).toBeDisabled();
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I consent to this review using my own account",
    }),
  );
  fireEvent.press(fresh);
  await waitFor(() =>
    expect(requestAccessReview).toHaveBeenCalledWith(
      "family",
      {
        consented: true,
        policyVersion: "v1",
        policyHash: "hash",
        childId: "same-child",
      },
      "stable-review-key",
    ),
  );
  client.clear();
});

test("an uncertain consent preserves recovery until server expiry is explicitly acknowledged", async () => {
  const waiting = {
    id: "timed-out",
    childId: "same-child",
    familyId: "family",
    caseReference: "R-TIMEOUT",
    status: "waiting_for_parent",
    revision: 1,
    expiresAt: "2026-12-13T00:00:00Z",
    requesterConsented: true,
    otherConsented: false,
    canConsent: true,
    canCancel: true,
    canAppeal: false,
  } as const;
  jest.mocked(listAccessReviews).mockResolvedValue({ items: [waiting] });
  jest
    .mocked(consentAccessReview)
    .mockRejectedValueOnce(new Error("timeout"))
    .mockRejectedValueOnce(
      new (jest.requireActual("@/api/client").APIError)(
        "expired",
        409,
        "review_expired",
      ),
    );
  const client = open();
  fireEvent.press(
    await screen.findByRole("button", { name: "Review R-TIMEOUT" }),
  );
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I consent to this review using my own account",
    }),
  );
  fireEvent.press(
    screen.getByRole("button", { name: "Consent to this request" }),
  );
  fireEvent.press(
    await screen.findByRole("button", {
      name: "Retry the same review command",
    }),
  );
  const acknowledge = await screen.findByRole("button", {
    name: "Acknowledge expired request and reload",
  });
  jest.mocked(listAccessReviews).mockResolvedValue({
    items: [
      { ...waiting, status: "expired", canConsent: false, canCancel: false },
    ],
  });
  await waitFor(() => expect(acknowledge).toBeEnabled());
  fireEvent.press(acknowledge);
  await screen.findByText(
    "The original request has expired. Review the current state and give fresh consent before another request.",
  );
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: "Retry the same review command" }),
    ).toBeNull(),
  );
  expect(
    screen.getByRole("button", {
      name: "Request a fresh review for this child profile",
    }),
  ).toBeDisabled();
  client.clear();
});
