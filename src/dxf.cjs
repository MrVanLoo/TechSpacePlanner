// layoutToDxf(def, state, zones): the current layout as a DXF drawing (R12, the same version LagarScan writes).
// Full size in inches. No line is drawn twice, so walls + doors + windows form one closed room outline.
//   zones = geom(def).zones from the page (door swings and doorways)
// Orientation: CAD's y axis points up. Scanned rooms store y pointing down; a room with def.flip (the hand-tuned
// lab) already stores y pointing up. The view's own flip (state.flip) is ignored, so a drawing is never mirrored.
function layoutToDxf(def,state,zones,opts){
  const o=opts||{},mach=o.isMach||(()=>false),area=o.isArea||(()=>false);
  const BH=Math.max(...def.poly.map(p=>p[1])),M=p=>[p[0]*12,(def.flip?p[1]:BH-p[1])*12];
  const LAYERS=[["WALLS",7],["DOORS",3],["WINDOWS",5],["FURNITURE",4],["MACHINES",30],["PRACTICE_AREAS",8],["WALL_MOUNTED",6],["CLEARANCE",2],["LABELS",1]];
  const out=[],g=(...a)=>{for(let i=0;i<a.length;i+=2)out.push(a[i],a[i+1]);},n=v=>(Math.abs(v)<5e-5?0:v).toFixed(4);
  // Labels in plain characters: older DXF readers show anything else as codes.
  const txt=s=>String(s).replace(/[\x00-\x1f]+/g," ").replace(/[‐-―]/g,"-").replace(/[′‘’]/g,"'").replace(/[″“”]/g,'"').replace(/×/g,"x").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^\x20-\x7e]/g,"?");
  const line=(l,a,b)=>{if(Math.hypot(a[0]-b[0],a[1]-b[1])>1e-3)g(0,"LINE",8,l,10,n(a[0]),20,n(a[1]),30,"0.0",11,n(b[0]),21,n(b[1]),31,"0.0");};
  const poly=(l,pts)=>{g(0,"POLYLINE",8,l,66,1,10,"0.0",20,"0.0",30,"0.0",70,1);for(const p of pts){g(0,"VERTEX",8,l,10,n(p[0]),20,n(p[1]),30,"0.0");if(p[2])g(42,p[2].toFixed(6));}g(0,"SEQEND",8,l);};
  // A plan box as CAD min/max corners.
  const box=i=>{const a=M([i.x,i.y]),b=M([i.x+i.w,i.y+i.d]);return [Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])];};
  const rect=(l,[x0,y0,x1,y1])=>poly(l,[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]);
  const label=(s,[x0,y0,x1,y1])=>{const W=x1-x0,H=y1-y0,turn=H>W,long=Math.max(W,H),short=Math.min(W,H),t=txt(s);
    const h=Math.max(1.5,Math.min(5,short*0.5,long*0.9/(Math.max(1,String(s).length)*0.9))),x=n((x0+x1)/2),y=n((y0+y1)/2);
    g(0,"TEXT",8,"LABELS",10,x,20,y,30,"0.0",40,n(h),1,t,50,turn?"90.0":"0.0",72,1,73,2,11,x,21,y,31,"0.0");};

  g(999,"Tech space planner layout. Units: inches. Full size.",0,"SECTION",2,"HEADER",9,"$ACADVER",1,"AC1009",0,"ENDSEC",0,"SECTION",2,"TABLES",
    0,"TABLE",2,"LTYPE",70,1,0,"LTYPE",2,"CONTINUOUS",70,0,3,"Solid line",72,65,73,0,40,"0.0",0,"ENDTAB",0,"TABLE",2,"LAYER",70,LAYERS.length);
  for(const [l,c] of LAYERS)g(0,"LAYER",2,l,70,0,62,c,6,"CONTINUOUS");
  g(0,"ENDTAB",0,"ENDSEC",0,"SECTION",2,"ENTITIES");

  // Walls: walk each edge and hand the stretches covered by doors and windows to their own layers.
  const cuts=def.poly.map(()=>[]),loose=[];
  const place=(seg,layer)=>{let best=null;
    def.poly.forEach((a,k)=>{const b=def.poly[(k+1)%def.poly.length],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);if(!L)return;
      const at=seg.map(p=>({t:((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L,off:Math.abs((p[0]-a[0])*dy-(p[1]-a[1])*dx)/L}));
      const t0=Math.max(0,Math.min(at[0].t,at[1].t)),t1=Math.min(L,Math.max(at[0].t,at[1].t)),off=Math.max(at[0].off,at[1].off);
      if(t1-t0>0.1&&off<1&&(!best||off<best.off))best={k,t0,t1,off,layer};});
    if(best)cuts[best.k].push(best);else loose.push([layer,seg]);};
  for(const d of def.doors)place(d.p,"DOORS");for(const w of def.windows)place(w.p,"WINDOWS");
  def.poly.forEach((a,k)=>{const b=def.poly[(k+1)%def.poly.length],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,at=t=>M([a[0]+(b[0]-a[0])*t/L,a[1]+(b[1]-a[1])*t/L]);let c=0;
    for(const s of cuts[k].sort((p,q)=>p.t0-q.t0)){const t0=Math.max(c,s.t0);if(s.t1<=t0)continue;line("WALLS",at(c),at(t0));line(s.layer,at(t0),at(s.t1));c=s.t1;}
    line("WALLS",at(c),at(L));});
  for(const [l,s] of loose)line(l,M(s[0]),M(s[1]));

  // Door leaves (drawn open) and their swings.
  for(const z of zones)if(z.kind==="door")for(const [H,t] of z.dbl?[[z.a,z.t],[z.b,[-z.t[0],-z.t[1]]]]:[[z.a,z.t]]){
    const h=M(H),op=M([H[0]+z.n[0]*z.leaf,H[1]+z.n[1]*z.leaf]),cl=M([H[0]+t[0]*z.leaf,H[1]+t[1]*z.leaf]);
    const ang=p=>(Math.atan2(p[1]-h[1],p[0]-h[0])*180/Math.PI+360)%360,ccw=(op[0]-h[0])*(cl[1]-h[1])-(op[1]-h[1])*(cl[0]-h[0])>0;
    line("DOORS",h,op);g(0,"ARC",8,"DOORS",10,n(h[0]),20,n(h[1]),30,"0.0",40,n(z.leaf*12),50,n(ang(ccw?op:cl)),51,n(ang(ccw?cl:op)));}

  for(const i of state.items){const b=box(i);
    rect(i.over?"WALL_MOUNTED":area(i.kind)?"PRACTICE_AREAS":mach(i.kind)?"MACHINES":"FURNITURE",b);
    label(i.name+(i.low?" (check)":""),b);
    const c=(i.clr!=null?i.clr:state.walkGap)*12;
    if(!i.over&&c>0&&state.showWalk!==false){const [x0,y0,x1,y1]=b,q=Math.SQRT2-1;
      poly("CLEARANCE",[[x0,y0-c],[x1,y0-c,q],[x1+c,y0],[x1+c,y1,q],[x1,y1+c],[x0,y1+c,q],[x0-c,y1],[x0-c,y0,q]]);}}
  g(0,"ENDSEC",0,"EOF");
  return out.join("\r\n")+"\r\n";
}
if(typeof module!=="undefined")module.exports=layoutToDxf;
