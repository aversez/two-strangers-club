// From the project root: node --env-file=.env scripts/check-venice.ts
import { checkVenice, VENICE_MODEL } from "../src/lib/venice.server.ts";

try {
  console.log(VENICE_MODEL, await checkVenice());
} catch (error) {
  const message = error instanceof Error ? error.message : "";
  const safe = /^(VENICE_[A-Z0-9_]+|NETWORK_BLOCKED)$/.test(message);
  console.error(VENICE_MODEL, safe ? message : "CONNECTION_FAILED");
  process.exitCode = 1;
}
