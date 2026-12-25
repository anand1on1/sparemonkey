// Only the named binding in the buyer Worker can reach this gateway.
// There is no HTTP route to this entrypoint on the finder hostname.
import { WorkerEntrypoint } from "cloudflare:workers";
export class BuyerAPI extends WorkerEntrypoint {
  async fetch(request) {
    const u = new URL(request.url);
    if (
      u.hostname !== "shop.internal" ||
      !["/catalogue", "/market"].includes(u.pathname) ||
      !["GET", "POST", "DELETE"].includes(request.method)
    )
      return new Response(null, { status: 403 });
    const stub = this.env.SHOP_STAGING.get(
      this.env.SHOP_STAGING.idFromName("shop-staging-v1"),
    );
    const url = new URL(
      u.pathname === "/market"
        ? "https://storage.invalid/market"
        : "https://storage.invalid/buyer",
    );
    url.search = u.search;
    const headers = new Headers();
    for (const k of ["x-session", "x-client", "x-state"])
      if (request.headers.has(k)) headers.set(k, request.headers.get(k));
    return stub.fetch(url.toString(), {
      method: request.method,
      body: request.body,
      headers,
    });
  }
}
