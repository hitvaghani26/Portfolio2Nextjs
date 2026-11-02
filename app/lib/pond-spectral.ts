// GPU Fourier-series evolution. Each mode is a forced damped oscillator with
// the finite-depth gravity-capillary dispersion relation, rather than the
// nondispersive shallow-water limit. RG = complex eta; BA = complex eta_t.
export const spectralEvolution = `#version 300 es
precision highp float;
uniform sampler2D tModes;
uniform vec2 uResolution, uDomain;
uniform float uDt, uDepth, uDamping;
uniform vec4 uSources[3], uMotion[3];
out vec4 fragColor;
const float PI=3.141592653589793;
void main() {
  ivec2 index=ivec2(gl_FragCoord.xy);
  ivec2 n=ivec2(uResolution);
  if((index.x==0&&index.y==0)||index.x==n.x/2||index.y==n.y/2) { fragColor=vec4(0); return; }
  vec2 signedIndex=vec2(index.x<n.x/2?index.x:index.x-n.x,index.y<n.y/2?index.y:index.y-n.y);
  vec2 k=2.0*PI*signedIndex/uDomain;
  float magnitude=length(k), k2=dot(k,k);
  float tension=0.0728/1000.0;
  float omega2=(9.81*magnitude+tension*magnitude*k2)*tanh(magnitude*uDepth);
  vec2 pressure=vec2(0);
  for(int i=0;i<3;i++) {
    vec4 source=uSources[i], motion=uMotion[i];
    float speed=length(motion.xy);
    if(source.w<=0.0||speed<0.005) continue;
    vec2 direction=motion.xy/speed;
    float a=source.z*1.6,b=source.z;
    float ka=dot(k,direction)*a, kb=dot(k,vec2(-direction.y,direction.x))*b;
    float spectrum=exp(-0.5*(ka*ka+kb*kb))*2.0*PI*a*b/(uDomain.x*uDomain.y);
    // Pressure has already been smoothly energy-limited on the CPU.
    float amplitude=source.w;
    // Exact average of a Gaussian translated along this frame's segment.
    // sinc removes frame-rate-dependent gaps in a fast cursor wake.
    vec2 middle=(source.xy+motion.zw)*0.5;
    float travel=dot(k,source.xy-motion.zw)*0.5;
    float sinc=abs(travel)<0.0001?1.0-travel*travel/6.0:sin(travel)/travel;
    float phase=dot(k,middle);
    pressure+=amplitude*spectrum*sinc*vec2(cos(phase),-sin(phase));
  }
  vec4 state=texelFetch(tModes,index,0);
  vec2 equilibrium=-pressure/(9.81+tension*k2);
  vec2 displacement=state.xy-equilibrium;
  float beta2=omega2-uDamping*uDamping;
  float beta=sqrt(abs(beta2));
  float c, s;
  if(beta<0.00001) { c=1.0; s=uDt; }
  else if(beta2>=0.0) { c=cos(beta*uDt); s=sin(beta*uDt)/beta; }
  else { c=cosh(beta*uDt); s=sinh(beta*uDt)/beta; }
  float decay=exp(-uDamping*uDt);
  vec2 eta=equilibrium+decay*(displacement*c+(state.zw+uDamping*displacement)*s);
  vec2 velocity=decay*(state.zw*c-(omega2*displacement+uDamping*state.zw)*s);
  fragColor=vec4(eta,velocity);
}
`;

// Inverse Cooley-Tukey FFT with bit-reversed input on the first stage of
// each axis. Fourier coefficients already include 1/domainArea, so the
// inverse sums are intentionally not divided by N.
export const spectralInverse = `#version 300 es
precision highp float;
uniform sampler2D tInput;
uniform ivec2 uResolution;
uniform int uSpan, uAxis, uFirst;
out vec4 fragColor;
int reversed(int index,int length) {
  int result=0;
  for(int bit=0;bit<10;bit++) { if((1<<bit)>=length) break; result=(result<<1)|(index&1); index=index>>1; }
  return result;
}
void main() {
  ivec2 point=ivec2(gl_FragCoord.xy);
  int coordinate=uAxis==0?point.x:point.y;
  int length=uAxis==0?uResolution.x:uResolution.y;
  int halfSpan=uSpan/2;
  int offset=coordinate%halfSpan;
  int base=(coordinate/uSpan)*uSpan;
  int ia=base+offset,ib=ia+halfSpan;
  if(uFirst==1) { ia=reversed(ia,length); ib=reversed(ib,length); }
  ivec2 pa=uAxis==0?ivec2(ia,point.y):ivec2(point.x,ia);
  ivec2 pb=uAxis==0?ivec2(ib,point.y):ivec2(point.x,ib);
  vec2 a=texelFetch(tInput,pa,0).xy,b=texelFetch(tInput,pb,0).xy;
  float theta=6.283185307179586*float(offset)/float(uSpan);
  vec2 product=vec2(b.x*cos(theta)-b.y*sin(theta),b.x*sin(theta)+b.y*cos(theta));
  vec2 result=coordinate%uSpan<halfSpan?a+product:a-product;
  fragColor=vec4(result,0,1);
}
`;
