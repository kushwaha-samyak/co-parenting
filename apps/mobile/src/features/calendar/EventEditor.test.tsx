import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { EventEditor } from "./EventEditor";

test("keeps an uncertain shared event frozen and retries the same command", async () => {
  const save = jest
    .fn()
    .mockRejectedValueOnce(new Error("lost response"))
    .mockResolvedValue(undefined);
  const onSaved = jest.fn();
  render(
    <EventEditor
      date="2026-12-18"
      timezone="Australia/Melbourne"
      check={async () => ({
        documentId: "",
        concerns: [],
        confirmationRequired: false,
      })}
      save={save}
      makeCommandId={() => "one-event"}
      onSaved={onSaved}
      onCancel={jest.fn()}
    />,
  );
  fireEvent.changeText(screen.getByLabelText("Event title"), "School concert");
  fireEvent.press(screen.getByRole("button", { name: "Review event" }));
  await screen.findByRole("button", { name: "Save shared event" });
  expect(screen.getByText(/Calendar settings/)).toBeOnTheScreen();
  expect(screen.queryByText(/Push notifications are not connected/)).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Save shared event" }));
  await screen.findByText(
    "The result is uncertain. Retry the same event to recover it.",
  );
  expect(
    screen.getByRole("button", { name: "Back to details" }),
  ).toBeDisabled();
  fireEvent.press(screen.getByRole("button", { name: "Retry same event" }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(save.mock.calls[0]).toEqual(save.mock.calls[1]);
  expect(save.mock.calls[0][0]).toEqual({
    kind: "School",
    title: "School concert",
    date: "2026-12-18",
    endDate: "2026-12-18",
    time: "",
    timezone: "Australia/Melbourne",
    participant: "both",
    notes: "",
    destination: "",
    travelScope: "",
    itineraryShared: false,
    confirmed: false,
    checkedDocumentId: "",
  });
  expect(save.mock.calls[0][1]).toBe("one-event");
});

test("requires review of travel concerns and binds the save to the checked plan", async () => {
  const save = jest.fn().mockResolvedValue(undefined);
  render(
    <EventEditor
      date="2026-12-18"
      timezone="Australia/Melbourne"
      check={async () => ({
        documentId: "reviewed-plan",
        concerns: ["Your applied document requires 21 days of notice."],
        confirmationRequired: true,
      })}
      save={save}
      makeCommandId={() => "trip-one"}
      onSaved={jest.fn()}
      onCancel={jest.fn()}
    />,
  );
  fireEvent.press(screen.getByRole("radio", { name: "Travel" }));
  fireEvent.changeText(
    screen.getByLabelText("Event title"),
    "Trip to Adelaide",
  );
  fireEvent.changeText(screen.getByLabelText("Destination"), "Adelaide");
  fireEvent.press(screen.getByRole("radio", { name: "Interstate" }));
  fireEvent.press(screen.getByRole("button", { name: "Review event" }));
  await screen.findByText("Your applied document requires 21 days of notice.");
  expect(
    screen.getByRole("button", { name: "Save shared event" }),
  ).toBeDisabled();
  fireEvent.press(
    screen.getByRole("checkbox", { name: "I reviewed the event concerns" }),
  );
  fireEvent.press(screen.getByRole("button", { name: "Save shared event" }));
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "Travel",
        travelScope: "interstate",
        destination: "Adelaide",
        checkedDocumentId: "reviewed-plan",
        confirmed: true,
      }),
      "trip-one",
    ),
  );
});

test("reviews a named in-app invitation without requiring a Google connection", async () => {
  const check = jest.fn().mockResolvedValue({
    documentId: "",
    concerns: [],
    confirmationRequired: false,
  });
  const save = jest.fn().mockResolvedValue(undefined);
  render(
    <EventEditor
      date="2027-04-04"
      timezone="Australia/Melbourne"
      otherParent={{
        id: "parent-b",
        name: "Second parent",
      }}
      check={check}
      save={save}
      makeCommandId={() => "group-invite"}
      onSaved={jest.fn()}
      onCancel={jest.fn()}
    />,
  );
  fireEvent.changeText(screen.getByLabelText("Event title"), "School meeting");
  fireEvent.changeText(screen.getByLabelText("Event time"), "15:30");
  fireEvent.changeText(
    screen.getByLabelText("Event duration in minutes"),
    "45",
  );
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "Share with Second parent",
    }),
  );
  fireEvent.press(screen.getByRole("button", { name: "Review event" }));
  await screen.findByRole("button", { name: "Save shared event" });
  expect(screen.getByText(/Invitation: Second parent/)).toBeOnTheScreen();
  fireEvent.press(screen.getByRole("button", { name: "Save shared event" }));
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        durationMinutes: 45,
        inviteParents: true,
        invitedParentId: "parent-b",
        invitationMode: "app",
      }),
      "group-invite",
    ),
  );
});

function editor(overrides: Partial<React.ComponentProps<typeof EventEditor>>) {
  const props = {
    date: "2026-12-18",
    timezone: "Australia/Melbourne",
    check: jest.fn().mockResolvedValue({
      documentId: "plan",
      concerns: [],
      confirmationRequired: false,
    }),
    save: jest.fn().mockResolvedValue(undefined),
    makeCommandId: () => "event",
    onSaved: jest.fn(),
    onCancel: jest.fn(),
    ...overrides,
  };
  render(<EventEditor {...props} />);
  return props;
}
const fill = (label: string, value: string) =>
  fireEvent.changeText(screen.getByLabelText(label), value);
const press = (name: string) =>
  fireEvent.press(screen.getByRole("button", { name }));
const dateProblem =
  "Check the dates, 24-hour time and timezone. The end date must not be earlier than the start.";

test.each<[string, () => void, string]>([
  ["no title", () => {}, "Add an event title."],
  [
    "an impossible date",
    () => {
      fill("Event title", "Concert");
      fill("Event date", "2026-02-30");
    },
    dateProblem,
  ],
  [
    "an unknown timezone",
    () => {
      fill("Event title", "Concert");
      fill("Event timezone", "Nowhere/City");
    },
    dateProblem,
  ],
  [
    "a return before leaving",
    () => {
      fireEvent.press(screen.getByRole("radio", { name: "Travel" }));
      fill("Event title", "Trip");
      fill("Destination", "Adelaide");
      fill("Return date", "2026-12-17");
    },
    dateProblem,
  ],
  [
    "travel without a destination",
    () => {
      fireEvent.press(screen.getByRole("radio", { name: "Travel" }));
      fill("Event title", "Trip");
    },
    "Add the travel destination.",
  ],
])("%s is explained before the event is reviewed", (_, arrange, message) => {
  const { check } = editor({});
  arrange();
  press("Review event");
  expect(screen.getByText(message)).toBeTruthy();
  expect(check).not.toHaveBeenCalled();
});

test.each([
  ["0", false],
  ["1", true],
  ["1440", true],
  ["1441", false],
])("a timed event of %s minutes is accepted: %s", async (minutes, accepted) => {
  const { check } = editor({});
  fill("Event title", "Concert");
  fill("Event time", "17:30");
  fill("Event duration in minutes", minutes);
  press("Review event");
  if (accepted) {
    await screen.findByRole("button", { name: "Save shared event" });
    expect(check).toHaveBeenCalledTimes(1);
  } else {
    expect(
      screen.getByText("Add a duration between 1 and 1440 minutes."),
    ).toBeTruthy();
    expect(check).not.toHaveBeenCalled();
  }
});

test("an unavailable review keeps the details and can be retried", async () => {
  const check = jest
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue({
      documentId: "plan",
      concerns: [],
      confirmationRequired: false,
    });
  editor({ check });
  fill("Event title", "Concert");
  press("Review event");
  await screen.findByText(
    "Event review is unavailable. Your details are kept. Retry.",
  );
  press("Retry event review");
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Save shared event" }),
    ).toBeEnabled(),
  );
  expect(check.mock.calls[1][0]).toEqual(check.mock.calls[0][0]);
});

test("a definite rejection returns to the kept details for another review", async () => {
  const save = jest
    .fn()
    .mockRejectedValue(
      Object.assign(new Error("The applied plan changed."), { status: 409 }),
    );
  const { onSaved } = editor({ save });
  fill("Event title", "Concert");
  press("Review event");
  const button = await screen.findByRole("button", {
    name: "Save shared event",
  });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.press(button);
  await screen.findByText("The applied plan changed.");
  expect(screen.getByLabelText("Event title").props.value).toBe("Concert");
  expect(onSaved).not.toHaveBeenCalled();
});
