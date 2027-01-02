"""Capture only requested art-review labels in a disposable native game."""
import json
import argparse
from host import ROOT, check_project
from field_metrics import meter

PROPS = 'museum archive concert wetland projector crab cryo hotel theatre hotpot'.split()
LABELS = ('bike-row fan-overlook bike-bar bike-tread bike-close bike-mid bike-far bike-rain bike-night impact-angle impact-wood impact-exit '
          'bin-close bin-mid bin-far bin-night bin-rain impact-graze impact-dry impact-clear street-rubble garden-rest '
          'impact-strike impact-side impact-spread impact-gone fan-close fan-mid fan-far fan-night fan-rain '
          'street-section street-crowd garden-loose garden-settle street-near street-mid street-far street-night street-rain street-market street-damage street-crossfire '
          'linen-close linen-mid linen-far linen-night linen-rain flower-night flower-close garden-close garden-mid garden-far garden-rain garden-night garden-broken '
          'van-rain van-side van-run van-mid van-far van-night van-broken '
          'home-close home-mid home-far home-night home-rain wall-front wall-edge wall-mid wall-night wall-rain '
          'shop-close flat-close office-close house-pane house-front house-edge house-near house-mid house-far house-night house-rain '
          'bay-far house-break house-inside house-corner tank-cars tank-wreck tank-roll tank-run tank-aim tank-fire tank-flight tank-impact').split()
LABELS = [key+'-'+view for key in PROPS for view in ('near','mid','far','night','rain','band','tiny')] + LABELS


STORAGE = ['cabinet','wardrobe','locker','files']
LABELS += [key+'-'+view for key in STORAGE for view in ('before','impact','rest')]
LABELS += [key+'-'+view for key in ('security','waiting','produce','packaged')
           for view in ('close','mid','far','night','rain')]
LABELS += 'security-strike security-broken waiting-broken district-mid district-far district-night district-rain district-damage'.split()

LABELS += [key+'-'+view for key in ('entry','rowdoor','mallgate','timber','hotelgate','steel','roller','bistro')
           for view in ('near','back','mid','far','street','open','night','rain','strike','recede','retreat','detail')]
LABELS += [key+'-'+view for key in ('entry','rowdoor','mallgate','timber','hotelgate','steel','roller','bistro')
           for view in ('before','half','after','shut','breach')]
LABELS += [key+'-'+view+'-'+sky for key,sky in [('rowdoor','rain'),('entry','night')]
           for view in ('before','after','settled')]
LABELS += 'nest-sweep nest-manual nest-edge nest-pass nest-shut nest-upper nest-cross'.split()
LABELS += 'nest-hall nest-close nest-approach nest-through nest-loft nest-night nest-rain nest-broken'.split()

LABELS += [key+'-'+view for key in ('lantern','beacon','pad','roomglass','exposed')
           for view in ('near','mid','far','night','rain')]
LABELS += [key+'-'+view for key in ('crown0','crown1','crown2','crown3','spirecap','hotelcap')
           for view in ('near','mid','far')]
LABELS += 'roomglass-detail roomglass-oblique exposed-inside landing-step landing-hall cab-inside cab-hall'.split()
LABELS += [key+'-'+view for key in ('workfloor','desk','care','films','conference','casebag','valve') for view in ('day','detail','night')]

LABELS += 'roomglass-sill exposed-street arcades-front arcades-mid arcades-far lot-near lot-mid lot-far lot-night lot-rain'.split()

LABELS += 'lot-tiny news-near news-shelf news-back news-mid news-far news-night news-rain news-broken'.split()

LABELS += 'arcades-detail arcades-rain arcades-night exposed-standoff exposed-corner exposed-tiers street-corner rowdoor-settled entry-settled news-panel'.split()

LABELS += 'landlord-parallel landlord-opening landlord-through apron-edge apron-guide apron-side-night apron-front-rain apron-lobby apron-broken'.split()
LABELS += 'produce-aisle packaged-aisle delivery-ride delivery-hub delivery-box delivery-spill tank-turn tank-disabled tank-blast tank-settle'.split()
LABELS += 'collapse-intact collapse-impact collapse-dust collapse-rest collapse-restore'.split()
LABELS += [key+'-'+view for key in PROPS for view in ('onsite','used')]
EXHIBITS = [k for k in PROPS if k!='wetland'] + ['art','starbank','gate']
LABELS += [k+suffix for k in EXHIBITS for suffix in ('-shards','-piece')]
LABELS += [k+'-action' for k in EXHIBITS if k!='projector']

LABELS += 'bill-press bill-art bill-armor bill-wreck bill-starbank bill-gate apron-tiles'.split()
LABELS += [key+'-board' for key in ('crab','cryo','hotel','wetland','theatre','hotpot','concert','archive','museum')]

LABELS += 'district-bays district-blocks district-profile district-profile-night district-blocks-rain'.split()
LABELS += 'roomglass-upper roomglass-stack roomglass-stack-night roomglass-upper-rain'.split()
LABELS += [key+'-'+view for key in ('pigeon','gull','egret')
           for view in ('site','rest','mid','far','close-rain','close-night','flight')]
LABELS += ['print-'+key for key in 'gym gymused deal dealused tea movie movieused lease cafe entry photo cotton steam cash sing seat'.split()]
LABELS += 'booth-rear booth-crowd booth-brand booth-fly booth-land booth-restored van-board van-tail'.split()
LABELS += 'riding-track riding-chase service-equipment service-deck service-band service-tiny terrace-band terrace-tiny'.split()
LABELS += 'route-zoom route-east route-west route-north route-south'.split()
LABELS += 'lane-row lane-line lane-mouth lane-mouth-night lane-mouth-rain lane-scan lane-impact lane-second lane-clear'.split()
LABELS += ['terrace-'+v for v in 'whole path tree chair mid far path-night path-rain'.split()]
LABELS += ['service-'+v for v in 'whole door mid far door-night door-rain'.split()]
LABELS += 'riding-call riding-admit riding-shut riding-travel riding-arrive riding-exit stair-toe stair-turn stair-across stair-end garden-stop'.split()
LABELS += 'garden-scatter garden-settled garden-sleep rack-trip rack-spill rack-reset rack-close rack-row rack-far rack-close-night rack-close-rain'.split()
LABELS += 'van-bed van-cross-rain van-turn van-release'.split()
LABELS += 'pigeon-lift pigeon-return egret-lift egret-return gull-raid gull-lunch'.split()
LABELS += 'ramp-top ramp-edge ramp-bank-rain ramp-bank-night collapse-strike collapse-chain collapse-finish mishap-approach'.split()
LABELS += 'shore-leaves shore-boards shore-bank shore-bank-rain shore-leaves-night mishap-player'.split()
LABELS += ['shore-'+key for key in 'seat walk far night rain water broken'.split()]
LABELS += ['ad-'+key for key in 'urban factory shop blade vertical reverse roof roofback tea ribbon finance mall hotel tower'.split()]

# Separate fixed gameplay updates from elapsed Jolt physics frames.
LABELS += [k+'-'+v for k in ('hamster','capybara') for v in ('toe','turn','across','end','door')]
LABELS += ['rat-'+v for v in 'run rise arc fall land turning stop'.split()]
LABELS += ['walkpet-'+v for v in 'rest left right heel portrait coat'.split()]
LABELS += [k+'-'+v for k in ('films','care') for v in ('wide','rear','impact','after')]
LABELS += ['market-'+str(i)+'-'+v for i in range(7) for v in ('fresh','food','spill','broken')]
LABELS += ['workfloor-aisle','workfloor-station']
LABELS += ('works-front works-rear works-wide electric-rotor electric-panel electric-valve electric-back '
           'span-foot span-under span-deck vessel-dock vessel-join vessel-cabin vessel-aisle vessel-upper vessel-outside '
           'railcar-doors railcar-inside railcar-gap railcar-shut railcar-moving railcar-joint railcar-sleepers '
           'jet-apron jet-strut jet-inlet jet-bridge jet-entry jet-row jet-broken').split()
LABELS += ['works-'+v for v in 'mixer tipper roller pump shovel'.split()]
LABELS += ['gear-'+v for v in 'box can2 toy can boots bucket slipper yarn fan lamp2 clock box2 pfan bell fan2 pot remote'.split()]
LABELS += ['auto-chips','packaged-bands','jet-airside','railcar-line']
LABELS += [f'{key}-{sky}' for key in ('works-wide','jet-apron','railcar-doors','vessel-outside','span-deck','hunt-rest','electric-panel') for sky in ('night','rain')]
LABELS += ['central-track','central-train','central-hall']
LABELS += ['fixture-'+v for v in 'fridge island tub sink atticChest counter'.split()]
LABELS += 'works-scoop works-motor jet-cockpit plate-fruit plate-drink plate-deli'.split()
LABELS += ('hunt-rest hunt-run hunt-bend hunt-skid tumble-walk tumble-fallen tumble-rise tumble-up '
           'auto-street auto-low auto-ignition auto-scrap auto-detail auto-blast rounds-first rounds-corner rounds-loop').split()
SETTLE = {'auto-chips':36,'auto-blast':11,'auto-ignition':16,'auto-scrap':271,'jet-broken':131,'garden-rest': 144, 'street-rubble': 122, 'impact-graze': 45, 'impact-dry': 42,
          'impact-clear': 65, 'impact-angle': 149, 'impact-wood': 152, 'impact-exit': 156}


SETTLE.update({key:115 for key in LABELS if key.endswith('-breach')})
SETTLE.update({'rowdoor-settled-rain': 129, 'entry-settled-night': 118, 'rowdoor-settled': 168, 'entry-settled': 103, 'news-panel': 164, 'roller-breach': 166, 'exposed-corner': 15, 'exposed-tiers': 192, 'street-corner': 126, 'exposed-near': 213, 'exposed-standoff': 203, 'news-broken': 194})
SETTLE.update({key+'-rest': 136 for key in STORAGE})
SETTLE.update({key+'-impact': 7 for key in STORAGE})
SETTLE.update({'wardrobe-before': 26, 'security-strike': 8, 'security-broken': 89, 'waiting-broken': 93, 'district-damage': 83})


SETTLE.update({k+'-'+v:n for k in ('films','care') for v,n in [('impact',9),('after',164)]})
SETTLE.update({'market-'+str(i)+'-broken':43 for i in range(7)})
SETTLE.update({'print-gymused':177,'lane-impact':12,'lane-second':14,'lane-clear':190})
SETTLE.update({'garden-scatter':19,'garden-settled':284,'garden-sleep':475,'garden-stop':825})
SETTLE.update({'pigeon-lift':10,'pigeon-flight':13,'egret-lift':7,'egret-flight':14,'gull-raid':11})
SETTLE.update({'collapse-strike':19,'collapse-chain':128,'collapse-finish':258,'collapse-impact':22,'collapse-dust':75,'collapse-rest':145,'apron-broken':81,'delivery-spill':56,'tank-turn':9,'tank-settle':292,'bill-wreck':195})

SETTLE.update({k+'-shards':67 for k in EXHIBITS})
SETTLE.update({k+'-piece':195 for k in EXHIBITS})

LABELS += ['tank-'+v for v in ('sight','kick','rise','fall','level')]
LABELS += [k+'-'+v for k in ('entry','rowdoor','mallgate','timber','hotelgate','steel','roller','bistro')
           for v in ('lost','renew')]
for group in ['bags','cases']:
    LABELS += [group+'-'+v for v in ['aligned','spill','sleep']]
    SETTLE.update({group+'-spill':12,group+'-sleep':205})


for key in ('entry','rowdoor','timber','steel','roller','bistro'):
    LABELS.append(key+'-splinter')
    SETTLE[key+'-splinter']=10


for key in ('timber','steel','roller','mallgate'):
    for phase in ('abrasion','hinge','vacant','grain','pivot'):
        LABELS.append(key+'-'+phase)
        SETTLE[key+'-'+phase]={'abrasion':31,'grain':78,'pivot':3}.get(phase,5)


LABELS += ['timber-oblique','steel-oblique']
SETTLE.update({'timber-oblique':3,'steel-oblique':3})


LABELS += ['vessel-'+v for v in ('helm','heel','down','keel','founder','foam','bridge','wake','rim','ring','drift')]


LABELS += ['vessel-console','vessel-surf','vessel-spume','vessel-buoy','vessel-raft','vessel-rainfall-rain']


LABELS += ['premiere-'+v for v in ('moon','banner','venues','beam','jump','ticker')]


LABELS += ['setback-shaft','setback-edge','gallery-corner','gallery-split','gallery-caploss','gallery-loss','gallery-sign0','gallery-sign1','gallery-sign2','gallery-tile']
LABELS += ['gallery-'+v for v in ('whole','over','below','high','lower','hole','return','far')]


# A route declares its fresh labels next to the camera and optional settling time.
ROUTES=sorted((ROOT/'tools/assets/field').glob('*.js'))
for route in ROUTES:
    for line in route.read_text().splitlines():
        if not line.startswith('// views '):
            continue
        for spec in line[9:].split():
            label, _, steps = spec.partition('=')
            LABELS.append(label)
            if steps:
                SETTLE[label]=int(steps)


def capture(labels, gpu_samples=0, gpu_cuts=0):
    with check_project() as (dest, run):
        if any(key.startswith(('cases-', 'stacks-')) for key in labels):
            # Controls only the choice and spacing of furniture in the disposable project.
            aisle = dest/'src/worldgen/buildings/special/marina/layout.js'
            aisle.write_text(aisle.read_text().replace("for(const x of [43,46,49])put('locker',x,36,2,1,",
                "for(const [i,kind] of ['files','wardrobe','cabinet','locker'].entries())put(kind,43+i*2,36,2,1,"))
            if any(key.startswith('stacks-') for key in labels):
                aisle.write_text(aisle.read_text().replace(
                    "{front:-1,flip:true,ferryLocker:true}", "{front:1,flip:false,ferryLocker:true}"))
        if any(key.startswith(('floorsweep-', 'botpair-', 'smeared-', 'trackbots-', 'shoppers-')) for key in labels):
            cleaners = dest/'src/app/encounters/pranks.js'
            cleaners.write_text(cleaners.read_text().replace('    housekeeping(w,dt);',
                '    housekeeping(w,dt);Tide.cleaningFloor=w;Tide.followCleaner=sweep;'))
        if any(key.startswith('island') for key in labels):
            mall = dest/'src/render/buildings/special/newbay/building.js'
            mall.write_text(mall.read_text().replace('    for(const {group,shelves,goods} of islands){',
                '    Tide.artRacks=displays;\n    for(const {group,shelves,goods} of islands){'))
        if any(key.startswith('railcar-') for key in labels):
            service = dest/'src/app/transit/rail/service.js'
            service.write_text(service.read_text().replace('makeTrains(trainCarModel(env));',
                'makeTrains(trainCarModel(env));Tide.qaTrains=trains;'))
        if 'ad-factory' in labels:
            # Production avenues currently place the city variant only.
            ads = dest/'src/render/items/streetscape/chunks.js'
            draw = '        BUILDERS[it.type](b,it);'
            ads.write_text(ads.read_text().replace(draw, """
        if(it.type==='billboard'&&it!==items.find(q=>q.type==='billboard')&&!Tide.checkIndustrial){
          it.kind='industrial';
          Tide.checkIndustrial=true;
        }
""" + draw))
        if any(key.startswith('shore-') for key in labels):
            coast = dest/'src/render/environment/seawall.js'
            anchor = '          const p=edge(a,3.2,0);'
            coast.write_text(coast.read_text().replace(anchor, anchor + """
          if(inner)CITYPARTS.current().shoreView={x:p.x,z:p.z,dx:a.dx,dz:a.dz};
"""))
        if 'ad-blade' in labels:
            fronts = dest/'src/render/buildings/standard/storefronts.js'
            anchor = '    const cy = yBase + h * 0.5;'
            fronts.write_text(fronts.read_text().replace(anchor, anchor + """
    b.bladeView={cx,cy,cz,tx,tz};
"""))
        parks = dest/'src/render/parks/fixtures.js'
        at = '    const fit=(a,c,width,depth,y,height,color,buf=solid)=>'
        parks.write_text(parks.read_text().replace(at, '''    const [sx,sz]=P(0,1);
    CITYPARTS.current().standView={racks:opt.magazineRows,x:WX(u,v),z:WZ(u,v),nx:WX(sx,sz)-WX(u,v),nz:WZ(sx,sz)-WZ(u,v)};
''' + at))
        if any(label.startswith('tour-') for label in labels):
            # b42e615 removed painted interiors. Keep this review on real glazing.
            surface = (dest/'shaders/surface.txt').read_text()
            for helper in ('window_room(', 'room_light_profile('):
                if helper in surface:
                    raise ValueError('Synthetic room silhouettes on glazing: ' + helper)
            anchors = {'seat':'const wood = C(opt.col || (batch.plot.shore?',
                       'fruit':'const post = C(PAL.metalD), wood = C(PAL.wood);',
                       'booth':'const kiosk=CITYPARTS.current();',
                       'pine':'if(kind===3){'}
            source = parks.read_text()
            for kind, anchor in anchors.items():
                if source.count(anchor) != 1:
                    raise ValueError('Moved park survey point '+kind)
                pos = '[u,v+1]' if kind == 'pine' else 'P(0,1)'
                code = """{
      const points=Tide.tourPoints??={fruit:[],seat:[],booth:[],pine:[]};
      const [pu,pv]=POS,px=WX(u,v),pz=WZ(u,v);
      points.KIND.push({x:px,z:pz,dx:WX(pu,pv)-px,dz:WZ(pu,pv)-pz});
    }""".replace('POS',pos).replace('KIND',kind)
                source = source.replace(anchor, anchor+code if kind=='pine' else code+anchor)
            parks.write_text(source)
        meter(dest, labels)
        if not gpu_cuts:
            submit = dest/'src/render/submit.js'
            submit.write_text(submit.read_text().replace(
                'Tide.triSample=(Tide.benchMode&&(gpu.frame%45===15))?{}:null;', 'Tide.triSample={};'
            ).replace("let tag=o.name||'';", "let tag=[o.parent?.parent?.name,o.parent?.name,o.name].filter(Boolean).join('/');"))
        route_code = '\n'.join(route.read_text() for route in ROUTES)
        (dest/'field.js').write_text((ROOT/'tools/assets/field.js').read_text().replace('// field-routes', route_code))
        with (dest/'runtime/scripts.lst').open('a') as stream:
            stream.write('\nfield.js\n')
        path = dest/'gameplay_checks.gd'
        before = '\tif args.has("--frontages"):'
        branch = '''\tif args.has("--field"):
\t\t# Use the same startup prewarm sequence as the interactive game for GPU captures.
\t\tif PREPARE_RENDER:
\t\t\tvar extra_mats=world.forms.prewarm()
\t\t\textra_mats.append_array(world.fx.prewarm_materials())
\t\t\tworld.fx.prewarm_begin()
\t\t\tstage.prewarm_begin(int(info.get("quality",2)),float(info.get("scale",1.0)),extra_mats)
\t\t\ttick([["init"],["prewarm_pso"]])
\t\t\tawait RenderingServer.frame_post_draw
\t\t\tstage.prewarm_end()
\t\t\tworld.fx.prewarm_end()
\t\t\ttick([["prewarm_clear"]])
\t\ttick([["start","home"]],3)
\t\tui.visible=false
\t\tRenderingServer.viewport_set_measure_render_time(root.get_viewport_rid(),true)
\t\tfor label in LABELS:
\t\t\tif label.begins_with("reborn-") or label=="stress-reopen" or (label=="fallout-first" and PREPARE_RENDER):
\t\t\t\tvar saved=prefs.duplicate(true)
\t\t\t\truntime.shutdown()
\t\t\t\truntime.queue_free()
\t\t\t\tawait process_frame
\t\t\t\tboot(saved)
\t\t\t\ttick([["start","home"]],3)
\t\t\t\tui.visible=false
\t\t\tvar count=1 if label.begins_with("tank-") and label!="tank-cars" else 4
\t\t\tif label in ["house-break","street-damage","street-crossfire","street-section","street-crowd","garden-settle","impact-gone"]:
\t\t\t\tcount=141
\t\t\telif label=="garden-loose":
\t\t\t\tcount=13
\t\t\tif label in ["timber-oblique","steel-oblique"]:
\t\t\t\t# Wait for the initial debris to fall before opening the leaf.
\t\t\t\ttick([["inspect",label.get_slice("-",0)+"-grain",114]],4)
\t\t\t\tfor step in 110:
\t\t\t\t\tawait physics_frame
\t\t\t\t\ttick()
\t\t\tvar settle=SETTLE.get(label,0)
\t\t\ttick([["inspect",label,count+settle]],count)
\t\t\tvar peak_gpu=0.0
\t\t\tvar peak_mem=0.0
\t\t\tvar peak_count=0
\t\t\tvar peak_calls=0
\t\t\tvar peak_parts=0
\t\t\tvar samples=[]
\t\t\tvar measured=label.get_slice("-",0) in ["collapse","stress","rush","ruck","ruins","load","stampede","panorama","salvage"]
\t\t\tfor step in settle:
\t\t\t\tawait physics_frame
\t\t\t\ttick()
\t\t\t\tif label=="convoy-pass-rain" and step in [1,22,43,70,92,121,139,165]:
\t\t\t\t\tawait save_frame("queue-%03d"%step,1)
\t\t\t\tif label=="convoy-curb-rain" and step in [0,3,11,17,24,29,36,43,50,63,75,95,111,132,147]:
\t\t\t\t\tawait save_frame("crosscurb-%03d"%step,1)
\t\t\t\tif label=="pavement-ledge" and step in [1,8,12,17,21,25]:
\t\t\t\t\tawait save_frame("curb-%03d"%step,1)
\t\t\t\tif label=="botpair-meet" and step in [1,21,41,53,62,69,80,93]:
\t\t\t\t\tawait save_frame("meetingbot-%03d"%step,1)
\t\t\t\tif label=="smeared-collect" and step in [1,20,42,56,70,85,122,146]:
\t\t\t\t\tawait save_frame("spilled-%03d"%step,1)
\t\t\t\tvar grab=info.get("check",{}).get("shot","")
\t\t\t\tif grab:await save_frame(grab,1)
\t\t\t\tif info.get("check",{}).get("done",false):break
\t\t\t\tif label.begins_with("screenwalk-"):expect(info.mode!="over","captured on journey")
\t\t\t\tif label.get_slice("-",0) in ["daily","localshow","district","railshow"] and step in [4,14,32,45]:
\t\t\t\t\tawait save_frame(label+"-%02d"%step,1)
\t\t\t\tif label.begins_with("pour-") and step in [21,47,64,83,104,128,155,184]:
\t\t\t\t\tawait save_frame(label+"-%03d"%step,1)
\t\t\t\tif label.begins_with("reception-") and step in [14,42,63,84,119,153,175]:
\t\t\t\t\tawait save_frame(label+"-%03d"%step,1)
\t\t\t\tif label.begins_with("strike-"):
\t\t\t\t\tif step in [11,48,61,82,119,187]:
\t\t\t\t\t\tawait save_frame(label+"-%03d"%step,1)
\t\t\t\t\tif step==201 and label not in ["strike-crab","strike-cryo"] or step==233 and label in ["strike-crab","strike-cryo"]:
\t\t\t\t\t\tvar cast=[]
\t\t\t\t\t\tvar visits={}
\t\t\t\t\t\tfor part in world.fx.debris:
\t\t\t\t\t\t\tvar skin=str(world.fx.fragment_meshes.find_key(part.visual.mesh))
\t\t\t\t\t\t\tif not skin.begins_with("storage/exhibit"):continue
\t\t\t\t\t\t\tcast.append(part)
\t\t\t\t\t\t\tvar code=skin.get_slice("/",2)
\t\t\t\t\t\t\tvisits[code]=visits.get(code,0)+1
\t\t\t\t\t\t\tvar pos=part.node.position
\t\t\t\t\t\t\tprint("[pieces] ",label," ",code," ",pos," speed ",part.node.linear_velocity.length())
\t\t\t\t\t\t\ttick([["inspect","propPart",1.246,pos.x,pos.y,pos.z]],2)
\t\t\t\t\t\t\tawait save_frame(label+"-"+code+str(visits[code]),1)
\t\t\t\t\t\t\tif code=="valve" or code.begins_with("crab"):
\t\t\t\t\t\t\t\ttick([["inspect","pieceEye",0,pos.x-.166,pos.y+1.36,pos.z-.26]],1)
\t\t\t\t\t\t\t\ttick([["inspect","pieceFocus",0,pos.x,pos.y,pos.z]],1)
\t\t\t\t\t\t\t\tawait save_frame(label+"-above-"+code,1)
\t\t\t\t\t\tprint("[pieces] ",label," styles ",visits)
\t\t\t\t\t\texpect(cast.size()==5,"five real pieces "+label)
\t\t\t\t\t\tif label=="strike-crab":
\t\t\t\t\t\t\texpect(visits.get("crabL")==1 and visits.get("crabR")==1 and visits.get("crabC")==1,"lost animal")
\t\t\t\t\t\tif label=="strike-archive":expect(visits.get("seal")==3,"seal count")
\t\t\t\tif label.begins_with("exhibitwalk-") and step in [10,23,49,63,78,89,108,125,147,168,199,236,262]:
\t\t\t\t\tawait save_frame(label+"-%03d"%step,1)
\t\t\t\tif label.begins_with("counter-") and step in [14,40,58,87,111,136]:
\t\t\t\t\tawait save_frame(label+"-%03d"%step,1)
\t\t\t\tif label.begins_with("merchant-") and step in [16,34,61,85,124]:
\t\t\t\t\tawait save_frame(label+"-%03d"%step,1)
\t\t\t\tif label=="shoppers-aisle" and step in [1,18,41,56,83,98,116,140,175,214]:
\t\t\t\t\tawait save_frame("visitor-%03d"%step,1)
\t\t\t\tif label=="skylinebay-survey" and step in [1,3,7,11,14,16,18,22,25,31,34,44,48,50,52,56,61,65,67,69]:
\t\t\t\t\tawait save_frame("skylinebay-%02d"%step,1)
\t\t\t\tif label=="ribbon-zoom" and step in [0,5,10,15,18,19,20,22,25,31,40,43,45,48,58,63]:
\t\t\t\t\tawait save_frame("ribbon-%02d"%step,1)
\t\t\t\tif label=="curve-zoom" and step in [0,5,10,15,22,29,32,36,40,46,53,59,64,67]:
\t\t\t\t\tawait save_frame("curve-%02d"%step,1)
\t\t\t\tif measured:
\t\t\t\t\tsamples.append([RenderingServer.viewport_get_measured_render_time_gpu(root.get_viewport_rid()),RenderingServer.viewport_get_measured_render_time_cpu(root.get_viewport_rid()),RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME),RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME),RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED)/1048576.,RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TEXTURE_MEM_USED)/1048576.,world.fx.debris.size()])
\t\t\t\t\tpeak_gpu=maxf(peak_gpu,RenderingServer.viewport_get_measured_render_time_gpu(root.get_viewport_rid()))
\t\t\t\t\tpeak_mem=maxf(peak_mem,RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED)/1048576.)
\t\t\t\t\tpeak_count=maxi(peak_count,RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME))
\t\t\t\t\tpeak_calls=maxi(peak_calls,RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME))
\t\t\t\t\tpeak_parts=maxi(peak_parts,world.fx.debris.size())
\t\t\tif peak_count:
\t\t\t\tprint("[samples] ",label," ",JSON.stringify(samples))
\t\t\t\tprint("[native] ",label," primitives ",peak_count," calls ",peak_calls," gpu ms ",peak_gpu," MiB ",peak_mem," debris ",peak_parts)
\t\t\tvar subject=label.get_slice("-",0)
\t\t\tif label.ends_with("-piece"):
\t\t\t\tvar closest=null
\t\t\t\tvar slow=INF
\t\t\t\tfor part in world.fx.debris:
\t\t\t\t\tvar skin=str(world.fx.fragment_meshes.find_key(part.visual.mesh))
\t\t\t\t\tif not skin.begins_with("storage/exhibit") or not skin.ends_with("/"+subject): continue
\t\t\t\t\tvar speed=part.node.linear_velocity.length()
\t\t\t\t\tif speed>=slow: continue
\t\t\t\t\tslow=speed
\t\t\t\t\tclosest=part
\t\t\t\texpect(closest!=null,"no remaining fragment "+label)
\t\t\t\tif closest!=null:
\t\t\t\t\tvar pos=closest.node.position
\t\t\t\t\tprint("[field] ",label," ",pos," speed ",slow)
\t\t\t\t\tif subject in ["art","concert","projector","cryo","theatre","hotpot","gate"]:
\t\t\t\t\t\tvar axes=closest.node.global_transform.basis
\t\t\t\t\t\tvar face=axes.x if subject in ["concert","projector"] else axes.z if subject=="cryo" else axes.y
\t\t\t\t\t\tif face.y<-.32: face=-face
\t\t\t\t\t\tvar eye=pos+(face+Vector3(.25,.59,.13)).normalized()*clampf(closest.size.length(),.42,1.18)
\t\t\t\t\t\ttick([["inspect","pieceEye",0,eye.x,eye.y,eye.z],["inspect","pieceFocus",0,pos.x,pos.y,pos.z]],2)
\t\t\t\t\telse:
\t\t\t\t\t\ttick([["inspect","propPart",closest.size.length(),pos.x,pos.y,pos.z]],2)
\t\t\tif label.ends_with("-shards"):
\t\t\t\tvar pieces=0
\t\t\t\tfor part in world.fx.debris:
\t\t\t\t\tvar skin=str(world.fx.fragment_meshes.find_key(part.visual.mesh))
\t\t\t\t\tif skin.begins_with("storage/exhibit") and skin.ends_with("/"+subject):
\t\t\t\t\t\tpieces+=1
\t\t\t\tprint("[field] ",label," exhibit pieces ",pieces)
\t\t\t\texpect(pieces>0,"missing exhibit pieces "+label)
\t\t\tif label=="auto-chips":
\t\t\t\tvar chunks=0
\t\t\t\tvar bits=0
\t\t\t\tfor part in world.fx.debris:
\t\t\t\t\tvar key=str(world.fx.fragment_meshes.find_key(part.visual.mesh))
\t\t\t\t\tif key.begins_with("storage/coachwork"):
\t\t\t\t\t\tchunks+=1
\t\t\t\t\t\texpect(part.size.length_squared()>=.16,"miniature chassis")
\t\t\t\t\tif key=="metal" and part.size.is_equal_approx(Vector3(.038,.028,.038)):
\t\t\t\t\t\tbits+=1
\t\t\t\tprint("[field] chassis ",chunks," small metal ",bits)
\t\t\t\texpect(chunks==2 and bits==4,"parking trim geometry")
\t\t\tif label in ["auto-scrap","auto-detail"]:
\t\t\t\tvar coach=[]
\t\t\t\tfor part in world.fx.debris:
\t\t\t\t\tvar key=str(world.fx.fragment_meshes.find_key(part.visual.mesh))
\t\t\t\t\tif key.begins_with("storage/coachwork") and key.contains("/#"):
\t\t\t\t\t\tcoach.append(part)
\t\t\t\t\t\tprint("[field] ",label," ",key," ",part.size)
\t\t\t\t\texpect(key!="real_slab","unskinned car piece")
\t\t\t\texpect(coach.size()>=2,"missing car parts")
\t\t\t\tif label=="auto-detail" and not coach.is_empty():
\t\t\t\t\tvar pos=coach[0].node.position
\t\t\t\t\ttick([["inspect","autoPart",0,pos.x,pos.y,pos.z]],2)
\t\t\tif subject=="market" and label.ends_with("-broken") or label in ["films-after","care-after"]:
\t\t\t\tvar prefix="storage/"+("canopy" if subject=="market" else "cinema" if subject=="films" else "drip")
\t\t\t\tvar shards=[]
\t\t\t\tfor part in world.fx.debris:
\t\t\t\t\tvar key=str(world.fx.fragment_meshes.find_key(part.visual.mesh))
\t\t\t\t\tif key.begins_with(prefix):
\t\t\t\t\t\tshards.append(key)
\t\t\t\tprint("[field] ",label," shapes ",shards)
\t\t\t\texpect(not shards.is_empty(),"missing fragments "+label)
\t\t\tif label.ends_with("-splinter"):
\t\t\t\tvar profile="doorRoll" if subject=="roller" else "doorSteel" if subject in ["entry","steel"] else "doorWood"
\t\t\t\tvar found=[]
\t\t\t\tfor part in world.fx.debris:
\t\t\t\t\tvar key=str(world.fx.fragment_meshes.find_key(part.visual.mesh))
\t\t\t\t\tif key.begins_with("storage/"+profile) and key.contains("/#"):
\t\t\t\t\t\tfound.append(key)
\t\t\t\tprint("[field] ",label," profiles ",found)
\t\t\t\texpect(not found.is_empty(),"missing door skins "+label)
\t\t\tif subject in ["bags","cases"] and not label.ends_with("-aligned"):
\t\t\t\tvar skins={}
\t\t\t\tfor part in world.fx.debris:
\t\t\t\t\tvar key=str(world.fx.fragment_meshes.find_key(part.visual.mesh))
\t\t\t\t\texpect(key!="real_slab","generic slab "+label)
\t\t\t\t\tif key.begins_with("storage/"):
\t\t\t\t\t\tskins[key]=skins.get(key,0)+1
\t\t\t\tprint("[field] ",label," skins ",skins)
\t\t\t\texpect(not skins.is_empty(),"missing cabinet parts")
\t\t\tif subject in STORAGE and label.get_slice("-",1)!="before":
\t\t\t\tvar found=[]
\t\t\t\tfor part in world.fx.debris:
\t\t\t\t\tvar skin=world.fx.fragment_meshes.find_key(part.visual.mesh)
\t\t\t\t\tif str(skin).begins_with("storage/"):
\t\t\t\t\t\tfound.append(part)
\t\t\t\t\t\tprint("[field] ",label," ",skin," ",part.node.position," speed ",part.node.linear_velocity.length())
\t\t\t\t\texpect(skin!="real_slab","unexpected fallback "+label)
\t\t\t\texpect(not found.is_empty(),"missing storage mesh "+label)
\t\t\t\tif label.ends_with("-rest") and not found.is_empty():
\t\t\t\t\tvar pos=found.back().node.position
\t\t\t\t\ttick([["inspect","follow",0,pos.x,pos.y,pos.z]],2)
\t\t\tif label.begins_with("gazette-") and label.ends_with("-torn"):
\t\t\t\tvar hues={}
\t\t\t\tfor part in world.fx.debris:
\t\t\t\t\tvar code=str(world.fx.fragment_meshes.find_key(part.visual.mesh))
\t\t\t\t\tif not code.begins_with("storage/kiosk"):continue
\t\t\t\t\tvar tint=code.get_slice("/",2)
\t\t\t\t\thues[tint]=hues.get(tint,0)+1
\t\t\t\tprint("[news] ",label," ",hues)
\t\t\t\texpect(hues.size()>0,"detached paper stand lost paint")
\t\t\tif label.begins_with("merchant-"):
\t\t\t\tvar pieces=[]
\t\t\t\tfor part in world.fx.debris:
\t\t\t\t\tvar code=str(world.fx.fragment_meshes.find_key(part.visual.mesh))
\t\t\t\t\tif code.begins_with("storage/canopy"):pieces.append(code)
\t\t\t\tprint("[seller] ",label," ",pieces)
\t\t\t\texpect(not pieces.is_empty(),"missing stall pieces")
\t\t\tif label in ["news-broken","news-panel"]:
\t\t\t\tvar skins=[]
\t\t\t\tfor part in world.fx.debris:
\t\t\t\t\tvar key=world.fx.fragment_meshes.find_key(part.visual.mesh)
\t\t\t\t\tif str(key).begins_with("storage/kiosk") and str(key).contains("/#"):
\t\t\t\t\t\tskins.append(key)
\t\t\t\t\t\tif label=="news-panel" and str(key).begins_with("storage/kiosk1/"):
\t\t\t\t\t\t\tvar pos=part.node.position
\t\t\t\t\t\t\ttick([["inspect","panelview",0,pos.x,pos.y,pos.z]],2)
\t\t\t\t\t\t\tbreak
\t\t\t\tprint("[field] kiosk panels ",skins)
\t\t\t\texpect(not skins.is_empty(),"no painted kiosk parts")
\t\t\tif label=="security-strike":
\t\t\t\tvar belts=world.fx.debris.filter(func(part): return world.fx.fragment_meshes.find_key(part.visual.mesh)=="storage/scanner0")
\t\t\t\tprint("[field] scanner panels ",belts.size())
\t\t\t\texpect(not belts.is_empty(),"no scanner belt in T1")
\t\t\tif label=="garden-stop":
\t\t\t\tvar wheels=world.fx.debris.filter(func(part):return part.visual.mesh==world.fx.fragment_meshes.get("spoked"))
\t\t\t\tfor wheel in wheels:
\t\t\t\t\tvar pos=wheel.node.position
\t\t\t\t\tprint("[field] rolling ",pos," speed ",wheel.node.linear_velocity.length())
\t\t\t\t\ttick([["inspect","wheelview",0,pos.x,pos.y,pos.z]],2)
\t\t\t\texpect(wheels.size()==1,"wheel unavailable")
\t\t\tif label=="garden-sleep":
\t\t\t\tfor part in world.fx.debris:
\t\t\t\t\tvar key=str(world.fx.fragment_meshes.find_key(part.visual.mesh))
\t\t\t\t\tif key!="spoked" and not key.begins_with("cycle/"): continue
\t\t\t\t\tvar code=key if key=="spoked" else key.split("/")[1]
\t\t\t\t\tvar pos=part.node.position
\t\t\t\t\tprint("[field] sleeping ",key," ",pos," speed ",part.node.linear_velocity.length())
\t\t\t\t\tif code in ["spoked","bar","frame"]:
\t\t\t\t\t\ttick([["inspect","wheelview",0,pos.x,pos.y,pos.z]],2)
\t\t\t\t\t\tawait save_frame("stopped-"+code,2)
\t\t\tif label.begins_with("spread-"):
\t\t\t\tvar trim_parts=world.fx.debris.filter(func(part):
\t\t\t\t\treturn str(world.fx.fragment_meshes.find_key(part.visual.mesh)).begins_with("storage/cycleTrim"))
\t\t\t\tprint("[cycle] painted hanging trim ",trim_parts.size())
\t\t\t\tif label=="spread-retained":expect(trim_parts.size()>0,"missing basket or mudguard")
\t\t\t\tvar fragments={}
\t\t\t\tvar idle=0
\t\t\t\tvar centers=[]
\t\t\t\tfor part in world.fx.debris:
\t\t\t\t\tvar key=str(world.fx.fragment_meshes.find_key(part.visual.mesh))
\t\t\t\t\tif key!="spoked" and not key.begins_with("cycle/"): continue
\t\t\t\t\tvar code=key.get_slice("/",1) if key!="spoked" else key
\t\t\t\t\tvar pos=part.node.position
\t\t\t\t\tcenters.append(Vector2(pos.x,pos.z))
\t\t\t\t\tfragments[code]=part
\t\t\t\t\tif part.node.linear_velocity.length()<.065:idle+=1
\t\t\t\t\tprint("[cycle] ",code," ",pos," speed ",part.node.linear_velocity.length()," ",part.size)
\t\t\t\texpect(fragments.size()==7 and idle==7,"unsettled cycle parts "+str(idle))
\t\t\t\tif fragments.size()==7:
\t\t\t\t\tvar height=1e5
\t\t\t\t\tvar center=Vector2.ZERO
\t\t\t\t\tvar phi=0.
\t\t\t\t\tfor j in 48:
\t\t\t\t\t\tvar angle=j*PI/48.
\t\t\t\t\t\tvar bounds=Rect2(centers[0].rotated(-angle),Vector2.ZERO)
\t\t\t\t\t\tfor pt in centers:bounds=bounds.expand(pt.rotated(-angle))
\t\t\t\t\t\tvar fit=maxf((bounds.size.x+2.2)/1.6,bounds.size.y+2.2)*1.34
\t\t\t\t\t\tif fit<height:
\t\t\t\t\t\t\theight=fit
\t\t\t\t\t\t\tcenter=bounds.get_center().rotated(angle)
\t\t\t\t\t\t\tphi=angle
\t\t\t\t\tprint("[cycle] extent ",center," ",height," ",phi)
\t\t\t\t\ttick([["inspect","cycleField",phi,center.x,height,center.y]],2)
\t\t\t\t\tawait save_frame(label+"-group",3)
\t\t\t\t\tfor code in fragments:
\t\t\t\t\t\tvar pt=fragments[code].node.position
\t\t\t\t\t\ttick([["inspect","cyclepiece",0,pt.x,pt.y,pt.z]],2)
\t\t\t\t\t\tawait save_frame(label+"-"+code,2)
\t\t\t\t\ttick([["inspect","cycleField",phi,center.x,height,center.y]],2)
\t\t\tif label=="garden-settled":
\t\t\t\tawait save_frame("fallen-group",3)
\t\t\t\tvar found=[]
\t\t\t\tfor part in world.fx.debris:
\t\t\t\t\tvar key=str(world.fx.fragment_meshes.find_key(part.visual.mesh))
\t\t\t\t\tif key!="spoked" and not key.begins_with("cycle/"): continue
\t\t\t\t\tvar code=key if key=="spoked" else key.split("/")[1]
\t\t\t\t\tfound.append(code)
\t\t\t\t\tvar pos=part.node.position
\t\t\t\t\tprint("[field] ",key," ",pos," speed ",part.node.linear_velocity.length())
\t\t\t\t\ttick([["inspect","cyclepiece",0,pos.x,pos.y,pos.z]],2)
\t\t\t\t\tawait save_frame("fallen-"+code,2)
\t\t\t\texpect(found.size()==7,"bike parts "+str(found))
\t\t\tif label=="garden-rest":
\t\t\t\tvar spokes=0
\t\t\t\tfor part in world.fx.debris:
\t\t\t\t\tif part.visual.mesh==world.fx.fragment_meshes.get("spoked"):
\t\t\t\t\t\tspokes+=1
\t\t\t\t\t\tprint("[field] fallen wheel ",part.node.position, " m/s ",part.node.linear_velocity.length())
\t\t\t\tprint("[field] spoked ",spokes)
\t\t\tif label.begins_with("route-"):
\t\t\t\tfor frame in 41:
\t\t\t\t\ttick([["inspect","passageframe",0,frame/40.0,0,0]])
\t\t\t\t\tif frame in [0,8,16,20,21,24,32,40]:
\t\t\t\t\t\tawait save_frame("%s-%02d"%[label,frame],1)
\t\t\t\ttick([["inspect","routebudget",0]])
\t\t\tif label=="nest-sweep":
\t\t\t\tfor frame in 48:
\t\t\t\t\ttick([["inspect","sweepframe",0,frame/47.0,0,0]])
\t\t\t\t\tawait save_frame("nest-motion-%02d"%frame)
\t\t\tif label=="mishap-player":
\t\t\t\tui.visible=true
\t\t\t\ttick()
\t\t\tawait save_frame(label,3)
\t\t\tprint("[gpu] ",label," ",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)," ",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)," ",RenderingServer.viewport_get_measured_render_time_gpu(root.get_viewport_rid())," ",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED)/1048576.0," ",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TEXTURE_MEM_USED)/1048576.0)
\t\t\tif GPU_SAMPLES>0:
\t\t\t\t# Keep the submitted view fixed. Exclude camera changes, texture
\t\t\t\t# readback and the render queue from steady GPU statistics.
\t\t\t\tvar gpu_times: Array[float]=[]
\t\t\t\tfor frame_no in range(40+GPU_SAMPLES):
\t\t\t\t\tawait RenderingServer.frame_post_draw
\t\t\t\t\tif frame_no>=40:
\t\t\t\t\t\tvar ms=RenderingServer.viewport_get_measured_render_time_gpu(root.get_viewport_rid())
\t\t\t\t\t\tif ms>0. and is_finite(ms):gpu_times.append(ms)
\t\t\t\tif gpu_times.is_empty():
\t\t\t\t\tpush_error("GPU timings unavailable for "+label)
\t\t\t\telse:
\t\t\t\t\tprint("[gpu-ms] ",label," ",JSON.stringify(gpu_times))
\t\t\t\t\tgpu_times.sort()
\t\t\t\t\tvar n=gpu_times.size()
\t\t\t\t\tvar median=(gpu_times[(n-1)>>1]+gpu_times[n>>1])*.5
\t\t\t\t\tprint("[gpu-steady] %s n=%d median=%.3f p95=%.3f max=%.3f ms"%[label,n,median,gpu_times[ceili(n*.95)-1],gpu_times[-1]])
\t\t\tif label.ends_with("-bits"):
\t\t\t\tvar found={}
\t\t\t\tvar largest
\t\t\t\tvar size=0.0
\t\t\t\tfor part in world.fx.debris:
\t\t\t\t\tvar skin=str(world.fx.fragment_meshes.find_key(part.visual.mesh))
\t\t\t\t\tif not skin.begins_with("storage/"): continue
\t\t\t\t\tfound[skin]=found.get(skin,0)+1
\t\t\t\t\tvar side=part.visual.scale.abs().max_axis_index()
\t\t\t\t\tvar extent=absf(part.visual.scale[side])
\t\t\t\t\tif extent>size:
\t\t\t\t\t\tlargest=part
\t\t\t\t\t\tsize=extent
\t\t\t\tprint("[chips] ",label," ",found)
\t\t\t\tif largest:
\t\t\t\t\tvar pos=largest.node.position
\t\t\t\t\ttick([["inspect","propPart",size,pos.x,pos.y,pos.z]],2)
\t\t\t\t\tawait save_frame(label+"-cut",2)
\t\tprint("[field] saved")
\t\tquit()
\t\treturn
'''
        if gpu_cuts:
            # Capture an uninterrupted timeline. No image readback, PNG, or per-object counters.
            branch = branch[:branch.index('\t\tfor label in LABELS:')] + """
		var viewport_id=root.get_viewport_rid()
		var timeline=[]
		var sequence=["oldrow-lane","oldrow-wet-rain"]
		for pair in range(PAIRS):
			sequence.append_array(["oldrowcut-lane","oldrowcut-wet"])
		await RenderingServer.frame_post_draw
		var previous=Time.get_ticks_usec()
		for shot in sequence:
			var rows=[]
			for step in 24:
				var start=Time.get_ticks_usec()
				if step==0:
					tick([["inspect",shot,sequence.size()*24+1]])
				else:
					tick()
				var submitted=Time.get_ticks_usec()
				await RenderingServer.frame_post_draw
				var now=Time.get_ticks_usec()
				rows.append([RenderingServer.viewport_get_measured_render_time_gpu(viewport_id),
					(now-previous)*.001,(submitted-start)*.001,
					RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_SURFACE)])
				previous=now
			timeline.append([shot,rows])
		print("[cut-columns] gpu_ms frame_ms tick_ms surface_compilations")
		for entry in timeline:
			print("[cut] ",entry[0]," ",JSON.stringify(entry[1]))
		print("[field] saved")
		quit()
		return
""".replace('PAIRS', str(gpu_cuts))
        profile_run = bool(gpu_cuts or gpu_samples) or any(name.startswith(('stress-', 'rush-', 'panorama-')) for name in labels)
        branch = branch.replace('PREPARE_RENDER', json.dumps(profile_run)).replace('GPU_SAMPLES', str(gpu_samples))
        extra_frames = (40 + gpu_samples) * len(labels) if gpu_samples else 0
        if gpu_cuts:
            extra_frames = (2+2*gpu_cuts)*24
        path.write_text(path.read_text().replace(before, branch.replace('STORAGE', json.dumps(STORAGE)).replace('LABELS', json.dumps(labels)).replace('SETTLE', json.dumps(SETTLE))+before))
        run('gameplay_checks.gd', ['--field'], capture=ROOT/'verification'/('camera-cuts' if gpu_cuts else 'atelier-field'),
            frames=120+extra_frames+240*sum(k.startswith("reborn-") or k in ("stress-reopen","fallout-first") for k in labels)+len(labels)*7+114*sum(k in ('timber-oblique','steel-oblique') for k in labels)+sum(SETTLE.get(label, 0)+(56 if label.startswith('route-') else 0) for label in labels), size='2720x1700' if any(k.startswith('spread-') for k in labels) else '1360x850', timeout=(720 if any(k.startswith("panorama-") for k in labels) else 410)+extra_frames//5, markers=['[field] saved'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--gpu-samples', type=int, default=0, help='Time this many fixed-view draws per label after 40 warmup frames')
    parser.add_argument('--gpu-cuts', type=int, help='Record N rainy street camera round trips without screenshots')
    parser.add_argument('labels', nargs='*')
    args = parser.parse_args()
    if args.gpu_cuts is not None:
        if args.labels or args.gpu_samples or args.gpu_cuts < 1:
            parser.error('--gpu-cuts needs a positive count and runs independently of screenshots')
        capture(['oldrow-lane','oldrow-wet-rain'], gpu_cuts=args.gpu_cuts)
        raise SystemExit
    if args.gpu_samples < 0:
        parser.error('--gpu-samples cannot be negative')
    labels = args.labels
    if not labels or set(labels).difference(LABELS):
        parser.error('Select one or more views from ' + ' '.join(LABELS))
    capture(labels, args.gpu_samples)
