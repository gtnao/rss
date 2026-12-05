import type { MiddlewareHandler } from "hono";
import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from "jose";

// The header Cloudflare Access puts its proof on that the reader signed in.
const assertionHeader = "cf-access-jwt-assertion";

const closed = (reason: string) =>
  new Response(
    `${reason}\nThis app answers only through Cloudflare Access. See "Cloudflare Access" in the README.\n`,
    { status: 403, headers: { "content-type": "text/plain; charset=utf-8" } },
  );

// The app has no sign-in of its own: Cloudflare Access stands in front of
// it. So that it is never open without Access, not even between a deploy
// and Access being turned on, every request has to prove that it came
// through this copy's Access application. Until the copy is told which that
// is, it answers nothing.
export function accessGuard(): MiddlewareHandler<{ Bindings: Env }> {
  // The keys Access signs with, fetched once and kept.
  let keys: { teamDomain: string; get: JWTVerifyGetKey } | undefined;
  return async (c, next) => {
    // On the developer's own machine there is no Access to come through.
    if (import.meta.env.DEV) {
      return next();
    }
    const teamDomain: string = c.env.ACCESS_TEAM_DOMAIN ?? "";
    const audience: string = c.env.ACCESS_AUD ?? "";
    if (teamDomain === "" || audience === "") {
      return closed("Cloudflare Access is not set up for this app yet.");
    }
    const token = c.req.header(assertionHeader);
    if (token == null) {
      return closed("This request did not come through Cloudflare Access.");
    }
    if (keys?.teamDomain !== teamDomain) {
      keys = {
        teamDomain,
        get: createRemoteJWKSet(new URL("/cdn-cgi/access/certs", teamDomain)),
      };
    }
    if (!(await cameThroughAccess(token, keys.get, { teamDomain, audience }))) {
      return closed("This request's Cloudflare Access proof is not valid.");
    }
    return next();
  };
}

// Whether the proof was signed by the team's Access for this application,
// and is still good.
export async function cameThroughAccess(
  token: string,
  keys: JWTVerifyGetKey,
  expected: { teamDomain: string; audience: string },
): Promise<boolean> {
  try {
    await jwtVerify(token, keys, {
      issuer: expected.teamDomain,
      audience: expected.audience,
    });
    return true;
  } catch {
    return false;
  }
}
