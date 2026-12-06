module.exports=[515604,e=>e.a(async(l,a)=>{try{var n=e.i(375015),r=e.i(361722),i=e.i(381668),t=e.i(16235),d=e.i(18126),o=e.i(604883),s=e.i(194439),m=e.i(464649),c=l([o]);function p(e){return e.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/\s+/g," ").trim().slice(0,60)}[o]=c.then?(await c)():c;let f=async function(e){(0,d.cacheLife)("hours"),(0,d.cacheTag)(m.f.locations,m.f.projects,m.f.developers,m.f.listings);let l=p(e);if(l.length<2)return[];let a=await (0,o.f)(),n=(0,s.w)(),r=`%${l.replace(/[\\%_]/g,"\\$&")}%`,i=`${l.replace(/[\\%_]/g,"\\$&")}%`,c=await a.execute(t.B`
    select l.slug, l.name, l.level, p.name as parent,
      (case when lintel_normalize(l.name) like ${i} then 2
            when lintel_normalize(l.name) like ${r} then 1 else 0 end)
        + word_similarity(${l}, lintel_normalize(l.name)) as rank
    from locations l
    left join locations p on p.id = l.parent_id
    where l.agency_id = ${n}
      and (lintel_normalize(l.name) like ${r} or word_similarity(${l}, lintel_normalize(l.name)) >= 0.35)
    -- Areas before buildings, as the list groups them.
    order by (l.level = 'building'), rank desc, length(l.name), l.name
    limit 8`),u=await a.execute(t.B`
    select pr.slug, pr.name, d.name as developer,
      (case when lintel_normalize(pr.name) like ${i} then 2
            when lintel_normalize(pr.name) like ${r} then 1 else 0 end)
        + word_similarity(${l}, lintel_normalize(pr.name)) as rank
    from projects pr
    left join developers d on d.id = pr.developer_id
    where pr.agency_id = ${n} and pr.is_published and pr.deleted_at is null
      and (lintel_normalize(pr.name) like ${r} or word_similarity(${l}, lintel_normalize(pr.name)) >= 0.35)
    order by rank desc, pr.name
    limit 5`),f=await a.execute(t.B`
    select d.slug, d.name,
      (case when lintel_normalize(d.name) like ${i} then 2
            when lintel_normalize(d.name) like ${r} then 1 else 0 end)
        + word_similarity(${l}, lintel_normalize(d.name)) as rank
    from developers d
    where d.agency_id = ${n} and d.deleted_at is null
      and (lintel_normalize(d.name) like ${r} or word_similarity(${l}, lintel_normalize(d.name)) >= 0.35)
    order by rank desc, d.name
    limit 4`),_=l.replace(/\s+/g,""),h=/\d/.test(_)?await a.execute(t.B`
        select reference, slug, title from properties
        where agency_id = ${n} and deleted_at is null and published_at is not null
          and status in ('available', 'reserved', 'under_offer', 'sold', 'rented')
          and replace(lower(reference), '-', '') like ${`${_.replace(/-/g,"").replace(/[\\%_]/g,"\\$&")}%`}
        order by reference
        limit 5`):{rows:[]};return[...c.rows.map(e=>({kind:"building"===e.level?"building":"location",label:e.name,detail:e.parent,value:e.slug,href:null})),...u.rows.map(e=>({kind:"project",label:e.name,detail:e.developer,value:`p.${e.slug}`,href:null})),...f.rows.map(e=>({kind:"developer",label:e.name,detail:null,value:null,href:`/developers/${e.slug}`})),...h.rows.map(e=>({kind:"listing",label:e.reference,detail:e.title,value:null,href:`/property/${e.slug}`}))]};var u=(0,i.cache)(function(){return(0,r.cache)("default","c00030537e4f417a90ffba6f013bc11a5c31165d86",0,f,Array.prototype.slice.call(arguments,0,1))});(0,n.registerServerReference)(u,"c00030537e4f417a90ffba6f013bc11a5c31165d86",null),Object.defineProperty(u,"name",{value:"suggest"}),e.s(["k",0,u,"m",0,2,"_",0,p,"I",0,u]),a()}catch(e){a(e)}},!1)];

//# sourceMappingURL=src_features_search_suggest_ts_1p64r00texk6s._.js.map