let published: string | null = null;

export function rememberPublishedVersion(version: string): void {
  published = version;
}

export function publishedVersion(): string | null {
  return published;
}
