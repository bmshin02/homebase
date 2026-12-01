/** Placeholder for engine functions whose issue hasn't landed yet. */
export function notImplemented(issue: string): never {
  throw new Error(`Not implemented yet (see ${issue})`);
}
