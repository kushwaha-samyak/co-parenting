import { render } from "@testing-library/react-native";
import { router } from "expo-router";
import CalendarReturn from "@/app/calendar-connect";
jest.mock("expo-router", () => ({
  router: { dismissTo: jest.fn() },
  Redirect: () => null,
}));
jest.mock("@/ui/Screen", () => ({
  Screen: ({ children }: { children: React.ReactNode }) => children,
}));
test("OAuth return resumes the existing connection screen without another manual step", () => {
  render(<CalendarReturn />);
  expect(router.dismissTo).toHaveBeenCalledWith("/calendar-connections");
});
