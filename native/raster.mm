// Procedural material generator. Pixel buffers are RGBA, premultiplied while
// painting. Only dirty textures cross into the Godot renderer.
#import <Foundation/Foundation.h>
#import <CoreText/CoreText.h>
#import <CoreGraphics/CoreGraphics.h>
#import <Carbon/Carbon.h>
#include "bridge.h"
#include <unordered_map>
#include <memory>
#include <array>
#include <cmath>
#include <algorithm>
#include <chrono>
#include <deque>
#include <future>

namespace tide {
namespace {
using RGBA=std::array<CGFloat,4>;
CGFloat clamp1(double x){return std::max(0.,std::min(1.,x));}
RGBA parse(const char* c){
    if(!c||!*c)return {0,0,0,1};
    if(*c=='#'){
        const int n=int(strlen(c+1));
        uint32_t k=strtoul(c+1,nullptr,16);
        if(n==3||n==4){
            if(n==3)k=k*16+15;
            return {((k>>12)&15)/15.,((k>>8)&15)/15.,((k>>4)&15)/15.,(k&15)/15.};
        }
        if(n==6)k=k*256+255;
        return {((k>>24)&255)/255.,((k>>16)&255)/255.,((k>>8)&255)/255.,(k&255)/255.};
    }
    if(*c=='r'||*c=='h'){
        auto p=strchr(c,'(');
        if(!p)return {0,0,0,1};
        double q[4]={0,0,0,1};
        for(int i=0;i<4;i++){
            while(*p && !isdigit(*p)&&*p!='.'&&*p!='-')p++;
            if(!*p)break;
            char* end=nullptr;q[i]=strtod(p,&end);p=end;
        }
        if(*c=='h'){
            double h=fmod(q[0]/360.+1.,1.),s=q[1]*.01,l=q[2]*.01;
            auto hue=[&](double a){double t=fmod(h*12.+a,12.);return clamp1(l-s*std::min(l,1.-l)*std::clamp(std::min(t-3.,9.-t),-1.,1.));};
            return {hue(0),hue(8),hue(4),clamp1(q[3])};
        }
        return {clamp1(q[0]/255.),clamp1(q[1]/255.),clamp1(q[2]/255.),clamp1(q[3])};
    }
    if(strcmp(c,"white")==0)return {1,1,1,1};
    if(strcmp(c,"red")==0)return {1,0,0,1};
    return {0,0,0,(!strcmp(c,"transparent"))?0.:1.};
}
struct Ramp {
    CGGradientRef grad=nullptr;
    double p[6]={};
    bool radial=false;
    explicit Ramp(NSString* text){
        NSDictionary *d=[NSJSONSerialization JSONObjectWithData:[text dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
        NSArray* v=d[@"p"];radial=v.count==6;
        for(int i=0;i<MIN((NSUInteger)6,v.count);i++)p[i]=[v[i] doubleValue];
        NSArray *rows=d[@"stops"];
        if(rows.count<2)return;
        std::vector<CGFloat> stops,colors;
        for(NSArray* row in rows){
            auto x=parse([row[1] UTF8String]);
            stops.push_back([row[0] doubleValue]);
            colors.insert(colors.end(),x.begin(),x.end());
        }
        auto space=CGColorSpaceCreateDeviceRGB();
        grad=CGGradientCreateWithColorComponents(space,colors.data(),stops.data(),stops.size());
        CGColorSpaceRelease(space);
    }
    ~Ramp(){if(grad)CGGradientRelease(grad);}
    void draw(CGContextRef ctx)const{
        if(!grad)return;
        auto opt=(CGGradientDrawingOptions)(kCGGradientDrawsBeforeStartLocation|kCGGradientDrawsAfterEndLocation);
        if(radial)CGContextDrawRadialGradient(ctx,grad,CGPointMake(p[0],p[1]),p[2],CGPointMake(p[3],p[4]),p[5],opt);
        else CGContextDrawLinearGradient(ctx,grad,CGPointMake(p[0],p[1]),CGPointMake(p[2],p[3]),opt);
    }
};
struct Paint {
    std::shared_ptr<Ramp> fill,stroke;
    std::string align="left",base="alphabetic";
    double size=10,weight=400,shadow=0,offx=0,offy=0,line=1;
    RGBA shadowColor={0,0,0,0};
    void set_font(const std::string &s){
        auto at=s.find("px");
        if(at!=std::string::npos){
            auto start=s.find_last_not_of(".0123456789",at-1);
            size=std::clamp(atof(s.c_str()+(start+1)),1.,512.);
        }
        weight=s.find("bold")!=std::string::npos?700:atoi(s.c_str());
    }
    void updateShadow(CGContextRef c)const {
        auto space=CGColorSpaceCreateDeviceRGB();
        auto col=CGColorCreate(space,shadowColor.data());
        CGContextSetShadowWithColor(c,CGSizeMake(offx,offy),shadow,col);
        CGColorRelease(col);CGColorSpaceRelease(space);
    }
};
// Streets, departures boards and shop signs issue the same run for
// measureText, outline and fill. CoreText draws using the current context's
// colour and transform, so a shaped run can safely serve all three calls.
struct TextCache {
    std::unordered_map<double,CTFontRef> fonts;
    std::unordered_map<std::string,CTLineRef> lines;
    void clear(){
        for(auto &e:lines)CFRelease(e.second);
        for(auto &e:fonts)CFRelease(e.second);
        lines.clear();fonts.clear();
    }
    ~TextCache(){clear();}
    CTLineRef get(const Paint &paint,const std::string &text){
        const double style=paint.weight>=600?-paint.size:paint.size;
        std::string key(reinterpret_cast<const char*>(&style),sizeof(style));
        key+=text;
        auto found=lines.find(key);
        if(found!=lines.end())return found->second;
        if(lines.size()>=2048||fonts.size()>=192)clear();
        auto &font=fonts[style];
        if(!font)font=CTFontCreateWithName(style<0?CFSTR("PingFangSC-Semibold"):CFSTR("PingFangSC-Regular"),paint.size,nullptr);
        @autoreleasepool {
            NSDictionary *attrs=@{(__bridge NSString*)kCTFontAttributeName:(__bridge id)font,
                                  (__bridge NSString*)kCTForegroundColorFromContextAttributeName:@YES};
            NSAttributedString *s=[[NSAttributedString alloc] initWithString:[NSString stringWithUTF8String:text.c_str()] attributes:attrs];
            auto line=CTLineCreateWithAttributedString((__bridge CFAttributedStringRef)s);
            lines.emplace(std::move(key),line);
            return line;
        }
    }
};
struct Canvas{
    int w,h;
    std::vector<uint8_t> data;
    CGContextRef g;
    CGMutablePathRef path=CGPathCreateMutable();
    Paint paint;std::vector<Paint> saved;
    Canvas(int w,int h):w(w),h(h),data(size_t(w)*h*4){
        auto space=CGColorSpaceCreateDeviceRGB();
        g=CGBitmapContextCreate(data.data(),w,h,8,w*4,space,kCGImageAlphaPremultipliedLast | (uint32_t)kCGBitmapByteOrder32Big);
        CGColorSpaceRelease(space);
        CGContextTranslateCTM(g,0,h);CGContextScaleCTM(g,1,-1);
        CGContextSetRGBFillColor(g,0,0,0,1);CGContextSetRGBStrokeColor(g,0,0,0,1);
    }
    ~Canvas(){CGContextRelease(g);CGPathRelease(path);}
    void draw(bool stroke,CGRect* box=nullptr){
        auto ramp=stroke?paint.stroke:paint.fill;
        if(box && !ramp){
            if(stroke)CGContextStrokeRect(g,*box);else CGContextFillRect(g,*box);
            return;
        }
        if(box)CGContextAddRect(g,*box);else CGContextAddPath(g,path);
        if(!ramp){ if(stroke)CGContextStrokePath(g);else CGContextFillPath(g);return; }
        CGContextSaveGState(g);
        if(stroke)CGContextReplacePathWithStrokedPath(g);
        CGContextClip(g);ramp->draw(g);CGContextRestoreGState(g);
    }
    double text(TextCache &cache,const std::string &t,int method,double x,double y,double maxW){
        if(t.empty())return 0;
        CTLineRef line=cache.get(paint,t);
        CGFloat a=0,d=0;double width=CTLineGetTypographicBounds(line,&a,&d,nullptr);
        if(method!=28 && width>0){
            double k=maxW>0?std::min(1.,maxW/width):1.;
            if(paint.align=="center")x-=width*k*.5;
            else if(paint.align=="right"||paint.align=="end")x-=width*k;
            if(paint.base=="middle")y+=(a-d)/2;
            else if(paint.base=="top"||paint.base=="hanging")y+=a;
            else if(paint.base=="bottom"||paint.base=="ideographic")y-=d;
            CGContextSaveGState(g);
            CGContextTranslateCTM(g,x,y);CGContextScaleCTM(g,k,-1);
            CGContextSetTextMatrix(g,CGAffineTransformIdentity);
            CGContextSetTextPosition(g,0,0);
            CGContextSetTextDrawingMode(g,method==30?kCGTextStroke:kCGTextFill);
            CTLineDraw(line,g);CGContextRestoreGState(g);
        }
        return width;
    }
    void pixels(int x,int y,int sw,int sh,uint8_t* p,bool write=false,bool flip=false){
        for(int j=0;j<sh;j++){
            auto row=p+4*sw*(flip?sh-1-j:j);
            if(j+y<0||j+y>=h)continue;
            auto src=data.data()+4*w*(j+y);
            for(int i=std::max(-x,0);i<std::min(sw,w-x);i++){
                auto a=src+4*(i+x);auto b=row+i*4;
                if(write)std::swap(a,b);
                int alpha=a[3]; b[3]=alpha;
                if(!alpha||alpha==255){memcpy(b,a,4);continue;}
                for(int ch=0;ch<3;ch++)b[ch]=write?(a[ch]*alpha+127)/255:std::min(255,(a[ch]*255+(alpha/2))/alpha);
            }
        }
    }
};
// Both direct draws and recorded atlas commands use the same painter.
template<class T> double draw_command(Canvas &c,TextCache &text,int code,const T &args){
    const auto n=[&](int i){return args.num(i+2);};
    auto g=c.g;auto& p=c.paint;
    switch(code){
        case 1:case 2:case 3:{
            CGRect rect=CGRectMake(n(0),n(1),n(2),n(3));
            if(code==3)CGContextClearRect(g,rect);else c.draw(code==2,&rect);break;
        }
        case 4: CGPathRelease(c.path);c.path=CGPathCreateMutable();break;
        case 5: CGPathMoveToPoint(c.path,nullptr,n(0),n(1));break;
        case 6: CGPathAddLineToPoint(c.path,nullptr,n(0),n(1));break;
        case 7: CGPathCloseSubpath(c.path);break;
        case 8:case 9:c.draw(code==9);break;
        case 10: CGPathAddArc(c.path,nullptr,n(0),n(1),n(2),n(3),n(4),n(5)!=0);break;
        case 11: CGPathAddArcToPoint(c.path,nullptr,n(0),n(1),n(2),n(3),n(4));break;
        case 12: CGPathAddRect(c.path,nullptr,CGRectMake(n(0),n(1),n(2),n(3)));break;
        case 13: CGPathAddQuadCurveToPoint(c.path,nullptr,n(0),n(1),n(2),n(3));break;
        case 14: CGPathAddCurveToPoint(c.path,nullptr,n(0),n(1),n(2),n(3),n(4),n(5));break;
        case 15:{
            auto x=CGAffineTransformMakeTranslation(n(0),n(1));
            x=CGAffineTransformScale(CGAffineTransformRotate(x,n(4)),n(2),n(3));
            CGPathAddArc(c.path,&x,0,0,1,n(5),n(6),n(7)!=0);break;
        }
        case 16: CGContextAddPath(g,c.path);CGContextClip(g);break;
        case 17:{double r=std::max(0.,std::min({n(4),abs(n(2))*.5,abs(n(3))*.5}));
            CGPathAddRoundedRect(c.path,nullptr,CGRectMake(n(0),n(1),n(2),n(3)),r,r);break;}
        case 18: c.saved.push_back(p);CGContextSaveGState(g);break;
        case 19: if(!c.saved.empty()){p=c.saved.back();c.saved.pop_back();CGContextRestoreGState(g);}break;
        case 20: CGContextTranslateCTM(g,n(0),n(1));break;
        case 21: CGContextScaleCTM(g,n(0),n(1));break;
        case 22: CGContextRotateCTM(g,n(0));break;
        case 23:case 24:{
            if(code==23){CGContextConcatCTM(g,CGAffineTransformInvert(CGContextGetCTM(g)));CGContextTranslateCTM(g,0,c.h);CGContextScaleCTM(g,1,-1);}
            CGContextConcatCTM(g,CGAffineTransformMake(n(0),n(1),n(2),n(3),n(4),n(5)));break;
        }
        case 25:{
            std::vector<CGFloat> d;
            for(size_t i=2;i<args.count;i++)d.push_back(args.num(i));
            CGContextSetLineDash(g,0,d.data(),d.size());break;
        }
        case 28:case 29:case 30:return c.text(text,args.str(2),code,n(1),n(2),n(3));
        case 32:case 33:{
            std::string style=args.str(2);auto &ramp=code==32?p.fill:p.stroke;
            if(!style.empty()&&style[0]=='{')ramp=std::make_shared<Ramp>([NSString stringWithUTF8String:style.c_str()]);
            else{
                ramp.reset();auto col=parse(style.c_str());
                if(code==32)CGContextSetRGBFillColor(g,col[0],col[1],col[2],col[3]);
                else CGContextSetRGBStrokeColor(g,col[0],col[1],col[2],col[3]);
            }
            break;
        }
        case 34: CGContextSetAlpha(g,clamp1(n(0)));break;
        case 35:p.line=n(0);CGContextSetLineWidth(g,p.line);break;
        case 36:CGContextSetLineCap(g,args.str(2)=="round"?kCGLineCapRound:kCGLineCapButt);break;
        case 37:CGContextSetLineJoin(g,args.str(2)=="round"?kCGLineJoinRound:kCGLineJoinMiter);break;
        case 38:p.set_font(args.str(2));break;
        case 39:p.align=args.str(2);break;
        case 40:p.base=args.str(2);break;
        case 41:p.shadow=n(0);p.updateShadow(g);break;
        case 42:p.shadowColor=parse(args.str(2).c_str());p.updateShadow(g);break;
        case 43:p.offx=n(0);p.updateShadow(g);break;
        case 44:p.offy=n(0);p.updateShadow(g);break;
        case 45:{
            auto k=args.str(2);CGContextSetBlendMode(g,k=="lighter"?kCGBlendModePlusLighter:k=="multiply"?kCGBlendModeMultiply:k=="screen"?kCGBlendModeScreen:k=="destination-out"?kCGBlendModeDestinationOut:k=="source-atop"?kCGBlendModeSourceAtop:kCGBlendModeNormal);break;
        }
    }
    return 0;
}
using Clock=std::chrono::steady_clock;
double elapsed_ms(Clock::time_point start){
    return std::chrono::duration<double,std::milli>(Clock::now()-start).count();
}
// City shop signs, rooftop adverts and station names are authored in
// independent 2048-square atlases. Own every argument before leaving the VM.
// Pixel reads, writes and unusually long dash arrays stay synchronous.
struct Op {
    int code;
    size_t count;
    double values[8]={};
    std::string label;
    Op(int command,const Args &args):code(command),count(args.count){
        for(size_t i=2;i<count;i++)values[i-2]=args.num(i);
        if((code>=29&&code<=33)||(code>=36&&code<=40)||code==42||code==45)label=args.str(2);
    }
    double num(size_t i)const{return values[i-2];}
    const std::string &str(size_t)const{return label;}
};
struct Rendered {
    std::unique_ptr<Canvas> canvas;
    double ms;
};
struct Recording {
    int id;
    Paint font;
    std::vector<Paint> saved;
    TextCache text;
    std::vector<Op> ops;
    explicit Recording(int id):id(id){ops.reserve(3072);}
    double append(int code,const Args &args){
        // measureText affects line breaking and placement. It runs on the
        // loader and hands its shaped lines to the painter with the atlas.
        if(code==28){
            const auto name=args.str(2);
            if(name.empty())return 0;
            return CTLineGetTypographicBounds(text.get(font,name),nullptr,nullptr,nullptr);
        }
        ops.emplace_back(code,args);
        if(code==38)font.set_font(ops.back().label);
        if(code==18)saved.push_back(font);
        if(code==19&&!saved.empty()){font=saved.back();saved.pop_back();}
        return 0;
    }
    Rendered render(){
        @autoreleasepool{
            auto started=Clock::now();
            auto canvas=std::make_unique<Canvas>(2048,2048);
            for(const auto &op:ops)draw_command(*canvas,text,op.code,op);
            CGContextFlush(canvas->g);
            return {std::move(canvas),elapsed_ms(started)};
        }
    }
};
}
struct Raster::Store{
    std::unordered_map<int,std::unique_ptr<Canvas>> canvases;
    TextCache text;
    struct Job{int id;std::future<Rendered> result;};
    std::deque<Job> jobs;
    std::unique_ptr<Recording> recording;
    bool loading=false;
    int atlases=0;
    double wait_ms=0,work_ms=0;
    void join(size_t index){
        const auto started=Clock::now();
        auto ready=jobs[index].result.get();
        wait_ms+=elapsed_ms(started);
        work_ms+=ready.ms;
        canvases[jobs[index].id]=std::move(ready.canvas);
        jobs.erase(jobs.begin()+index);
    }
    void dispatch(){
        if(!recording)return;
        // Bound in-flight work and memory. A full queue consumes a finished
        // job before waiting on the oldest. No worker calls JS or Godot.
        if(jobs.size()>=3){
            size_t first=0;
            for(size_t i=0;i<jobs.size();i++){
                if(jobs[i].result.wait_for(std::chrono::seconds(0))==std::future_status::ready){first=i;break;}
            }
            join(first);
        }
        const int id=recording->id;
        jobs.push_back({id,std::async([rec=std::move(recording)](){return rec->render();})});
        atlases++;
    }
    void resolve(int id){
        if(recording&&recording->id==id)dispatch();
        for(size_t i=0;i<jobs.size();i++)if(jobs[i].id==id){join(i);break;}
    }
    Canvas *get(int id){
        auto it=canvases.find(id);
        if(it!=canvases.end())return it->second.get();
        resolve(id);
        it=canvases.find(id);
        return it!=canvases.end()?it->second.get():nullptr;
    }
};
Raster::Raster():store(new Store){}
Raster::~Raster(){delete store;}
void Raster::stage(int pct){
    store->loading=pct>=10&&pct<88;
    store->dispatch();
    if(!store->loading)while(!store->jobs.empty())store->join(0);
}
int Raster::atlas_count()const{return store->atlases;}
double Raster::atlas_wait_ms()const{return store->wait_ms;}
double Raster::atlas_work_ms()const{return store->work_ms;}
size_t Raster::memory()const{size_t x=0;for(const auto &p:store->canvases)x+=p.second->data.size();return x;}
bool Raster::rgba(int id,uint8_t *p,int w,int h,bool flip){
    auto canvas=store->get(id);if(!canvas)return false;
    canvas->pixels(0,0,w,h,p,false,flip);return true;
}
double Raster::paint(const Args& args){
    const int code=int(args.num(0)),id=int(args.num(1));
    if(code==-1||code==0){
        if(store->recording&&store->recording->id==id)store->recording.reset();
        store->resolve(id);
        store->canvases.erase(id);
        if(code==-1)return 0;
        const int w=int(args.num(2)),h=int(args.num(3));
        if(store->loading&&w==2048&&h==2048){
            store->dispatch();
            store->recording=std::make_unique<Recording>(id);
        }else if(w>0&&h>0&&w<=8192&&h<=8192)store->canvases[id]=std::make_unique<Canvas>(w,h);
        return 0;
    }
    if(store->recording&&store->recording->id==id&&code!=26&&code!=27&&args.count<=10)
        return store->recording->append(code,args);
    auto canvas=store->get(id);if(!canvas)return 0;
    if(code==26||code==27){
        const int x=int(args.num(2)),y=int(args.num(3)),w=int(args.num(4)),h=int(args.num(5));
        if(w<1||h<1||size_t(w)*h*4>args.bytes(6))return 0;
        auto pixels=(uint8_t*)JSObjectGetTypedArrayBytesPtr(args.ctx,args.obj(6),nullptr);
        if(pixels)canvas->pixels(x,y,w,h,pixels,code==27);
        return 0;
    }
    return draw_command(*canvas,store->text,code,args);
}

void set_macos_game_input(bool active){
    if(![NSThread isMainThread])return;
    static id activity=nil;
    static TISInputSourceRef saved_source=nullptr;
    static bool defaults_set=false;
    if(!defaults_set){
        defaults_set=true;
        [[NSUserDefaults standardUserDefaults] registerDefaults:@{@"ApplePressAndHoldEnabled": @NO}];
    }
    if(active){
        if(!activity){
            activity=[[NSProcessInfo processInfo]
                beginActivityWithOptions:(NSActivityUserInitiatedAllowingIdleSystemSleep|NSActivityLatencyCritical)
                reason:@"Shitty Mouse real-time gameplay input"];
        }
        TISInputSourceRef cur=TISCopyCurrentKeyboardInputSource();
        if(cur){
            CFStringRef type=(CFStringRef)TISGetInputSourceProperty(cur,kTISPropertyInputSourceType);
            const bool is_layout=type&&CFEqual(type,kTISTypeKeyboardLayout);
            CFBooleanRef ascii=(CFBooleanRef)TISGetInputSourceProperty(cur,kTISPropertyInputSourceIsASCIICapable);
            if(!is_layout||!ascii||!CFBooleanGetValue(ascii)){
                TISInputSourceRef en=TISCopyCurrentASCIICapableKeyboardLayoutInputSource();
                if(en){
                    if(!saved_source)saved_source=(TISInputSourceRef)CFRetain(cur);
                    TISSelectInputSource(en);
                    CFRelease(en);
                }
            }
            CFRelease(cur);
        }
    }else{
        if(saved_source){
            TISSelectInputSource(saved_source);
            CFRelease(saved_source);
            saved_source=nullptr;
        }
        if(activity){
            [[NSProcessInfo processInfo] endActivity:activity];
            activity=nil;
        }
    }
}
}
