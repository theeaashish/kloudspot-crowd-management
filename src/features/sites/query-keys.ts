export const siteKeys = {
  list: (sessionId: number | null) =>
    ["protected", sessionId, "sites"] as const,
};
