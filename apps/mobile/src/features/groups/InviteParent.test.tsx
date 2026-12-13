import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { APIError, inviteParent, searchParents } from "@/api/client";
import { InviteParent } from "./InviteParent";
jest.mock("expo-crypto", () => ({ randomUUID: () => "stable-invite" }));
jest.mock("@/api/client", () => ({
  APIError: jest.requireActual("@/api/client").APIError,
  inviteParent: jest.fn(),
  searchParents: jest.fn(),
}));
test("selects a database match and retries the same email command after an unknown response", async () => {
  jest.mocked(searchParents).mockResolvedValue([
    {
      id: "registered-parent",
      name: "Taylor Parent",
      emailHint: "t***@example.test",
    },
  ]);
  jest
    .mocked(inviteParent)
    .mockRejectedValueOnce(
      new Error("Could not confirm. Retry the same invitation."),
    )
    .mockResolvedValueOnce({
      id: "invite",
      groupId: "workspace",
      groupName: "Our workspace",
      email: "t@example.test",
      expiresAt: "2026-12-19T00:00:00Z",
      status: "pending",
    });
  const saved = jest.fn();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <InviteParent
        groupId="workspace"
        groupName="Two homes"
        onCancel={jest.fn()}
        onInvited={saved}
      />
    </QueryClientProvider>,
  );
  fireEvent.changeText(
    screen.getByLabelText("Co-parent’s name or email"),
    "Tay",
  );
  fireEvent.press(
    await screen.findByRole("button", {
      name: "Select Taylor Parent, t***@example.test",
    }),
  );
  fireEvent.press(screen.getByRole("button", { name: "Review invitation" }));
  fireEvent.press(screen.getByRole("button", { name: "Send invitation" }));
  await screen.findByText("Could not confirm. Retry the same invitation.");
  fireEvent.press(screen.getByRole("button", { name: "Send invitation" }));
  await waitFor(() => expect(saved).toHaveBeenCalled());
  expect(inviteParent).toHaveBeenNthCalledWith(
    1,
    "workspace",
    { recipientId: "registered-parent", sendEmail: true },
    "stable-invite",
  );
  expect(inviteParent).toHaveBeenNthCalledWith(
    2,
    "workspace",
    { recipientId: "registered-parent", sendEmail: true },
    "stable-invite",
  );
  client.clear();
});

test("a definitive first rejection lets the parent correct the invitation", async () => {
  jest.mocked(searchParents).mockResolvedValue([]);
  jest
    .mocked(inviteParent)
    .mockRejectedValueOnce(
      new APIError("Recipient is unavailable.", 404, "not_found"),
    );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <InviteParent
        groupId="family"
        groupName="Two homes"
        onInvited={jest.fn()}
        onCancel={jest.fn()}
      />
    </QueryClientProvider>,
  );
  fireEvent.changeText(
    screen.getByLabelText("Co-parent’s name or email"),
    "recipient@example.test",
  );
  fireEvent.press(screen.getByRole("button", { name: "Review invitation" }));
  fireEvent.press(screen.getByRole("button", { name: "Send invitation" }));
  await screen.findByText("Recipient is unavailable.");
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Edit invitation" }),
    ).toBeEnabled(),
  );
  fireEvent.press(screen.getByRole("button", { name: "Edit invitation" }));
  expect(screen.getByLabelText("Co-parent’s name or email")).toHaveProp(
    "value",
    "recipient@example.test",
  );
  client.clear();
});

test("a later rejection does not unlock an invitation whose earlier outcome is unknown", async () => {
  jest.mocked(searchParents).mockResolvedValue([]);
  jest
    .mocked(inviteParent)
    .mockRejectedValueOnce(new Error("Outcome uncertain."))
    .mockRejectedValueOnce(
      new APIError("Recipient unavailable.", 404, "not_found"),
    );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <InviteParent
        groupId="family"
        groupName="Two homes"
        onInvited={jest.fn()}
        onCancel={jest.fn()}
      />
    </QueryClientProvider>,
  );
  fireEvent.changeText(
    screen.getByLabelText("Co-parent’s name or email"),
    "recipient@example.test",
  );
  fireEvent.press(screen.getByRole("button", { name: "Review invitation" }));
  fireEvent.press(screen.getByRole("button", { name: "Send invitation" }));
  await screen.findByText("Outcome uncertain.");
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Send invitation" }),
    ).toBeEnabled(),
  );
  fireEvent.press(screen.getByRole("button", { name: "Send invitation" }));
  await screen.findByText("Recipient unavailable.");
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Send invitation" }),
    ).toBeEnabled(),
  );
  expect(
    screen.getByRole("button", { name: "Edit invitation" }),
  ).toBeDisabled();
  const calls = jest.mocked(inviteParent).mock.calls;
  expect(calls[1]).toEqual(calls[0]);
  client.clear();
});
