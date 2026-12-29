// wallRuns(def): the room outline cut into stretches of wall, door and window, in room coordinates (feet).
// Used by the DXF export and the 3D view. Each run: {layer:"WALLS"|"DOORS"|"WINDOWS", a:[x,y], b:[x,y], src}
// (src = the door or window). Runs join end to end around the room. A door or window that isn't on any wall has loose:true.
function wallRuns(def){
  const cuts=def.poly.map(()=>[]),runs=[],loose=[];
  const place=(src,layer)=>{const seg=src.p;let best=null;
    def.poly.forEach((a,k)=>{const b=def.poly[(k+1)%def.poly.length],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);if(!L)return;
      const at=seg.map(p=>({t:((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L,off:Math.abs((p[0]-a[0])*dy-(p[1]-a[1])*dx)/L}));
      const t0=Math.max(0,Math.min(at[0].t,at[1].t)),t1=Math.min(L,Math.max(at[0].t,at[1].t)),off=Math.max(at[0].off,at[1].off);
      if(t1-t0>0.1&&off<1&&(!best||off<best.off))best={k,t0,t1,off,layer,src};});
    if(best)cuts[best.k].push(best);else loose.push({layer,a:seg[0],b:seg[1],src,loose:true});};
  for(const d of def.doors)place(d,"DOORS");for(const w of def.windows)place(w,"WINDOWS");
  def.poly.forEach((a,k)=>{const b=def.poly[(k+1)%def.poly.length],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,at=t=>[a[0]+(b[0]-a[0])*t/L,a[1]+(b[1]-a[1])*t/L];let c=0;
    const add=(layer,t0,t1,src)=>{if(t1-t0>1e-4)runs.push({layer,a:at(t0),b:at(t1),src});};
    for(const s of cuts[k].sort((p,q)=>p.t0-q.t0)){const t0=Math.max(c,s.t0);if(s.t1<=t0)continue;add("WALLS",c,t0);add(s.layer,t0,s.t1,s.src);c=s.t1;}
    add("WALLS",c,L);});
  return runs.concat(loose);
}
if(typeof module!=="undefined")module.exports=wallRuns;
