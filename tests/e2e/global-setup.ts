import { resetRateLimits } from "./helpers";

export default async function globalSetup() {
  await resetRateLimits();
}
