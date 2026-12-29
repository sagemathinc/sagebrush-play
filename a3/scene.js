import * as T from "../three/three.module.js";

const UP=new T.Vector3(0,1,0),jewels=n=>Array.from({length:n},(_,i)=>new T.Color().setHSL((i*.618034+.09)%1,.78,i%2?.42:.52));

function number(k){ // the number of a place, drawn once
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=96;
  const c=canvas.getContext("2d");
  c.font="54px Georgia,serif";c.textAlign="center";c.textBaseline="middle";
  c.lineWidth=10;c.lineJoin="round";c.strokeStyle="#07101cdd";c.strokeText(k,48,50);
  c.fillStyle="#fff3d2";c.fillText(k,48,50);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return new T.Sprite(new T.SpriteMaterial({map,depthTest:false,transparent:true,fog:false}));
}
function glow(){
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=128;
  const c=canvas.getContext("2d"),g=c.createRadialGradient(64,64,10,64,64,64);
  g.addColorStop(0,"#ffe3a0c0");g.addColorStop(.42,"#ffcf7040");g.addColorStop(1,"#ffd27000");
  c.fillStyle=g;c.fillRect(0,0,128,128);
  return new T.CanvasTexture(canvas);
}

export function scene(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.12;
  const world=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.1,60),spin=new T.Group();
  camera.position.z=11.4;
  world.add(spin);
  world.fog=new T.Fog(0x0b1725,10.4,19);

  // light: a few bright panels, seen only in the glass
  const room=new T.Scene(),panel=(x,y,z,w,h,color,strength)=>{
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(strength),side:T.DoubleSide}));
    m.position.set(x,y,z);m.lookAt(0,0,0);room.add(m);
  };
  room.background=new T.Color(0x3a4c5e);
  panel(0,6,2,7,3,"#fff0d0",7);panel(-6,1,4,2,6,"#8fc7ff",4);panel(6,-1,3,2,5,"#ffb070",3.4);panel(0,-6,0,8,4,"#214a66",2);
  const maker=new T.PMREMGenerator(renderer);
  world.environment=maker.fromScene(room,.03).texture;
  const sun=new T.DirectionalLight(0xfff2dd,1.5);
  sun.position.set(2,5,6);world.add(sun);

  const bead=new T.SphereGeometry(.235,40,28),rod=new T.CylinderGeometry(1,1,1,14,1,true);
  const gold=new T.MeshStandardMaterial({color:0xf0c274,metalness:.62,roughness:.3});
  const ghost=new T.MeshBasicMaterial({color:0xaedcff,transparent:true,opacity:.34,depthWrite:false});
  const halo=glow(),ringShape=new T.TorusGeometry(.36,.026,10,48),ringPaint=new T.MeshBasicMaterial({color:0xffffff});
  let beads=[],rods=[],lines=[],numbers=[],places=[];
  const ring=new T.Mesh(ringShape,ringPaint);
  ring.visible=false;

  const lay=(m,a,b,r)=>{
    const d=b.clone().sub(a),size=d.length();
    m.position.copy(a).addScaledVector(d,.5);
    m.scale.set(r,Math.max(size,1e-4),r);
    if(size>1e-4)m.quaternion.setFromUnitVectors(UP,d.divideScalar(size));
  };
  function pool(list,count,paint){
    while(list.length<count){const m=new T.Mesh(rod,paint);spin.add(m);list.push(m);}
    list.forEach((m,i)=>{m.visible=i<count;});
  }
  // The numbers lie in the plane through the middle, so all have one size. Each stands close beside its own place, on the
  // side where it is farthest from the other beads, rods and numbers; it changes side only if that is clearly better.
  let spots=[],turns=[],joined=[],calm=0,time=0,round=0;
  const seen=new T.Quaternion();
  const angle=k=>k*Math.PI/6,apart=(x,y,[u,v])=>Math.hypot(x-u,y-v);
  const near=(x,y,[a,b],[c,d])=>{
    const p=c-a,q=d-b,t=Math.max(0,Math.min(1,((x-a)*p+(y-b)*q)/(p*p+q*q+1e-9)));
    return Math.hypot(a+t*p-x,b+t*q-y);
  };
  function label(){
    const far=camera.position.z,p=new T.Vector3(),now=performance.now(),part=1-Math.exp(-Math.min(now-time,200)/70);
    time=now;
    calm=Math.abs(seen.dot(spin.quaternion))>1-1e-9?calm+1:0; // a few rounds after the last turn the sides stay
    seen.copy(spin.quaternion);
    const choose=calm<7&&round++%3===0;
    spots=places.map(v=>{
      p.copy(v).applyQuaternion(spin.quaternion);
      const s=far/(far-p.z);
      return [p.x*s,p.y*s,s];
    });
    const at=spots.map(([x,y,s],i)=>{const r=.16+.235*s,k=turns[i]?.side??0;return [x+r*Math.cos(angle(k)),y+r*Math.sin(angle(k))];});
    spots.forEach(([x,y,s],i)=>{
      const r=.16+.235*s,cost=k=>{
        const u=x+r*Math.cos(angle(k)),v=y+r*Math.sin(angle(k));
        let sum=-.05*(u*x+v*y)/(Math.hypot(x,y)+.3);
        spots.forEach((o,j)=>{
          if(j===i)return;
          const d=apart(u,v,o),e=apart(u,v,at[j]);
          sum+=Math.max(0,.62-d)*4+(d<r+.08?1.5:0)+Math.max(0,.42-e)*3;
        });
        for(const [a,b] of joined)sum+=Math.max(0,.2-near(u,v,spots[a],spots[b]))*2.2;
        return sum;
      };
      const old=turns[i];
      let best=old?.side??0,least=old?cost(best)-.12:1e9;
      if(choose||!old)for(let k=0;k<12;k++){const c=cost(k);if(c<least){least=c;best=k;}}
      if(!old)turns[i]={side:best,angle:angle(best)};
      else old.side=best;
      const t=turns[i];
      let turn=angle(best)-t.angle;
      turn=Math.atan2(Math.sin(turn),Math.cos(turn));
      t.angle+=Math.abs(turn)<.02?turn:turn*part;
      if(Math.abs(turn)>=.02||calm<7)restless=true;
      at[i]=[x+r*Math.cos(t.angle),y+r*Math.sin(t.angle)];
      numbers[i].position.set(at[i][0],at[i][1],0);
      numbers[i].material.opacity=Math.min(1,.8+.2*(s-.85)/.15);
    });
  }
  let restless=false;
  return {
    labels:()=>numbers.map((s,i)=>[s.position.x,s.position.y,...(spots[i]??[0,0,1])]),
    show(at){ // new places, new beads
      for(const o of [...beads,...numbers]){o.removeFromParent();o.material.dispose();o.material.map?.dispose();}
      places=at.map(p=>new T.Vector3(...p));turns=[];calm=0;
      const colours=jewels(at.length);
      beads=places.map((p,i)=>{
        const m=new T.Mesh(bead,new T.MeshPhysicalMaterial({color:colours[i],roughness:.16,clearcoat:1,clearcoatRoughness:.08,emissive:colours[i],emissiveIntensity:.16}));
        const h=new T.Sprite(new T.SpriteMaterial({map:halo,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
        h.scale.setScalar(1.2);h.visible=false;m.add(h);
        m.position.copy(p);spin.add(m);return m;
      });
      numbers=places.map((p,i)=>{
        const s=number(i+1);
        s.scale.setScalar(.56);s.renderOrder=9;world.add(s);return s;
      });
      spin.add(ring);
    },
    // where: the position of each bead; edges: pairs of places; ends(i): where the end of an edge at place i is now
    set(where,edges,ends,moving){
      if(joined!==edges)calm=0;
      joined=edges;
      beads.forEach((m,k)=>m.position.copy(where[k]));
      pool(rods,edges.length,gold);
      pool(lines,moving?edges.length:0,ghost);
      edges.forEach(([a,b],i)=>{
        lay(rods[i],ends(a),ends(b),.05);
        if(moving)lay(lines[i],places[a],places[b],.03);
      });
    },
    light(on,held){ // on: null or which beads belong to the orbit; held: the place with the ring
      beads.forEach((m,k)=>{
        const yes=on?.[k];
        m.children[0].visible=Boolean(yes);
        m.material.emissiveIntensity=yes?.5:on?.01:.16;
        m.material.envMapIntensity=on&&!yes?.35:1;
        m.material.clearcoat=on&&!yes?.2:1;
        m.material.opacity=on&&!yes?.38:1;m.material.transparent=Boolean(on&&!yes);
      });
      ring.visible=held>=0;
      if(held>=0)ring.position.copy(places[held]);
    },
    places:()=>places,
    turn(x,y){
      spin.quaternion.premultiply(new T.Quaternion().setFromEuler(new T.Euler(y,x,0)));
    },
    pose(x,y){spin.quaternion.setFromEuler(new T.Euler(x,y,0));},
    size(w,h){
      renderer.setSize(w,h,false);
      camera.aspect=w/h;
      const half=2.72; // what has to fit, half of it
      camera.fov=2*Math.atan(half/11.4/Math.min(1,w/h))*180/Math.PI;
      camera.updateProjectionMatrix();
    },
    nearest(x,y,w,h,most){ // the place next to a point of the screen
      let best=most,found=-1;
      spin.updateMatrixWorld();
      places.forEach((p,i)=>{
        const q=p.clone().applyMatrix4(spin.matrixWorld),z=q.z;
        q.project(camera);
        const d=Math.hypot((q.x+1)/2*w-x,(1-q.y)/2*h-y)-z*1.5;
        if(d<best){best=d;found=i;}
      });
      return found;
    },
    spot(v,w,h){
      spin.updateMatrixWorld();
      const q=places[v].clone().applyMatrix4(spin.matrixWorld).project(camera);
      return [(q.x+1)/2*w,(1-q.y)/2*h];
    },
    draw(){ // true: a number is still on its way, draw again
      restless=false;label();
      ring.quaternion.copy(spin.quaternion).invert();
      renderer.render(world,camera);
      return restless;
    }
  };
}

// The way of all places under a permutation. If a rotation of space does it, the whole graph turns;
// else each vertex goes along an arc of its own.
export function way(places,g){
  const turn=rotation(places,g);
  if(turn)return (p,t)=>p.clone().applyAxisAngle(turn.axis,turn.angle*t);
  const side=new T.Vector3(.36,.86,.36).normalize();
  const arcs=places.map((a,i)=>{
    const b=places[g[i]],d=b.clone().sub(a),n=d.clone().cross(side);
    if(n.length()<.01)n.set(d.length(),0,0);
    return {a,b,n:n.setLength(.3*d.length())};
  });
  return (p,t,i)=>arcs[i].a.clone().lerp(arcs[i].b,t).addScaledVector(arcs[i].n,Math.sin(Math.PI*t));
}
function rotation(places,g){
  const n=places.length;
  for(let i=0;i<n;i++)for(let j=0;j<i;j++)for(let k=0;k<j;k++){
    const from=new T.Matrix4().makeBasis(places[i],places[j],places[k]);
    if(Math.abs(from.determinant())<.5)continue;
    const m=new T.Matrix4().makeBasis(places[g[i]],places[g[j]],places[g[k]]).multiply(from.invert());
    if(m.determinant()<0||places.some((p,v)=>p.clone().applyMatrix4(m).distanceTo(places[g[v]])>.01))return null;
    const q=new T.Quaternion().setFromRotationMatrix(m),s=Math.hypot(q.x,q.y,q.z);
    if(s<1e-6)return null;
    let angle=2*Math.atan2(s,q.w),axis=new T.Vector3(q.x,q.y,q.z).divideScalar(s);
    if(angle>Math.PI+.001){angle=2*Math.PI-angle;axis.negate();}
    return {axis,angle};
  }
  return null;
}
