/** A startup failure with the step that threw. The message is safe to show; it must not include secrets. */
export class StartupError extends Error {
  readonly step: string;

  constructor(step: string, cause: unknown) {
    super(publicErrorMessage(cause));
    this.name = 'StartupError';
    this.step = step;
  }
}

export function asStartupError(step: string, error: unknown): StartupError {
  if (error instanceof StartupError) return error;
  return new StartupError(step, error);
}

export function logInit(step: string, detail?: string): void {
  const extra = detail ? `: ${detail}` : '';
  console.info(`[kusja] ${step}${extra}`);
}

function publicErrorMessage(cause: unknown): string {
  const raw = cause instanceof Error ? cause.message : String(cause);
  return raw.replace(/\s+/g, ' ').slice(0, 400);
}
