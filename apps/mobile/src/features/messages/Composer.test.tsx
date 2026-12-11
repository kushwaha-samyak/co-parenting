import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { Composer } from "./Composer";
import type { components } from "@/api/openapi.gen";

type Check = components["schemas"]["CheckResult"];
const calm: Check = {
  level: "calm",
  blocked: false,
  confirmationRequired: false,
  issues: [],
  suggestion: "",
  leftOut: [],
};

test("preserves the draft after a failed send and retries the same command", async () => {
  const send = jest
    .fn()
    .mockRejectedValueOnce(
      new Error("Connection interrupted. Retry the same message."),
    )
    .mockResolvedValueOnce(undefined);
  render(
    <Composer
      check={async () => calm}
      send={send}
      makeCommandId={() => "stable-command"}
    />,
  );
  fireEvent.changeText(screen.getByLabelText("Subject"), "School hat");
  fireEvent.changeText(
    screen.getByLabelText("Message"),
    "Could you pack the hat?",
  );
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Send message" })).toBeEnabled(),
  );
  fireEvent.press(screen.getByRole("button", { name: "Send message" }));
  await screen.findByText("Connection interrupted. Retry the same message.");
  expect(screen.getByLabelText("Message")).toHaveDisplayValue(
    "Could you pack the hat?",
  );
  fireEvent.press(screen.getByRole("button", { name: "Retry same message" }));
  await screen.findByText("Message sent");
  expect(send).toHaveBeenNthCalledWith(
    1,
    {
      subject: "School hat",
      body: "Could you pack the hat?",
      confirmed: false,
    },
    "stable-command",
  );
  expect(send).toHaveBeenNthCalledWith(
    2,
    {
      subject: "School hat",
      body: "Could you pack the hat?",
      confirmed: false,
    },
    "stable-command",
  );
});

test("requires confirmation for warnings and sends the reviewed original wording", async () => {
  const warning: Check = {
    ...calm,
    level: "harsh",
    confirmationRequired: true,
    issues: [
      {
        code: "insult",
        category: "Tone",
        reason: "Harsh words can escalate conflict.",
      },
    ],
    suggestion: "Could we discuss the arrangements?",
    leftOut: ["You are lazy."],
  };
  const send = jest.fn().mockResolvedValue(undefined);
  render(
    <Composer
      check={async () => warning}
      send={send}
      makeCommandId={() => "warned-command"}
    />,
  );
  fireEvent.changeText(screen.getByLabelText("Message"), "You are lazy.");
  await screen.findByText("Harsh words can escalate conflict.");
  expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
  fireEvent.press(
    screen.getByRole("checkbox", { name: "I have reviewed the concerns" }),
  );
  fireEvent.press(screen.getByRole("button", { name: "Send message" }));
  await screen.findByText("Message sent");
  expect(send).toHaveBeenCalledWith(
    { subject: "", body: "You are lazy.", confirmed: true },
    "warned-command",
  );
});

test("blocks abusive wording and checks the suggested replacement before enabling send", async () => {
  const abusive: Check = {
    ...calm,
    level: "abusive",
    blocked: true,
    issues: [
      { code: "abuse", category: "Abusive", reason: "Reword the message." },
    ],
    suggestion: "Could we discuss the arrangements?",
  };
  const check = jest
    .fn()
    .mockResolvedValueOnce(abusive)
    .mockResolvedValue(calm);
  const send = jest.fn();
  render(
    <Composer check={check} send={send} makeCommandId={() => "replacement"} />,
  );
  fireEvent.changeText(screen.getByLabelText("Subject"), "Handover");
  fireEvent.changeText(screen.getByLabelText("Message"), "Fuck you");
  await screen.findByText("Cannot send this wording");
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
  fireEvent.press(
    screen.getByRole("button", { name: "Use suggested message" }),
  );
  await screen.findByText("Calm and clear");
  expect(check).toHaveBeenLastCalledWith(
    { subject: "Handover", body: abusive.suggestion },
    expect.anything(),
  );
  expect(screen.getByRole("button", { name: "Send message" })).toBeEnabled();
  expect(screen.getByLabelText("Subject")).toHaveDisplayValue("Handover");
  expect(send).not.toHaveBeenCalled();
});

test("retains input and offers retry when message checks are unavailable", async () => {
  const check = jest
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(calm);
  render(
    <Composer check={check} send={jest.fn()} makeCommandId={() => "unused"} />,
  );
  fireEvent.changeText(screen.getByLabelText("Message"), "Please pack the hat");
  await screen.findByText(
    "Message check unavailable. Keep your draft and retry.",
  );
  expect(screen.getByLabelText("Message")).toHaveDisplayValue(
    "Please pack the hat",
  );
  expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
  fireEvent.press(screen.getByRole("button", { name: "Retry message check" }));
  await screen.findByText("Calm and clear");
});

test("clears a definitive server rejection when the parent revises the draft", async () => {
  const send = jest.fn().mockRejectedValue(
    Object.assign(new Error("The server rejected this wording."), {
      status: 422,
    }),
  );
  render(
    <Composer
      check={async () => calm}
      send={send}
      makeCommandId={() => "rejected-command"}
    />,
  );
  fireEvent.changeText(screen.getByLabelText("Message"), "Please pack the hat");
  await screen.findByText("Calm and clear");
  fireEvent.press(screen.getByRole("button", { name: "Send message" }));
  await screen.findByText("The server rejected this wording.");
  fireEvent.changeText(
    screen.getByLabelText("Message"),
    "Could you pack the school hat please?",
  );
  expect(screen.queryByText("The server rejected this wording.")).toBeNull();
  expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
  await screen.findByText("Calm and clear");
});

test("rechecks a changed applied plan and requires a fresh confirmation", async () => {
  const oldCheck: Check = {
    ...calm,
    documentId: "old-plan",
    level: "plan_legal",
    confirmationRequired: true,
    issues: [
      { code: "notice", category: "Your plan", reason: "48 hours notice" },
    ],
  };
  const newCheck: Check = {
    ...oldCheck,
    documentId: "new-plan",
    issues: [
      { code: "notice", category: "Your plan", reason: "72 hours notice" },
    ],
  };
  const check = jest
    .fn()
    .mockResolvedValueOnce(oldCheck)
    .mockResolvedValue(newCheck);
  const send = jest
    .fn()
    .mockRejectedValueOnce(
      Object.assign(new Error("The applied document changed."), {
        status: 409,
        code: "stale_plan",
      }),
    )
    .mockResolvedValue(undefined);
  const makeCommandId = jest
    .fn()
    .mockReturnValueOnce("old-command")
    .mockReturnValueOnce("new-command");
  render(<Composer check={check} send={send} makeCommandId={makeCommandId} />);
  fireEvent.changeText(
    screen.getByLabelText("Message"),
    "Could we swap tomorrow?",
  );
  await screen.findByText("48 hours notice");
  fireEvent.press(
    screen.getByRole("checkbox", { name: "I have reviewed the concerns" }),
  );
  fireEvent.press(screen.getByRole("button", { name: "Send message" }));
  await screen.findByText("72 hours notice");
  expect(screen.getByLabelText("Message")).toHaveDisplayValue(
    "Could we swap tomorrow?",
  );
  expect(
    screen.getByRole("checkbox", { name: "I have reviewed the concerns" }),
  ).not.toBeChecked();
  expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
  expect(send).toHaveBeenNthCalledWith(
    1,
    {
      subject: "",
      body: "Could we swap tomorrow?",
      confirmed: true,
      checkedDocumentId: "old-plan",
    },
    "old-command",
  );
  fireEvent.press(
    screen.getByRole("checkbox", { name: "I have reviewed the concerns" }),
  );
  fireEvent.press(screen.getByRole("button", { name: "Send message" }));
  await screen.findByText("Message sent");
  expect(send).toHaveBeenNthCalledWith(
    2,
    {
      subject: "",
      body: "Could we swap tomorrow?",
      confirmed: true,
      checkedDocumentId: "new-plan",
    },
    "new-command",
  );
});
