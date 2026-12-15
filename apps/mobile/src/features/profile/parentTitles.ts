import { useDevicePreference } from "./devicePreference";

export const titleOptions = ["Mum", "Dad", "name"] as const;
export type ParentTitles = { mine?: "Mum" | "Dad"; theirs?: "Mum" | "Dad" };
const word = (value?: (typeof titleOptions)[number]) =>
  value === "name" ? undefined : value;

/** Mum and Dad are only ever the adult's own choice, never inferred. */
export function useParentTitles() {
  const mine = useDevicePreference("parent-title-mine", titleOptions);
  const theirs = useDevicePreference("parent-title-theirs", titleOptions);
  const { reload: reloadMine } = mine;
  const { reload: reloadTheirs } = theirs;
  const reload = () => {
    reloadMine();
    reloadTheirs();
  };
  return {
    mine,
    theirs,
    reload,
    chosen: !!mine.value && !!theirs.value,
    titles: { mine: word(mine.value), theirs: word(theirs.value) },
  };
}
