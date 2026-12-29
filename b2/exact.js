import {engine} from '../engine.js';

// Points p_i = (X_i, Y_i)/10000 and the constant c = C/10000, all integers.
export async function exact(){
  const sb=await engine({sage:false,setup:`
from fractions import Fraction as F
from math import sqrt, floor
UNIT=10000

def mul(x,y): return (x[0]*y[0]-x[1]*y[1],x[0]*y[1]+x[1]*y[0])
def add(x,y): return (x[0]+y[0],x[1]+y[1])
def conj(x): return (x[0],-x[1])
def times(A,B):
    m=len(A); out=[]
    for i in range(m):
        row=[]
        for j in range(m):
            s=(0,0)
            for k in range(m): s=add(s,mul(A[i][k],B[k][j]))
            row.append(s)
        out.append(row)
    return out
def charpoly(A):
    # Faddeev and LeVerrier: coefficients of det(t - A), highest first
    m=len(A); M=[[(int(i==j),0) for j in range(m)] for i in range(m)]; out=[(F(1),F(0))]
    for k in range(1,m+1):
        M=times(A,M); s=(F(0),F(0))
        for i in range(m): s=add(s,M[i][i])
        c=(-s[0]/k,-s[1]/k); out.append(c)
        for i in range(m): M[i][i]=add(M[i][i],c)
    return out

def signature(H):
    # numbers of positive and zero eigenvalues of a Hermitian matrix: Descartes' rule, exact as all are real
    c=[x[0] for x in charpoly(H)]; zero=0
    while c and c[-1]==0: c.pop(); zero+=1
    s=[x>0 for x in c if x!=0]
    return sum(a!=b for a,b in zip(s,s[1:])),zero

def outside(r,T):
    # zeros of the polynomial r (lowest coefficient first) with |t| > T, and whether the form is singular (Schur and Cohn)
    m=len(r)-1; a=[]; p=F(1)
    for x in r: a.append((x[0]*p,x[1]*p)); p*=T
    H=[]
    for j in range(m):
        row=[]
        for k in range(m):
            s=(F(0),F(0))
            for l in range(min(j,k)+1):
                u=mul(a[m-j+l],conj(a[m-k+l])); v=mul(conj(a[j-l]),a[k-l])
                s=(s[0]+u[0]-v[0],s[1]+u[1]-v[1])
            row.append(s)
        H.append(row)
    plus,zero=signature(H)
    return m-plus-zero,zero>0

def product(points,C):
    # pieces of |P(w)| <= c: 1 + the critical points w of P with |P(w)| > c
    n=len(points); P=[(1,0)]  # lowest coefficient first, unit 1/UNIT
    for x,y in points:
        Q=[(0,0)]+P
        for i,a in enumerate(P): Q[i]=add(Q[i],mul((-x,-y),a))
        P=Q
    m=n-1; D=[(F((k+1)*P[k+1][0],n),F((k+1)*P[k+1][1],n)) for k in range(m)]  # P'/n without its first term
    # the matrix of multiplication by w modulo P'
    W=[[(F(int(i==j+1)),F(0)) if j<m-1 else (-D[i][0],-D[i][1]) for j in range(m)] for i in range(m)]
    A=[[(F(0),F(0))]*m for i in range(m)]
    for a in reversed(P):
        A=times(A,W)
        for i in range(m): A[i][i]=add(A[i][i],a)
    r=charpoly(A)[::-1]  # the product of t - P(w) over the critical points w
    T=F(C*UNIT**(n-1))
    k,odd=outside(r,T)
    if not odd: return [k+1,'']
    e=F(1,2**3500)  # less than the distance of |P(w)| from c if they differ
    low,high=outside(r,T*(1-e))[0],outside(r,T*(1+e))[0]
    return [high+1,'' if low==high else 'touch']

def potential(points,C):
    # pieces of {1/d_1 + ... >= c}. Each contains a p_i (maximum principle), and the solid shrinks to its slice z = 0,
    # so it is enough to know which p_i are joined there. Squares of the plane: surely in, surely out, or not known.
    c=C/UNIT; q=[(x/UNIT,y/UNIT) for x,y in points]; n=len(q)
    B=max(max(abs(x),abs(y)) for x,y in q)+n/c+.01
    state={}; active=[(0,i,j) for i in range(4) for j in range(4)]; size=B/2
    def leaf(k,i,j):
        while k>=0:
            if (k,i,j) in state: return (k,i,j)
            k-=1; i>>=1; j>>=1
        return None
    for depth in range(10):
        new=[]; h=size/2**depth; r=h*.70710679
        for k,i,j in active:
            x=-B+(i+.5)*h; y=-B+(j+.5)*h; low=0.; up=0.
            for a,b in q:
                d=sqrt((x-a)**2+(y-b)**2); low+=1/(d+r); up=up+1/(d-r) if d>r*1.000001 else 1e99
            state[k,i,j]=1 if low>c*1.000000001 else 0 if up<c*.999999999 else 2
            if state[k,i,j]==2: new.append((k,i,j))
        if depth>1:
            counts=[]
            for sure in (True,False):
                up={}
                def find(x):
                    while up.setdefault(x,x)!=x: up[x]=up[up[x]]; x=up[x]
                    return x
                steps=((0,1),(1,0),(0,-1),(-1,0)) if sure else ((0,1),(1,0),(0,-1),(-1,0),(1,1),(1,-1),(-1,1),(-1,-1))
                for (k,i,j),s in state.items():
                    if s==0 or sure and s!=1: continue
                    for u,v in steps:
                        o=leaf(k,i+u,j+v)
                        if o and state[o] and (not sure or state[o]==1): up[find((k,i,j))]=find(o)
                homes=[leaf(depth,floor((a+B)/h),floor((b+B)/h)) for a,b in q]
                # two equal points are joined; a point whose square is not surely in counts for itself
                counts.append(len({q[i] if sure and state[o]!=1 else find(o) for i,o in enumerate(homes)}))
            if counts[0]==counts[1]: return [counts[0],'']
        active=[(k+1,2*i+u,2*j+v) for k,i,j in new for u in (0,1) for v in (0,1)]
        for x in new: del state[x]
    return [0,'open']

def ellipsoid(points,C):
    # {d_1 + ... <= c} is convex: one piece, a point, or empty
    c=C/UNIT; q=[(x/UNIT,y/UNIT) for x,y in points]; n=len(q)
    S=lambda x,y: sum(sqrt((x-a)**2+(y-b)**2) for a,b in q)
    best=min((S(*p),p) for p in q); x,y=sum(a for a,b in q)/n+1e-7,sum(b for a,b in q)/n+2e-7
    for i in range(4000):
        w=[1/max(1e-12,sqrt((x-a)**2+(y-b)**2)) for a,b in q]; s=sum(w)
        u,v=x,y
        x,y=sum(a*e for (a,b),e in zip(q,w))/s,sum(b*e for (a,b),e in zip(q,w))/s
        if abs(x-u)+abs(y-v)<1e-14: break
    best=min(best,(S(x,y),(x,y))); m,(x,y)=best
    if m<c*(1-1e-9): return [1,'',m]
    # a lower bound: S(X) >= S(q) + g.(X-q); at a p_i the gradient may be moved by a vector of length <= 1
    far=[(sqrt((x-a)**2+(y-b)**2),x-a,y-b) for a,b in q]
    here=sum(d<1e-12 for d,u,v in far)
    g=sqrt(sum(u/d for d,u,v in far if d>=1e-12)**2+sum(v/d for d,u,v in far if d>=1e-12)**2)
    g=max(0.,g-here)
    if m-g*(m+c)>c*(1+1e-9): return [0,'',m]
    return [0,'open',m]

def pieces(kind,points,C): return [product,potential,ellipsoid][kind](points,C)

ready=pieces(0,[[0,0],[10000,500],[700,12000]],10000),pieces(1,[[0,0],[10000,500]],30000)
`});
  return (kind,points,C)=>sb.compute('pieces(kind,points,C)',{vars:{kind,points,C},onlyLatest:true});
}
