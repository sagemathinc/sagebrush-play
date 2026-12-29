import {engine} from '../engine.js';

// E: y^2 = x^3 + a x + b with a = A/d, b = B/d. With u the least number for which u^4 a and u^6 b are
// integers, (x, y) -> (u^2 x, u^3 y) goes to the integral model F; every point comes back exactly.
const setup=`
import _sage_ec as ec
from math import gcd,isqrt,log
from fractions import Fraction
from functools import lru_cache

def rat(q): return [str(int(q.numerator)),str(int(q.denominator))]
def root(q):
    r=Fraction(isqrt(q.numerator),isqrt(q.denominator))
    if r*r!=q: raise ValueError('not a square')
    return r
def primes(n): return [[str(int(p)),int(e)] for p,e in ZZ(abs(int(n))).factor()]

@lru_cache(maxsize=60)
def curves(A,B,d):
    a,b=Fraction(A,d),Fraction(B,d); u=1
    while (a*u**4).denominator>1 or (b*u**6).denominator>1: u+=1
    F=EllipticCurve([ZZ(int(a*u**4)),ZZ(int(b*u**6))])
    return a,b,u,F,F.minimal_model()

def pair(P): # a point of F, as two Fractions
    return Fraction(int(P[0].numerator()),int(P[0].denominator())),Fraction(int(P[1].numerator()),int(P[1].denominator()))
def fr(q): return QQ(q.numerator)/QQ(q.denominator)
def down(P,u):
    x,y=pair(P); return [rat(x/u**2),rat(y/u**3)]

def facts(A,B,d,H):
    a,b,u,F,M=curves(A,B,d)
    out={'A':A,'B':B,'d':d,'u':u,'model':[int(t) for t in M.a_invariants()]}
    D=int(M.discriminant()); N=int(M.conductor())
    out['delta']=[1 if D>0 else -1,primes(D),str(abs(D))]
    out['N']=[primes(N),str(N)]
    D=4*a**3+27*b**2
    out['disc']=rat(-16*D); out['j']=rat(1728*4*a**3/D)
    T=F.torsion_subgroup()
    out['torsion']=[int(t) for t in T.invariants()]
    finite={pair(P)[0]:int(P.order()) for P in F.torsion_points() if not P.is_zero()}
    out['points']=[]
    for x,y in ec.point_search_engine(tuple(F._a),0,R=H*u*u):
        x,y=Fraction(x),Fraction(y); X=x/u**2
        if max(abs(X.numerator),X.denominator)<=H:
            out['points'].append([rat(X),rat(y/u**3),finite.get(x,0)])
    out['points'].sort(key=lambda p:max(abs(int(p[0][0])),int(p[0][1])))
    out['bad']=[[int(p),str(M.kodaira_symbol(p)),int(M.tamagawa_number(p))] for p in M.bad_primes()]
    out['sign']=int(M.root_number())
    return out

def digits(low,high,n):
    # n digits after the point if both ends round to them
    q=10**n; f=lambda v:(2*v.numerator*q+v.denominator)//(2*v.denominator)
    if f(low)!=f(high): return None
    s=str(f(low)).rjust(n+1,'0'); return s[:-n]+'.'+s[-n:]

def height(M,P):
    low,high=ec.canonical_height_ball(tuple(M._a),M._to_min(P),M._bad())
    n=4
    while n>1 and digits(low,high,n) is None: n-=1
    return digits(low,high,n),float(low)

def walk(A,B,d,x,y,most):
    # the multiples of P = (x, y); as many as have at most about this many digits
    a,b,u,F,M=curves(A,B,d)
    x,y=[Fraction(int(p),int(q)) for p,q in (x,y)]
    P=F(fr(x*u**2),fr(y*u**3)); order=P.order(); order=0 if order==oo else int(order)
    out={'A':A,'B':B,'d':d,'order':order,'h':['0',0.0]}
    if order: n=12
    else:
        out['h']=height(M,P)
        n=max(5,min(24,isqrt(int(most*log(10)/out['h'][1]))))
    out['x']=[]; Q=P
    for i in range(n):
        out['x'].append(None if Q.is_zero() else down(Q,u)[0])
        Q=Q+P
    return out

facts(-7,2,2,1000); walk(-7,2,2,['0','1'],['1','1'],100)
`;

export async function exact(){
  const sb=await engine({setup});
  return {
    facts:(A,B,d)=>sb.compute('facts(A,B,d,1000)',{vars:{A,B,d},onlyLatest:true,key:'facts'}),
    walk:(A,B,d,x,y)=>sb.compute('walk(A,B,d,x,y,100)',{vars:{A,B,d,x,y},onlyLatest:true,key:'walk'})
  };
}
