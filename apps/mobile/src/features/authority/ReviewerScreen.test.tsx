import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReviewerScreen } from "./ReviewerScreen";
import {
  listReviewQueue,
  getReviewerAccess,
  getAuthorityPolicy,
  claimAccessReview,
} from "@/api/client";
jest.mock("expo-crypto", () => ({ randomUUID: () => "staff-command-key" }));
jest.mock("expo-router", () => ({ router: { back: jest.fn() } }));
jest.mock("@/features/auth/HostedGate", () => ({
  useAccount: () => ({
    user: { id: "ordinary-parent" },
    group: { id: "workspace" },
  }),
}));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));
jest.mock("@/api/client", () => ({
  getReviewerAccess: jest
    .fn()
    .mockResolvedValue({ canReview: false, canApprove: false }),
  listReviewQueue: jest.fn(),
  getAuthorityPolicy: jest.fn().mockResolvedValue({}),
  getStaffReview: jest.fn(),
  claimAccessReview: jest.fn(),
  APIError: jest.requireActual("@/api/client").APIError,
}));
test("ordinary parent gets no staff queue or evidence", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <ReviewerScreen />
    </QueryClientProvider>,
  );
  expect(
    await screen.findByText(
      "This account has no appointed reviewer or approver role.",
    ),
  ).toBeVisible();
  expect(listReviewQueue).not.toHaveBeenCalled();
  client.clear();
});

test("staff must explicitly accept the current policy and case duty before claiming", async () => {
  jest
    .mocked(getReviewerAccess)
    .mockResolvedValue({ canReview: true, canApprove: false });
  jest
    .mocked(getAuthorityPolicy)
    .mockResolvedValue({
      version: "policy-v1",
      contentHash: "policy-hash",
      title: "Policy",
      text: "Independent human review",
      maxGrantDays: 90,
      retentionReviewDays: 90,
      rawEvidenceAccepted: false,
    });
  jest
    .mocked(listReviewQueue)
    .mockResolvedValue({
      items: [
        {
          id: "case",
          caseReference: "R-CASE",
          status: "queued",
          revision: 2,
          canClaim: true,
          assignedToMe: false,
          canDecide: false,
          appeal: false,
          claimDuty: "reviewer",
        },
      ],
    });
  jest
    .mocked(claimAccessReview)
    .mockResolvedValue({ reviewId: "case", childId: "child", revision: 3 });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <ReviewerScreen />
    </QueryClientProvider>,
  );
  const claim = await screen.findByRole("button", {
    name: "Claim R-CASE as reviewer",
  });
  expect(claim).toBeDisabled();
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I confirm no conflict and accept the reviewer duty for R-CASE",
    }),
  );
  fireEvent.press(claim);
  await waitFor(() =>
    expect(claimAccessReview).toHaveBeenCalledWith(
      "case",
      expect.objectContaining({
        confirmed: true,
        duty: "reviewer",
        expectedRevision: 2,
        policyVersion: "policy-v1",
        policyHash: "policy-hash",
      }),
      expect.any(String),
    ),
  );
  client.clear();
});
