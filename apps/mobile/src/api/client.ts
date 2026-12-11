import { Platform } from "react-native";
import type { components } from "./openapi.gen";

type Schemas = components["schemas"];
export type LocalParent = "alex" | "jordan";
const baseURL =
  process.env.EXPO_PUBLIC_API_URL ??
  (Platform.OS === "android"
    ? "http://10.0.2.2:8080"
    : "http://127.0.0.1:8080");

export class APIError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (init.signal?.aborted) controller.abort();
  init.signal?.addEventListener("abort", abort);
  const timer = setTimeout(abort, 10000);
  try {
    const response = await fetch(baseURL + path, {
      ...init,
      signal: controller.signal,
    });
    if (!response.ok) {
      const error = (await response.json()) as Schemas["Error"];
      throw new APIError(error.message, response.status, error.code);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
    init.signal?.removeEventListener("abort", abort);
  }
}

export function checkDraft(input: Schemas["CheckInput"], signal: AbortSignal) {
  return request<Schemas["CheckResult"]>("/api/v1/message-checks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal,
  });
}

export function listMessages(parent: LocalParent, signal: AbortSignal) {
  return request<Schemas["Message"][]>("/api/v1/messages", {
    headers: { "X-Local-Parent": parent },
    signal,
  });
}

export async function sendMessage(
  parent: LocalParent,
  draft: Schemas["Draft"],
  commandId: string,
) {
  try {
    return await request<Schemas["Message"]>("/api/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Local-Parent": parent,
        "Idempotency-Key": commandId,
      },
      body: JSON.stringify(draft),
    });
  } catch (error) {
    if (error instanceof APIError) throw error;
    throw new Error("Connection interrupted. Retry the same message.");
  }
}

export function listDocuments(parent: LocalParent, signal: AbortSignal) {
  return request<Schemas["DocumentLibrary"]>("/api/v1/documents", {
    headers: { "X-Local-Parent": parent },
    signal,
  });
}
export function saveDocument(
  parent: LocalParent,
  input: Schemas["DocumentInput"],
  commandId: string,
) {
  return request<Schemas["DocumentResult"]>("/api/v1/documents", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Local-Parent": parent,
      "Idempotency-Key": commandId,
    },
    body: JSON.stringify(input),
  });
}
export function applyDocument(
  parent: LocalParent,
  id: string,
  input: Schemas["ApplyDocumentInput"],
  commandId: string,
) {
  return request<Schemas["DocumentResult"]>(
    `/api/v1/documents/${encodeURIComponent(id)}/apply`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Local-Parent": parent,
        "Idempotency-Key": commandId,
      },
      body: JSON.stringify(input),
    },
  );
}
export function getCareMonth(
  parent: LocalParent,
  month: string,
  signal: AbortSignal,
) {
  return request<Schemas["CareMonth"]>(
    `/api/v1/care-calendar?month=${encodeURIComponent(month)}`,
    {
      headers: { "X-Local-Parent": parent },
      signal,
    },
  );
}

export function listEvents(
  parent: LocalParent,
  month: string,
  signal: AbortSignal,
) {
  return request<Schemas["CalendarEvent"][]>(
    `/api/v1/events?month=${encodeURIComponent(month)}`,
    { headers: { "X-Local-Parent": parent }, signal },
  );
}
export function checkEvent(
  parent: LocalParent,
  input: Schemas["EventInput"],
  signal: AbortSignal,
) {
  return request<Schemas["EventReview"]>("/api/v1/event-checks", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Local-Parent": parent },
    body: JSON.stringify(input),
    signal,
  });
}
export function saveEvent(
  parent: LocalParent,
  input: Schemas["EventInput"],
  key: string,
) {
  return request<Schemas["CalendarEvent"]>("/api/v1/events", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Local-Parent": parent,
      "Idempotency-Key": key,
    },
    body: JSON.stringify(input),
  });
}
export function listSwaps(
  parent: LocalParent,
  month: string,
  signal: AbortSignal,
) {
  return request<Schemas["CareSwap"][]>(
    `/api/v1/swaps?month=${encodeURIComponent(month)}`,
    { headers: { "X-Local-Parent": parent }, signal },
  );
}
export function checkSwap(
  parent: LocalParent,
  input: Schemas["SwapInput"],
  signal: AbortSignal,
) {
  return request<Schemas["SwapPreview"]>("/api/v1/swap-checks", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Local-Parent": parent },
    body: JSON.stringify(input),
    signal,
  });
}
export function requestSwap(
  parent: LocalParent,
  input: Schemas["SwapInput"],
  key: string,
) {
  return request<Schemas["CareSwap"]>("/api/v1/swaps", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Local-Parent": parent,
      "Idempotency-Key": key,
    },
    body: JSON.stringify(input),
  });
}
export function decideSwap(
  parent: LocalParent,
  id: string,
  input: Schemas["SwapDecisionInput"],
  key: string,
) {
  return request<Schemas["CareSwap"]>(
    `/api/v1/swaps/${encodeURIComponent(id)}/decision`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Local-Parent": parent,
        "Idempotency-Key": key,
      },
      body: JSON.stringify(input),
    },
  );
}
