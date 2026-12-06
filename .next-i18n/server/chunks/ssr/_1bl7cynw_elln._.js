module.exports=[541483,(a,b,c)=>{"use strict";function d(a){for(let b=0;b<a.length;b++){let c=a[b];if("function"!=typeof c)throw Error(`A "use server" file can only export async functions, found ${typeof c}.
Read more: https://nextjs.org/docs/messages/invalid-use-server-value`)}}Object.defineProperty(c,"__esModule",{value:!0}),Object.defineProperty(c,"ensureServerEntryExports",{enumerable:!0,get:function(){return d}})},804182,a=>{"use strict";var b=a.i(490665),c=a.i(261798);async function d(){try{let{cookies:d}=await (0,b.trackDynamicImport)(a.A(510571));return(0,c.f)((await d()).get(c.C)?.value)?.key??null}catch{return null}}a.s(["f",0,d])},175953,a=>{"use strict";var b=a.i(459215),c=a.i(759606);async function d(a,d){let e=await (0,b.x)("brochure-download",{k:a,i:d},2592e3);return`${(0,c.f)(a,d)}?t=${encodeURIComponent(e)}`}a.s(["f",0,d])},759606,a=>{"use strict";a.s(["f",0,(a,b)=>`/api/brochure/${a}/${b}`])},169027,a=>a.a(async(b,c)=>{try{var d=a.i(865143),e=a.i(106140),f=a.i(159946),g=a.i(319371),h=a.i(54248),i=a.i(5323),j=a.i(556591),k=a.i(521948),l=a.i(1185),m=a.i(493332),n=a.i(786284),o=b([i,l]);[i,l]=o.then?(await o)():o;let q=async function(a,b){(0,h.cacheLife)("hours"),(0,h.cacheTag)(m.f.search,m.f.listings,m.f.locations,m.f.settings("seo"));let c=await (0,i.f)(),d=(0,j.w)(),e=await (0,l.X)("seo",c);return(await c.execute(g.B`
    with recursive sub as (
      select id from locations where agency_id = ${d} and slug = ${a}
      union all
      select l.id from locations l join sub on l.parent_id = sub.id
    )
    select pt.slug, pt.name, count(*)::int as n
    from properties p join property_types pt on pt.id = p.property_type_id
    where p.agency_id = ${d} and p.deleted_at is null and p.published_at is not null
      and p.status in ${[...k.z]} and p.purpose = ${b}
      and p.location_id in (select id from sub)
    group by pt.slug, pt.name
    order by n desc, pt.name`)).rows.map(a=>({slug:a.slug,name:a.name,count:Number(a.n)})).filter(a=>(0,n.f)("type",a.count,e))};var p=(0,f.cache)(function(){return(0,e.cache)("default","e0e37db9d69c961f54402d460ca71a76fbb28e8aed",0,q,Array.prototype.slice.call(arguments,0,2))});(0,d.registerServerReference)(p,"e0e37db9d69c961f54402d460ca71a76fbb28e8aed",null),Object.defineProperty(p,"name",{value:"typeLandingLinks"}),a.s(["k",0,p,"P",0,p]),c()}catch(a){c(a)}},!1),786284,a=>{"use strict";a.s(["f",0,function(a,b,c){return!(b<c.thinPageMinListings)&&("type"!==a||!(b<c.landingTypeMinListings))}])}];

//# sourceMappingURL=_1bl7cynw_elln._.js.map