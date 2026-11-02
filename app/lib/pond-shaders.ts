export const pondVertex = `#version 300 es
in vec2 position;
in vec2 uv;
out vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position, 0.0, 1.0); }
`;

export const pondSurface = `#version 300 es
precision highp float;
uniform sampler2D tState, tText, tFish;
uniform vec2 uTexel, uCell, uSize, uFishOpacity;
uniform vec4 uWaveA, uWaveB, uFish[2];
uniform vec3 uLight;
uniform float uTime, uDepth, uIOR, uContrast, uCaustics, uLightSpread, uRefractionAmount, uGloss;
uniform float uTextMode, uTextShadow, uFishShadow, uScroll;
in vec2 vUv;
out vec4 fragColor;

vec2 stateUV(vec2 point) { return vec2(0.25)+point*250.0/uSize+uTexel*0.5; }
vec3 field(vec2 point) {
  vec2 uv = stateUV(point);
  float h = texture(tState, uv).r;
  vec2 gradient = vec2(
    (texture(tState, uv+vec2(uTexel.x,0)).r-texture(tState,uv-vec2(uTexel.x,0)).r)/(2.0*uCell.x),
    (texture(tState, uv+vec2(0,uTexel.y)).r-texture(tState,uv-vec2(0,uTexel.y)).r)/(2.0*uCell.y));
  float pa = dot(uWaveA.xy,point)-uWaveA.z*uTime;
  float pb = dot(uWaveB.xy,point)-uWaveB.z*uTime;
  h += uWaveA.w*cos(pa)+uWaveB.w*cos(pb);
  gradient -= uWaveA.w*uWaveA.xy*sin(pa)+uWaveB.w*uWaveB.xy*sin(pb);
  return vec3(h,gradient);
}
vec2 rayOffset(vec3 ray,float distance) { return distance*ray.xy/max(0.15,-ray.z); }
vec2 opticalOffset(vec3 ray,float distance) {
  // Art-directed screen-space perturbance, as used in web ripple renderers.
  // The direction still follows Snell's law; the 12 px soft limit prevents
  // letterforms from tearing during unusually fast pointer movement.
  vec2 offset=rayOffset(ray,distance)*uRefractionAmount;
  float size=length(offset)*500.0;
  return offset*(12.0*tanh(size/12.0)/max(size,0.00001));
}
vec2 shadowSource(vec2 bed,float distance) {
  vec2 q=bed-rayOffset(refract(uLight,vec3(0,0,1),1.0/uIOR),distance);
  // Invert the refracted light footprint. The same height field governs
  // mouse wakes, light focusing, object refraction and projected shadows.
  for(int i=0;i<2;i++) {
    vec3 f=field(q);
    vec3 ray=refract(uLight,normalize(vec3(-f.yz,1.0)),1.0/uIOR);
    q=bed-rayOffset(ray,max(distance+f.x,0.001));
  }
  return q;
}
vec4 textInkAt(vec2 point) {
  vec2 uv=(point*500.0+vec2(0,uScroll+uSize.y*0.5))/vec2(uSize.x,uSize.y*2.0);
  if(any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1)))) return vec4(0);
  return texture(tText,uv);
}
float textAt(vec2 point) { return textInkAt(point).a; }
vec4 fishAt(vec2 point,int index,float row) {
  vec4 fish=uFish[index];
  vec2 d=(point*500.0-fish.xy)/max(fish.w,0.1);
  float c=cos(fish.z),s=sin(fish.z);
  vec2 local=vec2(c*d.x+s*d.y,-s*d.x+c*d.y);
  if(abs(local.x)>60.0||abs(local.y)>30.0) return vec4(0);
  vec2 uv=vec2((float(index)*128.0+64.0+local.x)/256.0,(row*64.0+32.0+local.y)/128.0);
  return texture(tFish,uv);
}
float textShadow(vec2 source,float radius) {
  return textAt(source)*0.4 + 0.15*(textAt(source+vec2(radius,0))+textAt(source-vec2(radius,0))
    +textAt(source+vec2(0,radius))+textAt(source-vec2(0,radius)));
}
float fishShadow(vec2 source,int i,float radius) {
  return fishAt(source,i,1.0).a*0.4+0.15*(fishAt(source+vec2(radius,0),i,1.0).a
    +fishAt(source-vec2(radius,0),i,1.0).a+fishAt(source+vec2(0,radius),i,1.0).a+fishAt(source-vec2(0,radius),i,1.0).a);
}
vec4 over(vec4 background,vec3 colour,float alpha) {
  return vec4(colour*alpha+background.rgb*(1.0-alpha),alpha+background.a*(1.0-alpha));
}
float det2(vec2 a,vec2 b) { return a.x*b.y-a.y*b.x; }
void main() {
  vec2 point=vec2(vUv.x,1.0-vUv.y)*uSize/500.0;
  vec3 surfaceField=field(point);
  vec3 normal=normalize(vec3(-surfaceField.yz,1.0));
  vec3 viewRay=refract(vec3(0,0,-1),normal,1.0/uIOR);
  vec2 bed=point+opticalOffset(viewRay,max(uDepth+surfaceField.x,0.001));
  vec2 lightSurface=shadowSource(bed,uDepth);
  vec3 lightField=field(lightSurface);
  vec3 ray=refract(uLight,normalize(vec3(-lightField.yz,1.0)),1.0/uIOR);
  vec2 footprint=lightSurface+rayOffset(ray,max(uDepth+lightField.x,0.001));
  // Conservation of ray energy: concentration = source area / bed area.
  float original=abs(det2(dFdx(lightSurface),dFdy(lightSurface)));
  float projected=abs(det2(dFdx(footprint),dFdy(footprint)));
  float focus=clamp(original/max(projected,original*0.25+1e-12),0.35,3.0);
  // Preserve small physical lighting variations (unit slope at zero), then
  // smoothly cap strong focusing at 4.5% contrast on the white portfolio.
  // Multiplying an already tiny variation by the cap made water invisible.
  float shade=0.045*tanh(max(1.0-focus,0.0)*uCaustics*uContrast/0.045);
  vec4 colour=vec4(vec3(0.12,0.14,0.13)*shade,shade);
  float transmission=exp(-0.35*uDepth/max(0.2,-ray.z));
  // Draw the bed ink first, below shadows, swimming fish and the surface.
  // Sampling the refracted bed point makes the letters move with the water.
  if(uTextMode>1.5) {
    vec4 ink=textInkAt(bed);
    vec3 inkColour=max(ink.rgb,vec3(0.025))*clamp(focus,0.65,1.4);
    inkColour=mix(vec3(0.2),inkColour,transmission);
    colour=over(colour,inkColour,ink.a);
  }
  float penumbra=uDepth*tan(uLightSpread)/uIOR;
  if(uTextMode>0.5&&uTextMode<1.5) {
    colour=over(colour,vec3(0.12,0.15,0.13),textShadow(lightSurface,penumbra)*uTextShadow*transmission);
  }
  float gap=uDepth*0.55;
  vec2 fishSource=shadowSource(bed,gap);
  for(int i=0;i<2;i++) {
    float opacity=i==0?uFishOpacity.x:uFishOpacity.y;
    float shadow=fishShadow(fishSource,i,gap*tan(uLightSpread)/uIOR)*opacity*uFishShadow;
    colour=over(colour,vec3(0.12,0.15,0.13),shadow*transmission);
  }
  vec2 fishPlane=point+opticalOffset(viewRay,max(uDepth*0.45+surfaceField.x,0.001));
  for(int i=0;i<2;i++) {
    float opacity=i==0?uFishOpacity.x:uFishOpacity.y;
    vec4 fish=fishAt(fishPlane,i,0.0);
    colour=over(colour,mix(fish.rgb,vec3(1.0),0.025),fish.a*opacity);
  }
  // The air/water interface is the final layer. Schlick's Fresnel term
  // reflects the white environment over everything beneath the surface.
  float f0=pow((uIOR-1.0)/(uIOR+1.0),2.0);
  float reflection=f0+(1.0-f0)*pow(1.0-clamp(normal.z,0.0,1.0),5.0);
  // A broad area-light lobe moves with the surface normal. It washes over
  // submerged ink and fish, giving the white page a visible optical surface
  // without drawing contour lines around every interfering wave.
  vec3 halfway=normalize(vec3(0,0,1)-uLight);
  float power=2.0/(0.014+pow(tan(uLightSpread),2.0));
  float glint=pow(max(dot(normal,halfway),0.0),power)*uGloss*0.24;
  colour=over(colour,vec3(1.0),clamp(reflection+glint,0.0,0.35));
  fragColor=colour;
}
`;
