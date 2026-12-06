module.exports=[594072,a=>a.a(async(b,c)=>{try{var d=a.i(319371),e=a.i(571250),f=a.i(217113),g=a.i(286097),h=a.i(556591),i=a.i(1185),j=b([i]);[i]=j.then?(await j)():j;let m=["source","medium","campaign","channel"],n=e.z.object({dimension:f.z.enum(m).catch("source"),touch:f.z.enum(["first","last"]).catch("first"),from:g.z.iso.date().nullable().catch(null),to:g.z.iso.date().nullable().catch(null)}),o={source:"utm_source",medium:"utm_medium",campaign:"utm_campaign",channel:"channel"};function k(a,b){let c=a.baseCurrency,e=d.B.raw(`${b}.deal_value`),f=d.B.raw(`${b}.deal_currency`),g=a.visitorCurrencies.filter(a=>a.code!==c.code).map(a=>d.B`when ${a.code} then round(${e}::numeric / ${10**a.decimals} / ${a.rate} * ${10**c.decimals})`);return g.length?d.B`(case ${f} ${d.B.join(g,d.B` `)} else ${e}::numeric end)`:d.B`${e}::numeric`}async function l(a,b){let[c,e]=[await (0,i.X)("market",a),await (0,i.X)("general",a)],f=c.baseCurrency,g="first"===b.touch?d.B.raw("l.first_touch"):d.B.raw("l.last_touch"),j=o[b.dimension],l=k(c,"l"),m=(await a.execute(d.B`
    select
      case when ${g} is null then ${"(not tracked)"}
           else coalesce(nullif(${g}->>${j}, ''), ${"(none)"}) end as value,
      count(*)::int as leads,
      coalesce(sum((select count(*) from viewings v
        where v.lead_id = l.id and v.status <> 'cancelled')), 0)::int as viewings,
      (count(*) filter (where l.status = 'won'))::int as won,
      sum(${l}) filter (where l.status = 'won') as deal_value
    from leads l
    where l.agency_id = ${(0,h.w)()} and l.merged_into_id is null
      and (l.created_at at time zone ${e.timeZone})::date >= ${b.from}::date
      and (l.created_at at time zone ${e.timeZone})::date <= ${b.to}::date
    group by 1
    order by 2 desc, 1`)).rows.map(a=>({value:a.value,leads:Number(a.leads),viewings:Number(a.viewings),won:Number(a.won),dealValue:Math.round(Number(a.deal_value??0))})),n=m.reduce((a,b)=>({value:"Total",leads:a.leads+b.leads,viewings:a.viewings+b.viewings,won:a.won+b.won,dealValue:a.dealValue+b.dealValue}),{value:"Total",leads:0,viewings:0,won:0,dealValue:0});return{rows:m,total:n,currency:f.code}}a.s(["m",0,l,"H",0,k,"s",0,function(a){let[b,c,d]=a.split("-").map(Number);return{from:new Date(Date.UTC(b,c-1,d-89)).toISOString().slice(0,10),to:a}},"a",0,m,"l",0,n]),c()}catch(a){c(a)}},!1)];

//# sourceMappingURL=src_features_utm_report_ts_1-o27akhem6_7._.js.map