import { Suspense, useState } from "react";
import { Text, View } from "react-native";
import { act, render, screen } from "@testing-library/react-native";
import { useLinking } from "expo-router/build/fork/useLinking.native";

const url = "commonground://event?date=2026-12-18";
let ready: boolean;
let started: Promise<void>;
let start: () => void;
let resolveLink: (url: string) => void;
let link: Promise<string>;
const prefixes = ["commonground://"];
const container = { current: null };
const getInitialURL = () => link;
const subscribe = () => () => {};

function Container() {
  const [lastLink, setLastLink] = useState<string>();
  const { getInitialState } = useLinking(
    container as never,
    { enabled: true, prefixes, getInitialURL, subscribe } as never,
    setLastLink as never,
  );
  useState(() => void getInitialState());
  return <Text>Last link: {lastLink ?? "none"}</Text>;
}
function SlowScreen() {
  if (!ready) throw started;
  return null;
}

beforeEach(() => {
  ready = false;
  started = new Promise((resolve) => {
    start = () => {
      ready = true;
      resolve();
    };
  });
  link = new Promise((resolve) => (resolveLink = resolve));
});

test("a link found before the first screen mounts is recorded after it, without a warning", async () => {
  const warnings = jest.spyOn(console, "error").mockImplementation(() => {});
  render(
    <View>
      <Suspense fallback={<Text>Starting</Text>}>
        <Container />
        <SlowScreen />
      </Suspense>
    </View>,
  );
  expect(screen.getByText("Starting")).toBeTruthy();
  await act(async () => resolveLink(url));
  await act(async () => start());
  expect(await screen.findByText(/^Last link: .*event\?date=2026-12-18/)).toBeTruthy();
  expect(
    warnings.mock.calls.filter(([text]) => /mounted yet/.test(String(text))),
  ).toEqual([]);
  warnings.mockRestore();
});

test("a link found after the first screen mounts is recorded straight away", async () => {
  render(<Container />);
  expect(screen.getByText("Last link: none")).toBeTruthy();
  await act(async () => resolveLink(url));
  expect(await screen.findByText(/^Last link: .*event\?date=2026-12-18/)).toBeTruthy();
});
