import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
export function adminAccess(data: string) {
  const path = join(data, "admin.key");
  try {
    writeFileSync(path, randomBytes(32).toString("base64url"), {
      flag: "wx",
      mode: 0o600,
    });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
  }
  const secret = readFileSync(path, "utf8").trim();
  const session = createHmac("sha256", secret)
    .update("agentday-admin-cookie")
    .digest("hex");
  const cookieName =
    "agentday_admin_" +
    createHmac("sha256", secret).update("office").digest("hex").slice(0, 10);
  const equal = (a: string, b: string) =>
    a.length === b.length &&
    Buffer.byteLength(a) === Buffer.byteLength(b) &&
    timingSafeEqual(Buffer.from(a), Buffer.from(b));
  return {
    verify: (key: string) => equal(key, secret),
    cookie:
      cookieName + "=" + session + "; Path=/api; HttpOnly; SameSite=Strict",
    authenticated: (req: Request) => {
      const value = new Bun.CookieMap(req.headers.get("cookie") ?? "").get(
        cookieName,
      );
      return !!value && equal(value, session);
    },
  };
}
if (import.meta.main) {
  const data = resolve(
    process.env.HR_DATA_DIR ??
      join(
        import.meta.dir,
        "../.data",
        Bun.argv.includes("--demo") ? "demo" : "office",
      ),
  );
  const key = readFileSync(join(data, "admin.key"), "utf8").trim();
  const url =
    "http://127.0.0.1:" + (process.env.HR_PORT ?? 4317) + "/#admin=" + key;
  if (Bun.argv.includes("--print")) console.log(url);
  else {
    const command =
      process.platform === "darwin" ? ["open", url] : ["xdg-open", url];
    const p = Bun.spawn(command);
    process.exit(await p.exited);
  }
}
