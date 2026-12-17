export const amount=r=>r.quantity*r.unitPrice;
export const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n);
export const compact=n=>Math.abs(n)>=1e7?'₹'+(n/1e7).toFixed(2)+'Cr':Math.abs(n)>=1e5?'₹'+(n/1e5).toFixed(2)+'L':money(n);
export const CSV_COLUMNS=['id','invoice','po','date','supplier','category','department','item','quantity','unitPrice','contractPrice','delay','rejected','hasPO'];
export function toCSV(rows,columns=CSV_COLUMNS){const esc=v=>'"'+String(v??'').replaceAll('"','""')+'"';return columns.join(',')+'\n'+rows.map(r=>columns.map(c=>esc(r[c])).join(',')).join('\n');}
