// Presentation-only calculations. Source amounts remain those returned by the API.
import { compact, money } from './ui-utils.js';

const escape = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const categoryColors=['#315d9e','#19877c','#7295c6','#b78a4c','#8795aa'];
export function niceCeiling(maximum){
  if(!Number.isFinite(maximum)||maximum<=0)return 1;
  const power=10**Math.floor(Math.log10(maximum));
  return ([1,2,2.5,5,10].find(n=>n*power>=maximum)??10)*power;
}
const monthLabel=(month,withYear=false)=>new Date(month+'-01T00:00:00Z').toLocaleDateString('en-GB',{month:'short',...(withYear?{year:'numeric'}:{}),timeZone:'UTC'});
export function periodLabel(monthly){
  if(!monthly.length)return 'No records';
  return monthly.length===1?monthLabel(monthly[0].month,true):monthLabel(monthly[0].month,true)+' – '+monthLabel(monthly.at(-1).month,true);
}
export function monthlyChart(monthly){
  if(!monthly.length)return '<div class="empty">No spending records.</div>';
  const maximum=Math.max(0,...monthly.map(m=>m.spend));
  const ceiling=niceCeiling(maximum);
  const sum=monthly.reduce((s,m)=>s+m.spend,0);
  const average=sum/monthly.length;
  const latest=monthly.at(-1);
  const values=Array.from({length:5},(_,i)=>ceiling*(4-i)/4);
  const rows=monthly.map((m,i)=>{
    const height=100*m.spend/ceiling;
    const last=i===monthly.length-1;
    const date=monthLabel(m.month,true);
    // Native title supplements the keyboard-visible exact-value tooltip.
    return '<div class="spend-column"><div class="spend-column-track"><div class="spend-bar '+(last?'latest':'')+'" tabindex="0" aria-label="'+escape(date+': '+money(m.spend))+'" title="'+escape(date+': '+money(m.spend))+'" style="height:'+height+'%"><span class="bar-tooltip">'+escape(date)+'<b>'+escape(money(m.spend))+'</b></span></div></div><span class="month-tick">'+escape(monthLabel(m.month))+'</span></div>';
  }).join('');
  return '<div class="spend-plot"><div class="spend-chart-summary"><div><span>Monthly average</span><strong>'+compact(average)+'</strong></div><div class="latest-summary"><span>'+escape(monthLabel(latest.month,true))+'</span><strong>'+compact(latest.spend)+'</strong></div></div><div class="spend-plot-body"><div class="spend-axis">'+values.map(v=>'<span>'+escape(compact(v))+'</span>').join('')+'</div><div class="plot-scroll"><div class="plot-content" style="min-width:'+Math.max(0,monthly.length*38)+'px"><div class="plot-grid">'+values.map((_,i)=>'<i style="top:'+(i*25)+'%"></i>').join('')+'<div class="average-rule" style="bottom:'+(average/ceiling*100)+'%" title="Monthly average: '+escape(money(average))+'"></div></div><div class="spend-columns">'+rows+'</div></div></div></div><div class="spend-chart-key"><span><i class="key-swatch"></i>Monthly spend</span><span><i class="key-dash"></i>Average</span></div></div>';
}
export function categoryChart(entries,total){
  if(!entries.length||!(total>0))return '<div class="empty">No spending records.</div>';
  let offset=0;
  const slices=entries.map((entry,i)=>{
    const share=100*entry.spend/total;
    const start=offset;
    offset+=share;
    return {...entry,share,start,end:offset,color:categoryColors[i%categoryColors.length]};
  });
  const segments=slices.map(s=>s.color+' '+Math.min(s.start,100)+'% '+Math.min(s.end,100)+'%').join(',');
  const donut='<div class="composition-ring" role="img" aria-label="'+escape(slices.map(s=>s.name+': '+s.share.toFixed(1)+'%').join('; '))+'" style="--segments:conic-gradient('+segments+')"><div class="composition-center"><span>Adjusted spend</span><strong>'+compact(total)+'</strong></div></div>';
  const legend=slices.map(s=>'<div class="composition-row"><i style="background:'+s.color+'"></i><div><span>'+escape(s.name)+'</span><b>'+compact(s.spend)+'</b></div><span class="composition-share">'+s.share.toFixed(1)+'%</span></div>').join('');
  return '<div class="composition">'+donut+'<div class="composition-legend">'+legend+'</div></div>';
}
