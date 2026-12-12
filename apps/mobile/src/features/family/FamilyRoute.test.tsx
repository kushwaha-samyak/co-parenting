import { fireEvent, render, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import { useAccount } from "@/features/auth/HostedGate";
import Family from "../../app/(tabs)/family";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/features/auth/HostedGate", () => ({ useAccount: jest.fn() }));
jest.mock("@/features/auth/session", () => ({ hosted: true }));
jest.mock("@/features/notifications/NotificationBell", () => ({ NotificationBell: () => null }));
jest.mock("@/features/profile/AccountMenu", () => ({ AccountMenu: () => null }));

test("signed-in parents reach the gallery from the first card on the Family tab", () => {
  jest.mocked(useAccount).mockReturnValue({} as ReturnType<typeof useAccount>);
  render(<Family />);
  const headers = screen.getAllByRole("header").map((node) => node.props.children);
  expect(headers.indexOf("Gallery")).toBeLessThan(headers.indexOf("Documents"));
  fireEvent.press(screen.getByRole("button", { name: "Open gallery" }));
  expect(router.push).toHaveBeenCalledWith("/gallery");
});

test("the gallery is not offered without an account", () => {
  jest.mocked(useAccount).mockReturnValue(null);
  render(<Family />);
  expect(screen.queryByRole("button", { name: "Open gallery" })).toBeNull();
});
