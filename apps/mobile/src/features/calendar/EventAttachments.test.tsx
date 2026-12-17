import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { attachEventFile, listEventAttachments } from "@/api/client";
import { EventAttachments } from "./EventAttachments";

const mockOpen = jest.fn();
const mockUpload = jest.fn();
let mockSignedIn = true;
jest.mock("@/features/gallery/useFileTransfer", () => ({
  useFileTransfer: () => ({
    busy: false,
    message: "",
    open: mockOpen,
    upload: mockUpload,
  }),
}));
jest.mock("@/features/auth/HostedGate", () => ({
  useAccount: () =>
    mockSignedIn ? { user: { id: "me" }, group: { id: "home" } } : null,
}));
jest.mock("@/api/client", () => ({
  APIError: class extends Error {},
  attachEventFile: jest.fn(),
  listEventAttachments: jest.fn(),
}));
const list = jest.mocked(listEventAttachments);
const attach = jest.mocked(attachEventFile);
const ticket = {
  id: "file",
  name: "Ticket.pdf",
  contentType: "application/pdf",
  size: 2048,
} as never;

function mount() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  render(
    <QueryClientProvider client={client}>
      <EventAttachments eventId="event" />
    </QueryClientProvider>,
  );
}
const press = (name: string) =>
  fireEvent.press(screen.getByRole("button", { name }));
beforeEach(() => {
  jest.resetAllMocks();
  mockSignedIn = true;
  list.mockResolvedValue([]);
});

test("one tap opens an attached file", async () => {
  list.mockResolvedValue([ticket]);
  mount();
  fireEvent.press(
    await screen.findByRole("button", { name: "Open Ticket.pdf" }),
  );
  expect(list).toHaveBeenCalledWith("event", expect.anything());
  expect(mockOpen).toHaveBeenCalledTimes(1);
  expect(mockOpen).toHaveBeenCalledWith(ticket, "inline");
});

test("sharing is explained before choosing, and a failed attach keeps the upload", async () => {
  attach.mockRejectedValueOnce(new Error("offline")).mockResolvedValue(ticket);
  mount();
  await screen.findByText("No attachments yet.");
  press("Add attachment");
  expect(
    screen.getByText("Both parents can open files you attach here."),
  ).toBeTruthy();
  press("Choose a PDF, Word or Excel file");
  expect(mockUpload).toHaveBeenCalledWith(
    "files",
    undefined,
    "",
    expect.any(Function),
  );
  act(() => mockUpload.mock.calls[0][3](ticket));
  const retry = await screen.findByRole("button", {
    name: "Retry attaching Ticket.pdf",
  });
  list.mockResolvedValue([ticket]);
  fireEvent.press(retry);
  await screen.findByRole("button", { name: "Open Ticket.pdf" });
  expect(attach.mock.calls).toEqual([
    ["event", "file"],
    ["event", "file"],
  ]);
  expect(mockUpload).toHaveBeenCalledTimes(1);
});

test("a list that cannot be confirmed shows no files and can be retried", async () => {
  list.mockRejectedValueOnce(new Error("offline")).mockResolvedValue([ticket]);
  mount();
  await screen.findByText("Attachments could not be loaded.");
  expect(screen.queryByRole("button", { name: "Add attachment" })).toBeNull();
  press("Retry attachments");
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Open Ticket.pdf" }),
    ).toBeTruthy(),
  );
});

test("signed-out use explains why there are no attachments", () => {
  mockSignedIn = false;
  mount();
  expect(screen.getByText("Sign in to add or open attachments.")).toBeTruthy();
  expect(list).not.toHaveBeenCalled();
});
