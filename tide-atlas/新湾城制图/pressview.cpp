// Parallel architectural projection. Depth-tested geometry, sunlight and edge weights.
#include <cmath>
#include <algorithm>
#include <vector>
#include <array>
#include <cstdio>
#include <cstdlib>
#include <string>
using namespace std;
struct V {float x,y,z;
 V operator+(V a)const{return{x+a.x,y+a.y,z+a.z};}
 V operator-(V a)const{return{x-a.x,y-a.y,z-a.z};}
 V operator*(float k)const{return{x*k,y*k,z*k};}
 float dot(V a)const{return x*a.x+y*a.y+z*a.z;}
 V cross(V a)const{return{y*a.z-z*a.y,z*a.x-x*a.z,x*a.y-y*a.x};}
 V unit()const{return (*this)*(1.f/sqrtf(dot(*this)+1.e-20f));}
};
struct T {float c,g;V a,b,d;};
struct Camera {
 int w,h; float f; V o,r,u,n;
 Camera(int w,int h,float f,V org,V dir):w(w),h(h),f(f),o(org){n=dir.unit();r=V{0,1,0}.cross(n).unit();u=n.cross(r);}
 V pt(V v)const{v=v-o;return{w*.5f+v.dot(r)*f,h*.5f-v.dot(u)*f,v.dot(n)};}
 V back(int x,int y,float d)const{return o+r*((x-w*.5f)/f)-u*((y-h*.5f)/f)+n*d;}
};
struct Frame {
 Camera p;vector<float> z;vector<int> id;
 Frame(const Camera& c):p(c),z(c.w*c.h,-10000),id(c.w*c.h,-1){}
 void tri(T t,int ix){
  V a=p.pt(t.a),b=p.pt(t.b),c=p.pt(t.d);int w=p.w,h=p.h;
  int x0=max(0,(int)ceil(min({a.x,b.x,c.x}))),x1=min(w-1,(int)floor(max({a.x,b.x,c.x})));
  int y0=max(0,(int)ceil(min({a.y,b.y,c.y}))),y1=min(h-1,(int)floor(max({a.y,b.y,c.y})));
  if(x0>x1||y0>y1)return;
  V ab=b-a,ac=c-a;float det=ab.x*ac.y-ac.x*ab.y;if(fabs(det)<.0001f)return;
  float k=1.f/det;
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){
   float l=((x-a.x)*ac.y-(y-a.y)*ac.x)*k, m=((y-a.y)*ab.x-(x-a.x)*ab.y)*k;
   if(l<-.00002f||m<-.00002f||l+m>1.00002f)continue;
   float d=a.z+ab.z*l+ac.z*m;
   if(d>z[y*w+x]){z[y*w+x]=d;id[y*w+x]=ix;}
  }
 }
 float shade(V v,float bias){
  V t=p.pt(v);
  int x=lround(t.x),y=lround(t.y);if(x<2||y<2||x+3>=p.w||y+3>=p.h)return 1;
  int n=0;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)n+=(t.z+bias<z[(y+j)*p.w+x+i]);
  return n/9.f;
 }
};
V color(int c){
 if(c==0x90ced6)return{149,202,207};
 if(c==0xede6d9)return{246,237,214};
 if(c==0x92bbc2||c==0x345360)return{66,115,128};
 if(c==0x26434a)return{48,87,103};
 if(c==0xf5f5ed)return{244,242,229};
 return{(float)(c>>16),(float)((c>>8)&255),(float)(c&255)};
}
int main(int argc,char** argv){
 if(argc!=12){fprintf(stderr,"Expected output path, width, height, scale, origin, direction and projection mode.\n");return 1;}
 auto val=[&](int i){return float(atof(argv[i]));};
 int w=val(2),h=val(3);float f=val(4);
 if(w<=0||h<=0||w>6000||h>6000||!(f>0))return 2;
 V o={val(5),val(6),val(7)},dir={val(8),val(9),val(10)};
 Camera cam(w,h,f,o,dir);
 V light=(cam.r*-.83f+cam.n*.78f+V{0,1.6f,.13f}).unit();
 Frame sh(Camera(3640,3460,37,{0,11,0},light)),fv(cam);
 vector<T> ts;vector<V> normal;vector<V> cs;
 FILE*file=fopen("skin.bin","rb");T t;
 if(!file){perror("skin.bin");return 3;}
 int mode=val(11);
 while(fread(&t,1,sizeof(t),file)==sizeof(t)){
  int g=t.g;
  if(mode==1&&g==21)continue;
  if(mode==2&&g!=28)continue;
  if(mode==3&&g!=7)continue;
  if(mode==4&&g==9)continue;
  if(mode==5){
   if(g==21)continue;
   float off=g==28?21.f:((g==9&&max({t.a.y,t.b.y,t.d.y})>15.6)||(g==8&&min({t.a.y,t.b.y,t.d.y})>15.61)?10.f:0.f);
   t.a.y+=off;t.b.y+=off;t.d.y+=off;
  }
  if(!isfinite(t.a.x+t.a.y+t.a.z+t.b.x+t.b.y+t.b.z+t.d.x+t.d.y+t.d.z))continue;
  V nn=(t.b-t.a).cross(t.d-t.a).unit();if(nn.dot(cam.n)<0)nn=nn*-1.f;
  int ix=ts.size();normal.push_back(nn);ts.push_back(t);cs.push_back(color(int(t.c)));sh.tri(t,ix);fv.tri(t,ix);
 }
 fclose(file);
 vector<unsigned char> pixels(w*h*3);
 for(int y=0;y<h;y++)for(int x=0;x<w;x++){
  int idx=y*w+x,tid=fv.id[idx]; V col={240,242,233};
  if(tid>=0){
   V n=normal[tid];float d=fv.z[idx],nd=clamp(n.dot(light),0.f,1.f);
   auto world=cam.back(x,y,d);
   float shadow=sh.shade(world,min(.38f,.04f/max(.11f,nd)));
   float shade=.74f+.16f*n.y+.41f*nd-.18f*shadow;
   col=cs[tid]*shade+V{3,8,11}*(1-nd)+V{0,9,16}*shadow;
   float ao=0,edge=0;int front=0;
   for(int i:{-1,1})for(int j=0;j<2;j++){
    int off=j==0?i*w:i;
    if((x<24||y<24||x+24>=w||y+24>=h))continue;
    for(int s:{1,3,8,18}){
     float delta=fv.z[idx+off*s]-d;
     if(s==1&&delta<-1.1)edge=1;
     if(s==1&&fabs(delta)<.7&&fv.id[idx+off]>=0&&normal[fv.id[idx+off]].dot(n)<.55)edge=max(edge,.29f);
     if(delta>.042*s&&delta<2.4)ao+=1;
    }
   }
   col=col*(1.f-ao*.014f);
   col=col*(1.f-edge*.48f)+V{19,54,58}*(edge*.48f);
  }
  int a=3*idx;
  for(float b:{col.x,col.y,col.z})pixels[a++]=min(255,max(0,(int)round(b)));
 }
 FILE*out=fopen(argv[1],"wb");if(!out){perror(argv[1]);return 4;}fprintf(out,"P6\n%d %d\n255\n",w,h);fwrite(pixels.data(),1,pixels.size(),out);fclose(out);
}
