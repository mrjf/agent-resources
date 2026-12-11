// Defined only by the static Pages build. Local offices use their authenticated API.
declare const AGENTDAY_PAGES: boolean;
export const publicDemo =
  typeof AGENTDAY_PAGES !== "undefined" && AGENTDAY_PAGES;
export function sitePath(path: string) {
  return publicDemo
    ? new URL(path.replace(/^\//, ""), document.baseURI).href
    : path;
}

declare const AGENTDAY_RELEASE: string;
export function fixturePath(name: string) {
  return (
    sitePath("/fixtures/" + name + ".json") +
    (typeof AGENTDAY_RELEASE === "undefined" ? "" : "?v=" + AGENTDAY_RELEASE)
  );
}
