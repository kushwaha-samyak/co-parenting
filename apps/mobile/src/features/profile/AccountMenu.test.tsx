import { Keyboard } from "react-native";
import { router } from "expo-router";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { currentProfile, updateProfilePhoto } from "@/api/client";
import { ProfileScreen } from "./ProfileScreen";
import { useAccount } from "@/features/auth/account";
import { SafetyContext } from "@/ui/Screen";
import { AccountMenu } from "./AccountMenu";

jest.mock("@/features/notifications/phoneRegistration", () => ({
  unregisterPhoneReminders: async () => {},
}));
jest.mock("@/features/auth/account", () => ({ useAccount: jest.fn() }));
jest.mock("@/features/auth/session", () => ({ hosted: true }));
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
const session = jest.requireMock("@/features/auth/session");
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
  jest.clearAllMocks();
  session.hosted = true;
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
function openMenu() {
  fireEvent.press(screen.getByRole("button", { name: "Open account menu" }));
}

test("opens from a plain button to the saved profile name and photo", async () => {
  const dispose = view();
  expect(screen.queryByText("Parent")).toBeNull();
  expect(screen.queryByLabelText("Your account photo")).toBeNull();
  openMenu();
  expect(await screen.findByRole("header", { name: "Parent" })).toBeTruthy();
  expect(screen.getByText("parent@example.test")).toBeTruthy();
  const photo = screen.getByLabelText("Your account photo");
  expect(photo.props.source).toEqual({ uri: profile.photoUrl });
  expect(photo.props.cachePolicy).toBe("none");
  dispose();
});

test("shows the verified email once when the profile name is unavailable", async () => {
  jest.mocked(currentProfile).mockRejectedValue(new Error("offline"));
  const dispose = view();
  openMenu();
  expect(
    await screen.findByRole("header", { name: "parent@example.test" }),
  ).toBeTruthy();
  expect(screen.getAllByText("parent@example.test")).toHaveLength(1);
  expect(screen.getByRole("button", { name: "Account settings" })).toBeTruthy();
  dispose();
});

test("falls back to the account icon when the saved image cannot load", async () => {
  const dispose = view();
  openMenu();
  fireEvent(await screen.findByLabelText("Your account photo"), "error", {
    error: "unavailable",
  });
  expect(screen.queryByLabelText("Your account photo")).toBeNull();
  expect(screen.getByRole("header", { name: "Parent" })).toBeTruthy();
  dispose();
});

test("updates the menu immediately when a profile photo is removed", async () => {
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
  fireEvent.press(await screen.findByRole("button", { name: "Change photo" }));
  fireEvent.press(screen.getByRole("button", { name: "Remove photo" }));
  await screen.findByText("No profile photo selected");
  openMenu();
  expect(screen.getByRole("header", { name: "Parent" })).toBeTruthy();
  expect(screen.queryByLabelText("Your account photo")).toBeNull();
  expect(updateProfilePhoto).toHaveBeenCalledWith({ source: "none" });
  result.unmount();
  client.clear();
});

test("never displays a cached name or photo belonging to the previous account", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const first = render(
    <QueryClientProvider client={client}>
      <AccountMenu />
    </QueryClientProvider>,
  );
  openMenu();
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
  openMenu();
  expect(
    screen.getByRole("header", { name: "other@example.test" }),
  ).toBeTruthy();
  expect(screen.queryByText("Parent")).toBeNull();
  expect(screen.queryByLabelText("Your account photo")).toBeNull();
  second.unmount();
  client.clear();
});

test("the menu ends with Quick exit, which closes it and hides the app", () => {
  const safety = { help: jest.fn(), exit: jest.fn() };
  const dispose = view(safety);
  openMenu();
  expect(screen.queryByText("SAFETY TOOLS")).toBeNull();
  expect(screen.queryByRole("button", { name: "Need help now" })).toBeNull();
  const order = screen
    .getAllByText(/^(Account settings|Help & support|Sign out|Quick exit)$/)
    .map((node) => node.props.children);
  expect(order).toEqual([
    "Account settings",
    "Help & support",
    "Sign out",
    "Quick exit",
  ]);
  fireEvent.press(screen.getByRole("button", { name: "Quick exit" }));
  expect(safety.exit).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("parent@example.test")).toBeNull();
  dispose();
});

test("opening the account menu dismisses the form keyboard before choosing a destination", async () => {
  const dismiss = jest.spyOn(Keyboard, "dismiss");
  const dispose = view();
  openMenu();
  expect(dismiss).toHaveBeenCalledTimes(1);
  dispose();
  dismiss.mockRestore();
});

test.each([
  ["Account settings", "/settings"],
  ["Contact us", "/contact"],
  ["About", "/about"],
  ["Help & support", "/support"],
])(
  "%s opens its destination and dismisses the account menu",
  async (label, path) => {
    const dispose = view();
    openMenu();
    fireEvent.press(screen.getByRole("button", { name: label }));
    expect(router.push).toHaveBeenLastCalledWith(path);
    expect(screen.queryByText("parent@example.test")).toBeNull();
    dispose();
  },
);

test("Sign out calls the account owner once and dismisses the menu", async () => {
  const dispose = view();
  openMenu();
  fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
  expect(account.signOut).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("parent@example.test")).toBeNull();
  dispose();
});

test("signed-in builds show no menu until the account is verified", () => {
  jest.mocked(useAccount).mockReturnValue(null);
  session.hosted = true;
  const dispose = view();
  expect(
    screen.queryByRole("button", { name: "Open account menu" }),
  ).toBeNull();
  dispose();
});

test("the local preview offers the menu without inventing an account", () => {
  jest.mocked(useAccount).mockReturnValue(null);
  session.hosted = false;
  const safety = { help: jest.fn(), exit: jest.fn() };
  const dispose = view(safety);
  openMenu();
  fireEvent.press(screen.getByRole("button", { name: "Quick exit" }));
  expect(safety.exit).toHaveBeenCalledTimes(1);
  openMenu();
  expect(screen.getByRole("header", { name: "Local preview" })).toBeTruthy();
  expect(screen.getByText("No account is signed in.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  expect(currentProfile).not.toHaveBeenCalled();
  fireEvent.press(screen.getByRole("button", { name: "Account settings" }));
  expect(router.push).toHaveBeenLastCalledWith("/settings");
  dispose();
});
