// 潮湾市城市与建筑 | 剖视插画。单位为米，正交相机，前景实体、玻璃与指向光分开求交。
#include <cmath>
#include <algorithm>
#include <vector>
#include <array>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <thread>
using namespace std;
struct V {
 float x,y,z;
 V operator+(V b)const{return{x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return{x-b.x,y-b.y,z-b.z};}
 V operator*(float k)const{return{x*k,y*k,z*k};}
 V operator/(float k)const{return{x/k,y/k,z/k};}
 float dot(V a)const{return x*a.x+y*a.y+z*a.z;}
 V cross(V b)const{return{y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
 V unit()const{return *this/sqrtf(dot(*this)+1.e-22f);}
};
struct T {V a,b,c;float rgb,kind;};
static_assert(sizeof(T)==44);
V col(int i){return{float((i>>16)&255),float((i>>8)&255),float(i&255)};}
V mix(V a,V b,float t){return a+(b-a)*t;}
const V ink={17,45,51},blue={48,93,106},glaze={153,203,206},gold={237,178,95};
struct Camera{
 int w,h;V o,r,u,n;float f;
 Camera(int w,int h,float span,V origin,V dir):w(w),h(h),o(origin),f(w/span){
   n=dir.unit();r=V{0,1,0}.cross(n).unit();u=n.cross(r).unit();
 }
 V project(V v)const{v=v-o;return {w*.5f+v.dot(r)*f,h*.5f-v.dot(u)*f,v.dot(n)};}
 V back(float x,float y,float z)const{return o+r*((x-w*.5f)/f)+u*((h*.5f-y)/f)+n*z;}
};
struct Frag{float z=-1.e9;int id=-1;};
struct Buffer{
 Camera p;vector<Frag> v;
 Buffer(const Camera& cam):p(cam),v(p.w*p.h){}
 void push(const T&t,int id){
  V a=p.project(t.a),b=p.project(t.b),c=p.project(t.c);
  int x0=max(0,(int)ceil(min({a.x,b.x,c.x}))),x1=min(p.w-1,(int)floor(max({a.x,b.x,c.x})));
  int y0=max(0,(int)ceil(min({a.y,b.y,c.y}))),y1=min(p.h-1,(int)floor(max({a.y,b.y,c.y})));
  if(x0>x1||y0>y1)return;
  const V ab=b-a,ac=c-a;
  float det=ab.x*ac.y-ac.x*ab.y;if(fabs(det)<.00001f)return;
  float inv=1.f/det;
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){
   float l=((x-a.x)*ac.y-(y-a.y)*ac.x)*inv,m=((y-a.y)*ab.x-(x-a.x)*ab.y)*inv;
   if(l<-.000008f||m<-.000008f||l+m>1.000008f)continue;
   float z=a.z+ab.z*l+ac.z*m+(t.kind==1?.00092f:0);
   Frag& f=v[y*p.w+x];if(z>f.z)f={z,id};
  }
 }
 float shadow(V pos,float bias,int rad=1)const{
  V t=p.project(pos);int x=lroundf(t.x),y=lroundf(t.y);
  if(x<rad||y<rad||x+rad>=p.w||y+rad>=p.h)return 0;
  float occ=0;
  for(int j=-rad;j<=rad;j++)for(int i=-rad;i<=rad;i++)
    occ+=t.z+bias<v[(y+j)*p.w+x+i].z;
  return occ/((rad*2+1)*(rad*2+1));
 }
};
struct Paint{V pigment,n;float diffuse,lit;int type;};
struct Sample{int dx,dy;float dist;};
int main(int argc,char** argv){
 if(argc!=14){fprintf(stderr,"cutprint <triangles> <out> width height worldwidth ox oy oz dx dy dz ground paper\n");return 1;}
 auto num=[&](int i){return float(atof(argv[i]));};
 int w=num(3),h=num(4);float span=num(5),ground=num(12);
 if(w<50||h<50||w>8200||h>8200||!(span>.01))return 2;
 V o={num(6),num(7),num(8)},axis={num(9),num(10),num(11)};
 V paper=col(strtol(argv[13],nullptr,16));
 FILE* fp=fopen(argv[1],"rb");
 if(!fp){perror(argv[1]);return 3;}
 fseek(fp,0,SEEK_END);long len=ftell(fp);rewind(fp);
 if(len<44||len%sizeof(T))return 4;
 vector<T> ts(len/sizeof(T));if(fread(ts.data(),sizeof(T),ts.size(),fp)!=ts.size())return 5;
 fclose(fp);
 Camera cam(w,h,span,o,axis);
 V light=(cam.r*(-.76f)+cam.n*.86f+V{0,1.22f,0}).unit();
 V glow=(cam.r*.94f+cam.n*.37f+V{0,1.16f,0}).unit();
 int sw=max(1280,min(3680,w));
 V lo{1e6,1e6,1e6},hi{-1e6,-1e6,-1e6};
 Camera lc(sw,sw,sw,{0,0,0},light);
 float xl=1e6,xh=-1e6,yl=1e6,yh=-1e6;
 for(const T&t:ts)for(V p:{t.a,t.b,t.c}){
  float u=p.dot(lc.r),v=p.dot(lc.u);xl=min(xl,u);xh=max(xh,u);yl=min(yl,v);yh=max(yh,v);
 }
 float side=max(xh-xl,yh-yl)*1.03f;
 Camera sc(sw,sw,side,lc.r*((xl+xh)*.5f)+lc.u*((yl+yh)*.5f),light);
 Buffer sun(sc),front(cam),glass(cam);
 vector<Paint> styles(ts.size());
 thread shadowthread([&]{for(int i=0;i<int(ts.size());i++)if(ts[i].kind<2||ts[i].kind>3)sun.push(ts[i],i);});
 thread glassthread([&]{for(int i=0;i<int(ts.size());i++)if(ts[i].kind==2||ts[i].kind==3)glass.push(ts[i],i);});
 for(int i=0;i<(int)ts.size();i++){
  const T&t=ts[i];V n=(t.b-t.a).cross(t.c-t.a).unit();if(n.dot(cam.n)<0)n=n*(-1);
  V c=col((int)t.rgb);
  float ln=n.dot(light);
  float shade=.785f+.128f*max(-.6f,n.y)+.07f*max(0.f,n.dot(glow))+.124f*max(0.f,n.dot(cam.n))+.112f*max(0.f,ln);
  styles[i]={c,n,shade,ln,(int)t.kind};
  if(t.kind<2||t.kind>3)front.push(t,i);
 }
 shadowthread.join();glassthread.join();
 vector<T>().swap(ts);
 vector<unsigned char> pix(size_t(w)*h*3);
 vector<Sample> field;
 float unit=span/w;int pen=max(1,int(roundf(w/3680.f)));
 for(int k=0;k<20;k++){
  float angle=k*2.3999632f;
  float rad=max(2.f,min(92.f,cam.f*min(1.16f,span*.043f)))*(.073f+.927f*powf((k+.35f)/20.f,2));
  int i=lroundf(cosf(angle)*rad),j=lroundf(sinf(angle)*rad);
  if(i||j)field.push_back({i,j,hypotf(i,j)*unit});
 }
 auto stripe=[&](int y0,int y1){
  for(int y=y0;y<y1;y++)for(int x=0;x<w;x++){
   int k=y*w+x;
   auto [z,id]=front.v[k];auto [gz,gid]=glass.v[k];
   V color=paper;
   if(id>=0){
    const Paint& e=styles[id];V P=cam.back(x,y,z);V n=e.n;
    float edge=0,ao=0,detail=0;
    int a=pen;
    if(x>=a&&x<w-a&&y>=a&&y<h-a){
     for(int off:{-a,a,-w*a,w*a}){
      auto [tz,t]=front.v[k+off];
      float diff=z-tz;
      if(t<0){edge=1;continue;}
      if(t==id)continue;
      if(e.type!=styles[t].type&&(e.type==1||styles[t].type==1)){detail=1;continue;}
      float angle=n.dot(styles[t].n);
      if(diff>max(.17f,a*unit*5.4f))edge=max(edge,.81f);
      else if(angle<.43f&&diff>=-.003f)edge=max(edge,.42f);
      else if(angle<.88f&&diff>unit*2)edge=max(edge,.23f);
     }
    }
    if(e.type==1){
     color=mix(e.pigment,ink,.06f);
     color=mix(color,V{157,85,52},.58f*detail);
    }else{
     for(const auto& s:field){
      if(x+s.dx<0||x+s.dx>=w||y+s.dy<0||y+s.dy>=h)continue;
      float dz=front.v[k+s.dx+s.dy*w].z-z;
      if(dz<-1.52f||dz>2.3f)continue;
      float cost=(s.dx*unit*cam.r.dot(n)-s.dy*unit*cam.u.dot(n)+dz*cam.n.dot(n)-unit*.47f);
      if(cost<=0)continue;
      float d=hypotf(s.dist,dz);
      ao+=max(0.f,cost/max(.003f,d))*max(0.f,1.f-d/2.34f);
     }
     float occl=min(.35f,ao*.037f);
     float cast=0;
     if(e.lit>.07f)cast=sun.shadow(P,min(.25f,1.36f/(sc.f*e.lit)));
     float s=e.diffuse-.183f*cast-occl;
     color=e.pigment*s;
     if(e.type==4){
       // 台阶形窗框和相邻玻璃的反光随立面角度、楼层和真实窗格而变。
       float sky=clamp(.42f+P.y*.004f+n.y*.39f,0.f,1.f);
       float vdot=clamp(fabsf(n.dot(cam.n)),0.f,1.f);
       float cloud=.5f+.5f*sinf((P.y*1.6f+P.x*.55f+P.z*.32f)*.104f+n.x*4.83f-n.z*2.6f);
       float gl=powf(max(0.f,n.dot((cam.n+light).unit())),9.4f);
       float b=clamp((.08f+.1f*cloud+.234f*(1-vdot)+.21f*gl)*sky-.076f*cast,0.f,.55f);
       color=mix(color,mix(V{151,197,211},V{255,235,199},gl*.76f),b);
     }else if(e.type==5){
       color=mix(e.pigment,V{255,212,148},.32f);
     }else if(e.type==6){
       color=mix(color,paper,.38f);
     }
     color=color+V{8,10,12}+V{4,1,-4}*max(0.f,e.lit)*(1-cast)+V{-5,1,8}*cast;
     color=mix(color,blue,min(.14f,max(0.f,.04f-.17f*z/span)));
     float bright=max({color.x,color.y,color.z,245.f});
     if(bright>245)color=color*((245.f+10.f*(1-expf(-(bright-245.f)/24.f)))/bright);
     color=mix(color,ink,.55f*edge);
     if(detail>0)color=mix(color,V{180,107,69},.34f);
    }
   }else if(ground>-500&&cam.n.y>.026f){
    V pos=cam.back(x,y,0);
    float zplane=(ground-pos.y)/cam.n.y;
    V pt=pos+cam.n*zplane;
    float ss=sun.shadow(pt,.013,2);
    float rim=clamp(min({x,w-1-x,y,h-1-y})/(w*.061f),0.f,1.f);
    color=mix(color,V{155,178,168},ss*.295f*rim*rim*(3.f-2.f*rim));
   }
   if(gid>=0&&gz>z+.002){
    const auto&pane=styles[gid];
    float reflect=.16f+.16f*(1.f-abs(pane.n.dot(cam.n)));
    if(id<0)reflect=.47f;
    color=mix(color,mix(pane.pigment,glaze,.47f),reflect*(pane.type==3?.42f:1.f));
   }
   int d=k*3;
   for(float component:{color.x,color.y,color.z})pix[d++]=(unsigned char)clamp<int>(lroundf(component),0,255);
  }
 };
 vector<thread> team;int cnt=max(1,min(6,int(thread::hardware_concurrency())));
 for(int i=0;i<cnt;i++)team.emplace_back(stripe,i*h/cnt,(i+1)*h/cnt);
 for(auto& item:team)item.join();
 FILE* out=fopen(argv[2],"wb");if(!out){perror(argv[2]);return 7;}
 fprintf(out,"P6\n%d %d\n255\n",w,h);
 auto saved=fwrite(pix.data(),1,pix.size(),out);fclose(out);
 return saved==pix.size()?0:8;
}
