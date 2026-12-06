(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["chunks/[root-of-the-server]__0w6s61ptstrfj._.js",951615,(e,t,n)=>{t.exports=e.x("node:buffer",()=>require("node:buffer"))},327094,e=>{"use strict";let t=Symbol.for("__cloudflare-context__");function n(e={async:!1}){return e.async?l():function(){let e=o();if(e)return e;if(r())throw Error("\n\nERROR: `getCloudflareContext` has been called in sync mode in either a static route or at the top level of a non-static one, both cases are not allowed but can be solved by either:\n  - make sure that the call is not at the top level and that the route is not static\n  - call `getCloudflareContext({async: true})` to use the `async` mode\n  - avoid calling `getCloudflareContext` in the route\n");throw Error(i)}()}function o(){return globalThis[t]}function r(){let e=globalThis;return e.__NEXT_DATA__?.nextExport===!0}async function l(){let e=o();if(e)return e;if(r()){var n;let e=await a();return n=e,globalThis[t]=n,e}throw Error(i)}async function a(e){let{getPlatformProxy:t}=await import(`${"__wrangler".replaceAll("_","")}`),n=e?.environment??process.env.NEXT_DEV_WRANGLER_ENV,{env:o,cf:r,ctx:l}=await t({...e,envFiles:[],environment:n});return{env:o,cf:r,ctx:l}}let i=`

ERROR: \`getCloudflareContext\` has been called without having called \`initOpenNextCloudflareForDev\` from the Next.js config file.
You should update your Next.js config file as shown below:

   \`\`\`
   // next.config.mjs

   import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

   initOpenNextCloudflareForDev();

   const nextConfig = { ... };
   export default nextConfig;
   \`\`\`

`;e.s(["getCloudflareContext",0,n],19739),e.i(19739),e.s(["getCloudflareContext",0,n],327094)},470565,(e,t,n)=>{self._ENTRIES||={};let o=Promise.resolve().then(()=>e.i(855297));o.catch(()=>{}),self._ENTRIES.middleware_middleware=new Proxy(o,{get(e,t){if("then"===t)return(t,n)=>e.then(t,n);let n=(...n)=>e.then(e=>(0,e[t])(...n));return n.then=(n,o)=>e.then(e=>e[t]).then(n,o),n}})}]);

//# sourceMappingURL=%5Broot-of-the-server%5D__0w6s61ptstrfj._.js.map