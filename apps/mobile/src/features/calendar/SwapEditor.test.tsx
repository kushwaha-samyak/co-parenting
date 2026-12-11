import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { SwapEditor } from "./SwapEditor";
const preview = {
  start: "2026-12-18T17:00:00+11:00",
  end: "2026-12-19T17:00:00+11:00",
  from: "jordan" as const,
  to: "alex" as const,
  recipient: "jordan" as const,
  noticeHours: 72,
  check: {
    documentId: "plan-one",
    level: "plan_legal",
    blocked: false,
    confirmationRequired: true,
    issues: [
      {
        code: "swap_notice",
        category: "Your plan",
        reason: "Your applied document asks for 72 hours of notice.",
      },
    ],
    suggestion: "",
    leftOut: [],
  },
};
test("keeps a dated swap as a request and requires acknowledgement of the actual notice", async () => {
  const request = jest.fn().mockResolvedValue(undefined);
  render(
    <SwapEditor
      date="2026-12-18"
      timezone="Australia/Melbourne"
      documentId="plan-one"
      check={async () => preview}
      request={request}
      makeCommandId={() => "request-once"}
      onRequested={jest.fn()}
      onCancel={jest.fn()}
    />,
  );
  fireEvent.changeText(
    screen.getByLabelText("Reason for the care request"),
    "Could I take care for the concert?",
  );
  fireEvent.press(screen.getByRole("button", { name: "Review care request" }));
  await screen.findByText("Your applied document asks for 72 hours of notice.");
  expect(
    screen.getByRole("button", { name: "Send care request" }),
  ).toBeDisabled();
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I reviewed the concerns for this request",
    }),
  );
  fireEvent.press(screen.getByRole("button", { name: "Send care request" }));
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      {
        date: "2026-12-18",
        reason: "Could I take care for the concert?",
        confirmed: true,
        checkedDocumentId: "plan-one",
      },
      "request-once",
    ),
  );
  expect(
    screen.getByText("Care stays unchanged until Jordan agrees in writing."),
  ).toBeTruthy();
});
