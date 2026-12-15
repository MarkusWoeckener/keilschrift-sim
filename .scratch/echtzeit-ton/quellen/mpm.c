// WASM-Fassung von rechnen() aus ../kerne/mpm.js (#35). Gleiche Gleichungen wie vergleich/ton.cpp.
// Ohne libc übersetzbar: clang --target=wasm32 -O3 -nostdlib (siehe bauen.sh).
// Alle Felder liegen im linearen Speicher, JS legt sie an und liest die Oberfläche zurück.
typedef unsigned long size_t;
#define EXPORT(name) __attribute__((export_name(name)))

static double fl(double x){return __builtin_floor(x);}
static double sq(double x){return __builtin_sqrt(x);}
static double ab(double x){return x<0?-x:x;}
static double mn(double a,double b){return a<b?a:b;}
static double mx(double a,double b){return a>b?a:b;}
// exp für kleine Argumente (dt*Spur liegt bei 1e-3): Taylor bis 4. Ordnung.
static double ex(double x){return 1+x*(1+x*(.5+x*(1./6+x/24)));}

extern unsigned char __heap_base;
EXPORT("heap") size_t heap(void){return (size_t)&__heap_base;}

static const double shear=1,bulk=6,yieldStress=.09;

// Rückgabe: größte Oberflächenbewegung im letzten Schritt.
EXPORT("rechnen")
double rechnen(int n,double* x,double* v,double* C,double* S,double* vol,
               int gx,int gy,int gz,double* mass,double* mom,
               int sx,int sy,double* skin,double* next,const double* tips,
               double h,double dt,double ox,double oy,double oz,double bx0,double by0,
               double cs,double sn,double rise,double side,double damp,int steps,int from){
  const double inv=1/h,c4=4/(h*h),end=-1/rise,half=h/2;
  const double L0=sq(end*end+1),L1=sq(rise*rise+side*side+1),lb=sq(rise*rise+1);
  double N[3][3]={{end*cs/L0,end*sn/L0,-1/L0},
                  {(rise*cs-side*sn)/L1,(rise*sn+side*cs)/L1,-1/L1},
                  {(rise*cs+side*sn)/L1,(rise*sn-side*cs)/L1,-1/L1}};
  double NB[3]={rise*cs/lb,rise*sn/lb,-1/lb};
  int G=gx*gy*gz;double last=0;
  for(int step=from;step<from+steps;step++){
    for(int i=0;i<G;i++){mass[i]=0;mom[3*i]=mom[3*i+1]=mom[3*i+2]=0;}
    for(int p=0;p<n;p++){
      double px=x[3*p],py=x[3*p+1],pz=x[3*p+2],wx[3],wy[3],wz[3];int b[3];
      double c,f;
      c=(px-ox)*inv;b[0]=(int)fl(c-.5);f=c-b[0];wx[0]=.5*(1.5-f)*(1.5-f);wx[1]=.75-(f-1)*(f-1);wx[2]=.5*(f-.5)*(f-.5);
      c=(py-oy)*inv;b[1]=(int)fl(c-.5);f=c-b[1];wy[0]=.5*(1.5-f)*(1.5-f);wy[1]=.75-(f-1)*(f-1);wy[2]=.5*(f-.5)*(f-.5);
      c=(pz-oz)*inv;b[2]=(int)fl(c-.5);f=c-b[2];wz[0]=.5*(1.5-f)*(1.5-f);wz[1]=.75-(f-1)*(f-1);wz[2]=.5*(f-.5)*(f-.5);
      double* Cp=C+9*p;double* Sp=S+9*p;double k=dt*c4*vol[p],t[9];
      for(int a=0;a<9;a++)t[a]=Cp[a]-k*Sp[a];
      double vx=v[3*p],vy=v[3*p+1],vz=v[3*p+2];
      for(int i=0;i<3;i++){double dx=ox+(b[0]+i)*h-px;
        for(int j=0;j<3;j++){double dy=oy+(b[1]+j)*h-py,wij=wx[i]*wy[j];int row=((b[0]+i)*gy+b[1]+j)*gz;
          for(int l=0;l<3;l++){double dz=oz+(b[2]+l)*h-pz,w=wij*wz[l];int gi=row+b[2]+l;
            mass[gi]+=w;
            mom[3*gi]+=w*(vx+t[0]*dx+t[1]*dy+t[2]*dz);
            mom[3*gi+1]+=w*(vy+t[3]*dx+t[4]*dy+t[5]*dz);
            mom[3*gi+2]+=w*(vz+t[6]*dx+t[7]*dy+t[8]*dz);}}}
    }
    double zTip=tips[step+1],toolV=(zTip-tips[step])/dt;
    for(int ix=0;ix<gx;ix++)for(int iy=0;iy<gy;iy++)for(int iz=0;iz<gz;iz++){
      int gi=(ix*gy+iy)*gz+iz;double m=mass[gi];
      if(m<1e-10){mom[3*gi]=mom[3*gi+1]=mom[3*gi+2]=0;continue;}
      double ux=mom[3*gi]*damp/m,uy=mom[3*gi+1]*damp/m,uz=mom[3*gi+2]*damp/m;
      double X=ox+ix*h,Y=oy+iy*h,Z=oz+iz*h,u=X*cs+Y*sn,w=-X*sn+Y*cs;
      double d0=(end*u+zTip-Z)/L0,d1=(rise*u+side*w+zTip-Z)/L1,d2=(rise*u-side*w+zTip-Z)/L1;
      int f=d0>=d1?(d0>=d2?0:2):(d1>=d2?1:2);double df=f==0?d0:f==1?d1:d2;
      if(df<0){
        const double* nn=(f!=0&&ab(w)<h*.001)?NB:N[f];
        double vn=ux*nn[0]+uy*nn[1]+(uz-toolV)*nn[2];
        if(vn<0){ux-=vn*nn[0];uy-=vn*nn[1];uz-=vn*nn[2];}
      }
      if(ix<=4||ix>=gx-5)ux=0;
      if(iy<=4||iy>=gy-5)uy=0;
      if(iz<=4){ux=uy=uz=0;}
      mom[3*gi]=ux;mom[3*gi+1]=uy;mom[3*gi+2]=uz;
    }
    for(int p=0;p<n;p++){
      double px=x[3*p],py=x[3*p+1],pz=x[3*p+2],wx[3],wy[3],wz[3];int b[3];double c,f;
      c=(px-ox)*inv;b[0]=(int)fl(c-.5);f=c-b[0];wx[0]=.5*(1.5-f)*(1.5-f);wx[1]=.75-(f-1)*(f-1);wx[2]=.5*(f-.5)*(f-.5);
      c=(py-oy)*inv;b[1]=(int)fl(c-.5);f=c-b[1];wy[0]=.5*(1.5-f)*(1.5-f);wy[1]=.75-(f-1)*(f-1);wy[2]=.5*(f-.5)*(f-.5);
      c=(pz-oz)*inv;b[2]=(int)fl(c-.5);f=c-b[2];wz[0]=.5*(1.5-f)*(1.5-f);wz[1]=.75-(f-1)*(f-1);wz[2]=.5*(f-.5)*(f-.5);
      double vx=0,vy=0,vz=0,g[9]={0};
      for(int i=0;i<3;i++){double dx=ox+(b[0]+i)*h-px;
        for(int j=0;j<3;j++){double dy=oy+(b[1]+j)*h-py,wij=wx[i]*wy[j];int row=((b[0]+i)*gy+b[1]+j)*gz;
          for(int l=0;l<3;l++){double dz=oz+(b[2]+l)*h-pz,w=wij*wz[l];int gi=3*(row+b[2]+l);
            double A=w*mom[gi],B=w*mom[gi+1],D=w*mom[gi+2];
            vx+=A;vy+=B;vz+=D;
            g[0]+=A*dx*c4;g[1]+=A*dy*c4;g[2]+=A*dz*c4;
            g[3]+=B*dx*c4;g[4]+=B*dy*c4;g[5]+=B*dz*c4;
            g[6]+=D*dx*c4;g[7]+=D*dy*c4;g[8]+=D*dz*c4;}}}
      double* Cp=C+9*p;double* Sp=S+9*p;
      for(int a=0;a<9;a++)Cp[a]=g[a];
      double tr=g[0]+g[4]+g[8];vol[p]*=ex(dt*tr);
      double old[9];for(int a=0;a<9;a++)old[a]=Sp[a];
      double mean=0;
      for(int a=0;a<3;a++)for(int bb=0;bb<3;bb++){
        double rate=shear*(g[3*a+bb]+g[3*bb+a])+(a==bb?(bulk-2*shear/3)*tr:0);
        for(int m=0;m<3;m++)rate+=.5*((g[3*a+m]-g[3*m+a])*old[3*m+bb]-old[3*a+m]*(g[3*m+bb]-g[3*bb+m]));
        Sp[3*a+bb]=old[3*a+bb]+dt*rate;if(a==bb)mean+=Sp[3*a+bb]/3;
      }
      double norm=0;
      for(int a=0;a<3;a++)for(int bb=0;bb<3;bb++){double dev=Sp[3*a+bb]-(a==bb?mean:0);norm+=dev*dev;}
      double scale=mn(1,yieldStress/sq(1.5*norm+1e-30));
      if(scale<1)for(int a=0;a<3;a++)for(int bb=0;bb<3;bb++){double hy=a==bb?mean:0;Sp[3*a+bb]=hy+scale*(Sp[3*a+bb]-hy);}
      double nx=px+dt*vx,ny=py+dt*vy,nz=pz+dt*vz;
      double u=nx*cs+ny*sn,w=-nx*sn+ny*cs;
      double d0=(end*u+zTip-nz)/L0,d1=(rise*u+side*w+zTip-nz)/L1,d2=(rise*u-side*w+zTip-nz)/L1;
      int f2=d0>=d1?(d0>=d2?0:2):(d1>=d2?1:2);double df=f2==0?d0:f2==1?d1:d2;
      if(df<0){
        if(f2!=0&&ab(w)<h*.001){nz=zTip+rise*u+side*ab(w);vz=mn(vz,toolV+rise*(vx*cs+vy*sn));}
        else{const double* nn=N[f2];double vn=vx*nn[0]+vy*nn[1]+(vz-toolV)*nn[2];
          nx-=df*nn[0];ny-=df*nn[1];nz-=df*nn[2];
          if(vn<0){vx-=vn*nn[0];vy-=vn*nn[1];vz-=vn*nn[2];}}
      }
      x[3*p]=nx;x[3*p+1]=ny;x[3*p+2]=nz;v[3*p]=vx;v[3*p+1]=vy;v[3*p+2]=vz;
    }
    last=0;
    for(int j=0;j<sy;j++)for(int i=0;i<sx;i++){
      int q=j*sx+i;double X=bx0+i*half,Y=by0+j*half,Z=skin[q],wx[3],wy[3],wz[3];int b[3];double c,f;
      c=(X-ox)*inv;b[0]=(int)fl(c-.5);f=c-b[0];wx[0]=.5*(1.5-f)*(1.5-f);wx[1]=.75-(f-1)*(f-1);wx[2]=.5*(f-.5)*(f-.5);
      c=(Y-oy)*inv;b[1]=(int)fl(c-.5);f=c-b[1];wy[0]=.5*(1.5-f)*(1.5-f);wy[1]=.75-(f-1)*(f-1);wy[2]=.5*(f-.5)*(f-.5);
      c=(Z-oz)*inv;b[2]=(int)fl(c-.5);f=c-b[2];wz[0]=.5*(1.5-f)*(1.5-f);wz[1]=.75-(f-1)*(f-1);wz[2]=.5*(f-.5)*(f-.5);
      double ux=0,uy=0,uz=0,weight=0;
      for(int a=0;a<3;a++)for(int bb=0;bb<3;bb++){int row=((b[0]+a)*gy+b[1]+bb)*gz;
        for(int l=0;l<3;l++){int gi=row+b[2]+l;if(mass[gi]<1e-9)continue;
          double w=wx[a]*wy[bb]*wz[l];weight+=w;ux+=w*mom[3*gi];uy+=w*mom[3*gi+1];uz+=w*mom[3*gi+2];}}
      if(!(weight>0)){next[q]=Z;continue;}
      double bx=mx(0,mn(sx-1,(X-dt*ux/weight-bx0)/half)),by=mx(0,mn(sy-1,(Y-dt*uy/weight-by0)/half));
      int ii=(int)fl(bx);if(ii>sx-2)ii=sx-2;int jj=(int)fl(by);if(jj>sy-2)jj=sy-2;
      double fu=bx-ii,fw=by-jj;int k=jj*sx+ii;
      double z=(1-fw)*((1-fu)*skin[k]+fu*skin[k+1])+fw*((1-fu)*skin[k+sx]+fu*skin[k+sx+1])+dt*uz/weight;
      double u=X*cs+Y*sn,w=-X*sn+Y*cs;
      z=mn(z,zTip+mx(end*u,rise*u+side*ab(w)));
      next[q]=z;last=mx(last,ab(z-Z));
    }
    double* tmp=skin;skin=next;next=tmp;
  }
  // Ergebnis liegt nach ungerader Schrittzahl in next: zurückkopieren, damit es immer in skin steht.
  if(steps&1)for(int q=0;q<sx*sy;q++)next[q]=skin[q];
  return last;
}
