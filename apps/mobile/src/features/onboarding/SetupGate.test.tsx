import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import {
  QueryClient,
  QueryClientProvider,
  notifyManager,
} from "@tanstack/react-query";
import { Text } from "react-native";
import { SetupGate } from "./SetupGate";
import {
  getOnboarding,
  getPolicyAcceptance,
  getLocationOptions,
  acceptPolicies,
  setResidence,
  setCareDeclaration,
} from "@/api/client";

jest.mock("@/api/client", () => ({
  APIError: jest.requireActual("@/api/client").APIError,
  getOnboarding: jest.fn(),
  getPolicyAcceptance: jest.fn(),
  getLocationOptions: jest.fn(),
  acceptPolicies: jest.fn(),
  setResidence: jest.fn(),
  setCareDeclaration: jest.fn(),
}));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));
jest.mock("expo-crypto", () => ({
  randomUUID: jest.fn(() => "stable-command"),
}));
const policy = {
  version: "test-v1",
  contentHash: "a".repeat(64),
  privacy: {
    title: "Privacy Notice",
    sections: [
      { title: "Collection", text: "No GPS or address is collected." },
    ],
  },
  terms: {
    title: "Terms of Use",
    sections: [{ title: "Limits", text: "No verified legal authority." }],
  },
};
const careContext = {
  membershipId: "membership-one",
  status: "unset" as const,
  authorityVerified: false as const,
  guidanceAvailable: false as const,
  reviewRequired: true as const,
};
const empty = {
  setupRequired: true,
  residence: undefined,
  ownCareDeclaration: undefined,
  careContext,
};
function view(review = false, onDone = jest.fn()) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
  render(
    <QueryClientProvider client={client}>
      <SetupGate
        review={review}
        onDone={onDone}
        userId="one"
        groupId="workspace"
        onSignOut={jest.fn()}
        onResetWorkspace={jest.fn()}
      >
        <Text>Family content</Text>
      </SetupGate>
    </QueryClientProvider>,
  );
  return client;
}
beforeEach(() => {
  jest
    .mocked(getPolicyAcceptance)
    .mockResolvedValue({ policy, acceptedAt: null });
  jest.mocked(getOnboarding).mockResolvedValue(empty);
  jest.mocked(getLocationOptions).mockResolvedValue({
    version: "2026-12-13.1",
    countries: [
      { code: "AU", name: "Australia" },
      { code: "GB", name: "United Kingdom" },
    ],
    australianSubdivisions: [
      { code: "AU-VIC", name: "Victoria" },
      { code: "AU-NSW", name: "New South Wales" },
    ],
    foreignSubdivisionMode: "self_declared",
  });
});
test("requires separate explicit policy choices and server readback before location setup", async () => {
  const client = view();
  await screen.findByText("Privacy Notice");
  expect(screen.queryByText("Family content")).toBeNull();
  const accept = screen.getByRole("button", { name: "Accept and continue" });
  expect(accept).toBeDisabled();
  fireEvent.press(
    screen.getByRole("checkbox", { name: "I acknowledge the Privacy Notice" }),
  );
  expect(accept).toBeDisabled();
  fireEvent.press(
    screen.getByRole("checkbox", { name: "I agree to the Terms of Use" }),
  );
  jest
    .mocked(acceptPolicies)
    .mockResolvedValue({ policy, acceptedAt: "2026-12-13T00:00:00Z" });
  jest
    .mocked(getPolicyAcceptance)
    .mockResolvedValue({ policy, acceptedAt: "2026-12-13T00:00:00Z" });
  fireEvent.press(accept);
  await screen.findByText("Your usual residence");
  expect(acceptPolicies).toHaveBeenCalledWith(
    {
      version: policy.version,
      contentHash: policy.contentHash,
      privacyAcknowledged: true,
      termsAccepted: true,
    },
    "stable-command",
  );
  client.clear();
});
test("requires country and AU state and retries an unknown residence outcome with the original command", async () => {
  jest
    .mocked(getPolicyAcceptance)
    .mockResolvedValue({ policy, acceptedAt: "2026-12-13T00:00:00Z" });
  jest
    .mocked(setResidence)
    .mockRejectedValueOnce(new Error("unknown outcome"))
    .mockResolvedValue({ revision: 1 });
  const client = view();
  await screen.findByText("Your usual residence");
  expect(screen.getByText("Choose a country to continue.")).toBeVisible();
  expect(screen.getByRole("button", { name: "Save residence" })).toBeDisabled();
  fireEvent.press(screen.getByRole("button", { name: "Residence country" }));
  fireEvent.press(await screen.findByRole("radio", { name: "Australia" }));
  expect(screen.getByRole("button", { name: "Save residence" })).toBeDisabled();
  fireEvent.press(screen.getByRole("radio", { name: "Victoria" }));
  fireEvent.press(screen.getByRole("button", { name: "Save residence" }));
  await screen.findByText(/could not be confirmed/);
  expect(screen.queryByText("Family content")).toBeNull();
  jest.mocked(getOnboarding).mockResolvedValue({
    ...empty,
    residence: {
      location: { countryCode: "AU", subdivision: "AU-VIC" },
      revision: 1,
    },
  });
  fireEvent.press(screen.getByRole("button", { name: "Retry same save" }));
  await screen.findByText("Where care usually takes place");
  expect(setResidence).toHaveBeenCalledTimes(2);
  expect(jest.mocked(setResidence).mock.calls[0]).toEqual(
    jest.mocked(setResidence).mock.calls[1],
  );
  client.clear();
});
test("blocks family content on unavailable setup and only opens after both persisted declarations", async () => {
  jest
    .mocked(getPolicyAcceptance)
    .mockResolvedValue({ policy, acceptedAt: "2026-12-13T00:00:00Z" });
  jest.mocked(getOnboarding).mockRejectedValueOnce(new Error("unavailable"));
  const client = view();
  await screen.findByText("Setup could not be checked");
  expect(screen.queryByText("Family content")).toBeNull();
  jest.mocked(getOnboarding).mockResolvedValue({
    ...empty,
    setupRequired: false,
    residence: {
      location: { countryCode: "AU", subdivision: "AU-VIC" },
      revision: 1,
    },
    ownCareDeclaration: {
      location: { countryCode: "AU", subdivision: "AU-NSW" },
      revision: 1,
    },
  });
  fireEvent.press(screen.getByRole("button", { name: "Retry setup check" }));
  await screen.findByText("Family content");
  client.clear();
});

test("requires a separate care declaration with current membership and allows an honest uncertain path", async () => {
  jest
    .mocked(getPolicyAcceptance)
    .mockResolvedValue({ policy, acceptedAt: "2026-12-13T00:00:00Z" });
  const residence = {
    location: { countryCode: "AU", subdivision: "AU-VIC" },
    revision: 1,
  };
  jest.mocked(getOnboarding).mockResolvedValue({ ...empty, residence });
  const client = view();
  await screen.findByText("Where care usually takes place");
  expect(
    screen.getByRole("button", { name: "Save care declaration" }),
  ).toBeDisabled();
  fireEvent.press(screen.getByRole("button", { name: "Care country" }));
  fireEvent.press(await screen.findByRole("radio", { name: "Australia" }));
  fireEvent.press(screen.getByRole("radio", { name: "New South Wales" }));
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "The care location is uncertain, disputed or spans jurisdictions",
    }),
  );
  expect(
    screen.getByRole("button", { name: "Save care declaration" }),
  ).toBeDisabled();
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "The care location is uncertain, disputed or spans jurisdictions",
    }),
  );
  jest.mocked(setCareDeclaration).mockResolvedValue({ revision: 1 });
  jest.mocked(getOnboarding).mockResolvedValue({
    ...empty,
    setupRequired: false,
    residence,
    ownCareDeclaration: {
      location: { countryCode: "AU", subdivision: "AU-NSW" },
      revision: 1,
    },
  });
  fireEvent.press(
    screen.getByRole("button", { name: "Save care declaration" }),
  );
  await screen.findByText("Family content");
  await waitFor(() =>
    expect(setCareDeclaration).toHaveBeenCalledWith(
      "workspace",
      {
        location: { countryCode: "AU", subdivision: "AU-NSW" },
        expectedRevision: 0,
        membershipId: "membership-one",
      },
      "stable-command",
    ),
  );
  client.clear();
});

test("a foreign residence requires a declared region or an explicit not-applicable choice", async () => {
  jest
    .mocked(getPolicyAcceptance)
    .mockResolvedValue({ policy, acceptedAt: "2026-12-13T00:00:00Z" });
  const client = view();
  await screen.findByText("Your usual residence");
  fireEvent.press(screen.getByRole("button", { name: "Residence country" }));
  fireEvent.press(await screen.findByRole("radio", { name: "United Kingdom" }));
  expect(screen.getByRole("button", { name: "Save residence" })).toBeDisabled();
  fireEvent.changeText(
    screen.getByLabelText("Residence state or region (required)"),
    "   ",
  );
  expect(screen.getByRole("button", { name: "Save residence" })).toBeDisabled();
  fireEvent.changeText(
    screen.getByLabelText("Residence state or region (required)"),
    "England",
  );
  expect(screen.getByRole("button", { name: "Save residence" })).toBeEnabled();
  fireEvent.press(screen.getByRole("button", { name: "Residence country" }));
  fireEvent.press(await screen.findByRole("radio", { name: "Australia" }));
  expect(screen.getByRole("button", { name: "Save residence" })).toBeDisabled();
  expect(screen.queryByText("England")).toBeNull();
  client.clear();
});

test("keeps navigation mounted during setup revalidation and blocks it on failure", async () => {
  const declaration = {
    location: { countryCode: "AU", subdivision: "AU-VIC" },
    revision: 1,
  };
  jest.mocked(getPolicyAcceptance).mockResolvedValue({
    policy,
    acceptedAt: "2026-12-13T00:00:00Z",
  });
  jest.mocked(getOnboarding).mockResolvedValue({
    ...empty,
    setupRequired: false,
    residence: declaration,
    ownCareDeclaration: declaration,
  });
  const client = view();
  await screen.findByText("Family content");
  let failRead!: (error: Error) => void;
  jest.mocked(getOnboarding).mockImplementation(
    () =>
      new Promise((_, reject) => {
        failRead = reject;
      }),
  );
  notifyManager.setScheduler(queueMicrotask);
  try {
    await act(async () => {
      void client.refetchQueries({ queryKey: ["governance-onboarding"] });
    });
    await waitFor(() => expect(client.isFetching()).toBe(1));
    expect(screen.getByText("Family content")).toBeVisible();
    await act(async () => {
      failRead(new Error("unavailable"));
    });
    await screen.findByText("Setup could not be checked");
    expect(screen.queryByText("Family content")).toBeNull();
  } finally {
    notifyManager.setScheduler((callback) => setTimeout(callback, 0));
    client.clear();
  }
});

test("completed location review keeps policies optional and back/done directly reachable", async () => {
  const declaration = {
    location: { countryCode: "AU", subdivision: "AU-VIC" },
    revision: 1,
  };
  jest
    .mocked(getPolicyAcceptance)
    .mockResolvedValue({ policy, acceptedAt: "2026-12-13T00:00:00Z" });
  jest
    .mocked(getOnboarding)
    .mockResolvedValue({
      ...empty,
      setupRequired: false,
      residence: declaration,
      ownCareDeclaration: declaration,
    });
  const done = jest.fn();
  const client = view(true, done);
  await screen.findByText("Location and policies");
  expect(screen.queryByText("Privacy Notice")).toBeNull();
  fireEvent.press(
    screen.getByRole("button", { name: "Read privacy and terms" }),
  );
  expect(screen.getByText("Privacy Notice")).toBeVisible();
  fireEvent.press(
    screen.getByRole("button", { name: "Read privacy and terms" }),
  );
  expect(screen.queryByText("Privacy Notice")).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Go back" }));
  expect(done).toHaveBeenCalledTimes(1);
  fireEvent.press(screen.getByRole("button", { name: "Update residence" }));
  expect(
    screen.getByRole("radio", { name: "Victoria", checked: true }),
  ).toBeVisible();
  fireEvent.press(screen.getByRole("button", { name: "Cancel changes" }));
  fireEvent.press(screen.getByRole("button", { name: "Done" }));
  expect(done).toHaveBeenCalledTimes(2);
  client.clear();
});
