import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { EventEditor } from "./EventEditor";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

test("chooses a real event date without typing a format", async () => {
  const check = jest
    .fn()
    .mockResolvedValue({
      documentId: "",
      concerns: [],
      confirmationRequired: false,
    });
  render(
    <EventEditor
      date="2026-12-18"
      timezone="Australia/Melbourne"
      check={check}
      save={jest.fn()}
      makeCommandId={() => "date-picker"}
      onSaved={jest.fn()}
      onCancel={jest.fn()}
    />,
  );
  fireEvent.changeText(screen.getByLabelText("Event title"), "Picker meeting");
  fireEvent.press(
    screen.getByRole("button", { name: "Event date, 18 December 2026" }),
  );
  fireEvent.press(screen.getByRole("radio", { name: "24 December 2026" }));
  fireEvent.press(screen.getByRole("button", { name: "Use date" }));
  fireEvent.press(screen.getByRole("button", { name: "Review event" }));
  await waitFor(() =>
    expect(check).toHaveBeenCalledWith(
      expect.objectContaining({
        date: "2026-12-24",
        endDate: "2026-12-24",
        time: "",
        timezone: "Australia/Melbourne",
      }),
      expect.anything(),
    ),
  );
});

test("chooses time, exact duration and timezone while retaining the wire formats", async () => {
  const check = jest
    .fn()
    .mockResolvedValue({
      documentId: "",
      concerns: [],
      confirmationRequired: false,
    });
  render(
    <EventEditor
      date="2026-12-18"
      timezone="Australia/Melbourne"
      check={check}
      save={jest.fn()}
      makeCommandId={() => "time-picker"}
      onSaved={jest.fn()}
      onCancel={jest.fn()}
    />,
  );
  fireEvent.changeText(screen.getByLabelText("Event title"), "Picker meeting");
  fireEvent.press(screen.getByRole("checkbox", { name: "All-day event" }));
  fireEvent.press(screen.getByRole("button", { name: "Event time, 09:00" }));
  fireEvent.press(screen.getByRole("radio", { name: "Hour 15" }));
  fireEvent.press(screen.getByRole("radio", { name: "Minute 30" }));
  fireEvent.press(screen.getByRole("button", { name: "Use time" }));
  fireEvent.press(
    screen.getByRole("button", { name: "Event duration, 30 minutes" }),
  );
  fireEvent.press(screen.getByRole("radio", { name: "Minute 45" }));
  fireEvent.press(screen.getByRole("button", { name: "Use duration" }));
  fireEvent.press(
    screen.getByRole("button", { name: "Event timezone, Australia/Melbourne" }),
  );
  fireEvent.changeText(screen.getByLabelText("Search timezones"), "Brisbane");
  fireEvent.press(screen.getByRole("radio", { name: "Australia/Brisbane" }));
  fireEvent.press(screen.getByRole("button", { name: "Use timezone" }));
  fireEvent.press(screen.getByRole("button", { name: "Review event" }));
  await waitFor(() =>
    expect(check).toHaveBeenCalledWith(
      expect.objectContaining({
        date: "2026-12-18",
        time: "15:30",
        durationMinutes: 45,
        timezone: "Australia/Brisbane",
      }),
      expect.anything(),
    ),
  );
});

test("moving a leaving date past the return explains the adjustment and blocks earlier returns", async () => {
  render(
    <EventEditor
      date="2026-12-18"
      timezone="Australia/Melbourne"
      check={jest.fn()}
      save={jest.fn()}
      makeCommandId={() => "trip-picker"}
      onSaved={jest.fn()}
      onCancel={jest.fn()}
    />,
  );
  fireEvent.press(screen.getByRole("radio", { name: "Travel" }));
  fireEvent.press(
    screen.getByRole("button", { name: "Leaving date, 18 December 2026" }),
  );
  fireEvent.press(screen.getByRole("radio", { name: "24 December 2026" }));
  fireEvent.press(screen.getByRole("button", { name: "Use date" }));
  expect(
    screen.getByText(/Return date moved to 24 December 2026/),
  ).toBeVisible();
  fireEvent.press(
    screen.getByRole("button", { name: "Return date, 24 December 2026" }),
  );
  expect(
    screen.getByRole("radio", { name: "23 December 2026" }),
  ).toBeDisabled();
  expect(screen.getByRole("button", { name: "Previous month" })).toBeDisabled();
});

test.each(["2026-10-04", "2026-04-05"])(
  "does not review skipped or repeated Melbourne time on %s",
  async (date) => {
    const check = jest.fn();
    render(
      <EventEditor
        date={date}
        timezone="Australia/Melbourne"
        check={check}
        save={jest.fn()}
        makeCommandId={() => "dst-picker"}
        onSaved={jest.fn()}
        onCancel={jest.fn()}
      />,
    );
    fireEvent.changeText(screen.getByLabelText("Event title"), "DST meeting");
    fireEvent.press(screen.getByRole("checkbox", { name: "All-day event" }));
    fireEvent.press(screen.getByRole("button", { name: "Event time, 09:00" }));
    fireEvent.press(screen.getByRole("radio", { name: "Hour 2" }));
    fireEvent.press(screen.getByRole("radio", { name: "Minute 30" }));
    fireEvent.press(screen.getByRole("button", { name: "Use time" }));
    fireEvent.press(screen.getByRole("button", { name: "Review event" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      /Daylight-saving changes/,
    );
    expect(check).not.toHaveBeenCalled();
  },
);

test.each([1, 1440])(
  "chooses an exact %i minute duration and clears it for all-day events",
  async (minutes) => {
    const check = jest
      .fn()
      .mockResolvedValue({
        documentId: "",
        concerns: [],
        confirmationRequired: false,
      });
    render(
      <EventEditor
        date="2026-12-18"
        timezone="Australia/Melbourne"
        check={check}
        save={jest.fn()}
        makeCommandId={() => "duration-picker"}
        onSaved={jest.fn()}
        onCancel={jest.fn()}
      />,
    );
    fireEvent.changeText(screen.getByLabelText("Event title"), "Timed meeting");
    fireEvent.press(screen.getByRole("checkbox", { name: "All-day event" }));
    fireEvent.press(
      screen.getByRole("button", { name: "Event duration, 30 minutes" }),
    );
    fireEvent.press(
      screen.getByRole("radio", { name: `Hour ${Math.floor(minutes / 60)}` }),
    );
    fireEvent.press(
      screen.getByRole("radio", { name: `Minute ${minutes % 60}` }),
    );
    if (minutes === 1440)
      expect(screen.getByRole("radio", { name: "Minute 1" })).toBeDisabled();
    fireEvent.press(screen.getByRole("button", { name: "Use duration" }));
    fireEvent.press(screen.getByRole("button", { name: "Review event" }));
    await waitFor(() =>
      expect(check).toHaveBeenLastCalledWith(
        expect.objectContaining({ durationMinutes: minutes }),
        expect.anything(),
      ),
    );
    fireEvent.press(screen.getByRole("button", { name: "Back to details" }));
    fireEvent.press(screen.getByRole("checkbox", { name: "All-day event" }));
    fireEvent.press(screen.getByRole("button", { name: "Review event" }));
    await waitFor(() =>
      expect(check).toHaveBeenLastCalledWith(
        expect.objectContaining({ time: "", durationMinutes: undefined }),
        expect.anything(),
      ),
    );
  },
);

test("zero duration is disabled and cancelled picker changes are discarded", async () => {
  render(
    <EventEditor
      date="2026-12-18"
      timezone="Australia/Melbourne"
      check={jest.fn()}
      save={jest.fn()}
      makeCommandId={() => "cancel-picker"}
      onSaved={jest.fn()}
      onCancel={jest.fn()}
    />,
  );
  fireEvent.press(screen.getByRole("checkbox", { name: "All-day event" }));
  fireEvent.press(
    screen.getByRole("button", { name: "Event duration, 30 minutes" }),
  );
  fireEvent.press(screen.getByRole("radio", { name: "Minute 0" }));
  expect(screen.getByRole("button", { name: "Use duration" })).toBeDisabled();
  fireEvent(screen.getByTestId("modal-frame"), "requestClose");
  expect(
    screen.getByRole("button", { name: "Event duration, 30 minutes" }),
  ).toBeVisible();
  fireEvent.press(
    screen.getByRole("button", { name: "Event timezone, Australia/Melbourne" }),
  );
  fireEvent.changeText(
    screen.getByLabelText("Search timezones"),
    "no-such-city",
  );
  expect(screen.getByText(/No matching timezones/)).toBeVisible();
  fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
  expect(
    screen.getByRole("button", { name: "Event timezone, Australia/Melbourne" }),
  ).toBeVisible();
});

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
  fireEvent.press(screen.getByRole("checkbox", { name: "All-day event" }));
  fireEvent.press(screen.getByRole("button", { name: "Event time, 09:00" }));
  fireEvent.press(screen.getByRole("radio", { name: "Hour 15" }));
  fireEvent.press(screen.getByRole("radio", { name: "Minute 30" }));
  fireEvent.press(screen.getByRole("button", { name: "Use time" }));
  fireEvent.press(screen.getByRole("radio", { name: "45 minutes" }));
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
