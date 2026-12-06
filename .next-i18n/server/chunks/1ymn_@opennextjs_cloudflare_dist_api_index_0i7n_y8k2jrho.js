module.exports=[770475,e=>{"use strict";var t=e.i(985264);let n=Symbol.for("__cloudflare-context__");function o(e={async:!1}){return e.async?r():function(){let e=l();if(e)return e;if(function(){let e=globalThis;return e.__NEXT_DATA__?.nextExport===!0}())throw Error("\n\nERROR: `getCloudflareContext` has been called in sync mode in either a static route or at the top level of a non-static one, both cases are not allowed but can be solved by either:\n  - make sure that the call is not at the top level and that the route is not static\n  - call `getCloudflareContext({async: true})` to use the `async` mode\n  - avoid calling `getCloudflareContext` in the route\n");throw Error(i)}()}function l(){return globalThis[n]}async function r(){let e=l();if(e)return e;{var t;let e=await a();return t=e,globalThis[n]=t,e}}async function a(e){let{getPlatformProxy:n}=await (0,t.trackDynamicImport)(import(`${"__wrangler".replaceAll("_","")}`)),o=e?.environment??process.env.NEXT_DEV_WRANGLER_ENV,{env:l,cf:r,ctx:a}=await n({...e,envFiles:[],environment:o});return{env:l,cf:r,ctx:a}}let i=`

ERROR: \`getCloudflareContext\` has been called without having called \`initOpenNextCloudflareForDev\` from the Next.js config file.
You should update your Next.js config file as shown below:

   \`\`\`
   // next.config.mjs

   import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

   initOpenNextCloudflareForDev();

   const nextConfig = { ... };
   export default nextConfig;
   \`\`\`

`;e.s(["getCloudflareContext",0,o],38477),e.i(38477),e.s(["getCloudflareContext",0,o],770475)}];

//# sourceMappingURL=1ymn_%40opennextjs_cloudflare_dist_api_index_0i7n_y8k2jrho.js.map