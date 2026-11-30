/**
 * propel.syedibrahimali.workers.dev after the move to Vercel (2026-11-30): links already sent
 * out keep working. Every request is sent to the same path and query on the new host; no
 * Next.js runs here, so nothing can hang.
 */
const TARGET = "https://propel-realestate-demo.vercel.app";

export default {
  fetch(request) {
    const url = new URL(request.url);
    // 308 keeps the method and body (a form POST stays a POST); browsers cache it like a 301.
    return Response.redirect(TARGET + url.pathname + url.search, 308);
  },
};
