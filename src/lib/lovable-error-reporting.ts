type Diagnostic = { message: string };
declare global {
  interface Window {
    __lovableEvents?: {
      captureException?: (
        error: string,
        context: { source: string },
        options: { handled: boolean; severity: "error"; mechanism: "react_error_boundary" },
      ) => void;
    };
    __lovableReportRuntimeError?: (payload: Diagnostic) => void;
  }
}

// Use a closed set of labels. Never serialize thrown values, request URLs,
// route parameters, stack traces, response bodies or caller-supplied context.
export function errorLabel(error: unknown): string {
  if (error instanceof Response) return `HTTP ${error.status}`;
  if (error instanceof TypeError) return "Type error";
  if (error instanceof RangeError) return "Range error";
  if (error instanceof SyntaxError) return "Syntax error";
  return "Application error";
}

export function reportLovableError(error: unknown) {
  if (typeof window === "undefined") return;
  const message = errorLabel(error);
  window.__lovableEvents?.captureException?.(
    message,
    { source: "react_error_boundary" },
    { mechanism: "react_error_boundary", handled: false, severity: "error" },
  );
  window.__lovableReportRuntimeError?.({ message });
}
