import { useDevicePreference } from "./devicePreference";

export const approaches = {
  coparenting: {
    name: "Co-parenting",
    detail: "You talk regularly and make most plans together.",
  },
  parallel: {
    name: "Parallel parenting",
    detail:
      "You each parent in your own way, and keep contact brief and focused on your child.",
  },
} as const;
export type Approach = keyof typeof approaches;
export const approachIds = Object.keys(approaches) as Approach[];

export function useParentingApproach() {
  const { value, ...preference } = useDevicePreference(
    "parenting-approach",
    approachIds,
  );
  return { approach: value, ...preference };
}
