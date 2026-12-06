module.exports=[222249,e=>e.a(async(a,n)=>{try{var t=e.i(16235),l=e.i(239193),i=e.i(976908),u=e.i(200751),s=e.i(194439),c=e.i(190033),r=a([c]);[c]=r.then?(await r)():r;let m=["source","medium","campaign","channel"],w=l.z.object({dimension:i.z.enum(m).catch("source"),touch:i.z.enum(["first","last"]).catch("first"),from:u.z.iso.date().nullable().catch(null),to:u.z.iso.date().nullable().catch(null)}),h={source:"utm_source",medium:"utm_medium",campaign:"utm_campaign",channel:"channel"};function o(e,a){let n=e.baseCurrency,l=t.B.raw(`${a}.deal_value`),i=t.B.raw(`${a}.deal_currency`),u=e.visitorCurrencies.filter(e=>e.code!==n.code).map(e=>t.B`when ${e.code} then round(${l}::numeric / ${10**e.decimals} / ${e.rate} * ${10**n.decimals})`);return u.length?t.B`(case ${i} ${t.B.join(u,t.B` `)} else ${l}::numeric end)`:t.B`${l}::numeric`}async function d(e,a){let[n,l]=[await (0,c.X)("market",e),await (0,c.X)("general",e)],i=n.baseCurrency,u="first"===a.touch?t.B.raw("l.first_touch"):t.B.raw("l.last_touch"),r=h[a.dimension],d=o(n,"l"),m=(await e.execute(t.B`
    select
      case when ${u} is null then ${"(not tracked)"}
           else coalesce(nullif(${u}->>${r}, ''), ${"(none)"}) end as value,
      count(*)::int as leads,
      coalesce(sum((select count(*) from viewings v
        where v.lead_id = l.id and v.status <> 'cancelled')), 0)::int as viewings,
      (count(*) filter (where l.status = 'won'))::int as won,
      sum(${d}) filter (where l.status = 'won') as deal_value
    from leads l
    where l.agency_id = ${(0,s.w)()} and l.merged_into_id is null
      and (l.created_at at time zone ${l.timeZone})::date >= ${a.from}::date
      and (l.created_at at time zone ${l.timeZone})::date <= ${a.to}::date
    group by 1
    order by 2 desc, 1`)).rows.map(e=>({value:e.value,leads:Number(e.leads),viewings:Number(e.viewings),won:Number(e.won),dealValue:Math.round(Number(e.deal_value??0))})),w=m.reduce((e,a)=>({value:"Total",leads:e.leads+a.leads,viewings:e.viewings+a.viewings,won:e.won+a.won,dealValue:e.dealValue+a.dealValue}),{value:"Total",leads:0,viewings:0,won:0,dealValue:0});return{rows:m,total:w,currency:i.code}}e.s(["m",0,d,"H",0,o,"s",0,function(e){let[a,n,t]=e.split("-").map(Number);return{from:new Date(Date.UTC(a,n-1,t-89)).toISOString().slice(0,10),to:e}},"a",0,m,"l",0,w]),n()}catch(e){n(e)}},!1)];

//# sourceMappingURL=src_features_utm_report_ts_0wxyoaqqh2mil._.js.map