function parseScan(scan,meta,fallbackName){
  const FT=3.28084,room=(scan.rooms||[scan])[0];
  if(!room||!room.walls||!room.floors||!room.floors.length)throw new Error("This file has no room walls or floor in it.");
  const M=t=>(p)=>[t[0]*p[0]+t[4]*p[1]+t[8]*p[2]+t[12],t[1]*p[0]+t[5]*p[1]+t[9]*p[2]+t[13],t[2]*p[0]+t[6]*p[1]+t[10]*p[2]+t[14]];
  const lw=room.walls.reduce((a,b)=>b.dimensions[0]>a.dimensions[0]?b:a);
  const ang=Math.atan2(lw.transform[2],lw.transform[0]),c=Math.cos(-ang),s=Math.sin(-ang);
  const R=p=>[(c*p[0]-s*p[2])*FT,(s*p[0]+c*p[2])*FT];
  const fl=room.floors[0],fm=M(fl.transform),floorY=fl.transform[13];
  let poly=(fl.polygonCorners||[]).map(p=>R(fm([p[0],p[1],p[2]||0])));
  if(poly.length<3)throw new Error("The floor outline is missing from this scan.");
  const seg=o=>{const m=M(o.transform),d=o.dimensions;return [R(m([-d[0]/2,0,0])),R(m([d[0]/2,0,0]))];};
  const box=o=>{const m=M(o.transform),d=o.dimensions,pts=[];for(const a of[-1,1])for(const b of[-1,1])pts.push(R(m([a*d[0]/2,0,b*d[2]/2])));
    const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),d:Math.max(...ys)-Math.min(...ys),h:d[1]*FT,bottom:(o.transform[13]-d[1]/2-floorY)*FT};};
  const r2=v=>Math.round(v*100)/100,sill=o=>r2(Math.max(0,(o.transform[13]-o.dimensions[1]/2-floorY)*FT));
  let doors=(room.doors||[]).map(o=>({p:seg(o),w:o.dimensions[0]*FT,h:r2(o.dimensions[1]*FT),kind:"door"}));
  let opens=(room.openings||[]).map(o=>({p:seg(o),w:o.dimensions[0]*FT,h:r2(o.dimensions[1]*FT),kind:"opening"}));
  let wins=(room.windows||[]).map(o=>({p:seg(o),h:r2(o.dimensions[1]*FT),z:sill(o)}));
  const cats={table:"Table",storage:"Storage",sofa:"Sofa",sink:"Sink",stairs:"Stairs",refrigerator:"Refrigerator",oven:"Oven",stove:"Stove",dishwasher:"Dishwasher",washerDryer:"Washer/dryer",toilet:"Toilet",bathtub:"Tub",bed:"Bed",fireplace:"Fireplace",television:"TV"};
  const fixed=new Set(["stairs","sink","refrigerator","oven","stove","dishwasher","washerDryer","toilet","bathtub","fireplace"]);
  let items=[];
  for(const o of room.objects||[]){const cat=Object.keys(o.category||{})[0]||"object";if(cat==="chair")continue;const b=box(o);b.cat=cat;b.low=Object.keys(o.confidence||{})[0]==="low";items.push(b);}
  let xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]),x0=Math.min(...xs),y0=Math.min(...ys),X=Math.max(...xs)-x0,Y=Math.max(...ys)-y0;
  const swap=Y>X;
  const tp=p=>swap?[p[1]-y0,X-(p[0]-x0)]:[p[0]-x0,p[1]-y0];
  const tb=b=>{const a=tp([b.x,b.y]),e=tp([b.x+b.w,b.y+b.d]);return Object.assign({},b,{x:Math.min(a[0],e[0]),y:Math.min(a[1],e[1]),w:Math.abs(e[0]-a[0]),d:Math.abs(e[1]-a[1])});};
  poly=poly.map(tp);doors.forEach(d=>d.p=d.p.map(tp));opens.forEach(d=>d.p=d.p.map(tp));wins.forEach(d=>d.p=d.p.map(tp));items=items.map(tb);
  xs=poly.map(p=>p[0]);ys=poly.map(p=>p[1]);const BW=Math.max(...xs),BH=Math.max(...ys);
  const count={};
  const out=items.map((b,k)=>{count[b.cat]=(count[b.cat]||0)+1;const over=b.bottom>1;
    const nearWall=Math.min(b.x,b.y,BW-(b.x+b.w),BH-(b.y+b.d))<0.75;
    const it={id:"i"+k,name:(cats[b.cat]||b.cat.replace(/^./,m=>m.toUpperCase()))+" "+count[b.cat],kind:b.cat,x:r2(b.x),y:r2(b.y),w:r2(b.w),d:r2(b.d),h:r2(b.h),low:b.low?1:0,over:over?1:0,lock:(over||fixed.has(b.cat)||(b.cat==="storage"&&nearWall))?1:0};if(over)it.z=r2(b.bottom);return it;});
  for(const c of Object.keys(count))if(count[c]===1)out.forEach(i=>{if(i.kind===c)i.name=i.name.replace(/ 1$/,"");});
  const ceil=Math.max(...room.walls.map(w=>w.dimensions[1]))*FT;
  let area=0;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];area+=a[0]*b[1]-b[0]*a[1];}
  const rp=p=>[r2(p[0]),r2(p[1])];
  return {name:(meta&&meta.name)||fallbackName||"Scanned room",poly:poly.map(rp),
    doors:doors.concat(opens).map(d=>({p:d.p.map(rp),w:r2(d.w),h:d.h,kind:d.kind})),windows:wins.map(d=>({p:d.p.map(rp),h:d.h,z:d.z})),
    items:out,ceil:r2(ceil),area:Math.round(Math.abs(area/2)*10)/10,scanned:meta&&meta.createdAt?new Date((meta.createdAt+978307200)*1000).toISOString().slice(0,10):""};
}
if(typeof module!=="undefined")module.exports=parseScan;
