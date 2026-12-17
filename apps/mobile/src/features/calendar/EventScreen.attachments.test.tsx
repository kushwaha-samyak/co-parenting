import { Alert } from "react-native";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  APIError,
  attachEventFile,
  checkEvent,
  listDocuments,
  listGroupMembers,
  saveEvent,
} from "@/api/client";
import { EventScreen } from "./EventScreen";

const mockUpload = jest.fn();
const mockOpen = jest.fn();
let mockBusy = false;
jest.mock("@/features/gallery/useFileTransfer", () => ({
  useFileTransfer: () => ({
    busy: mockBusy,
    message: "",
    upload: mockUpload,
    open: mockOpen,
  }),
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "one-command" }));
jest.mock("expo-router", () => ({
  router: { back: jest.fn(), canGoBack: () => true, replace: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ date: "2026-12-18" }),
  useNavigation: () => ({ addListener: () => () => {} }),
}));
jest.mock("@/features/auth/session", () => ({ hosted: true }));
jest.mock("@/features/auth/HostedGate", () => ({
  useAccount: () => ({
    user: { id: "me" },
    group: { id: "home", ownerId: "me" },
  }),
}));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));
jest.mock("@/api/client", () => ({
  APIError: class extends Error {
    status: number;
    constructor(message: string, status: number) {
      super(message);
      this.status = status;
    }
  },
  attachEventFile: jest.fn(),
  checkEvent: jest.fn(),
  listDocuments: jest.fn(),
  listGroupMembers: jest.fn(),
  saveEvent: jest.fn(),
}));
const attach = jest.mocked(attachEventFile);
const save = jest.mocked(saveEvent);
const file = (name: string) =>
  ({ id: name, name, contentType: "application/pdf", size: 10 }) as never;
const press = (name: string) =>
  fireEvent.press(screen.getByRole("button", { name }));

async function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  render(
    <QueryClientProvider client={client}>
      <EventScreen />
    </QueryClientProvider>,
  );
  fireEvent.changeText(await screen.findByLabelText("Event title"), "Concert");
}
function add(name: string) {
  press("Add attachment");
  press("Choose a PDF, Word or Excel file");
  act(() => mockUpload.mock.calls.at(-1)![3](file(name)));
}
async function reviewAndSave() {
  press("Review event");
  fireEvent.press(
    await screen.findByRole("button", { name: "Save shared event" }),
  );
}
beforeEach(() => {
  jest.clearAllMocks();
  mockBusy = false;
  jest
    .mocked(listDocuments)
    .mockResolvedValue({ documents: [], revision: 0 } as never);
  jest.mocked(listGroupMembers).mockResolvedValue([]);
  jest.mocked(checkEvent).mockResolvedValue({
    documentId: "",
    concerns: [],
    confirmationRequired: false,
  });
  save.mockResolvedValue({ id: "event" } as never);
  attach.mockReset().mockResolvedValue(file("any"));
});

test("chosen files are attached only after the event is saved", async () => {
  await mount();
  add("Ticket.pdf");
  add("Wrong.pdf");
  press("Open Ticket.pdf");
  expect(mockOpen).toHaveBeenCalledWith(file("Ticket.pdf"), "inline");
  press("Remove Wrong.pdf");
  press("Review event");
  expect(
    screen.getByText(/Attachments shared with both parents: Ticket.pdf/),
  ).toBeTruthy();
  expect(attach).not.toHaveBeenCalled();
  fireEvent.press(
    await screen.findByRole("button", { name: "Save shared event" }),
  );
  await waitFor(() => expect(router.back).toHaveBeenCalled());
  expect(attach.mock.calls).toEqual([["event", "Ticket.pdf"]]);
});

test("an unknown attach result retries the same event instead of adding another", async () => {
  attach.mockRejectedValueOnce(new Error("offline"));
  await mount();
  add("Ticket.pdf");
  await reviewAndSave();
  fireEvent.press(
    await screen.findByRole("button", { name: "Retry same event" }),
  );
  await waitFor(() => expect(router.back).toHaveBeenCalled());
  expect(save.mock.calls[1]).toEqual(save.mock.calls[0]);
  expect(attach).toHaveBeenCalledTimes(2);
});

test("a refused file does not send the saved event back for another save", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  attach.mockRejectedValueOnce(
    new APIError("This file is unavailable.", 404, "resource_unavailable"),
  );
  await mount();
  add("Gone.pdf");
  add("Ticket.pdf");
  await reviewAndSave();
  await waitFor(() => expect(router.back).toHaveBeenCalled());
  expect(save).toHaveBeenCalledTimes(1);
  expect(attach).toHaveBeenCalledTimes(2);
  expect(alert.mock.calls[0][1]).toContain("Gone.pdf could not be attached");
});

test("review waits for an upload that is still running", async () => {
  mockBusy = true;
  await mount();
  expect(
    screen.getByRole("button", { name: "Uploading attachment…" }),
  ).toBeDisabled();
});
