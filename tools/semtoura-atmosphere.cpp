// Offline builder for Semtoura's seamless atmosphere. Artistic reference:
// NASA/JPL Voyager 2, PIA01492. No photographic pixels are included.
// Build with: c++ -O3 -std=c++17 -fopenmp tools/semtoura-atmosphere.cpp -lwebp -o /tmp/bake
// Run from the repository root: /tmp/bake 8192 82 assets/semtoura-blue-8k.webp
//                               /tmp/bake 4096 83 assets/semtoura-blue-4k.webp
//                               /tmp/bake 1440 84 assets/semtoura-orbit.webp poster
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <fstream>
#include <random>
#include <string>
#include <vector>
extern "C" size_t WebPEncodeRGB(const uint8_t*, int, int, int, float, uint8_t**);
extern "C" void WebPFree(void*);

constexpr double pi=3.14159265358979323846, tau=2*pi;
static float field[512][512];
inline double lerp(double a,double b,double t){ return a+t*(b-a); }
inline double clip(double t){ return std::clamp(t,0.,1.); }
inline double smooth(double x){return x*x*(3-2*x);}
inline double edge(double a,double b,double v){return smooth(clip((v-a)/(b-a)));}
inline double sq(double x){return x*x;}
inline double gauss(double x){return exp(-x*x);}

// Value noise with an explicitly periodic first axis. x is measured in turns.
inline double n(double x,double y,int freq){
    x*=freq;
    int a=(int)floor(x),b=(int)floor(y);
    const double u=smooth(x-a),v=smooth(y-b);
    const int l=(a&(freq-1))&511, r=((a+1)&(freq-1))&511;
    const float* p=field[b&511];const float* q=field[(b+1)&511];
    return lerp(lerp(p[l],p[r],u),lerp(q[l],q[r],u),v);
}
inline double fbm(double x,double y,int freq,int levels,double gain=.55){
    double value=0,amp=1;
    for(int k=0;k<levels;k++){
        value+=n(x+.371*k,y+71*k,freq)*amp;
        freq*=2;y*=2;amp*=gain;
    }
    return value;
}
struct Storm {double lon,lat,width,height,spin;};
static const Storm storms[]={
    {.205,-.069,.171,.088,1}, {-.38,.54,.077,.034,-1},
    {-.77,-.52,.102,.043,-1}, {.95,.29,.042,.019,1},
    {-1.55,.115,.192,.077,-1}, {-1.27,-.71,.071,.039,1},
    {2.23,.62,.14,.052,1}, {1.63,-.38,.101,.054,-1},
    {-2.86,-.12,.137,.081,1}, {-2.61,.245,.042,.026,-1},
    {2.52,-.89,.077,.029,1}, {-.39,-.235,.046,.026,1}
};
using RGB=std::array<double,3>;
RGB tint(RGB a,RGB b,double t){
    for(int c=0;c<3;c++)a[c]=lerp(a[c],b[c],t);
    return a;
}
RGB wind(double lon,double lat){
    // Rotate the poles with respect to the satellite ring plane.
    const double x0=sin(lon)*cos(lat), y0=sin(lat), z0=cos(lon)*cos(lat);
    const double ll=atan2(x0*cos(.27)-y0*sin(.27),z0);
    const double alt=asin(std::clamp(x0*sin(.27)+y0*cos(.27),-1.,1.));
    const double x=ll/tau, y=alt;
    double u=x,v=y,eye=0,wall=0,streak=0;
    // Invert the vortex displacement. Eddies carry fine filaments around
    // each storm while the cloud-free centre reveals deeper cobalt layers.
    for(auto storm:storms){
        const double b=(y-storm.lat)/storm.height;
        if(std::abs(b)>3.3)continue;
        double a=ll-storm.lon;
        if(a>pi)a-=tau;else if(a<-pi)a+=tau;
        a/=storm.width;
        if(std::abs(a)>4.3)continue;
        double rad=sqrt(a*a+b*b);
        double r=rad+.055*fbm(x,y*39,128,4)+.02*n(x,y*116,512);
        double turn=storm.spin*(3.48*exp(-r*r*.75)+.32*gauss((r-1.28)*3.));
        double A=cos(turn),B=sin(turn);
        u+=((a*A-b*B)-a)*storm.width/tau;
        v+=((a*B+b*A)-b)*storm.height;
        eye=std::max(eye,1.-edge(.42,1.07,r));
        wall+=gauss((r-1.02)*9.)*(.6+.4*sin(a*2+b*3.));
        streak+=gauss((r-1.19)*5.)*edge(-.8,.1,-b+.28*a);
    }
    // Domain-warped zonal flows. Smaller waves are added after the shear so
    // striations have clean edges even where the larger swirls fold back.
    double rough=edge(-.65,.5,fbm(u,v*6.,32,3));
    double w=fbm(u,v*4.,16,5);
    double a=u+.012*fbm(u,v*13.,32,5)+.017*v;
    double b=v+.029*w+.009*fbm(u,v*12.,64,4);
    double shear=fbm(a+.25,b*22,64,5);
    double silk=.72*fbm(a,b*44.,128,5)+.28*fbm(a,b*110.,512,4);
    double axis=b+(.005+.016*rough)*shear+.0026*silk;
    double q=a+.0025*silk+.0017*shear;
    double jet=fbm(q,axis*83.,32,5,.60);
    double ripples=fbm(q,axis*254.,128,4,.59);
    double fine=fbm(q,axis*801.,256,3,.56);
    double s=fbm(u,v*265.,1024,3);
    double broad=.34*sin(9.*axis+.44)+.24*sin(19.*axis-1.45)+.3*sin(34.*axis+1.);
    double stripe=n(.35,axis*32,1)+.53*n(.63,axis*97,1)+.35*n(.45,axis*221,1);
    double density=.50+.235*broad+.135*stripe+.048*jet+.042*ripples+.025*fine+.012*s;
    RGB base=tint({8,38,133},{38,119,231},edge(.035,.61,density));
    base=tint(base,{101,194,255},edge(.45,.99,density));
    base=tint(base,{6,29,99},.77*eye);
    // High, bright cirrus rides on the wind shear above the blue atmosphere.
    double ridge=gauss((axis-.33)*46)+.74*gauss((axis+.456)*64)+.58*gauss((axis-.87)*62)
                 +.43*gauss((axis+.795)*40)+.57*gauss((axis-.091)*55);
    double plume=.35*jet+.36*ripples+.23*fine+.23*silk+.092*s;
    double cumulus=fbm(u+.109,v*11.,32,4);
    double veil=clip(.38*ridge+.23*streak+.13*wall+.12*cumulus+.043*rough);
    double vapor=plume+.54*veil+.69*ridge+.63*streak+.49*wall+.33*cumulus;
    double cloud=edge(.56,1.29,vapor)*(.18+clip(veil*1.84));
    double frost=edge(.19,.95,plume)*clip(.057+.37*ridge+.23*wall+.35*streak);
    double polar=edge(1.19,1.56,std::abs(alt));
    auto color=tint(base,{224,249,255},clip((cloud+frost+.16*veil)*(1.-.97*eye)));
    double texture=(1.35*s+2.4*fine+2.7*ripples)*(.65+.46*rough);
    for(double& channel:color)channel+=texture;
    return tint(color,{68,153,232},polar);
}

// The fast-loading disk uses the same orientation as the initial Wafer Lab
// view. CSS clips its outer corners while the interactive map is decoding.
RGB disk(double u,double v){
    const double pitch=.107701576645, yaw=.012804533068;
    double f=u*u+v*v;
    if(f>1.){u/=sqrt(f);v/=sqrt(f);f=1.;}
    const double side=sqrt(17.),z=(side*f+16*sqrt(1.-f))/(16+f);
    const double x=u*(side-z)/4,y=v*(side-z)/4;
    auto color=wind(atan2(x,z*cos(pitch)-y*sin(pitch))-yaw,asin(std::clamp(y*cos(pitch)+z*sin(pitch),-1.,1.)));
    const double sun=edge(-.43,.77,(-.69*x+.75*y+.54*z)/1.154);
    const double scatter=pow(clip(-.612*x+.755*y+.23*z),9.);
    const double limb=pow(1.-(side*z-1.)/sqrt(18-2*z*side),4);
    const double rim=pow(limb,5)*(.39+.61*sun);
    color[0]=color[0]*(.052+1.038*sun)+1+255*(.10*scatter+limb*(.045+.545*sun)+.36*rim);
    color[1]=color[1]*(.097+1.033*sun)+2+255*(.19*scatter+limb*(.221+.689*sun)+.53*rim);
    color[2]=color[2]*(.194+.966*sun)+7+255*(.19*scatter+limb*(.47+.53*sun)+.70*rim);
    return color;
}
int main(int argc,char** argv){
    const bool poster=argc==5 && std::string(argv[4])=="poster";
    if(argc!=4 && !poster)return 2;
    int w=atoi(argv[1]),h=poster?w:w/2;
    if(w<256||w>8192||w%2)return 2;
    std::mt19937 rng(427387);
    for(auto& row:field)for(auto& k:row) k=rng()*(2./4294967295.)-1;
    std::vector<uint8_t> pixels(w*h*3);
    #pragma omp parallel for schedule(dynamic)
    for(int j=0;j<h;j++)for(int i=0;i<w;i++){
        auto color=poster?disk((i+.5)/w*2-1,1-(j+.5)/h*2):
                           wind(((i+.5)/w-.25)*tau,(.5-(j+.5)/h)*pi);
        for(int k=0;k<3;k++)pixels[(j*w+i)*3+k]=(uint8_t)std::clamp(color[k]+.5,0.,255.);
    }
    uint8_t* webp=nullptr;
    size_t size=WebPEncodeRGB(pixels.data(),w,h,w*3,atof(argv[2]),&webp);
    if(!size)return 1;
    std::ofstream file(argv[3],std::ios::binary);
    file.write(reinterpret_cast<char*>(webp),size);
    WebPFree(webp);
    return !file;
}
