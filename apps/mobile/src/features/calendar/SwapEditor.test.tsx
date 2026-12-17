import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { SwapEditor } from "./SwapEditor";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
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

const calm = {
  ...preview,
  check: {
    ...preview.check,
    level: "calm",
    confirmationRequired: false,
    issues: [],
  },
};
function editor(overrides: Partial<React.ComponentProps<typeof SwapEditor>>) {
  const props = {
    date: "2026-12-18",
    timezone: "Australia/Melbourne",
    documentId: "plan-one",
    check: jest.fn().mockResolvedValue(calm),
    request: jest.fn().mockResolvedValue(undefined),
    makeCommandId: () => "request-once",
    onRequested: jest.fn(),
    onCancel: jest.fn(),
    ...overrides,
  };
  render(<SwapEditor {...props} />);
  return props;
}
const press = (name: string) =>
  fireEvent.press(screen.getByRole("button", { name }));
const reason = (value: string) =>
  fireEvent.changeText(
    screen.getByLabelText("Reason for the care request"),
    value,
  );

test("a missing reason is explained, and the care date comes from the calendar", async () => {
  const { check } = editor({ date: "2026-02-18" });
  press("Review care request");
  expect(
    screen.getByText("Add a short reason for the request."),
  ).toBeTruthy();
  expect(check).not.toHaveBeenCalled();
  reason("Work trip");
  press("Care request date, 18 February 2026");
  expect(screen.queryByRole("radio", { name: "30 February 2026" })).toBeNull();
  fireEvent.press(screen.getByRole("radio", { name: "28 February 2026" }));
  press("Use date");
  press("Review care request");
  await waitFor(() =>
    expect(check).toHaveBeenCalledWith(
      expect.objectContaining({ date: "2026-02-28" }),
      expect.anything(),
    ),
  );
});

test("blocked wording cannot be sent and returns with the text intact", async () => {
  const { request } = editor({
    check: jest
      .fn()
      .mockResolvedValue({ ...calm, check: { ...calm.check, blocked: true } }),
  });
  reason("Unkind words");
  press("Review care request");
  await screen.findByText("Reword this request before sending.");
  expect(
    screen.getByRole("button", { name: "Send care request" }),
  ).toBeDisabled();
  press("Back to request details");
  expect(
    screen.getByLabelText("Reason for the care request").props.value,
  ).toBe("Unkind words");
  expect(request).not.toHaveBeenCalled();
});

test("a failed review keeps the text and can be retried", async () => {
  const check = jest
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue(calm);
  editor({ check });
  reason("Work trip");
  press("Review care request");
  await screen.findByText(
    "Your request could not be reviewed. Your text is still here. Retry.",
  );
  press("Retry care request review");
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Send care request" }),
    ).toBeEnabled(),
  );
  expect(check).toHaveBeenCalledTimes(2);
});

test("a lost response retries the identical request and blocks discarding", async () => {
  const request = jest
    .fn()
    .mockRejectedValueOnce(new Error("lost response"))
    .mockResolvedValue(undefined);
  const { onRequested } = editor({ request });
  reason("Work trip");
  press("Review care request");
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Send care request" }),
    ).toBeEnabled(),
  );
  press("Send care request");
  await screen.findByText(
    "The result is uncertain. Retry the same care request to recover it.",
  );
  expect(
    screen.getByRole("button", { name: "Discard care request draft" }),
  ).toBeDisabled();
  press("Retry same care request");
  await waitFor(() => expect(onRequested).toHaveBeenCalledTimes(1));
  expect(request.mock.calls[0]).toEqual(request.mock.calls[1]);
});

test("a definite rejection returns to the details with the server's reason", async () => {
  const request = jest
    .fn()
    .mockRejectedValue(
      Object.assign(new Error("The applied plan changed."), { status: 409 }),
    );
  const { onRequested } = editor({ request });
  reason("Work trip");
  press("Review care request");
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Send care request" }),
    ).toBeEnabled(),
  );
  press("Send care request");
  await screen.findByText("The applied plan changed.");
  expect(
    screen.getByLabelText("Reason for the care request").props.value,
  ).toBe("Work trip");
  expect(onRequested).not.toHaveBeenCalled();
});
