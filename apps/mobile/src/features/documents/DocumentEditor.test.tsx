import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { DocumentEditor } from "./DocumentEditor";
import type { components } from "@/api/openapi.gen";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
type Input = components["schemas"]["DocumentInput"];
const reviewed: Input = {
  kind: "plan",
  title: "Reviewed school arrangements",
  signedDate: "2026-12-01",
  sourceText:
    "Week about, Monday 15:15 at school. Changes need 72 hours notice.",
  rules: {
    anchorDate: "2026-12-07",
    anchorParent: "alex",
    timezone: "Australia/Melbourne",
    handoverTime: "15:15",
    handoverLocation: "School",
    noticeHours: 72,
    callDays: [0, 3],
    callTime: "18:00",
    travelNoticeDays: 14,
    interstateItineraryRequired: true,
    overseasConsentRequired: true,
    noChildMessenger: true,
    informationNoticeDays: 7,
    overrides: [],
  },
  confirmed: false,
  apply: false,
  expectedRevision: 4,
};
function review() {
  fireEvent.press(
    screen.getByRole("button", { name: "Continue to care pattern" }),
  );
  fireEvent.press(
    screen.getByRole("button", { name: "Continue to other terms" }),
  );
  fireEvent.press(screen.getByRole("button", { name: "Review document" }));
}
test("saves an explicitly reviewed reference without changing the applied plan", async () => {
  const save = jest.fn().mockResolvedValue(undefined);
  render(
    <DocumentEditor
      initial={reviewed}
      revision={4}
      save={save}
      makeCommandId={() => "save-one"}
      onCancel={jest.fn()}
      onSaved={jest.fn()}
      onRefresh={jest.fn()}
    />,
  );
  review();
  expect(screen.getByText("72 hours before changes")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Save reference document" }),
  ).toBeDisabled();
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I checked these rules against the source",
    }),
  );
  fireEvent.press(
    screen.getByRole("button", { name: "Save reference document" }),
  );
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith(
      { ...reviewed, confirmed: true },
      "save-one",
    ),
  );
});

test("keeps an uncertain save frozen and retries its original body and command", async () => {
  const save = jest
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(undefined);
  const onSaved = jest.fn();
  render(
    <DocumentEditor
      initial={reviewed}
      revision={4}
      save={save}
      makeCommandId={() => "original-command"}
      onCancel={jest.fn()}
      onSaved={onSaved}
      onRefresh={jest.fn()}
    />,
  );
  review();
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "Apply this document to care and message checks",
    }),
  );
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I checked these rules against the source",
    }),
  );
  fireEvent.press(
    screen.getByRole("button", { name: "Save and apply document" }),
  );
  await screen.findByText(
    "The save result is uncertain. Retry the same save to recover its result.",
  );
  expect(screen.getByRole("button", { name: "Back to edit" })).toBeDisabled();
  fireEvent.press(screen.getByRole("button", { name: "Retry same save" }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(save.mock.calls[0]).toEqual([
    { ...reviewed, apply: true, confirmed: true },
    "original-command",
  ]);
  expect(save.mock.calls[1]).toEqual(save.mock.calls[0]);
});

test("blocks incomplete source before final review", () => {
  render(
    <DocumentEditor
      revision={0}
      save={jest.fn()}
      makeCommandId={() => "unused"}
      onCancel={jest.fn()}
      onSaved={jest.fn()}
      onRefresh={jest.fn()}
    />,
  );
  fireEvent.press(
    screen.getByRole("button", { name: "Continue to care pattern" }),
  );
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Add a title, source text and a valid signed date.",
  );
  expect(screen.queryByText("Care pattern")).toBeNull();
});

test("requires fresh review when the loaded library revision changes", () => {
  const props = {
    initial: reviewed,
    revision: 4,
    save: jest.fn(),
    makeCommandId: () => "unused",
    onCancel: jest.fn(),
    onSaved: jest.fn(),
    onRefresh: jest.fn(),
  };
  const { rerender } = render(<DocumentEditor {...props} />);
  review();
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I checked these rules against the source",
    }),
  );
  rerender(<DocumentEditor {...props} revision={5} />);
  expect(
    screen.getByRole("checkbox", {
      name: "I checked these rules against the source",
    }),
  ).not.toBeChecked();
  expect(
    screen.getByRole("button", { name: "Save reference document" }),
  ).toBeDisabled();
});

test("a special care period needs both a date and a time, with no default filled in", () => {
  render(
    <DocumentEditor
      initial={{
        ...reviewed,
        rules: {
          ...reviewed.rules,
          overrides: [
            {
              title: "Holiday",
              start: "",
              end: "2026-12-25T15:00:00+11:00",
              parent: "alex",
            },
          ],
        },
      }}
      revision={4}
      save={jest.fn()}
      makeCommandId={() => "unused"}
      onCancel={jest.fn()}
      onSaved={jest.fn()}
      onRefresh={jest.fn()}
    />,
  );
  fireEvent.press(
    screen.getByRole("button", { name: "Continue to care pattern" }),
  );
  fireEvent.press(
    screen.getByRole("button", { name: "Continue to other terms" }),
  );
  const press = (name: string) =>
    fireEvent.press(screen.getByRole("button", { name }));
  const incomplete =
    "Choose a date and a time for the start and end of each special care period.";
  press("Period 1 start time, not chosen");
  fireEvent.press(screen.getByRole("radio", { name: "Hour 15" }));
  press("Use time");
  press("Review document");
  expect(screen.getByRole("alert")).toHaveTextContent(incomplete);
  // The end is stored as an instant and shown in the family timezone.
  press("Period 1 end date, 25 December 2026");
  fireEvent.press(screen.getByRole("radio", { name: "26 December 2026" }));
  press("Use date");
  expect(
    screen.getByRole("button", { name: "Period 1 end time, 15:00" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Period 1 start date, not chosen" }),
  ).toBeTruthy();
});

test("calendar choices save the reviewed dates and period times", async () => {
  const save = jest.fn().mockResolvedValue(undefined);
  render(
    <DocumentEditor
      initial={{
        ...reviewed,
        rules: {
          ...reviewed.rules,
          overrides: [
            {
              title: "Holiday",
              start: "2026-12-24T15:00:00+11:00",
              end: "2026-12-25T15:00:00+11:00",
              parent: "alex",
            },
          ],
        },
      }}
      revision={4}
      save={save}
      makeCommandId={() => "dates"}
      onCancel={jest.fn()}
      onSaved={jest.fn()}
      onRefresh={jest.fn()}
    />,
  );
  const press = (name: string) =>
    fireEvent.press(screen.getByRole("button", { name }));
  const choose = (field: string, day: string) => {
    press(field);
    fireEvent.press(screen.getByRole("radio", { name: day }));
    press("Use date");
  };
  choose("Signed date, 1 December 2026", "2 December 2026");
  press("Continue to care pattern");
  choose("Care start date, 7 December 2026", "14 December 2026");
  press("Continue to other terms");
  press("Period 1 end date, 25 December 2026");
  expect(
    screen.getByRole("radio", { name: "23 December 2026" }),
  ).toBeDisabled();
  fireEvent.press(screen.getByRole("radio", { name: "26 December 2026" }));
  press("Use date");
  press("Review document");
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I checked these rules against the source",
    }),
  );
  press("Save reference document");
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  expect(save.mock.calls[0][0]).toMatchObject({
    signedDate: "2026-12-02",
    rules: {
      anchorDate: "2026-12-14",
      overrides: [
        {
          start: "2026-12-24T15:00:00+11:00",
          end: "2026-12-26T15:00:00+11:00",
        },
      ],
    },
  });
});

test("reviewed care rules use account/co-parent labels rather than demo names", () => {
  render(
    <DocumentEditor
      parentLabels={{ alex: "You", jordan: "Co-parent" }}
      initial={reviewed}
      revision={4}
      save={jest.fn()}
      makeCommandId={() => "unused"}
      onCancel={jest.fn()}
      onSaved={jest.fn()}
      onRefresh={jest.fn()}
    />,
  );
  review();
  expect(screen.queryByText(/Alex|Jordan/)).toBeNull();
  expect(screen.getByText(/Care pattern starts with You/)).toBeVisible();
});

test("care parent selectors are mutually exclusive radios with neutral phrasing", async () => {
  const save = jest.fn().mockResolvedValue(undefined);
  render(
    <DocumentEditor
      initial={{
        ...reviewed,
        rules: {
          ...reviewed.rules,
          overrides: [
            {
              title: "Synthetic test period",
              start: "2026-12-24T04:00:00Z",
              end: "2026-12-25T04:00:00Z",
              parent: "alex",
            },
          ],
        },
      }}
      parentLabels={{ alex: "You", jordan: "Co-parent" }}
      revision={4}
      save={save}
      makeCommandId={() => "test-parent-choice"}
      onCancel={jest.fn()}
      onSaved={jest.fn()}
      onRefresh={jest.fn()}
    />,
  );
  expect(
    screen.getByRole("radio", { name: "Parenting plan", checked: true }),
  ).toBeVisible();
  fireEvent.press(screen.getByRole("radio", { name: "Mediation result" }));
  expect(
    screen.getByRole("radio", { name: "Mediation result", checked: true }),
  ).toBeVisible();
  fireEvent.press(
    screen.getByRole("button", { name: "Continue to care pattern" }),
  );
  expect(
    screen.getByRole("radio", { name: "First week with You", checked: true }),
  ).toBeVisible();
  fireEvent.press(
    screen.getByRole("radio", { name: "First week with Co-parent" }),
  );
  expect(
    screen.getByRole("radio", {
      name: "First week with Co-parent",
      checked: true,
    }),
  ).toBeVisible();
  fireEvent.press(
    screen.getByRole("button", { name: "Continue to other terms" }),
  );
  expect(
    screen.getByRole("radio", { name: "Care in period 1: You", checked: true }),
  ).toBeVisible();
  fireEvent.press(
    screen.getByRole("radio", { name: "Care in period 1: Co-parent" }),
  );
  expect(
    screen.getByRole("radio", {
      name: "Care in period 1: Co-parent",
      checked: true,
    }),
  ).toBeVisible();
  fireEvent.press(screen.getByRole("button", { name: "Review document" }));
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I checked these rules against the source",
    }),
  );
  fireEvent.press(
    screen.getByRole("button", { name: "Save reference document" }),
  );
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  expect(save.mock.calls[0][0].kind).toBe("mediation");
  expect(save.mock.calls[0][0].rules.anchorParent).toBe("jordan");
  expect(save.mock.calls[0][0].rules.overrides[0].parent).toBe("jordan");
});
