// The geometry: the ball cut into pyramids, and the flat net of the icosahedron on which they come to stand.
import * as THREE from '../three/three.module.js'
const {Vector3,Matrix4,Quaternion}=THREE
const V=(x,y,z)=>new Vector3(x,y,z)
const {PI,sin,cos,acos,sqrt,max}=Math
const UP=V(0,1,0), EDGE=1/sin(2*PI/5), ROW=EDGE*sqrt(3)/2
// Angles of the closed net: slope of a face at the lowest vertex, and the bend between two neighbouring faces.
const SLOPE=acos(sqrt((5+2*sqrt(5))/15)), BEND=PI-acos(-sqrt(5)/3)

// One of five petals, flat: u to the right, v outwards.
const net=(u,v)=>V(u*EDGE,0,-v*ROW)
export const PETAL=[
 [net(0,0),net(.5,1),net(-.5,1)],
 [net(-.5,1),net(.5,1),net(0,2)],
 [net(.5,1),net(1,2),net(0,2)],
 [net(0,2),net(1,2),net(.5,3)]
]
const HINGE=[[net(-.5,1),net(.5,1)],[net(0,2),net(.5,1)],[net(0,2),net(1,2)]]

function hinge([from,to],size,angle){
 const p=from.clone().multiplyScalar(size)
 const m=new Matrix4().makeRotationAxis(to.clone().sub(from).normalize(),angle)
 return new Matrix4().makeTranslation(p.x,p.y,p.z).multiply(m).multiply(new Matrix4().makeTranslation(-p.x,-p.y,-p.z))
}
// Where the 20 faces are when the net is open by t (0: closed, 1: flat) and stretched by size.
export function poses(t,size){
 const out=[]
 for(let i=0;i<5;i++){
  let m=new Matrix4().makeRotationY(i*2*PI/5).multiply(new Matrix4().makeRotationX(SLOPE*(1-t)))
  out.push(m)
  for(const h of HINGE){ m=m.clone().multiply(hinge(h,size,BEND*(1-t)));out.push(m) }
 }
 return out
}
const middle=(a,b)=>a.clone().add(b)

// The pyramids after k steps. Each has a place in the closed ball and a place on the flat net.
export function pyramids(k){
 const closed=poses(0,1), list=[]
 let stretch=1
 closed.forEach((frame,face)=>{
  const back=frame.clone().invert(), flat=PETAL[face%4]
  const ball=flat.map(p=>p.clone().applyMatrix4(frame).sub(UP))
  let todo=[[ball,flat]]
  for(let i=0;i<k;i++)todo=todo.flatMap(([[a,b,c],[u,v,w]])=>{
   const p=middle(b,c).normalize(),q=middle(c,a).normalize(),r=middle(a,b).normalize()
   const x=middle(v,w).multiplyScalar(.5),y=middle(w,u).multiplyScalar(.5),z=middle(u,v).multiplyScalar(.5)
   return [[[a,r,q],[u,z,y]],[[r,b,p],[z,v,x]],[[q,p,c],[y,x,w]],[[p,q,r],[x,y,z]]]
  })
  for(const [tri,cell] of todo){
   const at=(p)=>p.clone().add(UP).applyMatrix4(back)
   const base=tri.map(at),apex=at(V(0,0,0))
   const g=base[0].clone().add(base[1]).add(base[2]).multiplyScalar(1/3)
   const c=cell[0].clone().add(cell[1]).add(cell[2]).multiplyScalar(1/3)
   const normal=base[1].clone().sub(base[0]).cross(base[2].clone().sub(base[0])).normalize()
   if(normal.y<0)normal.negate()
   const tilt=new Quaternion().setFromUnitVectors(normal,UP)
   // turn about the vertical so that the corners point as the cell's corners do
   let s=0,co=0
   base.forEach((b,i)=>{
    const d=b.clone().sub(g).applyQuaternion(tilt),e=cell[i].clone().sub(c)
    s+=d.z*e.x-d.x*e.z;co+=d.x*e.x+d.z*e.z
   })
   const turn=new Quaternion().setFromAxisAngle(UP,Math.atan2(s,co)).multiply(tilt)
   if(turn.w<0)turn.set(-turn.x,-turn.y,-turn.z,-turn.w)
   const half=sqrt(max(0,1-turn.w*turn.w)),angle=2*Math.atan2(half,turn.w)
   const w=half<1e-9?V(0,0,0):V(turn.x,turn.y,turn.z).multiplyScalar(angle/half)
   // how far the net must be stretched for this base to fit in its cell
   for(let i=0;i<3;i++){
    const out=cell[i].clone().sub(c).negate().normalize()
    const room=cell[(i+1)%3].clone().sub(c).dot(out)
    for(const b of base)stretch=max(stretch,b.clone().sub(g).applyQuaternion(turn).dot(out)/room)
   }
   list.push({face,base,apex,g,c,w})
  }
 })
 return {list,stretch}
}
export function build(k){
 const {list,stretch}=pyramids(k)
 const verts=12*list.length
 const data={position:3,normal:3,from:3,to:3,spin:3,face:1,corner:3,tone:1}
 for(const key in data)data[key]={size:data[key],array:new Float32Array(data[key]*verts),at:0}
 const put=(key,...x)=>{ const d=data[key];d.array.set(x,d.at);d.at+=x.length }
 list.forEach(({face,base:[a,b,c],apex,g,c:cell,w},i)=>{
  const tone=(Math.sin(i*12.9898+face*78.233)*43758.5453%1+1)%1
  for(const [p,q,r,side] of [[a,b,c,0],[b,a,apex,1],[c,b,apex,1],[a,c,apex,1]]){
   const n=q.clone().sub(p).cross(r.clone().sub(p)).normalize()
   const inside=apex.clone().add(g).multiplyScalar(.5).sub(p)
   const order=n.dot(inside)>0?[p,r,q]:[p,q,r]
   if(order[1]===r)n.negate()
   for(const x of order){
    put('position',x.x,x.y,x.z);put('normal',n.x,n.y,n.z)
    put('from',g.x,g.y,g.z);put('to',cell.x*stretch,0,cell.z*stretch);put('spin',w.x,w.y,w.z)
    put('face',face);put('tone',tone+2*side)
    // on a side the third coordinate is the height above the base
    put('corner',x===p?1:0,x===q?1:0,x===r?1:0)
   }
  }
 })
 const geometry=new THREE.BufferGeometry()
 const of=({array,size})=>new THREE.BufferAttribute(array,size)
 geometry.setAttribute('position',of(data.position))
 geometry.setAttribute('normal',of(data.normal))
 geometry.setAttribute('from',of(data.from))
 geometry.setAttribute('to',of(data.to))
 geometry.setAttribute('spin',of(data.spin))
 geometry.setAttribute('face',of(data.face))
 geometry.setAttribute('corner',of(data.corner))
 geometry.setAttribute('tone',of(data.tone))
 return {geometry,stretch,count:list.length}
}
