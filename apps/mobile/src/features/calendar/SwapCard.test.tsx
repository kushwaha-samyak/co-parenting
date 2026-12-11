import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { SwapCard } from "./SwapCard";
import type { components } from "@/api/openapi.gen";
const swap: components["schemas"]["CareSwap"] = {
  id: "swap-one",
  date: "2026-12-18",
  reason: "Could I take care for the concert?",
  requester: "alex",
  recipient: "jordan",
  start: "2026-12-18T17:00:00+11:00",
  end: "2026-12-19T17:00:00+11:00",
  from: "jordan",
  to: "alex",
  documentId: "plan-one",
  noticeHours: 72,
  createdAt: "2026-12-11T00:00:00Z",
  version: 1,
  status: "requested",
  requestMessageId: "written-one",
};
const props = {
  swap,
  timezone: "Australia/Melbourne",
  documentId: "plan-one",
  now: new Date("2026-12-11T00:00:00Z"),
  makeCommandId: () => "decision-once",
  onChanged: jest.fn(),
  onRefresh: jest.fn(),
  onLockChange: jest.fn(),
};
test("never offers the requester an agreement action", () => {
  render(<SwapCard {...props} parent="alex" decide={jest.fn()} />);
  expect(screen.getByText("Waiting for Jordan")).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Agree to care swap" }),
  ).toBeNull();
});
test("recipient explicitly agrees and retries an uncertain decision with the original key", async () => {
  const decide = jest
    .fn()
    .mockRejectedValueOnce(new Error("lost response"))
    .mockResolvedValue(undefined);
  const onChanged = jest.fn();
  render(
    <SwapCard
      {...props}
      parent="jordan"
      decide={decide}
      onChanged={onChanged}
    />,
  );
  expect(
    screen.getByRole("button", { name: "Agree to care swap" }),
  ).toBeDisabled();
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I agree to the care change shown above",
    }),
  );
  fireEvent.press(screen.getByRole("button", { name: "Agree to care swap" }));
  await screen.findByText(
    "The result is uncertain. Retry the same decision to recover it.",
  );
  expect(screen.queryByRole("button", { name: "Decline request" })).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Retry same decision" }));
  await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
  expect(decide.mock.calls).toEqual([
    ["swap-one", { decision: "agreed", expectedVersion: 1 }, "decision-once"],
    ["swap-one", { decision: "agreed", expectedVersion: 1 }, "decision-once"],
  ]);
});
