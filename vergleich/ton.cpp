// Offline 3D material-point experiment. Units: mm and a scaled time/mass unit.
// Quadratic B-splines, affine particle/grid transfers, rate-form isotropic
// elasticity and a von Mises radial return. A kinematic rigid reed has no adhesion.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <string>
#include <vector>
using Vec = std::array<double,3>;
using Mat = std::array<Vec,3>;
struct Point { Vec x{},v{}; Mat affine{},stress{}; double volume=1; };
struct Node { Vec momentum{}; double mass=0; };
struct Kernel { int base[3]; double w[3][3]; };

int main(int argc,char** argv) {
    const bool fixedSurface=argc==9 && std::string(argv[8])=="heightfield";
    if(argc!=8 && !fixedSurface) return 2;
    double h=std::atof(argv[1]), angle=std::atof(argv[2])*std::acos(-1)/180,
           depth=std::atof(argv[3]), tipX=std::atof(argv[4]),
           side=std::atof(argv[5])/std::cos(angle), speedScale=std::atof(argv[6]);
    double rise=std::tan(angle), end=-1/rise;
    // Bottom and distant lateral walls are supported; the upper surface is free.
    int nx=std::lround(11.2/h),ny=std::lround(6.4/h),nz=std::lround(2.4/h);
    int gy=ny+9,gz=nz+19;
    Vec origin={-(nx/2.0+4)*h,-(ny/2.0+4)*h,-(nz+4)*h};
    std::vector<Node> grid((nx+9)*gy*gz);
    std::vector<Point> clay;
    for(int i=0;i<2*nx;i++) for(int j=0;j<2*ny;j++) for(int k=0;k<2*nz;k++) {
        Point p; p.x={(-nx+i+.5)*h/2,(-ny+j+.5)*h/2,(-2*nz+k+.5)*h/2};
        clay.push_back(p);
    }
    // Massless tracers start on the actual top surface (not at particle centres).
    std::vector<Vec> skin;
    for(int j=0;j<=2*ny;j++) for(int i=0;i<=2*nx;i++)
        skin.push_back({(i-nx)*h/2,(j-ny)*h/2,0});
    // Optional Eulerian tracking for pointed tools: material tracers can separate
    // around the tip. Advect the free surface on fixed XY samples to retain contact.
    auto nextSkin=fixedSurface?skin:std::vector<Vec>{};
    const double shear=1,bulk=6,yield=.09;
    double dt=.24*h/std::sqrt(bulk+4*shear/3);
    int press=std::ceil(5.0/speedScale/dt),hold=std::ceil(1.0/dt),
        pull=std::ceil(4.0/speedScale/dt),rest=std::ceil(3.5/dt);
    auto tip=[&](int n) {
        auto ramp=[](double t){return .5-.5*std::cos(std::acos(-1)*std::clamp(t,0.,1.));};
        return h-(h+depth)*ramp(double(n)/press)+(depth+1.5)*ramp(double(n-press-hold)/pull);
    };
    auto kernel=[&](Vec x) {
        Kernel b;
        for(int a=0;a<3;a++) {
            double cell=(x[a]-origin[a])/h; b.base[a]=int(std::floor(cell-.5));
            double f=cell-b.base[a]; b.w[a][0]=.5*(1.5-f)*(1.5-f);
            b.w[a][1]=.75-(f-1)*(f-1);b.w[a][2]=.5*(f-.5)*(f-.5);
        }
        return b;
    };
    Vec normals[3]={{end,0,-1},{rise,side,-1},{rise,-side,-1}};
    double lengths[3]; for(int f=0;f<3;f++){
        lengths[f]=std::sqrt(normals[f][0]*normals[f][0]+normals[f][1]*normals[f][1]+1);
        for(double& v:normals[f])v/=lengths[f];
    }
    double lastMotion=0;
    for(int n=0;n<press+hold+pull+rest;n++){
        std::fill(grid.begin(),grid.end(),Node{});
        for(auto& p:clay){
            auto b=kernel(p.x); Mat transfer=p.affine;
            for(int a=0;a<3;a++)for(int c=0;c<3;c++)
                transfer[a][c]-=dt*4/(h*h)*p.volume*p.stress[a][c];
            for(int i=0;i<3;i++)for(int j=0;j<3;j++)for(int k=0;k<3;k++){
                int ix=b.base[0]+i,iy=b.base[1]+j,iz=b.base[2]+k;
                auto& g=grid[(ix*gy+iy)*gz+iz];
                double w=b.w[0][i]*b.w[1][j]*b.w[2][k];
                Vec d={origin[0]+ix*h-p.x[0],origin[1]+iy*h-p.x[1],origin[2]+iz*h-p.x[2]};
                g.mass+=w;
                for(int a=0;a<3;a++)
                    g.momentum[a]+=w*(p.v[a]+transfer[a][0]*d[0]+transfer[a][1]*d[1]+transfer[a][2]*d[2]);
            }
        }
        double zTip=tip(n+1),toolV=(zTip-tip(n))/dt;
        auto contact=[&](Vec& x,Vec& v){
            // Grid transfer can move a particle back inside a sharp moving corner.
            // Enforce non-penetration there as well. At a symmetric ridge use
            // its bisector so that material exactly on the centreline stays there.
            double dx=x[0]-tipX;
            double dist[3]={(end*dx+zTip-x[2])/lengths[0],
                (rise*dx+side*x[1]+zTip-x[2])/lengths[1],
                (rise*dx-side*x[1]+zTip-x[2])/lengths[2]};
            int f=std::max_element(dist,dist+3)-dist;
            if(dist[f]>=0)return;
            if(f!=0 && std::abs(x[1])<h*.001){
                x[2]=zTip+rise*dx+side*std::abs(x[1]);
                v[2]=std::min(v[2],toolV+rise*v[0]);return;
            }
            Vec normal=normals[f];
            double vn=v[0]*normal[0]+v[1]*normal[1]+(v[2]-toolV)*normal[2];
            for(int a=0;a<3;a++){x[a]-=dist[f]*normal[a];v[a]-=std::min(vn,0.)*normal[a];}
        };
        #pragma omp parallel for schedule(static)
        for(int ix=0;ix<nx+9;ix++)for(int iy=0;iy<gy;iy++)for(int iz=0;iz<gz;iz++){
            auto& g=grid[(ix*gy+iy)*gz+iz]; if(g.mass<1e-10){g.momentum={};continue;}
            auto& v=g.momentum;
            for(double& value:v)value*=std::exp(-.65*dt)/g.mass;
            double x=origin[0]+ix*h-tipX,y=origin[1]+iy*h,z=origin[2]+iz*h-zTip;
            double distance[3]={(end*x-z)/lengths[0],(rise*x+side*y-z)/lengths[1],(rise*x-side*y-z)/lengths[2]};
            int f=std::max_element(distance,distance+3)-distance;
            if(distance[f]<0){
                auto normal=normals[f];
                if(f!=0 && std::abs(y)<h*.001){normal={rise/std::hypot(rise,1.),0,-1/std::hypot(rise,1.)};}
                double vn=v[0]*normal[0]+v[1]*normal[1]+(v[2]-toolV)*normal[2];
                if(vn<0)for(int a=0;a<3;a++)v[a]-=vn*normal[a];
            }
            if(ix<=4||ix>=nx+4)v[0]=0;
            if(iy<=4||iy>=ny+4)v[1]=0;
            if(iz<=4)v={};
        }
        #pragma omp parallel for schedule(static)
        for(int idx=0;idx<(int)clay.size();idx++){
            auto& p=clay[idx];auto b=kernel(p.x);Vec v{};Mat grad{};
            for(int i=0;i<3;i++)for(int j=0;j<3;j++)for(int k=0;k<3;k++){
                int ix=b.base[0]+i,iy=b.base[1]+j,iz=b.base[2]+k;
                auto& g=grid[(ix*gy+iy)*gz+iz];
                double w=b.w[0][i]*b.w[1][j]*b.w[2][k];
                Vec d={origin[0]+ix*h-p.x[0],origin[1]+iy*h-p.x[1],origin[2]+iz*h-p.x[2]};
                for(int a=0;a<3;a++){double wv=w*g.momentum[a];v[a]+=wv;
                    for(int c=0;c<3;c++)grad[a][c]+=wv*d[c]*4/(h*h);}
            }
            p.v=v;p.affine=grad;
            double trace=grad[0][0]+grad[1][1]+grad[2][2];
            p.volume*=std::exp(dt*trace);
            Mat old=p.stress;double mean=0,norm=0;
            for(int a=0;a<3;a++)for(int c=0;c<3;c++){
                double rate=shear*(grad[a][c]+grad[c][a])+(a==c?(bulk-2*shear/3)*trace:0);
                for(int m=0;m<3;m++)rate+=.5*((grad[a][m]-grad[m][a])*old[m][c]-old[a][m]*(grad[m][c]-grad[c][m]));
                p.stress[a][c]+=dt*rate;if(a==c)mean+=p.stress[a][c]/3;
            }
            for(int a=0;a<3;a++)for(int c=0;c<3;c++){
                double dev=p.stress[a][c]-(a==c?mean:0);norm+=dev*dev;
            }
            double scale=std::min(1.,yield/std::sqrt(1.5*norm+1e-30));
            for(int a=0;a<3;a++){p.x[a]+=dt*v[a];for(int c=0;c<3;c++){
                double hydro=(a==c?mean:0);p.stress[a][c]=hydro+scale*(p.stress[a][c]-hydro);}}
            contact(p.x,p.v);
        }
        lastMotion=0;
        for(size_t idx=0;idx<skin.size();idx++){
            auto& x=skin[idx];
            auto b=kernel(x);Vec v{};double weight=0;
            for(int i=0;i<3;i++)for(int j=0;j<3;j++)for(int k=0;k<3;k++){
                auto& g=grid[((b.base[0]+i)*gy+b.base[1]+j)*gz+b.base[2]+k];
                if(g.mass<1e-9)continue;
                double w=b.w[0][i]*b.w[1][j]*b.w[2][k];weight+=w;
                for(int a=0;a<3;a++)v[a]+=w*g.momentum[a];
            }
            if(fixedSurface){
                if(!(weight>0))return 3;
                double bx=std::clamp((x[0]-dt*v[0]/weight)*2/h+nx,0.,2.*nx);
                double by=std::clamp((x[1]-dt*v[1]/weight)*2/h+ny,0.,2.*ny);
                int i=std::min(int(bx),2*nx-1),j=std::min(int(by),2*ny-1),stride=2*nx+1;
                double u=bx-i,w=by-j;
                const Vec* cell=&skin[j*stride+i];
                double z=(1-w)*((1-u)*cell[0][2]+u*cell[1][2])
                         +w*((1-u)*cell[stride][2]+u*cell[stride+1][2])+dt*v[2]/weight;
                double dx=x[0]-tipX;
                double newZ=std::min(z,zTip+std::max(end*dx,rise*dx+side*std::abs(x[1])));
                if(!std::isfinite(newZ))return 3;
                nextSkin[idx][2]=newZ;lastMotion=std::max(lastMotion,std::abs(newZ-x[2]));
            }else{
                for(int a=0;a<3;a++){double delta=dt*v[a]/weight;x[a]+=delta;lastMotion=std::max(lastMotion,std::abs(delta));if(!std::isfinite(x[a]))return 3;}
                contact(x,v);
            }
        }
        if(fixedSurface)skin.swap(nextSkin);
        if(n==press-1||n==press+hold-1||n==press+hold+pull-1||n==press+hold+pull+rest-1){
            auto low=std::min_element(skin.begin(),skin.end(),[](Vec a,Vec b){return a[2]<b[2];});
            std::printf("step %d | tip %.5f mm | surface minimum %.5f mm | maximum movement %.6f mm/step\n",n+1,zTip,(*low)[2],lastMotion);std::fflush(stdout);
        }
    }
    std::ofstream out(argv[7]);out.precision(9);out<<2*nx+1<<" "<<2*ny+1<<"\n";
    for(auto x:skin)out<<x[0]<<" "<<x[1]<<" "<<x[2]<<"\n";
    return out && lastMotion<.005?0:4;
}
