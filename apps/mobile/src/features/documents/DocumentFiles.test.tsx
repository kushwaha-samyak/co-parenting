import { fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { listFiles } from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import { DocumentFiles } from "./DocumentFiles";

const mockTransfer = {
  busy: false,
  message: "",
  canRetry: false,
  cameraDenied: false,
  upload: jest.fn(),
  open: jest.fn(),
  retry: jest.fn(),
  openSettings: jest.fn(),
};
jest.mock("@/features/gallery/useFileTransfer", () => ({
  useFileTransfer: () => mockTransfer,
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/api/client", () => ({ listFiles: jest.fn() }));
jest.mock("@/features/auth/HostedGate", () => ({ useAccount: jest.fn() }));

const client = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
const view = () =>
  render(
    <QueryClientProvider client={client()}>
      <DocumentFiles kind="orders" />
    </QueryClientProvider>,
  );
const file = (id: string, name: string, status = "ready") => ({
  id,
  name,
  status,
  size: 2048,
  contentType: "application/pdf",
  createdAt: "2026-12-15T00:00:00Z",
});

beforeEach(() => {
  jest.clearAllMocks();
  jest
    .mocked(useAccount)
    .mockReturnValue({ user: { id: "me" }, group: { id: "g" } } as never);
});

test("uploads are private and filed under their document type", async () => {
  jest.mocked(listFiles).mockResolvedValue({
    files: [
      file("a", "Parenting orders - final.pdf"),
      file("b", "Old Parenting orders - draft.pdf"),
      file("c", "Parenting orders - scan.pdf", "pending"),
    ],
  } as never);
  view();
  fireEvent.press(
    await screen.findByRole("button", { name: "Open final.pdf" }),
  );
  expect(mockTransfer.open).toHaveBeenCalledWith(
    expect.objectContaining({ id: "a" }),
    "inline",
  );
  expect(screen.queryByText(/draft/)).toBeNull();
  expect(screen.queryByRole("button", { name: "Open scan.pdf" })).toBeNull();
  expect(screen.getByText(/Upload not finished/)).toBeTruthy();
  expect(jest.mocked(listFiles).mock.calls[0][1]).toMatchObject({
    scope: "personal",
    q: "Parenting orders - ",
  });
  fireEvent.press(screen.getByRole("button", { name: "Upload a file" }));
  expect(mockTransfer.upload).toHaveBeenCalledWith(
    "files",
    undefined,
    "Parenting orders - ",
  );
});

test("a failed list is not shown as empty", async () => {
  jest.mocked(listFiles).mockRejectedValue(new Error("offline"));
  view();
  expect(
    await screen.findByText("Your uploaded files could not be loaded."),
  ).toBeTruthy();
  expect(screen.queryByText("No files uploaded yet.")).toBeNull();
});

test("without an account, upload explains itself instead of failing", () => {
  jest.mocked(useAccount).mockReturnValue(null);
  view();
  expect(screen.getByText(/Sign in to upload files/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Upload a file" })).toBeNull();
  expect(listFiles).not.toHaveBeenCalled();
});
