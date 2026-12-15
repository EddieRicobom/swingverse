uniform vec4 powerSubject, powerWeather, powerFrame, powerLens;
uniform vec4 cityWeather;

// Both coordinates are expressed in fractions of screen height.
vec2 powerAspect(){return vec2(stepSize.y/stepSize.x,1.);}
float powerLine(float d,float size,float soft){return 1.-smoothstep(size,size+soft,abs(d));}
float powerNoise(vec2 p){
  vec2 i=floor(p), f=fract(p);
  vec2 a=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),a.x),
    mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),a.x),a.y);
}
vec2 foldCoordinates(vec2 uv){
  vec2 d=(uv-powerLens.xy)*powerAspect();
  return mat2(.954,-.30,.30,.954)*d;
}
float splitFront(vec2 p,float t){
  float r=length(p*vec2(.72,1.38));
  float a=atan(p.y,p.x);
  float fold=.016*sin(a*7.+t*5.)+.007*sin(a*19.-t*8.);
  return r-1.33*(1.-(1.-t)*(1.-t))+fold;
}
vec2 powerRefraction(vec2 uv){
  if(powerLens.w==0.)return uv;
  vec2 d=foldCoordinates(uv);
  float t=powerLens.z;
  float front=splitFront(d,t);
  float crease=exp(-44.*abs(front))*(1.-smoothstep(.66,1.,t));
  float slide=.76*sin(26.*front)+.42*sin(d.y*31.+d.x*13.);
  vec2 pulled=vec2(.016+.031*slide,.01*cos(d.x*23.));
  pulled+=.037*d/max(.04,length(d))*cos(front*48.);
  return clamp(uv+crease*pulled/powerAspect(),stepSize,1.-stepSize);
}
vec3 foldExposure(vec3 c,vec2 uv,float grain){
  if(powerLens.w==0.)return c;
  vec2 p=foldCoordinates(uv);
  float t=powerLens.z;
  float front=splitFront(p,t), fade=1.-smoothstep(.35,1.,t);
  float bands=powerLine(front,.002,.006)+.52*powerLine(front+.025,.001,.009);
  float facets=powerNoise(vec2(8.*atan(p.y,p.x),floor(front*41.)))+.13*grain;
  vec3 pearl=vec3(1.55,1.14,1.64), violet=vec3(.85,.235,1.36);
  if(powerLens.w<0.)violet=vec3(.10,1.45,1.55);
  float ink=powerLine(front+.011,.003,.009);
  float bloom=exp(-17.*abs(front));
  float prism=powerLine(front,.008,.051)*fade*(1.-actorMask);
  if(prism>.008){
    vec2 slip=vec2(.012,.004)*fade/powerAspect();
    vec3 red=texture2D(film,clamp(uv-slip,stepSize,1.-stepSize)).rgb;
    vec3 blue=texture2D(film,clamp(uv+slip,stepSize,1.-stepSize)).rgb;
    c=mix(c,vec3(red.r,c.g,blue.b),prism*.65);
  }
  c=mix(c,c*vec3(.58,.52,.73),ink*.62*fade);
  c+=fade*(violet*(.58*bloom*facets+.43*bands)+vec3(1.,.62,.30)*.34*powerLine(front-.014,.002,.004)+
        pearl*.53*powerLine(front,.001,.002));
  return c;
}

// An engraved depth view. The contour is a discontinuity, a crease is a
// jump in the reciprocal depth slope, and the grid is aligned to the city.
vec3 cosmic(vec3 c,vec2 uv,vec3 worldPoint,float z,float edge,float fold,float grain){
  float gain=powerWeather.z;
  if(gain<.003)return c;
  const vec3 ink=vec3(.029,.022,.115), teal=vec3(.12,.93,.78), indigo=vec3(.17,.24,.55);
  float geometryMask=1.-smoothstep(2500.,5300.,z);
  float profile=smoothstep(.008,.08,edge)*geometryMask;
  float crease=smoothstep(.24,1.38,abs(fold))*geometryMask;
  vec3 level=worldPoint*vec3(.044,.058,.044);
  vec3 distanceToGrid=abs(fract(level+.5)-.5);
  vec3 inkWidth=max(fwidth(level),vec3(.0004));
  vec3 pen=(1.-smoothstep(inkWidth*.35,inkWidth*1.6,distanceToGrid))*
    (1.-smoothstep(vec3(.15),vec3(.40),inkWidth));
  float lines=clamp(pen.y+.41*max(pen.x,pen.z),0.,1.);
  float sweep=powerLine(fract(.007*z-powerFrame.z*.29)-.14,.018,.095);
  float depth=exp(-z*.0018);
  float skyPin=hash(floor(uv*vec2(powerAspect().x,1.)*420.));
  float stars=smoothstep(.996,.9999,skyPin)*(.15+.25*grain);
  float highlights=smoothstep(.57,.98,gray(c));
  vec3 fig=vec3(.12,.31,.47)*(.38+.38*depth);
  vec3 exposed=mix(ink,fig,.29*geometryMask+.62*highlights)+
    (.10*lines+.11*crease)*geometryMask*depth*indigo+
    teal*(.72*profile+.12*crease+.45*sweep*(profile+.16*lines)*depth)+
    vec3(.30,.18,1.)*stars*(1.-geometryMask);
  float signature=smoothstep(.12,.96,beamMask)*smoothstep(.035,.24,c.g-c.r);
  exposed=mix(exposed,c+teal*.18,signature);
  exposed=mix(exposed,c+.23*teal*profile,actorMask*.93);
  return mix(c,exposed,gain*.92);
}

float rainInk(vec2 uv,float depth,float layer,float t){
  vec2 g=mat2(.97,-.243,.243,.97)*uv;
  g*=vec2(57.+67.*layer,10.+14.*layer);
  g.y+=t*(10.4+21.2*layer);
  g.x-=t*(.62+layer*.80);
  vec2 i=floor(g), f=fract(g);
  float seed=hash(i+layer*87.);
  float x=abs(f.x-hash(i*1.39+17.));
  float y=f.y-.46;
  float wide=.012+.037*seed;
  float drop=(1.-smoothstep(wide,wide+.039,x))*
    smoothstep(-.49,-.16,y)*(1.-smoothstep(.17,.39,y));
  float range=2.5+51.*layer+100.*layer*seed;
  return drop*smoothstep(range*.56,range,depth)*smoothstep(.22,.8,seed);
}
vec3 storm(vec3 c,vec2 uv,vec3 dir,vec3 worldPoint,float z,float grain){
  float manual=powerWeather.x;
  float altitude=1.-smoothstep(455.,660.,world[3].y);
  float gain=max(manual,cityWeather.y*.78)*altitude;
  float flash=powerWeather.y*cityWeather.w*altitude;
  if(gain+flash<.003)return c;
  float t=time*cityWeather.w;
  float air=smoothstep(42.,1650.,z);
  float sky=smoothstep(2900.,6200.,z);
  float horizon=exp(-abs(dir.y+.015)*7.0);
  vec2 cloudUV=dir.xz/(.30+abs(dir.y));
  cloudUV+=vec2(t*.018,-t*.012);
  float field=.58*powerNoise(cloudUV*2.6)+.28*powerNoise(cloudUV*5.7+6.1)+.14*powerNoise(cloudUV*15.3-17.);
  float ledge=smoothstep(.37,.62,field);
  vec3 color=vec3(.062,.085,.184)+(1.-ledge)*vec3(.28,.326,.408)+horizon*vec3(.08,.11,.18);
  color=mix(color,color*vec3(.38,.50,.76),night*(1.-manual*.57));
  color+=vec3(.47,.31,.64)*flash*(.4+.6*ledge);
  // A branching bolt is anchored to the same distant cloud as the sky turns.
  if(flash>.012){
    vec2 thunder=vec2(atan(dir.x,dir.z)*1.5,dir.y);
    float f=(thunder.y+.04)*25.;
    float crossing=mod(thunder.x+2.355,4.71)-2.355;
    float shaft=thunder.x-(.95+.045*sin(f*1.6)+.023*sin(f*4.69)+.011*cos(f*9.1));
    if(abs(crossing)>.49){
      float alive=smoothstep(-.037,.021,thunder.y)*(1.-smoothstep(.28,.38,thunder.y));
      float branch=shaft-.16*max(.0,thunder.y-.12)-.04*sin(5.0*f);
      float white=powerLine(shaft,.002,.005)*alive+.45*powerLine(branch,.001,.005)*alive*
        smoothstep(.13,.19,thunder.y);
      color+=(vec3(.86,.63,1.34)*white+vec3(.40,.30,.64)*exp(-14.*abs(shaft))*alive)*flash;
    }
  }
  vec3 rainTint=vec3(.24,.36,.62);
  vec3 damp=c*vec3(.66,.73,.86)+rainTint*(.025+.09*air)*(.7+.3*grain);
  float litness=smoothstep(.35,.84,gray(c));
  damp+=c*(.35*litness);
  // World-space scratches hold on horizontal surfaces, as the wind sweeps the drops past.
  vec3 n=normalize(cross(dFdx(worldPoint),dFdy(worldPoint))+vec3(.00001));
  float wetness=smoothstep(.68,.96,abs(n.y))*(1.-smoothstep(55.,260.,z))*(1.-actorMask);
  vec2 pools=worldPoint.xz*.51;
  float riffle=powerNoise(pools*vec2(.7,2.61)+t*vec2(.8,2.3));
  float enamel=smoothstep(.45,.75,powerNoise(pools*.21))*(.55+.45*riffle);
  float grazing=pow(1.-abs(dir.y),3.);
  damp=mix(damp,damp*.76+rainTint*(.065+.19*grazing+.22*flash)*(.45+.64*enamel),wetness*enamel*.77);
  damp=mix(damp,color,sky*.98);
  damp+=flash*(.23+.46*air)*vec3(.44,.54,.93)*(.42+.47*litness);
  vec2 rainUV=(uv-.5)*powerAspect();
  float rain=0.;
  if(cityWeather.w>.5){
    rain=rainInk(rainUV,z,.12,t)*.42+rainInk(rainUV,z,.43,t)*.24;
    #ifndef SHORT_TRACE
    rain+=rainInk(rainUV,z,.77,t)*.14;
    #endif
  }
  damp+=rain*vec3(.41,.70,1.02)*(1.+flash*.8);
  return mix(c,damp,.92*gain);
}

vec3 streetFog(vec3 city,vec3 eye,vec3 dir,float reach){
  float fog=cityWeather.z*(1.-smoothstep(500.,730.,eye.y));
  if(fog<.002)return city;
  // Average the exponential height density over the actual view ray.
  // A distant roof above the layer crosses less mist than its street.
  float lengthM=min(reach,3600.);
  float roof=eye.y+dir.y*lengthM;
  float spread=abs(eye.y-roof)*.018;
  float density=exp(-max(0.,min(eye.y,roof)+19.)*.018);
  density*=spread<.001?1.:(1.-exp(-spread))/spread;
  float veil=1.-exp(-fog*density*max(0.,lengthM-13.)*.012);
  vec3 color=mix(vec3(.49,.41,.57),vec3(.57,.65,.72),cityWeather.x);
  color=mix(color,vec3(.12,.17,.31),night);
  float highlight=smoothstep(.40,1.02,gray(city));
  return mix(city,color,.91*veil*(1.-.26*night*highlight)*(1.-.67*actorMask));
}

const float globeRadius=17500.;
float orbitalGain(float altitude){return smoothstep(705.,887.,altitude);}
float horizonDrop(float altitude){
  return sqrt(max(0.,1.-pow(globeRadius/(globeRadius+altitude+19.),2.)));
}

vec3 orbitalSky(vec3 city,vec3 eye,vec3 ray,float reach){
  // The miniature world uses a compressed altitude scale. Let the curved
  // planet take over where the local city fades into the distance.
  float orbit=orbitalGain(eye.y)*smoothstep(1550.,3200.,reach)*(1.-actorMask);
  if(orbit<.002)return city;
  float eyeRadius=globeRadius+eye.y+19.;
  float limb=ray.y+horizonDrop(eye.y);
  float ground=1.-smoothstep(-.002,.002,limb);
  float atmosphere=exp(-max(limb,0.)*29.+min(limb,0.)*54.);
  vec3 key=mix(vec3(.14,.54,1.06),vec3(.08,.27,.69),night);
  vec3 space=vec3(.006,.011,.033)+vec3(.01,.019,.061)*pow(1.-abs(ray.y),4.);
  if(limb>0.){
    vec2 chart=vec2(atan(ray.x,-ray.z),asin(ray.y))*146.;
    vec2 cell=floor(chart);
    float spark=hash(cell);
    vec2 point=fract(chart)-vec2(.32+.33*hash(cell+7.),.31+.35*hash(cell+19.));
    float light=(1.-smoothstep(.038,.13+.1*spark,length(point)))*smoothstep(.92,.999,spark);
    vec3 pin=mix(vec3(.47,.71,1.27),vec3(1.37,1.01,.68),hash(cell+38.));
    space+=2.35*light*pin*smoothstep(.004,.045,limb);
  }
  vec3 local=mix(vec3(.071,.23,.443),vec3(.022,.056,.147),night);
  if(ground>.002){
    float closest=-eyeRadius*ray.y;
    float chord=sqrt(max(0.,closest*closest-(eyeRadius*eyeRadius-globeRadius*globeRadius)));
    vec2 site=(eye.xz+ray.xz*(closest-chord))*.00036;
    float shelf=sin(site.x*2.1+cos(site.y*2.8))+sin(site.y*3.3-site.x*1.4)*.74;
    float land=smoothstep(.52,.77,shelf);
    local=mix(local,mix(vec3(.18,.37,.35),vec3(.048,.09,.17),night),land*.64);
    local+=key*.13*exp(min(0.,limb)*11.);
  }
  vec3 planet=mix(space,local,ground)+key*atmosphere*(.49+.2*cityWeather.x);
  planet+=key*.31*exp(-abs(limb)*112.);
  return mix(city,planet,orbit);
}

// Intersect a bank above the towers. March only the visible part of its
// thickness, so the player can rise through it and see the lit upper deck.
vec3 cloudDeck(vec3 city,vec3 dir,float reach){
  vec3 eye=world[3].xyz;
  float aerial=smoothstep(425.,536.,eye.y);
  if(eye.y>705.)aerial*=1.-orbitalGain(eye.y)*smoothstep(-.054,.019,dir.y+horizonDrop(eye.y));
  if(aerial<.001||reach<5.)return city;
  float up=abs(dir.y)<.0001?(dir.y<0.?-.0001:.0001):dir.y;
  vec2 interval=(vec2(550.,711.)-eye.y)/up;
  float start=max(0.,min(interval.x,interval.y));
  float end=min(min(reach,2500.),max(interval.x,interval.y));
  if(end<=start)return city;
  #ifdef SHORT_TRACE
    const int steps=4;
  #else
    const int steps=7;
  #endif
  float stride=(end-start)/float(steps);
  vec3 clouds=vec3(0.);
  float pass=1.;
  vec3 top=mix(mix(vec3(1.09,.75,.62),vec3(.92,.97,1.12),cityWeather.x),vec3(.40,.50,.78),night);
  vec3 base=mix(vec3(.26,.19,.39),vec3(.39,.50,.68),cityWeather.x);
  for(int i=0;i<steps;i++){
    vec3 p=eye+dir*(start+(float(i)+.5)*stride);
    float h=(p.y-550.)/161.;
    vec2 uv=(p.xz+vec2(2.1,-1.4)*time*cityWeather.w)*.0038+h*vec2(.23,.14);
    float bank=.69*powerNoise(uv)+.31*powerNoise(3.3*uv);
    #ifndef SHORT_TRACE
    bank=.89*bank+.11*powerNoise(8.8*uv);
    #endif
    float shape=smoothstep(.0,.21,h)*(1.-smoothstep(.72,1.,h));
    float d=smoothstep(.44,.66,bank)*shape;
    float opacity=1.-exp(-.031*d*min(stride,115.));
    vec3 tint=mix(base,top,smoothstep(.27,.88,h))*(.76+.28*bank);
    clouds+=pass*opacity*tint;
    pass*=1.-opacity;
  }
  return mix(city,clouds+city*pass,aerial*(1.-actorMask)*.87);
}

vec3 powerExposure(vec3 c,vec2 uv,float z,float grain,float dots,float edge,float fold){
  float activity=dot(powerWeather,vec4(1.))+powerFrame.x+powerFrame.y+powerFrame.w+powerLens.w*powerLens.w+cityWeather.y+cityWeather.z;
  if(activity<.003&&world[3].y<425.)return c;
  vec3 q=(invProj*vec4(uv*2.-1.,0.,1.)).xyz;
  vec3 dir=normalize(mat3(world)*q);
  vec3 worldPoint=(world*vec4(q*z,1.)).xyz;
  float reachM=z*length(q);
  c=streetFog(c,world[3].xyz,dir,reachM);
  c=orbitalSky(c,world[3].xyz,dir,reachM);
  c=cloudDeck(c,dir,reachM);
  c=storm(c,uv,dir,worldPoint,z,grain);
  c=cosmic(c,uv,worldPoint,z,edge,fold,grain);
  vec2 d=(uv-.5)*powerAspect();
  float radius=length(d), t=powerFrame.z;
  float margin=smoothstep(.20,.65,radius)*(1.-actorMask);
  if(powerFrame.x>.003){
    // Registration slips in horizontal strips, with lab-style light ticks.
    float strip=floor(uv.y*27.);
    float cue=hash(vec2(strip,floor(t*8.)));
    float gap=(cue-.5)*.034*powerFrame.x;
    vec3 ratchet=texture2D(film,uv+vec2(gap,0.)).rgb;
    float stride=sin(uv.y*136.+t*19.)*.50+.50;
    float steel=smoothstep(.12,.92,gray(c));
    vec3 ink=mix(vec3(.089,.05,.24),vec3(.79,.43,1.24),steel);
    ink+=vec3(.58,.39,.17)*smoothstep(.58,.98,steel);
    c=mix(c,c*.44+ink*.51,powerFrame.x*(.76-.48*actorMask));
    c+=powerFrame.x*(c-ratchet)*margin*.38;
    c+=powerFrame.x*margin*vec3(.52,.32,.97)*(.13*stride+.22*powerLine(fract(10.*uv.y+t*.39)-.5,.018,.024))*(.86+.42*dots);
  }
  if(powerFrame.y>.003){
    float diagonal=dot(d,vec2(.7,.57))+.087*sin(d.y*14.);
    float frameBand=powerLine(fract(diagonal*5.1-t*.57)-.5,.009,.030);
    vec3 jade=vec3(.11,.88,.62), gold=vec3(1.33,.76,.29);
    float fracture=smoothstep(.1,.82,abs(fold));
    c+=powerFrame.y*(jade*(.16*frameBand*margin+fracture*.08)+gold*.16*edge*(1.-actorMask));
  }
  if(powerWeather.w>.003){
    float hot=smoothstep(22.,370.,z)*powerWeather.w;
    float curve=d.y+.29*d.x*d.x-.32;
    float wave=powerLine(curve+.11*sin(t*2.4),.005,.061);
    float reach=smoothstep(.12,.46,radius);
    c=mix(c,c*vec3(.82,.88,1.17)+vec3(.027,.034,.085),hot*.52);
    c+=powerWeather.w*reach*vec3(.62,.86,1.27)*(wave*.26+.041)*(.6+.4*grain);
  }
  if(powerFrame.w>.003){
    float front=radius-(1.-powerFrame.w)*.88+.016*sin(d.x*41.+d.y*18.);
    float blow=powerLine(front,.005,.031)*powerFrame.w;
    c+=vec3(1.36,.74,.27)*blow*(1.-actorMask)*(.65+.35*grain);
  }
  return foldExposure(c,uv,grain);
}
