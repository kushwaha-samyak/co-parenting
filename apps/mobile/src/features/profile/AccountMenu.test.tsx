import { Keyboard } from "react-native";
import { router } from "expo-router";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { currentProfile, updateProfilePhoto } from "@/api/client";
import { ProfileScreen } from "./ProfileScreen";
import { useAccount } from "@/features/auth/HostedGate";
import { SafetyContext } from "@/ui/Screen";
import { AccountMenu } from "./AccountMenu";

jest.mock("@/features/auth/HostedGate", () => ({ useAccount: jest.fn() }));
jest.mock("@/api/client", () => ({
  currentProfile: jest.fn(),
  updateProfilePhoto: jest.fn(),
}));
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn() },
}));
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock("expo-image-manipulator", () => ({
  ImageManipulator: {},
  SaveFormat: { JPEG: "jpeg" },
}));
jest.mock("expo-image", () => ({ Image: "Image" }));
jest.mock("expo-symbols", () => ({ SymbolView: "SymbolView" }));
const account = {
  user: { id: "parent-a", email: "parent@example.test" },
  group: { id: "family-a", name: "Our family", ownerId: "parent-a" },
  selectGroup: jest.fn(),
  signOut: jest.fn(),
};
const profile = {
  userId: account.user.id,
  email: account.user.email,
  name: "Parent",
  photoSource: "google" as const,
  photoUrl: "https://lh3.googleusercontent.com/account-photo",
  googlePhotoAvailable: true,
};

beforeEach(() => {
  jest.mocked(useAccount).mockReturnValue(account);
  jest.mocked(currentProfile).mockResolvedValue(profile);
});
function view(safety = { exit: jest.fn(), help: jest.fn() }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const result = render(
    <QueryClientProvider client={client}>
      <SafetyContext.Provider value={safety}>
        <AccountMenu />
      </SafetyContext.Provider>
    </QueryClientProvider>,
  );
  return () => {
    result.unmount();
    client.clear();
  };
}
test("shows the saved profile photo inside the account-menu trigger", async () => {
  const dispose = view();
  const photo = await screen.findByLabelText("Your account photo");
  expect(photo.props.source).toEqual({ uri: profile.photoUrl });
  expect(photo.props.cachePolicy).toBe("none");
  fireEvent.press(screen.getByRole("button", { name: "Open account menu" }));
  expect(screen.getByText("Your account")).toBeTruthy();
  dispose();
});

test("falls back to the account icon when the saved image cannot load", async () => {
  const dispose = view();
  fireEvent(await screen.findByLabelText("Your account photo"), "error", {
    error: "unavailable",
  });
  expect(screen.queryByLabelText("Your account photo")).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Open account menu" }));
  expect(screen.getByText("Your account")).toBeTruthy();
  dispose();
});

test("updates the header immediately when a profile photo is removed", async () => {
  jest
    .mocked(updateProfilePhoto)
    .mockResolvedValue({ ...profile, photoSource: "none", photoUrl: "" });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const result = render(
    <QueryClientProvider client={client}>
      <ProfileScreen />
    </QueryClientProvider>,
  );
  await screen.findByLabelText("Your account photo");
  fireEvent.press(screen.getByRole("button", { name: "Change photo" }));
  fireEvent.press(screen.getByRole("button", { name: "Remove photo" }));
  await screen.findByText("No profile photo selected");
  expect(screen.queryByLabelText("Your account photo")).toBeNull();
  expect(updateProfilePhoto).toHaveBeenCalledWith({ source: "none" });
  result.unmount();
  client.clear();
});

test("never displays a cached photo belonging to the previous account", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const first = render(
    <QueryClientProvider client={client}>
      <AccountMenu />
    </QueryClientProvider>,
  );
  await screen.findByLabelText("Your account photo");
  first.unmount();
  jest.mocked(useAccount).mockReturnValue({
    ...account,
    user: { id: "parent-b", email: "other@example.test" },
  });
  jest.mocked(currentProfile).mockImplementation(() => new Promise(() => {}));
  const second = render(
    <QueryClientProvider client={client}>
      <AccountMenu />
    </QueryClientProvider>,
  );
  expect(screen.queryByLabelText("Your account photo")).toBeNull();
  second.unmount();
  client.clear();
});

test("profile safety actions close the menu before opening help or quick exit", async () => {
  const safety = { help: jest.fn(), exit: jest.fn() };
  const dispose = view(safety);
  await screen.findByLabelText("Your account photo");
  expect(screen.queryByRole("button", { name: "Need help now" })).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Open account menu" }));
  fireEvent.press(screen.getByRole("button", { name: "Need help now" }));
  expect(safety.help).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Your account")).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Open account menu" }));
  fireEvent.press(screen.getByRole("button", { name: "Quick exit" }));
  expect(safety.exit).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Your account")).toBeNull();
  dispose();
});

test("opening the account menu dismisses the form keyboard before choosing a destination", async () => {
  const dismiss = jest.spyOn(Keyboard, "dismiss");
  const dispose = view();
  await screen.findByLabelText("Your account photo");
  fireEvent.press(screen.getByRole("button", { name: "Open account menu" }));
  expect(dismiss).toHaveBeenCalledTimes(1);
  dispose();
  dismiss.mockRestore();
});

test.each([
  ["Your profile", "/profile"],
  ["My family", "/family"],
  ["Location and policies", "/setup"],
  ["My records", "/gallery"],
])(
  "%s opens its destination and dismisses the account menu",
  async (label, path) => {
    const dispose = view();
    await screen.findByLabelText("Your account photo");
    fireEvent.press(screen.getByRole("button", { name: "Open account menu" }));
    fireEvent.press(screen.getByRole("button", { name: label }));
    expect(router.push).toHaveBeenLastCalledWith(path);
    expect(screen.queryByText("Your account")).toBeNull();
    dispose();
  },
);

test("Sign out calls the account owner once and dismisses the menu", async () => {
  const dispose = view();
  await screen.findByLabelText("Your account photo");
  fireEvent.press(screen.getByRole("button", { name: "Open account menu" }));
  fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
  expect(account.signOut).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Your account")).toBeNull();
  dispose();
});
