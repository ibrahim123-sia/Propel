module.exports=[105556,a=>{"use strict";var b=a.i(490665);let c=Symbol.for("__cloudflare-context__");function d(a={async:!1}){return a.async?f():function(){let a=e();if(a)return a;if(function(){let a=globalThis;return a.__NEXT_DATA__?.nextExport===!0}())throw Error("\n\nERROR: `getCloudflareContext` has been called in sync mode in either a static route or at the top level of a non-static one, both cases are not allowed but can be solved by either:\n  - make sure that the call is not at the top level and that the route is not static\n  - call `getCloudflareContext({async: true})` to use the `async` mode\n  - avoid calling `getCloudflareContext` in the route\n");throw Error(h)}()}function e(){return globalThis[c]}async function f(){let a=e();if(a)return a;{var b;let a=await g();return b=a,globalThis[c]=b,a}}async function g(a){let{getPlatformProxy:c}=await (0,b.trackDynamicImport)(import(`${"__wrangler".replaceAll("_","")}`)),d=a?.environment??process.env.NEXT_DEV_WRANGLER_ENV,{env:e,cf:f,ctx:g}=await c({...a,envFiles:[],environment:d});return{env:e,cf:f,ctx:g}}let h=`

ERROR: \`getCloudflareContext\` has been called without having called \`initOpenNextCloudflareForDev\` from the Next.js config file.
You should update your Next.js config file as shown below:

   \`\`\`
   // next.config.mjs

   import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

   initOpenNextCloudflareForDev();

   const nextConfig = { ... };
   export default nextConfig;
   \`\`\`

`;a.s(["getCloudflareContext",0,d],647537),a.i(647537),a.s(["getCloudflareContext",0,d],105556)}];

//# sourceMappingURL=1ymn_%40opennextjs_cloudflare_dist_api_index_07x8rg5mtuhk7.js.map