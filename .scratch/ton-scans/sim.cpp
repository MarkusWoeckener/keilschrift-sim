// Eingabe (stdin, double): nx ny s | Höhenfeld v | 3 Ebenen a b c | h tempo ruhe yield bulk mu dicke rueckzug haft ; Ausgabe: Höhenfeld nachher
#include <cstdio>
#include <vector>
#include <cmath>
#include <algorithm>
#include <omp.h>
using namespace std;typedef double D;
int main(){
  auto rd=[&](){D x;if(fread(&x,8,1,stdin)!=1)exit(2);return x;};
  int nx=rd(),ny=rd();D s=rd();vector<D> F(nx*ny);for(auto&v:F)v=rd();vector<D> PC(nx*ny);for(auto&v:PC)v=rd();D P[3][3];for(auto&r:P)for(D&v:r)v=rd();
  D h=rd(),tempo=rd(),ruhe=rd(),Y=rd(),bulk=rd(),mu=rd(),dicke=rd(),haft=rd();const D shear=1;
  auto H=[&](D x,D y){D fx=min(max(x/s,0.),nx-1.001),fy=min(max(y/s,0.),ny-1.001);int i=fx,j=fy;D u=fx-i,w=fy-j;return (1-w)*((1-u)*F[j*nx+i]+u*F[j*nx+i+1])+w*((1-u)*F[(j+1)*nx+i]+u*F[(j+1)*nx+i+1]);};
  int ncx=(nx-1)*s/h,ncy=(ny-1)*s/h,ncz=round(dicke/h);D top=0;int sx=2*ncx+1,sy=2*ncy+1;vector<D> skin(sx*sy),next(sx*sy);
  for(int j=0;j<sy;j++)for(int i=0;i<sx;i++){D z=H(i*h/2,j*h/2);skin[j*sx+i]=z;top=max(top,z);}
  int gx=ncx+9,gy=ncy+9,gz=ncz+ceil((top+1.7)/h)+9,G=gx*gy*gz;D ox=-4*h,oy=-4*h,oz=-(ncz+4)*h;
  vector<D> x;D d=h/2;for(int i=0;i<2*ncx;i++)for(int j=0;j<2*ncy;j++){D X=(i+.5)*d,Yy=(j+.5)*d,z0=H(X,Yy);for(int l=0;;l++){D z=-ncz*h+(l+.5)*d;if(z>z0)break;x.push_back(X);x.push_back(Yy);x.push_back(z);}}
  int n=x.size()/3;vector<D> pc(n);for(int p=0;p<n;p++){int i=min(max(int(x[3*p]/s+.5),0),nx-1),j=min(max(int(x[3*p+1]/s+.5),0),ny-1);pc[p]=PC[j*nx+i];}vector<D> v(3*n),C(9*n),S(9*n),vol(n,1.),mass(G),mom(3*G);
  D dt=.24*h/sqrt(bulk+4*shear/3),damp=exp(-.65*dt);int press=ceil(5/tempo/dt),hold=ceil(1/dt),pull=ceil(4/tempo/dt),rest=ceil(3.5*ruhe/dt),steps=press+hold+pull+rest;
  D N[3][3],L[3];for(int f=0;f<3;f++){L[f]=sqrt(1+P[f][0]*P[f][0]+P[f][1]*P[f][1]);N[f][0]=P[f][0]/L[f];N[f][1]=P[f][1]/L[f];N[f][2]=-1/L[f];}
  // tiefster Punkt des Griffels
  D tief=-1.3;D start=top+h-tief;auto ramp=[](D t){return .5-.5*cos(M_PI*max(0.,min(1.,t)));};
  auto tip=[&](int k){return start-start*ramp(D(k)/press)+(start+.5)*ramp(D(k-press-hold)/pull);};
  int T=omp_get_max_threads();vector<vector<D>> lm(T,vector<D>(4*G));
  auto wt=[&](D c,int&b,D*w){b=floor(c-.5);D f=c-b;w[0]=.5*(1.5-f)*(1.5-f);w[1]=.75-(f-1)*(f-1);w[2]=.5*(f-.5)*(f-.5);};
  D inv=1/h,c4=4/(h*h);
  auto face=[&](D X,D Yy,D Z,D off,int&f){D best=-1e9;f=0;for(int i=0;i<3;i++){D q=(P[i][0]*X+P[i][1]*Yy+P[i][2]+off-Z)/L[i];if(q>best){best=q;f=i;}}return best;};
  auto kontakt=[&](D*u,const D*nn,D tv,bool weg){D vn=u[0]*nn[0]+u[1]*nn[1]+(u[2]-tv)*nn[2];if(vn>=0)return;D r[3]={u[0]-vn*nn[0],u[1]-vn*nn[1],u[2]-tv-vn*nn[2]};
    D t=sqrt(r[0]*r[0]+r[1]*r[1]+r[2]*r[2]);D k=t>1e-12?max(0.,1-mu*(-vn)/t):0;u[0]=r[0]*k;u[1]=r[1]*k;u[2]=r[2]*k+tv;};
  for(int st=0;st<steps;st++){
    D z1=tip(st+1),tv=(z1-tip(st))/dt;
    #pragma omp parallel
    {auto&M=lm[omp_get_thread_num()];fill(M.begin(),M.end(),0);
    #pragma omp for schedule(static)
    for(int p=0;p<n;p++){D wx[3],wy[3],wz[3];int b[3];D*X=&x[3*p];wt((X[0]-ox)*inv,b[0],wx);wt((X[1]-oy)*inv,b[1],wy);wt((X[2]-oz)*inv,b[2],wz);D k=dt*c4*vol[p],t[9];for(int a=0;a<9;a++)t[a]=C[9*p+a]-k*S[9*p+a];
      for(int i=0;i<3;i++){D dx=ox+(b[0]+i)*h-X[0];for(int j=0;j<3;j++){D dy=oy+(b[1]+j)*h-X[1],wij=wx[i]*wy[j];int row=((b[0]+i)*gy+b[1]+j)*gz+b[2];for(int l=0;l<3;l++){D dz=oz+(b[2]+l)*h-X[2],w=wij*wz[l];D*m=&M[4*(row+l)];m[0]+=w;for(int a=0;a<3;a++)m[1+a]+=w*(v[3*p+a]+t[3*a]*dx+t[3*a+1]*dy+t[3*a+2]*dz);}}}}
    #pragma omp for schedule(static)
    for(int ix=0;ix<gx;ix++)for(int iy=0;iy<gy;iy++)for(int iz=0;iz<gz;iz++){int g=(ix*gy+iy)*gz+iz;D m=0,u[3]={0,0,0};for(auto&Q:lm){m+=Q[4*g];for(int a=0;a<3;a++)u[a]+=Q[4*g+1+a];}
      mass[g]=m;if(m<1e-10){mom[3*g]=mom[3*g+1]=mom[3*g+2]=0;continue;}for(D&q:u)q*=damp/m;
      int f;D df=face(ox+ix*h,oy+iy*h,oz+iz*h,z1,f);if(df<0)kontakt(u,N[f],tv,false);
      if(ix<=4||ix>=gx-5)u[0]=0;if(iy<=4||iy>=gy-5)u[1]=0;if(iz<=4)u[0]=u[1]=u[2]=0;for(int a=0;a<3;a++)mom[3*g+a]=u[a];}
    #pragma omp for schedule(static)
    for(int p=0;p<n;p++){D wx[3],wy[3],wz[3];int b[3];D*X=&x[3*p];wt((X[0]-ox)*inv,b[0],wx);wt((X[1]-oy)*inv,b[1],wy);wt((X[2]-oz)*inv,b[2],wz);D V[3]={0,0,0},g[9]={0};
      for(int i=0;i<3;i++){D dx=ox+(b[0]+i)*h-X[0];for(int j=0;j<3;j++){D dy=oy+(b[1]+j)*h-X[1],wij=wx[i]*wy[j];int row=((b[0]+i)*gy+b[1]+j)*gz+b[2];for(int l=0;l<3;l++){D dz=oz+(b[2]+l)*h-X[2],w=wij*wz[l];for(int a=0;a<3;a++){D A=w*mom[3*(row+l)+a];V[a]+=A;g[3*a]+=A*dx*c4;g[3*a+1]+=A*dy*c4;g[3*a+2]+=A*dz*c4;}}}}
      D tr=g[0]+g[4]+g[8];vol[p]*=exp(dt*tr);D o[9];D*Sp=&S[9*p];for(int a=0;a<9;a++){C[9*p+a]=g[a];o[a]=Sp[a];}D mean=0;
      for(int a=0;a<3;a++)for(int c=0;c<3;c++){D r=shear*(g[3*a+c]+g[3*c+a])+(a==c?(bulk-2*shear/3)*tr:0);for(int m=0;m<3;m++)r+=.5*((g[3*a+m]-g[3*m+a])*o[3*m+c]-o[3*a+m]*(g[3*m+c]-g[3*c+m]));Sp[3*a+c]=o[3*a+c]+dt*r;if(a==c)mean+=Sp[3*a+c]/3;}
      D nn=0;for(int a=0;a<9;a++){D q=Sp[a]-(a%4==0?mean:0);nn+=q*q;}D sc=min(1.,Y/sqrt(1.5*nn+1e-30));D m2=max(mean,-pc[p]);for(int a=0;a<9;a++){D hy=a%4==0?mean:0;Sp[a]=(a%4==0?m2:0)+sc*(Sp[a]-hy);}
      D q[3]={X[0]+dt*V[0],X[1]+dt*V[1],X[2]+dt*V[2]};int f;D df=face(q[0],q[1],q[2],z1,f);if(df<0){for(int a=0;a<3;a++)q[a]-=df*N[f][a];kontakt(V,N[f],tv,false);}
      for(int a=0;a<3;a++){X[a]=q[a];v[3*p+a]=V[a];}}
    #pragma omp for schedule(static)
    for(int j=0;j<sy;j++)for(int i=0;i<sx;i++){int q=j*sx+i;D X=i*h/2,Yy=j*h/2,Z=skin[q],wx[3],wy[3],wz[3];int b[3];wt((X-ox)*inv,b[0],wx);wt((Yy-oy)*inv,b[1],wy);wt((Z-oz)*inv,b[2],wz);D u[3]={0,0,0},W=0;
      for(int a=0;a<3;a++)for(int c=0;c<3;c++){int row=((b[0]+a)*gy+b[1]+c)*gz+b[2];for(int l=0;l<3;l++){if(mass[row+l]<1e-9)continue;D w=wx[a]*wy[c]*wz[l];W+=w;for(int e=0;e<3;e++)u[e]+=w*mom[3*(row+l)+e];}}
      if(!(W>0)){next[q]=Z;continue;}D bx=max(0.,min(sx-1.,(X-dt*u[0]/W)/(h/2))),by=max(0.,min(sy-1.,(Yy-dt*u[1]/W)/(h/2)));int ii=min(int(bx),sx-2),jj=min(int(by),sy-2);D fu=bx-ii,fw=by-jj;int k=jj*sx+ii;
      D z=(1-fw)*((1-fu)*skin[k]+fu*skin[k+1])+fw*((1-fu)*skin[k+sx]+fu*skin[k+sx+1])+dt*u[2]/W,t=-1e9;for(auto&e:P)t=max(t,e[0]*X+e[1]*Yy+e[2]+z1);next[q]=min(z,t);}
    }
    swap(skin,next);
  }
  // Änderung bilinear auf das Eingangsraster
  D hd[4]={D(sx),D(sy),h/2,D(steps)};fwrite(hd,8,4,stdout);fwrite(skin.data(),8,sx*sy,stdout);fprintf(stderr,"n %d steps %d G %d\n",n,steps,G);
}
