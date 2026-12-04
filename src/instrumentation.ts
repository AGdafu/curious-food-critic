// Global server-side error capture. Next.js calls onRequestError for any
// uncaught error during request handling (RSC, route handlers, etc).
import { logError } from "@/lib/log";

export async function register() {
  // Intentionally empty — kept so Next.js loads this module and registers
  // onRequestError below.
}

export async function onRequestError(
  err: unknown,
  request: {
    path?: string;
    method?: string;
    headers?: Record<string, string>;
  }
) {
  logError("request", err, {
    path: request.path,
    method: request.method,
  });
}
