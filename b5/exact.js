import {engine} from '../engine.js';

// The same curve in the engine's Sage layer, which computes the group in its own way.
const setup=`
def look(p,a,b,d):
    F=GF(p); E=EllipticCurve(F,[a,b]); T=EllipticCurve(F,[d^2*a,d^3*b])
    c=lambda x: int(x) if 2*int(x)<p else int(x)-p
    A=E.abelian_group()
    return dict(p=p,a=a,b=b,N=int(E.cardinality()),t=int(E.trace_of_frobenius()),j=c(E.j_invariant()),D=c(E.discriminant()),
        inv=sorted(int(n) for n in A.invariants()),gens=[[c(u) for u in P.xy()] for P in E.gens()],ss=bool(E.is_supersingular()),
        twist=int(T.cardinality()),tinv=sorted(int(n) for n in T.abelian_group().invariants()),two=int(E.count_points(2)[1]))
`;
export async function exact(){
  const sb=await engine({sage:true,setup:setup+'\nready=look(31,-1,1,-1)\n'});
  return (p,a,b,d)=>sb.compute('look(p,a,b,d)',{vars:{p,a,b,d},onlyLatest:true});
}
