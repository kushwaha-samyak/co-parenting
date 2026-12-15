import { createContext, useContext } from "react";
import type { LocalParent } from "@/api/client";
import type { components } from "@/api/openapi.gen";

// Separate from HostedGate so the shared header can read the account without
// importing the gate that renders it.
export type Account = {
  user: components["schemas"]["User"];
  group: components["schemas"]["Group"];
  selectGroup: (id: string) => void;
  signOut: () => void;
};
export const AccountContext = createContext<Account | null>(null);
export function useAccount() {
  return useContext(AccountContext);
}
export const ParentContext = createContext<LocalParent | null>(null);
export function useSignedInParent() {
  return useContext(ParentContext);
}
