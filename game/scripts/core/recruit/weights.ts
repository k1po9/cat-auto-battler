import type { SynergyWeighting } from "../contracts/index.ts";

/** D-010, D-011, U-008. The tilt multiplier is undecided, so every cat weighs 1. */
export const uniformWeighting: SynergyWeighting = {
  weightFor() {
    return 1;
  },
};
