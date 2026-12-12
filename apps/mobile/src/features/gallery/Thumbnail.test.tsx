import { render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Thumbnail } from "./Thumbnail";
import { fileDownload } from "@/api/client";

jest.mock("expo-image", () => ({ Image: "Image" }));
jest.mock("@/api/client", () => ({ fileDownload: jest.fn() }));
jest.mock("@/features/auth/HostedGate", () => ({
  useAccount: () => ({ user: { id: "replacement-parent" }, group: { id: "workspace" } }),
}));
const record = { id: "file", groupId: "workspace", ownerId: "replacement-parent", name: "photo.jpg",
  contentType: "image/jpeg", status: "ready" as const, size: 8, checksum: "sum", revision: 1,
  canEdit: true, canDelete: true, createdAt: "2026-12-13" };
let cleanup: (() => void) | undefined;
afterEach(() => cleanup?.());
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  client.setQueryData(["file-link", "workspace", "file"], { url: "https://files.example.test/previous-account-lease", expiresIn: 600 });
  const view = render(<QueryClientProvider client={client}><Thumbnail record={record} /></QueryClientProvider>);
  return cleanup = () => { view.unmount(); client.clear(); };
}

test("does not reuse a previous account's signed lease while current access is being checked", () => {
  jest.mocked(fileDownload).mockImplementation(() => new Promise(() => {}));
  const dispose = mount();
  expect(screen.queryByLabelText("Preview of photo.jpg")).toBeNull();
  dispose();
});

test("renders newly authorized private bytes without native disk or memory caching", async () => {
  jest.mocked(fileDownload).mockResolvedValue({ url: "https://files.example.test/current-lease", expiresIn: 600 });
  const dispose = mount();
  const image = await screen.findByLabelText("Preview of photo.jpg");
  expect(image.props.source).toEqual({ uri: "https://files.example.test/current-lease" });
  expect(image.props.cachePolicy).toBe("none");
  dispose();
});
