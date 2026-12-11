import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { ApplyReview } from "./ApplyReview";
import type { components } from "@/api/openapi.gen";
const document: components["schemas"]["ParentingDocument"] = {
  id: "doc-one",
  kind: "plan",
  title: "School plan",
  signedDate: "2026-12-01",
  sourceText: "Week about.",
  version: 1,
  reviewedAt: "2026-12-11T00:00:00Z",
  reviewedBy: "alex",
  status: "reference",
  rules: {
    anchorDate: "2026-12-07",
    anchorParent: "alex",
    timezone: "Australia/Melbourne",
    handoverTime: "15:15",
    handoverLocation: "School",
    noticeHours: 72,
    callDays: [],
    callTime: "",
    travelNoticeDays: 14,
    informationNoticeDays: 7,
    interstateItineraryRequired: true,
    overseasConsentRequired: true,
    noChildMessenger: true,
    overrides: [],
  },
};
test("requires review of the selected version and recovers an uncertain apply with the same command", async () => {
  const apply = jest
    .fn()
    .mockRejectedValueOnce(new Error("lost response"))
    .mockResolvedValue(undefined);
  const onApplied = jest.fn();
  render(
    <ApplyReview
      document={document}
      revision={3}
      apply={apply}
      makeCommandId={() => "apply-once"}
      onApplied={onApplied}
      onClose={jest.fn()}
      onRefresh={jest.fn()}
    />,
  );
  expect(
    screen.getByRole("button", { name: "Apply reviewed rules" }),
  ).toBeDisabled();
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I reviewed this version and want to replace the applied rules",
    }),
  );
  fireEvent.press(screen.getByRole("button", { name: "Apply reviewed rules" }));
  await screen.findByText(
    "The result is uncertain. Retry the same apply to recover it.",
  );
  expect(
    screen.getByRole("button", { name: "Back to library" }),
  ).toBeDisabled();
  fireEvent.press(screen.getByRole("button", { name: "Retry same apply" }));
  await waitFor(() => expect(onApplied).toHaveBeenCalledTimes(1));
  expect(apply.mock.calls).toEqual([
    ["doc-one", { confirmed: true, expectedRevision: 3 }, "apply-once"],
    ["doc-one", { confirmed: true, expectedRevision: 3 }, "apply-once"],
  ]);
});

test("requires fresh confirmation after a library refresh changes the revision", () => {
  const props = {
    document,
    revision: 3,
    apply: jest.fn(),
    makeCommandId: () => "unused",
    onApplied: jest.fn(),
    onClose: jest.fn(),
    onRefresh: jest.fn(),
  };
  const { rerender } = render(<ApplyReview {...props} />);
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I reviewed this version and want to replace the applied rules",
    }),
  );
  rerender(<ApplyReview {...props} revision={4} />);
  expect(
    screen.getByRole("button", { name: "Apply reviewed rules" }),
  ).toBeDisabled();
});

test("waits for a successful library reload before leaving a stale review", async () => {
  let resolve: (value: unknown) => void = () => {};
  const pending = new Promise((resolvePromise) => {
    resolve = resolvePromise;
  });
  const onClose = jest.fn();
  render(
    <ApplyReview
      document={document}
      revision={3}
      apply={jest
        .fn()
        .mockRejectedValue(
          Object.assign(new Error("stale"), {
            status: 409,
            code: "library_changed",
          }),
        )}
      makeCommandId={() => "stale-command"}
      onApplied={jest.fn()}
      onClose={onClose}
      onRefresh={() => pending}
    />,
  );
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I reviewed this version and want to replace the applied rules",
    }),
  );
  fireEvent.press(screen.getByRole("button", { name: "Apply reviewed rules" }));
  await screen.findByText(
    "The library changed. Reload it and review the current version before applying.",
  );
  fireEvent.press(
    screen.getByRole("button", { name: "Reload document library" }),
  );
  expect(onClose).not.toHaveBeenCalled();
  resolve(undefined);
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
});
