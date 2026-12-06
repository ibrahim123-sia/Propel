module.exports=[18031,a=>a.a(async(b,c)=>{try{var d=a.i(319371),e=a.i(166551),f=a.i(521948),g=a.i(18391),h=a.i(430257),i=a.i(492932),j=b([e,i]);[e,i]=j.then?(await j)():j;let m=d.B.raw(`(${f.k.map(a=>`'${a}'`).join(",")})`);async function k(a){let b=(await a.execute(d.B`
    select
      (select count(*)::int from leads l
        where l.agency_id = ${(0,i.L)()} and l.status = 'open' and l.merged_into_id is null
          and l.ai_score >= ${70}
          and not exists (select 1 from viewings v where v.lead_id = l.id)) as hot,
      (select count(*)::int from properties p
        where p.agency_id = ${(0,i.L)()} and p.deleted_at is null and p.status in ${m}
          and (not p.is_verified or p.last_verified_at is null
            or p.last_verified_at < now() - make_interval(days => ${30}))) as verify,
      (select count(*)::int from properties p
        where p.agency_id = ${(0,i.L)()} and p.deleted_at is null and p.status in ${m}
          and not exists (select 1 from property_media m
            where m.property_id = p.id and m.kind = 'photo')) as photos,
      (select count(*)::int from properties p
        where p.agency_id = ${(0,i.L)()} and p.deleted_at is null and p.status in ${m}
          and (coalesce(p.seo_title, '') = '' or coalesce(p.seo_description, '') = '')) as seo`)).rows[0],c=await a.execute(d.B`
    with sale as (
      select p.id, p.reference, p.title, p.location_id, p.property_type_id, p.price_per_area::float8 as ppa
      from properties p
      where p.agency_id = ${(0,i.L)()} and p.deleted_at is null and p.status in ${m}
        and p.purpose = 'sale' and p.price_per_area > 0
    )
    select s.id, s.reference, s.title, s.ppa / m.median as ratio
    from sale s
    cross join lateral (
      select percentile_cont(0.5) within group (order by o.ppa) as median, count(*) as n
      from sale o
      where o.id <> s.id and o.location_id = s.location_id
        and o.property_type_id = s.property_type_id
    ) m
    where m.n >= ${3} and m.median > 0 and s.ppa / m.median >= ${1.25}
    order by ratio desc
    limit 3`);return{hotNoViewing:(0,i.v)(b.hot),toVerify:(0,i.v)(b.verify),noPhotos:(0,i.v)(b.photos),missingSeo:(0,i.v)(b.seo),overpriced:c.rows.map(a=>({id:a.id,reference:a.reference,title:a.title,pct:Math.round((Number(a.ratio)-1)*100)}))}}async function l(a,b){let c=h.f.suggestions,d=await k(a),f=[];for(let a of(d.hotNoViewing>0&&f.push({id:"hot-no-viewing",title:(0,g.f)(1===d.hotNoViewing?c.hotOne:c.hotMany,{n:d.hotNoViewing}),body:c.hotBody,href:"/admin/leads?smin=70&status=open",actionLabel:c.hotAction,tone:"warning"}),d.overpriced))f.push({id:`overpriced-${a.id}`,title:(0,g.f)(c.overpricedTitle,{reference:a.reference,pct:a.pct}),body:(0,g.f)(c.overpricedBody,{title:a.title}),href:`/admin/properties/${a.id}`,actionLabel:c.overpricedAction,tone:"info"});d.toVerify>0&&f.push({id:"verify",title:(0,g.f)(1===d.toVerify?c.verifyOne:c.verifyMany,{n:d.toVerify}),body:(0,g.f)(c.verifyBody,{days:30}),href:"/admin/properties?verifiedOlder=30",actionLabel:c.verifyAction,tone:"info"}),d.noPhotos>0&&f.push({id:"no-photos",title:(0,g.f)(1===d.noPhotos?c.photosOne:c.photosMany,{n:d.noPhotos}),body:c.photosBody,href:"/admin/properties?noPhotos=1",actionLabel:c.photosAction,tone:"info"}),d.missingSeo>0&&f.push({id:"missing-seo",title:(0,g.f)(1===d.missingSeo?c.seoOne:c.seoMany,{n:d.missingSeo}),body:c.seoBody,href:"/admin/properties?missingSeo=1",actionLabel:c.seoAction,tone:"info"});let i=(await (0,e.g)(a))?.topics.find(a=>a.blogIdea);return i&&f.push({id:"blog-topic",title:(0,g.f)(c.topicTitle,{idea:i.blogIdea}),body:(0,g.f)(1===i.count?c.topicBodyOne:c.topicBodyMany,{n:i.count,label:i.label}),href:"/admin/website/blog",actionLabel:c.topicAction,tone:"info"}),f.slice(0,6)}a.s(["U",0,3,"V",0,l]),c()}catch(a){c(a)}},!1)];

//# sourceMappingURL=src_features_reports_suggestions_ts_0n70ygyfsxcgd._.js.map