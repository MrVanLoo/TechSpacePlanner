// makeView3d(T, Orbit, host, act): a 3D view of the current layout, drawn from the same data as the plan.
// T = three.js, Orbit = its OrbitControls. update(d) redraws everything; d is built by data3d() in the page.
// act: pick(id or null), start(id) when a drag begins, move(id, x, y) in room feet, cancel() to put the item back.
// Axes: x = room x, y = up, z = toward the viewer. Like the DXF, it shows the room as it really is, never mirrored.
function makeView3d(T,Orbit,host,act){
  const gl=new T.WebGLRenderer({antialias:true,alpha:true}),scene=new T.Scene(),cam=new T.PerspectiveCamera(40,1,0.5,600),cv=gl.domElement;
  gl.setPixelRatio(Math.min(2,devicePixelRatio||1));cv.setAttribute("aria-label","3D view of the selected room");cv.style.display="block";
  const tags=document.createElement("div");tags.className="tags";host.append(cv,tags);
  scene.add(new T.HemisphereLight(0xffffff,0x9aa4ab,2.1));const sun=new T.DirectionalLight(0xffffff,1.5);sun.position.set(-0.5,1,0.7);scene.add(sun);
  const ctl=new Orbit(cam,cv);ctl.maxPolarAngle=1.5;ctl.minDistance=4;ctl.maxDistance=220;ctl.screenSpacePanning=false;
  const probe=document.createElement("i");probe.hidden=true;host.append(probe);
  const css=v=>{probe.style.color=`var(${v})`;return getComputedStyle(probe).color;},col=v=>new T.Color(css(v));
  let group=null,labels=[],data=null,room=null;

  const quad=(p,q,y0,y1)=>{const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute([p[0],y0,p[1],q[0],y0,q[1],q[0],y1,q[1],p[0],y1,p[1]],3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();return g;};
  function floor(d,Z){
    const k=Math.min(48,2048/Math.max(d.BW,d.BH)),c=document.createElement("canvas");c.width=Math.ceil(d.BW*k);c.height=Math.ceil(d.BH*k);const x=c.getContext("2d");x.scale(c.width/d.BW,c.height/d.BH);
    x.fillStyle=css("--bg");x.fillRect(0,0,d.BW,d.BH);x.strokeStyle=css("--grid");x.lineWidth=0.05;x.beginPath();
    for(let i=1;i<d.BW;i++){x.moveTo(i,0);x.lineTo(i,d.BH);}for(let i=1;i<d.BH;i++){x.moveTo(0,Z(i));x.lineTo(d.BW,Z(i));}x.stroke();
    x.setLineDash([0.3,0.22]);x.lineWidth=0.08;
    if(d.showWalk)for(const i of d.items){if(i.over||i.c<=0)continue;x.beginPath();x.roundRect(i.x-i.c,Math.min(Z(i.y),Z(i.y+i.d))-i.c,i.w+2*i.c,i.d+2*i.c,i.c);x.fillStyle=x.strokeStyle=css(i.bad?"--warn":"--teal");x.globalAlpha=0.1;x.fill();x.globalAlpha=0.8;x.stroke();x.globalAlpha=1;}
    x.strokeStyle=css("--mute");
    for(const z of d.zones){if(z.kind!=="door")continue;for(const [H,t] of z.dbl?[[z.a,z.t],[z.b,[-z.t[0],-z.t[1]]]]:[[z.a,z.t]]){const h=[H[0],Z(H[1])],o=[H[0]+z.n[0]*z.leaf,Z(H[1]+z.n[1]*z.leaf)],e=[H[0]+t[0]*z.leaf,Z(H[1]+t[1]*z.leaf)];
      const A=Math.atan2(o[1]-h[1],o[0]-h[0]),B=Math.atan2(e[1]-h[1],e[0]-h[0]);x.beginPath();x.moveTo(...h);x.lineTo(...o);x.arc(h[0],h[1],z.leaf,A,B,(o[0]-h[0])*(e[1]-h[1])-(o[1]-h[1])*(e[0]-h[0])<0);x.stroke();}}
    const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=8;tx.wrapS=tx.wrapT=T.ClampToEdgeWrapping;tx.repeat.set(1/d.BW,1/d.BH);tx.offset.set(0,1);
    const g=new T.ShapeGeometry(new T.Shape(d.def.poly.map(p=>new T.Vector2(p[0],-Z(p[1])))));g.rotateX(-Math.PI/2);
    return new T.Mesh(g,new T.MeshBasicMaterial({map:tx,side:T.DoubleSide}));
  }
  function build(d){
    const G=new T.Group(),Z=y=>d.def.flip?d.BH-y:y,H=d.def.ceil||9;G.add(floor(d,Z));
    // Walls face inward only, so the ones between you and the room disappear as you turn it. A low strip marks where they stand.
    const wall=new T.MeshLambertMaterial({color:col("--wall3d")}),glass=new T.MeshBasicMaterial({color:col("--teal"),transparent:true,opacity:0.35,depthWrite:false}),base=new T.MeshBasicMaterial({color:col("--ink"),side:T.DoubleSide});
    for(const r of d.runs){if(r.loose)continue;let a=[r.a[0],Z(r.a[1])],b=[r.b[0],Z(r.b[1])];
      const dx=r.b[0]-r.a[0],dy=r.b[1]-r.a[1],L=Math.hypot(dx,dy),n=[-dy/L*0.2,dx/L*0.2],m=[(r.a[0]+r.b[0])/2,(r.a[1]+r.b[1])/2],s=d.inside(m[0]+n[0],m[1]+n[1])?1:-1;
      const inward=[n[0]*s,(d.def.flip?-1:1)*n[1]*s];if(-(b[1]-a[1])*inward[0]+(b[0]-a[0])*inward[1]<0)[a,b]=[b,a];
      const put=(y0,y1,mt)=>{if(y1-y0>0.02)G.add(new T.Mesh(quad(a,b,y0,y1),mt));};
      if(r.layer==="WALLS")put(0,H,wall);
      else if(r.layer==="DOORS")put(Math.min(H,r.src.h||7),H,wall);
      else{const z0=Math.min(H,r.src.z!=null?r.src.z:3),z1=Math.min(H,z0+(r.src.h||4));put(0,z0,wall);put(z0,z1,glass);put(z1,H,wall);}
      if(r.layer!=="DOORS")put(0,0.22,base);}
    labels=[];tags.textContent="";
    for(const i of d.items){const area=i.area,h=area?0.08:i.h,z0=Math.min(Z(i.y),Z(i.y+i.d)),y0=i.over?i.z:0;
      const fill=col(area?"--mat":i.lock?"--lock3d":i.mach?"--mach3d":"--item3d"),mark=i.sel?"--teal":i.bad?"--warn":null;if(mark)fill.lerp(col(mark),i.sel?0.55:0.4);
      const box=(w,t,dd,x,y,z,o)=>{const g=new T.BoxGeometry(w,t,dd),m=new T.Mesh(g,new T.MeshLambertMaterial({color:fill,transparent:o<1,opacity:o,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}));m.position.set(x+w/2,y+t/2,z+dd/2);m.userData.id=i.id;
        const e=new T.LineSegments(new T.EdgesGeometry(g),new T.LineBasicMaterial({color:col(i.bad?"--warn":mark||(i.mach?"--machS":"--itemS"))}));e.position.copy(m.position);e.raycast=()=>{};G.add(m,e);};
      box(i.w,h,i.d,i.x,y0,z0,i.kind==="field"||!area?1:0.5);
      if(i.kind==="field"){const t=0.12;box(i.w,i.h,t,i.x,0,z0,0.35);box(i.w,i.h,t,i.x,0,z0+i.d-t,0.35);box(t,i.h,i.d,i.x,0,z0,0.35);box(t,i.h,i.d,i.x+i.w-t,0,z0,0.35);}
      const el=document.createElement("span");el.textContent=i.name;if(i.sel)el.className="on";tags.append(el);labels.push({el,sel:i.sel,p:new T.Vector3(i.x+i.w/2,y0+h+0.15,z0+i.d/2),w:0,h:0});}
    for(const l of labels){l.w=l.el.offsetWidth;l.h=l.el.offsetHeight;}
    return G;
  }
  function drop(g){g.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(o.material.map)o.material.map.dispose();o.material.dispose();}});scene.remove(g);}
  function draw(){if(!data||!cv.clientWidth)return;gl.render(scene,cam);
    // Labels: nearest first, and skip any that would cover one already placed.
    const W=cv.clientWidth,Hh=cv.clientHeight,used=[],v=new T.Vector3();
    for(const l of labels.slice().sort((a,b)=>(b.sel?1:0)-(a.sel?1:0)||a.p.distanceToSquared(cam.position)-b.p.distanceToSquared(cam.position))){v.copy(l.p).project(cam);const x=(v.x+1)/2*W-l.w/2,y=(1-v.y)/2*Hh-l.h;
      const ok=v.z<1&&x>=0&&y>=0&&x+l.w<=W&&y+l.h<=Hh&&!used.some(u=>x<u[0]+u[2]&&u[0]<x+l.w&&y<u[1]+u[3]&&u[1]<y+l.h);l.el.style.visibility=ok?"visible":"hidden";if(ok){used.push([x,y,l.w,l.h]);l.el.style.transform=`translate(${Math.round(x)}px,${Math.round(y)}px)`;}}}
  function fit(){if(!data)return;const {BW,BH}=data,top=Math.min(data.def.ceil||8,8),v=new T.Vector3(),dir=new T.Vector3(-0.22,1,0.95).normalize();ctl.target.set(BW/2,0,BH/2);
    for(let r=8;r<200;r*=1.04){cam.position.copy(ctl.target).addScaledVector(dir,r);cam.lookAt(ctl.target);cam.updateMatrixWorld();let ok=true;
      for(const x of [0,BW])for(const y of [0,top])for(const z of [0,BH]){v.set(x,y,z).project(cam);if(v.z>1||Math.abs(v.x)>0.95||Math.abs(v.y)>0.93)ok=false;}if(ok)break;}
    ctl.update();draw();}
  function size(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;gl.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();draw();}
  // Pointer: a press that doesn't travel selects; dragging an item slides it along the floor; dragging anything else turns the view.
  // On a touch screen only the selected item drags, so a finger landing on a crowded floor can still turn the view.
  const ray=new T.Raycaster(),level=new T.Plane(new T.Vector3(0,1,0)),at=new T.Vector3();let down=null,held=null;
  const aim=e=>{const b=cv.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),cam);};
  const hitAt=e=>{if(!group)return null;aim(e);return ray.intersectObjects(group.children).find(h=>h.object.userData.id||!h.object.material.transparent)||null;};
  const itemAt=h=>h&&h.object.userData.id&&data.items.find(i=>i.id===h.object.userData.id)||null;
  const release=()=>{held=null;ctl.enableRotate=true;cv.style.cursor="";};
  // Capture phase, so this decides before OrbitControls sees the press. Only turning is switched off: a second finger still zooms.
  host.addEventListener("pointerdown",e=>{
    if(!e.isPrimary){if(held){const h=held;release();if(h.on)act.cancel();}down=null;return;}
    release();down=e.button===0?[e.clientX,e.clientY]:null;if(!down||e.ctrlKey||e.metaKey||e.shiftKey)return;
    const h=hitAt(e),i=itemAt(h);if(!i||i.lock||e.pointerType==="touch"&&!i.sel)return;
    held={id:i.id,p:h.point.clone(),x:i.x,y:i.y,pid:e.pointerId,on:false};ctl.enableRotate=false;cv.style.cursor="grabbing";
  },true);
  cv.addEventListener("pointermove",e=>{
    if(!held){if(e.pointerType==="mouse"&&!e.buttons){const i=itemAt(hitAt(e));cv.style.cursor=i?i.lock?"pointer":"grab":"";}return;}
    if(e.pointerId!==held.pid)return;
    if(!held.on){if(Math.hypot(e.clientX-down[0],e.clientY-down[1])<=5)return;held.on=true;act.start(held.id);}
    // Follow the pointer at the height where the item was grabbed.
    level.constant=-held.p.y;aim(e);if(!ray.ray.intersectPlane(level,at))return;
    act.move(held.id,held.x+at.x-held.p.x,held.y+(at.z-held.p.z)*(data.def.flip?-1:1));
  });
  cv.addEventListener("pointerup",e=>{if(!e.isPrimary)return;const h=held,d=down;release();down=null;
    if(h&&h.on||!d||Math.hypot(e.clientX-d[0],e.clientY-d[1])>5)return;const i=itemAt(hitAt(e));act.pick(i?i.id:null);});
  cv.addEventListener("pointercancel",e=>{if(held&&e.pointerId===held.pid)release();down=null;});
  ctl.addEventListener("change",draw);new ResizeObserver(size).observe(host);
  return {fit,update(d){data=d;if(group)drop(group);group=build(d);scene.add(group);if(room!==d.room){room=d.room;size();fit();}else draw();}};
}
