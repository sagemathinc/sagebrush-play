// What the engine computes: a fixed text of Python and Sage; what varies goes in through vars.
import { engine } from "../engine.js";

const setup = `
import _sage_ec as ec
from math import isqrt,log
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
    for x,y in (ec.point_search_engine(tuple(F._a),0,R=H*u*u) if H else []): # (only for checks: the page finds them by itself)
        x,y=Fraction(x),Fraction(y); X=x/u**2
        if max(abs(X.numerator),X.denominator)<=H:
            out['points'].append([rat(X),rat(y/u**3),finite.get(x,0)])
    out['points'].sort(key=lambda p:max(abs(int(p[0][0])),int(p[0][1])))
    out['bad']=[[int(p),str(M.kodaira_symbol(p)),int(M.tamagawa_number(p))] for p in M.bad_primes()]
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


# the periods: everything is decided in whole numbers; they are enclosed between two numbers N/2^p, every rounding directed outwards

def ceil_div(x,y): return -((-x)//y)
def ceil_sqrt(x):
    r=isqrt(x)
    return r if r*r==x else r+1

class Unsure(Exception): pass

def pi_bounds(p):
    # Machin: pi/4 = 4 arctan(1/5) - arctan(1/239), alternating series
    def arctan(n):
        low=high=0
        k,power=0,n
        while True:
            d=(2*k+1)*power
            down,up=(1<<p)//d,ceil_div(1<<p,d)
            if k%2==0: low+=down; high+=up
            else: low-=up; high-=down
            if up<=1: return low-1,high+1
            k+=1; power*=n*n
    a,b=arctan(5),arctan(239)
    return 4*(4*a[0]-b[1]),4*(4*a[1]-b[0])

PI={}
def pi_at(p):
    if p not in PI: PI[p]=pi_bounds(p)
    return PI[p]

def sqrt_in(x,p):
    if x[0]<=0: raise Unsure
    return isqrt(x[0]<<p),ceil_sqrt(x[1]<<p)

def agm_in(x,y):
    # the mean is monotone in both numbers and lies between them
    a,b=x[0],y[0]
    while abs(a-b)>4: a,b=(a+b)//2,isqrt(a*b)
    low=min(a,b)
    a,b=x[1],y[1]
    while abs(a-b)>4: a,b=(a+b+1)//2,ceil_sqrt(a*b)
    return low,max(a,b)

def over(x,y,p): return (x[0]<<p)//y[1],ceil_div(x[1]<<p,y[0])
def minus(x,y): return x[0]-y[1],x[1]-y[0]

def roots(A,B,M,two,p):
    # each root lies in [N, N+1]/2^p: a change of sign, seen exactly
    q=1<<p
    def f(n): return M*n**3+(A*n<<(2*p))+(B<<(3*p))
    def find(l,h):
        s=f(h)>0
        if (f(l)>0)==s: raise Unsure
        while h-l>1:
            m=(l+h)//2
            if (f(m)>0)==s: h=m
            else: l=m
        return l,h
    top=q*(2+max(abs(A),abs(B))//M)
    if not two: return [find(-top,top)]
    c=isqrt((-A<<(2*p))//(3*M))
    return [find(c,top),find(-c,c),find(-top,-c)]

def figures(x,p,n):
    # n significant digits, correctly rounded, or Unsure
    def one(v):
        e=len(str(v*10**9>>p))-9 if v*10**9>>p else -8
        while True:
            s=n-e
            m=(2*v*10**s+(1<<p))>>(p+1)
            if len(str(m))==n: break
            e+=1 if len(str(m))>n else -1
        t=str(m).rjust(s+1,'0')
        return t[:-s]+'.'+t[-s:]
    a,b=one(x[0]),one(x[1])
    if a!=b: raise Unsure
    return a

def periods(A,B,M,two,p):
    pi=pi_at(p)
    if two:
        e1,e2,e3=roots(A,B,M,True,p)
        u,v,w=[sqrt_in(d,p) for d in (minus(e1,e3),minus(e1,e2),minus(e2,e3))]
        return over(pi,agm_in(u,v),p),over(pi,agm_in(u,w),p)
    e,=roots(A,B,M,False,p)
    square=(0 if e[0]<=0<=e[1] else min(e[0]**2,e[1]**2),max(e[0]**2,e[1]**2))
    H=sqrt_in((((3*square[0])>>p)+(A<<p)//M,((3*square[1])>>p)+1+ceil_div(A<<p,M)),p)
    r=sqrt_in((4*H[0],4*H[1]),p)
    s=sqrt_in((2*H[0]+3*e[0],2*H[1]+3*e[1]),p)
    t=sqrt_in((2*H[0]-3*e[1],2*H[1]-3*e[0]),p)
    m=agm_in(r,s)
    return over((2*pi[0],2*pi[1]),m,p),over(pi,agm_in(r,t),p)

def lattice(A,B,M):
    # a = A/M, b = B/M, not singular
    D=4*A**3+27*M*B**2; two=D<0; out={}
    p=160
    while True:
        try:
            w,h=periods(A,B,M,two,p)
            t=over(h,w,p)
            out['w1'],out['w2']=figures(w,p,30),figures(h,p,30)
            q=1<<p
            if two:
                g=[1,0,0,1] if B<=0 else [0,-1,1,0]
                re,im='0',('1' if B==0 else figures(t if B<0 else over((q,q),t,p),p,12))
            elif A<=0:
                g=[1,0,0,1] if B<0 else [1,-1,2,-1]
                re,im='0.5',figures(t if B<0 else over((q,q),(4*t[0],4*t[1]),p),p,12)
            else:
                g=[1,-1,1,0] if B<=0 else [1,0,-1,1]
                if B==0: re,im='0','1'
                else:
                    # (|t^2-1/4| + i t)/(t^2+1/4)
                    k=(t[0]**2+(q*q>>2),t[1]**2+(q*q>>2))
                    top=(t[0]**2-(q*q>>2),t[1]**2-(q*q>>2))
                    if B>0: top=(-top[1],-top[0])
                    if top[0]<=0: raise Unsure
                    re=figures(((top[0]<<p)//k[1],ceil_div(top[1]<<p,k[0])),p,12)
                    im=figures(((t[0]*q<<p)//k[1],ceil_div(t[1]*q<<p,k[0])),p,12)
            out['tau'],out['g']=[re,im],[int(x) for x in g]
            return out
        except Unsure:
            p*=2
            if p>3000: raise ValueError('no enclosure')

def rank(A,B,d):
    # The bounds of the engine; a rank only where the two agree. The class group in them may use the Riemann hypothesis for
    # Hecke L-functions, a theorem since 2026; 'rest' is what else they would assume.
    # The rank is the order of vanishing (a theorem over Q since 2026), so the sign of the functional equation tells whether it is odd.
    M=curves(A,B,d)[4]; low,high=[int(x) for x in M.rank_bounds()]; rest=[str(x) for x in M.descent_assumptions() if str(x)!='GRH']; by=''
    if low<high and not rest:
        odd=int(M.root_number())<0; by='sign'
        if (low%2==1)!=odd: low+=1
        if (high%2==1)!=odd: high-=1
        if low>high: raise ValueError('the sign contradicts the bounds')
    return {'low':low,'high':high,'rest':rest,'by':by}

def sign(A,B,d): return int(curves(A,B,d)[4].root_number())

def reduce(A,B,d,p):
    # what the engine says about E at p, not seeing the page's own equation modulo p
    M=curves(A,B,d)[4]; N=int(M.conductor())
    out={'ap':int(M.ap(p)),'kod':str(M.kodaira_symbol(p)) if N%p==0 else 'I0','tam':int(M.tamagawa_number(p)) if N%p==0 else 1,'f':0}
    while N%p==0: N//=p; out['f']+=1
    return out

def look(p,a,b,d):
    # y^2 = x^3 + ax + b over GF(p), p > 3, and its twist by d
    F=GF(p); E=EllipticCurve(F,[a,b]); T=EllipticCurve(F,[d^2*a,d^3*b])
    c=lambda x: int(x) if 2*int(x)<p else int(x)-p
    return dict(N=int(E.cardinality()),t=int(E.trace_of_frobenius()),j=c(E.j_invariant()),D=c(E.discriminant()),
        inv=sorted(int(n) for n in E.abelian_group().invariants()),gens=[[c(u) for u in P.xy()] for P in E.gens()],ss=bool(E.is_supersingular()),
        twist=int(T.cardinality()),tinv=sorted(int(n) for n in T.abelian_group().invariants()),two=int(E.count_points(2)[1]))

ready = lattice(-7, 2, 2), facts(-7, 2, 2, 0), look(31, 12, 1, -1), reduce(-7, 2, 2, 31)
`;
export async function exact() {
 const sb = await engine({ setup });
 return {
  lattice: (A, B, d) => sb.compute("lattice(A, B, d)", { vars: { A, B, d }, onlyLatest: true, key: "lattice" }),
  facts: (A, B, d, H = 0) => sb.compute("facts(A, B, d, H)", { vars: { A, B, d, H }, onlyLatest: true, key: "facts" }),
  walk: (A, B, d, x, y) => sb.compute("walk(A, B, d, x, y, 100)", { vars: { A, B, d, x, y }, onlyLatest: true, key: "walk" }),
  rank: (A, B, d) => sb.compute("rank(A, B, d)", { vars: { A, B, d }, onlyLatest: true, key: "rank", limit: 20000 }),
  sign: (A, B, d) => sb.compute("sign(A, B, d)", { vars: { A, B, d }, onlyLatest: true, key: "sign", limit: 20000 }),
  look: (p, a, b, d) => sb.compute("look(p, a, b, d)", { vars: { p, a, b, d }, onlyLatest: true, key: "look" }),
  reduce: (A, B, d, p) => sb.compute("reduce(A, B, d, p)", { vars: { A, B, d, p }, onlyLatest: true, key: "reduce" }),
 };
}
