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

test("reviews timed duration and the exact other parent before a group invitation", async () => {
  const check = jest
    .fn()
    .mockResolvedValue({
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
        email: "second@example.invalid",
      }}
      inviteAvailable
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
      name: "Send a calendar invitation to Second parent (second@example.invalid)",
    }),
  );
  fireEvent.press(screen.getByRole("button", { name: "Review event" }));
  await screen.findByRole("button", { name: "Save shared event" });
  expect(
    screen.getByText(/Calendar invitation: second@example.invalid/),
  ).toBeOnTheScreen();
  fireEvent.press(screen.getByRole("button", { name: "Save shared event" }));
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        durationMinutes: 45,
        inviteParents: true,
        invitedParentId: "parent-b",
        invitedParentEmail: "second@example.invalid",
      }),
      "group-invite",
    ),
  );
});
