/**
 * Stands in for @sparticuz/chromium and puppeteer-core in builds that are not for Vercel
 * (next.config.ts), so those bundles never include them. Never called there.
 */
const notBundled = {};
export default notBundled;
