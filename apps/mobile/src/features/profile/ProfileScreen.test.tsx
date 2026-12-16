import {
  act,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  currentProfile,
  updateProfilePhoto,
  updateProfileName,
} from "@/api/client";
import { ProfileScreen } from "./ProfileScreen";
import { router } from "expo-router";
jest.mock("@/features/notifications/phoneRegistration", () => ({
  unregisterPhoneReminders: async () => {},
}));
jest.mock("@/api/client", () => ({
  currentProfile: jest.fn(),
  updateProfilePhoto: jest.fn(),
  updateProfileName: jest.fn(),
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
  userId: "account-alice",
  email: "alice@example.test",
  name: "Alice",
  photoSource: "google" as const,
  photoUrl: "https://lh3.googleusercontent.com/a",
  googlePhotoAvailable: true,
};
test("saves an edited display name while retaining the read-only user ID", async () => {
  jest.mocked(currentProfile).mockResolvedValue(profile);
  jest
    .mocked(updateProfileName)
    .mockResolvedValue({ ...profile, name: "Alex 李" });
  const client = view();
  await screen.findByText("Alice");
  fireEvent.press(screen.getByRole("button", { name: "Account details" }));
  expect(screen.getByText("User ID: account-alice")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Edit name" }));
  fireEvent.changeText(screen.getByLabelText("Your name"), "  Alex 李  ");
  fireEvent.press(screen.getByRole("button", { name: "Save name" }));
  await waitFor(() =>
    expect(updateProfileName).toHaveBeenCalledWith({ name: "Alex 李" }),
  );
  await screen.findByText("Alex 李");
  expect(screen.getByText("Name updated.")).toBeVisible();
  expect(screen.getByText("User ID: account-alice")).toBeTruthy();
  client.clear();
});

test("keeps the entered name and current identity when a save fails", async () => {
  jest.mocked(currentProfile).mockResolvedValue(profile);
  jest.mocked(updateProfileName).mockRejectedValueOnce(new Error("offline"));
  const client = view();
  await screen.findByText("Alice");
  fireEvent.press(screen.getByRole("button", { name: "Account details" }));
  fireEvent.press(screen.getByRole("button", { name: "Edit name" }));
  fireEvent.changeText(screen.getByLabelText("Your name"), "Alex");
  fireEvent.press(screen.getByRole("button", { name: "Save name" }));
  await screen.findByText(
    "Your name could not be saved. Check your connection and retry.",
  );
  expect(screen.getByDisplayValue("Alex")).toBeTruthy();
  expect(screen.getByText("Alice")).toBeTruthy();
  expect(screen.getByText("User ID: account-alice")).toBeTruthy();
  client.clear();
});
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
  fireEvent.press(screen.getByRole("button", { name: "Change photo" }));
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
  fireEvent.press(screen.getByRole("button", { name: "Change photo" }));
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
  fireEvent.press(screen.getByRole("button", { name: "Change photo" }));
  fireEvent.press(screen.getByRole("button", { name: "Remove photo" }));
  await screen.findByText(
    "Your photo could not be saved. Check your connection and try again.",
  );
  expect(screen.getByLabelText("Your profile photo")).toBeTruthy();
  client.clear();
});

test("profile keeps photo choices and technical account details out of the initial view", async () => {
  jest.mocked(currentProfile).mockResolvedValue(profile);
  const client = view();
  await screen.findByText("Alice");
  expect(screen.queryByText("User ID: account-alice")).toBeNull();
  expect(screen.queryByRole("button", { name: "Remove photo" })).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Change photo" }));
  expect(screen.getByRole("button", { name: "Upload a photo" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Remove photo" })).toBeVisible();
  fireEvent.press(screen.getByRole("button", { name: "Change photo" }));
  expect(screen.queryByRole("button", { name: "Remove photo" })).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Account details" }));
  expect(screen.getByText("User ID: account-alice")).toBeVisible();
  client.clear();
});

test("a photo save shows progress until the API confirms the saved result", async () => {
  jest.mocked(currentProfile).mockResolvedValue(profile);
  let finish!: (result: typeof profile) => void;
  jest.mocked(updateProfilePhoto).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const client = view();
  await screen.findByText("Alice");
  fireEvent.press(screen.getByRole("button", { name: "Change photo" }));
  fireEvent.press(screen.getByRole("button", { name: "Use Google photo" }));
  expect(await screen.findByLabelText("Saving profile")).toBeVisible();
  expect(screen.getByRole("button", { name: "Change photo" })).toBeDisabled();
  expect(screen.queryByText("Photo updated.")).toBeNull();
  await act(async () => {
    finish(profile);
  });
  await screen.findByText("Photo updated.");
  expect(screen.queryByLabelText("Saving profile")).toBeNull();
  client.clear();
});
