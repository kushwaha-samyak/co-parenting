import {
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { currentProfile, updateProfilePhoto } from "@/api/client";
import { ProfileScreen } from "./ProfileScreen";
import { router } from "expo-router";
jest.mock("@/api/client", () => ({
  currentProfile: jest.fn(),
  updateProfilePhoto: jest.fn(),
}));
jest.mock("expo-image-picker", () => ({
  launchImageLibraryAsync: jest.fn().mockResolvedValue({ canceled: true }),
}));
jest.mock("expo-image-manipulator", () => ({
  ImageManipulator: {},
  SaveFormat: { JPEG: "jpeg" },
}));
jest.mock("expo-router", () => ({ router: { back: jest.fn() } }));
jest.mock("expo-image", () => ({ Image: "Image" }));
const profile = {
  email: "alice@example.test",
  name: "Alice",
  photoSource: "google" as const,
  photoUrl: "https://lh3.googleusercontent.com/a",
  googlePhotoAvailable: true,
};
function view() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <ProfileScreen />
    </QueryClientProvider>,
  );
  return client;
}
test("returns from the profile through an accessible icon without a full-width Back label", async () => {
  jest.mocked(currentProfile).mockResolvedValue(profile);
  jest.mocked(router.back).mockClear();
  const client = view();
  await screen.findByText("Alice");
  expect(screen.queryByText("Back")).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Go back" }));
  expect(router.back).toHaveBeenCalledTimes(1);
  client.clear();
});
test("shows verified profile and persists photo removal", async () => {
  jest.mocked(currentProfile).mockResolvedValue(profile);
  jest
    .mocked(updateProfilePhoto)
    .mockResolvedValue({ ...profile, photoSource: "none", photoUrl: "" });
  const client = view();
  await screen.findByText("Alice");
  fireEvent.press(screen.getByRole("button", { name: "Remove photo" }));
  await waitFor(() =>
    expect(updateProfilePhoto).toHaveBeenCalledWith({ source: "none" }),
  );
  await screen.findByText("No profile photo selected");
  client.clear();
});
test("failed profile loads offer retry without claiming an empty profile", async () => {
  jest.mocked(currentProfile).mockRejectedValue(new Error("offline"));
  const client = view();
  await screen.findByRole("button", { name: "Retry profile" });
  expect(screen.queryByText("No profile photo selected")).toBeNull();
  client.clear();
});

test("cancelling the system picker leaves the persisted photo unchanged", async () => {
  jest.mocked(currentProfile).mockResolvedValue(profile);
  jest.mocked(updateProfilePhoto).mockClear();
  const client = view();
  await screen.findByText("Alice");
  fireEvent.press(screen.getByRole("button", { name: "Upload a photo" }));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Upload a photo" }),
    ).toBeEnabled(),
  );
  expect(updateProfilePhoto).not.toHaveBeenCalled();
  client.clear();
});
test("a failed photo save keeps the current photo and provides recovery feedback", async () => {
  jest.mocked(currentProfile).mockResolvedValue(profile);
  jest.mocked(updateProfilePhoto).mockRejectedValueOnce(new Error("offline"));
  const client = view();
  await screen.findByText("Alice");
  fireEvent.press(screen.getByRole("button", { name: "Remove photo" }));
  await screen.findByText(
    "Your photo could not be saved. Check your connection and try again.",
  );
  expect(screen.getByLabelText("Your profile photo")).toBeTruthy();
  client.clear();
});
