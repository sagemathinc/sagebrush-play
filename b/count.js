import {engine} from '../engine.js';

// Units on the drag lattice. The projected boundary is |P|=1 for the
// monic cubic P with our three foci as roots. Count critical points
// outside that level (multiplicities included).
export const unit=1024;

const setup=`
def mul(x,y):
    a,b=x
    c,d=y
    return (a*c-b*d,a*d+b*c)

def square(x): return mul(x,x)
def norm(x): return x[0]**2+x[1]**2

def sign(x): return (x>0)-(x<0)
def radical(a,b,d):
    # sign(a + b sqrt(d)), d nonnegative
    if not d or not b: return sign(a)
    if a*b>=0: return sign(b)
    return sign(a)*sign(a*a-b*b*d)

def count(points,unit):
    x,y,z=points
    t=tuple(map(sum,zip(x,y,z)))
    v=tuple(map(sum,zip(mul(x,y),mul(y,z),mul(z,x))))
    u=mul(mul(x,y),z)
    k=tuple(a-3*b for a,b in zip(square(t),v))
    m=tuple(-2*a+9*b-27*c for a,b,c in zip(mul(square(t),t),mul(t,v),u))
    # The two critical values in lattice units are (m ± 2 k sqrt(k))/27.
    # Compare their squared norms to unit**6. The signed differences
    # multiplied by 729 are conjugates L ± R. Use their sum and product
    # to count positives without having to choose a complex square root.
    h=729*unit**6
    i=norm(m)
    j=norm(k)
    e=mul(square((m[0],-m[1])),mul(square(k),k))[0]
    pair_sum=radical(i-h,4*j,j)
    product=radical((i-h)**2+16*j**3-8*e,-8*h*j,j)
    positive=1 if product<0 else (int(pair_sum>0)*(2 if product>0 else 1))
    # Only for positioning the flash when a neck changes state.
    root=complex(*k)**0.5
    saddles=[]
    for direction in (-1,1):
        p=(complex(*t)+direction*root)/(3*unit)
        level=abs((p-complex(*x)/unit)*(p-complex(*y)/unit)*(p-complex(*z)/unit))
        saddles.append([abs(level-1),p.real,p.imag])
    return [positive+1,product==0,sorted(saddles)]
`;

export async function counter() {
  const sb=await engine({sage:false,setup});
  return points=>sb.compute('count(points,unit)',{vars:{points,unit},onlyLatest:true});
}

// Temporary floating-point preview before the worker starts.
export function preview(points) {
  const [a,b,c]=points;
  const dx=[a[0]-b[0],b[0]-c[0],c[0]-a[0]], dy=[a[1]-b[1],b[1]-c[1],c[1]-a[1]];
  let k=0,l=0;
  for(let i=0;i<3;i++) {k+=(dx[i]**2-dy[i]**2)/2;l+=dx[i]*dy[i]}
  const u=Math.sqrt(Math.max(0,(Math.hypot(k,l)+k)/2));
  const v=Math.sqrt(Math.max(0,(Math.hypot(k,l)-k)/2))*(l<0?-1:1);
  let n=1;
  for(const sign of [1,-1]){
    const x=(a[0]+b[0]+c[0]+sign*u)/3,y=(a[1]+b[1]+c[1]+sign*v)/3;
    if(points.reduce((r,[p,q])=>r*((x-p)**2+(y-q)**2),1)>1) n++;
  }
  return n;
}
