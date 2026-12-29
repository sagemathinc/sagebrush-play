import {engine} from '../engine.js';

// a = A/100 and b = B/100 with integers A, B. All decisions are made with integers;
// the periods are enclosed between two numbers N/2^p, every rounding directed outwards.
const setup=`
from math import isqrt, gcd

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

def roots(A,B,two,p):
    # each root lies in [N, N+1]/2^p: a change of sign, seen exactly
    q=1<<p
    def f(n): return 100*n**3+(A*n<<(2*p))+(B<<(3*p))
    def find(l,h):
        s=f(h)>0
        if (f(l)>0)==s: raise Unsure
        while h-l>1:
            m=(l+h)//2
            if (f(m)>0)==s: h=m
            else: l=m
        return l,h
    M=q*(2+max(abs(A),abs(B))//100)
    if not two: return [find(-M,M)]
    c=isqrt((-A<<(2*p))//300)
    return [find(c,M),find(-c,c),find(-M,-c)]

def digits(x,p,n):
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

def periods(A,B,two,p):
    pi=pi_at(p)
    if two:
        e1,e2,e3=roots(A,B,True,p)
        u,v,w=[sqrt_in(d,p) for d in (minus(e1,e3),minus(e1,e2),minus(e2,e3))]
        return over(pi,agm_in(u,v),p),over(pi,agm_in(u,w),p)
    e,=roots(A,B,False,p)
    square=(0 if e[0]<=0<=e[1] else min(e[0]**2,e[1]**2),max(e[0]**2,e[1]**2))
    H=sqrt_in((((3*square[0])>>p)+(A<<p)//100,((3*square[1])>>p)+1+ceil_div(A<<p,100)),p)
    r=sqrt_in((4*H[0],4*H[1]),p)
    s=sqrt_in((2*H[0]+3*e[0],2*H[1]+3*e[1]),p)
    t=sqrt_in((2*H[0]-3*e[1],2*H[1]-3*e[0]),p)
    m=agm_in(r,s)
    return over((2*pi[0],2*pi[1]),m,p),over(pi,agm_in(r,t),p)

def decimal(n,d):
    # n/d with d a power of ten
    s=str(abs(n)).rjust(len(str(d)),'0')
    k=len(str(d))-1
    t=(s[:-k]+'.'+s[-k:]).rstrip('0').rstrip('.')
    return ('-' if n<0 else '')+t

def curve(A,B):
    D=4*A**3+2700*B**2
    out={'A':A,'B':B,'delta':decimal(-16*D,10**6)}
    if D==0:
        out['kind']='cusp' if A==0 else 'node' if B>0 else 'point'
        return out
    n,d=6912*A**3,D
    g=gcd(n,d)*(1 if d>0 else -1)
    out['j']=[str(n//g),str(d//g)]
    two=D<0
    out['kind']='two' if two else 'one'
    p=160
    while True:
        try:
            w,h=periods(A,B,two,p)
            t=over(h,w,p)
            out['w1'],out['h']=digits(w,p,30),digits(h,p,30)
            q=1<<p
            if two:
                g=[1,0,0,1] if B<=0 else [0,-1,1,0]
                re,im='0',('1' if B==0 else digits(t if B<0 else over((q,q),t,p),p,12))
            elif A<=0:
                g=[1,0,0,1] if B<0 else [1,-1,2,-1]
                re,im='0.5',digits(t if B<0 else over((q,q),(4*t[0],4*t[1]),p),p,12)
            else:
                g=[1,-1,1,0] if B<=0 else [1,0,-1,1]
                if B==0: re,im='0','1'
                else:
                    # (|t^2-1/4| + i t)/(t^2+1/4)
                    k=(t[0]**2+(q*q>>2),t[1]**2+(q*q>>2))
                    top=(t[0]**2-(q*q>>2),t[1]**2-(q*q>>2))
                    if B>0: top=(-top[1],-top[0])
                    if top[0]<=0: raise Unsure
                    re=digits(((top[0]<<p)//k[1],ceil_div(top[1]<<p,k[0])),p,12)
                    im=digits(((t[0]*q<<p)//k[1],ceil_div(t[1]*q<<p,k[0])),p,12)
            out['tau'],out['g']=[re,im],g
            return out
        except Unsure:
            p*=2
            if p>3000: raise ValueError('no enclosure')
`;

export async function exact() {
  const sb=await engine({sage:false,setup:setup+'\nready=curve(-100,0),curve(100,30)\n'});
  return (A,B)=>sb.compute('curve(A,B)',{vars:{A,B},onlyLatest:true});
}
