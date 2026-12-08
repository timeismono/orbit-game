(()=>{var Qd=0,Kc=1,ef=2;var mo=1,Va=2,fr=3,ni=0,Qt=1,sn=2,Ms=0,pr=1,Zc=2,$c=3,jc=4,tf=5;var bs=100,nf=101,sf=102,rf=103,of=104,af=200,lf=201,cf=202,hf=203,Jc=204,Qc=205,uf=206,df=207,ff=208,pf=209,mf=210,gf=211,xf=212,_f=213,yf=214,xa=0,_a=1,ya=2,Zs=3,va=4,Sa=5,Ma=6,ba=7,go=0,vf=1,Sf=2,ii=0,eh=1,th=2,nh=3,xo=4,ih=5,sh=6,rh=7,zc="attached",Mf="detached",oh=300,Ts=301,mr=302,Wa=303,Xa=304,fn=1e3,Tn=1001,$s=1002,bt=1003,qa=1004;var Es=1005;var It=1006,gr=1007;var An=1008;var rn=1009,ah=1010,lh=1011,xr=1012,Ya=1013,Wn=1014,xn=1015,Xn=1016,Ka=1017,Za=1018,As=1020,ch=35902,hh=35899,uh=1021,dh=1022,wn=1023,vi=1026,Pi=1027,$a=1028,ja=1029,Ki=1030,Ja=1031;var Qa=1033,_o=33776,yo=33777,vo=33778,So=33779,el=35840,tl=35841,nl=35842,il=35843,sl=36196,rl=37492,ol=37496,al=37488,ll=37489,Mo=37490,cl=37491,hl=37808,ul=37809,dl=37810,fl=37811,pl=37812,ml=37813,gl=37814,xl=37815,_l=37816,yl=37817,vl=37818,Sl=37819,Ml=37820,bl=37821,Tl=36492,El=36494,Al=36495,wl=36283,Rl=36284,bo=36285,Cl=36286,Il=2200,Pl=2201,bf=2202,us=2300,ds=2301,ma=2302,Bc=2303,ls=2400,cs=2401,Br=2402,Ll=2500,Tf=2501,fh=0,To=1,_r=2,Ef=3200;var yr=0,Af=1,Rn="",ft="srgb",jt="srgb-linear",kr="linear",nt="srgb";var ga=7680;var wf=519,Rf=512,Cf=513,If=514,ph=515,Pf=516,Lf=517,mh=518,gh=519,xh=35044;var _h="300 es",En=2e3,js=2001;function Lm(s){for(let e=s.length-1;e>=0;--e)if(s[e]>=65535)return!0;return!1}function Nm(s){return ArrayBuffer.isView(s)&&!(s instanceof DataView)}function Js(s){return document.createElementNS("http://www.w3.org/1999/xhtml",s)}function Nf(){let s=Js("canvas");return s.style.display="block",s}var ud={},Qs=null;function Hr(...s){let e="THREE."+s.shift();Qs?Qs("log",e,...s):console.log(e,...s)}function Df(s){let e=s[0];if(typeof e=="string"&&e.startsWith("TSL:")){let t=s[1];t&&t.isStackTrace?s[0]+=" "+t.getLocation():s[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return s}function Ce(...s){s=Df(s);let e="THREE."+s.shift();if(Qs)Qs("warn",e,...s);else{let t=s[0];t&&t.isStackTrace?console.warn(t.getError(e)):console.warn(e,...s)}}function De(...s){s=Df(s);let e="THREE."+s.shift();if(Qs)Qs("error",e,...s);else{let t=s[0];t&&t.isStackTrace?console.error(t.getError(e)):console.error(e,...s)}}function hs(...s){let e=s.join(" ");e in ud||(ud[e]=!0,Ce(...s))}function Of(s,e,t){return new Promise(function(n,i){function r(){switch(s.clientWaitSync(e,s.SYNC_FLUSH_COMMANDS_BIT,0)){case s.WAIT_FAILED:i();break;case s.TIMEOUT_EXPIRED:setTimeout(r,t);break;default:n()}}setTimeout(r,t)})}var Uf={[xa]:xa,[ya]:Ma,[va]:va,[Zs]:Sa,[_a]:_a,[Ma]:ya,[ba]:ba,[Sa]:Zs},Gn=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[e]===void 0&&(n[e]=[]),n[e].indexOf(t)===-1&&n[e].push(t)}hasEventListener(e,t){let n=this._listeners;return n===void 0?!1:n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){let n=this._listeners;if(n===void 0)return;let i=n[e];if(i!==void 0){let r=i.indexOf(t);r!==-1&&i.splice(r,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let n=t[e.type];if(n!==void 0){e.target=this;let i=n.slice(0);for(let r=0,o=i.length;r<o;r++)i[r].call(this,e);e.target=null}}},Xt=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],dd=1234567,Ys=Math.PI/180,fs=180/Math.PI;function si(){let s=Math.random()*4294967295|0,e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(Xt[s&255]+Xt[s>>8&255]+Xt[s>>16&255]+Xt[s>>24&255]+"-"+Xt[e&255]+Xt[e>>8&255]+"-"+Xt[e>>16&15|64]+Xt[e>>24&255]+"-"+Xt[t&63|128]+Xt[t>>8&255]+"-"+Xt[t>>16&255]+Xt[t>>24&255]+Xt[n&255]+Xt[n>>8&255]+Xt[n>>16&255]+Xt[n>>24&255]).toLowerCase()}function je(s,e,t){return Math.max(e,Math.min(t,s))}function yh(s,e){return(s%e+e)%e}function Dm(s,e,t,n,i){return n+(s-e)*(i-n)/(t-e)}function Om(s,e,t){return s!==e?(t-s)/(e-s):0}function zr(s,e,t){return(1-t)*s+t*e}function Um(s,e,t,n){return zr(s,e,1-Math.exp(-t*n))}function Fm(s,e=1){return e-Math.abs(yh(s,e*2)-e)}function zm(s,e,t){return s<=e?0:s>=t?1:(s=(s-e)/(t-e),s*s*(3-2*s))}function Bm(s,e,t){return s<=e?0:s>=t?1:(s=(s-e)/(t-e),s*s*s*(s*(s*6-15)+10))}function km(s,e){return s+Math.floor(Math.random()*(e-s+1))}function Hm(s,e){return s+Math.random()*(e-s)}function Gm(s){return s*(.5-Math.random())}function Vm(s){s!==void 0&&(dd=s);let e=dd+=1831565813;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}function Wm(s){return s*Ys}function Xm(s){return s*fs}function qm(s){return s>0&&Number.isInteger(s)&&2**Math.round(Math.log2(s))===s}function Ym(s){return Math.pow(2,Math.ceil(Math.log(s)/Math.LN2))}function vh(s){return Math.pow(2,Math.floor(Math.log(s)/Math.LN2))}function Km(s,e,t,n,i){let r=Math.cos,o=Math.sin,a=r(t/2),l=o(t/2),c=r((e+n)/2),h=o((e+n)/2),u=r((e-n)/2),d=o((e-n)/2),f=r((n-e)/2),p=o((n-e)/2);switch(i){case"XYX":s.set(a*h,l*u,l*d,a*c);break;case"YZY":s.set(l*d,a*h,l*u,a*c);break;case"ZXZ":s.set(l*u,l*d,a*h,a*c);break;case"XZX":s.set(a*h,l*p,l*f,a*c);break;case"YXY":s.set(l*f,a*h,l*p,a*c);break;case"ZYZ":s.set(l*p,l*f,a*h,a*c);break;default:Ce("MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+i)}}function Nl(s){switch(s.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function Sh(s,e){if(e.constructor===Float32Array)return s;let t=Nl(e);if(t===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(s/t,-1)}function Mh(s,e){if(e.constructor===Float32Array)return s;let t=Nl(e);if(t===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(s*t)}var kt={DEG2RAD:Ys,RAD2DEG:fs,generateUUID:si,clamp:je,euclideanModulo:yh,mapLinear:Dm,inverseLerp:Om,lerp:zr,damp:Um,pingpong:Fm,smoothstep:zm,smootherstep:Bm,randInt:km,randFloat:Hm,randFloatSpread:Gm,seededRandom:Vm,degToRad:Wm,radToDeg:Xm,isPowerOfTwo:qm,ceilPowerOfTwo:Ym,floorPowerOfTwo:vh,setQuaternionFromProperEuler:Km,normalize:Mh,denormalize:Sh},wh=class wh{constructor(e=0,t=0){this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("THREE.Vector2: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,n=this.y,i=e.elements;return this.x=i[0]*t+i[3]*n+i[6],this.y=i[1]*t+i[4]*n+i[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=je(this.x,e.x,t.x),this.y=je(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=je(this.x,e,t),this.y=je(this.y,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(je(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(je(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let n=Math.cos(t),i=Math.sin(t),r=this.x-e.x,o=this.y-e.y;return this.x=r*n-o*i+e.x,this.y=r*i+o*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}};wh.prototype.isVector2=!0;var Le=wh,Ct=class{constructor(e=0,t=0,n=0,i=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=i}static slerpFlat(e,t,n,i,r,o,a){let l=n[i+0],c=n[i+1],h=n[i+2],u=n[i+3],d=r[o+0],f=r[o+1],p=r[o+2],_=r[o+3];if(u!==_||l!==d||c!==f||h!==p){let m=l*d+c*f+h*p+u*_;m<0&&(d=-d,f=-f,p=-p,_=-_,m=-m);let g=1-a;if(m<.9995){let y=Math.acos(m),A=Math.sin(y);g=Math.sin(g*y)/A,a=Math.sin(a*y)/A,l=l*g+d*a,c=c*g+f*a,h=h*g+p*a,u=u*g+_*a}else{l=l*g+d*a,c=c*g+f*a,h=h*g+p*a,u=u*g+_*a;let y=1/Math.sqrt(l*l+c*c+h*h+u*u);l*=y,c*=y,h*=y,u*=y}}e[t]=l,e[t+1]=c,e[t+2]=h,e[t+3]=u}static multiplyQuaternionsFlat(e,t,n,i,r,o){let a=n[i],l=n[i+1],c=n[i+2],h=n[i+3],u=r[o],d=r[o+1],f=r[o+2],p=r[o+3];return e[t]=a*p+h*u+l*f-c*d,e[t+1]=l*p+h*d+c*u-a*f,e[t+2]=c*p+h*f+a*d-l*u,e[t+3]=h*p-a*u-l*d-c*f,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,i){return this._x=e,this._y=t,this._z=n,this._w=i,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let n=e._x,i=e._y,r=e._z,o=e._order,a=Math.cos,l=Math.sin,c=a(n/2),h=a(i/2),u=a(r/2),d=l(n/2),f=l(i/2),p=l(r/2);switch(o){case"XYZ":this._x=d*h*u+c*f*p,this._y=c*f*u-d*h*p,this._z=c*h*p+d*f*u,this._w=c*h*u-d*f*p;break;case"YXZ":this._x=d*h*u+c*f*p,this._y=c*f*u-d*h*p,this._z=c*h*p-d*f*u,this._w=c*h*u+d*f*p;break;case"ZXY":this._x=d*h*u-c*f*p,this._y=c*f*u+d*h*p,this._z=c*h*p+d*f*u,this._w=c*h*u-d*f*p;break;case"ZYX":this._x=d*h*u-c*f*p,this._y=c*f*u+d*h*p,this._z=c*h*p-d*f*u,this._w=c*h*u+d*f*p;break;case"YZX":this._x=d*h*u+c*f*p,this._y=c*f*u+d*h*p,this._z=c*h*p-d*f*u,this._w=c*h*u-d*f*p;break;case"XZY":this._x=d*h*u-c*f*p,this._y=c*f*u-d*h*p,this._z=c*h*p+d*f*u,this._w=c*h*u+d*f*p;break;default:Ce("Quaternion: .setFromEuler() encountered an unknown order: "+o)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let n=t/2,i=Math.sin(n);return this._x=e.x*i,this._y=e.y*i,this._z=e.z*i,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,n=t[0],i=t[4],r=t[8],o=t[1],a=t[5],l=t[9],c=t[2],h=t[6],u=t[10],d=n+a+u;if(d>0){let f=.5/Math.sqrt(d+1);this._w=.25/f,this._x=(h-l)*f,this._y=(r-c)*f,this._z=(o-i)*f}else if(n>a&&n>u){let f=2*Math.sqrt(1+n-a-u);this._w=(h-l)/f,this._x=.25*f,this._y=(i+o)/f,this._z=(r+c)/f}else if(a>u){let f=2*Math.sqrt(1+a-n-u);this._w=(r-c)/f,this._x=(i+o)/f,this._y=.25*f,this._z=(l+h)/f}else{let f=2*Math.sqrt(1+u-n-a);this._w=(o-i)/f,this._x=(r+c)/f,this._y=(l+h)/f,this._z=.25*f}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;return n<1e-8?(n=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=n):(this._x=0,this._y=-e.z,this._z=e.y,this._w=n)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=n),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(je(this.dot(e),-1,1)))}rotateTowards(e,t){let n=this.angleTo(e);if(n===0)return this;let i=Math.min(1,t/n);return this.slerp(e,i),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let n=e._x,i=e._y,r=e._z,o=e._w,a=t._x,l=t._y,c=t._z,h=t._w;return this._x=n*h+o*a+i*c-r*l,this._y=i*h+o*l+r*a-n*c,this._z=r*h+o*c+n*l-i*a,this._w=o*h-n*a-i*l-r*c,this._onChangeCallback(),this}slerp(e,t){let n=e._x,i=e._y,r=e._z,o=e._w,a=this.dot(e);a<0&&(n=-n,i=-i,r=-r,o=-o,a=-a);let l=1-t;if(a<.9995){let c=Math.acos(a),h=Math.sin(c);l=Math.sin(l*c)/h,t=Math.sin(t*c)/h,this._x=this._x*l+n*t,this._y=this._y*l+i*t,this._z=this._z*l+r*t,this._w=this._w*l+o*t,this._onChangeCallback()}else this._x=this._x*l+n*t,this._y=this._y*l+i*t,this._z=this._z*l+r*t,this._w=this._w*l+o*t,this.normalize();return this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),i=Math.sqrt(1-n),r=Math.sqrt(n);return this.set(i*Math.sin(e),i*Math.cos(e),r*Math.sin(t),r*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},Rh=class Rh{constructor(e=0,t=0,n=0){this.x=e,this.y=t,this.z=n}set(e,t,n){return n===void 0&&(n=this.z),this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("THREE.Vector3: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(fd.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(fd.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,n=this.y,i=this.z,r=e.elements;return this.x=r[0]*t+r[3]*n+r[6]*i,this.y=r[1]*t+r[4]*n+r[7]*i,this.z=r[2]*t+r[5]*n+r[8]*i,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,n=this.y,i=this.z,r=e.elements,o=1/(r[3]*t+r[7]*n+r[11]*i+r[15]);return this.x=(r[0]*t+r[4]*n+r[8]*i+r[12])*o,this.y=(r[1]*t+r[5]*n+r[9]*i+r[13])*o,this.z=(r[2]*t+r[6]*n+r[10]*i+r[14])*o,this}applyQuaternion(e){let t=this.x,n=this.y,i=this.z,r=e.x,o=e.y,a=e.z,l=e.w,c=2*(o*i-a*n),h=2*(a*t-r*i),u=2*(r*n-o*t);return this.x=t+l*c+o*u-a*h,this.y=n+l*h+a*c-r*u,this.z=i+l*u+r*h-o*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,n=this.y,i=this.z,r=e.elements;return this.x=r[0]*t+r[4]*n+r[8]*i,this.y=r[1]*t+r[5]*n+r[9]*i,this.z=r[2]*t+r[6]*n+r[10]*i,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=je(this.x,e.x,t.x),this.y=je(this.y,e.y,t.y),this.z=je(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=je(this.x,e,t),this.y=je(this.y,e,t),this.z=je(this.z,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(je(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let n=e.x,i=e.y,r=e.z,o=t.x,a=t.y,l=t.z;return this.x=i*l-r*a,this.y=r*o-n*l,this.z=n*a-i*o,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return fc.copy(this).projectOnVector(e),this.sub(fc)}reflect(e){return this.sub(fc.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(je(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y,i=this.z-e.z;return t*t+n*n+i*i}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){let i=Math.sin(t)*e;return this.x=i*Math.sin(n),this.y=Math.cos(t)*e,this.z=i*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),i=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=i,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}};Rh.prototype.isVector3=!0;var F=Rh,fc=new F,fd=new Ct,Ch=class Ch{constructor(e,t,n,i,r,o,a,l,c){this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,n,i,r,o,a,l,c)}set(e,t,n,i,r,o,a,l,c){let h=this.elements;return h[0]=e,h[1]=i,h[2]=a,h[3]=t,h[4]=r,h[5]=l,h[6]=n,h[7]=o,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,i=t.elements,r=this.elements,o=n[0],a=n[3],l=n[6],c=n[1],h=n[4],u=n[7],d=n[2],f=n[5],p=n[8],_=i[0],m=i[3],g=i[6],y=i[1],A=i[4],v=i[7],b=i[2],E=i[5],x=i[8];return r[0]=o*_+a*y+l*b,r[3]=o*m+a*A+l*E,r[6]=o*g+a*v+l*x,r[1]=c*_+h*y+u*b,r[4]=c*m+h*A+u*E,r[7]=c*g+h*v+u*x,r[2]=d*_+f*y+p*b,r[5]=d*m+f*A+p*E,r[8]=d*g+f*v+p*x,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[1],i=e[2],r=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8];return t*o*h-t*a*c-n*r*h+n*a*l+i*r*c-i*o*l}invert(){let e=this.elements,t=e[0],n=e[1],i=e[2],r=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8],u=h*o-a*c,d=a*l-h*r,f=c*r-o*l,p=t*u+n*d+i*f;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);let _=1/p;return e[0]=u*_,e[1]=(i*c-h*n)*_,e[2]=(a*n-i*o)*_,e[3]=d*_,e[4]=(h*t-i*l)*_,e[5]=(i*r-a*t)*_,e[6]=f*_,e[7]=(n*l-c*t)*_,e[8]=(o*t-n*r)*_,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,i,r,o,a){let l=Math.cos(r),c=Math.sin(r);return this.set(n*l,n*c,-n*(l*o+c*a)+o+e,-i*c,i*l,-i*(-c*o+l*a)+a+t,0,0,1),this}scale(e,t){return hs("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(pc.makeScale(e,t)),this}rotate(e){return hs("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(pc.makeRotation(-e)),this}translate(e,t){return hs("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(pc.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,n=e.elements;for(let i=0;i<9;i++)if(t[i]!==n[i])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}};Ch.prototype.isMatrix3=!0;var Ue=Ch,pc=new Ue,pd=new Ue().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),md=new Ue().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Zm(){let s={enabled:!0,workingColorSpace:jt,spaces:{},convert:function(i,r,o){return this.enabled===!1||r===o||!r||!o||(this.spaces[r].transfer===nt&&(i.r=yi(i.r),i.g=yi(i.g),i.b=yi(i.b)),this.spaces[r].primaries!==this.spaces[o].primaries&&(i.applyMatrix3(this.spaces[r].toXYZ),i.applyMatrix3(this.spaces[o].fromXYZ)),this.spaces[o].transfer===nt&&(i.r=Ks(i.r),i.g=Ks(i.g),i.b=Ks(i.b))),i},workingToColorSpace:function(i,r){return this.convert(i,this.workingColorSpace,r)},colorSpaceToWorking:function(i,r){return this.convert(i,r,this.workingColorSpace)},getPrimaries:function(i){return this.spaces[i].primaries},getTransfer:function(i){return i===Rn?kr:this.spaces[i].transfer},getToneMappingMode:function(i){return this.spaces[i].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(i,r=this.workingColorSpace){return i.fromArray(this.spaces[r].luminanceCoefficients)},define:function(i){Object.assign(this.spaces,i)},_getMatrix:function(i,r,o){return i.copy(this.spaces[o].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(i){return this.spaces[i].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(i=this.workingColorSpace){return this.spaces[i].workingColorSpaceConfig.unpackColorSpace}},e=[.64,.33,.3,.6,.15,.06],t=[.2126,.7152,.0722],n=[.3127,.329];return s.define({[jt]:{primaries:e,whitePoint:n,transfer:kr,toXYZ:pd,fromXYZ:md,luminanceCoefficients:t,workingColorSpaceConfig:{unpackColorSpace:ft},outputColorSpaceConfig:{drawingBufferColorSpace:ft}},[ft]:{primaries:e,whitePoint:n,transfer:nt,toXYZ:pd,fromXYZ:md,luminanceCoefficients:t,outputColorSpaceConfig:{drawingBufferColorSpace:ft}}}),s}var Ze=Zm();function yi(s){return s<.04045?s*.0773993808:Math.pow(s*.9478672986+.0521327014,2.4)}function Ks(s){return s<.0031308?s*12.92:1.055*Math.pow(s,.41666)-.055}var Ns,Ta=class{static getDataURL(e,t="image/png"){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let n;if(e instanceof HTMLCanvasElement)n=e;else{Ns===void 0&&(Ns=Js("canvas")),Ns.width=e.width,Ns.height=e.height;let i=Ns.getContext("2d");e instanceof ImageData?i.putImageData(e,0,0):i.drawImage(e,0,0,e.width,e.height),n=Ns}return n.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let t=Js("canvas");t.width=e.width,t.height=e.height;let n=t.getContext("2d");n.drawImage(e,0,0,e.width,e.height);let i=n.getImageData(0,0,e.width,e.height),r=i.data;for(let o=0;o<r.length;o++)r[o]=yi(r[o]/255)*255;return n.putImageData(i,0,0),t}else if(e.data){let t=e.data.slice(0);for(let n=0;n<t.length;n++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[n]=Math.floor(yi(t[n]/255)*255):t[n]=yi(t[n]);return{data:t,width:e.width,height:e.height}}else return Ce("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}},$m=0,er=class{constructor(e=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:$m++}),this.uuid=si(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<"u"&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):typeof VideoFrame<"u"&&t instanceof VideoFrame?e.set(t.displayWidth,t.displayHeight,0):t!==null?e.set(t.width||0,t.height||0,t.depth||0):e.set(0,0,0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let n={uuid:this.uuid,url:""},i=this.data;if(i!==null){let r;if(Array.isArray(i)){r=[];for(let o=0,a=i.length;o<a;o++)i[o].isDataTexture?r.push(mc(i[o].image)):r.push(mc(i[o]))}else r=mc(i);n.url=r}return t||(e.images[this.uuid]=n),n}};function mc(s){return typeof HTMLImageElement<"u"&&s instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&s instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&s instanceof ImageBitmap?Ta.getDataURL(s):s.data?{data:Array.from(s.data),width:s.width,height:s.height,type:s.data.constructor.name}:(Ce("Texture: Unable to serialize Texture."),{})}var jm=0,gc=new F,Pt=class s extends Gn{constructor(e=s.DEFAULT_IMAGE,t=s.DEFAULT_MAPPING,n=Tn,i=Tn,r=It,o=An,a=wn,l=rn,c=s.DEFAULT_ANISOTROPY,h=Rn){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:jm++}),this.uuid=si(),this.name="",this.source=new er(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=n,this.wrapT=i,this.magFilter=r,this.minFilter=o,this.anisotropy=c,this.format=a,this.internalFormat=null,this.type=l,this.offset=new Le(0,0),this.repeat=new Le(1,1),this.center=new Le(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Ue,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(e&&e.depth&&e.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(gc).x}get height(){return this.source.getSize(gc).y}get depth(){return this.source.getSize(gc).z}get image(){return this.source.data}set image(e){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.normalized=e.normalized,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.mipmapsAutoUpdate=e.mipmapsAutoUpdate,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isPMREMTexture=e.isPMREMTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let n=e[t];if(n===void 0){Ce(`Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let i=this[t];if(i===void 0){Ce(`Texture.setValues(): property '${t}' does not exist.`);continue}i&&n&&i.isVector2&&n.isVector2||i&&n&&i.isVector3&&n.isVector3||i&&n&&i.isMatrix3&&n.isMatrix3?i.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let n={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),t||(e.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==oh)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case fn:e.x=e.x-Math.floor(e.x);break;case Tn:e.x=e.x<0?0:1;break;case $s:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case fn:e.y=e.y-Math.floor(e.y);break;case Tn:e.y=e.y<0?0:1;break;case $s:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};Pt.DEFAULT_IMAGE=null;Pt.DEFAULT_MAPPING=oh;Pt.DEFAULT_ANISOTROPY=1;var Ih=class Ih{constructor(e=0,t=0,n=0,i=1){this.x=e,this.y=t,this.z=n,this.w=i}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,i){return this.x=e,this.y=t,this.z=n,this.w=i,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("THREE.Vector4: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,n=this.y,i=this.z,r=this.w,o=e.elements;return this.x=o[0]*t+o[4]*n+o[8]*i+o[12]*r,this.y=o[1]*t+o[5]*n+o[9]*i+o[13]*r,this.z=o[2]*t+o[6]*n+o[10]*i+o[14]*r,this.w=o[3]*t+o[7]*n+o[11]*i+o[15]*r,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);let t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,n,i,r,l=e.elements,c=l[0],h=l[4],u=l[8],d=l[1],f=l[5],p=l[9],_=l[2],m=l[6],g=l[10];if(Math.abs(h-d)<.01&&Math.abs(u-_)<.01&&Math.abs(p-m)<.01){if(Math.abs(h+d)<.1&&Math.abs(u+_)<.1&&Math.abs(p+m)<.1&&Math.abs(c+f+g-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;let A=(c+1)/2,v=(f+1)/2,b=(g+1)/2,E=(h+d)/4,x=(u+_)/4,S=(p+m)/4;return A>v&&A>b?A<.01?(n=0,i=.707106781,r=.707106781):(n=Math.sqrt(A),i=E/n,r=x/n):v>b?v<.01?(n=.707106781,i=0,r=.707106781):(i=Math.sqrt(v),n=E/i,r=S/i):b<.01?(n=.707106781,i=.707106781,r=0):(r=Math.sqrt(b),n=x/r,i=S/r),this.set(n,i,r,t),this}let y=Math.sqrt((m-p)*(m-p)+(u-_)*(u-_)+(d-h)*(d-h));return Math.abs(y)<.001&&(y=1),this.x=(m-p)/y,this.y=(u-_)/y,this.z=(d-h)/y,this.w=Math.acos((c+f+g-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=je(this.x,e.x,t.x),this.y=je(this.y,e.y,t.y),this.z=je(this.z,e.z,t.z),this.w=je(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=je(this.x,e,t),this.y=je(this.y,e,t),this.z=je(this.z,e,t),this.w=je(this.w,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(je(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}};Ih.prototype.isVector4=!0;var ot=Ih,Ea=class extends Gn{constructor(e=1,t=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:It,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=n.depth,this.scissor=new ot(0,0,e,t),this.scissorTest=!1,this.viewport=new ot(0,0,e,t),this.textures=[];let i=n.count;for(let r=0;r<i;r++)this.textures[r]=new Pt({width:e,height:t,depth:n.depth}),this.textures[r].isRenderTargetTexture=!0,this.textures[r].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(e={}){let t={minFilter:It,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.mipmapsAutoUpdate!==void 0&&(t.mipmapsAutoUpdate=e.mipmapsAutoUpdate),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let n=0;n<this.textures.length;n++)this.textures[n].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),e!==null&&e.renderTarget===null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,n=1){if(this.width!==e||this.height!==t||this.depth!==n){this.width=e,this.height=t,this.depth=n;for(let i=0,r=this.textures.length;i<r;i++)this.textures[i].image.width=e,this.textures[i].image.height=t,this.textures[i].image.depth=n,this.textures[i].isData3DTexture!==!0&&(this.textures[i].isArrayTexture=this.textures[i].image.depth>1);this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,n=e.textures.length;t<n;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let i=Object.assign({},e.textures[t].image);this.textures[t].source=new er(i)}if(this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveColorBuffer=e.resolveColorBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,this.storeMultisampledColorBuffer=e.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=e.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=e.storeMultisampledStencilBuffer,e.depthTexture!==null)if(e.depthTexture.renderTarget===e){let t=e.depthTexture.clone();t.renderTarget=null,this.depthTexture=t}else this.depthTexture=e.depthTexture;else this.depthTexture=null;return this.samples=e.samples,this.multiview=e.multiview,this.useArrayDepthTexture=e.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},pn=class extends Ea{constructor(e=1,t=1,n={}){super(e,t,n),this.isWebGLRenderTarget=!0}},Gr=class extends Pt{constructor(e=null,t=1,n=1,i=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:n,depth:i},this.magFilter=bt,this.minFilter=bt,this.wrapR=Tn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}};var Aa=class extends Pt{constructor(e=null,t=1,n=1,i=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:n,depth:i},this.magFilter=bt,this.minFilter=bt,this.wrapR=Tn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}};var Ga=class Ga{constructor(e,t,n,i,r,o,a,l,c,h,u,d,f,p,_,m){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,n,i,r,o,a,l,c,h,u,d,f,p,_,m)}set(e,t,n,i,r,o,a,l,c,h,u,d,f,p,_,m){let g=this.elements;return g[0]=e,g[4]=t,g[8]=n,g[12]=i,g[1]=r,g[5]=o,g[9]=a,g[13]=l,g[2]=c,g[6]=h,g[10]=u,g[14]=d,g[3]=f,g[7]=p,g[11]=_,g[15]=m,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new Ga().fromArray(this.elements)}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){let t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){return this.determinantAffine()===0?(e.set(1,0,0),t.set(0,1,0),n.set(0,0,1),this):(e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this)}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){if(e.determinantAffine()===0)return this.identity();let t=this.elements,n=e.elements,i=1/Ds.setFromMatrixColumn(e,0).length(),r=1/Ds.setFromMatrixColumn(e,1).length(),o=1/Ds.setFromMatrixColumn(e,2).length();return t[0]=n[0]*i,t[1]=n[1]*i,t[2]=n[2]*i,t[3]=0,t[4]=n[4]*r,t[5]=n[5]*r,t[6]=n[6]*r,t[7]=0,t[8]=n[8]*o,t[9]=n[9]*o,t[10]=n[10]*o,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,n=e.x,i=e.y,r=e.z,o=Math.cos(n),a=Math.sin(n),l=Math.cos(i),c=Math.sin(i),h=Math.cos(r),u=Math.sin(r);if(e.order==="XYZ"){let d=o*h,f=o*u,p=a*h,_=a*u;t[0]=l*h,t[4]=-l*u,t[8]=c,t[1]=f+p*c,t[5]=d-_*c,t[9]=-a*l,t[2]=_-d*c,t[6]=p+f*c,t[10]=o*l}else if(e.order==="YXZ"){let d=l*h,f=l*u,p=c*h,_=c*u;t[0]=d+_*a,t[4]=p*a-f,t[8]=o*c,t[1]=o*u,t[5]=o*h,t[9]=-a,t[2]=f*a-p,t[6]=_+d*a,t[10]=o*l}else if(e.order==="ZXY"){let d=l*h,f=l*u,p=c*h,_=c*u;t[0]=d-_*a,t[4]=-o*u,t[8]=p+f*a,t[1]=f+p*a,t[5]=o*h,t[9]=_-d*a,t[2]=-o*c,t[6]=a,t[10]=o*l}else if(e.order==="ZYX"){let d=o*h,f=o*u,p=a*h,_=a*u;t[0]=l*h,t[4]=p*c-f,t[8]=d*c+_,t[1]=l*u,t[5]=_*c+d,t[9]=f*c-p,t[2]=-c,t[6]=a*l,t[10]=o*l}else if(e.order==="YZX"){let d=o*l,f=o*c,p=a*l,_=a*c;t[0]=l*h,t[4]=_-d*u,t[8]=p*u+f,t[1]=u,t[5]=o*h,t[9]=-a*h,t[2]=-c*h,t[6]=f*u+p,t[10]=d-_*u}else if(e.order==="XZY"){let d=o*l,f=o*c,p=a*l,_=a*c;t[0]=l*h,t[4]=-u,t[8]=c*h,t[1]=d*u+_,t[5]=o*h,t[9]=f*u-p,t[2]=p*u-f,t[6]=a*h,t[10]=_*u+d}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(Jm,e,Qm)}lookAt(e,t,n){let i=this.elements;return un.subVectors(e,t),un.lengthSq()===0&&(un.z=1),un.normalize(),Fi.crossVectors(n,un),Fi.lengthSq()===0&&(Math.abs(n.z)===1?un.x+=1e-4:un.z+=1e-4,un.normalize(),Fi.crossVectors(n,un)),Fi.normalize(),Ho.crossVectors(un,Fi),i[0]=Fi.x,i[4]=Ho.x,i[8]=un.x,i[1]=Fi.y,i[5]=Ho.y,i[9]=un.y,i[2]=Fi.z,i[6]=Ho.z,i[10]=un.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,i=t.elements,r=this.elements,o=n[0],a=n[4],l=n[8],c=n[12],h=n[1],u=n[5],d=n[9],f=n[13],p=n[2],_=n[6],m=n[10],g=n[14],y=n[3],A=n[7],v=n[11],b=n[15],E=i[0],x=i[4],S=i[8],C=i[12],R=i[1],L=i[5],D=i[9],k=i[13],I=i[2],W=i[6],O=i[10],U=i[14],Q=i[3],B=i[7],j=i[11],Z=i[15];return r[0]=o*E+a*R+l*I+c*Q,r[4]=o*x+a*L+l*W+c*B,r[8]=o*S+a*D+l*O+c*j,r[12]=o*C+a*k+l*U+c*Z,r[1]=h*E+u*R+d*I+f*Q,r[5]=h*x+u*L+d*W+f*B,r[9]=h*S+u*D+d*O+f*j,r[13]=h*C+u*k+d*U+f*Z,r[2]=p*E+_*R+m*I+g*Q,r[6]=p*x+_*L+m*W+g*B,r[10]=p*S+_*D+m*O+g*j,r[14]=p*C+_*k+m*U+g*Z,r[3]=y*E+A*R+v*I+b*Q,r[7]=y*x+A*L+v*W+b*B,r[11]=y*S+A*D+v*O+b*j,r[15]=y*C+A*k+v*U+b*Z,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[4],i=e[8],r=e[12],o=e[1],a=e[5],l=e[9],c=e[13],h=e[2],u=e[6],d=e[10],f=e[14],p=e[3],_=e[7],m=e[11],g=e[15],y=l*f-c*d,A=a*f-c*u,v=a*d-l*u,b=o*f-c*h,E=o*d-l*h,x=o*u-a*h;return t*(_*y-m*A+g*v)-n*(p*y-m*b+g*E)+i*(p*A-_*b+g*x)-r*(p*v-_*E+m*x)}determinantAffine(){let e=this.elements,t=e[0],n=e[4],i=e[8],r=e[1],o=e[5],a=e[9],l=e[2],c=e[6],h=e[10];return t*(o*h-a*c)-n*(r*h-a*l)+i*(r*c-o*l)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){let i=this.elements;return e.isVector3?(i[12]=e.x,i[13]=e.y,i[14]=e.z):(i[12]=e,i[13]=t,i[14]=n),this}invert(){let e=this.elements,t=e[0],n=e[1],i=e[2],r=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8],u=e[9],d=e[10],f=e[11],p=e[12],_=e[13],m=e[14],g=e[15],y=t*a-n*o,A=t*l-i*o,v=t*c-r*o,b=n*l-i*a,E=n*c-r*a,x=i*c-r*l,S=h*_-u*p,C=h*m-d*p,R=h*g-f*p,L=u*m-d*_,D=u*g-f*_,k=d*g-f*m,I=y*k-A*D+v*L+b*R-E*C+x*S;if(I===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let W=1/I;return e[0]=(a*k-l*D+c*L)*W,e[1]=(i*D-n*k-r*L)*W,e[2]=(_*x-m*E+g*b)*W,e[3]=(d*E-u*x-f*b)*W,e[4]=(l*R-o*k-c*C)*W,e[5]=(t*k-i*R+r*C)*W,e[6]=(m*v-p*x-g*A)*W,e[7]=(h*x-d*v+f*A)*W,e[8]=(o*D-a*R+c*S)*W,e[9]=(n*R-t*D-r*S)*W,e[10]=(p*E-_*v+g*y)*W,e[11]=(u*v-h*E-f*y)*W,e[12]=(a*C-o*L-l*S)*W,e[13]=(t*L-n*C+i*S)*W,e[14]=(_*A-p*b-m*y)*W,e[15]=(h*b-u*A+d*y)*W,this}scale(e){let t=this.elements,n=e.x,i=e.y,r=e.z;return t[0]*=n,t[4]*=i,t[8]*=r,t[1]*=n,t[5]*=i,t[9]*=r,t[2]*=n,t[6]*=i,t[10]*=r,t[3]*=n,t[7]*=i,t[11]*=r,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],i=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,i))}makeTranslation(e,t,n){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let n=Math.cos(t),i=Math.sin(t),r=1-n,o=e.x,a=e.y,l=e.z,c=r*o,h=r*a;return this.set(c*o+n,c*a-i*l,c*l+i*a,0,c*a+i*l,h*a+n,h*l-i*o,0,c*l-i*a,h*l+i*o,r*l*l+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,i,r,o){return this.set(1,n,r,0,e,1,o,0,t,i,1,0,0,0,0,1),this}compose(e,t,n){let i=this.elements,r=t._x,o=t._y,a=t._z,l=t._w,c=r+r,h=o+o,u=a+a,d=r*c,f=r*h,p=r*u,_=o*h,m=o*u,g=a*u,y=l*c,A=l*h,v=l*u,b=n.x,E=n.y,x=n.z;return i[0]=(1-(_+g))*b,i[1]=(f+v)*b,i[2]=(p-A)*b,i[3]=0,i[4]=(f-v)*E,i[5]=(1-(d+g))*E,i[6]=(m+y)*E,i[7]=0,i[8]=(p+A)*x,i[9]=(m-y)*x,i[10]=(1-(d+_))*x,i[11]=0,i[12]=e.x,i[13]=e.y,i[14]=e.z,i[15]=1,this}decompose(e,t,n){let i=this.elements;e.x=i[12],e.y=i[13],e.z=i[14];let r=this.determinantAffine();if(r===0)return n.set(1,1,1),t.identity(),this;let o=Ds.set(i[0],i[1],i[2]).length(),a=Ds.set(i[4],i[5],i[6]).length(),l=Ds.set(i[8],i[9],i[10]).length();r<0&&(o=-o),zn.copy(this);let c=1/o,h=1/a,u=1/l;return zn.elements[0]*=c,zn.elements[1]*=c,zn.elements[2]*=c,zn.elements[4]*=h,zn.elements[5]*=h,zn.elements[6]*=h,zn.elements[8]*=u,zn.elements[9]*=u,zn.elements[10]*=u,t.setFromRotationMatrix(zn),n.x=o,n.y=a,n.z=l,this}makePerspective(e,t,n,i,r,o,a=En,l=!1){let c=this.elements,h=2*r/(t-e),u=2*r/(n-i),d=(t+e)/(t-e),f=(n+i)/(n-i),p,_;if(l)p=r/(o-r),_=o*r/(o-r);else if(a===En)p=-(o+r)/(o-r),_=-2*o*r/(o-r);else if(a===js)p=-o/(o-r),_=-o*r/(o-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+a);return c[0]=h,c[4]=0,c[8]=d,c[12]=0,c[1]=0,c[5]=u,c[9]=f,c[13]=0,c[2]=0,c[6]=0,c[10]=p,c[14]=_,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(e,t,n,i,r,o,a=En,l=!1){let c=this.elements,h=2/(t-e),u=2/(n-i),d=-(t+e)/(t-e),f=-(n+i)/(n-i),p,_;if(l)p=1/(o-r),_=o/(o-r);else if(a===En)p=-2/(o-r),_=-(o+r)/(o-r);else if(a===js)p=-1/(o-r),_=-r/(o-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+a);return c[0]=h,c[4]=0,c[8]=0,c[12]=d,c[1]=0,c[5]=u,c[9]=0,c[13]=f,c[2]=0,c[6]=0,c[10]=p,c[14]=_,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(e){let t=this.elements,n=e.elements;for(let i=0;i<16;i++)if(t[i]!==n[i])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}};Ga.prototype.isMatrix4=!0;var Oe=Ga,Ds=new F,zn=new Oe,Jm=new F(0,0,0),Qm=new F(1,1,1),Fi=new F,Ho=new F,un=new F,gd=new Oe,xd=new Ct,mn=class s{constructor(e=0,t=0,n=0,i=s.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=n,this._order=i}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,i=this._order){return this._x=e,this._y=t,this._z=n,this._order=i,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){let i=e.elements,r=i[0],o=i[4],a=i[8],l=i[1],c=i[5],h=i[9],u=i[2],d=i[6],f=i[10];switch(t){case"XYZ":this._y=Math.asin(je(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(-h,f),this._z=Math.atan2(-o,r)):(this._x=Math.atan2(d,c),this._z=0);break;case"YXZ":this._x=Math.asin(-je(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(a,f),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-u,r),this._z=0);break;case"ZXY":this._x=Math.asin(je(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-u,f),this._z=Math.atan2(-o,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-je(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(d,f),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-o,c));break;case"YZX":this._z=Math.asin(je(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-u,r)):(this._x=0,this._y=Math.atan2(a,f));break;case"XZY":this._z=Math.asin(-je(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(d,c),this._y=Math.atan2(a,r)):(this._x=Math.atan2(-h,f),this._y=0);break;default:Ce("Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,n===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,n){return gd.makeRotationFromQuaternion(e),this.setFromRotationMatrix(gd,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return xd.setFromEuler(this),this.setFromQuaternion(xd,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};mn.DEFAULT_ORDER="XYZ";var tr=class{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}},eg=0,_d=new F,Os=new Ct,di=new Oe,Go=new F,Cr=new F,tg=new F,ng=new Ct,yd=new F(1,0,0),vd=new F(0,1,0),Sd=new F(0,0,1),Md={type:"added"},ig={type:"removed"},Us={type:"childadded",child:null},xc={type:"childremoved",child:null},mt=class s extends Gn{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:eg++}),this.uuid=si(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=s.DEFAULT_UP.clone();let e=new F,t=new mn,n=new Ct,i=new F(1,1,1);function r(){n.setFromEuler(t,!1)}function o(){t.setFromQuaternion(n,void 0,!1)}t._onChange(r),n._onChange(o),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:i},modelViewMatrix:{value:new Oe},normalMatrix:{value:new Ue}}),this.matrix=new Oe,this.matrixWorld=new Oe,this.matrixAutoUpdate=s.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=s.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new tr,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return Os.setFromAxisAngle(e,t),this.quaternion.multiply(Os),this}rotateOnWorldAxis(e,t){return Os.setFromAxisAngle(e,t),this.quaternion.premultiply(Os),this}rotateX(e){return this.rotateOnAxis(yd,e)}rotateY(e){return this.rotateOnAxis(vd,e)}rotateZ(e){return this.rotateOnAxis(Sd,e)}translateOnAxis(e,t){return _d.copy(e).applyQuaternion(this.quaternion),this.position.add(_d.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(yd,e)}translateY(e){return this.translateOnAxis(vd,e)}translateZ(e){return this.translateOnAxis(Sd,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(di.copy(this.matrixWorld).invert())}lookAt(e,t,n){e.isVector3?Go.copy(e):Go.set(e,t,n);let i=this.parent;this.updateWorldMatrix(!0,!1),Cr.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?di.lookAt(Cr,Go,this.up):di.lookAt(Go,Cr,this.up),this.quaternion.setFromRotationMatrix(di),i&&(di.extractRotation(i.matrixWorld),Os.setFromRotationMatrix(di),this.quaternion.premultiply(Os.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(De("Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(Md),Us.child=e,this.dispatchEvent(Us),Us.child=null):De("Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(ig),xc.child=e,this.dispatchEvent(xc),xc.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),di.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),di.multiply(e.parent.matrixWorld)),e.applyMatrix4(di),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(Md),Us.child=e,this.dispatchEvent(Us),Us.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,i=this.children.length;n<i;n++){let o=this.children[n].getObjectByProperty(e,t);if(o!==void 0)return o}}getObjectsByProperty(e,t,n=[]){this[e]===t&&n.push(this);let i=this.children;for(let r=0,o=i.length;r<o;r++)i[r].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Cr,e,tg),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Cr,ng,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(e){e(this);let t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let e=this.pivot;if(e!==null){let t=e.x,n=e.y,i=e.z,r=this.matrix.elements;r[12]+=t-r[0]*t-r[4]*n-r[8]*i,r[13]+=n-r[1]*t-r[5]*n-r[9]*i,r[14]+=i-r[2]*t-r[6]*n-r[10]*i}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t,n=!1){let i=this.parent;if(e===!0&&i!==null&&i.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||n)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,n=!0),t===!0){let r=this.children;for(let o=0,a=r.length;o<a;o++)r[o].updateWorldMatrix(!1,!0,n)}}toJSON(e){let t=e===void 0||typeof e=="string",n={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let i={};i.uuid=this.uuid,i.type=this.type,i.name=this.name,i.castShadow=this.castShadow,i.receiveShadow=this.receiveShadow,i.visible=this.visible,i.frustumCulled=this.frustumCulled,i.renderOrder=this.renderOrder,i.static=this.static,i.matrixAutoUpdate=this.matrixAutoUpdate,Object.keys(this.userData).length>0&&(i.userData=this.userData),i.layers=this.layers.mask,i.matrix=this.matrix.toArray(),i.up=this.up.toArray(),this.pivot!==null&&(i.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(i.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(i.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isInstancedMesh&&(i.type="InstancedMesh",i.count=this.count,i.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(i.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(i.type="BatchedMesh",i.perObjectFrustumCulled=this.perObjectFrustumCulled,i.sortObjects=this.sortObjects,i.drawRanges=this._drawRanges,i.reservedRanges=this._reservedRanges,i.geometryInfo=this._geometryInfo.map(a=>({...a,boundingBox:a.boundingBox?a.boundingBox.toJSON():void 0,boundingSphere:a.boundingSphere?a.boundingSphere.toJSON():void 0})),i.instanceInfo=this._instanceInfo.map(a=>({...a})),i.availableInstanceIds=this._availableInstanceIds.slice(),i.availableGeometryIds=this._availableGeometryIds.slice(),i.nextIndexStart=this._nextIndexStart,i.nextVertexStart=this._nextVertexStart,i.geometryCount=this._geometryCount,i.maxInstanceCount=this._maxInstanceCount,i.maxVertexCount=this._maxVertexCount,i.maxIndexCount=this._maxIndexCount,i.geometryInitialized=this._geometryInitialized,i.matricesTexture=this._matricesTexture.toJSON(e),i.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(i.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(i.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(i.boundingBox=this.boundingBox.toJSON()));function r(a,l){return a[l.uuid]===void 0&&(a[l.uuid]=l.toJSON(e)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?i.background=this.background.toJSON():this.background.isTexture&&(i.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(i.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){i.geometry=r(e.geometries,this.geometry);let a=this.geometry.parameters;if(a!==void 0&&a.shapes!==void 0){let l=a.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let u=l[c];r(e.shapes,u)}else r(e.shapes,l)}}if(this.isSkinnedMesh&&(i.bindMode=this.bindMode,i.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(e.skeletons,this.skeleton),i.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let a=[];for(let l=0,c=this.material.length;l<c;l++)a.push(r(e.materials,this.material[l]));i.material=a}else i.material=r(e.materials,this.material);if(this.children.length>0){i.children=[];for(let a=0;a<this.children.length;a++)i.children.push(this.children[a].toJSON(e).object)}if(this.animations.length>0){i.animations=[];for(let a=0;a<this.animations.length;a++){let l=this.animations[a];i.animations.push(r(e.animations,l))}}if(t){let a=o(e.geometries),l=o(e.materials),c=o(e.textures),h=o(e.images),u=o(e.shapes),d=o(e.skeletons),f=o(e.animations),p=o(e.nodes);a.length>0&&(n.geometries=a),l.length>0&&(n.materials=l),c.length>0&&(n.textures=c),h.length>0&&(n.images=h),u.length>0&&(n.shapes=u),d.length>0&&(n.skeletons=d),f.length>0&&(n.animations=f),p.length>0&&(n.nodes=p)}return n.object=i,n;function o(a){let l=[];for(let c in a){let h=a[c];delete h.metadata,l.push(h)}return l}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.pivot=e.pivot!==null?e.pivot.clone():null,this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.static=e.static,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let n=0;n<e.children.length;n++){let i=e.children[n];this.add(i.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}};mt.DEFAULT_UP=new F(0,1,0);mt.DEFAULT_MATRIX_AUTO_UPDATE=!0;mt.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var pt=class extends mt{constructor(){super(),this.isGroup=!0,this.type="Group"}},sg={type:"move"},nr=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new pt,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new pt,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new F,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new F),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new pt,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new F,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new F,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let n of e.hand.values())this._getHandJoint(t,n)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,n){let i=null,r=null,o=null,a=this._targetRay,l=this._grip,c=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(c&&e.hand){o=!0;for(let _ of e.hand.values()){let m=t.getJointPose(_,n),g=this._getHandJoint(c,_);m!==null&&(g.matrix.fromArray(m.transform.matrix),g.matrix.decompose(g.position,g.quaternion,g.scale),g.matrixWorldNeedsUpdate=!0,g.jointRadius=m.radius),g.visible=m!==null}let h=c.joints["index-finger-tip"],u=c.joints["thumb-tip"],d=h.position.distanceTo(u.position),f=.02,p=.005;c.inputState.pinching&&d>f+p?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!c.inputState.pinching&&d<=f-p&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else l!==null&&e.gripSpace&&(r=t.getPose(e.gripSpace,n),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.quaternion,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:e,target:this})));a!==null&&(i=t.getPose(e.targetRaySpace,n),i===null&&r!==null&&(i=r),i!==null&&(a.matrix.fromArray(i.transform.matrix),a.matrix.decompose(a.position,a.quaternion,a.scale),a.matrixWorldNeedsUpdate=!0,i.linearVelocity?(a.hasLinearVelocity=!0,a.linearVelocity.copy(i.linearVelocity)):a.hasLinearVelocity=!1,i.angularVelocity?(a.hasAngularVelocity=!0,a.angularVelocity.copy(i.angularVelocity)):a.hasAngularVelocity=!1,this.dispatchEvent(sg)))}return a!==null&&(a.visible=i!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=o!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let n=new pt;n.matrixAutoUpdate=!1,n.visible=!1,e.joints[t.jointName]=n,e.add(n)}return e.joints[t.jointName]}},Ff={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},zi={h:0,s:0,l:0},Vo={h:0,s:0,l:0};function _c(s,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?s+(e-s)*6*t:t<1/2?e:t<2/3?s+(e-s)*6*(2/3-t):s}var Ee=class{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){if(t===void 0&&n===void 0){let i=e;i&&i.isColor?this.copy(i):typeof i=="number"?this.setHex(i):typeof i=="string"&&this.setStyle(i)}else this.setRGB(e,t,n);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=ft){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,Ze.colorSpaceToWorking(this,t),this}setRGB(e,t,n,i=Ze.workingColorSpace){return this.r=e,this.g=t,this.b=n,Ze.colorSpaceToWorking(this,i),this}setHSL(e,t,n,i=Ze.workingColorSpace){if(e=yh(e,1),t=je(t,0,1),n=je(n,0,1),t===0)this.r=this.g=this.b=n;else{let r=n<=.5?n*(1+t):n+t-n*t,o=2*n-r;this.r=_c(o,r,e+1/3),this.g=_c(o,r,e),this.b=_c(o,r,e-1/3)}return Ze.colorSpaceToWorking(this,i),this}setStyle(e,t=ft){function n(r){r!==void 0&&parseFloat(r)<1&&Ce("Color: Alpha component of "+e+" will be ignored.")}let i;if(i=/^(\w+)\(([^\)]*)\)/.exec(e)){let r,o=i[1],a=i[2];switch(o){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return n(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,t);if(r=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return n(r[4]),this.setRGB(Math.min(100,parseFloat(r[1]))/100,Math.min(100,parseFloat(r[2]))/100,Math.min(100,parseFloat(r[3]))/100,t);break;case"hsl":case"hsla":if(r=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return n(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,t);break;default:Ce("Color: Unknown color model "+e)}}else if(i=/^\#([A-Fa-f\d]+)$/.exec(e)){let r=i[1],o=r.length;if(o===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,t);if(o===6)return this.setHex(parseInt(r,16),t);Ce("Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=ft){let n=Ff[e.toLowerCase()];return n!==void 0?this.setHex(n,t):Ce("Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=yi(e.r),this.g=yi(e.g),this.b=yi(e.b),this}copyLinearToSRGB(e){return this.r=Ks(e.r),this.g=Ks(e.g),this.b=Ks(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=ft){return Ze.workingToColorSpace(qt.copy(this),e),Math.round(je(qt.r*255,0,255))*65536+Math.round(je(qt.g*255,0,255))*256+Math.round(je(qt.b*255,0,255))}getHexString(e=ft){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=Ze.workingColorSpace){Ze.workingToColorSpace(qt.copy(this),t);let n=qt.r,i=qt.g,r=qt.b,o=Math.max(n,i,r),a=Math.min(n,i,r),l,c,h=(a+o)/2;if(a===o)l=0,c=0;else{let u=o-a;switch(c=h<=.5?u/(o+a):u/(2-o-a),o){case n:l=(i-r)/u+(i<r?6:0);break;case i:l=(r-n)/u+2;break;case r:l=(n-i)/u+4;break}l/=6}return e.h=l,e.s=c,e.l=h,e}getRGB(e,t=Ze.workingColorSpace){return Ze.workingToColorSpace(qt.copy(this),t),e.r=qt.r,e.g=qt.g,e.b=qt.b,e}getStyle(e=ft){Ze.workingToColorSpace(qt.copy(this),e);let t=qt.r,n=qt.g,i=qt.b;return e!==ft?`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${i.toFixed(3)})`:`rgb(${Math.round(t*255)},${Math.round(n*255)},${Math.round(i*255)})`}offsetHSL(e,t,n){return this.getHSL(zi),this.setHSL(zi.h+e,zi.s+t,zi.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){this.getHSL(zi),e.getHSL(Vo);let n=zr(zi.h,Vo.h,t),i=zr(zi.s,Vo.s,t),r=zr(zi.l,Vo.l,t);return this.setHSL(n,i,r),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,n=this.g,i=this.b,r=e.elements;return this.r=r[0]*t+r[3]*n+r[6]*i,this.g=r[1]*t+r[4]*n+r[7]*i,this.b=r[2]*t+r[5]*n+r[8]*i,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},qt=new Ee;Ee.NAMES=Ff;var Vr=class s{constructor(e,t=1,n=1e3){this.isFog=!0,this.name="",this.color=new Ee(e),this.near=t,this.far=n}clone(){return new s(this.color,this.near,this.far)}toJSON(){return{type:"Fog",name:this.name,color:this.color.getHex(),near:this.near,far:this.far}}},Wr=class extends mt{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new mn,this.environmentIntensity=1,this.environmentRotation=new mn,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),this.background=e.background!==null?e.background.clone():null,this.environment=e.environment!==null?e.environment.clone():null,this.fog=e.fog!==null?e.fog.clone():null,this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),this.overrideMaterial=e.overrideMaterial!==null?e.overrideMaterial.clone():null,this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),t.object.backgroundBlurriness=this.backgroundBlurriness,t.object.backgroundIntensity=this.backgroundIntensity,t.object.backgroundRotation=this.backgroundRotation.toArray(),t.object.environmentIntensity=this.environmentIntensity,t.object.environmentRotation=this.environmentRotation.toArray(),t}},Bn=new F,fi=new F,yc=new F,pi=new F,Fs=new F,zs=new F,bd=new F,vc=new F,Sc=new F,Mc=new F,bc=new ot,Tc=new ot,Ec=new ot,_i=class s{constructor(e=new F,t=new F,n=new F){this.a=e,this.b=t,this.c=n}static getNormal(e,t,n,i){i.subVectors(n,t),Bn.subVectors(e,t),i.cross(Bn);let r=i.lengthSq();return r>0?i.multiplyScalar(1/Math.sqrt(r)):i.set(0,0,0)}static getBarycoord(e,t,n,i,r){Bn.subVectors(i,t),fi.subVectors(n,t),yc.subVectors(e,t);let o=Bn.dot(Bn),a=Bn.dot(fi),l=Bn.dot(yc),c=fi.dot(fi),h=fi.dot(yc),u=o*c-a*a;if(u===0)return r.set(0,0,0),null;let d=1/u,f=(c*l-a*h)*d,p=(o*h-a*l)*d;return r.set(1-f-p,p,f)}static containsPoint(e,t,n,i){return this.getBarycoord(e,t,n,i,pi)===null?!1:pi.x>=0&&pi.y>=0&&pi.x+pi.y<=1}static getInterpolation(e,t,n,i,r,o,a,l){return this.getBarycoord(e,t,n,i,pi)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,pi.x),l.addScaledVector(o,pi.y),l.addScaledVector(a,pi.z),l)}static getInterpolatedAttribute(e,t,n,i,r,o){return bc.setScalar(0),Tc.setScalar(0),Ec.setScalar(0),bc.fromBufferAttribute(e,t),Tc.fromBufferAttribute(e,n),Ec.fromBufferAttribute(e,i),o.setScalar(0),o.addScaledVector(bc,r.x),o.addScaledVector(Tc,r.y),o.addScaledVector(Ec,r.z),o}static isFrontFacing(e,t,n,i){return Bn.subVectors(n,t),fi.subVectors(e,t),Bn.cross(fi).dot(i)<0}set(e,t,n){return this.a.copy(e),this.b.copy(t),this.c.copy(n),this}setFromPointsAndIndices(e,t,n,i){return this.a.copy(e[t]),this.b.copy(e[n]),this.c.copy(e[i]),this}setFromAttributeAndIndices(e,t,n,i){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,n),this.c.fromBufferAttribute(e,i),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return Bn.subVectors(this.c,this.b),fi.subVectors(this.a,this.b),Bn.cross(fi).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return s.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return s.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,n,i,r){return s.getInterpolation(e,this.a,this.b,this.c,t,n,i,r)}containsPoint(e){return s.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return s.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let n=this.a,i=this.b,r=this.c,o,a;Fs.subVectors(i,n),zs.subVectors(r,n),vc.subVectors(e,n);let l=Fs.dot(vc),c=zs.dot(vc);if(l<=0&&c<=0)return t.copy(n);Sc.subVectors(e,i);let h=Fs.dot(Sc),u=zs.dot(Sc);if(h>=0&&u<=h)return t.copy(i);let d=l*u-h*c;if(d<=0&&l>=0&&h<=0&&l-h>0)return o=l/(l-h),t.copy(n).addScaledVector(Fs,o);Mc.subVectors(e,r);let f=Fs.dot(Mc),p=zs.dot(Mc);if(p>=0&&f<=p)return t.copy(r);let _=f*c-l*p;if(_<=0&&c>=0&&p<=0)return a=c/(c-p),t.copy(n).addScaledVector(zs,a);let m=h*p-f*u;if(m<=0&&u-h>=0&&f-p>=0)return bd.subVectors(r,i),a=(u-h)/(u-h+(f-p)),t.copy(i).addScaledVector(bd,a);let g=1/(m+_+d);return o=_*g,a=d*g,t.copy(n).addScaledVector(Fs,o).addScaledVector(zs,a)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},gn=class{constructor(e=new F(1/0,1/0,1/0),t=new F(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t+=3)this.expandByPoint(kn.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,n=e.count;t<n;t++)this.expandByPoint(kn.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let n=kn.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(n),this.max.copy(e).add(n),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let n=e.geometry;if(n!==void 0){let r=n.getAttribute("position");if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0&&e.isBatchedMesh!==!0)for(let o=0,a=r.count;o<a;o++)e.isMesh===!0?e.getVertexPosition(o,kn):kn.fromBufferAttribute(r,o),kn.applyMatrix4(e.matrixWorld),this.expandByPoint(kn);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),Wo.copy(e.boundingBox)):(n.boundingBox===null&&n.computeBoundingBox(),Wo.copy(n.boundingBox)),Wo.applyMatrix4(e.matrixWorld),this.union(Wo)}let i=e.children;for(let r=0,o=i.length;r<o;r++)this.expandByObject(i[r],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,kn),kn.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,n;return e.normal.x>0?(t=e.normal.x*this.min.x,n=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,n=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,n+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,n+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,n+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,n+=e.normal.z*this.min.z),t<=-e.constant&&n>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(Ir),Xo.subVectors(this.max,Ir),Bs.subVectors(e.a,Ir),ks.subVectors(e.b,Ir),Hs.subVectors(e.c,Ir),Bi.subVectors(ks,Bs),ki.subVectors(Hs,ks),ss.subVectors(Bs,Hs);let t=[0,-Bi.z,Bi.y,0,-ki.z,ki.y,0,-ss.z,ss.y,Bi.z,0,-Bi.x,ki.z,0,-ki.x,ss.z,0,-ss.x,-Bi.y,Bi.x,0,-ki.y,ki.x,0,-ss.y,ss.x,0];return!Ac(t,Bs,ks,Hs,Xo)||(t=[1,0,0,0,1,0,0,0,1],!Ac(t,Bs,ks,Hs,Xo))?!1:(qo.crossVectors(Bi,ki),t=[qo.x,qo.y,qo.z],Ac(t,Bs,ks,Hs,Xo))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,kn).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(kn).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(mi[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),mi[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),mi[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),mi[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),mi[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),mi[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),mi[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),mi[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(mi),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},mi=[new F,new F,new F,new F,new F,new F,new F,new F],kn=new F,Wo=new gn,Bs=new F,ks=new F,Hs=new F,Bi=new F,ki=new F,ss=new F,Ir=new F,Xo=new F,qo=new F,rs=new F;function Ac(s,e,t,n,i){for(let r=0,o=s.length-3;r<=o;r+=3){rs.fromArray(s,r);let a=i.x*Math.abs(rs.x)+i.y*Math.abs(rs.y)+i.z*Math.abs(rs.z),l=e.dot(rs),c=t.dot(rs),h=n.dot(rs);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>a)return!1}return!0}var Et=new F,Yo=new Le,rg=0,yt=class extends Gn{constructor(e,t,n=!1){if(super(),Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:rg++}),this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=n,this.usage=xh,this.updateRanges=[],this.gpuType=xn,this.version=0,this._normalizationScale=e!==void 0?Nl(e):void 0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this._normalizationScale=e._normalizationScale,this}copyAt(e,t,n){e*=this.itemSize,n*=t.itemSize;for(let i=0,r=this.itemSize;i<r;i++)this.array[e+i]=t.array[n+i];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,n=this.count;t<n;t++)Yo.fromBufferAttribute(this,t),Yo.applyMatrix3(e),this.setXY(t,Yo.x,Yo.y);else if(this.itemSize===3)for(let t=0,n=this.count;t<n;t++)Et.fromBufferAttribute(this,t),Et.applyMatrix3(e),this.setXYZ(t,Et.x,Et.y,Et.z);return this}applyMatrix4(e){for(let t=0,n=this.count;t<n;t++)Et.fromBufferAttribute(this,t),Et.applyMatrix4(e),this.setXYZ(t,Et.x,Et.y,Et.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)Et.fromBufferAttribute(this,t),Et.applyNormalMatrix(e),this.setXYZ(t,Et.x,Et.y,Et.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)Et.fromBufferAttribute(this,t),Et.transformDirection(e),this.setXYZ(t,Et.x,Et.y,Et.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let n=this.array[e*this.itemSize+t];return this.normalized&&(n=this._denormalize(n)),n}setComponent(e,t,n){return this.normalized&&(n=this._normalize(n)),this.array[e*this.itemSize+t]=n,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=this._denormalize(t)),t}setX(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=this._denormalize(t)),t}setY(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=this._denormalize(t)),t}setZ(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=this._denormalize(t)),t}setW(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,n){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n)),this.array[e+0]=t,this.array[e+1]=n,this}setXYZ(e,t,n,i){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),i=this._normalize(i)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=i,this}setXYZW(e,t,n,i,r){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),i=this._normalize(i),r=this._normalize(r)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=i,this.array[e+3]=r,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return e.name=this.name,e.usage=this.usage,e.gpuType=this.gpuType,e}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(e){let t=this._normalizationScale;return t!==void 0?Math.max(e/t,-1):Sh(e,this.array)}_normalize(e){let t=this._normalizationScale;return t!==void 0?Math.round(e*t):Mh(e,this.array)}};var Xr=class extends yt{constructor(e,t,n){super(new Uint16Array(e),t,n)}};var qr=class extends yt{constructor(e,t,n){super(new Uint32Array(e),t,n)}};var it=class extends yt{constructor(e,t,n){super(new Float32Array(e),t,n)}},og=new gn,Pr=new F,wc=new F,en=class{constructor(e=new F,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let n=this.center;t!==void 0?n.copy(t):og.setFromPoints(e).getCenter(n);let i=0;for(let r=0,o=e.length;r<o;r++)i=Math.max(i,n.distanceToSquared(e[r]));return this.radius=Math.sqrt(i),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let n=this.center.distanceToSquared(e);return t.copy(e),n>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;Pr.subVectors(e,this.center);let t=Pr.lengthSq();if(t>this.radius*this.radius){let n=Math.sqrt(t),i=(n-this.radius)*.5;this.center.addScaledVector(Pr,i/n),this.radius+=i}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(wc.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(Pr.copy(e.center).add(wc)),this.expandByPoint(Pr.copy(e.center).sub(wc))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},ag=0,bn=new Oe,Rc=new mt,Gs=new F,dn=new gn,Lr=new gn,Bt=new F,Mt=class s extends Gn{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:ag++}),this.uuid=si(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(Lm(e)?qr:Xr)(e,1):this.index=e,this}setIndirect(e,t=0){return this.indirect=e,this.indirectOffset=t,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,n=0){this.groups.push({start:e,count:t,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let r=new Ue().getNormalMatrix(e);n.applyNormalMatrix(r),n.needsUpdate=!0}let i=this.attributes.tangent;return i!==void 0&&(i.transformDirection(e),i.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(e){return bn.makeRotationFromQuaternion(e),this.applyMatrix4(bn),this}rotateX(e){return bn.makeRotationX(e),this.applyMatrix4(bn),this}rotateY(e){return bn.makeRotationY(e),this.applyMatrix4(bn),this}rotateZ(e){return bn.makeRotationZ(e),this.applyMatrix4(bn),this}translate(e,t,n){return bn.makeTranslation(e,t,n),this.applyMatrix4(bn),this}scale(e,t,n){return bn.makeScale(e,t,n),this.applyMatrix4(bn),this}lookAt(e){return Rc.lookAt(e),Rc.updateMatrix(),this.applyMatrix4(Rc.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Gs).negate(),this.translate(Gs.x,Gs.y,Gs.z),this}setFromPoints(e){let t=this.getAttribute("position");if(t===void 0){let n=[];for(let i=0,r=e.length;i<r;i++){let o=e[i];n.push(o.x,o.y,o.z||0)}this.setAttribute("position",new it(n,3))}else{let n=Math.min(e.length,t.count);for(let i=0;i<n;i++){let r=e[i];t.setXYZ(i,r.x,r.y,r.z||0)}e.length>t.count&&Ce("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new gn);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){De("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new F(-1/0,-1/0,-1/0),new F(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let n=0,i=t.length;n<i;n++){let r=t[n];dn.setFromBufferAttribute(r),this.morphTargetsRelative?(Bt.addVectors(this.boundingBox.min,dn.min),this.boundingBox.expandByPoint(Bt),Bt.addVectors(this.boundingBox.max,dn.max),this.boundingBox.expandByPoint(Bt)):(this.boundingBox.expandByPoint(dn.min),this.boundingBox.expandByPoint(dn.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&De('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new en);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){De("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new F,1/0);return}if(e){let n=this.boundingSphere.center;if(dn.setFromBufferAttribute(e),t)for(let r=0,o=t.length;r<o;r++){let a=t[r];Lr.setFromBufferAttribute(a),this.morphTargetsRelative?(Bt.addVectors(dn.min,Lr.min),dn.expandByPoint(Bt),Bt.addVectors(dn.max,Lr.max),dn.expandByPoint(Bt)):(dn.expandByPoint(Lr.min),dn.expandByPoint(Lr.max))}dn.getCenter(n);let i=0;for(let r=0,o=e.count;r<o;r++)Bt.fromBufferAttribute(e,r),i=Math.max(i,n.distanceToSquared(Bt));if(t)for(let r=0,o=t.length;r<o;r++){let a=t[r],l=this.morphTargetsRelative;for(let c=0,h=a.count;c<h;c++)Bt.fromBufferAttribute(a,c),l&&(Gs.fromBufferAttribute(e,c),Bt.add(Gs)),i=Math.max(i,n.distanceToSquared(Bt))}this.boundingSphere.radius=Math.sqrt(i),isNaN(this.boundingSphere.radius)&&De('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){De("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let n=t.position,i=t.normal,r=t.uv,o=this.getAttribute("tangent");(o===void 0||o.count!==n.count)&&(o=new yt(new Float32Array(4*n.count),4),this.setAttribute("tangent",o));let a=[],l=[],c=new Uint8Array(n.count);for(let C=0;C<n.count;C++)a[C]=new F,l[C]=new F;let h=new F,u=new F,d=new F,f=new Le,p=new Le,_=new Le,m=new F,g=new F;function y(C,R,L){c[C]=c[R]=c[L]=1,h.fromBufferAttribute(n,C),u.fromBufferAttribute(n,R),d.fromBufferAttribute(n,L),f.fromBufferAttribute(r,C),p.fromBufferAttribute(r,R),_.fromBufferAttribute(r,L),u.sub(h),d.sub(h),p.sub(f),_.sub(f);let D=1/(p.x*_.y-_.x*p.y);isFinite(D)&&(m.copy(u).multiplyScalar(_.y).addScaledVector(d,-p.y).multiplyScalar(D),g.copy(d).multiplyScalar(p.x).addScaledVector(u,-_.x).multiplyScalar(D),a[C].add(m),a[R].add(m),a[L].add(m),l[C].add(g),l[R].add(g),l[L].add(g))}let A=this.groups;A.length===0&&(A=[{start:0,count:e.count}]);for(let C=0,R=A.length;C<R;++C){let L=A[C],D=L.start,k=L.count;for(let I=D,W=D+k;I<W;I+=3)y(e.getX(I+0),e.getX(I+1),e.getX(I+2))}let v=new F,b=new F,E=new F,x=new F;function S(C){E.fromBufferAttribute(i,C),x.copy(E);let R=a[C];v.copy(R),v.sub(E.multiplyScalar(E.dot(R))).normalize(),b.crossVectors(x,R);let D=b.dot(l[C])<0?-1:1;o.setXYZW(C,v.x,v.y,v.z,D)}for(let C=0,R=n.count;C<R;++C)c[C]&&S(C);this._transformed=!0}computeVertexNormals(){let e=this.index,t=this.getAttribute("position");if(t!==void 0){let n=this.getAttribute("normal");if(n===void 0||n.count!==t.count)n=new yt(new Float32Array(t.count*3),3),this.setAttribute("normal",n);else for(let d=0,f=n.count;d<f;d++)n.setXYZ(d,0,0,0);let i=new F,r=new F,o=new F,a=new F,l=new F,c=new F,h=new F,u=new F;if(e)for(let d=0,f=e.count;d<f;d+=3){let p=e.getX(d+0),_=e.getX(d+1),m=e.getX(d+2);i.fromBufferAttribute(t,p),r.fromBufferAttribute(t,_),o.fromBufferAttribute(t,m),h.subVectors(o,r),u.subVectors(i,r),h.cross(u),a.fromBufferAttribute(n,p),l.fromBufferAttribute(n,_),c.fromBufferAttribute(n,m),a.add(h),l.add(h),c.add(h),n.setXYZ(p,a.x,a.y,a.z),n.setXYZ(_,l.x,l.y,l.z),n.setXYZ(m,c.x,c.y,c.z)}else for(let d=0,f=t.count;d<f;d+=3)i.fromBufferAttribute(t,d+0),r.fromBufferAttribute(t,d+1),o.fromBufferAttribute(t,d+2),h.subVectors(o,r),u.subVectors(i,r),h.cross(u),n.setXYZ(d+0,h.x,h.y,h.z),n.setXYZ(d+1,h.x,h.y,h.z),n.setXYZ(d+2,h.x,h.y,h.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,n=e.count;t<n;t++)Bt.fromBufferAttribute(e,t),Bt.normalize(),e.setXYZ(t,Bt.x,Bt.y,Bt.z)}toNonIndexed(){function e(a,l){let c=a.array,h=a.itemSize,u=a.normalized,d=new c.constructor(l.length*h),f=0,p=0;for(let _=0,m=l.length;_<m;_++){a.isInterleavedBufferAttribute?f=l[_]*a.data.stride+a.offset:f=l[_]*h;for(let g=0;g<h;g++)d[p++]=c[f++]}return new yt(d,h,u)}if(this.index===null)return Ce("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let t=new s,n=this.index.array,i=this.attributes;for(let a in i){let l=i[a],c=e(l,n);t.setAttribute(a,c)}let r=this.morphAttributes;for(let a in r){let l=[],c=r[a];for(let h=0,u=c.length;h<u;h++){let d=c[h],f=e(d,n);l.push(f)}t.morphAttributes[a]=l}t.morphTargetsRelative=this.morphTargetsRelative;let o=this.groups;for(let a=0,l=o.length;a<l;a++){let c=o[a];t.addGroup(c.start,c.count,c.materialIndex)}return t}toJSON(){let e={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,e.name=this.name,Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(e[c]=l[c]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let n=this.attributes;for(let l in n){let c=n[l];e.data.attributes[l]=c.toJSON(e.data)}let i={},r=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let u=0,d=c.length;u<d;u++){let f=c[u];h.push(f.toJSON(e.data))}h.length>0&&(i[l]=h,r=!0)}r&&(e.data.morphAttributes=i,e.data.morphTargetsRelative=this.morphTargetsRelative);let o=this.groups;o.length>0&&(e.data.groups=JSON.parse(JSON.stringify(o)));let a=this.boundingSphere;return a!==null&&(e.data.boundingSphere=a.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let n=e.index;n!==null&&this.setIndex(n.clone());let i=e.attributes;for(let c in i){let h=i[c];this.setAttribute(c,h.clone(t))}let r=e.morphAttributes;for(let c in r){let h=[],u=r[c];for(let d=0,f=u.length;d<f;d++)h.push(u[d].clone(t));this.morphAttributes[c]=h}this.morphTargetsRelative=e.morphTargetsRelative;let o=e.groups;for(let c=0,h=o.length;c<h;c++){let u=o[c];this.addGroup(u.start,u.count,u.materialIndex)}let a=e.boundingBox;a!==null&&(this.boundingBox=a.clone());let l=e.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this._transformed=e._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}},ir=class{constructor(e,t){this.isInterleavedBuffer=!0,this.array=e,this.stride=t,this.count=e!==void 0?e.length/t:0,this.usage=xh,this.updateRanges=[],this.version=0,this.uuid=si()}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.array=new e.array.constructor(e.array),this.count=e.count,this.stride=e.stride,this.usage=e.usage,this}copyAt(e,t,n){e*=this.stride,n*=t.stride;for(let i=0,r=this.stride;i<r;i++)this.array[e+i]=t.array[n+i];return this}set(e,t=0){return this.array.set(e,t),this}clone(e){e.arrayBuffers===void 0&&(e.arrayBuffers={});let t=Td(this.array);e.arrayBuffers[t]===void 0&&(e.arrayBuffers[t]=this.array.slice(0).buffer);let n=new this.array.constructor(e.arrayBuffers[t]),i=new this.constructor(n,this.stride);return i.setUsage(this.usage),i}onUpload(e){return this.onUploadCallback=e,this}toJSON(e){e.arrayBuffers===void 0&&(e.arrayBuffers={});let t=Td(this.array);e.arrayBuffers[t]===void 0&&(e.arrayBuffers[t]=Array.from(new Uint32Array(this.array.slice(0).buffer)));let n={uuid:this.uuid,buffer:t,type:this.array.constructor.name,stride:this.stride};return n.usage=this.usage,n}};function Td(s){return s.buffer._uuid===void 0&&(s.buffer._uuid=si()),s.byteOffset===0&&s.byteLength===s.buffer.byteLength?s.buffer._uuid:s.buffer._uuid+":"+s.byteOffset+":"+s.byteLength}var $t=new F,sr=class s{constructor(e,t,n,i=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=e,this.itemSize=t,this.offset=n,this.normalized=i,this._normalizationScale=e!==void 0?Nl(e.array):void 0}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(e){this.data.needsUpdate=e}applyMatrix4(e){for(let t=0,n=this.data.count;t<n;t++)$t.fromBufferAttribute(this,t),$t.applyMatrix4(e),this.setXYZ(t,$t.x,$t.y,$t.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)$t.fromBufferAttribute(this,t),$t.applyNormalMatrix(e),this.setXYZ(t,$t.x,$t.y,$t.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)$t.fromBufferAttribute(this,t),$t.transformDirection(e),this.setXYZ(t,$t.x,$t.y,$t.z);return this}getComponent(e,t){let n=this.array[e*this.data.stride+this.offset+t];return this.normalized&&(n=this._denormalize(n)),n}setComponent(e,t,n){return this.normalized&&(n=this._normalize(n)),this.data.array[e*this.data.stride+this.offset+t]=n,this}setX(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset]=t,this}setY(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset+1]=t,this}setZ(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset+2]=t,this}setW(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset+3]=t,this}getX(e){let t=this.data.array[e*this.data.stride+this.offset];return this.normalized&&(t=this._denormalize(t)),t}getY(e){let t=this.data.array[e*this.data.stride+this.offset+1];return this.normalized&&(t=this._denormalize(t)),t}getZ(e){let t=this.data.array[e*this.data.stride+this.offset+2];return this.normalized&&(t=this._denormalize(t)),t}getW(e){let t=this.data.array[e*this.data.stride+this.offset+3];return this.normalized&&(t=this._denormalize(t)),t}setXY(e,t,n){return e=e*this.data.stride+this.offset,this.normalized&&(t=this._normalize(t),n=this._normalize(n)),this.data.array[e+0]=t,this.data.array[e+1]=n,this}setXYZ(e,t,n,i){return e=e*this.data.stride+this.offset,this.normalized&&(t=this._normalize(t),n=this._normalize(n),i=this._normalize(i)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=i,this}setXYZW(e,t,n,i,r){return e=e*this.data.stride+this.offset,this.normalized&&(t=this._normalize(t),n=this._normalize(n),i=this._normalize(i),r=this._normalize(r)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=i,this.data.array[e+3]=r,this}clone(e){if(e===void 0){Hr("InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");let t=[];for(let n=0;n<this.count;n++){let i=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)t.push(this.data.array[i+r])}return new yt(new this.array.constructor(t),this.itemSize,this.normalized)}else return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.clone(e)),new s(e.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(e){if(e===void 0){Hr("InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");let t=[];for(let n=0;n<this.count;n++){let i=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)t.push(this.data.array[i+r])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:t,normalized:this.normalized}}else return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.toJSON(e)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}_denormalize(e){let t=this._normalizationScale;return t!==void 0?Math.max(e/t,-1):Sh(e,this.data.array)}_normalize(e){let t=this._normalizationScale;return t!==void 0?Math.round(e*t):Mh(e,this.data.array)}},Cc=new F,lg=new F,cg=new Ue,Hn=class{constructor(e=new F(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,n,i){return this.normal.set(e,t,n),this.constant=i,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,n){let i=Cc.subVectors(n,t).cross(lg.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(i,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t,n=!0){let i=e.delta(Cc),r=this.normal.dot(i);if(r===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let o=-(e.start.dot(this.normal)+this.constant)/r;return n===!0&&(o<0||o>1)?null:t.copy(e.start).addScaledVector(i,o)}intersectsLine(e){let t=this.distanceToPoint(e.start),n=this.distanceToPoint(e.end);return t<0&&n>0||n<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let n=t||cg.getNormalMatrix(e),i=this.coplanarPoint(Cc).applyMatrix4(e),r=this.normal.applyMatrix3(n).normalize();return this.constant=-i.dot(r),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(e){return this.normal.fromArray(e.normal),this.constant=e.constant,this}},hg=0,Yt=class extends Gn{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:hg++}),this.uuid=si(),this.name="",this.type="Material",this.blending=pr,this.side=ni,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=Jc,this.blendDst=Qc,this.blendEquation=bs,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Ee(0,0,0),this.blendAlpha=0,this.depthFunc=Zs,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=wf,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=ga,this.stencilZFail=ga,this.stencilZPass=ga,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let n=e[t];if(n===void 0){Ce(`Material: parameter '${t}' has value of undefined.`);continue}let i=this[t];if(i===void 0){Ce(`Material: '${t}' is not a property of THREE.${this.type}.`);continue}i&&i.isColor?i.set(n):i&&i.isVector2&&n&&n.isVector2||i&&i.isEuler&&n&&n.isEuler||i&&i.isVector3&&n&&n.isVector3?i.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});let n={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(n.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(n.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(e).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(n.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(n.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(n.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(e).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(e).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(e).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(e).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(e).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(n.clippingPlanes=this.clippingPlanes.map(r=>r.toJSON())),this.rotation!==void 0&&(n.rotation=this.rotation),this.depthPacking!==void 0&&(n.depthPacking=this.depthPacking),this.linewidth!==void 0&&(n.linewidth=this.linewidth),this.linecap!==void 0&&(n.linecap=this.linecap),this.linejoin!==void 0&&(n.linejoin=this.linejoin),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.wireframe!==void 0&&(n.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(n.flatShading=this.flatShading),this.fog!==void 0&&(n.fog=this.fog),Object.keys(this.userData).length>0&&(n.userData=this.userData);function i(r){let o=[];for(let a in r){let l=r[a];delete l.metadata,o.push(l)}return o}if(t){let r=i(e.textures),o=i(e.images);r.length>0&&(n.textures=r),o.length>0&&(n.images=o)}return n}fromJSON(e,t){if(e.uuid!==void 0&&(this.uuid=e.uuid),e.name!==void 0&&(this.name=e.name),e.color!==void 0&&this.color!==void 0&&this.color.setHex(e.color),e.roughness!==void 0&&(this.roughness=e.roughness),e.metalness!==void 0&&(this.metalness=e.metalness),e.sheen!==void 0&&(this.sheen=e.sheen),e.sheenColor!==void 0&&(this.sheenColor=new Ee().setHex(e.sheenColor)),e.sheenRoughness!==void 0&&(this.sheenRoughness=e.sheenRoughness),e.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(e.emissive),e.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(e.specular),e.specularIntensity!==void 0&&(this.specularIntensity=e.specularIntensity),e.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(e.specularColor),e.shininess!==void 0&&(this.shininess=e.shininess),e.clearcoat!==void 0&&(this.clearcoat=e.clearcoat),e.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=e.clearcoatRoughness),e.diffuseRoughness!==void 0&&(this.diffuseRoughness=e.diffuseRoughness),e.dispersion!==void 0&&(this.dispersion=e.dispersion),e.retroreflectivity!==void 0&&(this.retroreflectivity=e.retroreflectivity),e.iridescence!==void 0&&(this.iridescence=e.iridescence),e.iridescenceIOR!==void 0&&(this.iridescenceIOR=e.iridescenceIOR),e.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessMinimum),e.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=e.iridescenceThicknessMaximum),e.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=e.iridescenceThicknessRange[1]),e.transmission!==void 0&&(this.transmission=e.transmission),e.thickness!==void 0&&(this.thickness=e.thickness),e.attenuationDistance!==void 0&&(this.attenuationDistance=e.attenuationDistance),e.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(e.attenuationColor),e.anisotropy!==void 0&&(this.anisotropy=e.anisotropy),e.anisotropyRotation!==void 0&&(this.anisotropyRotation=e.anisotropyRotation),e.fog!==void 0&&(this.fog=e.fog),e.flatShading!==void 0&&(this.flatShading=e.flatShading),e.blending!==void 0&&(this.blending=e.blending),e.combine!==void 0&&(this.combine=e.combine),e.side!==void 0&&(this.side=e.side),e.shadowSide!==void 0&&(this.shadowSide=e.shadowSide),e.opacity!==void 0&&(this.opacity=e.opacity),e.transparent!==void 0&&(this.transparent=e.transparent),e.alphaTest!==void 0&&(this.alphaTest=e.alphaTest),e.alphaHash!==void 0&&(this.alphaHash=e.alphaHash),e.depthFunc!==void 0&&(this.depthFunc=e.depthFunc),e.depthTest!==void 0&&(this.depthTest=e.depthTest),e.depthWrite!==void 0&&(this.depthWrite=e.depthWrite),e.colorWrite!==void 0&&(this.colorWrite=e.colorWrite),e.clippingPlanes!==void 0&&(this.clippingPlanes=e.clippingPlanes.map(n=>new Hn().fromJSON(n))),e.clipIntersection!==void 0&&(this.clipIntersection=e.clipIntersection),e.clipShadows!==void 0&&(this.clipShadows=e.clipShadows),e.depthPacking!==void 0&&(this.depthPacking=e.depthPacking),e.blendSrc!==void 0&&(this.blendSrc=e.blendSrc),e.blendDst!==void 0&&(this.blendDst=e.blendDst),e.blendEquation!==void 0&&(this.blendEquation=e.blendEquation),e.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=e.blendSrcAlpha),e.blendDstAlpha!==void 0&&(this.blendDstAlpha=e.blendDstAlpha),e.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=e.blendEquationAlpha),e.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(e.blendColor),e.blendAlpha!==void 0&&(this.blendAlpha=e.blendAlpha),e.stencilWriteMask!==void 0&&(this.stencilWriteMask=e.stencilWriteMask),e.stencilFunc!==void 0&&(this.stencilFunc=e.stencilFunc),e.stencilRef!==void 0&&(this.stencilRef=e.stencilRef),e.stencilFuncMask!==void 0&&(this.stencilFuncMask=e.stencilFuncMask),e.stencilFail!==void 0&&(this.stencilFail=e.stencilFail),e.stencilZFail!==void 0&&(this.stencilZFail=e.stencilZFail),e.stencilZPass!==void 0&&(this.stencilZPass=e.stencilZPass),e.stencilWrite!==void 0&&(this.stencilWrite=e.stencilWrite),e.wireframe!==void 0&&(this.wireframe=e.wireframe),e.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=e.wireframeLinewidth),e.wireframeLinecap!==void 0&&(this.wireframeLinecap=e.wireframeLinecap),e.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=e.wireframeLinejoin),e.rotation!==void 0&&(this.rotation=e.rotation),e.linewidth!==void 0&&(this.linewidth=e.linewidth),e.linecap!==void 0&&(this.linecap=e.linecap),e.linejoin!==void 0&&(this.linejoin=e.linejoin),e.dashSize!==void 0&&(this.dashSize=e.dashSize),e.gapSize!==void 0&&(this.gapSize=e.gapSize),e.scale!==void 0&&(this.scale=e.scale),e.polygonOffset!==void 0&&(this.polygonOffset=e.polygonOffset),e.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=e.polygonOffsetFactor),e.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=e.polygonOffsetUnits),e.dithering!==void 0&&(this.dithering=e.dithering),e.alphaToCoverage!==void 0&&(this.alphaToCoverage=e.alphaToCoverage),e.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=e.premultipliedAlpha),e.forceSinglePass!==void 0&&(this.forceSinglePass=e.forceSinglePass),e.allowOverride!==void 0&&(this.allowOverride=e.allowOverride),e.visible!==void 0&&(this.visible=e.visible),e.toneMapped!==void 0&&(this.toneMapped=e.toneMapped),e.userData!==void 0&&(this.userData=e.userData),e.vertexColors!==void 0&&(typeof e.vertexColors=="number"?this.vertexColors=e.vertexColors>0:this.vertexColors=e.vertexColors),e.size!==void 0&&(this.size=e.size),e.sizeAttenuation!==void 0&&(this.sizeAttenuation=e.sizeAttenuation),e.map!==void 0&&(this.map=t[e.map]||null),e.matcap!==void 0&&(this.matcap=t[e.matcap]||null),e.alphaMap!==void 0&&(this.alphaMap=t[e.alphaMap]||null),e.bumpMap!==void 0&&(this.bumpMap=t[e.bumpMap]||null),e.bumpScale!==void 0&&(this.bumpScale=e.bumpScale),e.normalMap!==void 0&&(this.normalMap=t[e.normalMap]||null),e.normalMapType!==void 0&&(this.normalMapType=e.normalMapType),e.normalScale!==void 0){let n=e.normalScale;Array.isArray(n)===!1&&(n=[n,n]),this.normalScale=new Le().fromArray(n)}return e.displacementMap!==void 0&&(this.displacementMap=t[e.displacementMap]||null),e.displacementScale!==void 0&&(this.displacementScale=e.displacementScale),e.displacementBias!==void 0&&(this.displacementBias=e.displacementBias),e.roughnessMap!==void 0&&(this.roughnessMap=t[e.roughnessMap]||null),e.metalnessMap!==void 0&&(this.metalnessMap=t[e.metalnessMap]||null),e.emissiveMap!==void 0&&(this.emissiveMap=t[e.emissiveMap]||null),e.emissiveIntensity!==void 0&&(this.emissiveIntensity=e.emissiveIntensity),e.specularMap!==void 0&&(this.specularMap=t[e.specularMap]||null),e.specularIntensityMap!==void 0&&(this.specularIntensityMap=t[e.specularIntensityMap]||null),e.specularColorMap!==void 0&&(this.specularColorMap=t[e.specularColorMap]||null),e.envMap!==void 0&&(this.envMap=t[e.envMap]||null),e.envMapRotation!==void 0&&this.envMapRotation.fromArray(e.envMapRotation),e.envMapIntensity!==void 0&&(this.envMapIntensity=e.envMapIntensity),e.reflectivity!==void 0&&(this.reflectivity=e.reflectivity),e.refractionRatio!==void 0&&(this.refractionRatio=e.refractionRatio),e.lightMap!==void 0&&(this.lightMap=t[e.lightMap]||null),e.lightMapIntensity!==void 0&&(this.lightMapIntensity=e.lightMapIntensity),e.aoMap!==void 0&&(this.aoMap=t[e.aoMap]||null),e.aoMapIntensity!==void 0&&(this.aoMapIntensity=e.aoMapIntensity),e.gradientMap!==void 0&&(this.gradientMap=t[e.gradientMap]||null),e.clearcoatMap!==void 0&&(this.clearcoatMap=t[e.clearcoatMap]||null),e.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=t[e.clearcoatRoughnessMap]||null),e.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=t[e.clearcoatNormalMap]||null),e.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new Le().fromArray(e.clearcoatNormalScale)),e.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=t[e.diffuseRoughnessMap]||null),e.iridescenceMap!==void 0&&(this.iridescenceMap=t[e.iridescenceMap]||null),e.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=t[e.iridescenceThicknessMap]||null),e.transmissionMap!==void 0&&(this.transmissionMap=t[e.transmissionMap]||null),e.thicknessMap!==void 0&&(this.thicknessMap=t[e.thicknessMap]||null),e.anisotropyMap!==void 0&&(this.anisotropyMap=t[e.anisotropyMap]||null),e.sheenColorMap!==void 0&&(this.sheenColorMap=t[e.sheenColorMap]||null),e.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=t[e.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,n=null;if(t!==null){let i=t.length;n=new Array(i);for(let r=0;r!==i;++r)n[r]=t[r].clone()}return this.clippingPlanes=n,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.allowOverride=e.allowOverride,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}};var gi=new F,Ic=new F,Ko=new F,Zo=new F,Vi=class{constructor(e=new F,t=new F(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,gi)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let n=t.dot(this.direction);return n<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=gi.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(gi.copy(this.origin).addScaledVector(this.direction,t),gi.distanceToSquared(e))}distanceSqToSegment(e,t,n,i){Ic.copy(e).add(t).multiplyScalar(.5),Ko.copy(t).sub(e).normalize(),Zo.copy(this.origin).sub(Ic);let r=e.distanceTo(t)*.5,o=-this.direction.dot(Ko),a=Zo.dot(this.direction),l=-Zo.dot(Ko),c=Zo.lengthSq(),h=Math.abs(1-o*o),u,d,f,p;if(h>0)if(u=o*l-a,d=o*a-l,p=r*h,u>=0)if(d>=-p)if(d<=p){let _=1/h;u*=_,d*=_,f=u*(u+o*d+2*a)+d*(o*u+d+2*l)+c}else d=r,u=Math.max(0,-(o*d+a)),f=-u*u+d*(d+2*l)+c;else d=-r,u=Math.max(0,-(o*d+a)),f=-u*u+d*(d+2*l)+c;else d<=-p?(u=Math.max(0,-(-o*r+a)),d=u>0?-r:Math.min(Math.max(-r,-l),r),f=-u*u+d*(d+2*l)+c):d<=p?(u=0,d=Math.min(Math.max(-r,-l),r),f=d*(d+2*l)+c):(u=Math.max(0,-(o*r+a)),d=u>0?r:Math.min(Math.max(-r,-l),r),f=-u*u+d*(d+2*l)+c);else d=o>0?-r:r,u=Math.max(0,-(o*d+a)),f=-u*u+d*(d+2*l)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,u),i&&i.copy(Ic).addScaledVector(Ko,d),f}intersectSphere(e,t){if(e.radius<0)return null;gi.subVectors(e.center,this.origin);let n=gi.dot(this.direction),i=gi.dot(gi)-n*n,r=e.radius*e.radius;if(i>r)return null;let o=Math.sqrt(r-i),a=n-o,l=n+o;return l<0?null:a<0?this.at(l,t):this.at(a,t)}intersectsSphere(e){return e.radius<0?!1:this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(e.normal)+e.constant)/t;return n>=0?n:null}intersectPlane(e,t){let n=this.distanceToPlane(e);return n===null?null:this.at(n,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let n,i,r,o,a,l,c=1/this.direction.x,h=1/this.direction.y,u=1/this.direction.z,d=this.origin;return c>=0?(n=(e.min.x-d.x)*c,i=(e.max.x-d.x)*c):(n=(e.max.x-d.x)*c,i=(e.min.x-d.x)*c),h>=0?(r=(e.min.y-d.y)*h,o=(e.max.y-d.y)*h):(r=(e.max.y-d.y)*h,o=(e.min.y-d.y)*h),n>o||r>i||((r>n||isNaN(n))&&(n=r),(o<i||isNaN(i))&&(i=o),u>=0?(a=(e.min.z-d.z)*u,l=(e.max.z-d.z)*u):(a=(e.max.z-d.z)*u,l=(e.min.z-d.z)*u),n>l||a>i)||((a>n||n!==n)&&(n=a),(l<i||i!==i)&&(i=l),i<0)?null:this.at(n>=0?n:i,t)}intersectsBox(e){return this.intersectBox(e,gi)!==null}intersectTriangle(e,t,n,i,r){let o=this.origin,a=this.direction,l=a.x,c=a.y,h=a.z,u=e.x-o.x,d=e.y-o.y,f=e.z-o.z,p=t.x-o.x,_=t.y-o.y,m=t.z-o.z,g=n.x-o.x,y=n.y-o.y,A=n.z-o.z,v=Math.abs(l),b=Math.abs(c),E=Math.abs(h),x,S,C,R,L,D,k,I,W,O,U,Q;if(v>=b&&v>=E?(C=l,D=u,W=p,Q=g,l>=0?(x=c,S=h,R=d,L=f,k=_,I=m,O=y,U=A):(x=h,S=c,R=f,L=d,k=m,I=_,O=A,U=y)):b>=E?(C=c,D=d,W=_,Q=y,c>=0?(x=h,S=l,R=f,L=u,k=m,I=p,O=A,U=g):(x=l,S=h,R=u,L=f,k=p,I=m,O=g,U=A)):(C=h,D=f,W=m,Q=A,h>=0?(x=l,S=c,R=u,L=d,k=p,I=_,O=g,U=y):(x=c,S=l,R=d,L=u,k=_,I=p,O=y,U=g)),C===0)return null;let B=x/C,j=S/C,Z=1/C,oe=R-B*D,Me=L-j*D,q=k-B*W,ae=I-j*W,ce=O-B*Q,ne=U-j*Q,ie=ce*ae-ne*q,_e=oe*ne-Me*ce,He=q*Me-ae*oe;if(i){if(ie<0||_e<0||He<0)return null}else if((ie<0||_e<0||He<0)&&(ie>0||_e>0||He>0))return null;let be=ie+_e+He;if(be===0)return null;let Ge=Z*(ie*D+_e*W+He*Q);return(be>0?Ge<0:Ge>0)?null:this.at(Ge/be,r)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},tn=class extends Yt{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Ee(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new mn,this.combine=go,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}},Ed=new Oe,os=new Vi,$o=new en,Ad=new F,jo=new F,Jo=new F,Qo=new F,Pc=new F,ea=new F,wd=new F,ta=new F,vt=class extends mt{constructor(e=new Mt,t=new tn){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0?this.morphTargetInfluences=e.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,e.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let i=t[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=i.length;r<o;r++){let a=i[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}getVertexPosition(e,t){let n=this.geometry,i=n.attributes.position,r=n.morphAttributes.position,o=n.morphTargetsRelative;t.fromBufferAttribute(i,e);let a=this.morphTargetInfluences;if(r&&a){ea.set(0,0,0);for(let l=0,c=r.length;l<c;l++){let h=a[l],u=r[l];h!==0&&(Pc.fromBufferAttribute(u,e),o?ea.addScaledVector(Pc,h):ea.addScaledVector(Pc.sub(t),h))}t.add(ea)}return t}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,i=this.material,r=this.matrixWorld;i!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),$o.copy(n.boundingSphere),$o.applyMatrix4(r),os.copy(e.ray).recast(e.near),!($o.containsPoint(os.origin)===!1&&(os.intersectSphere($o,Ad)===null||os.origin.distanceToSquared(Ad)>(e.far-e.near)**2))&&(Ed.copy(r).invert(),os.copy(e.ray).applyMatrix4(Ed),!(n.boundingBox!==null&&os.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(e,t,os)))}_computeIntersections(e,t,n){let i,r=this.geometry,o=this.material,a=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,u=r.attributes.normal,d=r.groups,f=r.drawRange;if(a!==null)if(Array.isArray(o))for(let p=0,_=d.length;p<_;p++){let m=d[p],g=o[m.materialIndex],y=Math.max(m.start,f.start),A=Math.min(a.count,Math.min(m.start+m.count,f.start+f.count));for(let v=y,b=A;v<b;v+=3){let E=a.getX(v),x=a.getX(v+1),S=a.getX(v+2);i=na(this,g,e,n,c,h,u,E,x,S),i&&(i.faceIndex=Math.floor(v/3),i.face.materialIndex=m.materialIndex,t.push(i))}}else{let p=Math.max(0,f.start),_=Math.min(a.count,f.start+f.count);for(let m=p,g=_;m<g;m+=3){let y=a.getX(m),A=a.getX(m+1),v=a.getX(m+2);i=na(this,o,e,n,c,h,u,y,A,v),i&&(i.faceIndex=Math.floor(m/3),t.push(i))}}else if(l!==void 0)if(Array.isArray(o))for(let p=0,_=d.length;p<_;p++){let m=d[p],g=o[m.materialIndex],y=Math.max(m.start,f.start),A=Math.min(l.count,Math.min(m.start+m.count,f.start+f.count));for(let v=y,b=A;v<b;v+=3){let E=v,x=v+1,S=v+2;i=na(this,g,e,n,c,h,u,E,x,S),i&&(i.faceIndex=Math.floor(v/3),i.face.materialIndex=m.materialIndex,t.push(i))}}else{let p=Math.max(0,f.start),_=Math.min(l.count,f.start+f.count);for(let m=p,g=_;m<g;m+=3){let y=m,A=m+1,v=m+2;i=na(this,o,e,n,c,h,u,y,A,v),i&&(i.faceIndex=Math.floor(m/3),t.push(i))}}}};function ug(s,e,t,n,i,r,o,a){let l;if(e.side===Qt?l=n.intersectTriangle(o,r,i,!0,a):l=n.intersectTriangle(i,r,o,e.side===ni,a),l===null)return null;ta.copy(a),ta.applyMatrix4(s.matrixWorld);let c=t.ray.origin.distanceTo(ta);return c<t.near||c>t.far?null:{distance:c,point:ta.clone(),object:s}}function na(s,e,t,n,i,r,o,a,l,c){s.getVertexPosition(a,jo),s.getVertexPosition(l,Jo),s.getVertexPosition(c,Qo);let h=ug(s,e,t,n,jo,Jo,Qo,wd);if(h){let u=new F;_i.getBarycoord(wd,jo,Jo,Qo,u),i&&(h.uv=_i.getInterpolatedAttribute(i,a,l,c,u,new Le)),r&&(h.uv1=_i.getInterpolatedAttribute(r,a,l,c,u,new Le)),o&&(h.normal=_i.getInterpolatedAttribute(o,a,l,c,u,new F),h.normal.dot(n.direction)>0&&h.normal.multiplyScalar(-1));let d={a,b:l,c,normal:new F,materialIndex:0};_i.getNormal(jo,Jo,Qo,d.normal),h.face=d,h.barycoord=u}return h}var Nr=new ot,Rd=new ot,Cd=new ot,dg=new ot,Id=new Oe,ia=new F,Lc=new en,Pd=new Oe,Nc=new Vi,Yr=class extends vt{constructor(e,t){super(e,t),this.isSkinnedMesh=!0,this.type="SkinnedMesh",this.bindMode=zc,this.bindMatrix=new Oe,this.bindMatrixInverse=new Oe,this.boundingBox=null,this.boundingSphere=null}computeBoundingBox(){let e=this.geometry;this.boundingBox===null&&(this.boundingBox=new gn),this.boundingBox.makeEmpty();let t=e.getAttribute("position");for(let n=0;n<t.count;n++)this.getVertexPosition(n,ia),this.boundingBox.expandByPoint(ia)}computeBoundingSphere(){let e=this.geometry;this.boundingSphere===null&&(this.boundingSphere=new en),this.boundingSphere.makeEmpty();let t=e.getAttribute("position");for(let n=0;n<t.count;n++)this.getVertexPosition(n,ia),this.boundingSphere.expandByPoint(ia)}copy(e,t){return super.copy(e,t),this.bindMode=e.bindMode,this.bindMatrix.copy(e.bindMatrix),this.bindMatrixInverse.copy(e.bindMatrixInverse),this.skeleton=e.skeleton,this.boundingBox=e.boundingBox!==null?e.boundingBox.clone():null,this.boundingSphere=e.boundingSphere!==null?e.boundingSphere.clone():null,this}raycast(e,t){let n=this.material,i=this.matrixWorld;n!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),Lc.copy(this.boundingSphere),Lc.applyMatrix4(i),e.ray.intersectsSphere(Lc)!==!1&&(Pd.copy(i).invert(),Nc.copy(e.ray).applyMatrix4(Pd),!(this.boundingBox!==null&&Nc.intersectsBox(this.boundingBox)===!1)&&this._computeIntersections(e,t,Nc)))}getVertexPosition(e,t){return super.getVertexPosition(e,t),this.applyBoneTransform(e,t),t}bind(e,t){this.skeleton=e,t===void 0&&(this.updateMatrixWorld(!0),this.skeleton.calculateInverses(),t=this.matrixWorld),this.bindMatrix.copy(t),this.bindMatrixInverse.copy(t).invert()}pose(){this.skeleton.pose()}normalizeSkinWeights(){let e=new ot,t=this.geometry.attributes.skinWeight;for(let n=0,i=t.count;n<i;n++){e.fromBufferAttribute(t,n);let r=1/e.manhattanLength();r!==1/0?e.multiplyScalar(r):e.set(1,0,0,0),t.setXYZW(n,e.x,e.y,e.z,e.w)}}updateMatrixWorld(e){super.updateMatrixWorld(e),this.bindMode===zc?this.bindMatrixInverse.copy(this.matrixWorld).invert():this.bindMode===Mf?this.bindMatrixInverse.copy(this.bindMatrix).invert():Ce("SkinnedMesh: Unrecognized bindMode: "+this.bindMode)}applyBoneTransform(e,t){let n=this.skeleton,i=this.geometry;Rd.fromBufferAttribute(i.attributes.skinIndex,e),Cd.fromBufferAttribute(i.attributes.skinWeight,e),t.isVector4?(Nr.copy(t),t.set(0,0,0,0)):(Nr.set(t.x,t.y,t.z,1),t.set(0,0,0)),Nr.applyMatrix4(this.bindMatrix);for(let r=0;r<4;r++){let o=Cd.getComponent(r);if(o!==0){let a=Rd.getComponent(r);Id.multiplyMatrices(n.bones[a].matrixWorld,n.boneInverses[a]),t.addScaledVector(dg.copy(Nr).applyMatrix4(Id),o)}}return t.isVector4&&(t.w=Nr.w),t.applyMatrix4(this.bindMatrixInverse)}},rr=class extends mt{constructor(){super(),this.isBone=!0,this.type="Bone"}},or=class extends Pt{constructor(e=null,t=1,n=1,i,r,o,a,l,c=bt,h=bt,u,d){super(null,o,a,l,c,h,i,r,u,d),this.isDataTexture=!0,this.image={data:e,width:t,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}},Ld=new Oe,fg=new Oe,Kr=class s{constructor(e=[],t=[]){this.uuid=si(),this.bones=e.slice(0),this.boneInverses=t,this.boneMatrices=null,this.previousBoneMatrices=null,this.boneTexture=null,this.previousBoneTexture=null,this.init()}init(){let e=this.bones,t=this.boneInverses;if(this.boneMatrices=new Float32Array(e.length*16),t.length===0)this.calculateInverses();else if(e.length!==t.length){Ce("Skeleton: Number of inverse bone matrices does not match amount of bones."),this.boneInverses=[];for(let n=0,i=this.bones.length;n<i;n++)this.boneInverses.push(new Oe)}}calculateInverses(){this.boneInverses.length=0;for(let e=0,t=this.bones.length;e<t;e++){let n=new Oe;this.bones[e]&&n.copy(this.bones[e].matrixWorld).invert(),this.boneInverses.push(n)}}pose(){for(let e=0,t=this.bones.length;e<t;e++){let n=this.bones[e];n&&n.matrixWorld.copy(this.boneInverses[e]).invert()}for(let e=0,t=this.bones.length;e<t;e++){let n=this.bones[e];n&&(n.parent&&n.parent.isBone?(n.matrix.copy(n.parent.matrixWorld).invert(),n.matrix.multiply(n.matrixWorld)):n.matrix.copy(n.matrixWorld),n.matrix.decompose(n.position,n.quaternion,n.scale))}}update(){let e=this.bones,t=this.boneInverses,n=this.boneMatrices,i=this.boneTexture;for(let r=0,o=e.length;r<o;r++){let a=e[r]?e[r].matrixWorld:fg;Ld.multiplyMatrices(a,t[r]),Ld.toArray(n,r*16)}i!==null&&(i.needsUpdate=!0)}clone(){return new s(this.bones,this.boneInverses)}computeBoneTexture(){let e=Math.sqrt(this.bones.length*4);e=Math.ceil(e/4)*4,e=Math.max(e,4);let t=new Float32Array(e*e*4);t.set(this.boneMatrices);let n=new or(t,e,e,wn,xn);return n.needsUpdate=!0,this.boneMatrices=t,this.boneTexture=n,this}getBoneByName(e){for(let t=0,n=this.bones.length;t<n;t++){let i=this.bones[t];if(i.name===e)return i}}dispose(){this.boneTexture!==null&&(this.boneTexture.dispose(),this.boneTexture=null),this.previousBoneTexture!==null&&(this.previousBoneTexture.dispose(),this.previousBoneTexture=null)}fromJSON(e,t){this.uuid=e.uuid;for(let n=0,i=e.bones.length;n<i;n++){let r=e.bones[n],o=t[r];o===void 0&&(Ce("Skeleton: No bone found with UUID:",r),o=new rr),this.bones.push(o),this.boneInverses.push(new Oe().fromArray(e.boneInverses[n]))}return this.init(),this}toJSON(){let e={metadata:{version:4.7,type:"Skeleton",generator:"Skeleton.toJSON"},bones:[],boneInverses:[]};e.uuid=this.uuid;let t=this.bones,n=this.boneInverses;for(let i=0,r=t.length;i<r;i++){let o=t[i];e.bones.push(o.uuid);let a=n[i];e.boneInverses.push(a.toArray())}return e}},Si=class extends yt{constructor(e,t,n,i=1){super(e,t,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=i}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){let e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}},Vs=new Oe,Nd=new Oe,sa=[],Dd=new gn,pg=new Oe,Dr=new vt,Or=new en,ps=class extends vt{constructor(e,t,n){super(e,t),this.isInstancedMesh=!0,this.instanceMatrix=new Si(new Float32Array(n*16),16),this.instanceColor=null,this.morphTexture=null,this.count=n,this.boundingBox=null,this.boundingSphere=null;for(let i=0;i<n;i++)this.setMatrixAt(i,pg)}computeBoundingBox(){let e=this.geometry,t=this.count;this.boundingBox===null&&(this.boundingBox=new gn),e.boundingBox===null&&e.computeBoundingBox(),this.boundingBox.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,Vs),Dd.copy(e.boundingBox).applyMatrix4(Vs),this.boundingBox.union(Dd)}computeBoundingSphere(){let e=this.geometry,t=this.count;this.boundingSphere===null&&(this.boundingSphere=new en),e.boundingSphere===null&&e.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,Vs),Or.copy(e.boundingSphere).applyMatrix4(Vs),this.boundingSphere.union(Or)}copy(e,t){return super.copy(e,t),this.instanceMatrix.copy(e.instanceMatrix),this.morphTexture=e.morphTexture!==null?e.morphTexture.clone():null,this.instanceColor=e.instanceColor!==null?e.instanceColor.clone():null,this.count=e.count,this.boundingBox=e.boundingBox!==null?e.boundingBox.clone():null,this.boundingSphere=e.boundingSphere!==null?e.boundingSphere.clone():null,this}getColorAt(e,t){return this.instanceColor===null?t.setRGB(1,1,1):t.fromArray(this.instanceColor.array,e*3)}getMatrixAt(e,t){return t.fromArray(this.instanceMatrix.array,e*16)}getMorphAt(e,t){let n=t.morphTargetInfluences,i=this.morphTexture.source.data.data,r=n.length+1,o=e*r+1;for(let a=0;a<n.length;a++)n[a]=i[o+a]}raycast(e,t){let n=this.matrixWorld,i=this.count;if(Dr.geometry=this.geometry,Dr.material=this.material,Dr.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),Or.copy(this.boundingSphere),Or.applyMatrix4(n),e.ray.intersectsSphere(Or)!==!1))for(let r=0;r<i;r++){this.getMatrixAt(r,Vs),Nd.multiplyMatrices(n,Vs),Dr.matrixWorld=Nd,Dr.raycast(e,sa);for(let o=0,a=sa.length;o<a;o++){let l=sa[o];l.instanceId=r,l.object=this,t.push(l)}sa.length=0}}setColorAt(e,t){return this.instanceColor===null&&(this.instanceColor=new Si(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),t.toArray(this.instanceColor.array,e*3),this}setMatrixAt(e,t){return t.toArray(this.instanceMatrix.array,e*16),this}setMorphAt(e,t){let n=t.morphTargetInfluences,i=n.length+1;this.morphTexture===null&&(this.morphTexture=new or(new Float32Array(i*this.count),i,this.count,$a,xn));let r=this.morphTexture.source.data.data,o=0;for(let c=0;c<n.length;c++)o+=n[c];let a=this.geometry.morphTargetsRelative?1:1-o,l=i*e;return r[l]=a,r.set(n,l+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.instanceMatrix.dispose(),this.instanceColor!==null&&this.instanceColor.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null)}},as=new en,mg=new Le(.5,.5),ra=new F,Wi=class{constructor(e=new Hn,t=new Hn,n=new Hn,i=new Hn,r=new Hn,o=new Hn){this.planes=[e,t,n,i,r,o]}set(e,t,n,i,r,o){let a=this.planes;return a[0].copy(e),a[1].copy(t),a[2].copy(n),a[3].copy(i),a[4].copy(r),a[5].copy(o),this}copy(e){let t=this.planes;for(let n=0;n<6;n++)t[n].copy(e.planes[n]);return this}setFromProjectionMatrix(e,t=En,n=!1){let i=this.planes,r=e.elements,o=r[0],a=r[1],l=r[2],c=r[3],h=r[4],u=r[5],d=r[6],f=r[7],p=r[8],_=r[9],m=r[10],g=r[11],y=r[12],A=r[13],v=r[14],b=r[15];if(i[0].setComponents(c-o,f-h,g-p,b-y).normalize(),i[1].setComponents(c+o,f+h,g+p,b+y).normalize(),i[2].setComponents(c+a,f+u,g+_,b+A).normalize(),i[3].setComponents(c-a,f-u,g-_,b-A).normalize(),n)i[4].setComponents(l,d,m,v).normalize(),i[5].setComponents(c-l,f-d,g-m,b-v).normalize();else if(i[4].setComponents(c-l,f-d,g-m,b-v).normalize(),t===En)i[5].setComponents(c+l,f+d,g+m,b+v).normalize();else if(t===js)i[5].setComponents(l,d,m,v).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),as.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),as.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(as)}intersectsSprite(e){as.center.set(0,0,0);let t=mg.distanceTo(e.center);return as.radius=.7071067811865476+t,as.applyMatrix4(e.matrixWorld),this.intersectsSphere(as)}intersectsSphere(e){let t=this.planes,n=e.center,i=-e.radius;for(let r=0;r<6;r++)if(t[r].distanceToPoint(n)<i)return!1;return!0}intersectsBox(e){let t=this.planes;for(let n=0;n<6;n++){let i=t[n];if(ra.x=i.normal.x>0?e.max.x:e.min.x,ra.y=i.normal.y>0?e.max.y:e.min.y,ra.z=i.normal.z>0?e.max.z:e.min.z,i.distanceToPoint(ra)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let n=0;n<6;n++)if(t[n].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},Od=new Oe,wa=class s{constructor(){this.coordinateSystem=En,this._frustums=[],this._count=0}setFromArrayCamera(e){let t=e.cameras,n=this._frustums;for(let i=0;i<t.length;i++){let r=t[i];Od.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),n[i]===void 0&&(n[i]=new Wi),n[i].setFromProjectionMatrix(Od,r.coordinateSystem,r.reversedDepth)}return this._count=t.length,this}getFrustum(e){return this._frustums[e]}intersectsObject(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsObject(e))return!0;return!1}intersectsSprite(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSprite(e))return!0;return!1}intersectsSphere(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSphere(e))return!0;return!1}intersectsBox(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsBox(e))return!0;return!1}containsPoint(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].containsPoint(e))return!0;return!1}copy(e){this.coordinateSystem=e.coordinateSystem;let t=this._frustums,n=e._frustums;for(let i=0;i<e._count;i++)t[i]===void 0&&(t[i]=new Wi),t[i].copy(n[i]);return this._count=e._count,this}clone(){return new s().copy(this)}};var Mi=class extends Yt{constructor(e){super(),this.isLineBasicMaterial=!0,this.type="LineBasicMaterial",this.color=new Ee(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.linewidth=e.linewidth,this.linecap=e.linecap,this.linejoin=e.linejoin,this.fog=e.fog,this}},Ra=new F,Ca=new F,Ud=new Oe,Ur=new Vi,oa=new en,Dc=new F,Fd=new F,ms=class extends mt{constructor(e=new Mt,t=new Mi){super(),this.isLine=!0,this.type="Line",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0?this.morphTargetInfluences=e.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,e.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,n=[0];for(let i=1,r=t.count;i<r;i++)Ra.fromBufferAttribute(t,i-1),Ca.fromBufferAttribute(t,i),n[i]=n[i-1],n[i]+=Ra.distanceTo(Ca);e.setAttribute("lineDistance",new it(n,1))}else Ce("Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,i=this.matrixWorld,r=e.params.Line.threshold,o=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),oa.copy(n.boundingSphere),oa.applyMatrix4(i),oa.radius+=r,e.ray.intersectsSphere(oa)===!1)return;Ud.copy(i).invert(),Ur.copy(e.ray).applyMatrix4(Ud);let a=r/((this.scale.x+this.scale.y+this.scale.z)/3),l=a*a,c=this.isLineSegments?2:1,h=n.index,d=n.attributes.position;if(h!==null){let f=Math.max(0,o.start),p=Math.min(h.count,o.start+o.count);for(let _=f,m=p-1;_<m;_+=c){let g=h.getX(_),y=h.getX(_+1),A=aa(this,e,Ur,l,g,y,_);A&&t.push(A)}if(this.isLineLoop){let _=h.getX(p-1),m=h.getX(f),g=aa(this,e,Ur,l,_,m,p-1);g&&t.push(g)}}else{let f=Math.max(0,o.start),p=Math.min(d.count,o.start+o.count);for(let _=f,m=p-1;_<m;_+=c){let g=aa(this,e,Ur,l,_,_+1,_);g&&t.push(g)}if(this.isLineLoop){let _=aa(this,e,Ur,l,p-1,f,p-1);_&&t.push(_)}}}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let i=t[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=i.length;r<o;r++){let a=i[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}};function aa(s,e,t,n,i,r,o){let a=s.geometry.attributes.position;if(Ra.fromBufferAttribute(a,i),Ca.fromBufferAttribute(a,r),t.distanceSqToSegment(Ra,Ca,Dc,Fd)>n)return;Dc.applyMatrix4(s.matrixWorld);let c=e.ray.origin.distanceTo(Dc);if(!(c<e.near||c>e.far))return{distance:c,point:Fd.clone().applyMatrix4(s.matrixWorld),index:o,face:null,faceIndex:null,barycoord:null,object:s}}var zd=new F,Bd=new F,Xi=class extends ms{constructor(e,t){super(e,t),this.isLineSegments=!0,this.type="LineSegments"}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,n=[];for(let i=0,r=t.count;i<r;i+=2)zd.fromBufferAttribute(t,i),Bd.fromBufferAttribute(t,i+1),n[i]=i===0?0:n[i-1],n[i+1]=n[i]+zd.distanceTo(Bd);e.setAttribute("lineDistance",new it(n,1))}else Ce("LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}},Zr=class extends ms{constructor(e,t){super(e,t),this.isLineLoop=!0,this.type="LineLoop"}},ar=class extends Yt{constructor(e){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new Ee(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},kd=new Oe,kc=new Vi,la=new en,ca=new F,$r=class extends mt{constructor(e=new Mt,t=new ar){super(),this.isPoints=!0,this.type="Points",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0?this.morphTargetInfluences=e.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,e.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,i=this.matrixWorld,r=e.params.Points.threshold,o=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),la.copy(n.boundingSphere),la.applyMatrix4(i),la.radius+=r,e.ray.intersectsSphere(la)===!1)return;kd.copy(i).invert(),kc.copy(e.ray).applyMatrix4(kd);let a=r/((this.scale.x+this.scale.y+this.scale.z)/3),l=a*a,c=n.index,u=n.attributes.position;if(c!==null){let d=Math.max(0,o.start),f=Math.min(c.count,o.start+o.count);for(let p=d,_=f;p<_;p++){let m=c.getX(p);ca.fromBufferAttribute(u,m),Hd(ca,m,l,i,e,t,this)}}else{let d=Math.max(0,o.start),f=Math.min(u.count,o.start+o.count);for(let p=d,_=f;p<_;p++)ca.fromBufferAttribute(u,p),Hd(ca,p,l,i,e,t,this)}}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let i=t[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=i.length;r<o;r++){let a=i[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}};function Hd(s,e,t,n,i,r,o){let a=kc.distanceSqToPoint(s);if(a<t){let l=new F;kc.closestPointToPoint(s,l),l.applyMatrix4(n);let c=i.ray.origin.distanceTo(l);if(c<i.near||c>i.far)return;r.push({distance:c,distanceToRay:Math.sqrt(a),point:l,index:e,face:null,faceIndex:null,barycoord:null,object:o})}}var jr=class extends Pt{constructor(e=[],t=Ts,n,i,r,o,a,l,c,h){super(e,t,n,i,r,o,a,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},Jr=class extends Pt{constructor(e,t,n,i,r,o,a,l,c){super(e,t,n,i,r,o,a,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}};var bi=class extends Pt{constructor(e,t,n=Wn,i,r,o,a=bt,l=bt,c,h=vi,u=1){if(h!==vi&&h!==Pi)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let d={width:e,height:t,depth:u};super(d,i,r,o,a,l,h,n,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new er(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return t.compareFunction=this.compareFunction,t}},Qr=class extends bi{constructor(e,t=Wn,n=Ts,i,r,o=bt,a=bt,l,c=vi){let h={width:e,height:e,depth:1},u=[h,h,h,h,h,h];super(e,e,t,n,i,r,o,a,l,c),this.image=u,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(e){this.image=e}},eo=class extends Pt{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}},Vn=class s extends Mt{constructor(e=1,t=1,n=1,i=1,r=1,o=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:n,widthSegments:i,heightSegments:r,depthSegments:o};let a=this;i=Math.floor(i),r=Math.floor(r),o=Math.floor(o);let l=[],c=[],h=[],u=[],d=0,f=0;p("z","y","x",-1,-1,n,t,e,o,r,0),p("z","y","x",1,-1,n,t,-e,o,r,1),p("x","z","y",1,1,e,n,t,i,o,2),p("x","z","y",1,-1,e,n,-t,i,o,3),p("x","y","z",1,-1,e,t,n,i,r,4),p("x","y","z",-1,-1,e,t,-n,i,r,5),this.setIndex(l),this.setAttribute("position",new it(c,3)),this.setAttribute("normal",new it(h,3)),this.setAttribute("uv",new it(u,2));function p(_,m,g,y,A,v,b,E,x,S,C){let R=v/x,L=b/S,D=v/2,k=b/2,I=E/2,W=x+1,O=S+1,U=0,Q=0,B=new F;for(let j=0;j<O;j++){let Z=j*L-k;for(let oe=0;oe<W;oe++){let Me=oe*R-D;B[_]=Me*y,B[m]=Z*A,B[g]=I,c.push(B.x,B.y,B.z),B[_]=0,B[m]=0,B[g]=E>0?1:-1,h.push(B.x,B.y,B.z),u.push(oe/x),u.push(1-j/S),U+=1}}for(let j=0;j<S;j++)for(let Z=0;Z<x;Z++){let oe=d+Z+W*j,Me=d+Z+W*(j+1),q=d+(Z+1)+W*(j+1),ae=d+(Z+1)+W*j;l.push(oe,Me,ae),l.push(Me,q,ae),Q+=6}a.addGroup(f,Q,C),f+=Q,d+=U}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}},to=class s extends Mt{constructor(e=1,t=1,n=4,i=8,r=1){super(),this.type="CapsuleGeometry",this.parameters={radius:e,height:t,capSegments:n,radialSegments:i,heightSegments:r},t=Math.max(0,t),n=Math.max(1,Math.floor(n)),i=Math.max(3,Math.floor(i)),r=Math.max(1,Math.floor(r));let o=[],a=[],l=[],c=[],h=t/2,u=Math.PI/2*e,d=t,f=2*u+d,p=n*2+r,_=i+1,m=new F,g=new F;for(let y=0;y<=p;y++){let A=0,v=0,b=0,E=0;if(y<=n){let C=y/n,R=C*Math.PI/2;v=-h-e*Math.cos(R),b=e*Math.sin(R),E=-e*Math.cos(R),A=C*u}else if(y<=n+r){let C=(y-n)/r;v=-h+C*t,b=e,E=0,A=u+C*d}else{let C=(y-n-r)/n,R=C*Math.PI/2;v=h+e*Math.sin(R),b=e*Math.cos(R),E=e*Math.sin(R),A=u+d+C*u}let x=Math.max(0,Math.min(1,A/f)),S=0;y===0?S=.5/i:y===p&&(S=-.5/i);for(let C=0;C<=i;C++){let R=C/i,L=R*Math.PI*2,D=Math.sin(L),k=Math.cos(L);g.x=-b*k,g.y=v,g.z=b*D,a.push(g.x,g.y,g.z),m.set(-b*k,E,b*D),m.normalize(),l.push(m.x,m.y,m.z),c.push(R+S,x)}if(y>0){let C=(y-1)*_;for(let R=0;R<i;R++){let L=C+R,D=C+R+1,k=y*_+R,I=y*_+R+1;o.push(L,D,k),o.push(D,I,k)}}}this.setIndex(o),this.setAttribute("position",new it(a,3)),this.setAttribute("normal",new it(l,3)),this.setAttribute("uv",new it(c,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.radius,e.height,e.capSegments,e.radialSegments,e.heightSegments)}};var qi=class s extends Mt{constructor(e=1,t=1,n=1,i=32,r=1,o=!1,a=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:t,height:n,radialSegments:i,heightSegments:r,openEnded:o,thetaStart:a,thetaLength:l};let c=this;i=Math.floor(i),r=Math.floor(r);let h=[],u=[],d=[],f=[],p=0,_=[],m=n/2,g=0;y(),o===!1&&(e>0&&A(!0),t>0&&A(!1)),this.setIndex(h),this.setAttribute("position",new it(u,3)),this.setAttribute("normal",new it(d,3)),this.setAttribute("uv",new it(f,2));function y(){let v=new F,b=new F,E=0,x=(t-e)/n;for(let S=0;S<=r;S++){let C=[],R=S/r,L=R*(t-e)+e;for(let D=0;D<=i;D++){let k=D/i,I=k*l+a,W=Math.sin(I),O=Math.cos(I);b.x=L*W,b.y=-R*n+m,b.z=L*O,u.push(b.x,b.y,b.z),v.set(W,x,O).normalize(),d.push(v.x,v.y,v.z),f.push(k,1-R),C.push(p++)}_.push(C)}for(let S=0;S<i;S++)for(let C=0;C<r;C++){let R=_[C][S],L=_[C+1][S],D=_[C+1][S+1],k=_[C][S+1];(e>0||C!==0)&&(h.push(R,L,k),E+=3),(t>0||C!==r-1)&&(h.push(L,D,k),E+=3)}c.addGroup(g,E,0),g+=E}function A(v){let b=p,E=new Le,x=new F,S=0,C=v===!0?e:t,R=v===!0?1:-1;for(let D=1;D<=i;D++)u.push(0,m*R,0),d.push(0,R,0),f.push(.5,.5),p++;let L=p;for(let D=0;D<=i;D++){let I=D/i*l+a,W=Math.cos(I),O=Math.sin(I);x.x=C*O,x.y=m*R,x.z=C*W,u.push(x.x,x.y,x.z),d.push(0,R,0),E.x=W*.5+.5,E.y=O*.5*R+.5,f.push(E.x,E.y),p++}for(let D=0;D<i;D++){let k=b+D,I=L+D;v===!0?h.push(I,I+1,k):h.push(I+1,I,k),S+=3}c.addGroup(g,S,v===!0?1:2),g+=S}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},$n=class s extends qi{constructor(e=1,t=1,n=32,i=1,r=!1,o=0,a=Math.PI*2){super(0,e,t,n,i,r,o,a),this.type="ConeGeometry",this.parameters={radius:e,height:t,radialSegments:n,heightSegments:i,openEnded:r,thetaStart:o,thetaLength:a}}static fromJSON(e){return new s(e.radius,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},no=class s extends Mt{constructor(e=[],t=[],n=1,i=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:e,indices:t,radius:n,detail:i};let r=[],o=[];a(i),c(n),h(),this.setAttribute("position",new it(r,3)),this.setAttribute("normal",new it(r.slice(),3)),this.setAttribute("uv",new it(o,2)),i===0?this.computeVertexNormals():this.normalizeNormals();function a(y){let A=new F,v=new F,b=new F;for(let E=0;E<t.length;E+=3)f(t[E+0],A),f(t[E+1],v),f(t[E+2],b),l(A,v,b,y)}function l(y,A,v,b){let E=b+1,x=[];for(let S=0;S<=E;S++){x[S]=[];let C=y.clone().lerp(v,S/E),R=A.clone().lerp(v,S/E),L=E-S;for(let D=0;D<=L;D++)D===0&&S===E?x[S][D]=C:x[S][D]=C.clone().lerp(R,D/L)}for(let S=0;S<E;S++)for(let C=0;C<2*(E-S)-1;C++){let R=Math.floor(C/2);C%2===0?(d(x[S][R+1]),d(x[S+1][R]),d(x[S][R])):(d(x[S][R+1]),d(x[S+1][R+1]),d(x[S+1][R]))}}function c(y){let A=new F;for(let v=0;v<r.length;v+=3)A.x=r[v+0],A.y=r[v+1],A.z=r[v+2],A.normalize().multiplyScalar(y),r[v+0]=A.x,r[v+1]=A.y,r[v+2]=A.z}function h(){let y=new F;for(let A=0;A<r.length;A+=3){y.x=r[A+0],y.y=r[A+1],y.z=r[A+2];let v=m(y)/2/Math.PI+.5,b=g(y)/Math.PI+.5;o.push(v,1-b)}p(),u()}function u(){for(let y=0;y<o.length;y+=6){let A=o[y+0],v=o[y+2],b=o[y+4],E=Math.max(A,v,b),x=Math.min(A,v,b);E>.9&&x<.1&&(A<.2&&(o[y+0]+=1),v<.2&&(o[y+2]+=1),b<.2&&(o[y+4]+=1))}}function d(y){r.push(y.x,y.y,y.z)}function f(y,A){let v=y*3;A.x=e[v+0],A.y=e[v+1],A.z=e[v+2]}function p(){let y=new F,A=new F,v=new F,b=new F,E=new Le,x=new Le,S=new Le;for(let C=0,R=0;C<r.length;C+=9,R+=6){y.set(r[C+0],r[C+1],r[C+2]),A.set(r[C+3],r[C+4],r[C+5]),v.set(r[C+6],r[C+7],r[C+8]),E.set(o[R+0],o[R+1]),x.set(o[R+2],o[R+3]),S.set(o[R+4],o[R+5]),b.copy(y).add(A).add(v).divideScalar(3);let L=m(b);_(E,R+0,y,L),_(x,R+2,A,L),_(S,R+4,v,L)}}function _(y,A,v,b){b<0&&y.x===1&&(o[A]=y.x-1),v.x===0&&v.z===0&&(o[A]=b/2/Math.PI+.5)}function m(y){return Math.atan2(y.z,-y.x)}function g(y){return Math.atan2(-y.y,Math.sqrt(y.x*y.x+y.z*y.z))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.vertices,e.indices,e.radius,e.detail)}},io=class s extends no{constructor(e=1,t=0){let n=(1+Math.sqrt(5))/2,i=1/n,r=[-1,-1,-1,-1,-1,1,-1,1,-1,-1,1,1,1,-1,-1,1,-1,1,1,1,-1,1,1,1,0,-i,-n,0,-i,n,0,i,-n,0,i,n,-i,-n,0,-i,n,0,i,-n,0,i,n,0,-n,0,-i,n,0,-i,-n,0,i,n,0,i],o=[3,11,7,3,7,15,3,15,13,7,19,17,7,17,6,7,6,15,17,4,8,17,8,10,17,10,6,8,0,16,8,16,2,8,2,10,0,12,1,0,1,18,0,18,16,6,10,2,6,2,13,6,13,15,2,16,18,2,18,3,2,3,13,18,1,9,18,9,11,18,11,3,4,14,12,4,12,0,4,0,8,11,9,5,11,5,19,11,19,7,19,5,14,19,14,4,19,4,17,1,12,14,1,14,5,1,5,9];super(r,o,e,t),this.type="DodecahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new s(e.radius,e.detail)}},ha=new F,ua=new F,Oc=new F,da=new _i,so=class extends Mt{constructor(e=null,t=1){if(super(),this.type="EdgesGeometry",this.parameters={geometry:e,thresholdAngle:t},e!==null){let i=Math.pow(10,4),r=Math.cos(Ys*t),o=e.getIndex(),a=e.getAttribute("position"),l=o?o.count:a.count,c=[0,0,0],h=["a","b","c"],u=new Array(3),d=new Map,f=[];for(let p=0;p<l;p+=3){o?(c[0]=o.getX(p),c[1]=o.getX(p+1),c[2]=o.getX(p+2)):(c[0]=p,c[1]=p+1,c[2]=p+2);let{a:_,b:m,c:g}=da;if(_.fromBufferAttribute(a,c[0]),m.fromBufferAttribute(a,c[1]),g.fromBufferAttribute(a,c[2]),da.getNormal(Oc),u[0]=`${Math.round(_.x*i)},${Math.round(_.y*i)},${Math.round(_.z*i)}`,u[1]=`${Math.round(m.x*i)},${Math.round(m.y*i)},${Math.round(m.z*i)}`,u[2]=`${Math.round(g.x*i)},${Math.round(g.y*i)},${Math.round(g.z*i)}`,!(u[0]===u[1]||u[1]===u[2]||u[2]===u[0]))for(let y=0;y<3;y++){let A=(y+1)%3,v=u[y],b=u[A],E=da[h[y]],x=da[h[A]],S=`${v}_${b}`,C=`${b}_${v}`,R=d.get(C);R?(Oc.dot(R.normal)<=r&&(f.push(E.x,E.y,E.z),f.push(x.x,x.y,x.z)),d.set(C,null)):d.has(S)||d.set(S,{index0:c[y],index1:c[A],normal:Oc.clone()})}}for(let p of d.values())if(p){let{index0:_,index1:m}=p;ha.fromBufferAttribute(a,_),ua.fromBufferAttribute(a,m),f.push(ha.x,ha.y,ha.z),f.push(ua.x,ua.y,ua.z)}this.setAttribute("position",new it(f,3))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}};var lr=class s extends no{constructor(e=1,t=0){let n=(1+Math.sqrt(5))/2,i=[-1,n,0,1,n,0,-1,-n,0,1,-n,0,0,-1,n,0,1,n,0,-1,-n,0,1,-n,n,0,-1,n,0,1,-n,0,-1,-n,0,1],r=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];super(i,r,e,t),this.type="IcosahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new s(e.radius,e.detail)}};var gs=class s extends Mt{constructor(e=1,t=1,n=1,i=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:n,heightSegments:i};let r=e/2,o=t/2,a=Math.floor(n),l=Math.floor(i),c=a+1,h=l+1,u=e/a,d=t/l,f=[],p=[],_=[],m=[];for(let g=0;g<h;g++){let y=g*d-o;for(let A=0;A<c;A++){let v=A*u-r;p.push(v,-y,0),_.push(0,0,1),m.push(A/a),m.push(1-g/l)}}for(let g=0;g<l;g++)for(let y=0;y<a;y++){let A=y+c*g,v=y+c*(g+1),b=y+1+c*(g+1),E=y+1+c*g;f.push(A,v,E),f.push(v,b,E)}this.setIndex(f),this.setAttribute("position",new it(p,3)),this.setAttribute("normal",new it(_,3)),this.setAttribute("uv",new it(m,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.width,e.height,e.widthSegments,e.heightSegments)}};var xs=class s extends Mt{constructor(e=1,t=32,n=16,i=0,r=Math.PI*2,o=0,a=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:e,widthSegments:t,heightSegments:n,phiStart:i,phiLength:r,thetaStart:o,thetaLength:a},t=Math.max(3,Math.floor(t)),n=Math.max(2,Math.floor(n));let l=Math.min(o+a,Math.PI),c=0,h=[],u=new F,d=new F,f=[],p=[],_=[],m=[];for(let g=0;g<=n;g++){let y=[],A=g/n,v=o+A*a,b=e*Math.cos(v),E=Math.sqrt(e*e-b*b),x=0;g===0&&o===0?x=.5/t:g===n&&l===Math.PI&&(x=-.5/t);for(let S=0;S<=t;S++){let C=S/t,R=i+C*r;u.x=-E*Math.cos(R),u.y=b,u.z=E*Math.sin(R),p.push(u.x,u.y,u.z),d.copy(u).normalize(),_.push(d.x,d.y,d.z),m.push(C+x,1-A),y.push(c++)}h.push(y)}for(let g=0;g<n;g++)for(let y=0;y<t;y++){let A=h[g][y+1],v=h[g][y],b=h[g+1][y],E=h[g+1][y+1];(g!==0||o>0)&&f.push(A,v,E),(g!==n-1||l<Math.PI)&&f.push(v,b,E)}this.setIndex(f),this.setAttribute("position",new it(p,3)),this.setAttribute("normal",new it(_,3)),this.setAttribute("uv",new it(m,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}};function ws(s){let e={};for(let t in s){e[t]={};for(let n in s[t]){let i=s[t][n];if(Gd(i))i.isRenderTargetTexture?(Ce("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][n]=null):e[t][n]=i.clone();else if(Array.isArray(i))if(Gd(i[0])){let r=[];for(let o=0,a=i.length;o<a;o++)r[o]=i[o].clone();e[t][n]=r}else e[t][n]=i.slice();else e[t][n]=i}}return e}function Kt(s){let e={};for(let t=0;t<s.length;t++){let n=ws(s[t]);for(let i in n)e[i]=n[i]}return e}function Gd(s){return s&&(s.isColor||s.isMatrix3||s.isMatrix4||s.isVector2||s.isVector3||s.isVector4||s.isTexture||s.isQuaternion)}function gg(s){let e=[];for(let t=0;t<s.length;t++)e.push(s[t].clone());return e}function bh(s){let e=s.getRenderTarget();return e===null?s.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:Ze.workingColorSpace}var zf={clone:ws,merge:Kt},xg=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,_g=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,jn=class extends Yt{constructor(e){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=xg,this.fragmentShader=_g,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=ws(e.uniforms),this.uniformsGroups=gg(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this.defaultAttributeValues=Object.assign({},e.defaultAttributeValues),this.index0AttributeName=e.index0AttributeName,this.uniformsNeedUpdate=e.uniformsNeedUpdate,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let i in this.uniforms){let o=this.uniforms[i].value;o&&o.isTexture?t.uniforms[i]={type:"t",value:o.toJSON(e).uuid}:o&&o.isColor?t.uniforms[i]={type:"c",value:o.getHex()}:o&&o.isVector2?t.uniforms[i]={type:"v2",value:o.toArray()}:o&&o.isVector3?t.uniforms[i]={type:"v3",value:o.toArray()}:o&&o.isVector4?t.uniforms[i]={type:"v4",value:o.toArray()}:o&&o.isMatrix3?t.uniforms[i]={type:"m3",value:o.toArray()}:o&&o.isMatrix4?t.uniforms[i]={type:"m4",value:o.toArray()}:t.uniforms[i]={value:o}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let n={};for(let i in this.extensions)this.extensions[i]===!0&&(n[i]=!0);return Object.keys(n).length>0&&(t.extensions=n),t}fromJSON(e,t){if(super.fromJSON(e,t),e.uniforms!==void 0)for(let n in e.uniforms){let i=e.uniforms[n];switch(this.uniforms[n]={},i.type){case"t":this.uniforms[n].value=t[i.value]||null;break;case"c":this.uniforms[n].value=new Ee().setHex(i.value);break;case"v2":this.uniforms[n].value=new Le().fromArray(i.value);break;case"v3":this.uniforms[n].value=new F().fromArray(i.value);break;case"v4":this.uniforms[n].value=new ot().fromArray(i.value);break;case"m3":this.uniforms[n].value=new Ue().fromArray(i.value);break;case"m4":this.uniforms[n].value=new Oe().fromArray(i.value);break;default:this.uniforms[n].value=i.value}}if(e.defines!==void 0&&(this.defines=e.defines),e.vertexShader!==void 0&&(this.vertexShader=e.vertexShader),e.fragmentShader!==void 0&&(this.fragmentShader=e.fragmentShader),e.glslVersion!==void 0&&(this.glslVersion=e.glslVersion),e.extensions!==void 0)for(let n in e.extensions)this.extensions[n]=e.extensions[n];return e.lights!==void 0&&(this.lights=e.lights),e.clipping!==void 0&&(this.clipping=e.clipping),this}},Ia=class extends jn{constructor(e){super(e),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}},Ti=class extends Yt{constructor(e){super(),this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new Ee(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Ee(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=yr,this.normalScale=new Le(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new mn,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:""},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},Jt=class extends Ti{constructor(e){super(),this.isMeshPhysicalMaterial=!0,this.defines={STANDARD:"",PHYSICAL:""},this.type="MeshPhysicalMaterial",this.anisotropyRotation=0,this.anisotropyMap=null,this.clearcoatMap=null,this.clearcoatRoughness=0,this.clearcoatRoughnessMap=null,this.clearcoatNormalScale=new Le(1,1),this.clearcoatNormalMap=null,this.diffuseRoughnessMap=null,this.ior=1.5,Object.defineProperty(this,"reflectivity",{get:function(){return je(2.5*(this.ior-1)/(this.ior+1),0,1)},set:function(t){this.ior=(1+.4*t)/(1-.4*t)}}),this.iridescenceMap=null,this.iridescenceIOR=1.3,this.iridescenceThicknessMinimum=100,this.iridescenceThicknessMaximum=400,this.iridescenceThicknessMap=null,this.sheenColor=new Ee(0),this.sheenColorMap=null,this.sheenRoughness=1,this.sheenRoughnessMap=null,this.transmissionMap=null,this.thickness=0,this.thicknessMap=null,this.attenuationDistance=1/0,this.attenuationColor=new Ee(1,1,1),this.specularIntensity=1,this.specularIntensityMap=null,this.specularColor=new Ee(1,1,1),this.specularColorMap=null,this._anisotropy=0,this._clearcoat=0,this._diffuseRoughness=0,this._dispersion=0,this._iridescence=0,this._retroreflectivity=0,this._sheen=0,this._transmission=0,this.setValues(e)}get anisotropy(){return this._anisotropy}set anisotropy(e){this._anisotropy>0!=e>0&&this.version++,this._anisotropy=e}get clearcoat(){return this._clearcoat}set clearcoat(e){this._clearcoat>0!=e>0&&this.version++,this._clearcoat=e}get diffuseRoughness(){return this._diffuseRoughness}set diffuseRoughness(e){this._diffuseRoughness>0!=e>0&&this.version++,this._diffuseRoughness=e}get iridescence(){return this._iridescence}set iridescence(e){this._iridescence>0!=e>0&&this.version++,this._iridescence=e}get dispersion(){return this._dispersion}set dispersion(e){this._dispersion>0!=e>0&&this.version++,this._dispersion=e}get retroreflectivity(){return this._retroreflectivity}set retroreflectivity(e){this._retroreflectivity>0!=e>0&&this.version++,this._retroreflectivity=e}get sheen(){return this._sheen}set sheen(e){this._sheen>0!=e>0&&this.version++,this._sheen=e}get transmission(){return this._transmission}set transmission(e){this._transmission>0!=e>0&&this.version++,this._transmission=e}get iridescenceThicknessRange(){return hs('MeshPhysicalMaterial: The "iridescenceThicknessRange" property has been replaced by "iridescenceThicknessMinimum" and "iridescenceThicknessMaximum".'),[this.iridescenceThicknessMinimum,this.iridescenceThicknessMaximum]}set iridescenceThicknessRange(e){hs('MeshPhysicalMaterial: The "iridescenceThicknessRange" property has been replaced by "iridescenceThicknessMinimum" and "iridescenceThicknessMaximum".'),this.iridescenceThicknessMinimum=e[0],this.iridescenceThicknessMaximum=e[1]}copy(e){return super.copy(e),this.defines={STANDARD:"",PHYSICAL:""},this.anisotropy=e.anisotropy,this.anisotropyRotation=e.anisotropyRotation,this.anisotropyMap=e.anisotropyMap,this.clearcoat=e.clearcoat,this.clearcoatMap=e.clearcoatMap,this.clearcoatRoughness=e.clearcoatRoughness,this.clearcoatRoughnessMap=e.clearcoatRoughnessMap,this.clearcoatNormalMap=e.clearcoatNormalMap,this.clearcoatNormalScale.copy(e.clearcoatNormalScale),this.diffuseRoughness=e.diffuseRoughness,this.diffuseRoughnessMap=e.diffuseRoughnessMap,this.dispersion=e.dispersion,this.ior=e.ior,this.iridescence=e.iridescence,this.iridescenceMap=e.iridescenceMap,this.iridescenceIOR=e.iridescenceIOR,this.iridescenceThicknessMinimum=e.iridescenceThicknessMinimum,this.iridescenceThicknessMaximum=e.iridescenceThicknessMaximum,this.iridescenceThicknessMap=e.iridescenceThicknessMap,this.retroreflectivity=e.retroreflectivity,this.sheen=e.sheen,this.sheenColor.copy(e.sheenColor),this.sheenColorMap=e.sheenColorMap,this.sheenRoughness=e.sheenRoughness,this.sheenRoughnessMap=e.sheenRoughnessMap,this.transmission=e.transmission,this.transmissionMap=e.transmissionMap,this.thickness=e.thickness,this.thicknessMap=e.thicknessMap,this.attenuationDistance=e.attenuationDistance,this.attenuationColor.copy(e.attenuationColor),this.specularIntensity=e.specularIntensity,this.specularIntensityMap=e.specularIntensityMap,this.specularColor.copy(e.specularColor),this.specularColorMap=e.specularColorMap,this}},ro=class extends Yt{constructor(e){super(),this.isMeshPhongMaterial=!0,this.type="MeshPhongMaterial",this.color=new Ee(16777215),this.specular=new Ee(1118481),this.shininess=30,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Ee(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=yr,this.normalScale=new Le(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new mn,this.combine=go,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.specular.copy(e.specular),this.shininess=e.shininess,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.envMapIntensity=e.envMapIntensity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}};var Jn=class extends Yt{constructor(e){super(),this.isMeshLambertMaterial=!0,this.type="MeshLambertMaterial",this.color=new Ee(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Ee(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=yr,this.normalScale=new Le(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new mn,this.combine=go,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.envMapIntensity=e.envMapIntensity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},Pa=class extends Yt{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=Ef,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},La=class extends Yt{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function Gi(s,e){return!s||s.constructor===e?s:typeof e.BYTES_PER_ELEMENT=="number"?new e(s):Array.prototype.slice.call(s)}function Fr(s){return s!==void 0&&s.inTangents!==void 0&&s.outTangents!==void 0}function yg(s){function e(i,r){return s[i]-s[r]}let t=s.length,n=new Array(t);for(let i=0;i!==t;++i)n[i]=i;return n.sort(e),n}function Vd(s,e,t){let n=s.length,i=new s.constructor(n);for(let r=0,o=0;o!==n;++r){let a=t[r]*e;for(let l=0;l!==e;++l)i[o++]=s[a+l]}return i}function vg(s,e,t,n){let i=1,r=s[0];for(;r!==void 0&&r[n]===void 0;)r=s[i++];if(r===void 0)return;let o=r[n];if(o!==void 0)if(Array.isArray(o))do o=r[n],o!==void 0&&(e.push(r.time),t.push(...o)),r=s[i++];while(r!==void 0);else if(o.toArray!==void 0)do o=r[n],o!==void 0&&(e.push(r.time),o.toArray(t,t.length)),r=s[i++];while(r!==void 0);else do o=r[n],o!==void 0&&(e.push(r.time),t.push(o)),r=s[i++];while(r!==void 0)}var Qn=class{constructor(e,t,n,i){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=i!==void 0?i:new t.constructor(n),this.sampleValues=t,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,n=this._cachedIndex,i=t[n],r=t[n-1];e:{t:{let o;n:{i:if(!(e<i)){for(let a=n+2;;){if(i===void 0){if(e<r)break i;return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===a)break;if(r=i,i=t[++n],e<i)break t}o=t.length;break n}if(!(e>=r)){let a=t[1];e<a&&(n=2,r=a);for(let l=n-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===l)break;if(i=r,r=t[--n-1],e>=r)break t}o=n,n=0;break n}break e}for(;n<o;){let a=n+o>>>1;e<t[a]?o=a:n=a+1}if(i=t[n],r=t[n-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===void 0)return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,r,i)}return this.interpolate_(n,r,e,i)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,i=this.valueSize,r=e*i;for(let o=0;o!==i;++o)t[o]=n[r+o];return t}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},Na=class extends Qn{constructor(e,t,n,i){super(e,t,n,i),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:ls,endingEnd:ls}}intervalChanged_(e,t,n){let i=this.parameterPositions,r=e-2,o=e+1,a=i[r],l=i[o];if(a===void 0)switch(this.getSettings_().endingStart){case cs:r=e,a=2*t-n;break;case Br:r=i.length-2,a=t+i[r]-i[r+1];break;default:r=e,a=n}if(l===void 0)switch(this.getSettings_().endingEnd){case cs:o=e,l=2*n-t;break;case Br:o=1,l=n+i[1]-i[0];break;default:o=e-1,l=t}let c=(n-t)*.5,h=this.valueSize;this._weightPrev=c/(t-a),this._weightNext=c/(l-n),this._offsetPrev=r*h,this._offsetNext=o*h}interpolate_(e,t,n,i){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=e*a,c=l-a,h=this._offsetPrev,u=this._offsetNext,d=this._weightPrev,f=this._weightNext,p=(n-t)/(i-t),_=p*p,m=_*p,g=-d*m+2*d*_-d*p,y=(1+d)*m+(-1.5-2*d)*_+(-.5+d)*p+1,A=(-1-f)*m+(1.5+f)*_+.5*p,v=f*m-f*_;for(let b=0;b!==a;++b)r[b]=g*o[h+b]+y*o[c+b]+A*o[l+b]+v*o[u+b];return r}},oo=class extends Qn{constructor(e,t,n,i){super(e,t,n,i)}interpolate_(e,t,n,i){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=e*a,c=l-a,h=(n-t)/(i-t),u=1-h;for(let d=0;d!==a;++d)r[d]=o[c+d]*u+o[l+d]*h;return r}},Da=class extends Qn{constructor(e,t,n,i){super(e,t,n,i)}interpolate_(e){return this.copySampleValue_(e-1)}},Oa=class extends Qn{interpolate_(e,t,n,i){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=e*a,c=l-a,h=this.inTangents,u=this.outTangents;if(!h||!u){let p=(n-t)/(i-t),_=1-p;for(let m=0;m!==a;++m)r[m]=o[c+m]*_+o[l+m]*p;return r}let d=a*2,f=e-1;for(let p=0;p!==a;++p){let _=o[c+p],m=o[l+p],g=f*d+p*2,y=u[g],A=u[g+1],v=e*d+p*2,b=h[v],E=h[v+1],x=Mg(n,t,y,b,i);r[p]=Bf(x,_,A,E,m)}return r}};function Bf(s,e,t,n,i){let r=1-s;return r*r*r*e+3*r*r*s*t+3*r*s*s*n+s*s*s*i}function Sg(s,e,t,n,i){let r=1-s;return 3*r*r*(t-e)+6*r*s*(n-t)+3*s*s*(i-n)}function Mg(s,e,t,n,i){let r=(s-e)/(i-e);for(let o=0;o<8;o++){let a=Bf(r,e,t,n,i)-s;if(Math.abs(a)<1e-10)break;let l=Sg(r,e,t,n,i);if(Math.abs(l)<1e-10)break;r=Math.max(0,Math.min(1,r-a/l))}return r}var nn=class{constructor(e,t,n,i){if(e===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(t===void 0||t.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=Gi(t,this.TimeBufferType),this.values=Gi(n,this.ValueBufferType),this.setInterpolation(i||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,n;if(t.toJSON!==this.toJSON)n=t.toJSON(e);else{n={name:e.name,times:Gi(e.times,Array),values:Gi(e.values,Array)};let i=e.getInterpolation();i!==e.DefaultInterpolation&&(n.interpolation=i),Fr(e.settings)&&(n.settings={inTangents:Gi(e.settings.inTangents,Array),outTangents:Gi(e.settings.outTangents,Array)})}return n.type=e.ValueTypeName,n}InterpolantFactoryMethodDiscrete(e){return new Da(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new oo(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new Na(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodBezier(e){let t=new Oa(this.times,this.values,this.getValueSize(),e);return this.settings&&(t.inTangents=this.settings.inTangents,t.outTangents=this.settings.outTangents),t}setInterpolation(e){let t;switch(e){case us:t=this.InterpolantFactoryMethodDiscrete;break;case ds:t=this.InterpolantFactoryMethodLinear;break;case ma:t=this.InterpolantFactoryMethodSmooth;break;case Bc:t=this.InterpolantFactoryMethodBezier;break}if(t===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(n);return Ce("KeyframeTrack:",n),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return us;case this.InterpolantFactoryMethodLinear:return ds;case this.InterpolantFactoryMethodSmooth:return ma;case this.InterpolantFactoryMethodBezier:return Bc}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let n=0,i=t.length;n!==i;++n)t[n]+=e;Fr(this.settings)&&(Wd(this.settings.inTangents,e),Wd(this.settings.outTangents,e))}return this}scale(e){if(e!==1){let t=this.times;for(let n=0,i=t.length;n!==i;++n)t[n]*=e;Fr(this.settings)&&(Xd(this.settings.inTangents,e),Xd(this.settings.outTangents,e))}return this}trim(e,t){let n=this.times,i=n.length,r=0,o=i-1;for(;r!==i&&n[r]<e;)++r;for(;o!==-1&&n[o]>t;)--o;if(++o,r!==0||o!==i){r>=o&&(o=Math.max(o,1),r=o-1);let a=this.getValueSize();this.times=n.slice(r,o),this.values=this.values.slice(r*a,o*a)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(De("KeyframeTrack: Invalid value size in track.",this),e=!1);let n=this.times,i=this.values,r=n.length;r===0&&(De("KeyframeTrack: Track is empty.",this),e=!1);let o=null;for(let a=0;a!==r;a++){let l=n[a];if(typeof l=="number"&&isNaN(l)){De("KeyframeTrack: Time is not a valid number.",this,a,l),e=!1;break}if(o!==null&&o>l){De("KeyframeTrack: Out of order keys.",this,a,l,o),e=!1;break}o=l}if(i!==void 0&&Nm(i))for(let a=0,l=i.length;a!==l;++a){let c=i[a];if(isNaN(c)){De("KeyframeTrack: Value is not a valid number.",this,a,c),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),n=this.getValueSize(),i=this.getInterpolation()===ma,r=e.length-1,o=1;for(let a=1;a<r;++a){let l=!1,c=e[a],h=e[a+1];if(c!==h&&(a!==1||c!==e[0]))if(i)l=!0;else{let u=a*n,d=u-n,f=u+n;for(let p=0;p!==n;++p){let _=t[u+p];if(_!==t[d+p]||_!==t[f+p]){l=!0;break}}}if(l){if(a!==o){e[o]=e[a];let u=a*n,d=o*n;for(let f=0;f!==n;++f)t[d+f]=t[u+f]}++o}}if(r>0){e[o]=e[r];for(let a=r*n,l=o*n,c=0;c!==n;++c)t[l+c]=t[a+c];++o}return o!==e.length?(this.times=e.slice(0,o),this.values=t.slice(0,o*n)):(this.times=e,this.values=t),this}clone(){let e=this.times.slice(),t=this.values.slice(),n=this.constructor,i=new n(this.name,e,t);return i.createInterpolant=this.createInterpolant,Fr(this.settings)&&(i.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),i}};function Wd(s,e){for(let t=0,n=s.length;t!==n;t+=2)s[t]+=e}function Xd(s,e){for(let t=0,n=s.length;t!==n;t+=2)s[t]*=e}nn.prototype.ValueTypeName="";nn.prototype.TimeBufferType=Float32Array;nn.prototype.ValueBufferType=Float32Array;nn.prototype.DefaultInterpolation=ds;var Ei=class extends nn{constructor(e,t,n){super(e,t,n)}};Ei.prototype.ValueTypeName="bool";Ei.prototype.ValueBufferType=Array;Ei.prototype.DefaultInterpolation=us;Ei.prototype.InterpolantFactoryMethodLinear=void 0;Ei.prototype.InterpolantFactoryMethodSmooth=void 0;var ao=class extends nn{constructor(e,t,n,i){super(e,t,n,i)}};ao.prototype.ValueTypeName="color";var Ai=class extends nn{constructor(e,t,n,i){super(e,t,n,i)}};Ai.prototype.ValueTypeName="number";var Ua=class extends Qn{constructor(e,t,n,i){super(e,t,n,i)}interpolate_(e,t,n,i){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=(n-t)/(i-t),c=e*a;for(let h=c+a;c!==h;c+=4)Ct.slerpFlat(r,0,o,c-a,o,c,l);return r}},ei=class extends nn{constructor(e,t,n,i){super(e,t,n,i)}InterpolantFactoryMethodLinear(e){return new Ua(this.times,this.values,this.getValueSize(),e)}};ei.prototype.ValueTypeName="quaternion";ei.prototype.InterpolantFactoryMethodSmooth=void 0;var wi=class extends nn{constructor(e,t,n){super(e,t,n)}};wi.prototype.ValueTypeName="string";wi.prototype.ValueBufferType=Array;wi.prototype.DefaultInterpolation=us;wi.prototype.InterpolantFactoryMethodLinear=void 0;wi.prototype.InterpolantFactoryMethodSmooth=void 0;var Ri=class extends nn{constructor(e,t,n,i){super(e,t,n,i)}};Ri.prototype.ValueTypeName="vector";var Yi=class{constructor(e="",t=-1,n=[],i=Ll){this.name=e,this.tracks=n,this.duration=t,this.blendMode=i,this.uuid=si(),this.userData={},this.duration<0&&this.resetDuration()}static parse(e){let t=[],n=e.tracks,i=1/(e.fps||1);for(let o=0,a=n.length;o!==a;++o)t.push(Tg(n[o]).scale(i));let r=new this(e.name,e.duration,t,e.blendMode);return r.uuid=e.uuid,r.userData=JSON.parse(e.userData||"{}"),r}static toJSON(e){let t=[],n=e.tracks,i={name:e.name,duration:e.duration,tracks:t,uuid:e.uuid,blendMode:e.blendMode,userData:JSON.stringify(e.userData)};for(let r=0,o=n.length;r!==o;++r)t.push(nn.toJSON(n[r]));return i}static CreateFromMorphTargetSequence(e,t,n,i){let r=t.length,o=[];for(let a=0;a<r;a++){let l=[],c=[];l.push((a+r-1)%r,a,(a+1)%r),c.push(0,1,0);let h=yg(l);l=Vd(l,1,h),c=Vd(c,1,h),!i&&l[0]===0&&(l.push(r),c.push(c[0])),o.push(new Ai(".morphTargetInfluences["+t[a].name+"]",l,c).scale(1/n))}return new this(e,-1,o)}static findByName(e,t){let n=e;if(!Array.isArray(e)){let i=e;n=i.geometry&&i.geometry.animations||i.animations}for(let i=0;i<n.length;i++)if(n[i].name===t)return n[i];return null}static CreateClipsFromMorphTargetSequences(e,t,n){let i={},r=/^([\w-]*?)([\d]+)$/;for(let a=0,l=e.length;a<l;a++){let c=e[a],h=c.name.match(r);if(h&&h.length>1){let u=h[1],d=i[u];d||(i[u]=d=[]),d.push(c)}}let o=[];for(let a in i)o.push(this.CreateFromMorphTargetSequence(a,i[a],t,n));return o}resetDuration(){let e=this.tracks,t=0;for(let n=0,i=e.length;n!==i;++n){let r=this.tracks[n];t=Math.max(t,r.times[r.times.length-1])}return this.duration=t,this}trim(){for(let e=0;e<this.tracks.length;e++)this.tracks[e].trim(0,this.duration);return this}validate(){let e=!0;for(let t=0;t<this.tracks.length;t++)e=e&&this.tracks[t].validate();return e}optimize(){for(let e=0;e<this.tracks.length;e++)this.tracks[e].optimize();return this}clone(){let e=[];for(let n=0;n<this.tracks.length;n++)e.push(this.tracks[n].clone());let t=new this.constructor(this.name,this.duration,e,this.blendMode);return t.userData=JSON.parse(JSON.stringify(this.userData)),t}toJSON(){return this.constructor.toJSON(this)}};function bg(s){switch(s.toLowerCase()){case"scalar":case"double":case"float":case"number":case"integer":return Ai;case"vector":case"vector2":case"vector3":case"vector4":return Ri;case"color":return ao;case"quaternion":return ei;case"bool":case"boolean":return Ei;case"string":return wi}throw new Error("THREE.KeyframeTrack: Unsupported typeName: "+s)}function Tg(s){if(s.type===void 0)throw new Error("THREE.KeyframeTrack: track type undefined, can not parse");let e=bg(s.type);if(s.times===void 0){let n=[],i=[];vg(s.keys,n,i,"value"),s.times=n,s.values=i}let t;return e.parse!==void 0?t=e.parse(s):t=new e(s.name,s.times,s.values,s.interpolation),Fr(s.settings)&&(t.settings={inTangents:Gi(s.settings.inTangents,Float32Array),outTangents:Gi(s.settings.outTangents,Float32Array)}),t}var Zn={enabled:!1,files:{},add:function(s,e){this.enabled!==!1&&(qd(s)||(this.files[s]=e))},get:function(s){if(this.enabled!==!1&&!qd(s))return this.files[s]},remove:function(s){delete this.files[s]},clear:function(){this.files={}}};function qd(s){try{let e=s.slice(s.indexOf(":")+1);return new URL(e).protocol==="blob:"}catch{return!1}}var Fa=class{constructor(e,t,n){let i=this,r=!1,o=0,a=0,l,c=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=n,this._abortController=null,this.itemStart=function(h){a++,r===!1&&i.onStart!==void 0&&i.onStart(h,o,a),r=!0},this.itemEnd=function(h){o++,i.onProgress!==void 0&&i.onProgress(h,o,a),o===a&&(r=!1,i.onLoad!==void 0&&i.onLoad())},this.itemError=function(h){i.onError!==void 0&&i.onError(h)},this.resolveURL=function(h){return h=h.normalize("NFC"),l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,u){return c.push(h,u),this},this.removeHandler=function(h){let u=c.indexOf(h);return u!==-1&&c.splice(u,2),this},this.getHandler=function(h){for(let u=0,d=c.length;u<d;u+=2){let f=c[u],p=c[u+1];if(f.global&&(f.lastIndex=0),f.test(h))return p}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},kf=new Fa,ti=class{constructor(e){this.manager=e!==void 0?e:kf,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(e,t){let n=this;return new Promise(function(i,r){n.load(e,i,t,r)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}setPriority(e){return this.priority=e,this}setCache(e){return this.cache=e,this}abort(){return this}};ti.DEFAULT_MATERIAL_NAME="__DEFAULT";var xi={},Hc=class extends Error{constructor(e,t){super(e),this.response=t}},cr=class extends ti{constructor(e){super(e),this.mimeType="",this.responseType="",this._abortController=new AbortController}load(e,t,n,i){e===void 0&&(e=""),this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let r=Zn.get(`file:${e}`);if(r!==void 0){this.manager.itemStart(e),setTimeout(()=>{t&&t(r),this.manager.itemEnd(e)},0);return}if(xi[e]!==void 0){xi[e].push({onLoad:t,onProgress:n,onError:i});return}xi[e]=[],xi[e].push({onLoad:t,onProgress:n,onError:i});let o=new Request(e,{headers:new Headers(this.requestHeader),credentials:this.withCredentials?"include":"same-origin",priority:this.priority,cache:this.cache,signal:typeof AbortSignal.any=="function"?AbortSignal.any([this._abortController.signal,this.manager.abortController.signal]):this._abortController.signal}),a=this.mimeType,l=this.responseType;fetch(o).then(c=>{if(c.status===200||c.status===0){if(c.status===0&&Ce("FileLoader: HTTP Status 0 received."),typeof ReadableStream>"u"||c.body===void 0||c.body.getReader===void 0)return c;let h=xi[e],u=c.body.getReader(),d=c.headers.get("X-File-Size")||c.headers.get("Content-Length"),f=d?parseInt(d):0,p=f!==0,_=0,m=new ReadableStream({start(g){y();function y(){u.read().then(({done:A,value:v})=>{if(A)g.close();else{_+=v.byteLength;let b=new ProgressEvent("progress",{lengthComputable:p,loaded:_,total:f});for(let E=0,x=h.length;E<x;E++){let S=h[E];S.onProgress&&S.onProgress(b)}g.enqueue(v),y()}},A=>{g.error(A)})}}});return new Response(m)}else throw new Hc(`fetch for "${c.url}" responded with ${c.status}: ${c.statusText}`,c)}).then(c=>{switch(l){case"arraybuffer":return c.arrayBuffer();case"blob":return c.blob();case"document":return c.text().then(h=>new DOMParser().parseFromString(h,a));case"json":return c.json();default:if(a==="")return c.text();{let u=/charset="?([^;"\s]*)"?/i.exec(a),d=u&&u[1]?u[1].toLowerCase():void 0,f=new TextDecoder(d);return c.arrayBuffer().then(p=>f.decode(p))}}}).then(c=>{Zn.add(`file:${e}`,c);let h=xi[e];delete xi[e];for(let u=0,d=h.length;u<d;u++){let f=h[u];f.onLoad&&f.onLoad(c)}}).catch(c=>{let h=xi[e];if(h===void 0)throw this.manager.itemError(e),c;delete xi[e];for(let u=0,d=h.length;u<d;u++){let f=h[u];f.onError&&f.onError(c)}this.manager.itemError(e)}).finally(()=>{this.manager.itemEnd(e)}),this.manager.itemStart(e)}setResponseType(e){return this.responseType=e,this}setMimeType(e){return this.mimeType=e,this}abort(){return this._abortController.abort(),this._abortController=new AbortController,this}};var Ws=new WeakMap,za=class extends ti{constructor(e){super(e)}load(e,t,n,i){this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let r=this,o=Zn.get(`image:${e}`);if(o!==void 0){if(o.complete===!0)r.manager.itemStart(e),setTimeout(function(){t&&t(o),r.manager.itemEnd(e)},0);else{let u=Ws.get(o);u===void 0&&(u=[],Ws.set(o,u)),u.push({onLoad:t,onError:i})}return o}let a=Js("img");function l(){h(),t&&t(this);let u=Ws.get(this)||[];for(let d=0;d<u.length;d++){let f=u[d];f.onLoad&&f.onLoad(this)}Ws.delete(this),r.manager.itemEnd(e)}function c(u){h(),i&&i(u),Zn.remove(`image:${e}`);let d=Ws.get(this)||[];for(let f=0;f<d.length;f++){let p=d[f];p.onError&&p.onError(u)}Ws.delete(this),r.manager.itemError(e),r.manager.itemEnd(e)}function h(){a.removeEventListener("load",l,!1),a.removeEventListener("error",c,!1)}return a.addEventListener("load",l,!1),a.addEventListener("error",c,!1),e.slice(0,5)!=="data:"&&this.crossOrigin!==void 0&&(a.crossOrigin=this.crossOrigin),Zn.add(`image:${e}`,a),r.manager.itemStart(e),a.fetchPriority=this.priority,a.src=e,a}};var _s=class extends ti{constructor(e){super(e)}load(e,t,n,i){let r=new Pt,o=new za(this.manager);return o.setPriority(this.priority),o.setCache(this.cache),o.setCrossOrigin(this.crossOrigin),o.setPath(this.path),o.load(e,function(a){r.image=a,r.needsUpdate=!0,t!==void 0&&t(r)},n,i),r}},ys=class extends mt{static registerNode(e){this.prototype._lightNode=e}constructor(e,t=1){super(),this.isLight=!0,this.type="Light",this.color=new Ee(e),this.intensity=t}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,t}},lo=class extends ys{constructor(e,t,n){super(e,n),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(mt.DEFAULT_UP),this.updateMatrix(),this.groundColor=new Ee(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}toJSON(e){let t=super.toJSON(e);return t.object.groundColor=this.groundColor.getHex(),t}},Uc=new Oe,Yd=new F,Kd=new F,hr=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.biasNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new Le(512,512),this.mapType=rn,this.map=null,this.mapPass=null,this.matrix=new Oe,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new Wi,this._frameExtents=new Le(1,1),this._viewportCount=1,this._viewports=[new ot(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera;Yd.setFromMatrixPosition(e.matrixWorld),t.position.copy(Yd),Kd.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(Kd),t.updateMatrixWorld(),this._updateMatrix(t,this.matrix,this._frustum)}_updateMatrix(e,t,n,i){Uc.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),n.setFromProjectionMatrix(Uc,e.coordinateSystem,e.reversedDepth);let r=this._frameExtents,o=i?i.z/r.x:1,a=i?i.w/r.y:1,l=i?i.x/r.x:0,c=i?i.y/r.y:0;e.coordinateSystem===js||e.reversedDepth?t.set(.5*o,0,0,.5*o+l,0,.5*a,0,.5*a+c,0,0,1,0,0,0,0,1):t.set(.5*o,0,0,.5*o+l,0,.5*a,0,.5*a+c,0,0,.5,.5,0,0,0,1),t.multiply(Uc)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this.mapType=e.mapType,this.biasNode=e.biasNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return e.intensity=this.intensity,e.bias=this.bias,e.normalBias=this.normalBias,e.radius=this.radius,e.blurSamples=this.blurSamples,e.mapSize=this.mapSize.toArray(),e.mapType=this.mapType,e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}},fa=new F,pa=new Ct,Kn=new F,co=class extends mt{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Oe,this.projectionMatrix=new Oe,this.projectionMatrixInverse=new Oe,this.coordinateSystem=En,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorld.decompose(fa,pa,Kn),Kn.x===1&&Kn.y===1&&Kn.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(fa,pa,Kn.set(1,1,1)).invert()}updateWorldMatrix(e,t,n=!1){super.updateWorldMatrix(e,t,n),this.matrixWorld.decompose(fa,pa,Kn),Kn.x===1&&Kn.y===1&&Kn.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(fa,pa,Kn.set(1,1,1)).invert()}clone(){return new this.constructor().copy(this)}},Hi=new F,Zd=new Le,$d=new Le,Rt=class extends co{constructor(e=50,t=1,n=.1,i=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=n,this.far=i,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=fs*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(Ys*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return fs*2*Math.atan(Math.tan(Ys*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){Hi.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(Hi.x,Hi.y).multiplyScalar(-e/Hi.z),Hi.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(Hi.x,Hi.y).multiplyScalar(-e/Hi.z)}getViewSize(e,t){return this.getViewBounds(e,Zd,$d),t.subVectors($d,Zd)}setViewOffset(e,t,n,i,r,o){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=i,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(Ys*.5*this.fov)/this.zoom,n=2*t,i=this.aspect*n,r=-.5*i,o=this.view;if(this.view!==null&&this.view.enabled){let l=o.fullWidth,c=o.fullHeight;r+=o.offsetX*i/l,t-=o.offsetY*n/c,i*=o.width/l,n*=o.height/c}let a=this.filmOffset;a!==0&&(r+=e*a/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+i,t,t-n,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}},Gc=class extends hr{constructor(){super(new Rt(50,1,.5,500)),this.isSpotLightShadow=!0,this.focus=1,this.aspect=1}updateMatrices(e){let t=this.camera,n=fs*2*e.angle*this.focus,i=this.mapSize.width/this.mapSize.height*this.aspect,r=e.distance||t.far;(n!==t.fov||i!==t.aspect||r!==t.far)&&(t.fov=n,t.aspect=i,t.far=r,t.updateProjectionMatrix()),super.updateMatrices(e)}copy(e){return super.copy(e),this.focus=e.focus,this.aspect=e.aspect,this}toJSON(){let e=super.toJSON();return e.focus=this.focus,e.aspect=this.aspect,e}},ho=class extends ys{constructor(e,t,n=0,i=Math.PI/3,r=0,o=2){super(e,t),this.isSpotLight=!0,this.type="SpotLight",this.position.copy(mt.DEFAULT_UP),this.updateMatrix(),this.target=new mt,this.distance=n,this.angle=i,this.penumbra=r,this.decay=o,this.map=null,this.shadow=new Gc}get power(){return this.intensity*Math.PI}set power(e){this.intensity=e/Math.PI}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.angle=e.angle,this.penumbra=e.penumbra,this.decay=e.decay,this.target=e.target.clone(),this.map=e.map,this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.distance=this.distance,t.object.angle=this.angle,t.object.decay=this.decay,t.object.penumbra=this.penumbra,t.object.target=this.target.uuid,this.map&&this.map.isTexture&&(t.object.map=this.map.toJSON(e).uuid),t.object.shadow=this.shadow.toJSON(),t}},Vc=class extends hr{constructor(){super(new Rt(90,1,.5,500)),this.isPointLightShadow=!0}},uo=class extends ys{constructor(e,t,n=0,i=2){super(e,t),this.isPointLight=!0,this.type="PointLight",this.distance=n,this.decay=i,this.shadow=new Vc}get power(){return this.intensity*4*Math.PI}set power(e){this.intensity=e/(4*Math.PI)}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.decay=e.decay,this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.distance=this.distance,t.object.decay=this.decay,t.object.shadow=this.shadow.toJSON(),t}},vs=class extends co{constructor(e=-1,t=1,n=1,i=-1,r=.1,o=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=n,this.bottom=i,this.near=r,this.far=o,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,n,i,r,o){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=i,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,i=(this.top+this.bottom)/2,r=n-e,o=n+e,a=i+t,l=i-t;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,o=r+c*this.view.width,a-=h*this.view.offsetY,l=a-h*this.view.height}this.projectionMatrix.makeOrthographic(r,o,a,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},Wc=class extends hr{constructor(){super(new vs(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},Ss=class extends ys{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(mt.DEFAULT_UP),this.updateMatrix(),this.target=new mt,this.shadow=new Wc}dispose(){super.dispose(),this.shadow.dispose()}copy(e){return super.copy(e),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.shadow=this.shadow.toJSON(),t.object.target=this.target.uuid,t}};var Ci=class{static extractUrlBase(e){let t=e.lastIndexOf("/");return t===-1?"./":e.slice(0,t+1)}static resolveURL(e,t){return typeof e!="string"||e===""?"":(/^https?:\/\//i.test(t)&&/^\//.test(e)&&(t=t.replace(/(^https?:\/\/[^\/]+).*/i,"$1")),/^(https?:)?\/\//i.test(e)||/^data:.*,.*$/i.test(e)||/^blob:.*$/i.test(e)?e:t+e)}};var Fc=new WeakMap,fo=class extends ti{constructor(e){super(e),this.isImageBitmapLoader=!0,typeof createImageBitmap>"u"&&Ce("ImageBitmapLoader: createImageBitmap() not supported."),typeof fetch>"u"&&Ce("ImageBitmapLoader: fetch() not supported."),this.options={premultiplyAlpha:"none"},this._abortController=new AbortController}setOptions(e){return this.options=e,this}load(e,t,n,i){e===void 0&&(e=""),this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let r=this,o=Zn.get(`image-bitmap:${e}`);if(o!==void 0){if(r.manager.itemStart(e),o.then){o.then(c=>{Fc.has(o)===!0?(i&&i(Fc.get(o)),r.manager.itemError(e),r.manager.itemEnd(e)):(t&&t(c),r.manager.itemEnd(e))});return}setTimeout(function(){t&&t(o),r.manager.itemEnd(e)},0);return}let a={};a.credentials=this.withCredentials||this.crossOrigin!=="anonymous"?"include":"same-origin",a.headers=this.requestHeader,a.priority=this.priority,a.cache=this.cache,a.signal=typeof AbortSignal.any=="function"?AbortSignal.any([this._abortController.signal,this.manager.abortController.signal]):this._abortController.signal;let l=fetch(e,a).then(function(c){return c.blob()}).then(function(c){return createImageBitmap(c,Object.assign({},r.options,{colorSpaceConversion:"none"}))}).then(function(c){return Zn.add(`image-bitmap:${e}`,c),t&&t(c),r.manager.itemEnd(e),c}).catch(function(c){i&&i(c),Fc.set(l,c),Zn.remove(`image-bitmap:${e}`),r.manager.itemError(e),r.manager.itemEnd(e)});Zn.add(`image-bitmap:${e}`,l),r.manager.itemStart(e)}abort(){return this._abortController.abort(),this._abortController=new AbortController,this}};var Xs=-90,qs=1,ur=class extends mt{constructor(e,t,n){super(),this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let i=new Rt(Xs,qs,e,t);i.layers=this.layers,this.add(i);let r=new Rt(Xs,qs,e,t);r.layers=this.layers,this.add(r);let o=new Rt(Xs,qs,e,t);o.layers=this.layers,this.add(o);let a=new Rt(Xs,qs,e,t);a.layers=this.layers,this.add(a);let l=new Rt(Xs,qs,e,t);l.layers=this.layers,this.add(l);let c=new Rt(Xs,qs,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[n,i,r,o,a,l]=t;for(let c of t)this.remove(c);if(e===En)n.up.set(0,1,0),n.lookAt(1,0,0),i.up.set(0,1,0),i.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),o.up.set(0,0,1),o.lookAt(0,-1,0),a.up.set(0,1,0),a.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(e===js)n.up.set(0,-1,0),n.lookAt(-1,0,0),i.up.set(0,-1,0),i.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),o.up.set(0,0,-1),o.lookAt(0,-1,0),a.up.set(0,-1,0),a.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);for(let c of t)this.add(c),c.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:i}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[r,o,a,l,c,h]=this.children,u=e.getRenderTarget(),d=e.getActiveCubeFace(),f=e.getActiveMipmapLevel(),p=e.xr.enabled;e.xr.enabled=!1;let _=n.texture.mipmapsAutoUpdate;n.texture.mipmapsAutoUpdate=!1;let m=!1;e.isWebGLRenderer===!0?m=e.state.buffers.depth.getReversed():m=e.reversedDepthBuffer,e.setRenderTarget(n,0,i),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,r),e.setRenderTarget(n,1,i),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,o),e.setRenderTarget(n,2,i),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,a),e.setRenderTarget(n,3,i),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,l),e.setRenderTarget(n,4,i),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,c),n.texture.mipmapsAutoUpdate=_,e.setRenderTarget(n,5,i),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,h),e.setRenderTarget(u,d,f),e.xr.enabled=p,n.texture.needsPMREMUpdate=!0}},Ba=class extends Rt{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e,this.perCameraFrustumCulled=!1}};var ka=class{constructor(e,t,n){this.binding=e,this.valueSize=n;let i,r,o;switch(t){case"quaternion":i=this._slerp,r=this._slerpAdditive,o=this._setAdditiveIdentityQuaternion,this.buffer=new Float64Array(n*6),this._workIndex=5;break;case"string":case"bool":i=this._select,r=this._select,o=this._setAdditiveIdentityOther,this.buffer=new Array(n*5);break;default:i=this._lerp,r=this._lerpAdditive,o=this._setAdditiveIdentityNumeric,this.buffer=new Float64Array(n*5)}this._mixBufferRegion=i,this._mixBufferRegionAdditive=r,this._setIdentity=o,this._origIndex=3,this._addIndex=4,this.cumulativeWeight=0,this.cumulativeWeightAdditive=0,this.useCount=0,this.referenceCount=0}accumulate(e,t){let n=this.buffer,i=this.valueSize,r=e*i+i,o=this.cumulativeWeight;if(o===0){for(let a=0;a!==i;++a)n[r+a]=n[a];o=t}else{o+=t;let a=t/o;this._mixBufferRegion(n,r,0,a,i)}this.cumulativeWeight=o}accumulateAdditive(e){let t=this.buffer,n=this.valueSize,i=n*this._addIndex;this.cumulativeWeightAdditive===0&&this._setIdentity(),this._mixBufferRegionAdditive(t,i,0,e,n),this.cumulativeWeightAdditive+=e}apply(e){let t=this.valueSize,n=this.buffer,i=e*t+t,r=this.cumulativeWeight,o=this.cumulativeWeightAdditive,a=this.binding;if(this.cumulativeWeight=0,this.cumulativeWeightAdditive=0,r<1){let l=t*this._origIndex;this._mixBufferRegion(n,i,l,1-r,t)}o>0&&this._mixBufferRegionAdditive(n,i,this._addIndex*t,1,t);for(let l=t,c=t+t;l!==c;++l)if(n[l]!==n[l+t]){a.setValue(n,i);break}}saveOriginalState(){let e=this.binding,t=this.buffer,n=this.valueSize,i=n*this._origIndex;e.getValue(t,i);for(let r=n,o=i;r!==o;++r)t[r]=t[i+r%n];this._setIdentity(),this.cumulativeWeight=0,this.cumulativeWeightAdditive=0}restoreOriginalState(){let e=this.valueSize*3;this.binding.setValue(this.buffer,e)}_setAdditiveIdentityNumeric(){let e=this._addIndex*this.valueSize,t=e+this.valueSize;for(let n=e;n<t;n++)this.buffer[n]=0}_setAdditiveIdentityQuaternion(){this._setAdditiveIdentityNumeric(),this.buffer[this._addIndex*this.valueSize+3]=1}_setAdditiveIdentityOther(){let e=this._origIndex*this.valueSize,t=this._addIndex*this.valueSize;for(let n=0;n<this.valueSize;n++)this.buffer[t+n]=this.buffer[e+n]}_select(e,t,n,i,r){if(i>=.5)for(let o=0;o!==r;++o)e[t+o]=e[n+o]}_slerp(e,t,n,i){Ct.slerpFlat(e,t,e,t,e,n,i)}_slerpAdditive(e,t,n,i,r){let o=this._workIndex*r;Ct.multiplyQuaternionsFlat(e,o,e,t,e,n),Ct.slerpFlat(e,t,e,t,e,o,i)}_lerp(e,t,n,i,r){let o=1-i;for(let a=0;a!==r;++a){let l=t+a;e[l]=e[l]*o+e[n+a]*i}}_lerpAdditive(e,t,n,i,r){for(let o=0;o!==r;++o){let a=t+o;e[a]=e[a]+e[n+o]*i}}},Th="\\[\\]\\.:\\/",Eg=new RegExp("["+Th+"]","g"),Eh="[^"+Th+"]",Ag="[^"+Th.replace("\\.","")+"]",wg=/((?:WC+[\/:])*)/.source.replace("WC",Eh),Rg=/(WCOD+)?/.source.replace("WCOD",Ag),Cg=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",Eh),Ig=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",Eh),Pg=new RegExp("^"+wg+Rg+Cg+Ig+"$"),Lg=["material","materials","bones","map"],Xc=class{constructor(e,t,n){let i=n||lt.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,i)}getValue(e,t){this.bind();let n=this._targetGroup.nCachedObjects_,i=this._bindings[n];i!==void 0&&i.getValue(e,t)}setValue(e,t){let n=this._bindings;for(let i=this._targetGroup.nCachedObjects_,r=n.length;i!==r;++i)n[i].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].unbind()}},lt=class s{constructor(e,t,n){this.path=t,this.parsedPath=n||s.parseTrackName(t),this.node=s.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,t,n){return e&&e.isAnimationObjectGroup?new s.Composite(e,t,n):new s(e,t,n)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace(Eg,"")}static parseTrackName(e){let t=Pg.exec(e);if(t===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+e);let n={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},i=n.nodeName&&n.nodeName.lastIndexOf(".");if(i!==void 0&&i!==-1){let r=n.nodeName.substring(i+1);Lg.indexOf(r)!==-1&&(n.nodeName=n.nodeName.substring(0,i),n.objectName=r)}if(n.propertyName===null||n.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+e);return n}static findNode(e,t){if(t===void 0||t===""||t==="."||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let n=e.skeleton.getBoneByName(t);if(n!==void 0)return n}if(e.children){let n=function(r){for(let o=0;o<r.length;o++){let a=r[o];if(a.name===t||a.uuid===t)return a;let l=n(a.children);if(l)return l}return null},i=n(e.children);if(i)return i}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let n=this.resolvedProperty;for(let i=0,r=n.length;i!==r;++i)e[t++]=n[i]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let n=this.resolvedProperty;for(let i=0,r=n.length;i!==r;++i)n[i]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let n=this.resolvedProperty;for(let i=0,r=n.length;i!==r;++i)n[i]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let n=this.resolvedProperty;for(let i=0,r=n.length;i!==r;++i)n[i]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let e=this.node,t=this.parsedPath,n=t.objectName,i=t.propertyName,r=t.propertyIndex;if(e||(e=s.findNode(this.rootNode,t.nodeName),this.node=e),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e){Ce("PropertyBinding: No target node found for track: "+this.path+".");return}if(n){let c=t.objectIndex;switch(n){case"materials":if(!e.material){De("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.materials){De("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}e=e.material.materials;break;case"bones":if(!e.skeleton){De("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}e=e.skeleton.bones;for(let h=0;h<e.length;h++)if(e[h].name===c){c=h;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material){De("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.map){De("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}e=e.material.map;break;default:if(e[n]===void 0){De("PropertyBinding: Can not bind to objectName of node undefined.",this);return}e=e[n]}if(c!==void 0){if(e[c]===void 0){De("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);return}e=e[c]}}let o=e[i];if(o===void 0){let c=t.nodeName;De("PropertyBinding: Trying to update property for track: "+c+"."+i+" but it wasn't found.",e);return}let a=this.Versioning.None;this.targetObject=e,e.isMaterial===!0?a=this.Versioning.NeedsUpdate:e.isObject3D===!0&&(a=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(r!==void 0){if(i==="morphTargetInfluences"){if(!e.geometry){De("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!e.geometry.morphAttributes){De("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}e.morphTargetDictionary[r]!==void 0&&(r=e.morphTargetDictionary[r])}l=this.BindingType.ArrayElement,this.resolvedProperty=o,this.propertyIndex=r}else o.fromArray!==void 0&&o.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=o):Array.isArray(o)?(l=this.BindingType.EntireArray,this.resolvedProperty=o):this.propertyName=i;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][a]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};lt.Composite=Xc;lt.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};lt.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};lt.prototype.GetterByBindingType=[lt.prototype._getValue_direct,lt.prototype._getValue_array,lt.prototype._getValue_arrayElement,lt.prototype._getValue_toArray];lt.prototype.SetterByBindingTypeAndVersioning=[[lt.prototype._setValue_direct,lt.prototype._setValue_direct_setNeedsUpdate,lt.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[lt.prototype._setValue_array,lt.prototype._setValue_array_setNeedsUpdate,lt.prototype._setValue_array_setMatrixWorldNeedsUpdate],[lt.prototype._setValue_arrayElement,lt.prototype._setValue_arrayElement_setNeedsUpdate,lt.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[lt.prototype._setValue_fromArray,lt.prototype._setValue_fromArray_setNeedsUpdate,lt.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var Ha=class{constructor(e,t,n=null,i=t.blendMode){this._mixer=e,this._clip=t,this._localRoot=n,this.blendMode=i;let r=t.tracks,o=r.length,a=new Array(o),l={endingStart:ls,endingEnd:ls};for(let c=0;c!==o;++c){let h=r[c].createInterpolant(null);a[c]=h,h.settings=l}this._interpolantSettings=l,this._interpolants=a,this._propertyBindings=new Array(o),this._cacheIndex=null,this._byClipCacheIndex=null,this._timeScaleInterpolant=null,this._restoreTimeScale=null,this._weightInterpolant=null,this.loop=Pl,this._loopCount=-1,this._startTime=null,this.time=0,this.timeScale=1,this._effectiveTimeScale=1,this.weight=1,this._effectiveWeight=1,this.repetitions=1/0,this.paused=!1,this.enabled=!0,this.clampWhenFinished=!1,this.zeroSlopeAtStart=!0,this.zeroSlopeAtEnd=!0}play(){return this._mixer._activateAction(this),this}stop(){return this._mixer._deactivateAction(this),this.reset()}reset(){return this.paused=!1,this.enabled=!0,this.time=0,this._loopCount=-1,this._startTime=null,this.stopFading().stopWarping()}isRunning(){return this.enabled&&!this.paused&&this.timeScale!==0&&this._startTime===null&&this._mixer._isActiveAction(this)}isScheduled(){return this._mixer._isActiveAction(this)}startAt(e){return this._startTime=e,this}setLoop(e,t){return this.loop=e,this.repetitions=t,this}setEffectiveWeight(e){return this.weight=e,this._effectiveWeight=this.enabled?e:0,this.stopFading()}getEffectiveWeight(){return this._effectiveWeight}fadeIn(e){return this._scheduleFading(e,0,1)}fadeOut(e){return this._scheduleFading(e,1,0)}crossFadeFrom(e,t,n=!1){if(e.fadeOut(t),this.fadeIn(t),n===!0){let i=this._clip.duration,r=e._clip.duration,o=r/i,a=i/r;e._restoreTimeScale=e.timeScale,this._restoreTimeScale=this.timeScale,e.warp(1,o,t),this.warp(a,1,t)}return this}crossFadeTo(e,t,n=!1){return e.crossFadeFrom(this,t,n)}stopFading(){let e=this._weightInterpolant;return e!==null&&(this._weightInterpolant=null,this._mixer._takeBackControlInterpolant(e)),this}setEffectiveTimeScale(e){return this.timeScale=e,this._effectiveTimeScale=this.paused?0:e,this.stopWarping()}getEffectiveTimeScale(){return this._effectiveTimeScale}setDuration(e){return this.timeScale=this._clip.duration/e,this.stopWarping()}syncWith(e){return this.time=e.time,this.timeScale=e.timeScale,this.stopWarping()}halt(e){return this.warp(this._effectiveTimeScale,0,e)}warp(e,t,n){let i=this._mixer,r=i.time,o=this.timeScale,a=this._timeScaleInterpolant;a===null&&(a=i._lendControlInterpolant(),this._timeScaleInterpolant=a);let l=a.parameterPositions,c=a.sampleValues;return l[0]=r,l[1]=r+n,c[0]=e/o,c[1]=t/o,this}stopWarping(){let e=this._timeScaleInterpolant;return e!==null&&(this._timeScaleInterpolant=null,this._mixer._takeBackControlInterpolant(e)),this._restoreTimeScale=null,this}getMixer(){return this._mixer}getClip(){return this._clip}getRoot(){return this._localRoot||this._mixer._root}_update(e,t,n,i){if(!this.enabled){this._updateWeight(e);return}let r=this._startTime;if(r!==null){let l=(e-r)*n;l<0||n===0?t=0:(this._startTime=null,t=n*l)}t*=this._updateTimeScale(e);let o=this._updateTime(t),a=this._updateWeight(e);if(a>0){let l=this._interpolants,c=this._propertyBindings;switch(this.blendMode){case Tf:for(let h=0,u=l.length;h!==u;++h)l[h].evaluate(o),c[h].accumulateAdditive(a);break;case Ll:default:for(let h=0,u=l.length;h!==u;++h)l[h].evaluate(o),c[h].accumulate(i,a)}}}_updateWeight(e){let t=0;if(this.enabled){t=this.weight;let n=this._weightInterpolant;if(n!==null){let i=n.evaluate(e)[0];t*=i,e>n.parameterPositions[1]&&(this.stopFading(),i===0&&(this.enabled=!1))}}return this._effectiveWeight=t,t}_updateTimeScale(e){let t=0;if(!this.paused){t=this.timeScale;let n=this._timeScaleInterpolant;if(n!==null){let i=n.evaluate(e)[0];t*=i,e>n.parameterPositions[1]&&(t===0?this.paused=!0:(this._restoreTimeScale!==null&&(t=this._restoreTimeScale),this.timeScale=t),this.stopWarping())}}return this._effectiveTimeScale=t,t}_updateTime(e){let t=this._clip.duration,n=this.loop,i=this.time+e,r=this._loopCount,o=n===bf;if(e===0)return r===-1?i:o&&(r&1)===1?t-i:i;if(n===Il){r===-1&&(this._loopCount=0,this._setEndings(!0,!0,!1));e:{if(i>=t)i=t;else if(i<0)i=0;else{this.time=i;break e}this.clampWhenFinished?this.paused=!0:this.enabled=!1,this.time=i,this._mixer.dispatchEvent({type:"finished",action:this,direction:e<0?-1:1})}}else{if(r===-1&&(e>=0?(r=0,this._setEndings(!0,this.repetitions===0,o)):this._setEndings(this.repetitions===0,!0,o)),i>=t||i<0){let a=Math.floor(i/t);i-=t*a,r+=Math.abs(a);let l=this.repetitions-r;if(l<=0)this.clampWhenFinished?this.paused=!0:this.enabled=!1,i=e>0?t:0,this.time=i,this._mixer.dispatchEvent({type:"finished",action:this,direction:e>0?1:-1});else{if(l===1){let c=e<0;this._setEndings(c,!c,o)}else this._setEndings(!1,!1,o);this._loopCount=r,this.time=i,this._mixer.dispatchEvent({type:"loop",action:this,loopDelta:a})}}else this._loopCount=r,this.time=i;if(o&&(r&1)===1)return t-i}return i}_setEndings(e,t,n){let i=this._interpolantSettings;n?(i.endingStart=cs,i.endingEnd=cs):(e?i.endingStart=this.zeroSlopeAtStart?cs:ls:i.endingStart=Br,t?i.endingEnd=this.zeroSlopeAtEnd?cs:ls:i.endingEnd=Br)}_scheduleFading(e,t,n){let i=this._mixer,r=i.time,o=this._weightInterpolant;o===null&&(o=i._lendControlInterpolant(),this._weightInterpolant=o);let a=o.parameterPositions,l=o.sampleValues;return a[0]=r,l[0]=t,a[1]=r+e,l[1]=n,this}},Ng=new Float32Array(1),dr=class extends Gn{constructor(e){super(),this._root=e,this._initMemoryManager(),this._accuIndex=0,this.time=0,this.timeScale=1,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}_bindAction(e,t){let n=e._localRoot||this._root,i=e._clip.tracks,r=i.length,o=e._propertyBindings,a=e._interpolants,l=n.uuid,c=this._bindingsByRootAndName,h=c[l];h===void 0&&(h={},c[l]=h);for(let u=0;u!==r;++u){let d=i[u],f=d.name,p=h[f];if(p!==void 0)++p.referenceCount,o[u]=p;else{if(p=o[u],p!==void 0){p._cacheIndex===null&&(++p.referenceCount,this._addInactiveBinding(p,l,f));continue}let _=t&&t._propertyBindings[u].binding.parsedPath;p=new ka(lt.create(n,f,_),d.ValueTypeName,d.getValueSize()),++p.referenceCount,this._addInactiveBinding(p,l,f),o[u]=p}a[u].resultBuffer=p.buffer}}_activateAction(e){if(!this._isActiveAction(e)){if(e._cacheIndex===null){let n=(e._localRoot||this._root).uuid,i=e._clip.uuid,r=this._actionsByClip[i];this._bindAction(e,r&&r.knownActions[0]),this._addInactiveAction(e,i,n)}let t=e._propertyBindings;for(let n=0,i=t.length;n!==i;++n){let r=t[n];r.useCount++===0&&(this._lendBinding(r),r.saveOriginalState())}this._lendAction(e)}}_deactivateAction(e){if(this._isActiveAction(e)){let t=e._propertyBindings;for(let n=0,i=t.length;n!==i;++n){let r=t[n];--r.useCount===0&&(r.restoreOriginalState(),this._takeBackBinding(r))}this._takeBackAction(e)}}_initMemoryManager(){this._actions=[],this._nActiveActions=0,this._actionsByClip={},this._bindings=[],this._nActiveBindings=0,this._bindingsByRootAndName={},this._controlInterpolants=[],this._nActiveControlInterpolants=0;let e=this;this.stats={actions:{get total(){return e._actions.length},get inUse(){return e._nActiveActions}},bindings:{get total(){return e._bindings.length},get inUse(){return e._nActiveBindings}},controlInterpolants:{get total(){return e._controlInterpolants.length},get inUse(){return e._nActiveControlInterpolants}}}}_isActiveAction(e){let t=e._cacheIndex;return t!==null&&t<this._nActiveActions}_addInactiveAction(e,t,n){let i=this._actions,r=this._actionsByClip,o=r[t];if(o===void 0)o={knownActions:[e],actionByRoot:{}},e._byClipCacheIndex=0,r[t]=o;else{let a=o.knownActions;e._byClipCacheIndex=a.length,a.push(e)}e._cacheIndex=i.length,i.push(e),o.actionByRoot[n]=e}_removeInactiveAction(e){let t=this._actions,n=t[t.length-1],i=e._cacheIndex;n._cacheIndex=i,t[i]=n,t.pop(),e._cacheIndex=null;let r=e._clip.uuid,o=this._actionsByClip,a=o[r],l=a.knownActions,c=l[l.length-1],h=e._byClipCacheIndex;c._byClipCacheIndex=h,l[h]=c,l.pop(),e._byClipCacheIndex=null;let u=a.actionByRoot,d=(e._localRoot||this._root).uuid;delete u[d],l.length===0&&delete o[r],this._removeInactiveBindingsForAction(e)}_removeInactiveBindingsForAction(e){let t=e._propertyBindings;for(let n=0,i=t.length;n!==i;++n){let r=t[n];--r.referenceCount===0&&this._removeInactiveBinding(r)}}_lendAction(e){let t=this._actions,n=e._cacheIndex,i=this._nActiveActions++,r=t[i];e._cacheIndex=i,t[i]=e,r._cacheIndex=n,t[n]=r}_takeBackAction(e){let t=this._actions,n=e._cacheIndex,i=--this._nActiveActions,r=t[i];e._cacheIndex=i,t[i]=e,r._cacheIndex=n,t[n]=r}_addInactiveBinding(e,t,n){let i=this._bindingsByRootAndName,r=this._bindings,o=i[t];o===void 0&&(o={},i[t]=o),o[n]=e,e._cacheIndex=r.length,r.push(e)}_removeInactiveBinding(e){let t=this._bindings,n=e.binding,i=n.rootNode.uuid,r=n.path,o=this._bindingsByRootAndName,a=o[i],l=t[t.length-1],c=e._cacheIndex;l._cacheIndex=c,t[c]=l,t.pop(),delete a[r],Object.keys(a).length===0&&delete o[i]}_lendBinding(e){let t=this._bindings,n=e._cacheIndex,i=this._nActiveBindings++,r=t[i];e._cacheIndex=i,t[i]=e,r._cacheIndex=n,t[n]=r}_takeBackBinding(e){let t=this._bindings,n=e._cacheIndex,i=--this._nActiveBindings,r=t[i];e._cacheIndex=i,t[i]=e,r._cacheIndex=n,t[n]=r}_lendControlInterpolant(){let e=this._controlInterpolants,t=this._nActiveControlInterpolants++,n=e[t];return n===void 0&&(n=new oo(new Float32Array(2),new Float32Array(2),1,Ng),n.__cacheIndex=t,e[t]=n),n}_takeBackControlInterpolant(e){let t=this._controlInterpolants,n=e.__cacheIndex,i=--this._nActiveControlInterpolants,r=t[i];e.__cacheIndex=i,t[i]=e,r.__cacheIndex=n,t[n]=r}clipAction(e,t,n){let i=t||this._root,r=i.uuid,o=typeof e=="string"?Yi.findByName(i,e):e,a=o!==null?o.uuid:e,l=this._actionsByClip[a],c=null;if(n===void 0&&(o!==null?n=o.blendMode:n=Ll),l!==void 0){let u=l.actionByRoot[r];if(u!==void 0&&u.blendMode===n)return u;c=l.knownActions[0],o===null&&(o=c._clip)}if(o===null)return null;let h=new Ha(this,o,t,n);return this._bindAction(h,c),this._addInactiveAction(h,a,r),h}existingAction(e,t){let n=t||this._root,i=n.uuid,r=typeof e=="string"?Yi.findByName(n,e):e,o=r?r.uuid:e,a=this._actionsByClip[o];return a!==void 0&&a.actionByRoot[i]||null}stopAllAction(){let e=this._actions,t=this._nActiveActions;for(let n=t-1;n>=0;--n)e[n].stop();return this}update(e){e*=this.timeScale;let t=this._actions,n=this._nActiveActions,i=this.time+=e,r=Math.sign(e),o=this._accuIndex^=1;for(let c=0;c!==n;++c)t[c]._update(i,e,r,o);let a=this._bindings,l=this._nActiveBindings;for(let c=0;c!==l;++c)a[c].apply(o);return this}setTime(e){this.time=0;for(let t=0;t<this._actions.length;t++)this._actions[t].time=0;return this.update(e)}getRoot(){return this._root}uncacheClip(e){let t=this._actions,n=e.uuid,i=this._actionsByClip,r=i[n];if(r!==void 0){let o=r.knownActions;for(let a=0,l=o.length;a!==l;++a){let c=o[a];this._deactivateAction(c);let h=c._cacheIndex,u=t[t.length-1];c._cacheIndex=null,c._byClipCacheIndex=null,u._cacheIndex=h,t[h]=u,t.pop(),this._removeInactiveBindingsForAction(c)}delete i[n]}}uncacheRoot(e){let t=e.uuid,n=this._actionsByClip;for(let o in n){let a=n[o].actionByRoot,l=a[t];l!==void 0&&(this._deactivateAction(l),this._removeInactiveAction(l))}let i=this._bindingsByRootAndName,r=i[t];if(r!==void 0)for(let o in r){let a=r[o];a.restoreOriginalState(),this._removeInactiveBinding(a)}}uncacheAction(e,t){let n=this.existingAction(e,t);n!==null&&(this._deactivateAction(n),this._removeInactiveAction(n))}};var jd=new Oe,Ii=class{constructor(e,t,n=0,i=1/0){this.ray=new Vi(e,t),this.near=n,this.far=i,this.camera=null,this.layers=new tr,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(e,t){this.ray.set(e,t)}setFromCamera(e,t){t.isPerspectiveCamera?(this.ray.origin.setFromMatrixPosition(t.matrixWorld),this.ray.direction.set(e.x,e.y,.5).unproject(t).sub(this.ray.origin).normalize(),this.camera=t):t.isOrthographicCamera?(this.ray.origin.set(e.x,e.y,t.projectionMatrix.elements[14]).unproject(t),this.ray.direction.set(0,0,-1).transformDirection(t.matrixWorld),this.camera=t):De("Raycaster: Unsupported camera type: "+t.type)}setFromXRController(e){return jd.identity().extractRotation(e.matrixWorld),this.ray.origin.setFromMatrixPosition(e.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(jd),this}intersectObject(e,t=!0,n=[]){return qc(e,this,n,t),n.sort(Jd),n}intersectObjects(e,t=!0,n=[]){for(let i=0,r=e.length;i<r;i++)qc(e[i],this,n,t);return n.sort(Jd),n}};function Jd(s,e){return s.distance-e.distance}function qc(s,e,t,n){let i=!0;if(s.layers.test(e.layers)&&s.raycast(e,t)===!1&&(i=!1),i===!0&&n===!0){let r=s.children;for(let o=0,a=r.length;o<a;o++)qc(r[o],e,t,!0)}}var Ph=class Ph{constructor(e,t,n,i){this.elements=[1,0,0,1],e!==void 0&&this.set(e,t,n,i)}identity(){return this.set(1,0,0,1),this}fromArray(e,t=0){for(let n=0;n<4;n++)this.elements[n]=e[n+t];return this}set(e,t,n,i){let r=this.elements;return r[0]=e,r[2]=t,r[1]=n,r[3]=i,this}};Ph.prototype.isMatrix2=!0;var Yc=Ph;var po=class extends Xi{constructor(e=10,t=10,n=4473924,i=8947848){n=new Ee(n),i=new Ee(i);let r=t/2,o=e/t,a=e/2,l=[],c=[];for(let d=0,f=0,p=-a;d<=t;d++,p+=o){l.push(-a,0,p,a,0,p),l.push(p,0,-a,p,0,a);let _=d===r?n:i;_.toArray(c,f),f+=3,_.toArray(c,f),f+=3,_.toArray(c,f),f+=3,_.toArray(c,f),f+=3}let h=new Mt;h.setAttribute("position",new it(l,3)),h.setAttribute("color",new it(c,3));let u=new Mi({vertexColors:!0,toneMapped:!1});super(h,u),this.type="GridHelper"}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}};function Ah(s,e,t,n){let i=Dg(n);switch(t){case uh:return s*e;case $a:return s*e/i.components*i.byteLength;case ja:return s*e/i.components*i.byteLength;case Ki:return s*e*2/i.components*i.byteLength;case Ja:return s*e*2/i.components*i.byteLength;case dh:return s*e*3/i.components*i.byteLength;case wn:return s*e*4/i.components*i.byteLength;case Qa:return s*e*4/i.components*i.byteLength;case _o:case yo:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*8;case vo:case So:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*16;case tl:case il:return Math.max(s,16)*Math.max(e,8)/4;case el:case nl:return Math.max(s,8)*Math.max(e,8)/2;case sl:case rl:case al:case ll:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*8;case ol:case Mo:case cl:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*16;case hl:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*16;case ul:return Math.floor((s+4)/5)*Math.floor((e+3)/4)*16;case dl:return Math.floor((s+4)/5)*Math.floor((e+4)/5)*16;case fl:return Math.floor((s+5)/6)*Math.floor((e+4)/5)*16;case pl:return Math.floor((s+5)/6)*Math.floor((e+5)/6)*16;case ml:return Math.floor((s+7)/8)*Math.floor((e+4)/5)*16;case gl:return Math.floor((s+7)/8)*Math.floor((e+5)/6)*16;case xl:return Math.floor((s+7)/8)*Math.floor((e+7)/8)*16;case _l:return Math.floor((s+9)/10)*Math.floor((e+4)/5)*16;case yl:return Math.floor((s+9)/10)*Math.floor((e+5)/6)*16;case vl:return Math.floor((s+9)/10)*Math.floor((e+7)/8)*16;case Sl:return Math.floor((s+9)/10)*Math.floor((e+9)/10)*16;case Ml:return Math.floor((s+11)/12)*Math.floor((e+9)/10)*16;case bl:return Math.floor((s+11)/12)*Math.floor((e+11)/12)*16;case Tl:case El:case Al:return Math.ceil(s/4)*Math.ceil(e/4)*16;case wl:case Rl:return Math.ceil(s/4)*Math.ceil(e/4)*8;case bo:case Cl:return Math.ceil(s/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${t} format.`)}function Dg(s){switch(s){case rn:case ah:return{byteLength:1,components:1};case xr:case lh:case Xn:return{byteLength:2,components:1};case Ka:case Za:return{byteLength:2,components:4};case Wn:case Ya:case xn:return{byteLength:4,components:1};case ch:case hh:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${s}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"187"}}));typeof window<"u"&&(window.__THREE__?Ce("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="187");function lp(){let s=null,e=!1,t=null,n=null;function i(r,o){n=s.requestAnimationFrame(i),t(r,o)}return{start:function(){e!==!0&&t!==null&&s!==null&&(n=s.requestAnimationFrame(i),e=!0)},stop:function(){s!==null&&s.cancelAnimationFrame(n),e=!1},setAnimationLoop:function(r){t=r},setContext:function(r){s=r}}}function Fg(s){let e=new WeakMap;function t(a,l){let c=a.array,h=a.usage,u=c.byteLength,d=s.createBuffer();s.bindBuffer(l,d),s.bufferData(l,c,h),a.onUploadCallback();let f;if(c instanceof Float32Array)f=s.FLOAT;else if(typeof Float16Array<"u"&&c instanceof Float16Array)f=s.HALF_FLOAT;else if(c instanceof Uint16Array)a.isFloat16BufferAttribute?f=s.HALF_FLOAT:f=s.UNSIGNED_SHORT;else if(c instanceof Int16Array)f=s.SHORT;else if(c instanceof Uint32Array)f=s.UNSIGNED_INT;else if(c instanceof Int32Array)f=s.INT;else if(c instanceof Int8Array)f=s.BYTE;else if(c instanceof Uint8Array)f=s.UNSIGNED_BYTE;else if(c instanceof Uint8ClampedArray)f=s.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+c);return{buffer:d,type:f,bytesPerElement:c.BYTES_PER_ELEMENT,version:a.version,size:u}}function n(a,l,c){let h=l.array,u=l.updateRanges;if(s.bindBuffer(c,a),u.length===0)s.bufferSubData(c,0,h);else{u.sort((f,p)=>f.start-p.start);let d=0;for(let f=1;f<u.length;f++){let p=u[d],_=u[f];_.start<=p.start+p.count+1?p.count=Math.max(p.count,_.start+_.count-p.start):(++d,u[d]=_)}u.length=d+1;for(let f=0,p=u.length;f<p;f++){let _=u[f];s.bufferSubData(c,_.start*h.BYTES_PER_ELEMENT,h,_.start,_.count)}l.clearUpdateRanges()}l.onUploadCallback()}function i(a){return a.isInterleavedBufferAttribute&&(a=a.data),e.get(a)}function r(a){a.isInterleavedBufferAttribute&&(a=a.data);let l=e.get(a);l&&(s.deleteBuffer(l.buffer),e.delete(a))}function o(a,l){if(a.isInterleavedBufferAttribute&&(a=a.data),a.isGLBufferAttribute){let h=e.get(a);(!h||h.version<a.version)&&e.set(a,{buffer:a.buffer,type:a.type,bytesPerElement:a.elementSize,version:a.version});return}let c=e.get(a);if(c===void 0)e.set(a,t(a,l));else if(c.version<a.version){if(c.size!==a.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");n(c.buffer,a,l),c.version=a.version}}return{get:i,remove:r,update:o}}var zg=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,Bg=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,kg=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,Hg=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Gg=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,Vg=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,Wg=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,Xg=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,qg=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,Yg=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,Kg=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,Zg=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,$g=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,jg=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,Jg=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,Qg=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,e0=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,t0=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,n0=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,i0=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,s0=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,r0=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,o0=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,a0=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,l0=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,c0=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,h0=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,u0=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,d0=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,f0="gl_FragColor = linearToOutputTexel( gl_FragColor );",p0=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,m0=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,g0=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,x0=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,_0=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,y0=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,v0=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,S0=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,M0=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,b0=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,T0=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,E0=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,A0=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,w0=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,R0=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif
#include <lightprobes_pars_fragment>`,C0=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					vec3 bentNormal = cross( bitangent, viewDir );
					bentNormal = normalize( cross( bentNormal, bitangent ) );
					bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
					return getIBLRetroRadiance( viewDir, bentNormal, roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,I0=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,P0=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,L0=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,N0=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,D0=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,O0=`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = texture2D( ltc_1, uvClearcoat );
			vec4 t2Clearcoat = texture2D( ltc_2, uvClearcoat );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness ) * RECIPROCAL_PI;
 	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 totalScatteringDielectric = singleScatteringDielectric + multiScatteringDielectric;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuse = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness ) * ( 1.0 - totalScatteringDielectric );
	#else
		vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
	#endif
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	vec3 indirectSpecular = radiance * singleScattering;
	indirectSpecular += multiScattering * cosineWeightedIrradiance;
	vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
		indirectDiffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
	reflectedLight.indirectDiffuse += indirectDiffuse;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,U0=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,F0=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			iblIrradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,z0=`#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,B0=`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5;
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = texture( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ) );
	vec4 s1 = texture( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ) );
	vec4 s2 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s3 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s4 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s5 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s6 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ) );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,k0=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,H0=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,G0=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,V0=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,W0=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,X0=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,q0=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,Y0=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,K0=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,Z0=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,$0=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,j0=`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,J0=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Q0=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,ex=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,tx=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,nx=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,ix=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,sx=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,rx=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,ox=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,ax=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,lx=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,cx=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,hx=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,ux=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,dx=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,fx=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,px=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,mx=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,gx=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,xx=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,_x=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,yx=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = texture2D( shadowMap, shadowCoord.xy ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = texture2D( shadowMap, shadowCoord.xy ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureCube( shadowMap, bd3D ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,vx=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,Sx=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,Mx=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,bx=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,Tx=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,Ex=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,Ax=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,wx=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,Rx=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,Cx=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,Ix=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,Px=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,Lx=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,Nx=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Dx=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Ox=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,Ux=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,Fx=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,zx=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Bx=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,kx=`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec4 texColor = textureCube( envMap, backgroundRotation * vWorldDirection );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Hx=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Gx=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Vx=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,Wx=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,Xx=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,qx=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,Yx=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,Kx=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Zx=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,$x=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,jx=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,Jx=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Qx=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,e_=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,t_=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,n_=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,i_=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,s_=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,r_=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,o_=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,a_=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,l_=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,c_=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,h_=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,u_=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,d_=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,f_=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,p_=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,m_=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,g_=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,Ye={alphahash_fragment:zg,alphahash_pars_fragment:Bg,alphamap_fragment:kg,alphamap_pars_fragment:Hg,alphatest_fragment:Gg,alphatest_pars_fragment:Vg,aomap_fragment:Wg,aomap_pars_fragment:Xg,batching_pars_vertex:qg,batching_vertex:Yg,begin_vertex:Kg,beginnormal_vertex:Zg,bsdfs:$g,iridescence_fragment:jg,bumpmap_pars_fragment:Jg,clipping_planes_fragment:Qg,clipping_planes_pars_fragment:e0,clipping_planes_pars_vertex:t0,clipping_planes_vertex:n0,color_fragment:i0,color_pars_fragment:s0,color_pars_vertex:r0,color_vertex:o0,common:a0,defaultnormal_vertex:l0,displacementmap_pars_vertex:c0,displacementmap_vertex:h0,emissivemap_fragment:u0,emissivemap_pars_fragment:d0,colorspace_fragment:f0,colorspace_pars_fragment:p0,envmap_fragment:m0,envmap_common_pars_fragment:g0,envmap_pars_fragment:x0,envmap_pars_vertex:_0,envmap_physical_pars_fragment:C0,envmap_vertex:y0,fog_vertex:v0,fog_pars_vertex:S0,fog_fragment:M0,fog_pars_fragment:b0,gradientmap_pars_fragment:T0,lightmap_pars_fragment:E0,lights_lambert_fragment:A0,lights_lambert_pars_fragment:w0,lights_pars_begin:R0,lights_toon_fragment:I0,lights_toon_pars_fragment:P0,lights_phong_fragment:L0,lights_phong_pars_fragment:N0,lights_physical_fragment:D0,lights_physical_pars_fragment:O0,lights_fragment_begin:U0,lights_fragment_maps:F0,lights_fragment_end:z0,lightprobes_pars_fragment:B0,logdepthbuf_fragment:k0,logdepthbuf_pars_fragment:H0,logdepthbuf_pars_vertex:G0,logdepthbuf_vertex:V0,map_fragment:W0,map_pars_fragment:X0,map_particle_fragment:q0,map_particle_pars_fragment:Y0,metalnessmap_fragment:K0,metalnessmap_pars_fragment:Z0,morphinstance_vertex:$0,morphcolor_vertex:j0,morphnormal_vertex:J0,morphtarget_pars_vertex:Q0,morphtarget_vertex:ex,normal_fragment_begin:tx,normal_fragment_maps:nx,normal_pars_fragment:ix,normal_pars_vertex:sx,normal_vertex:rx,normalmap_pars_fragment:ox,clearcoat_normal_fragment_begin:ax,clearcoat_normal_fragment_maps:lx,clearcoat_pars_fragment:cx,iridescence_pars_fragment:hx,opaque_fragment:ux,packing:dx,premultiplied_alpha_fragment:fx,project_vertex:px,dithering_fragment:mx,dithering_pars_fragment:gx,roughnessmap_fragment:xx,roughnessmap_pars_fragment:_x,shadowmap_pars_fragment:yx,shadowmap_pars_vertex:vx,shadowmap_vertex:Sx,shadowmask_pars_fragment:Mx,skinbase_vertex:bx,skinning_pars_vertex:Tx,skinning_vertex:Ex,skinnormal_vertex:Ax,specularmap_fragment:wx,specularmap_pars_fragment:Rx,tonemapping_fragment:Cx,tonemapping_pars_fragment:Ix,transmission_fragment:Px,transmission_pars_fragment:Lx,uv_pars_fragment:Nx,uv_pars_vertex:Dx,uv_vertex:Ox,worldpos_vertex:Ux,background_vert:Fx,background_frag:zx,backgroundCube_vert:Bx,backgroundCube_frag:kx,cube_vert:Hx,cube_frag:Gx,depth_vert:Vx,depth_frag:Wx,distance_vert:Xx,distance_frag:qx,equirect_vert:Yx,equirect_frag:Kx,linedashed_vert:Zx,linedashed_frag:$x,meshbasic_vert:jx,meshbasic_frag:Jx,meshlambert_vert:Qx,meshlambert_frag:e_,meshmatcap_vert:t_,meshmatcap_frag:n_,meshnormal_vert:i_,meshnormal_frag:s_,meshphong_vert:r_,meshphong_frag:o_,meshphysical_vert:a_,meshphysical_frag:l_,meshtoon_vert:c_,meshtoon_frag:h_,points_vert:u_,points_frag:d_,shadow_vert:f_,shadow_frag:p_,sprite_vert:m_,sprite_frag:g_},ve={common:{diffuse:{value:new Ee(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Ue},alphaMap:{value:null},alphaMapTransform:{value:new Ue},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Ue}},envmap:{envMap:{value:null},envMapRotation:{value:new Ue},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Ue}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Ue}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Ue},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Ue},normalScale:{value:new Le(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Ue},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Ue}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Ue}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Ue}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Ee(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]}},points:{diffuse:{value:new Ee(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Ue},alphaTest:{value:0},uvTransform:{value:new Ue}},sprite:{diffuse:{value:new Ee(16777215)},opacity:{value:1},center:{value:new Le(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Ue},alphaMap:{value:null},alphaMapTransform:{value:new Ue},alphaTest:{value:0}}},oi={basic:{uniforms:Kt([ve.common,ve.specularmap,ve.envmap,ve.aomap,ve.lightmap,ve.fog]),vertexShader:Ye.meshbasic_vert,fragmentShader:Ye.meshbasic_frag},lambert:{uniforms:Kt([ve.common,ve.specularmap,ve.envmap,ve.aomap,ve.lightmap,ve.emissivemap,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.fog,ve.lights,{emissive:{value:new Ee(0)},envMapIntensity:{value:1}}]),vertexShader:Ye.meshlambert_vert,fragmentShader:Ye.meshlambert_frag},phong:{uniforms:Kt([ve.common,ve.specularmap,ve.envmap,ve.aomap,ve.lightmap,ve.emissivemap,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.fog,ve.lights,{emissive:{value:new Ee(0)},specular:{value:new Ee(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:Ye.meshphong_vert,fragmentShader:Ye.meshphong_frag},standard:{uniforms:Kt([ve.common,ve.envmap,ve.aomap,ve.lightmap,ve.emissivemap,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.roughnessmap,ve.metalnessmap,ve.fog,ve.lights,{emissive:{value:new Ee(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Ye.meshphysical_vert,fragmentShader:Ye.meshphysical_frag},toon:{uniforms:Kt([ve.common,ve.aomap,ve.lightmap,ve.emissivemap,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.gradientmap,ve.fog,ve.lights,{emissive:{value:new Ee(0)}}]),vertexShader:Ye.meshtoon_vert,fragmentShader:Ye.meshtoon_frag},matcap:{uniforms:Kt([ve.common,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.fog,{matcap:{value:null}}]),vertexShader:Ye.meshmatcap_vert,fragmentShader:Ye.meshmatcap_frag},points:{uniforms:Kt([ve.points,ve.fog]),vertexShader:Ye.points_vert,fragmentShader:Ye.points_frag},dashed:{uniforms:Kt([ve.common,ve.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Ye.linedashed_vert,fragmentShader:Ye.linedashed_frag},depth:{uniforms:Kt([ve.common,ve.displacementmap]),vertexShader:Ye.depth_vert,fragmentShader:Ye.depth_frag},normal:{uniforms:Kt([ve.common,ve.bumpmap,ve.normalmap,ve.displacementmap,{opacity:{value:1}}]),vertexShader:Ye.meshnormal_vert,fragmentShader:Ye.meshnormal_frag},sprite:{uniforms:Kt([ve.sprite,ve.fog]),vertexShader:Ye.sprite_vert,fragmentShader:Ye.sprite_frag},background:{uniforms:{uvTransform:{value:new Ue},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Ye.background_vert,fragmentShader:Ye.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Ue}},vertexShader:Ye.backgroundCube_vert,fragmentShader:Ye.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Ye.cube_vert,fragmentShader:Ye.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Ye.equirect_vert,fragmentShader:Ye.equirect_frag},distance:{uniforms:Kt([ve.common,ve.displacementmap,{referencePosition:{value:new F},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Ye.distance_vert,fragmentShader:Ye.distance_frag},shadow:{uniforms:Kt([ve.lights,ve.fog,{color:{value:new Ee(0)},opacity:{value:1}}]),vertexShader:Ye.shadow_vert,fragmentShader:Ye.shadow_frag}};oi.physical={uniforms:Kt([oi.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Ue},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Ue},clearcoatNormalScale:{value:new Le(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Ue},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new Ue},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Ue},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Ue},sheen:{value:0},sheenColor:{value:new Ee(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Ue},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Ue},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Ue},transmissionSamplerSize:{value:new Le},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Ue},attenuationDistance:{value:0},attenuationColor:{value:new Ee(0)},specularColor:{value:new Ee(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Ue},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Ue},anisotropyVector:{value:new Le},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Ue}}]),vertexShader:Ye.meshphysical_vert,fragmentShader:Ye.meshphysical_frag};var Dl={r:0,b:0,g:0},x_=new Oe,cp=new Ue;cp.set(-1,0,0,0,1,0,0,0,1);function __(s,e,t,n,i,r){let o=new Ee(0),a=i===!0?0:1,l,c,h=null,u=0,d=null;function f(y){let A=y.isScene===!0?y.background:null;if(A&&A.isTexture){let v=y.backgroundBlurriness>0;A=e.get(A,v)}return A}function p(y){let A=!1,v=f(y);v===null?m(o,a):v&&v.isColor&&(m(v,1),A=!0);let b=s.xr.getEnvironmentBlendMode();b==="additive"?t.buffers.color.setClear(0,0,0,1,r):b==="alpha-blend"&&t.buffers.color.setClear(0,0,0,0,r),(s.autoClear||A)&&(t.buffers.depth.setTest(!0),t.buffers.depth.setMask(!0),t.buffers.color.setMask(!0),s.clear(s.autoClearColor,s.autoClearDepth,s.autoClearStencil))}function _(y,A){let v=f(A);v&&v.isCubeTexture?(c===void 0&&(c=new vt(new Vn(1,1,1),new jn({name:"BackgroundCubeMaterial",uniforms:ws(oi.backgroundCube.uniforms),vertexShader:oi.backgroundCube.vertexShader,fragmentShader:oi.backgroundCube.fragmentShader,side:Qt,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(b,E,x){this.matrixWorld.copyPosition(x.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),n.update(c)),c.material.uniforms.envMap.value=v,c.material.uniforms.backgroundBlurriness.value=A.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=A.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(x_.makeRotationFromEuler(A.backgroundRotation)).transpose(),v.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(cp),c.material.toneMapped=Ze.getTransfer(v.colorSpace)!==nt,(h!==v||u!==v.version||d!==s.toneMapping)&&(c.material.needsUpdate=!0,h=v,u=v.version,d=s.toneMapping),c.layers.enableAll(),y.unshift(c,c.geometry,c.material,0,0,null)):v&&v.isTexture&&(l===void 0&&(l=new vt(new gs(2,2),new jn({name:"BackgroundMaterial",uniforms:ws(oi.background.uniforms),vertexShader:oi.background.vertexShader,fragmentShader:oi.background.fragmentShader,side:ni,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),n.update(l)),l.material.uniforms.t2D.value=v,l.material.uniforms.backgroundIntensity.value=A.backgroundIntensity,l.material.toneMapped=Ze.getTransfer(v.colorSpace)!==nt,v.matrixAutoUpdate===!0&&v.updateMatrix(),l.material.uniforms.uvTransform.value.copy(v.matrix),(h!==v||u!==v.version||d!==s.toneMapping)&&(l.material.needsUpdate=!0,h=v,u=v.version,d=s.toneMapping),l.layers.enableAll(),y.unshift(l,l.geometry,l.material,0,0,null))}function m(y,A){y.getRGB(Dl,bh(s)),t.buffers.color.setClear(Dl.r,Dl.g,Dl.b,A,r)}function g(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0)}return{getClearColor:function(){return o},setClearColor:function(y,A=1){o.set(y),a=A,m(o,a)},getClearAlpha:function(){return a},setClearAlpha:function(y){a=y,m(o,a)},render:p,addToRenderList:_,dispose:g}}function y_(s,e){let t=s.getParameter(s.MAX_VERTEX_ATTRIBS),n={},i=d(null),r=i,o=!1;function a(L,D,k,I,W){let O=!1,U=u(L,I,k,D);r!==U&&(r=U,c(r.object)),O=f(L,I,k,W),O&&p(L,I,k,W),W!==null&&e.update(W,s.ELEMENT_ARRAY_BUFFER),(O||o)&&(o=!1,v(L,D,k,I),W!==null&&s.bindBuffer(s.ELEMENT_ARRAY_BUFFER,e.get(W).buffer))}function l(){return s.createVertexArray()}function c(L){return s.bindVertexArray(L)}function h(L){return s.deleteVertexArray(L)}function u(L,D,k,I){let W=I.wireframe===!0,O=n[D.id];O===void 0&&(O={},n[D.id]=O);let U=L.isInstancedMesh===!0?L.id:0,Q=O[U];Q===void 0&&(Q={},O[U]=Q);let B=Q[k.id];B===void 0&&(B={},Q[k.id]=B);let j=B[W];return j===void 0&&(j=d(l()),B[W]=j),j}function d(L){let D=[],k=[],I=[];for(let W=0;W<t;W++)D[W]=0,k[W]=0,I[W]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:D,enabledAttributes:k,attributeDivisors:I,object:L,attributes:{},index:null}}function f(L,D,k,I){let W=r.attributes,O=D.attributes,U=0,Q=k.getAttributes();for(let B in Q)if(Q[B].location>=0){let Z=W[B],oe=O[B];if(oe===void 0&&(B==="instanceMatrix"&&L.instanceMatrix&&(oe=L.instanceMatrix),B==="instanceColor"&&L.instanceColor&&(oe=L.instanceColor)),Z===void 0||Z.attribute!==oe||oe&&Z.data!==oe.data)return!0;U++}return r.attributesNum!==U||r.index!==I}function p(L,D,k,I){let W={},O=D.attributes,U=0,Q=k.getAttributes();for(let B in Q)if(Q[B].location>=0){let Z=O[B];Z===void 0&&(B==="instanceMatrix"&&L.instanceMatrix&&(Z=L.instanceMatrix),B==="instanceColor"&&L.instanceColor&&(Z=L.instanceColor));let oe={};oe.attribute=Z,Z&&Z.data&&(oe.data=Z.data),W[B]=oe,U++}r.attributes=W,r.attributesNum=U,r.index=I}function _(){let L=r.newAttributes;for(let D=0,k=L.length;D<k;D++)L[D]=0}function m(L){g(L,0)}function g(L,D){let k=r.newAttributes,I=r.enabledAttributes,W=r.attributeDivisors;k[L]=1,I[L]===0&&(s.enableVertexAttribArray(L),I[L]=1),W[L]!==D&&(s.vertexAttribDivisor(L,D),W[L]=D)}function y(){let L=r.newAttributes,D=r.enabledAttributes;for(let k=0,I=D.length;k<I;k++)D[k]!==L[k]&&(s.disableVertexAttribArray(k),D[k]=0)}function A(L,D,k,I,W,O,U){U===!0?s.vertexAttribIPointer(L,D,k,W,O):s.vertexAttribPointer(L,D,k,I,W,O)}function v(L,D,k,I){_();let W=I.attributes,O=k.getAttributes(),U=D.defaultAttributeValues;for(let Q in O){let B=O[Q];if(B.location>=0){let j=W[Q];if(j===void 0&&(Q==="instanceMatrix"&&L.instanceMatrix&&(j=L.instanceMatrix),Q==="instanceColor"&&L.instanceColor&&(j=L.instanceColor)),j!==void 0){let Z=j.normalized,oe=j.itemSize,Me=e.get(j);if(Me===void 0)continue;let q=Me.buffer,ae=Me.type,ce=Me.bytesPerElement,ne=ae===s.INT||ae===s.UNSIGNED_INT||j.gpuType===Ya;if(j.isInterleavedBufferAttribute){let ie=j.data,_e=ie.isInterleavedBuffer===!0?ie.stride:ie.itemSize,He=j.offset;if(ie.isInstancedInterleavedBuffer||ie.isInstancedBufferAttribute){for(let be=0;be<B.locationSize;be++)g(B.location+be,ie.meshPerAttribute);L.isInstancedMesh!==!0&&I._maxInstanceCount===void 0&&(I._maxInstanceCount=ie.meshPerAttribute*ie.count)}else for(let be=0;be<B.locationSize;be++)m(B.location+be);s.bindBuffer(s.ARRAY_BUFFER,q);for(let be=0;be<B.locationSize;be++)A(B.location+be,oe/B.locationSize,ae,Z,_e*ce,(He+oe/B.locationSize*be)*ce,ne)}else{if(j.isInstancedBufferAttribute){for(let ie=0;ie<B.locationSize;ie++)g(B.location+ie,j.meshPerAttribute);L.isInstancedMesh!==!0&&I._maxInstanceCount===void 0&&(I._maxInstanceCount=j.meshPerAttribute*j.count)}else for(let ie=0;ie<B.locationSize;ie++)m(B.location+ie);s.bindBuffer(s.ARRAY_BUFFER,q);for(let ie=0;ie<B.locationSize;ie++)A(B.location+ie,oe/B.locationSize,ae,Z,oe*ce,oe/B.locationSize*ie*ce,ne)}}else if(U!==void 0){let Z=U[Q];if(Z!==void 0)switch(Z.length){case 2:s.vertexAttrib2fv(B.location,Z);break;case 3:s.vertexAttrib3fv(B.location,Z);break;case 4:s.vertexAttrib4fv(B.location,Z);break;default:s.vertexAttrib1fv(B.location,Z)}}}}y()}function b(){C();for(let L in n){let D=n[L];for(let k in D){let I=D[k];for(let W in I){let O=I[W];for(let U in O)h(O[U].object),delete O[U];delete I[W]}}delete n[L]}}function E(L){if(n[L.id]===void 0)return;let D=n[L.id];for(let k in D){let I=D[k];for(let W in I){let O=I[W];for(let U in O)h(O[U].object),delete O[U];delete I[W]}}delete n[L.id]}function x(L){for(let D in n){let k=n[D];for(let I in k){let W=k[I];if(W[L.id]===void 0)continue;let O=W[L.id];for(let U in O)h(O[U].object),delete O[U];delete W[L.id]}}}function S(L){for(let D in n){let k=n[D],I=L.isInstancedMesh===!0?L.id:0,W=k[I];if(W!==void 0){for(let O in W){let U=W[O];for(let Q in U)h(U[Q].object),delete U[Q];delete W[O]}delete k[I],Object.keys(k).length===0&&delete n[D]}}}function C(){R(),o=!0,r!==i&&(r=i,c(r.object))}function R(){i.geometry=null,i.program=null,i.wireframe=!1}return{setup:a,reset:C,resetDefaultState:R,dispose:b,releaseStatesOfGeometry:E,releaseStatesOfObject:S,releaseStatesOfProgram:x,initAttributes:_,enableAttribute:m,disableUnusedAttributes:y}}function v_(s,e,t){let n;function i(l){n=l}function r(l,c){s.drawArrays(n,l,c),t.update(c,n,1)}function o(l,c,h){h!==0&&(s.drawArraysInstanced(n,l,c,h),t.update(c,n,h))}function a(l,c,h){if(h===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n,l,0,c,0,h);let d=0;for(let f=0;f<h;f++)d+=c[f];t.update(d,n,1)}this.setMode=i,this.render=r,this.renderInstances=o,this.renderMultiDraw=a}function S_(s,e,t,n){let i;function r(){if(i!==void 0)return i;if(e.has("EXT_texture_filter_anisotropic")===!0){let x=e.get("EXT_texture_filter_anisotropic");i=s.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else i=0;return i}function o(x){return!(x!==wn&&n.convert(x)!==s.getParameter(s.IMPLEMENTATION_COLOR_READ_FORMAT))}function a(x){let S=x===Xn&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(x!==rn&&x!==xn&&!S&&n.convert(x)!==s.getParameter(s.IMPLEMENTATION_COLOR_READ_TYPE))}function l(x){if(x==="highp"){if(s.getShaderPrecisionFormat(s.VERTEX_SHADER,s.HIGH_FLOAT).precision>0&&s.getShaderPrecisionFormat(s.FRAGMENT_SHADER,s.HIGH_FLOAT).precision>0)return"highp";x="mediump"}return x==="mediump"&&s.getShaderPrecisionFormat(s.VERTEX_SHADER,s.MEDIUM_FLOAT).precision>0&&s.getShaderPrecisionFormat(s.FRAGMENT_SHADER,s.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=t.precision!==void 0?t.precision:"highp",h=l(c);h!==c&&(Ce("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);let u=t.reversedDepthBuffer===!0&&e.has("EXT_clip_control"),d=t.logarithmicDepthBuffer===!0&&u===!1;t.reversedDepthBuffer===!0&&u===!1&&Ce("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),t.logarithmicDepthBuffer===!0&&u===!0&&Ce("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");let f=s.getParameter(s.MAX_TEXTURE_IMAGE_UNITS),p=s.getParameter(s.MAX_VERTEX_TEXTURE_IMAGE_UNITS),_=s.getParameter(s.MAX_TEXTURE_SIZE),m=s.getParameter(s.MAX_CUBE_MAP_TEXTURE_SIZE),g=s.getParameter(s.MAX_VERTEX_ATTRIBS),y=s.getParameter(s.MAX_VERTEX_UNIFORM_VECTORS),A=s.getParameter(s.MAX_VARYING_VECTORS),v=s.getParameter(s.MAX_FRAGMENT_UNIFORM_VECTORS),b=s.getParameter(s.MAX_SAMPLES),E=s.getParameter(s.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:o,textureTypeReadable:a,precision:c,logarithmicDepthBuffer:d,reversedDepthBuffer:u,maxTextures:f,maxVertexTextures:p,maxTextureSize:_,maxCubemapSize:m,maxAttributes:g,maxVertexUniforms:y,maxVaryings:A,maxFragmentUniforms:v,maxSamples:b,samples:E}}function M_(s){let e=this,t=null,n=0,i=!1,r=!1,o=new Hn,a=new Ue,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(u,d){let f=u.length!==0||d||n!==0||i;return i=d,n=u.length,f},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(u,d){t=h(u,d,0)},this.setState=function(u,d,f){let p=u.clippingPlanes,_=u.clipIntersection,m=u.clipShadows,g=s.get(u);if(!i||p===null||p.length===0||r&&!m)r?h(null):c();else{let y=r?0:n,A=y*4,v=g.clippingState||null;l.value=v,v=h(p,d,A,f);for(let b=0;b!==A;++b)v[b]=t[b];g.clippingState=v,this.numIntersection=_?this.numPlanes:0,this.numPlanes+=y}};function c(){l.value!==t&&(l.value=t,l.needsUpdate=n>0),e.numPlanes=n,e.numIntersection=0}function h(u,d,f,p){let _=u!==null?u.length:0,m=null;if(_!==0){if(m=l.value,p!==!0||m===null){let g=f+_*4,y=d.matrixWorldInverse;a.getNormalMatrix(y),(m===null||m.length<g)&&(m=new Float32Array(g));for(let A=0,v=f;A!==_;++A,v+=4)o.copy(u[A]).applyMatrix4(y,a),o.normal.toArray(m,v),m[v+3]=o.constant}l.value=m,l.needsUpdate=!0}return e.numPlanes=_,e.numIntersection=0,m}}var wo=class extends pn{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let n={width:e,height:e,depth:1},i=[n,n,n,n,n,n];this.texture=new jr(i),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},i=new Vn(5,5,5),r=new jn({name:"CubemapFromEquirect",uniforms:ws(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:Qt,blending:Ms});r.uniforms.tEquirect.value=t;let o=new vt(i,r),a=t.minFilter;return t.minFilter===An&&(t.minFilter=It),new ur(1,10,this).update(e,o),t.minFilter=a,o.geometry.dispose(),o.material.dispose(),this}clear(e,t=!0,n=!0,i=!0){let r=e.getRenderTarget();for(let o=0;o<6;o++)e.setRenderTarget(this,o),e.clear(t,n,i);e.setRenderTarget(r)}},Hf=256,b_=3,T_=20,hp=256,up=16,E_=3,A_=new F,w_=new Ee,Ul=class s{constructor(e){this._renderer=e,this._cubeSize=0,this._sourceTarget=null,this._cubeCamera=new ur(1,10,null),this._boxMesh=new vt(new Vn(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null,this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(e,t=0,n=.1,i=100,r={}){let{size:o=256,position:a=A_}=r,l=this._renderer;this._setSize(o);let c=this._allocateTarget(),h=this._getSourceTarget(!0);t>0&&(h.texture.mipmapsAutoUpdate=!1);let u=l.autoClear,d=l.autoClearColor,f=l.autoClearDepth,p=l.autoClearStencil,_=e.background;l.autoClear=!0,l.autoClearColor=!0,l.autoClearDepth=!0,l.autoClearStencil=!0,_===null&&(e.background=l.getClearColor(w_));let m=new ur(n,i,h);return m.position.copy(a),m.update(l,e),l.autoClear=u,l.autoClearColor=d,l.autoClearDepth=f,l.autoClearStencil=p,e.background=_,t>0&&(h.texture.mipmapsAutoUpdate=!0,this._blur(c,t)),this._applyPMREM(c),c}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=Wf(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=Vf(),this._compileMaterial(this._equirectMaterial))}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._boxMesh.geometry.dispose()}static lodToRoughness(e,t){return t>0?1-Math.sqrt(1-e/t):0}_setSize(e){this._cubeSize=Math.max(Hf,vh(e))}_fromTexture(e,t){e.mapping===Ts||e.mapping===mr?this._setSize(e.image.length===0?Hf:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4);let n=t||this._allocateTarget();return this._textureToCubemap(e),this._applyPMREM(n),n}_allocateTarget(){let e=this._cubeSize,t=Gf(e,!1,!1),n=Math.log2(e)-b_;for(let i=0;i<=n;i++)t.texture.mipmaps.push({width:e>>i,height:e>>i});return t.texture.name="PMREM",t.texture.isPMREMTexture=!0,t}_getSourceTarget(e=!1){let t=this._cubeSize,n=this._sourceTarget;return(n===null||n.width!==t||e&&n.depthBuffer===!1)&&(n!==null&&n.dispose(),this._sourceTarget=Gf(t,!0,e)),this._sourceTarget}_compileMaterial(e){this._boxMesh.material=e,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}_renderCube(e,t,n){let i=this._boxMesh,r=this._cubeCamera;i.material=n,r.renderTarget=e,r.activeMipmapLevel=t;let o=e.width>>t;e.viewport.set(0,0,o,o),r.update(this._renderer,i),e.viewport.set(0,0,e.width,e.height)}_textureToCubemap(e){let t;e.mapping===Ts||e.mapping===mr?(this._cubemapMaterial===null&&(this._cubemapMaterial=Wf()),t=this._cubemapMaterial,t.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=Vf()),t=this._equirectMaterial),t.uniforms.envMap.value=e,this._renderCube(this._getSourceTarget(),0,t)}_applyPMREM(e){this._ggxMaterial===null&&(this._ggxMaterial=R_(),this._integrationMaterial=C_());let t=this._cubeSize,n=e.texture.mipmaps.length-1,i=this._ggxMaterial.uniforms;i.envMap.value=this._sourceTarget.texture;let r=this._integrationMaterial.uniforms;r.envMap.value=this._sourceTarget.texture,r.sourceLod.value=Math.log2(t/up);for(let o=0;o<=n;o++){let a=s.lodToRoughness(o,n);if(o>n-E_)r.roughness.value=a,this._renderCube(e,o,this._integrationMaterial);else{let l=a>0?Math.log2(t)+.5*Math.log2(6/(hp*Math.pow(a,4)))+.5:0;i.roughness.value=a,i.lodBias.value=l,this._renderCube(e,o,this._ggxMaterial)}}}_blur(e,t){this._blurMaterial===null&&(this._blurMaterial=I_());let n=this._blurMaterial,i=n.uniforms,r=this._sourceTarget;i.sigma.value=Math.min(t,Math.PI)/Math.SQRT2,i.envMap.value=r.texture,this._renderCube(e,0,n),i.envMap.value=e.texture,this._renderCube(r,0,n)}};function Gf(s,e,t){return new wo(s,{minFilter:An,generateMipmaps:e,type:Xn,colorSpace:jt,depthBuffer:t})}function Ro(s,e,t){return new jn({name:s,uniforms:e,vertexShader:Ye.cube_vert,fragmentShader:t,side:Qt,blending:Ms,depthTest:!1,depthWrite:!1})}function R_(){return Ro("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${hp}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function C_(){return Ro("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:up}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function I_(){return Ro("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${T_}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function Vf(){return Ro("PMREMEquirectangularToCubemap",{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function Wf(){return Ro("PMREMCubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureCube( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) ).rgb, 1.0 );

		}
	`)}function P_(s){let e=new WeakMap,t=new WeakMap,n=null;function i(d,f=!1){return d==null?null:f?o(d):r(d)}function r(d){if(d&&d.isTexture){let f=d.mapping;if(f===Wa||f===Xa)if(e.has(d)){let p=e.get(d).texture;return a(p,d.mapping)}else{let p=d.image;if(p&&p.height>0){let _=new wo(p.height);return _.fromEquirectangularTexture(s,d),e.set(d,_),d.addEventListener("dispose",c),a(_.texture,d.mapping)}else return null}}return d}function o(d){if(d&&d.isTexture&&d.isPMREMTexture!==!0){let f=d.mapping,p=f===Wa||f===Xa,_=f===Ts||f===mr;if(p||_){let m=t.get(d),g=m!==void 0?m.texture.pmremVersion:0;if(d.isRenderTargetTexture&&d.pmremVersion!==g)return n===null&&(n=new Ul(s)),m=p?n.fromEquirectangular(d,m):n.fromCubemap(d,m),m.texture.pmremVersion=d.pmremVersion,t.set(d,m),m.texture;if(m!==void 0)return m.texture;{let y=d.image;return p&&y&&y.height>0||_&&y&&l(y)?(n===null&&(n=new Ul(s)),m=p?n.fromEquirectangular(d):n.fromCubemap(d),m.texture.pmremVersion=d.pmremVersion,t.set(d,m),d.addEventListener("dispose",h),m.texture):null}}}return d}function a(d,f){return f===Wa?d.mapping=Ts:f===Xa&&(d.mapping=mr),d}function l(d){let f=0,p=6;for(let _=0;_<p;_++)d[_]!==void 0&&f++;return f===p}function c(d){let f=d.target;f.removeEventListener("dispose",c);let p=e.get(f);p!==void 0&&(e.delete(f),p.dispose())}function h(d){let f=d.target;f.removeEventListener("dispose",h);let p=t.get(f);p!==void 0&&(t.delete(f),p.dispose())}function u(){e=new WeakMap,t=new WeakMap,n!==null&&(n.dispose(),n=null)}return{get:i,dispose:u}}function L_(s){let e={};function t(n){if(e[n]!==void 0)return e[n];let i=s.getExtension(n);return e[n]=i,i}return{has:function(n){return t(n)!==null},init:function(){t("EXT_color_buffer_float"),t("WEBGL_clip_cull_distance"),t("OES_texture_float_linear"),t("EXT_color_buffer_half_float"),t("WEBGL_multisampled_render_to_texture"),t("WEBGL_render_shared_exponent")},get:function(n){let i=t(n);return i===null&&hs("WebGLRenderer: "+n+" extension not supported."),i}}}function N_(s,e,t,n){let i={},r=new WeakMap,o=new FinalizationRegistry(p=>delete i[p]);function a(p){l(p.target)}function l(p){p.index!==null&&e.remove(p.index);for(let m in p.attributes)e.remove(p.attributes[m]);p.removeEventListener("dispose",a),delete i[p.id],o.unregister(p);let _=r.get(p);_&&(e.remove(_),r.delete(p)),n.releaseStatesOfGeometry(p),p.isInstancedBufferGeometry===!0&&delete p._maxInstanceCount,t.memory.geometries--}function c(p,_){return i[_.id]!==void 0||(_.addEventListener("dispose",a),i[_.id]=new WeakRef(_),o.register(_,_.id,_),t.memory.geometries++),_}function h(p){let _=p.attributes;for(let m in _)e.update(_[m],s.ARRAY_BUFFER)}function u(p){let _=p.index,m=p.attributes.position,g=0;if(m===void 0)return;let y=_!==null?_.array.length:m.array.length/3-1,A=m.count>=65535?qr:Xr,v=new A(Math.ceil(y/3)*6,1),b=v.array;if(_!==null){let x=_.array;g=_.version;for(let S=0,C=0;S<y;S+=3){let R=x[S+0],L=x[S+1],D=x[S+2];b[C++]=R,b[C++]=L,b[C++]=L,b[C++]=D,b[C++]=D,b[C++]=R}}else{g=m.version;for(let x=0,S=0;x<y;x+=3){let C=x+0,R=x+1,L=x+2;b[S++]=C,b[S++]=R,b[S++]=R,b[S++]=L,b[S++]=L,b[S++]=C}}v.version=g;let E=r.get(p);E&&e.remove(E),r.set(p,v)}function d(p){let _=r.get(p);if(_){let m=p.index;m!==null&&_.version<m.version&&u(p)}else u(p);return r.get(p)}function f(){for(let p in i){let _=i[p].deref();_!==void 0&&l(_)}}return{get:c,update:h,getWireframeAttribute:d,dispose:f}}function D_(s,e,t){let n;function i(u){n=u}let r,o;function a(u){r=u.type,o=u.bytesPerElement}function l(u,d){s.drawElements(n,d,r,u*o),t.update(d,n,1)}function c(u,d,f){f!==0&&(s.drawElementsInstanced(n,d,r,u*o,f),t.update(d,n,f))}function h(u,d,f){if(f===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n,d,0,r,u,0,f);let _=0;for(let m=0;m<f;m++)_+=d[m];t.update(_,n,1)}this.setMode=i,this.setIndex=a,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function O_(s){let e={geometries:0,textures:0},t={frame:0,calls:0,triangles:0,points:0,lines:0};function n(r,o,a){switch(t.calls++,o){case s.TRIANGLES:t.triangles+=a*(r/3);break;case s.LINES:t.lines+=a*(r/2);break;case s.LINE_STRIP:t.lines+=a*(r-1);break;case s.LINE_LOOP:t.lines+=a*r;break;case s.POINTS:t.points+=a*r;break;default:De("WebGLInfo: Unknown draw mode:",o);break}}function i(){t.calls=0,t.triangles=0,t.points=0,t.lines=0}return{memory:e,render:t,programs:null,autoReset:!0,reset:i,update:n}}function U_(s,e,t){let n=new WeakMap,i=new ot;function r(o,a,l){let c=o.morphTargetInfluences,h=a.morphAttributes.position||a.morphAttributes.normal||a.morphAttributes.color,u=h!==void 0?h.length:0,d=n.get(a);if(d===void 0||d.count!==u){let C=function(){x.dispose(),n.delete(a),a.removeEventListener("dispose",C)};d!==void 0&&d.texture.dispose();let f=a.morphAttributes.position!==void 0,p=a.morphAttributes.normal!==void 0,_=a.morphAttributes.color!==void 0,m=a.morphAttributes.position||[],g=a.morphAttributes.normal||[],y=a.morphAttributes.color||[],A=0;f===!0&&(A=1),p===!0&&(A=2),_===!0&&(A=3);let v=a.attributes.position.count*A,b=1;v>e.maxTextureSize&&(b=Math.ceil(v/e.maxTextureSize),v=e.maxTextureSize);let E=new Float32Array(v*b*4*u),x=new Gr(E,v,b,u);x.type=xn,x.needsUpdate=!0;let S=A*4;for(let R=0;R<u;R++){let L=m[R],D=g[R],k=y[R],I=v*b*4*R;for(let W=0;W<L.count;W++){let O=W*S;f===!0&&(i.fromBufferAttribute(L,W),E[I+O+0]=i.x,E[I+O+1]=i.y,E[I+O+2]=i.z,E[I+O+3]=0),p===!0&&(i.fromBufferAttribute(D,W),E[I+O+4]=i.x,E[I+O+5]=i.y,E[I+O+6]=i.z,E[I+O+7]=0),_===!0&&(i.fromBufferAttribute(k,W),E[I+O+8]=i.x,E[I+O+9]=i.y,E[I+O+10]=i.z,E[I+O+11]=k.itemSize===4?i.w:1)}}d={count:u,texture:x,size:new Le(v,b)},n.set(a,d),a.addEventListener("dispose",C)}if(o.isInstancedMesh===!0&&o.morphTexture!==null)l.getUniforms().setValue(s,"morphTexture",o.morphTexture,t);else{let f=0;for(let _=0;_<c.length;_++)f+=c[_];let p=a.morphTargetsRelative?1:1-f;l.getUniforms().setValue(s,"morphTargetBaseInfluence",p),l.getUniforms().setValue(s,"morphTargetInfluences",c)}l.getUniforms().setValue(s,"morphTargetsTexture",d.texture,t),l.getUniforms().setValue(s,"morphTargetsTextureSize",d.size)}return{update:r}}function F_(s,e,t,n,i){let r=new WeakMap;function o(c){let h=i.render.frame,u=c.geometry,d=e.get(c,u);if(r.get(d)!==h&&(e.update(d),r.set(d,h)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),r.get(c)!==h&&(t.update(c.instanceMatrix,s.ARRAY_BUFFER),c.instanceColor!==null&&t.update(c.instanceColor,s.ARRAY_BUFFER),r.set(c,h))),c.isSkinnedMesh){let f=c.skeleton;r.get(f)!==h&&(f.update(),r.set(f,h))}return d}function a(){r=new WeakMap}function l(c){let h=c.target;h.removeEventListener("dispose",l),n.releaseStatesOfObject(h),t.remove(h.instanceMatrix),h.instanceColor!==null&&t.remove(h.instanceColor)}return{update:o,dispose:a}}var z_={[eh]:"LINEAR_TONE_MAPPING",[th]:"REINHARD_TONE_MAPPING",[nh]:"CINEON_TONE_MAPPING",[xo]:"ACES_FILMIC_TONE_MAPPING",[sh]:"AGX_TONE_MAPPING",[rh]:"NEUTRAL_TONE_MAPPING",[ih]:"CUSTOM_TONE_MAPPING"};function B_(s,e,t,n,i,r){let o=new pn(e,t,{type:s,depthBuffer:i,stencilBuffer:r,samples:n?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),a=null,l=null,c=null,h=new Mt;h.setAttribute("position",new it([-1,3,0,-1,-1,0,3,-1,0],3)),h.setAttribute("uv",new it([0,2,0,0,2,0],2));let u=new Ia({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),d=new vt(h,u),f=new vs(-1,1,1,-1,0,1),p=null,_=null,m=!1,g,y=null,A=[],v=!1;this.setSize=function(b,E){o.setSize(b,E),a!==null&&a.setSize(b,E),l!==null&&l.setSize(b,E);for(let x=0;x<A.length;x++){let S=A[x];S.setSize&&S.setSize(b,E)}},this.setEffects=function(b){A=b,v=A.length>0&&A[0].isRenderPass===!0;let E=o.width,x=o.height;A.length>0&&a===null&&(a=new pn(E,x,{type:Xn,depthBuffer:!1,stencilBuffer:!1}),l=new pn(E,x,{type:Xn,depthBuffer:!1,stencilBuffer:!1}));let S=i===!0&&A.some(C=>C.needsDepthTexture===!0);S!==(o.depthTexture!==null)&&(S===!0&&c===null&&(c=new bi(E,x),r===!0&&(c.format=Pi,c.type=As)),o.dispose(),o.depthTexture=S?c:null,o.resolveDepthBuffer=S,o.storeMultisampledDepthBuffer=S);for(let C=0;C<A.length;C++){let R=A[C];R.setSize&&R.setSize(E,x),S&&R.needsDepthTexture===!0&&R.setDepthTexture&&R.setDepthTexture(c)}},this.begin=function(b,E){if(m||b.toneMapping===ii&&A.length===0)return!1;if(y=E,E!==null){let x=E.width,S=E.height;(o.width!==x||o.height!==S)&&this.setSize(x,S)}return v===!1&&b.setRenderTarget(o),g=b.toneMapping,b.toneMapping=ii,!0},this.hasRenderPass=function(){return v},this.end=function(b,E){b.toneMapping=g,m=!0;let x=o,S=a;for(let C=0;C<A.length;C++){let R=A[C];R.enabled!==!1&&(R.render(b,S,x,E),R.needsSwap!==!1&&(x=S,S=S===a?l:a))}if(p!==b.outputColorSpace||_!==b.toneMapping){p=b.outputColorSpace,_=b.toneMapping,u.defines={},Ze.getTransfer(p)===nt&&(u.defines.SRGB_TRANSFER="");let C=z_[_];C&&(u.defines[C]=""),u.needsUpdate=!0}u.uniforms.tDiffuse.value=x.texture,b.setRenderTarget(y),b.render(d,f),y=null,m=!1},this.isCompositing=function(){return m},this.dispose=function(){o.dispose(),a!==null&&a.dispose(),l!==null&&l.dispose(),h.dispose(),u.dispose()}}var dp=new Pt,fp=new bi(1,1),pp=new Qr(1),mp=new Gr,gp=new Aa,xp=new jr,Xf=[],qf=[],Yf=new Float32Array(16),Kf=new Float32Array(9),Zf=new Float32Array(4);function Sr(s,e,t){let n=s[0];if(n<=0||n>0)return s;let i=e*t,r=Xf[i];if(r===void 0&&(r=new Float32Array(i),Xf[i]=r),e!==0){n.toArray(r,0);for(let o=1,a=0;o!==e;++o)a+=t,s[o].toArray(r,a)}return r}function Lt(s,e){if(s.length!==e.length)return!1;for(let t=0,n=s.length;t<n;t++)if(s[t]!==e[t])return!1;return!0}function Nt(s,e){for(let t=0,n=e.length;t<n;t++)s[t]=e[t]}function zl(s,e){let t=qf[e];t===void 0&&(t=new Int32Array(e),qf[e]=t);for(let n=0;n!==e;++n)t[n]=s.allocateTextureUnit();return t}function k_(s,e){let t=this.cache;t[0]!==e&&(s.uniform1f(this.addr,e),t[0]=e)}function H_(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(s.uniform2f(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Lt(t,e))return;s.uniform2fv(this.addr,e),Nt(t,e)}}function G_(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(s.uniform3f(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else if(e.r!==void 0)(t[0]!==e.r||t[1]!==e.g||t[2]!==e.b)&&(s.uniform3f(this.addr,e.r,e.g,e.b),t[0]=e.r,t[1]=e.g,t[2]=e.b);else{if(Lt(t,e))return;s.uniform3fv(this.addr,e),Nt(t,e)}}function V_(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(s.uniform4f(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Lt(t,e))return;s.uniform4fv(this.addr,e),Nt(t,e)}}function W_(s,e){let t=this.cache,n=e.elements;if(n===void 0){if(Lt(t,e))return;s.uniformMatrix2fv(this.addr,!1,e),Nt(t,e)}else{if(Lt(t,n))return;Zf.set(n),s.uniformMatrix2fv(this.addr,!1,Zf),Nt(t,n)}}function X_(s,e){let t=this.cache,n=e.elements;if(n===void 0){if(Lt(t,e))return;s.uniformMatrix3fv(this.addr,!1,e),Nt(t,e)}else{if(Lt(t,n))return;Kf.set(n),s.uniformMatrix3fv(this.addr,!1,Kf),Nt(t,n)}}function q_(s,e){let t=this.cache,n=e.elements;if(n===void 0){if(Lt(t,e))return;s.uniformMatrix4fv(this.addr,!1,e),Nt(t,e)}else{if(Lt(t,n))return;Yf.set(n),s.uniformMatrix4fv(this.addr,!1,Yf),Nt(t,n)}}function Y_(s,e){let t=this.cache;t[0]!==e&&(s.uniform1i(this.addr,e),t[0]=e)}function K_(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(s.uniform2i(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Lt(t,e))return;s.uniform2iv(this.addr,e),Nt(t,e)}}function Z_(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(s.uniform3i(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(Lt(t,e))return;s.uniform3iv(this.addr,e),Nt(t,e)}}function $_(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(s.uniform4i(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Lt(t,e))return;s.uniform4iv(this.addr,e),Nt(t,e)}}function j_(s,e){let t=this.cache;t[0]!==e&&(s.uniform1ui(this.addr,e),t[0]=e)}function J_(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(s.uniform2ui(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Lt(t,e))return;s.uniform2uiv(this.addr,e),Nt(t,e)}}function Q_(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(s.uniform3ui(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(Lt(t,e))return;s.uniform3uiv(this.addr,e),Nt(t,e)}}function ey(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(s.uniform4ui(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Lt(t,e))return;s.uniform4uiv(this.addr,e),Nt(t,e)}}function Bl(s){return s.version===0&&(s.compareFunction=gh,s.needsUpdate=!0),s}function ty(s,e,t){let n=this.cache,i=t.allocateTextureUnit();n[0]!==i&&(s.uniform1i(this.addr,i),n[0]=i);let r;this.type===s.SAMPLER_2D_SHADOW?r=Bl(fp):r=dp,t.setTexture2D(e||r,i)}function ny(s,e,t){let n=this.cache,i=t.allocateTextureUnit();n[0]!==i&&(s.uniform1i(this.addr,i),n[0]=i),t.setTexture3D(e||gp,i)}function iy(s,e,t){let n=this.cache,i=t.allocateTextureUnit();n[0]!==i&&(s.uniform1i(this.addr,i),n[0]=i);let r;this.type===s.SAMPLER_CUBE_SHADOW?r=Bl(pp):r=xp,t.setTextureCube(e||r,i)}function sy(s,e,t){let n=this.cache,i=t.allocateTextureUnit();n[0]!==i&&(s.uniform1i(this.addr,i),n[0]=i),t.setTexture2DArray(e||mp,i)}function ry(s){switch(s){case 5126:return k_;case 35664:return H_;case 35665:return G_;case 35666:return V_;case 35674:return W_;case 35675:return X_;case 35676:return q_;case 5124:case 35670:return Y_;case 35667:case 35671:return K_;case 35668:case 35672:return Z_;case 35669:case 35673:return $_;case 5125:return j_;case 36294:return J_;case 36295:return Q_;case 36296:return ey;case 35678:case 36198:case 36298:case 36306:case 35682:return ty;case 35679:case 36299:case 36307:return ny;case 35680:case 36300:case 36308:case 36293:return iy;case 36289:case 36303:case 36311:case 36292:return sy}}function oy(s,e){s.uniform1fv(this.addr,e)}function ay(s,e){let t=Sr(e,this.size,2);s.uniform2fv(this.addr,t)}function ly(s,e){let t=Sr(e,this.size,3);s.uniform3fv(this.addr,t)}function cy(s,e){let t=Sr(e,this.size,4);s.uniform4fv(this.addr,t)}function hy(s,e){let t=Sr(e,this.size,4);s.uniformMatrix2fv(this.addr,!1,t)}function uy(s,e){let t=Sr(e,this.size,9);s.uniformMatrix3fv(this.addr,!1,t)}function dy(s,e){let t=Sr(e,this.size,16);s.uniformMatrix4fv(this.addr,!1,t)}function fy(s,e){s.uniform1iv(this.addr,e)}function py(s,e){s.uniform2iv(this.addr,e)}function my(s,e){s.uniform3iv(this.addr,e)}function gy(s,e){s.uniform4iv(this.addr,e)}function xy(s,e){s.uniform1uiv(this.addr,e)}function _y(s,e){s.uniform2uiv(this.addr,e)}function yy(s,e){s.uniform3uiv(this.addr,e)}function vy(s,e){s.uniform4uiv(this.addr,e)}function Sy(s,e,t){let n=this.cache,i=e.length,r=zl(t,i);Lt(n,r)||(s.uniform1iv(this.addr,r),Nt(n,r));let o;this.type===s.SAMPLER_2D_SHADOW?o=Bl(fp):o=dp;for(let a=0;a!==i;++a)t.setTexture2D(e[a]||o,r[a])}function My(s,e,t){let n=this.cache,i=e.length,r=zl(t,i);Lt(n,r)||(s.uniform1iv(this.addr,r),Nt(n,r));for(let o=0;o!==i;++o)t.setTexture3D(e[o]||gp,r[o])}function by(s,e,t){let n=this.cache,i=e.length,r=zl(t,i);Lt(n,r)||(s.uniform1iv(this.addr,r),Nt(n,r));let o;this.type===s.SAMPLER_CUBE_SHADOW?o=Bl(pp):o=xp;for(let a=0;a!==i;++a)t.setTextureCube(e[a]||o,r[a])}function Ty(s,e,t){let n=this.cache,i=e.length,r=zl(t,i);Lt(n,r)||(s.uniform1iv(this.addr,r),Nt(n,r));for(let o=0;o!==i;++o)t.setTexture2DArray(e[o]||mp,r[o])}function Ey(s){switch(s){case 5126:return oy;case 35664:return ay;case 35665:return ly;case 35666:return cy;case 35674:return hy;case 35675:return uy;case 35676:return dy;case 5124:case 35670:return fy;case 35667:case 35671:return py;case 35668:case 35672:return my;case 35669:case 35673:return gy;case 5125:return xy;case 36294:return _y;case 36295:return yy;case 36296:return vy;case 35678:case 36198:case 36298:case 36306:case 35682:return Sy;case 35679:case 36299:case 36307:return My;case 35680:case 36300:case 36308:case 36293:return by;case 36289:case 36303:case 36311:case 36292:return Ty}}var Dh=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.setValue=ry(t.type)}},Oh=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=Ey(t.type)}},Uh=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,n){let i=this.seq;for(let r=0,o=i.length;r!==o;++r){let a=i[r];a.setValue(e,t[a.id],n)}}},Lh=/(\w+)(\])?(\[|\.)?/g;function $f(s,e){s.seq.push(e),s.map[e.id]=e}function Ay(s,e,t){let n=s.name,i=n.length;for(Lh.lastIndex=0;;){let r=Lh.exec(n),o=Lh.lastIndex,a=r[1],l=r[2]==="]",c=r[3];if(l&&(a=a|0),c===void 0||c==="["&&o+2===i){$f(t,c===void 0?new Dh(a,s,e):new Oh(a,s,e));break}else{let u=t.map[a];u===void 0&&(u=new Uh(a),$f(t,u)),t=u}}}var vr=class{constructor(e,t){this.seq=[],this.map={};let n=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let o=0;o<n;++o){let a=e.getActiveUniform(t,o),l=e.getUniformLocation(t,a.name);Ay(a,l,this)}let i=[],r=[];for(let o of this.seq)o.type===e.SAMPLER_2D_SHADOW||o.type===e.SAMPLER_CUBE_SHADOW||o.type===e.SAMPLER_2D_ARRAY_SHADOW?i.push(o):r.push(o);i.length>0&&(this.seq=i.concat(r))}setValue(e,t,n,i){let r=this.map[t];r!==void 0&&r.setValue(e,n,i)}setOptional(e,t,n){let i=t[n];i!==void 0&&this.setValue(e,n,i)}static upload(e,t,n,i){for(let r=0,o=t.length;r!==o;++r){let a=t[r],l=n[a.id];l.needsUpdate!==!1&&a.setValue(e,l.value,i)}}static seqWithValue(e,t){let n=[];for(let i=0,r=e.length;i!==r;++i){let o=e[i];o.id in t&&n.push(o)}return n}};function jf(s,e,t){let n=s.createShader(e);return s.shaderSource(n,t),s.compileShader(n),n}var wy=37297,Ry=0;function Cy(s,e){let t=s.split(`
`),n=[],i=Math.max(e-6,0),r=Math.min(e+6,t.length);for(let o=i;o<r;o++){let a=o+1;n.push(`${a===e?">":" "} ${a}: ${t[o]}`)}return n.join(`
`)}var Jf=new Ue;function Iy(s){Ze._getMatrix(Jf,Ze.workingColorSpace,s);let e=`mat3( ${Jf.elements.map(t=>t.toFixed(4))} )`;switch(Ze.getTransfer(s)){case kr:return[e,"LinearTransferOETF"];case nt:return[e,"sRGBTransferOETF"];default:return Ce("WebGLProgram: Unsupported color space: ",s),[e,"LinearTransferOETF"]}}function Qf(s,e,t){let n=s.getShaderParameter(e,s.COMPILE_STATUS),r=(s.getShaderInfoLog(e)||"").trim();if(n&&r==="")return"";let o=/ERROR: 0:(\d+)/.exec(r);if(o){let a=parseInt(o[1]);return t.toUpperCase()+`

`+r+`

`+Cy(s.getShaderSource(e),a)}else return r}function Py(s,e){let t=Iy(e);return[`vec4 ${s}( vec4 value ) {`,`	return ${t[1]}( vec4( ${t[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}var Ly={[eh]:"Linear",[th]:"Reinhard",[nh]:"Cineon",[xo]:"ACESFilmic",[sh]:"AgX",[rh]:"Neutral",[ih]:"Custom"};function Ny(s,e){let t=Ly[e];return t===void 0?(Ce("WebGLProgram: Unsupported toneMapping:",e),"vec3 "+s+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+s+"( vec3 color ) { return "+t+"ToneMapping( color ); }"}var Ol=new F;function Dy(){Ze.getLuminanceCoefficients(Ol);let s=Ol.x.toFixed(4),e=Ol.y.toFixed(4),t=Ol.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${s}, ${e}, ${t} );`,"	return dot( weights, rgb );","}"].join(`
`)}function Oy(s){return[s.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",s.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(Ao).join(`
`)}function Uy(s){let e=[];for(let t in s){let n=s[t];n!==!1&&e.push("#define "+t+" "+n)}return e.join(`
`)}function Fy(s,e){let t={},n=s.getProgramParameter(e,s.ACTIVE_ATTRIBUTES);for(let i=0;i<n;i++){let r=s.getActiveAttrib(e,i),o=r.name,a=1;r.type===s.FLOAT_MAT2&&(a=2),r.type===s.FLOAT_MAT3&&(a=3),r.type===s.FLOAT_MAT4&&(a=4),t[o]={type:r.type,location:s.getAttribLocation(e,o),locationSize:a}}return t}function Ao(s){return s!==""}function ep(s,e){let t=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return s.replace(/NUM_SUN_LIGHTS/g,e.numSunLights).replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,t).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,e.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,e.numLightProbeGrids)}function tp(s,e){return s.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}var zy=/^[ \t]*#include +<([\w\d./]+)>/gm;function Fh(s){return s.replace(zy,By)}function By(s,e){let t=Ye[e];if(t===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+e+">");return Fh(t)}var ky=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function np(s){return s.replace(ky,Hy)}function Hy(s,e,t,n){let i="";for(let r=parseInt(e);r<parseInt(t);r++)i+=n.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return i}function ip(s){let e=`precision ${s.precision} float;
	precision ${s.precision} int;
	precision ${s.precision} sampler2D;
	precision ${s.precision} samplerCube;
	precision ${s.precision} sampler3D;
	precision ${s.precision} sampler2DArray;
	precision ${s.precision} sampler2DShadow;
	precision ${s.precision} samplerCubeShadow;
	precision ${s.precision} sampler2DArrayShadow;
	precision ${s.precision} isampler2D;
	precision ${s.precision} isampler3D;
	precision ${s.precision} isamplerCube;
	precision ${s.precision} isampler2DArray;
	precision ${s.precision} usampler2D;
	precision ${s.precision} usampler3D;
	precision ${s.precision} usamplerCube;
	precision ${s.precision} usampler2DArray;
	`;return s.precision==="highp"?e+=`
#define HIGH_PRECISION`:s.precision==="mediump"?e+=`
#define MEDIUM_PRECISION`:s.precision==="lowp"&&(e+=`
#define LOW_PRECISION`),e}var Gy={[mo]:"SHADOWMAP_TYPE_PCF",[fr]:"SHADOWMAP_TYPE_VSM"};function Vy(s){return Gy[s.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var Wy={[mr]:"ENVMAP_MODE_REFRACTION"};function Xy(s){return s.envMap===!1?"ENVMAP_MODE_REFLECTION":Wy[s.envMapMode]||"ENVMAP_MODE_REFLECTION"}var qy={[go]:"ENVMAP_BLENDING_MULTIPLY",[vf]:"ENVMAP_BLENDING_MIX",[Sf]:"ENVMAP_BLENDING_ADD"};function Yy(s){return s.envMap===!1?"ENVMAP_BLENDING_NONE":qy[s.combine]||"ENVMAP_BLENDING_NONE"}function Ky(s,e,t,n){let i=s.getContext(),r=t.defines,o=t.vertexShader,a=t.fragmentShader,l=Vy(t),c=t.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",h=Xy(t),u=Yy(t),d=Oy(t),f=Uy(r),p=i.createProgram(),_,m,g=t.glslVersion?"#version "+t.glslVersion+`
`:"";t.isRawShaderMaterial?(_=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f].filter(Ao).join(`
`),_.length>0&&(_+=`
`),m=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f].filter(Ao).join(`
`),m.length>0&&(m+=`
`)):(_=[ip(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f,t.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",t.batching?"#define USE_BATCHING":"",t.batchingColor?"#define USE_BATCHING_COLOR":"",t.instancing?"#define USE_INSTANCING":"",t.instancingColor?"#define USE_INSTANCING_COLOR":"",t.instancingMorph?"#define USE_INSTANCING_MORPH":"",t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.map?"#define USE_MAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+h:"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.displacementMap?"#define USE_DISPLACEMENTMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.mapUv?"#define MAP_UV "+t.mapUv:"",t.alphaMapUv?"#define ALPHAMAP_UV "+t.alphaMapUv:"",t.lightMapUv?"#define LIGHTMAP_UV "+t.lightMapUv:"",t.aoMapUv?"#define AOMAP_UV "+t.aoMapUv:"",t.emissiveMapUv?"#define EMISSIVEMAP_UV "+t.emissiveMapUv:"",t.bumpMapUv?"#define BUMPMAP_UV "+t.bumpMapUv:"",t.normalMapUv?"#define NORMALMAP_UV "+t.normalMapUv:"",t.displacementMapUv?"#define DISPLACEMENTMAP_UV "+t.displacementMapUv:"",t.metalnessMapUv?"#define METALNESSMAP_UV "+t.metalnessMapUv:"",t.roughnessMapUv?"#define ROUGHNESSMAP_UV "+t.roughnessMapUv:"",t.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+t.anisotropyMapUv:"",t.clearcoatMapUv?"#define CLEARCOATMAP_UV "+t.clearcoatMapUv:"",t.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+t.clearcoatNormalMapUv:"",t.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+t.clearcoatRoughnessMapUv:"",t.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+t.diffuseRoughnessMapUv:"",t.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+t.iridescenceMapUv:"",t.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+t.iridescenceThicknessMapUv:"",t.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+t.sheenColorMapUv:"",t.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+t.sheenRoughnessMapUv:"",t.specularMapUv?"#define SPECULARMAP_UV "+t.specularMapUv:"",t.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+t.specularColorMapUv:"",t.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+t.specularIntensityMapUv:"",t.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+t.transmissionMapUv:"",t.thicknessMapUv?"#define THICKNESSMAP_UV "+t.thicknessMapUv:"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexNormals?"#define HAS_NORMAL":"",t.vertexColors?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.flatShading?"#define FLAT_SHADED":"",t.skinning?"#define USE_SKINNING":"",t.morphTargets?"#define USE_MORPHTARGETS":"",t.morphNormals&&t.flatShading===!1?"#define USE_MORPHNORMALS":"",t.morphColors?"#define USE_MORPHCOLORS":"",t.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+t.morphTextureStride:"",t.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+t.morphTargetsCount:"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.sizeAttenuation?"#define USE_SIZEATTENUATION":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(Ao).join(`
`),m=[ip(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f,t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",t.map?"#define USE_MAP":"",t.matcap?"#define USE_MATCAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+c:"",t.envMap?"#define "+h:"",t.envMap?"#define "+u:"",t.envMapPMREM?"#define ENVMAP_MAX_LOD "+t.envMapMaxLod+".0":"",t.envMapPMREM?"#define ENVMAP_SIZE "+t.envMapSize+".0":"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoat?"#define USE_CLEARCOAT":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",t.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",t.dispersion?"#define USE_DISPERSION":"",t.retroreflection?"#define USE_RETROREFLECTION":"",t.iridescence?"#define USE_IRIDESCENCE":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaTest?"#define USE_ALPHATEST":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.sheen?"#define USE_SHEEN":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors||t.instancingColor?"#define USE_COLOR":"",t.vertexAlphas||t.batchingColor?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.gradientMap?"#define USE_GRADIENTMAP":"",t.flatShading?"#define FLAT_SHADED":"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",t.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",t.toneMapping!==ii?"#define TONE_MAPPING":"",t.toneMapping!==ii?Ye.tonemapping_pars_fragment:"",t.toneMapping!==ii?Ny("toneMapping",t.toneMapping):"",t.dithering?"#define DITHERING":"",t.opaque?"#define OPAQUE":"",Ye.colorspace_pars_fragment,Py("linearToOutputTexel",t.outputColorSpace),Dy(),t.useDepthPacking?"#define DEPTH_PACKING "+t.depthPacking:"",`
`].filter(Ao).join(`
`)),o=Fh(o),o=ep(o,t),o=tp(o,t),a=Fh(a),a=ep(a,t),a=tp(a,t),o=np(o),a=np(a),t.isRawShaderMaterial!==!0&&(g=`#version 300 es
`,_=[d,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+_,m=["#define varying in",t.glslVersion===_h?"":"layout(location = 0) out highp vec4 pc_fragColor;",t.glslVersion===_h?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+m);let y=g+_+o,A=g+m+a,v=jf(i,i.VERTEX_SHADER,y),b=jf(i,i.FRAGMENT_SHADER,A);i.attachShader(p,v),i.attachShader(p,b),t.index0AttributeName!==void 0?i.bindAttribLocation(p,0,t.index0AttributeName):t.hasPositionAttribute===!0&&i.bindAttribLocation(p,0,"position"),i.linkProgram(p);function E(R){if(s.debug.checkShaderErrors){let L=i.getProgramInfoLog(p)||"",D=i.getShaderInfoLog(v)||"",k=i.getShaderInfoLog(b)||"",I=L.trim(),W=D.trim(),O=k.trim(),U=!0,Q=!0;if(i.getProgramParameter(p,i.LINK_STATUS)===!1)if(U=!1,typeof s.debug.onShaderError=="function")s.debug.onShaderError(i,p,v,b);else{let B=Qf(i,v,"vertex"),j=Qf(i,b,"fragment");De("WebGLProgram: Shader Error "+i.getError()+" - VALIDATE_STATUS "+i.getProgramParameter(p,i.VALIDATE_STATUS)+`

Material Name: `+R.name+`
Material Type: `+R.type+`

Program Info Log: `+I+`
`+B+`
`+j)}else I!==""?Ce("WebGLProgram: Program Info Log:",I):(W===""||O==="")&&(Q=!1);Q&&(R.diagnostics={runnable:U,programLog:I,vertexShader:{log:W,prefix:_},fragmentShader:{log:O,prefix:m}})}i.deleteShader(v),i.deleteShader(b),x=new vr(i,p),S=Fy(i,p)}let x;this.getUniforms=function(){return x===void 0&&E(this),x};let S;this.getAttributes=function(){return S===void 0&&E(this),S};let C=t.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return C===!1&&(C=i.getProgramParameter(p,wy)),C},this.destroy=function(){n.releaseStatesOfProgram(this),i.deleteProgram(p),this.program=void 0},this.type=t.shaderType,this.name=t.shaderName,this.id=Ry++,this.cacheKey=e,this.usedTimes=1,this.program=p,this.vertexShader=v,this.fragmentShader=b,this}var Zy=0,zh=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e,t,n){let i=this._getShaderCacheForMaterial(e);return i.has(t)===!1&&(i.add(t),t.usedTimes++),i.has(n)===!1&&(i.add(n),n.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let n of t)n.usedTimes--,n.usedTimes===0&&this.shaderCache.delete(n.code);return this.materialCache.delete(e),this}getVertexShaderStage(e){return this._getShaderStage(e.vertexShader)}getFragmentShaderStage(e){return this._getShaderStage(e.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,n=t.get(e);return n===void 0&&(n=new Set,t.set(e,n)),n}_getShaderStage(e){let t=this.shaderCache,n=t.get(e);return n===void 0&&(n=new Bh(e),t.set(e,n)),n}},Bh=class{constructor(e){this.id=Zy++,this.code=e,this.usedTimes=0}};function $y(s){return s===Ki||s===Mo||s===bo}function jy(s,e,t,n,i,r){let o=new tr,a=new zh,l=new Set,c=[],h=new Map,u=n.logarithmicDepthBuffer,d={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function f(x){return l.add(x),x===0?"uv":`uv${x}`}function p(x,S,C,R,L,D){let k=R.fog,I=L.geometry,W=x.isMeshStandardMaterial||x.isMeshLambertMaterial||x.isMeshPhongMaterial?R.environment:null,O=x.isMeshStandardMaterial||x.isMeshLambertMaterial&&!x.envMap||x.isMeshPhongMaterial&&!x.envMap,U=e.get(x.envMap||W,O),Q=d[x.type],B=n.precision;x.precision!==null&&(B=n.getMaxPrecision(x.precision),B!==x.precision&&Ce("WebGLProgram.getParameters:",x.precision,"not supported, using",B,"instead."));let j=I.morphAttributes.position||I.morphAttributes.normal||I.morphAttributes.color,Z=j!==void 0?j.length:0,oe=0;I.morphAttributes.position!==void 0&&(oe=1),I.morphAttributes.normal!==void 0&&(oe=2),I.morphAttributes.color!==void 0&&(oe=3);let Me,q,ae,ce;if(Q){let ye=oi[Q];Me=ye.vertexShader,q=ye.fragmentShader}else{Me=x.vertexShader,q=x.fragmentShader;let ye=a.getVertexShaderStage(x),rt=a.getFragmentShaderStage(x);a.update(x,ye,rt),ae=ye.id,ce=rt.id}let ne=s.getRenderTarget(),ie=s.state.buffers.depth.getReversed(),_e=L.isInstancedMesh===!0,He=L.isBatchedMesh===!0,be=!!x.map,Ge=!!x.matcap,Ke=!!U,Be=Ke&&U.isPMREMTexture===!0,at=!!x.aoMap,Fe=!!x.lightMap,Xe=!!x.bumpMap&&x.wireframe===!1,st=!!x.normalMap,_n=!!x.displacementMap,Ut=!!x.emissiveMap,yn=!!x.metalnessMap,vn=!!x.roughnessMap,Sn=x.anisotropy>0,z=x.clearcoat>0,Mn=x.diffuseRoughness>0,ut=x.dispersion>0,dt=x.retroreflectivity>0,xe=x.iridescence>0,wt=x.sheen>0,Ne=x.transmission>0,ze=Sn&&!!x.anisotropyMap,w=z&&!!x.clearcoatMap,M=z&&!!x.clearcoatNormalMap,G=z&&!!x.clearcoatRoughnessMap,se=Mn&&!!x.diffuseRoughnessMap,te=xe&&!!x.iridescenceMap,he=xe&&!!x.iridescenceThicknessMap,me=wt&&!!x.sheenColorMap,$=wt&&!!x.sheenRoughnessMap,J=!!x.specularMap,de=!!x.specularColorMap,P=!!x.specularIntensityMap,ee=Ne&&!!x.transmissionMap,K=Ne&&!!x.thicknessMap,fe=!!x.gradientMap,le=!!x.alphaMap,ue=x.alphaTest>0,Ie=!!x.alphaHash,qe=!!x.extensions,re=ii;x.toneMapped&&(ne===null||ne.isXRRenderTarget===!0)&&(re=s.toneMapping);let Pe=Be?U.isCompressedCubeTexture?U.image[0].mipmaps:U.mipmaps:null,Ve={shaderID:Q,shaderType:x.type,shaderName:x.name,vertexShader:Me,fragmentShader:q,defines:x.defines,customVertexShaderID:ae,customFragmentShaderID:ce,isRawShaderMaterial:x.isRawShaderMaterial===!0,glslVersion:x.glslVersion,precision:B,batching:He,batchingColor:He&&L._colorsTexture!==null,instancing:_e,instancingColor:_e&&L.instanceColor!==null,instancingMorph:_e&&L.morphTexture!==null,outputColorSpace:ne===null?s.outputColorSpace:ne.isXRRenderTarget===!0?ne.texture.colorSpace:Ze.workingColorSpace,alphaToCoverage:!!x.alphaToCoverage,map:be,matcap:Ge,envMap:Ke,envMapMode:Ke&&U.mapping,envMapPMREM:Be,envMapMaxLod:Be?Pe.length-1:null,envMapSize:Be?Pe[0].width:null,aoMap:at,lightMap:Fe,bumpMap:Xe,normalMap:st,displacementMap:_n,emissiveMap:Ut,normalMapObjectSpace:st&&x.normalMapType===Af,normalMapTangentSpace:st&&x.normalMapType===yr,packedNormalMap:st&&x.normalMapType===yr&&$y(x.normalMap.format),metalnessMap:yn,roughnessMap:vn,anisotropy:Sn,anisotropyMap:ze,clearcoat:z,clearcoatMap:w,clearcoatNormalMap:M,clearcoatRoughnessMap:G,diffuseRoughness:Mn,diffuseRoughnessMap:se,dispersion:ut,retroreflection:dt,iridescence:xe,iridescenceMap:te,iridescenceThicknessMap:he,sheen:wt,sheenColorMap:me,sheenRoughnessMap:$,specularMap:J,specularColorMap:de,specularIntensityMap:P,transmission:Ne,transmissionMap:ee,thicknessMap:K,gradientMap:fe,opaque:x.transparent===!1&&x.blending===pr&&x.alphaToCoverage===!1,alphaMap:le,alphaTest:ue,alphaHash:Ie,combine:x.combine,mapUv:be&&f(x.map.channel),aoMapUv:at&&f(x.aoMap.channel),lightMapUv:Fe&&f(x.lightMap.channel),bumpMapUv:Xe&&f(x.bumpMap.channel),normalMapUv:st&&f(x.normalMap.channel),displacementMapUv:_n&&f(x.displacementMap.channel),emissiveMapUv:Ut&&f(x.emissiveMap.channel),metalnessMapUv:yn&&f(x.metalnessMap.channel),roughnessMapUv:vn&&f(x.roughnessMap.channel),anisotropyMapUv:ze&&f(x.anisotropyMap.channel),clearcoatMapUv:w&&f(x.clearcoatMap.channel),clearcoatNormalMapUv:M&&f(x.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:G&&f(x.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:se&&f(x.diffuseRoughnessMap.channel),iridescenceMapUv:te&&f(x.iridescenceMap.channel),iridescenceThicknessMapUv:he&&f(x.iridescenceThicknessMap.channel),sheenColorMapUv:me&&f(x.sheenColorMap.channel),sheenRoughnessMapUv:$&&f(x.sheenRoughnessMap.channel),specularMapUv:J&&f(x.specularMap.channel),specularColorMapUv:de&&f(x.specularColorMap.channel),specularIntensityMapUv:P&&f(x.specularIntensityMap.channel),transmissionMapUv:ee&&f(x.transmissionMap.channel),thicknessMapUv:K&&f(x.thicknessMap.channel),alphaMapUv:le&&f(x.alphaMap.channel),vertexTangents:!!I.attributes.tangent&&(st||Sn),vertexNormals:!!I.attributes.normal,vertexColors:x.vertexColors,vertexAlphas:x.vertexColors===!0&&!!I.attributes.color&&I.attributes.color.itemSize===4,pointsUvs:L.isPoints===!0&&!!I.attributes.uv&&(be||le),fog:!!k,useFog:x.fog===!0,fogExp2:!!k&&k.isFogExp2,flatShading:x.wireframe===!1&&(x.flatShading===!0||I.attributes.normal===void 0&&st===!1&&(x.isMeshLambertMaterial||x.isMeshPhongMaterial||x.isMeshStandardMaterial||x.isMeshPhysicalMaterial)),sizeAttenuation:x.sizeAttenuation===!0,logarithmicDepthBuffer:u,reversedDepthBuffer:ie,skinning:L.isSkinnedMesh===!0,hasPositionAttribute:I.attributes.position!==void 0,morphTargets:I.morphAttributes.position!==void 0,morphNormals:I.morphAttributes.normal!==void 0,morphColors:I.morphAttributes.color!==void 0,morphTargetsCount:Z,morphTextureStride:oe,numSunLights:S.sun.length,numDirLights:S.directional.length,numPointLights:S.point.length,numSpotLights:S.spot.length,numSpotLightMaps:S.spotLightMap.length,numRectAreaLights:S.rectArea.length,numHemiLights:S.hemi.length,numSunLightShadows:S.sunShadowMap.length,numDirLightShadows:S.directionalShadowMap.length,numPointLightShadows:S.pointShadowMap.length,numSpotLightShadows:S.spotShadowMap.length,numSpotLightShadowsWithMaps:S.numSpotLightShadowsWithMaps,numLightProbes:S.numLightProbes,numLightProbeGrids:D.filter(ye=>ye.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:x.dithering,shadowMapEnabled:s.shadowMap.enabled&&C.length>0,shadowMapType:s.shadowMap.type,toneMapping:re,decodeVideoTexture:be&&x.map.isVideoTexture===!0&&Ze.getTransfer(x.map.colorSpace)===nt,decodeVideoTextureEmissive:Ut&&x.emissiveMap.isVideoTexture===!0&&Ze.getTransfer(x.emissiveMap.colorSpace)===nt,premultipliedAlpha:x.premultipliedAlpha,doubleSided:x.side===sn,flipSided:x.side===Qt,useDepthPacking:x.depthPacking>=0,depthPacking:x.depthPacking||0,index0AttributeName:x.index0AttributeName,extensionClipCullDistance:qe&&x.extensions.clipCullDistance===!0&&t.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(qe&&x.extensions.multiDraw===!0||He)&&t.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:t.has("KHR_parallel_shader_compile"),customProgramCacheKey:x.customProgramCacheKey()};return Ve.vertexUv1s=l.has(1),Ve.vertexUv2s=l.has(2),Ve.vertexUv3s=l.has(3),l.clear(),Ve}function _(x){let S=[];if(x.shaderID?S.push(x.shaderID):(S.push(x.customVertexShaderID),S.push(x.customFragmentShaderID)),x.defines!==void 0)for(let C in x.defines)S.push(C),S.push(x.defines[C]);return x.isRawShaderMaterial===!1&&(m(S,x),g(S,x),S.push(s.outputColorSpace)),S.push(x.customProgramCacheKey),S.join()}function m(x,S){x.push(S.precision),x.push(S.outputColorSpace),x.push(S.envMapMode),x.push(S.envMapPMREM),x.push(S.envMapMaxLod),x.push(S.envMapSize),x.push(S.mapUv),x.push(S.alphaMapUv),x.push(S.lightMapUv),x.push(S.aoMapUv),x.push(S.bumpMapUv),x.push(S.normalMapUv),x.push(S.displacementMapUv),x.push(S.emissiveMapUv),x.push(S.metalnessMapUv),x.push(S.roughnessMapUv),x.push(S.anisotropyMapUv),x.push(S.clearcoatMapUv),x.push(S.clearcoatNormalMapUv),x.push(S.clearcoatRoughnessMapUv),x.push(S.diffuseRoughnessMapUv),x.push(S.iridescenceMapUv),x.push(S.iridescenceThicknessMapUv),x.push(S.sheenColorMapUv),x.push(S.sheenRoughnessMapUv),x.push(S.specularMapUv),x.push(S.specularColorMapUv),x.push(S.specularIntensityMapUv),x.push(S.transmissionMapUv),x.push(S.thicknessMapUv),x.push(S.combine),x.push(S.fogExp2),x.push(S.sizeAttenuation),x.push(S.morphTargetsCount),x.push(S.numSunLights),x.push(S.numDirLights),x.push(S.numPointLights),x.push(S.numSpotLights),x.push(S.numSpotLightMaps),x.push(S.numHemiLights),x.push(S.numRectAreaLights),x.push(S.numSunLightShadows),x.push(S.numDirLightShadows),x.push(S.numPointLightShadows),x.push(S.numSpotLightShadows),x.push(S.numSpotLightShadowsWithMaps),x.push(S.numLightProbes),x.push(S.numLightProbeGrids),x.push(S.shadowMapType),x.push(S.toneMapping),x.push(S.numClippingPlanes),x.push(S.numClipIntersection),x.push(S.depthPacking)}function g(x,S){o.disableAll(),S.instancing&&o.enable(0),S.instancingColor&&o.enable(1),S.instancingMorph&&o.enable(2),S.matcap&&o.enable(3),S.envMap&&o.enable(4),S.normalMapObjectSpace&&o.enable(5),S.normalMapTangentSpace&&o.enable(6),S.clearcoat&&o.enable(7),S.iridescence&&o.enable(8),S.alphaTest&&o.enable(9),S.vertexColors&&o.enable(10),S.vertexAlphas&&o.enable(11),S.vertexUv1s&&o.enable(12),S.vertexUv2s&&o.enable(13),S.vertexUv3s&&o.enable(14),S.vertexTangents&&o.enable(15),S.anisotropy&&o.enable(16),S.alphaHash&&o.enable(17),S.batching&&o.enable(18),S.dispersion&&o.enable(19),S.retroreflection&&o.enable(24),S.diffuseRoughness&&o.enable(25),S.batchingColor&&o.enable(20),S.gradientMap&&o.enable(21),S.packedNormalMap&&o.enable(22),S.vertexNormals&&o.enable(23),x.push(o.mask),o.disableAll(),S.fog&&o.enable(0),S.useFog&&o.enable(1),S.flatShading&&o.enable(2),S.logarithmicDepthBuffer&&o.enable(3),S.reversedDepthBuffer&&o.enable(4),S.skinning&&o.enable(5),S.morphTargets&&o.enable(6),S.morphNormals&&o.enable(7),S.morphColors&&o.enable(8),S.premultipliedAlpha&&o.enable(9),S.shadowMapEnabled&&o.enable(10),S.doubleSided&&o.enable(11),S.flipSided&&o.enable(12),S.useDepthPacking&&o.enable(13),S.dithering&&o.enable(14),S.transmission&&o.enable(15),S.sheen&&o.enable(16),S.opaque&&o.enable(17),S.pointsUvs&&o.enable(18),S.decodeVideoTexture&&o.enable(19),S.decodeVideoTextureEmissive&&o.enable(20),S.alphaToCoverage&&o.enable(21),S.numLightProbeGrids>0&&o.enable(22),S.hasPositionAttribute&&o.enable(23),x.push(o.mask)}function y(x){let S=d[x.type],C;if(S){let R=oi[S];C=zf.clone(R.uniforms)}else C=x.uniforms;return C}function A(x,S){let C=h.get(S);return C!==void 0?++C.usedTimes:(C=new Ky(s,S,x,i),c.push(C),h.set(S,C)),C}function v(x){if(--x.usedTimes===0){let S=c.indexOf(x);c[S]=c[c.length-1],c.pop(),h.delete(x.cacheKey),x.destroy()}}function b(x){a.remove(x)}function E(){a.dispose()}return{getParameters:p,getProgramCacheKey:_,getUniforms:y,acquireProgram:A,releaseProgram:v,releaseShaderCache:b,programs:c,dispose:E}}function Jy(){let s=new WeakMap;function e(o){return s.has(o)}function t(o){let a=s.get(o);return a===void 0&&(a={},s.set(o,a)),a}function n(o){s.delete(o)}function i(o,a,l){s.get(o)[a]=l}function r(){s=new WeakMap}return{has:e,get:t,remove:n,update:i,dispose:r}}function Qy(s,e){return s.groupOrder!==e.groupOrder?s.groupOrder-e.groupOrder:s.renderOrder!==e.renderOrder?s.renderOrder-e.renderOrder:s.material.id!==e.material.id?s.material.id-e.material.id:s.materialVariant!==e.materialVariant?s.materialVariant-e.materialVariant:s.z!==e.z?s.z-e.z:s.id-e.id}function sp(s,e){return s.groupOrder!==e.groupOrder?s.groupOrder-e.groupOrder:s.renderOrder!==e.renderOrder?s.renderOrder-e.renderOrder:s.z!==e.z?e.z-s.z:s.id-e.id}function rp(){let s=[],e=0,t=[],n=[],i=[];function r(){e=0,t.length=0,n.length=0,i.length=0}function o(d){let f=0;return d.isInstancedMesh&&(f+=2),d.isSkinnedMesh&&(f+=1),f}function a(d,f,p,_,m,g){let y=s[e];return y===void 0?(y={id:d.id,object:d,geometry:f,material:p,materialVariant:o(d),groupOrder:_,renderOrder:d.renderOrder,z:m,group:g},s[e]=y):(y.id=d.id,y.object=d,y.geometry=f,y.material=p,y.materialVariant=o(d),y.groupOrder=_,y.renderOrder=d.renderOrder,y.z=m,y.group=g),e++,y}function l(d,f,p,_,m,g,y){y.reversedDepth===!0&&(m=-m);let A=a(d,f,p,_,m,g);p.transmission>0?n.push(A):p.transparent===!0?i.push(A):t.push(A)}function c(d,f,p,_,m,g){let y=a(d,f,p,_,m,g);p.transmission>0?n.unshift(y):p.transparent===!0?i.unshift(y):t.unshift(y)}function h(d,f){t.length>1&&t.sort(d||Qy),n.length>1&&n.sort(f||sp),i.length>1&&i.sort(f||sp)}function u(){for(let d=e,f=s.length;d<f;d++){let p=s[d];if(p.id===null)break;p.id=null,p.object=null,p.geometry=null,p.material=null,p.group=null}}return{opaque:t,transmissive:n,transparent:i,init:r,push:l,unshift:c,finish:u,sort:h}}function ev(){let s=new WeakMap;function e(n,i){let r=s.get(n),o;return r===void 0?(o=new rp,s.set(n,[o])):i>=r.length?(o=new rp,r.push(o)):o=r[i],o}function t(){s=new WeakMap}return{get:e,dispose:t}}function tv(){let s={};return{get:function(e){if(s[e.id]!==void 0)return s[e.id];let t;switch(e.type){case"SunLight":case"DirectionalLight":t={direction:new F,color:new Ee};break;case"SpotLight":t={position:new F,direction:new F,color:new Ee,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":t={position:new F,color:new Ee,distance:0,decay:0};break;case"HemisphereLight":t={direction:new F,skyColor:new Ee,groundColor:new Ee};break;case"RectAreaLight":t={color:new Ee,position:new F,halfWidth:new F,halfHeight:new F};break}return s[e.id]=t,t}}}function nv(){let s={};return{get:function(e){if(s[e.id]!==void 0)return s[e.id];let t;switch(e.type){case"SunLight":case"DirectionalLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Le};break;case"SpotLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Le};break;case"PointLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Le,shadowCameraNear:1,shadowCameraFar:1e3};break}return s[e.id]=t,t}}}var iv=0;function sv(s,e){return(e.castShadow?2:0)-(s.castShadow?2:0)+(e.map?1:0)-(s.map?1:0)}function rv(s){let e=new tv,t=nv(),n={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let c=0;c<9;c++)n.probe.push(new F);let i=new F,r=new Oe,o=new Oe;function a(c){let h=0,u=0,d=0;for(let D=0;D<9;D++)n.probe[D].set(0,0,0);let f=0,p=0,_=0,m=0,g=0,y=0,A=0,v=0,b=0,E=0,x=0,S=0,C=0,R=0;c.sort(sv);for(let D=0,k=c.length;D<k;D++){let I=c[D],W=I.color,O=I.intensity,U=I.distance,Q=null;if(I.shadow&&I.shadow.map&&(I.shadow.map.texture.format===Ki?Q=I.shadow.map.texture:Q=I.shadow.map.depthTexture||I.shadow.map.texture),I.isAmbientLight)h+=W.r*O,u+=W.g*O,d+=W.b*O;else if(I.isLightProbe){for(let B=0;B<9;B++)n.probe[B].addScaledVector(I.sh.coefficients[B],O);R++}else if(I.isSunLight){let B=e.get(I);if(B.color.copy(I.color).multiplyScalar(I.intensity),I.castShadow){let j=I.shadow,Z=t.get(I);Z.shadowIntensity=j.intensity,Z.shadowBias=j.bias,Z.shadowNormalBias=j.normalBias,Z.shadowRadius=j.radius,Z.shadowMapSize.copy(j.mapSize).multiply(j.getFrameExtents()),n.sunShadow[p]=Z,n.sunShadowMap[p]=Q;let oe=j.getViewportCount();for(let Me=0;Me<oe;Me++)n.sunShadowMatrix[_+Me]=j.getMatrix(Me),n.sunShadowCascade[_+Me]=j._cascadeData[Me];_+=oe,p++}n.sun[f]=B,f++}else if(I.isDirectionalLight){let B=e.get(I);if(B.color.copy(I.color).multiplyScalar(I.intensity),I.castShadow){let j=I.shadow,Z=t.get(I);Z.shadowIntensity=j.intensity,Z.shadowBias=j.bias,Z.shadowNormalBias=j.normalBias,Z.shadowRadius=j.radius,Z.shadowMapSize=j.mapSize,n.directionalShadow[m]=Z,n.directionalShadowMap[m]=Q,n.directionalShadowMatrix[m]=I.shadow.matrix,b++}n.directional[m]=B,m++}else if(I.isSpotLight){let B=e.get(I);B.position.setFromMatrixPosition(I.matrixWorld),B.color.copy(W).multiplyScalar(O),B.distance=U,B.coneCos=Math.cos(I.angle),B.penumbraCos=Math.cos(I.angle*(1-I.penumbra)),B.decay=I.decay,n.spot[y]=B;let j=I.shadow;if(I.map&&(n.spotLightMap[S]=I.map,S++,j.updateMatrices(I),I.castShadow&&C++),n.spotLightMatrix[y]=j.matrix,I.castShadow){let Z=t.get(I);Z.shadowIntensity=j.intensity,Z.shadowBias=j.bias,Z.shadowNormalBias=j.normalBias,Z.shadowRadius=j.radius,Z.shadowMapSize=j.mapSize,n.spotShadow[y]=Z,n.spotShadowMap[y]=Q,x++}y++}else if(I.isRectAreaLight){let B=e.get(I);B.color.copy(W).multiplyScalar(O),B.halfWidth.set(I.width*.5,0,0),B.halfHeight.set(0,I.height*.5,0),n.rectArea[A]=B,A++}else if(I.isPointLight){let B=e.get(I);if(B.color.copy(I.color).multiplyScalar(I.intensity),B.distance=I.distance,B.decay=I.decay,I.castShadow){let j=I.shadow,Z=t.get(I);Z.shadowIntensity=j.intensity,Z.shadowBias=j.bias,Z.shadowNormalBias=j.normalBias,Z.shadowRadius=j.radius,Z.shadowMapSize=j.mapSize,Z.shadowCameraNear=j.camera.near,Z.shadowCameraFar=j.camera.far,n.pointShadow[g]=Z,n.pointShadowMap[g]=Q,n.pointShadowMatrix[g]=I.shadow.matrix,E++}n.point[g]=B,g++}else if(I.isHemisphereLight){let B=e.get(I);B.skyColor.copy(I.color).multiplyScalar(O),B.groundColor.copy(I.groundColor).multiplyScalar(O),n.hemi[v]=B,v++}}A>0&&(s.has("OES_texture_float_linear")===!0?(n.rectAreaLTC1=ve.LTC_FLOAT_1,n.rectAreaLTC2=ve.LTC_FLOAT_2):(n.rectAreaLTC1=ve.LTC_HALF_1,n.rectAreaLTC2=ve.LTC_HALF_2)),n.ambient[0]=h,n.ambient[1]=u,n.ambient[2]=d;let L=n.hash;(L.sunLength!==f||L.directionalLength!==m||L.pointLength!==g||L.spotLength!==y||L.rectAreaLength!==A||L.hemiLength!==v||L.numSunShadows!==p||L.numDirectionalShadows!==b||L.numPointShadows!==E||L.numSpotShadows!==x||L.numSpotMaps!==S||L.numLightProbes!==R)&&(n.sun.length=f,n.directional.length=m,n.spot.length=y,n.rectArea.length=A,n.point.length=g,n.hemi.length=v,n.sunShadow.length=p,n.sunShadowMap.length=p,n.sunShadowMatrix.length=_,n.sunShadowCascade.length=_,n.directionalShadow.length=b,n.directionalShadowMap.length=b,n.directionalShadowMatrix.length=b,n.pointShadow.length=E,n.pointShadowMap.length=E,n.pointShadowMatrix.length=E,n.spotShadow.length=x,n.spotShadowMap.length=x,n.spotLightMatrix.length=x+S-C,n.spotLightMap.length=S,n.numSpotLightShadowsWithMaps=C,n.numLightProbes=R,L.sunLength=f,L.directionalLength=m,L.pointLength=g,L.spotLength=y,L.rectAreaLength=A,L.hemiLength=v,L.numSunShadows=p,L.numDirectionalShadows=b,L.numPointShadows=E,L.numSpotShadows=x,L.numSpotMaps=S,L.numLightProbes=R,n.version=iv++)}function l(c,h){let u=0,d=0,f=0,p=0,_=0,m=0,g=h.matrixWorldInverse;for(let y=0,A=c.length;y<A;y++){let v=c[y];if(v.isSunLight){let b=n.sun[u];b.direction.setFromMatrixPosition(v.matrixWorld),b.direction.transformDirection(g),u++}else if(v.isDirectionalLight){let b=n.directional[d];b.direction.setFromMatrixPosition(v.matrixWorld),i.setFromMatrixPosition(v.target.matrixWorld),b.direction.sub(i),b.direction.transformDirection(g),d++}else if(v.isSpotLight){let b=n.spot[p];b.position.setFromMatrixPosition(v.matrixWorld),b.position.applyMatrix4(g),b.direction.setFromMatrixPosition(v.matrixWorld),i.setFromMatrixPosition(v.target.matrixWorld),b.direction.sub(i),b.direction.transformDirection(g),p++}else if(v.isRectAreaLight){let b=n.rectArea[_];b.position.setFromMatrixPosition(v.matrixWorld),b.position.applyMatrix4(g),o.identity(),r.copy(v.matrixWorld),r.premultiply(g),o.extractRotation(r),b.halfWidth.set(v.width*.5,0,0),b.halfHeight.set(0,v.height*.5,0),b.halfWidth.applyMatrix4(o),b.halfHeight.applyMatrix4(o),_++}else if(v.isPointLight){let b=n.point[f];b.position.setFromMatrixPosition(v.matrixWorld),b.position.applyMatrix4(g),f++}else if(v.isHemisphereLight){let b=n.hemi[m];b.direction.setFromMatrixPosition(v.matrixWorld),b.direction.transformDirection(g),m++}}}return{setup:a,setupView:l,state:n}}function op(s){let e=new rv(s),t=[],n=[],i=[];function r(u){h.camera=u,t.length=0,n.length=0,i.length=0}function o(u){u.isLightProbeGrid?i.push(u):t.push(u)}function a(u){n.push(u)}function l(){e.setup(t),i.sort((u,d)=>u.priority-d.priority||u.id-d.id)}function c(u){e.setupView(t,u)}let h={lightsArray:t,shadowsArray:n,lightProbeGridArray:i,camera:null,lights:e,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:h,setupLights:l,setupLightsView:c,pushLight:o,pushShadow:a}}function ov(s){let e=new WeakMap;function t(i,r=0){let o=e.get(i),a;return o===void 0?(a=new op(s),e.set(i,[a])):r>=o.length?(a=new op(s),o.push(a)):a=o[r],a}function n(){e=new WeakMap}return{get:t,dispose:n}}var av=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,lv=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,cv=[new F(1,0,0),new F(-1,0,0),new F(0,1,0),new F(0,-1,0),new F(0,0,1),new F(0,0,-1)],hv=[new F(0,-1,0),new F(0,-1,0),new F(0,0,1),new F(0,0,-1),new F(0,-1,0),new F(0,-1,0)],ap=new Oe,Eo=new F,Nh=new F;function uv(s,e,t){let n=new Wi,i=new Le,r=new Le,o=new ot,a=new Pa,l=new La,c={},h=t.maxTextureSize,u={[ni]:Qt,[Qt]:ni,[sn]:sn},d=new jn({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new Le},radius:{value:4}},vertexShader:av,fragmentShader:lv}),f=d.clone();f.defines.HORIZONTAL_PASS=1;let p=new Mt;p.setAttribute("position",new yt(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let _=new vt(p,d),m=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=mo;let g=this.type;this.render=function(E,x,S){if(m.enabled===!1||m.autoUpdate===!1&&m.needsUpdate===!1||E.length===0)return;this.type===Va&&(Ce("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=mo);let C=s.getRenderTarget(),R=s.getActiveCubeFace(),L=s.getActiveMipmapLevel(),D=s.state;D.setBlending(Ms),D.buffers.depth.getReversed()===!0?D.buffers.color.setClear(0,0,0,0):D.buffers.color.setClear(1,1,1,1),D.buffers.depth.setTest(!0),D.setScissorTest(!1);let k=g!==this.type;k&&x.traverse(function(I){I.material&&(Array.isArray(I.material)?I.material.forEach(W=>W.needsUpdate=!0):I.material.needsUpdate=!0)});for(let I=0,W=E.length;I<W;I++){let O=E[I],U=O.shadow;if(U===void 0){Ce("WebGLShadowMap:",O,"has no shadow.");continue}if(U.autoUpdate===!1&&U.needsUpdate===!1)continue;i.copy(U.mapSize);let Q=U.getFrameExtents();i.multiply(Q),r.copy(U.mapSize),(i.x>h||i.y>h)&&(i.x>h&&(r.x=Math.floor(h/Q.x),i.x=r.x*Q.x,U.mapSize.x=r.x),i.y>h&&(r.y=Math.floor(h/Q.y),i.y=r.y*Q.y,U.mapSize.y=r.y));let B=s.state.buffers.depth.getReversed();if(U.camera._reversedDepth=B,U.map===null||k===!0){if(U.map!==null&&(U.map.depthTexture!==null&&(U.map.depthTexture.dispose(),U.map.depthTexture=null),U.map.dispose()),this.type===fr){if(O.isPointLight){Ce("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}U.map=new pn(i.x,i.y,{format:Ki,type:Xn,minFilter:It,magFilter:It,generateMipmaps:!1}),U.map.texture.name=O.name+".shadowMap",U.map.depthTexture=new bi(i.x,i.y,xn),U.map.depthTexture.name=O.name+".shadowMapDepth",U.map.depthTexture.format=vi,U.map.depthTexture.compareFunction=null,U.map.depthTexture.minFilter=bt,U.map.depthTexture.magFilter=bt}else O.isPointLight?(U.map=new wo(i.x),U.map.depthTexture=new Qr(i.x,Wn)):(U.map=new pn(i.x,i.y),U.map.depthTexture=new bi(i.x,i.y,Wn)),U.map.depthTexture.name=O.name+".shadowMap",U.map.depthTexture.format=vi,this.type===mo?(U.map.depthTexture.compareFunction=B?mh:ph,U.map.depthTexture.minFilter=It,U.map.depthTexture.magFilter=It):(U.map.depthTexture.compareFunction=null,U.map.depthTexture.minFilter=bt,U.map.depthTexture.magFilter=bt);U.camera.updateProjectionMatrix()}U.map.isWebGLCubeRenderTarget!==!0&&(U.map.width!==i.x||U.map.height!==i.y)&&U.map.setSize(i.x,i.y);let j=U.map.isWebGLCubeRenderTarget?6:U.getViewportCount();O.isPointLight!==!0&&U.updateMatrices(O,S);let Z=(U.camera.layers.mask&4294967294)!==0?U.camera.layers:S.layers;for(let oe=0;oe<j;oe++){let Me=U.getCamera(oe);if(O.isPointLight){let q=U.camera,ae=U.matrix,ce=O.distance||q.far;ce!==q.far&&(q.far=ce,q.updateProjectionMatrix()),Eo.setFromMatrixPosition(O.matrixWorld),q.position.copy(Eo),Nh.copy(q.position),Nh.add(cv[oe]),q.up.copy(hv[oe]),q.lookAt(Nh),q.updateMatrixWorld(),ae.makeTranslation(-Eo.x,-Eo.y,-Eo.z),ap.multiplyMatrices(q.projectionMatrix,q.matrixWorldInverse),U._frustum.setFromProjectionMatrix(ap,q.coordinateSystem,q.reversedDepth)}if(U.map.isWebGLCubeRenderTarget)s.setRenderTarget(U.map,oe),s.clear();else{oe===0&&(s.setRenderTarget(U.map),s.clear());let q=U.getViewport(oe);o.set(r.x*q.x,r.y*q.y,r.x*q.z,r.y*q.w),D.viewport(o)}n=U.getFrustum(oe),v(x,S,Me,O,Z,this.type)}U.isPointLightShadow!==!0&&this.type===fr&&y(U,S),U.needsUpdate=!1}g=this.type,m.needsUpdate=!1,s.setRenderTarget(C,R,L)};function y(E,x){let S=e.update(_);d.defines.VSM_SAMPLES!==E.blurSamples&&(d.defines.VSM_SAMPLES=E.blurSamples,f.defines.VSM_SAMPLES=E.blurSamples,d.needsUpdate=!0,f.needsUpdate=!0),E.mapPass===null?E.mapPass=new pn(i.x,i.y,{format:Ki,type:Xn}):(E.mapPass.width!==E.map.width||E.mapPass.height!==E.map.height)&&E.mapPass.setSize(E.map.width,E.map.height),d.uniforms.shadow_pass.value=E.map.depthTexture,d.uniforms.resolution.value.set(E.map.width,E.map.height),d.uniforms.radius.value=E.radius,s.setRenderTarget(E.mapPass),s.clear(),s.renderBufferDirect(x,null,S,d,_,null),f.uniforms.shadow_pass.value=E.mapPass.texture,f.uniforms.resolution.value.set(E.map.width,E.map.height),f.uniforms.radius.value=E.radius,s.setRenderTarget(E.map),s.clear(),s.renderBufferDirect(x,null,S,f,_,null)}function A(E,x,S,C){let R=null,L=S.isPointLight===!0?E.customDistanceMaterial:E.customDepthMaterial;if(L!==void 0)R=L;else if(R=S.isPointLight===!0?l:a,s.localClippingEnabled&&x.clipShadows===!0&&Array.isArray(x.clippingPlanes)&&x.clippingPlanes.length!==0||x.displacementMap&&x.displacementScale!==0||x.alphaMap&&x.alphaTest>0||x.map&&x.alphaTest>0||x.alphaToCoverage===!0){let D=R.uuid,k=x.uuid,I=c[D];I===void 0&&(I={},c[D]=I);let W=I[k];W===void 0&&(W=R.clone(),I[k]=W,x.addEventListener("dispose",b)),R=W}if(R.visible=x.visible,R.wireframe=x.wireframe,C===fr?R.side=x.shadowSide!==null?x.shadowSide:x.side:R.side=x.shadowSide!==null?x.shadowSide:u[x.side],R.alphaMap=x.alphaMap,R.alphaTest=x.alphaToCoverage===!0?.5:x.alphaTest,R.map=x.map,R.clipShadows=x.clipShadows,R.clippingPlanes=x.clippingPlanes,R.clipIntersection=x.clipIntersection,R.displacementMap=x.displacementMap,R.displacementScale=x.displacementScale,R.displacementBias=x.displacementBias,R.wireframeLinewidth=x.wireframeLinewidth,R.linewidth=x.linewidth,S.isPointLight===!0&&R.isMeshDistanceMaterial===!0){let D=s.properties.get(R);D.light=S}return R}function v(E,x,S,C,R,L){if(E.visible===!1)return;if(E.layers.test(R)&&(E.isMesh||E.isLine||E.isPoints)&&(E.castShadow||E.receiveShadow&&L===fr)&&(!E.frustumCulled||E.intersectsFrustum(n))){E.modelViewMatrix.multiplyMatrices(S.matrixWorldInverse,E.matrixWorld);let I=e.update(E),W=E.material;if(Array.isArray(W)){let O=I.groups;for(let U=0,Q=O.length;U<Q;U++){let B=O[U],j=W[B.materialIndex];if(j&&j.visible){let Z=A(E,j,C,L);E.onBeforeShadow(s,E,x,S,I,Z,B),s.renderBufferDirect(S,null,I,Z,E,B),E.onAfterShadow(s,E,x,S,I,Z,B)}}}else if(W.visible){let O=A(E,W,C,L);E.onBeforeShadow(s,E,x,S,I,O,null),s.renderBufferDirect(S,null,I,O,E,null),E.onAfterShadow(s,E,x,S,I,O,null)}}let k=E.children;for(let I=0,W=k.length;I<W;I++)v(k[I],x,S,C,R,L)}function b(E){E.target.removeEventListener("dispose",b);for(let S in c){let C=c[S],R=E.target.uuid;R in C&&(C[R].dispose(),delete C[R])}}}function dv(s,e){function t(){let P=!1,ee=new ot,K=null,fe=new ot(0,0,0,0);return{setMask:function(le){K!==le&&!P&&(s.colorMask(le,le,le,le),K=le)},setLocked:function(le){P=le},setClear:function(le,ue,Ie,qe,re){re===!0&&(le*=qe,ue*=qe,Ie*=qe),ee.set(le,ue,Ie,qe),fe.equals(ee)===!1&&(s.clearColor(le,ue,Ie,qe),fe.copy(ee))},reset:function(){P=!1,K=null,fe.set(-1,0,0,0)}}}function n(){let P=!1,ee=!1,K=null,fe=null,le=null;return{setReversed:function(ue){if(ee!==ue){let Ie=e.get("EXT_clip_control");ue?Ie.clipControlEXT(Ie.LOWER_LEFT_EXT,Ie.ZERO_TO_ONE_EXT):Ie.clipControlEXT(Ie.LOWER_LEFT_EXT,Ie.NEGATIVE_ONE_TO_ONE_EXT),ee=ue;let qe=le;le=null,this.setClear(qe)}},getReversed:function(){return ee},setTest:function(ue){ue?ie(s.DEPTH_TEST):_e(s.DEPTH_TEST)},setMask:function(ue){K!==ue&&!P&&(s.depthMask(ue),K=ue)},setFunc:function(ue){if(ee&&(ue=Uf[ue]),fe!==ue){switch(ue){case xa:s.depthFunc(s.NEVER);break;case _a:s.depthFunc(s.ALWAYS);break;case ya:s.depthFunc(s.LESS);break;case Zs:s.depthFunc(s.LEQUAL);break;case va:s.depthFunc(s.EQUAL);break;case Sa:s.depthFunc(s.GEQUAL);break;case Ma:s.depthFunc(s.GREATER);break;case ba:s.depthFunc(s.NOTEQUAL);break;default:s.depthFunc(s.LEQUAL)}fe=ue}},setLocked:function(ue){P=ue},setClear:function(ue){le!==ue&&(le=ue,ee&&(ue=1-ue),s.clearDepth(ue))},reset:function(){P=!1,K=null,fe=null,le=null,ee=!1}}}function i(){let P=!1,ee=null,K=null,fe=null,le=null,ue=null,Ie=null,qe=null,re=null;return{setTest:function(Pe){P||(Pe?ie(s.STENCIL_TEST):_e(s.STENCIL_TEST))},setMask:function(Pe){ee!==Pe&&!P&&(s.stencilMask(Pe),ee=Pe)},setFunc:function(Pe,Ve,ye){(K!==Pe||fe!==Ve||le!==ye)&&(s.stencilFunc(Pe,Ve,ye),K=Pe,fe=Ve,le=ye)},setOp:function(Pe,Ve,ye){(ue!==Pe||Ie!==Ve||qe!==ye)&&(s.stencilOp(Pe,Ve,ye),ue=Pe,Ie=Ve,qe=ye)},setLocked:function(Pe){P=Pe},setClear:function(Pe){re!==Pe&&(s.clearStencil(Pe),re=Pe)},reset:function(){P=!1,ee=null,K=null,fe=null,le=null,ue=null,Ie=null,qe=null,re=null}}}let r=new t,o=new n,a=new i,l={},c=new WeakMap,h={},u={},d={},f=new WeakMap,p=[],_=null,m=!1,g=null,y=null,A=null,v=null,b=null,E=null,x=null,S=new Ee(0,0,0),C=0,R=!1,L=null,D=null,k=null,I=null,W=null,O=s.getParameter(s.MAX_COMBINED_TEXTURE_IMAGE_UNITS),U=!1,Q=0,B=s.getParameter(s.VERSION);B.indexOf("WebGL")!==-1?(Q=parseFloat(/^WebGL (\d)/.exec(B)[1]),U=Q>=1):B.indexOf("OpenGL ES")!==-1&&(Q=parseFloat(/^OpenGL ES (\d)/.exec(B)[1]),U=Q>=2);let j=null,Z={},oe=s.getParameter(s.SCISSOR_BOX),Me=s.getParameter(s.VIEWPORT),q=new ot().fromArray(oe),ae=new ot().fromArray(Me);function ce(P,ee,K,fe){let le=new Uint8Array(4),ue=s.createTexture();s.bindTexture(P,ue),s.texParameteri(P,s.TEXTURE_MIN_FILTER,s.NEAREST),s.texParameteri(P,s.TEXTURE_MAG_FILTER,s.NEAREST);for(let Ie=0;Ie<K;Ie++)P===s.TEXTURE_3D||P===s.TEXTURE_2D_ARRAY?s.texImage3D(ee,0,s.RGBA,1,1,fe,0,s.RGBA,s.UNSIGNED_BYTE,le):s.texImage2D(ee+Ie,0,s.RGBA,1,1,0,s.RGBA,s.UNSIGNED_BYTE,le);return ue}let ne={};ne[s.TEXTURE_2D]=ce(s.TEXTURE_2D,s.TEXTURE_2D,1),ne[s.TEXTURE_CUBE_MAP]=ce(s.TEXTURE_CUBE_MAP,s.TEXTURE_CUBE_MAP_POSITIVE_X,6),ne[s.TEXTURE_2D_ARRAY]=ce(s.TEXTURE_2D_ARRAY,s.TEXTURE_2D_ARRAY,1,1),ne[s.TEXTURE_3D]=ce(s.TEXTURE_3D,s.TEXTURE_3D,1,1),r.setClear(0,0,0,1),o.setClear(1),a.setClear(0),ie(s.DEPTH_TEST),o.setFunc(Zs),Xe(!1),st(Kc),ie(s.CULL_FACE),at(Ms);function ie(P){h[P]!==!0&&(s.enable(P),h[P]=!0)}function _e(P){h[P]!==!1&&(s.disable(P),h[P]=!1)}function He(P,ee){return d[P]!==ee?(s.bindFramebuffer(P,ee),d[P]=ee,P===s.DRAW_FRAMEBUFFER&&(d[s.FRAMEBUFFER]=ee),P===s.FRAMEBUFFER&&(d[s.DRAW_FRAMEBUFFER]=ee),!0):!1}function be(P,ee){let K=p,fe=!1;if(P){K=f.get(ee),K===void 0&&(K=[],f.set(ee,K));let le=P.textures;if(K.length!==le.length||K[0]!==s.COLOR_ATTACHMENT0){for(let ue=0,Ie=le.length;ue<Ie;ue++)K[ue]=s.COLOR_ATTACHMENT0+ue;K.length=le.length,fe=!0}}else K[0]!==s.BACK&&(K[0]=s.BACK,fe=!0);fe&&s.drawBuffers(K)}function Ge(P){return _!==P?(s.useProgram(P),_=P,!0):!1}let Ke={[bs]:s.FUNC_ADD,[nf]:s.FUNC_SUBTRACT,[sf]:s.FUNC_REVERSE_SUBTRACT};Ke[rf]=s.MIN,Ke[of]=s.MAX;let Be={[af]:s.ZERO,[lf]:s.ONE,[cf]:s.SRC_COLOR,[Jc]:s.SRC_ALPHA,[mf]:s.SRC_ALPHA_SATURATE,[ff]:s.DST_COLOR,[uf]:s.DST_ALPHA,[hf]:s.ONE_MINUS_SRC_COLOR,[Qc]:s.ONE_MINUS_SRC_ALPHA,[pf]:s.ONE_MINUS_DST_COLOR,[df]:s.ONE_MINUS_DST_ALPHA,[gf]:s.CONSTANT_COLOR,[xf]:s.ONE_MINUS_CONSTANT_COLOR,[_f]:s.CONSTANT_ALPHA,[yf]:s.ONE_MINUS_CONSTANT_ALPHA};function at(P,ee,K,fe,le,ue,Ie,qe,re,Pe){if(P===Ms){m===!0&&(_e(s.BLEND),m=!1);return}if(m===!1&&(ie(s.BLEND),m=!0),P!==tf){if(P!==g||Pe!==R){if((y!==bs||b!==bs)&&(s.blendEquation(s.FUNC_ADD),y=bs,b=bs),Pe)switch(P){case pr:s.blendFuncSeparate(s.ONE,s.ONE_MINUS_SRC_ALPHA,s.ONE,s.ONE_MINUS_SRC_ALPHA);break;case Zc:s.blendFunc(s.ONE,s.ONE);break;case $c:s.blendFuncSeparate(s.ZERO,s.ONE_MINUS_SRC_COLOR,s.ZERO,s.ONE);break;case jc:s.blendFuncSeparate(s.DST_COLOR,s.ONE_MINUS_SRC_ALPHA,s.ZERO,s.ONE);break;default:De("WebGLState: Invalid blending: ",P);break}else switch(P){case pr:s.blendFuncSeparate(s.SRC_ALPHA,s.ONE_MINUS_SRC_ALPHA,s.ONE,s.ONE_MINUS_SRC_ALPHA);break;case Zc:s.blendFuncSeparate(s.SRC_ALPHA,s.ONE,s.ONE,s.ONE);break;case $c:De("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case jc:De("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:De("WebGLState: Invalid blending: ",P);break}A=null,v=null,E=null,x=null,S.set(0,0,0),C=0,g=P,R=Pe}return}le=le||ee,ue=ue||K,Ie=Ie||fe,(ee!==y||le!==b)&&(s.blendEquationSeparate(Ke[ee],Ke[le]),y=ee,b=le),(K!==A||fe!==v||ue!==E||Ie!==x)&&(s.blendFuncSeparate(Be[K],Be[fe],Be[ue],Be[Ie]),A=K,v=fe,E=ue,x=Ie),(qe.equals(S)===!1||re!==C)&&(s.blendColor(qe.r,qe.g,qe.b,re),S.copy(qe),C=re),g=P,R=!1}function Fe(P,ee){P.side===sn?_e(s.CULL_FACE):ie(s.CULL_FACE);let K=P.side===Qt;ee&&(K=!K),Xe(K),P.blending===pr&&P.transparent===!1?at(Ms):at(P.blending,P.blendEquation,P.blendSrc,P.blendDst,P.blendEquationAlpha,P.blendSrcAlpha,P.blendDstAlpha,P.blendColor,P.blendAlpha,P.premultipliedAlpha),o.setFunc(P.depthFunc),o.setTest(P.depthTest),o.setMask(P.depthWrite),r.setMask(P.colorWrite);let fe=P.stencilWrite;a.setTest(fe),fe&&(a.setMask(P.stencilWriteMask),a.setFunc(P.stencilFunc,P.stencilRef,P.stencilFuncMask),a.setOp(P.stencilFail,P.stencilZFail,P.stencilZPass)),Ut(P.polygonOffset,P.polygonOffsetFactor,P.polygonOffsetUnits),P.alphaToCoverage===!0?ie(s.SAMPLE_ALPHA_TO_COVERAGE):_e(s.SAMPLE_ALPHA_TO_COVERAGE)}function Xe(P){L!==P&&(P?s.frontFace(s.CW):s.frontFace(s.CCW),L=P)}function st(P){P!==Qd?(ie(s.CULL_FACE),P!==D&&(P===Kc?s.cullFace(s.BACK):P===ef?s.cullFace(s.FRONT):s.cullFace(s.FRONT_AND_BACK))):_e(s.CULL_FACE),D=P}function _n(P){P!==k&&(U&&s.lineWidth(P),k=P)}function Ut(P,ee,K){P?(ie(s.POLYGON_OFFSET_FILL),(I!==ee||W!==K)&&(I=ee,W=K,o.getReversed()&&(ee=-ee,K=-K),s.polygonOffset(ee,K))):_e(s.POLYGON_OFFSET_FILL)}function yn(P){P?ie(s.SCISSOR_TEST):_e(s.SCISSOR_TEST)}function vn(P){P===void 0&&(P=s.TEXTURE0+O-1),j!==P&&(s.activeTexture(P),j=P)}function Sn(P,ee,K){K===void 0&&(j===null?K=s.TEXTURE0+O-1:K=j);let fe=Z[K];fe===void 0&&(fe={type:void 0,texture:void 0},Z[K]=fe),(fe.type!==P||fe.texture!==ee)&&(j!==K&&(s.activeTexture(K),j=K),s.bindTexture(P,ee||ne[P]),fe.type=P,fe.texture=ee)}function z(){let P=Z[j];P!==void 0&&P.type!==void 0&&(s.bindTexture(P.type,null),P.type=void 0,P.texture=void 0)}function Mn(){try{s.compressedTexImage2D(...arguments)}catch(P){De("WebGLState:",P)}}function ut(){try{s.compressedTexImage3D(...arguments)}catch(P){De("WebGLState:",P)}}function dt(){try{s.texSubImage2D(...arguments)}catch(P){De("WebGLState:",P)}}function xe(){try{s.texSubImage3D(...arguments)}catch(P){De("WebGLState:",P)}}function wt(){try{s.compressedTexSubImage2D(...arguments)}catch(P){De("WebGLState:",P)}}function Ne(){try{s.compressedTexSubImage3D(...arguments)}catch(P){De("WebGLState:",P)}}function ze(){try{s.texStorage2D(...arguments)}catch(P){De("WebGLState:",P)}}function w(){try{s.texStorage3D(...arguments)}catch(P){De("WebGLState:",P)}}function M(){try{s.texImage2D(...arguments)}catch(P){De("WebGLState:",P)}}function G(){try{s.texImage3D(...arguments)}catch(P){De("WebGLState:",P)}}function se(P){return u[P]!==void 0?u[P]:s.getParameter(P)}function te(P,ee){u[P]!==ee&&(s.pixelStorei(P,ee),u[P]=ee)}function he(P){q.equals(P)===!1&&(s.scissor(P.x,P.y,P.z,P.w),q.copy(P))}function me(P){ae.equals(P)===!1&&(s.viewport(P.x,P.y,P.z,P.w),ae.copy(P))}function $(P,ee){let K=c.get(ee);K===void 0&&(K=new WeakMap,c.set(ee,K));let fe=K.get(P);fe===void 0&&(fe=s.getUniformBlockIndex(ee,P.name),s.uniformBlockBinding(ee,fe,fe),K.set(P,fe))}function J(P,ee,K){let le=c.get(ee).get(P);l[le]!==K&&(s.bindBufferBase(s.UNIFORM_BUFFER,le,K),l[le]=K)}function de(){s.disable(s.BLEND),s.disable(s.CULL_FACE),s.disable(s.DEPTH_TEST),s.disable(s.POLYGON_OFFSET_FILL),s.disable(s.SCISSOR_TEST),s.disable(s.STENCIL_TEST),s.disable(s.SAMPLE_ALPHA_TO_COVERAGE),s.blendEquation(s.FUNC_ADD),s.blendFunc(s.ONE,s.ZERO),s.blendFuncSeparate(s.ONE,s.ZERO,s.ONE,s.ZERO),s.blendColor(0,0,0,0),s.colorMask(!0,!0,!0,!0),s.clearColor(0,0,0,0),s.depthMask(!0),s.depthFunc(s.LESS),o.setReversed(!1),s.clearDepth(1),s.stencilMask(4294967295),s.stencilFunc(s.ALWAYS,0,4294967295),s.stencilOp(s.KEEP,s.KEEP,s.KEEP),s.clearStencil(0),s.cullFace(s.BACK),s.frontFace(s.CCW),s.polygonOffset(0,0),s.activeTexture(s.TEXTURE0),s.bindFramebuffer(s.FRAMEBUFFER,null),s.bindFramebuffer(s.DRAW_FRAMEBUFFER,null),s.bindFramebuffer(s.READ_FRAMEBUFFER,null),s.useProgram(null),s.lineWidth(1),s.scissor(0,0,s.canvas.width,s.canvas.height),s.viewport(0,0,s.canvas.width,s.canvas.height),s.pixelStorei(s.PACK_ALIGNMENT,4),s.pixelStorei(s.UNPACK_ALIGNMENT,4),s.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,!1),s.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),s.pixelStorei(s.UNPACK_COLORSPACE_CONVERSION_WEBGL,s.BROWSER_DEFAULT_WEBGL),s.pixelStorei(s.PACK_ROW_LENGTH,0),s.pixelStorei(s.PACK_SKIP_PIXELS,0),s.pixelStorei(s.PACK_SKIP_ROWS,0),s.pixelStorei(s.UNPACK_ROW_LENGTH,0),s.pixelStorei(s.UNPACK_IMAGE_HEIGHT,0),s.pixelStorei(s.UNPACK_SKIP_PIXELS,0),s.pixelStorei(s.UNPACK_SKIP_ROWS,0),s.pixelStorei(s.UNPACK_SKIP_IMAGES,0),h={},u={},j=null,Z={},d={},l={},f=new WeakMap,p=[],_=null,m=!1,g=null,y=null,A=null,v=null,b=null,E=null,x=null,S=new Ee(0,0,0),C=0,R=!1,L=null,D=null,k=null,I=null,W=null,q.set(0,0,s.canvas.width,s.canvas.height),ae.set(0,0,s.canvas.width,s.canvas.height),r.reset(),o.reset(),a.reset()}return{buffers:{color:r,depth:o,stencil:a},enable:ie,disable:_e,bindFramebuffer:He,drawBuffers:be,useProgram:Ge,setBlending:at,setMaterial:Fe,setFlipSided:Xe,setCullFace:st,setLineWidth:_n,setPolygonOffset:Ut,setScissorTest:yn,activeTexture:vn,bindTexture:Sn,unbindTexture:z,compressedTexImage2D:Mn,compressedTexImage3D:ut,texImage2D:M,texImage3D:G,pixelStorei:te,getParameter:se,updateUBOMapping:$,uniformBlockBinding:J,texStorage2D:ze,texStorage3D:w,texSubImage2D:dt,texSubImage3D:xe,compressedTexSubImage2D:wt,compressedTexSubImage3D:Ne,scissor:he,viewport:me,reset:de}}function fv(s,e,t,n,i,r,o){let a=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new Le,h=new WeakMap,u=new Set,d,f=new WeakMap,p=new Set,_=new FinalizationRegistry(w=>p.delete(w)),m=!1;try{m=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function g(w,M){return m?new OffscreenCanvas(w,M):Js("canvas")}function y(w,M,G){let se=1,te=ze(w);if((te.width>G||te.height>G)&&(se=G/Math.max(te.width,te.height)),se<1)if(typeof HTMLImageElement<"u"&&w instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&w instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&w instanceof ImageBitmap||typeof VideoFrame<"u"&&w instanceof VideoFrame){let he=Math.floor(se*te.width),me=Math.floor(se*te.height);d===void 0&&(d=g(he,me));let $=M?g(he,me):d;return $.width=he,$.height=me,$.getContext("2d").drawImage(w,0,0,he,me),Ce("WebGLRenderer: Texture has been resized from ("+te.width+"x"+te.height+") to ("+he+"x"+me+")."),$}else return"data"in w&&Ce("WebGLRenderer: Image in DataTexture is too big ("+te.width+"x"+te.height+")."),w;return w}function A(w){return w.generateMipmaps}function v(w){s.generateMipmap(w)}function b(w){return w.isWebGLCubeRenderTarget?s.TEXTURE_CUBE_MAP:w.isWebGL3DRenderTarget?s.TEXTURE_3D:w.isWebGLArrayRenderTarget||w.isCompressedArrayTexture?s.TEXTURE_2D_ARRAY:s.TEXTURE_2D}function E(w,M,G,se,te,he=!1){if(w!==null){if(s[w]!==void 0)return s[w];Ce("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+w+"'")}let me;se&&(me=e.get("EXT_texture_norm16"),me||Ce("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let $=M;if(M===s.RED&&(G===s.FLOAT&&($=s.R32F),G===s.HALF_FLOAT&&($=s.R16F),G===s.UNSIGNED_BYTE&&($=s.R8),G===s.UNSIGNED_SHORT&&me&&($=me.R16_EXT),G===s.SHORT&&me&&($=me.R16_SNORM_EXT)),M===s.RED_INTEGER&&(G===s.UNSIGNED_BYTE&&($=s.R8UI),G===s.UNSIGNED_SHORT&&($=s.R16UI),G===s.UNSIGNED_INT&&($=s.R32UI),G===s.BYTE&&($=s.R8I),G===s.SHORT&&($=s.R16I),G===s.INT&&($=s.R32I)),M===s.RG&&(G===s.FLOAT&&($=s.RG32F),G===s.HALF_FLOAT&&($=s.RG16F),G===s.UNSIGNED_BYTE&&($=s.RG8),G===s.UNSIGNED_SHORT&&me&&($=me.RG16_EXT),G===s.SHORT&&me&&($=me.RG16_SNORM_EXT)),M===s.RG_INTEGER&&(G===s.UNSIGNED_BYTE&&($=s.RG8UI),G===s.UNSIGNED_SHORT&&($=s.RG16UI),G===s.UNSIGNED_INT&&($=s.RG32UI),G===s.BYTE&&($=s.RG8I),G===s.SHORT&&($=s.RG16I),G===s.INT&&($=s.RG32I)),M===s.RGB_INTEGER&&(G===s.UNSIGNED_BYTE&&($=s.RGB8UI),G===s.UNSIGNED_SHORT&&($=s.RGB16UI),G===s.UNSIGNED_INT&&($=s.RGB32UI),G===s.BYTE&&($=s.RGB8I),G===s.SHORT&&($=s.RGB16I),G===s.INT&&($=s.RGB32I)),M===s.RGBA_INTEGER&&(G===s.UNSIGNED_BYTE&&($=s.RGBA8UI),G===s.UNSIGNED_SHORT&&($=s.RGBA16UI),G===s.UNSIGNED_INT&&($=s.RGBA32UI),G===s.BYTE&&($=s.RGBA8I),G===s.SHORT&&($=s.RGBA16I),G===s.INT&&($=s.RGBA32I)),M===s.RGB&&(G===s.UNSIGNED_SHORT&&me&&($=me.RGB16_EXT),G===s.SHORT&&me&&($=me.RGB16_SNORM_EXT),G===s.UNSIGNED_INT_5_9_9_9_REV&&($=s.RGB9_E5),G===s.UNSIGNED_INT_10F_11F_11F_REV&&($=s.R11F_G11F_B10F)),M===s.RGBA){let J=he?kr:Ze.getTransfer(te);G===s.FLOAT&&($=s.RGBA32F),G===s.HALF_FLOAT&&($=s.RGBA16F),G===s.UNSIGNED_BYTE&&($=J===nt?s.SRGB8_ALPHA8:s.RGBA8),G===s.UNSIGNED_SHORT&&me&&($=me.RGBA16_EXT),G===s.SHORT&&me&&($=me.RGBA16_SNORM_EXT),G===s.UNSIGNED_SHORT_4_4_4_4&&($=s.RGBA4),G===s.UNSIGNED_SHORT_5_5_5_1&&($=s.RGB5_A1)}return($===s.R16F||$===s.R32F||$===s.RG16F||$===s.RG32F||$===s.RGBA16F||$===s.RGBA32F)&&e.get("EXT_color_buffer_float"),$}function x(w,M){let G;return w?M===null||M===Wn||M===As?G=s.DEPTH24_STENCIL8:M===xn?G=s.DEPTH32F_STENCIL8:M===xr&&(G=s.DEPTH24_STENCIL8,Ce("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):M===null||M===Wn||M===As?G=s.DEPTH_COMPONENT24:M===xn?G=s.DEPTH_COMPONENT32F:M===xr&&(G=s.DEPTH_COMPONENT16),G}function S(w,M){return A(w)===!0||w.isFramebufferTexture&&w.minFilter!==bt&&w.minFilter!==It?Math.log2(Math.max(M.width,M.height))+1:w.mipmaps.length>0?w.mipmaps.length:w.isCompressedTexture&&Array.isArray(w.image)?M.mipmaps.length:1}function C(w){let M=new WeakRef(w);n.get(w).__ref=M,p.add(M),_.register(w,M,M)}function R(w){let M=n.get(w).__ref;M!==void 0&&(p.delete(M),_.unregister(M))}function L(w){k(w.target)}function D(w){I(w.target)}function k(w){w.removeEventListener("dispose",L),R(w),O(w),w.isVideoTexture&&h.delete(w),w.isHTMLTexture&&u.delete(w)}function I(w){w.removeEventListener("dispose",D),R(w),Q(w)}function W(){for(let w of p){let M=w.deref();M!==void 0&&(M.isRenderTarget===!0?I(M):k(M))}p.clear(),u.clear()}function O(w){let M=n.get(w);if(M.__webglInit===void 0)return;let G=w.source,se=f.get(G);if(se){let te=se[M.__cacheKey];te.usedTimes--,te.usedTimes===0&&U(w),Object.keys(se).length===0&&f.delete(G)}n.remove(w)}function U(w){let M=n.get(w);s.deleteTexture(M.__webglTexture);let G=w.source,se=f.get(G);delete se[M.__cacheKey],o.memory.textures--}function Q(w){let M=n.get(w);M.__depthDisposeCallback&&M.__depthDisposeCallback();let G=w.depthTexture;if(G&&G.renderTarget===w&&k(G),w.isWebGLCubeRenderTarget)for(let te=0;te<6;te++){if(Array.isArray(M.__webglFramebuffer[te]))for(let he=0;he<M.__webglFramebuffer[te].length;he++)s.deleteFramebuffer(M.__webglFramebuffer[te][he]);else s.deleteFramebuffer(M.__webglFramebuffer[te]);M.__webglDepthbuffer&&s.deleteRenderbuffer(M.__webglDepthbuffer[te])}else{if(Array.isArray(M.__webglFramebuffer))for(let te=0;te<M.__webglFramebuffer.length;te++)s.deleteFramebuffer(M.__webglFramebuffer[te]);else s.deleteFramebuffer(M.__webglFramebuffer);if(M.__webglDepthbuffer&&s.deleteRenderbuffer(M.__webglDepthbuffer),M.__webglMultisampledFramebuffer&&s.deleteFramebuffer(M.__webglMultisampledFramebuffer),M.__webglColorRenderbuffer)for(let te=0;te<M.__webglColorRenderbuffer.length;te++)M.__webglColorRenderbuffer[te]&&s.deleteRenderbuffer(M.__webglColorRenderbuffer[te]);M.__webglDepthRenderbuffer&&s.deleteRenderbuffer(M.__webglDepthRenderbuffer)}let se=w.textures;for(let te=0,he=se.length;te<he;te++){let me=n.get(se[te]);me.__webglTexture&&(s.deleteTexture(me.__webglTexture),o.memory.textures--),n.remove(se[te])}n.remove(w)}let B=0;function j(){B=0}function Z(){return B}function oe(w){B=w}function Me(){let w=B;return w>=i.maxTextures&&Ce("WebGLTextures: Trying to use "+(w+1)+" texture units while this GPU supports only "+i.maxTextures),B+=1,w}function q(w){let M=[];return M.push(w.wrapS),M.push(w.wrapT),M.push(w.wrapR||0),M.push(w.magFilter),M.push(w.minFilter),M.push(w.anisotropy),M.push(w.internalFormat),M.push(w.format),M.push(w.type),M.push(w.generateMipmaps),M.push(w.mipmapsAutoUpdate),M.push(w.premultiplyAlpha),M.push(w.flipY),M.push(w.unpackAlignment),M.push(w.colorSpace),M.join()}function ae(w,M){let G=n.get(w);if(w.isVideoTexture&&wt(w),w.isRenderTargetTexture===!1&&w.isExternalTexture!==!0&&w.version>0&&G.__version!==w.version){let se=w.image;if(se===null)Ce("WebGLRenderer: Texture marked for update but no image data found.");else if(se.complete===!1)Ce("WebGLRenderer: Texture marked for update but image is incomplete");else{Fe(G,w,M);return}}else w.isExternalTexture&&(G.__webglTexture=w.sourceTexture?w.sourceTexture:null);t.bindTexture(s.TEXTURE_2D,G.__webglTexture,s.TEXTURE0+M)}function ce(w,M){let G=n.get(w);if(w.isRenderTargetTexture===!1&&w.version>0&&G.__version!==w.version){Fe(G,w,M);return}else w.isExternalTexture&&(G.__webglTexture=w.sourceTexture?w.sourceTexture:null);t.bindTexture(s.TEXTURE_2D_ARRAY,G.__webglTexture,s.TEXTURE0+M)}function ne(w,M){let G=n.get(w);if(w.isRenderTargetTexture===!1&&w.version>0&&G.__version!==w.version){Fe(G,w,M);return}t.bindTexture(s.TEXTURE_3D,G.__webglTexture,s.TEXTURE0+M)}function ie(w,M){let G=n.get(w);if(w.version>0&&G.__version!==w.version){Xe(G,w,M);return}t.bindTexture(s.TEXTURE_CUBE_MAP,G.__webglTexture,s.TEXTURE0+M)}let _e={[fn]:s.REPEAT,[Tn]:s.CLAMP_TO_EDGE,[$s]:s.MIRRORED_REPEAT},He={[bt]:s.NEAREST,[qa]:s.NEAREST_MIPMAP_NEAREST,[Es]:s.NEAREST_MIPMAP_LINEAR,[It]:s.LINEAR,[gr]:s.LINEAR_MIPMAP_NEAREST,[An]:s.LINEAR_MIPMAP_LINEAR},be={[Rf]:s.NEVER,[gh]:s.ALWAYS,[Cf]:s.LESS,[ph]:s.LEQUAL,[If]:s.EQUAL,[mh]:s.GEQUAL,[Pf]:s.GREATER,[Lf]:s.NOTEQUAL};function Ge(w,M){if(M.type===xn&&e.has("OES_texture_float_linear")===!1&&(M.magFilter===It||M.magFilter===gr||M.magFilter===Es||M.magFilter===An||M.minFilter===It||M.minFilter===gr||M.minFilter===Es||M.minFilter===An)&&Ce("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),s.texParameteri(w,s.TEXTURE_WRAP_S,_e[M.wrapS]),s.texParameteri(w,s.TEXTURE_WRAP_T,_e[M.wrapT]),(w===s.TEXTURE_3D||w===s.TEXTURE_2D_ARRAY)&&s.texParameteri(w,s.TEXTURE_WRAP_R,_e[M.wrapR]),s.texParameteri(w,s.TEXTURE_MAG_FILTER,He[M.magFilter]),s.texParameteri(w,s.TEXTURE_MIN_FILTER,He[M.minFilter]),M.compareFunction&&(s.texParameteri(w,s.TEXTURE_COMPARE_MODE,s.COMPARE_REF_TO_TEXTURE),s.texParameteri(w,s.TEXTURE_COMPARE_FUNC,be[M.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(M.magFilter===bt||M.minFilter!==Es&&M.minFilter!==An||M.type===xn&&e.has("OES_texture_float_linear")===!1)return;if(M.anisotropy>1||n.get(M).__currentAnisotropy){let G=e.get("EXT_texture_filter_anisotropic");s.texParameterf(w,G.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(M.anisotropy,i.getMaxAnisotropy())),n.get(M).__currentAnisotropy=M.anisotropy}}}function Ke(w,M){let G=!1;w.__webglInit===void 0&&(w.__webglInit=!0,M.addEventListener("dispose",L),C(M));let se=M.source,te=f.get(se);te===void 0&&(te={},f.set(se,te));let he=q(M);if(he!==w.__cacheKey){te[he]===void 0&&(te[he]={texture:s.createTexture(),usedTimes:0},o.memory.textures++,G=!0),te[he].usedTimes++;let me=te[w.__cacheKey];me!==void 0&&(te[w.__cacheKey].usedTimes--,me.usedTimes===0&&U(M)),w.__cacheKey=he,w.__webglTexture=te[he].texture}return G}function Be(w,M,G){return Math.floor(Math.floor(w/G)/M)}function at(w,M,G,se){let he=w.updateRanges;if(he.length===0)t.texSubImage2D(s.TEXTURE_2D,0,0,0,M.width,M.height,G,se,M.data);else{he.sort((P,ee)=>P.start-ee.start);let me=0;for(let P=1;P<he.length;P++){let ee=he[me],K=he[P],fe=ee.start+ee.count,le=Be(K.start,M.width,4),ue=Be(ee.start,M.width,4);K.start<=fe+1&&le===ue&&Be(K.start+K.count-1,M.width,4)===le?ee.count=Math.max(ee.count,K.start+K.count-ee.start):(++me,he[me]=K)}he.length=me+1;let $=t.getParameter(s.UNPACK_ROW_LENGTH),J=t.getParameter(s.UNPACK_SKIP_PIXELS),de=t.getParameter(s.UNPACK_SKIP_ROWS);t.pixelStorei(s.UNPACK_ROW_LENGTH,M.width);for(let P=0,ee=he.length;P<ee;P++){let K=he[P],fe=Math.floor(K.start/4),le=Math.ceil(K.count/4),ue=fe%M.width,Ie=Math.floor(fe/M.width),qe=le,re=1;t.pixelStorei(s.UNPACK_SKIP_PIXELS,ue),t.pixelStorei(s.UNPACK_SKIP_ROWS,Ie),t.texSubImage2D(s.TEXTURE_2D,0,ue,Ie,qe,re,G,se,M.data)}w.clearUpdateRanges(),t.pixelStorei(s.UNPACK_ROW_LENGTH,$),t.pixelStorei(s.UNPACK_SKIP_PIXELS,J),t.pixelStorei(s.UNPACK_SKIP_ROWS,de)}}function Fe(w,M,G){let se=s.TEXTURE_2D;(M.isDataArrayTexture||M.isCompressedArrayTexture)&&(se=s.TEXTURE_2D_ARRAY),M.isData3DTexture&&(se=s.TEXTURE_3D);let te=Ke(w,M),he=M.source;t.bindTexture(se,w.__webglTexture,s.TEXTURE0+G);let me=n.get(he);if(he.version!==me.__version||te===!0){if(t.activeTexture(s.TEXTURE0+G),(typeof ImageBitmap<"u"&&M.image instanceof ImageBitmap)===!1){let re=Ze.getPrimaries(Ze.workingColorSpace),Pe=M.colorSpace===Rn?null:Ze.getPrimaries(M.colorSpace),Ve=M.colorSpace===Rn||re===Pe?s.NONE:s.BROWSER_DEFAULT_WEBGL;t.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,M.flipY),t.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,M.premultiplyAlpha),t.pixelStorei(s.UNPACK_COLORSPACE_CONVERSION_WEBGL,Ve)}t.pixelStorei(s.UNPACK_ALIGNMENT,M.unpackAlignment);let J=y(M.image,!1,i.maxTextureSize);J=Ne(M,J);let de=r.convert(M.format,M.colorSpace),P=r.convert(M.type),ee=E(M.internalFormat,de,P,M.normalized,M.colorSpace,M.isVideoTexture);Ge(se,M);let K,fe=M.mipmaps,le=M.isVideoTexture!==!0,ue=me.__version===void 0||te===!0,Ie=he.dataReady,qe=S(M,J);if(M.isDepthTexture)ee=x(M.format===Pi,M.type),ue&&(le?t.texStorage2D(s.TEXTURE_2D,1,ee,J.width,J.height):t.texImage2D(s.TEXTURE_2D,0,ee,J.width,J.height,0,de,P,null));else if(M.isDataTexture)if(fe.length>0){le&&ue&&t.texStorage2D(s.TEXTURE_2D,qe,ee,fe[0].width,fe[0].height);for(let re=0,Pe=fe.length;re<Pe;re++)K=fe[re],le?Ie&&t.texSubImage2D(s.TEXTURE_2D,re,0,0,K.width,K.height,de,P,K.data):t.texImage2D(s.TEXTURE_2D,re,ee,K.width,K.height,0,de,P,K.data);M.generateMipmaps=!1}else le?(ue&&t.texStorage2D(s.TEXTURE_2D,qe,ee,J.width,J.height),Ie&&at(M,J,de,P)):t.texImage2D(s.TEXTURE_2D,0,ee,J.width,J.height,0,de,P,J.data);else if(M.isCompressedTexture)if(M.isCompressedArrayTexture){le&&ue&&t.texStorage3D(s.TEXTURE_2D_ARRAY,qe,ee,fe[0].width,fe[0].height,J.depth);for(let re=0,Pe=fe.length;re<Pe;re++)if(K=fe[re],M.format!==wn)if(de!==null)if(le){if(Ie)if(M.layerUpdates.size>0){let Ve=Ah(K.width,K.height,M.format,M.type);for(let ye of M.layerUpdates){let rt=K.data.subarray(ye*Ve/K.data.BYTES_PER_ELEMENT,(ye+1)*Ve/K.data.BYTES_PER_ELEMENT);t.compressedTexSubImage3D(s.TEXTURE_2D_ARRAY,re,0,0,ye,K.width,K.height,1,de,rt)}}else t.compressedTexSubImage3D(s.TEXTURE_2D_ARRAY,re,0,0,0,K.width,K.height,J.depth,de,K.data)}else t.compressedTexImage3D(s.TEXTURE_2D_ARRAY,re,ee,K.width,K.height,J.depth,0,K.data,0,0);else Ce("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else le?Ie&&t.texSubImage3D(s.TEXTURE_2D_ARRAY,re,0,0,0,K.width,K.height,J.depth,de,P,K.data):t.texImage3D(s.TEXTURE_2D_ARRAY,re,ee,K.width,K.height,J.depth,0,de,P,K.data);M.layerUpdates.size>0&&M.clearLayerUpdates()}else{le&&ue&&t.texStorage2D(s.TEXTURE_2D,qe,ee,fe[0].width,fe[0].height);for(let re=0,Pe=fe.length;re<Pe;re++)K=fe[re],M.format!==wn?de!==null?le?Ie&&t.compressedTexSubImage2D(s.TEXTURE_2D,re,0,0,K.width,K.height,de,K.data):t.compressedTexImage2D(s.TEXTURE_2D,re,ee,K.width,K.height,0,K.data):Ce("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):le?Ie&&t.texSubImage2D(s.TEXTURE_2D,re,0,0,K.width,K.height,de,P,K.data):t.texImage2D(s.TEXTURE_2D,re,ee,K.width,K.height,0,de,P,K.data)}else if(M.isDataArrayTexture)if(le){if(ue&&t.texStorage3D(s.TEXTURE_2D_ARRAY,qe,ee,J.width,J.height,J.depth),Ie)if(M.layerUpdates.size>0){let re=Ah(J.width,J.height,M.format,M.type);for(let Pe of M.layerUpdates){let Ve=J.data.subarray(Pe*re/J.data.BYTES_PER_ELEMENT,(Pe+1)*re/J.data.BYTES_PER_ELEMENT);t.texSubImage3D(s.TEXTURE_2D_ARRAY,0,0,0,Pe,J.width,J.height,1,de,P,Ve)}M.clearLayerUpdates()}else t.texSubImage3D(s.TEXTURE_2D_ARRAY,0,0,0,0,J.width,J.height,J.depth,de,P,J.data)}else t.texImage3D(s.TEXTURE_2D_ARRAY,0,ee,J.width,J.height,J.depth,0,de,P,J.data);else if(M.isData3DTexture)le?(ue&&t.texStorage3D(s.TEXTURE_3D,qe,ee,J.width,J.height,J.depth),Ie&&t.texSubImage3D(s.TEXTURE_3D,0,0,0,0,J.width,J.height,J.depth,de,P,J.data)):t.texImage3D(s.TEXTURE_3D,0,ee,J.width,J.height,J.depth,0,de,P,J.data);else if(M.isFramebufferTexture){if(ue)if(le)t.texStorage2D(s.TEXTURE_2D,qe,ee,J.width,J.height);else{let re=J.width,Pe=J.height;for(let Ve=0;Ve<qe;Ve++)t.texImage2D(s.TEXTURE_2D,Ve,ee,re,Pe,0,de,P,null),re>>=1,Pe>>=1}}else if(M.isHTMLTexture){if("texElementImage2D"in s){let re=s.canvas;if(re.hasAttribute("layoutsubtree")||re.setAttribute("layoutsubtree","true"),J.parentNode!==re){re.appendChild(J),u.add(M),re.onpaint=Pe=>{let Ve=Pe.changedElements;for(let ye of u)Ve.includes(ye.image)&&(ye.needsUpdate=!0)},re.requestPaint();return}if(s.texElementImage2D.length===3)s.texElementImage2D(s.TEXTURE_2D,s.RGBA8,J);else{let Ve=s.RGBA,ye=s.RGBA,rt=s.UNSIGNED_BYTE;s.texElementImage2D(s.TEXTURE_2D,0,Ve,ye,rt,J)}s.texParameteri(s.TEXTURE_2D,s.TEXTURE_MIN_FILTER,s.LINEAR),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_S,s.CLAMP_TO_EDGE),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_T,s.CLAMP_TO_EDGE)}}else if(fe.length>0){if(le&&ue){let re=ze(fe[0]);t.texStorage2D(s.TEXTURE_2D,qe,ee,re.width,re.height)}for(let re=0,Pe=fe.length;re<Pe;re++)K=fe[re],le?Ie&&t.texSubImage2D(s.TEXTURE_2D,re,0,0,de,P,K):t.texImage2D(s.TEXTURE_2D,re,ee,de,P,K);M.generateMipmaps=!1}else if(le){if(ue){let re=ze(J);t.texStorage2D(s.TEXTURE_2D,qe,ee,re.width,re.height)}Ie&&t.texSubImage2D(s.TEXTURE_2D,0,0,0,de,P,J)}else t.texImage2D(s.TEXTURE_2D,0,ee,de,P,J);A(M)&&M.mipmapsAutoUpdate===!0&&v(se),me.__version=he.version,M.onUpdate&&M.onUpdate(M)}w.__version=M.version}function Xe(w,M,G){if(M.image.length!==6)return;let se=Ke(w,M),te=M.source;t.bindTexture(s.TEXTURE_CUBE_MAP,w.__webglTexture,s.TEXTURE0+G);let he=n.get(te);if(te.version!==he.__version||se===!0){t.activeTexture(s.TEXTURE0+G);let me=Ze.getPrimaries(Ze.workingColorSpace),$=M.colorSpace===Rn?null:Ze.getPrimaries(M.colorSpace),J=M.colorSpace===Rn||me===$?s.NONE:s.BROWSER_DEFAULT_WEBGL;t.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,M.flipY),t.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,M.premultiplyAlpha),t.pixelStorei(s.UNPACK_ALIGNMENT,M.unpackAlignment),t.pixelStorei(s.UNPACK_COLORSPACE_CONVERSION_WEBGL,J);let de=M.isCompressedTexture||M.image[0].isCompressedTexture,P=M.image[0]&&M.image[0].isDataTexture,ee=[];for(let ye=0;ye<6;ye++)!de&&!P?ee[ye]=y(M.image[ye],!0,i.maxCubemapSize):ee[ye]=P?M.image[ye].image:M.image[ye],ee[ye]=Ne(M,ee[ye]);let K=ee[0],fe=r.convert(M.format,M.colorSpace),le=r.convert(M.type),ue=E(M.internalFormat,fe,le,M.normalized,M.colorSpace),Ie=M.isVideoTexture!==!0,qe=he.__version===void 0||se===!0,re=te.dataReady,Pe=S(M,K);Ge(s.TEXTURE_CUBE_MAP,M);let Ve;if(M.isDepthTexture){if(ue=x(M.format===Pi,M.type),qe)if(Ie)t.texStorage2D(s.TEXTURE_CUBE_MAP,1,ue,K.width,K.height);else for(let ye=0;ye<6;ye++)t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ye,0,ue,K.width,K.height,0,fe,le,null)}else if(de){Ie&&qe&&t.texStorage2D(s.TEXTURE_CUBE_MAP,Pe,ue,K.width,K.height);for(let ye=0;ye<6;ye++){Ve=ee[ye].mipmaps;for(let rt=0;rt<Ve.length;rt++){let Ft=Ve[rt];M.format!==wn?fe!==null?Ie?re&&t.compressedTexSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ye,rt,0,0,Ft.width,Ft.height,fe,Ft.data):t.compressedTexImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ye,rt,ue,Ft.width,Ft.height,0,Ft.data):Ce("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):Ie?re&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ye,rt,0,0,Ft.width,Ft.height,fe,le,Ft.data):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ye,rt,ue,Ft.width,Ft.height,0,fe,le,Ft.data)}}}else{if(Ve=M.mipmaps,Ie&&qe){Ve.length>0&&Pe++;let ye=ze(ee[0]);t.texStorage2D(s.TEXTURE_CUBE_MAP,Pe,ue,ye.width,ye.height)}for(let ye=0;ye<6;ye++)if(P){Ie?re&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ye,0,0,0,ee[ye].width,ee[ye].height,fe,le,ee[ye].data):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ye,0,ue,ee[ye].width,ee[ye].height,0,fe,le,ee[ye].data);for(let rt=0;rt<Ve.length;rt++){let Oi=Ve[rt].image[ye].image;Ie?re&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ye,rt+1,0,0,Oi.width,Oi.height,fe,le,Oi.data):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ye,rt+1,ue,Oi.width,Oi.height,0,fe,le,Oi.data)}}else{Ie?re&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ye,0,0,0,fe,le,ee[ye]):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ye,0,ue,fe,le,ee[ye]);for(let rt=0;rt<Ve.length;rt++){let Ft=Ve[rt];Ie?re&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ye,rt+1,0,0,fe,le,Ft.image[ye]):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ye,rt+1,ue,fe,le,Ft.image[ye])}}}A(M)&&M.mipmapsAutoUpdate===!0&&v(s.TEXTURE_CUBE_MAP),he.__version=te.version,M.onUpdate&&M.onUpdate(M)}w.__version=M.version}function st(w,M,G,se,te,he){let me=r.convert(G.format,G.colorSpace),$=r.convert(G.type),J=E(G.internalFormat,me,$,G.normalized,G.colorSpace),de=n.get(M),P=n.get(G);if(P.__renderTarget=M,!de.__hasExternalTextures){let ee=Math.max(1,M.width>>he),K=Math.max(1,M.height>>he);te===s.TEXTURE_3D||te===s.TEXTURE_2D_ARRAY?t.texImage3D(te,he,J,ee,K,M.depth,0,me,$,null):t.texImage2D(te,he,J,ee,K,0,me,$,null)}t.bindFramebuffer(s.FRAMEBUFFER,w),xe(M)?a.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,se,te,P.__webglTexture,0,dt(M)):(te===s.TEXTURE_2D||te>=s.TEXTURE_CUBE_MAP_POSITIVE_X&&te<=s.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&s.framebufferTexture2D(s.FRAMEBUFFER,se,te,P.__webglTexture,he),t.bindFramebuffer(s.FRAMEBUFFER,null)}function _n(w,M,G){if(s.bindRenderbuffer(s.RENDERBUFFER,w),M.depthBuffer){let se=M.depthTexture,te=se&&se.isDepthTexture?se.type:null,he=x(M.stencilBuffer,te),me=M.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT;xe(M)?a.renderbufferStorageMultisampleEXT(s.RENDERBUFFER,dt(M),he,M.width,M.height):G?s.renderbufferStorageMultisample(s.RENDERBUFFER,dt(M),he,M.width,M.height):s.renderbufferStorage(s.RENDERBUFFER,he,M.width,M.height),s.framebufferRenderbuffer(s.FRAMEBUFFER,me,s.RENDERBUFFER,w)}else{let se=M.textures;for(let te=0;te<se.length;te++){let he=se[te],me=r.convert(he.format,he.colorSpace),$=r.convert(he.type),J=E(he.internalFormat,me,$,he.normalized,he.colorSpace);xe(M)?a.renderbufferStorageMultisampleEXT(s.RENDERBUFFER,dt(M),J,M.width,M.height):G?s.renderbufferStorageMultisample(s.RENDERBUFFER,dt(M),J,M.width,M.height):s.renderbufferStorage(s.RENDERBUFFER,J,M.width,M.height)}}s.bindRenderbuffer(s.RENDERBUFFER,null)}function Ut(w,M,G){let se=M.isWebGLCubeRenderTarget===!0;if(t.bindFramebuffer(s.FRAMEBUFFER,w),!(M.depthTexture&&M.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let te=n.get(M.depthTexture);te.__renderTarget=M;let he=se?M.depthTexture.image[0]:M.depthTexture.image;(!te.__webglTexture||he.width!==M.width||he.height!==M.height)&&(he.width=M.width,he.height=M.height,M.depthTexture.needsUpdate=!0),se?ie(M.depthTexture,0):ae(M.depthTexture,0);let me=te.__webglTexture,$=dt(M),J=se?s.TEXTURE_CUBE_MAP_POSITIVE_X+G:s.TEXTURE_2D,de=M.depthTexture.format===Pi?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT;if(M.depthTexture.format===vi)xe(M)?a.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,de,J,me,0,$):s.framebufferTexture2D(s.FRAMEBUFFER,de,J,me,0);else if(M.depthTexture.format===Pi)xe(M)?a.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,de,J,me,0,$):s.framebufferTexture2D(s.FRAMEBUFFER,de,J,me,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function yn(w){let M=n.get(w),G=w.isWebGLCubeRenderTarget===!0;if(M.__boundDepthTexture!==w.depthTexture){let se=w.depthTexture;if(M.__depthDisposeCallback&&M.__depthDisposeCallback(),se){let te=()=>{delete M.__boundDepthTexture,delete M.__depthDisposeCallback,se.removeEventListener("dispose",te)};se.addEventListener("dispose",te),M.__depthDisposeCallback=te}M.__boundDepthTexture=se}if(w.depthTexture&&!M.__autoAllocateDepthBuffer)if(G)for(let se=0;se<6;se++)Ut(M.__webglFramebuffer[se],w,se);else w.texture.mipmaps.length>0?Ut(M.__webglFramebuffer[0],w,0):Ut(M.__webglFramebuffer,w,0);else if(G){M.__webglDepthbuffer=[];for(let se=0;se<6;se++)if(t.bindFramebuffer(s.FRAMEBUFFER,M.__webglFramebuffer[se]),M.__webglDepthbuffer[se]===void 0)M.__webglDepthbuffer[se]=s.createRenderbuffer(),_n(M.__webglDepthbuffer[se],w,!1);else{let te=w.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,he=M.__webglDepthbuffer[se];s.bindRenderbuffer(s.RENDERBUFFER,he),s.framebufferRenderbuffer(s.FRAMEBUFFER,te,s.RENDERBUFFER,he)}}else if(w.texture.mipmaps.length>0?t.bindFramebuffer(s.FRAMEBUFFER,M.__webglFramebuffer[0]):t.bindFramebuffer(s.FRAMEBUFFER,M.__webglFramebuffer),M.__webglDepthbuffer===void 0)M.__webglDepthbuffer=s.createRenderbuffer(),_n(M.__webglDepthbuffer,w,!1);else{let te=w.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,he=M.__webglDepthbuffer;s.bindRenderbuffer(s.RENDERBUFFER,he),s.framebufferRenderbuffer(s.FRAMEBUFFER,te,s.RENDERBUFFER,he)}t.bindFramebuffer(s.FRAMEBUFFER,null)}function vn(w,M,G){let se=n.get(w);M!==void 0&&st(se.__webglFramebuffer,w,w.texture,s.COLOR_ATTACHMENT0,s.TEXTURE_2D,0),G!==void 0&&yn(w)}function Sn(w){let M=w.texture,G=n.get(w),se=n.get(M);w.addEventListener("dispose",D),C(w);let te=w.textures,he=w.isWebGLCubeRenderTarget===!0,me=te.length>1;if(me||(se.__webglTexture===void 0&&(se.__webglTexture=s.createTexture()),se.__version=M.version,o.memory.textures++),he){G.__webglFramebuffer=[];for(let $=0;$<6;$++)if(M.mipmaps.length>0){G.__webglFramebuffer[$]=[];for(let J=0;J<M.mipmaps.length;J++)G.__webglFramebuffer[$][J]=s.createFramebuffer()}else G.__webglFramebuffer[$]=s.createFramebuffer()}else{if(M.mipmaps.length>0){G.__webglFramebuffer=[];for(let $=0;$<M.mipmaps.length;$++)G.__webglFramebuffer[$]=s.createFramebuffer()}else G.__webglFramebuffer=s.createFramebuffer();if(me)for(let $=0,J=te.length;$<J;$++){let de=n.get(te[$]);de.__webglTexture===void 0&&(de.__webglTexture=s.createTexture(),o.memory.textures++)}if(w.samples>0&&xe(w)===!1){G.__webglMultisampledFramebuffer=s.createFramebuffer(),G.__webglColorRenderbuffer=[],t.bindFramebuffer(s.FRAMEBUFFER,G.__webglMultisampledFramebuffer);for(let $=0;$<te.length;$++){let J=te[$];G.__webglColorRenderbuffer[$]=s.createRenderbuffer(),s.bindRenderbuffer(s.RENDERBUFFER,G.__webglColorRenderbuffer[$]);let de=r.convert(J.format,J.colorSpace),P=r.convert(J.type),ee=E(J.internalFormat,de,P,J.normalized,J.colorSpace,w.isXRRenderTarget===!0),K=dt(w);s.renderbufferStorageMultisample(s.RENDERBUFFER,K,ee,w.width,w.height),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+$,s.RENDERBUFFER,G.__webglColorRenderbuffer[$])}s.bindRenderbuffer(s.RENDERBUFFER,null),w.depthBuffer&&(G.__webglDepthRenderbuffer=s.createRenderbuffer(),_n(G.__webglDepthRenderbuffer,w,!0)),t.bindFramebuffer(s.FRAMEBUFFER,null)}}if(he){t.bindTexture(s.TEXTURE_CUBE_MAP,se.__webglTexture),Ge(s.TEXTURE_CUBE_MAP,M);for(let $=0;$<6;$++)if(M.mipmaps.length>0)for(let J=0;J<M.mipmaps.length;J++)st(G.__webglFramebuffer[$][J],w,M,s.COLOR_ATTACHMENT0,s.TEXTURE_CUBE_MAP_POSITIVE_X+$,J);else st(G.__webglFramebuffer[$],w,M,s.COLOR_ATTACHMENT0,s.TEXTURE_CUBE_MAP_POSITIVE_X+$,0);A(M)?v(s.TEXTURE_CUBE_MAP):M.mipmaps.length>0&&s.texParameteri(s.TEXTURE_CUBE_MAP,s.TEXTURE_MAX_LEVEL,M.mipmaps.length-1),t.unbindTexture()}else if(me){for(let $=0,J=te.length;$<J;$++){let de=te[$],P=n.get(de),ee=s.TEXTURE_2D;(w.isWebGL3DRenderTarget||w.isWebGLArrayRenderTarget)&&(ee=w.isWebGL3DRenderTarget?s.TEXTURE_3D:s.TEXTURE_2D_ARRAY),t.bindTexture(ee,P.__webglTexture),Ge(ee,de),st(G.__webglFramebuffer,w,de,s.COLOR_ATTACHMENT0+$,ee,0),A(de)&&v(ee)}t.unbindTexture()}else{let $=s.TEXTURE_2D;if((w.isWebGL3DRenderTarget||w.isWebGLArrayRenderTarget)&&($=w.isWebGL3DRenderTarget?s.TEXTURE_3D:s.TEXTURE_2D_ARRAY),t.bindTexture($,se.__webglTexture),Ge($,M),M.mipmaps.length>0)for(let J=0;J<M.mipmaps.length;J++)st(G.__webglFramebuffer[J],w,M,s.COLOR_ATTACHMENT0,$,J);else st(G.__webglFramebuffer,w,M,s.COLOR_ATTACHMENT0,$,0);A(M)?v($):M.mipmaps.length>0&&s.texParameteri($,s.TEXTURE_MAX_LEVEL,M.mipmaps.length-1),t.unbindTexture()}w.depthBuffer&&yn(w)}function z(w){let M=w.textures;for(let G=0,se=M.length;G<se;G++){let te=M[G];if(A(te)&&te.mipmapsAutoUpdate===!0){let he=b(w),me=n.get(te).__webglTexture;t.bindTexture(he,me),v(he),t.unbindTexture()}}}let Mn=[];function ut(w){if(w.samples>0){if(xe(w)===!1){let M=w.textures,G=w.width,se=w.height,te=s.COLOR_BUFFER_BIT,he=w.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,me=n.get(w),$=M.length>1;if($)for(let de=0;de<M.length;de++)t.bindFramebuffer(s.FRAMEBUFFER,me.__webglMultisampledFramebuffer),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+de,s.RENDERBUFFER,null),t.bindFramebuffer(s.FRAMEBUFFER,me.__webglFramebuffer),s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0+de,s.TEXTURE_2D,null,0);t.bindFramebuffer(s.READ_FRAMEBUFFER,me.__webglMultisampledFramebuffer),w.texture.mipmaps.length>0?t.bindFramebuffer(s.DRAW_FRAMEBUFFER,me.__webglFramebuffer[0]):t.bindFramebuffer(s.DRAW_FRAMEBUFFER,me.__webglFramebuffer);for(let de=0;de<M.length;de++){if(w.resolveDepthBuffer&&(w.depthBuffer&&(te|=s.DEPTH_BUFFER_BIT),w.stencilBuffer&&w.resolveStencilBuffer&&(te|=s.STENCIL_BUFFER_BIT)),$){s.framebufferRenderbuffer(s.READ_FRAMEBUFFER,s.COLOR_ATTACHMENT0,s.RENDERBUFFER,me.__webglColorRenderbuffer[de]);let P=n.get(M[de]).__webglTexture;s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0,s.TEXTURE_2D,P,0)}s.blitFramebuffer(0,0,G,se,0,0,G,se,te,s.NEAREST),l===!0&&(Mn.length=0,Mn.push(s.COLOR_ATTACHMENT0+de),w.depthBuffer&&w.storeMultisampledDepthBuffer===!1&&Mn.push(he),s.invalidateFramebuffer(s.READ_FRAMEBUFFER,Mn))}if(t.bindFramebuffer(s.READ_FRAMEBUFFER,null),t.bindFramebuffer(s.DRAW_FRAMEBUFFER,null),$)for(let de=0;de<M.length;de++){t.bindFramebuffer(s.FRAMEBUFFER,me.__webglMultisampledFramebuffer),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+de,s.RENDERBUFFER,me.__webglColorRenderbuffer[de]);let P=n.get(M[de]).__webglTexture;t.bindFramebuffer(s.FRAMEBUFFER,me.__webglFramebuffer),s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0+de,s.TEXTURE_2D,P,0)}t.bindFramebuffer(s.DRAW_FRAMEBUFFER,me.__webglMultisampledFramebuffer)}else if(w.depthBuffer&&w.storeMultisampledDepthBuffer===!1&&l){let M=w.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT;s.invalidateFramebuffer(s.DRAW_FRAMEBUFFER,[M])}}}function dt(w){return Math.min(i.maxSamples,w.samples)}function xe(w){let M=n.get(w);return w.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&M.__useRenderToTexture!==!1}function wt(w){let M=o.render.frame;h.get(w)!==M&&(h.set(w,M),w.update())}function Ne(w,M){let G=w.colorSpace,se=w.format,te=w.type;return w.isCompressedTexture===!0||w.isVideoTexture===!0||G!==jt&&G!==Rn&&(Ze.getTransfer(G)===nt?(se!==wn||te!==rn)&&Ce("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):De("WebGLTextures: Unsupported texture color space:",G)),M}function ze(w){return typeof HTMLImageElement<"u"&&w instanceof HTMLImageElement?(c.width=w.naturalWidth||w.width,c.height=w.naturalHeight||w.height):typeof VideoFrame<"u"&&w instanceof VideoFrame?(c.width=w.displayWidth,c.height=w.displayHeight):(c.width=w.width,c.height=w.height),c}this.allocateTextureUnit=Me,this.resetTextureUnits=j,this.getTextureUnits=Z,this.setTextureUnits=oe,this.setTexture2D=ae,this.setTexture2DArray=ce,this.setTexture3D=ne,this.setTextureCube=ie,this.rebindTextures=vn,this.setupRenderTarget=Sn,this.updateRenderTargetMipmap=z,this.updateMultisampleRenderTarget=ut,this.setupDepthRenderbuffer=yn,this.setupFrameBufferTexture=st,this.useMultisampledRTT=xe,this.dispose=W}function pv(s,e){function t(n,i=Rn){let r,o=Ze.getTransfer(i);if(n===rn)return s.UNSIGNED_BYTE;if(n===Ka)return s.UNSIGNED_SHORT_4_4_4_4;if(n===Za)return s.UNSIGNED_SHORT_5_5_5_1;if(n===ch)return s.UNSIGNED_INT_5_9_9_9_REV;if(n===hh)return s.UNSIGNED_INT_10F_11F_11F_REV;if(n===ah)return s.BYTE;if(n===lh)return s.SHORT;if(n===xr)return s.UNSIGNED_SHORT;if(n===Ya)return s.INT;if(n===Wn)return s.UNSIGNED_INT;if(n===xn)return s.FLOAT;if(n===Xn)return s.HALF_FLOAT;if(n===uh)return s.ALPHA;if(n===dh)return s.RGB;if(n===wn)return s.RGBA;if(n===vi)return s.DEPTH_COMPONENT;if(n===Pi)return s.DEPTH_STENCIL;if(n===$a)return s.RED;if(n===ja)return s.RED_INTEGER;if(n===Ki)return s.RG;if(n===Ja)return s.RG_INTEGER;if(n===Qa)return s.RGBA_INTEGER;if(n===_o||n===yo||n===vo||n===So)if(o===nt)if(r=e.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(n===_o)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===yo)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===vo)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===So)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=e.get("WEBGL_compressed_texture_s3tc"),r!==null){if(n===_o)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===yo)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===vo)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===So)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(n===el||n===tl||n===nl||n===il)if(r=e.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(n===el)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===tl)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===nl)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===il)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(n===sl||n===rl||n===ol||n===al||n===ll||n===Mo||n===cl)if(r=e.get("WEBGL_compressed_texture_etc"),r!==null){if(n===sl||n===rl)return o===nt?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(n===ol)return o===nt?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(n===al)return r.COMPRESSED_R11_EAC;if(n===ll)return r.COMPRESSED_SIGNED_R11_EAC;if(n===Mo)return r.COMPRESSED_RG11_EAC;if(n===cl)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(n===hl||n===ul||n===dl||n===fl||n===pl||n===ml||n===gl||n===xl||n===_l||n===yl||n===vl||n===Sl||n===Ml||n===bl)if(r=e.get("WEBGL_compressed_texture_astc"),r!==null){if(n===hl)return o===nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===ul)return o===nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===dl)return o===nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===fl)return o===nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===pl)return o===nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===ml)return o===nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===gl)return o===nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===xl)return o===nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===_l)return o===nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===yl)return o===nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===vl)return o===nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===Sl)return o===nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===Ml)return o===nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===bl)return o===nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(n===Tl||n===El||n===Al)if(r=e.get("EXT_texture_compression_bptc"),r!==null){if(n===Tl)return o===nt?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===El)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===Al)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(n===wl||n===Rl||n===bo||n===Cl)if(r=e.get("EXT_texture_compression_rgtc"),r!==null){if(n===wl)return r.COMPRESSED_RED_RGTC1_EXT;if(n===Rl)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===bo)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===Cl)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return n===As?s.UNSIGNED_INT_24_8:s[n]!==void 0?s[n]:null}return{convert:t}}var mv=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,gv=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,kh=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let n=new eo(e.texture);(e.depthNear!==t.depthNear||e.depthFar!==t.depthFar)&&(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=n}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,n=new jn({vertexShader:mv,fragmentShader:gv,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new vt(new gs(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},Hh=class extends Gn{constructor(e,t){super();let n=this,i=null,r=1,o=null,a="local-floor",l=1,c=null,h=null,u=null,d=null,f=null,p=null,_=typeof XRWebGLBinding<"u",m=new kh,g={},y=t.getContextAttributes(),A=null,v=null,b=[],E=[],x=new Le,S=null,C=null,R=new Rt;R.viewport=new ot;let L=new Rt;L.viewport=new ot;let D=[R,L],k=new Ba,I=null,W=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(q){let ae=b[q];return ae===void 0&&(ae=new nr,b[q]=ae),ae.getTargetRaySpace()},this.getControllerGrip=function(q){let ae=b[q];return ae===void 0&&(ae=new nr,b[q]=ae),ae.getGripSpace()},this.getHand=function(q){let ae=b[q];return ae===void 0&&(ae=new nr,b[q]=ae),ae.getHandSpace()};function O(q){let ae=E.indexOf(q.inputSource);if(ae===-1)return;let ce=b[ae];ce!==void 0&&(ce.update(q.inputSource,q.frame,c||o),ce.dispatchEvent({type:q.type,data:q.inputSource}))}function U(){i.removeEventListener("select",O),i.removeEventListener("selectstart",O),i.removeEventListener("selectend",O),i.removeEventListener("squeeze",O),i.removeEventListener("squeezestart",O),i.removeEventListener("squeezeend",O),i.removeEventListener("end",U),i.removeEventListener("inputsourceschange",Q);for(let q=0;q<b.length;q++){let ae=E[q];ae!==null&&(E[q]=null,b[q].disconnect(ae))}I=null,W=null,m.reset();for(let q in g)delete g[q];if(e.setRenderTarget(A),f=null,d=null,u=null,i=null,v=null,Me.stop(),n.isPresenting=!1,e.setPixelRatio(S),e.setSize(x.width,x.height,!1),C!==null){let q=C.camera;q.fov=C.fov,q.zoom=C.zoom,q.updateProjectionMatrix(),C=null}n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(q){r=q,n.isPresenting===!0&&Ce("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(q){a=q,n.isPresenting===!0&&Ce("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||o},this.setReferenceSpace=function(q){c=q},this.getBaseLayer=function(){return d!==null?d:f},this.getBinding=function(){return u===null&&_&&(u=new XRWebGLBinding(i,t)),u},this.getFrame=function(){return p},this.getSession=function(){return i},this.setSession=async function(q){if(i=q,i!==null){if(A=e.getRenderTarget(),i.addEventListener("select",O),i.addEventListener("selectstart",O),i.addEventListener("selectend",O),i.addEventListener("squeeze",O),i.addEventListener("squeezestart",O),i.addEventListener("squeezeend",O),i.addEventListener("end",U),i.addEventListener("inputsourceschange",Q),y.xrCompatible!==!0&&await t.makeXRCompatible(),S=e.getPixelRatio(),e.getSize(x),_&&"createProjectionLayer"in XRWebGLBinding.prototype){let ce=null,ne=null,ie=null;y.depth&&(ie=y.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,ce=y.stencil?Pi:vi,ne=y.stencil?As:Wn);let _e={colorFormat:t.RGBA8,depthFormat:ie,scaleFactor:r};u=this.getBinding(),d=u.createProjectionLayer(_e),i.updateRenderState({layers:[d]}),e.setPixelRatio(1),e.setSize(d.textureWidth,d.textureHeight,!1),v=new pn(d.textureWidth,d.textureHeight,{format:wn,type:rn,depthTexture:new bi(d.textureWidth,d.textureHeight,ne,void 0,void 0,void 0,void 0,void 0,void 0,ce),stencilBuffer:y.stencil,colorSpace:e.outputColorSpace,samples:y.antialias?4:0,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}else{let ce={antialias:y.antialias,alpha:!0,depth:y.depth,stencil:y.stencil,framebufferScaleFactor:r};f=new XRWebGLLayer(i,t,ce),i.updateRenderState({baseLayer:f}),e.setPixelRatio(1),e.setSize(f.framebufferWidth,f.framebufferHeight,!1),v=new pn(f.framebufferWidth,f.framebufferHeight,{format:wn,type:rn,colorSpace:e.outputColorSpace,stencilBuffer:y.stencil,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1,storeMultisampledDepthBuffer:f.ignoreDepthValues===!1,storeMultisampledStencilBuffer:f.ignoreDepthValues===!1})}v.isXRRenderTarget=!0,this.setFoveation(l),c=null,o=await i.requestReferenceSpace(a),Me.setContext(i),Me.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(i!==null)return i.environmentBlendMode},this.getDepthTexture=function(){return m.getDepthTexture()};function Q(q){for(let ae=0;ae<q.removed.length;ae++){let ce=q.removed[ae],ne=E.indexOf(ce);ne>=0&&(E[ne]=null,b[ne].disconnect(ce))}for(let ae=0;ae<q.added.length;ae++){let ce=q.added[ae],ne=E.indexOf(ce);if(ne===-1){for(let _e=0;_e<b.length;_e++)if(_e>=E.length){E.push(ce),ne=_e;break}else if(E[_e]===null){E[_e]=ce,ne=_e;break}if(ne===-1)break}let ie=b[ne];ie&&ie.connect(ce)}}function B(q,ae){ae===null?q.matrixWorld.copy(q.matrix):q.matrixWorld.multiplyMatrices(ae.matrixWorld,q.matrix),q.matrixWorldInverse.copy(q.matrixWorld).invert()}this.updateCamera=function(q){if(i===null)return;let ae=q.near,ce=q.far;m.texture!==null&&(m.depthNear>0&&(ae=m.depthNear),m.depthFar>0&&(ce=m.depthFar)),k.near=L.near=R.near=ae,k.far=L.far=R.far=ce,(I!==k.near||W!==k.far)&&(i.updateRenderState({depthNear:k.near,depthFar:k.far}),I=k.near,W=k.far),k.layers.mask=q.layers.mask|6,R.layers.mask=k.layers.mask&-5,L.layers.mask=k.layers.mask&-3;let ne=q.parent,ie=k.cameras;B(k,ne);for(let _e=0;_e<ie.length;_e++)B(ie[_e],ne);k.projectionMatrix.copy(R.projectionMatrix),k.projectionMatrixInverse.copy(R.projectionMatrixInverse),C===null&&q.isPerspectiveCamera&&(C={camera:q,fov:q.fov,zoom:q.zoom}),j(q,k,ne)};function j(q,ae,ce){ce===null?q.matrix.copy(ae.matrixWorld):(q.matrix.copy(ce.matrixWorld),q.matrix.invert(),q.matrix.multiply(ae.matrixWorld)),q.matrix.decompose(q.position,q.quaternion,q.scale),q.updateMatrixWorld(!0),q.projectionMatrix.copy(ae.projectionMatrix),q.projectionMatrixInverse.copy(ae.projectionMatrixInverse),q.isPerspectiveCamera&&(q.fov=fs*2*Math.atan(1/q.projectionMatrix.elements[5]),q.zoom=1)}this.getCamera=function(){return k},this.getFoveation=function(){if(!(d===null&&f===null))return l},this.setFoveation=function(q){l=q,d!==null&&(d.fixedFoveation=q),f!==null&&f.fixedFoveation!==void 0&&(f.fixedFoveation=q)},this.hasDepthSensing=function(){return m.texture!==null},this.getDepthSensingMesh=function(){return m.getMesh(k)},this.getCameraTexture=function(q){return g[q]};let Z=null;function oe(q,ae){if(h=ae.getViewerPose(c||o),p=ae,h!==null){let ce=h.views;f!==null&&(e.setRenderTargetFramebuffer(v,f.framebuffer),e.setRenderTarget(v));let ne=!1;ce.length!==k.cameras.length&&(k.cameras.length=0,ne=!0);for(let be=0;be<ce.length;be++){let Ge=ce[be],Ke=null;if(f!==null)Ke=f.getViewport(Ge);else{let at=u.getViewSubImage(d,Ge);Ke=at.viewport,be===0&&(e.setRenderTargetTextures(v,at.colorTexture,at.depthStencilTexture),e.setRenderTarget(v))}let Be=D[be];Be===void 0&&(Be=new Rt,Be.layers.enable(be),Be.viewport=new ot,D[be]=Be),Be.matrix.fromArray(Ge.transform.matrix),Be.matrix.decompose(Be.position,Be.quaternion,Be.scale),Be.projectionMatrix.fromArray(Ge.projectionMatrix),Be.projectionMatrixInverse.copy(Be.projectionMatrix).invert(),Be.viewport.set(Ke.x,Ke.y,Ke.width,Ke.height),be===0&&(k.matrix.copy(Be.matrix),k.matrix.decompose(k.position,k.quaternion,k.scale)),ne===!0&&k.cameras.push(Be)}let ie=i.enabledFeatures;if(ie&&ie.includes("depth-sensing")&&i.depthUsage=="gpu-optimized"&&_){u=n.getBinding();let be=u.getDepthInformation(ce[0]);be&&be.isValid&&be.texture&&m.init(be,i.renderState)}if(ie&&ie.includes("camera-access")&&_){e.state.unbindTexture(),u=n.getBinding();for(let be=0;be<ce.length;be++){let Ge=ce[be].camera;if(Ge){let Ke=g[Ge];Ke||(Ke=new eo,g[Ge]=Ke);let Be=u.getCameraImage(Ge);Ke.sourceTexture=Be}}}}for(let ce=0;ce<b.length;ce++){let ne=E[ce],ie=b[ce];ne!==null&&ie!==void 0&&ie.update(ne,ae,c||o)}Z&&Z(q,ae),ae.detectedPlanes&&n.dispatchEvent({type:"planesdetected",data:ae}),p=null}let Me=new lp;Me.setAnimationLoop(oe),this.setAnimationLoop=function(q){Z=q},this.dispose=function(){}}},xv=new Oe,_p=new Ue;_p.set(-1,0,0,0,1,0,0,0,1);function _v(s,e){function t(m,g){m.matrixAutoUpdate===!0&&m.updateMatrix(),g.value.copy(m.matrix)}function n(m,g){g.color.getRGB(m.fogColor.value,bh(s)),g.isFog?(m.fogNear.value=g.near,m.fogFar.value=g.far):g.isFogExp2&&(m.fogDensity.value=g.density)}function i(m,g,y,A,v){g.isNodeMaterial?g.uniformsNeedUpdate=!1:g.isMeshBasicMaterial?r(m,g):g.isMeshLambertMaterial?(r(m,g),g.envMap&&(m.envMapIntensity.value=g.envMapIntensity)):g.isMeshToonMaterial?(r(m,g),u(m,g)):g.isMeshPhongMaterial?(r(m,g),h(m,g),g.envMap&&(m.envMapIntensity.value=g.envMapIntensity)):g.isMeshStandardMaterial?(r(m,g),d(m,g),g.isMeshPhysicalMaterial&&f(m,g,v)):g.isMeshMatcapMaterial?(r(m,g),p(m,g)):g.isMeshDepthMaterial?r(m,g):g.isMeshDistanceMaterial?(r(m,g),_(m,g)):g.isMeshNormalMaterial?r(m,g):g.isLineBasicMaterial?(o(m,g),g.isLineDashedMaterial&&a(m,g)):g.isPointsMaterial?l(m,g,y,A):g.isSpriteMaterial?c(m,g):g.isShadowMaterial?(m.color.value.copy(g.color),m.opacity.value=g.opacity):g.isShaderMaterial&&(g.uniformsNeedUpdate=!1)}function r(m,g){m.opacity.value=g.opacity,g.color&&m.diffuse.value.copy(g.color),g.emissive&&m.emissive.value.copy(g.emissive).multiplyScalar(g.emissiveIntensity),g.map&&(m.map.value=g.map,t(g.map,m.mapTransform)),g.alphaMap&&(m.alphaMap.value=g.alphaMap,t(g.alphaMap,m.alphaMapTransform)),g.bumpMap&&(m.bumpMap.value=g.bumpMap,t(g.bumpMap,m.bumpMapTransform),m.bumpScale.value=g.bumpScale,g.side===Qt&&(m.bumpScale.value*=-1)),g.normalMap&&(m.normalMap.value=g.normalMap,t(g.normalMap,m.normalMapTransform),m.normalScale.value.copy(g.normalScale),g.side===Qt&&m.normalScale.value.negate()),g.displacementMap&&(m.displacementMap.value=g.displacementMap,t(g.displacementMap,m.displacementMapTransform),m.displacementScale.value=g.displacementScale,m.displacementBias.value=g.displacementBias),g.emissiveMap&&(m.emissiveMap.value=g.emissiveMap,t(g.emissiveMap,m.emissiveMapTransform)),g.specularMap&&(m.specularMap.value=g.specularMap,t(g.specularMap,m.specularMapTransform)),g.alphaTest>0&&(m.alphaTest.value=g.alphaTest);let y=e.get(g),A=y.envMap,v=y.envMapRotation;A&&(m.envMap.value=A,m.envMapRotation.value.setFromMatrix4(xv.makeRotationFromEuler(v)).transpose(),A.isCubeTexture&&A.isRenderTargetTexture===!1&&m.envMapRotation.value.premultiply(_p),m.reflectivity.value=g.reflectivity,m.ior.value=g.ior,m.refractionRatio.value=g.refractionRatio),g.lightMap&&(m.lightMap.value=g.lightMap,m.lightMapIntensity.value=g.lightMapIntensity,t(g.lightMap,m.lightMapTransform)),g.aoMap&&(m.aoMap.value=g.aoMap,m.aoMapIntensity.value=g.aoMapIntensity,t(g.aoMap,m.aoMapTransform))}function o(m,g){m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,g.map&&(m.map.value=g.map,t(g.map,m.mapTransform))}function a(m,g){m.dashSize.value=g.dashSize,m.totalSize.value=g.dashSize+g.gapSize,m.scale.value=g.scale}function l(m,g,y,A){m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,m.size.value=g.size*y,m.scale.value=A*.5,g.map&&(m.map.value=g.map,t(g.map,m.uvTransform)),g.alphaMap&&(m.alphaMap.value=g.alphaMap,t(g.alphaMap,m.alphaMapTransform)),g.alphaTest>0&&(m.alphaTest.value=g.alphaTest)}function c(m,g){m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,m.rotation.value=g.rotation,g.map&&(m.map.value=g.map,t(g.map,m.mapTransform)),g.alphaMap&&(m.alphaMap.value=g.alphaMap,t(g.alphaMap,m.alphaMapTransform)),g.alphaTest>0&&(m.alphaTest.value=g.alphaTest)}function h(m,g){m.specular.value.copy(g.specular),m.shininess.value=Math.max(g.shininess,1e-4)}function u(m,g){g.gradientMap&&(m.gradientMap.value=g.gradientMap)}function d(m,g){m.metalness.value=g.metalness,g.metalnessMap&&(m.metalnessMap.value=g.metalnessMap,t(g.metalnessMap,m.metalnessMapTransform)),m.roughness.value=g.roughness,g.roughnessMap&&(m.roughnessMap.value=g.roughnessMap,t(g.roughnessMap,m.roughnessMapTransform)),g.envMap&&(m.envMapIntensity.value=g.envMapIntensity)}function f(m,g,y){m.ior.value=g.ior,g.diffuseRoughness>0&&(m.diffuseRoughness.value=g.diffuseRoughness,g.diffuseRoughnessMap&&(m.diffuseRoughnessMap.value=g.diffuseRoughnessMap,t(g.diffuseRoughnessMap,m.diffuseRoughnessMapTransform))),g.sheen>0&&(m.sheenColor.value.copy(g.sheenColor).multiplyScalar(g.sheen),m.sheenRoughness.value=g.sheenRoughness,g.sheenColorMap&&(m.sheenColorMap.value=g.sheenColorMap,t(g.sheenColorMap,m.sheenColorMapTransform)),g.sheenRoughnessMap&&(m.sheenRoughnessMap.value=g.sheenRoughnessMap,t(g.sheenRoughnessMap,m.sheenRoughnessMapTransform))),g.clearcoat>0&&(m.clearcoat.value=g.clearcoat,m.clearcoatRoughness.value=g.clearcoatRoughness,g.clearcoatMap&&(m.clearcoatMap.value=g.clearcoatMap,t(g.clearcoatMap,m.clearcoatMapTransform)),g.clearcoatRoughnessMap&&(m.clearcoatRoughnessMap.value=g.clearcoatRoughnessMap,t(g.clearcoatRoughnessMap,m.clearcoatRoughnessMapTransform)),g.clearcoatNormalMap&&(m.clearcoatNormalMap.value=g.clearcoatNormalMap,t(g.clearcoatNormalMap,m.clearcoatNormalMapTransform),m.clearcoatNormalScale.value.copy(g.clearcoatNormalScale),g.side===Qt&&m.clearcoatNormalScale.value.negate())),g.dispersion>0&&(m.dispersion.value=g.dispersion),g.retroreflectivity>0&&(m.retroreflectivity.value=g.retroreflectivity),g.iridescence>0&&(m.iridescence.value=g.iridescence,m.iridescenceIOR.value=g.iridescenceIOR,m.iridescenceThicknessMinimum.value=g.iridescenceThicknessMinimum,m.iridescenceThicknessMaximum.value=g.iridescenceThicknessMaximum,g.iridescenceMap&&(m.iridescenceMap.value=g.iridescenceMap,t(g.iridescenceMap,m.iridescenceMapTransform)),g.iridescenceThicknessMap&&(m.iridescenceThicknessMap.value=g.iridescenceThicknessMap,t(g.iridescenceThicknessMap,m.iridescenceThicknessMapTransform))),g.transmission>0&&(m.transmission.value=g.transmission,m.transmissionSamplerMap.value=y.texture,m.transmissionSamplerSize.value.set(y.width,y.height),g.transmissionMap&&(m.transmissionMap.value=g.transmissionMap,t(g.transmissionMap,m.transmissionMapTransform)),m.thickness.value=g.thickness,g.thicknessMap&&(m.thicknessMap.value=g.thicknessMap,t(g.thicknessMap,m.thicknessMapTransform)),m.attenuationDistance.value=g.attenuationDistance,m.attenuationColor.value.copy(g.attenuationColor)),g.anisotropy>0&&(m.anisotropyVector.value.set(g.anisotropy*Math.cos(g.anisotropyRotation),g.anisotropy*Math.sin(g.anisotropyRotation)),g.anisotropyMap&&(m.anisotropyMap.value=g.anisotropyMap,t(g.anisotropyMap,m.anisotropyMapTransform))),m.specularIntensity.value=g.specularIntensity,m.specularColor.value.copy(g.specularColor),g.specularColorMap&&(m.specularColorMap.value=g.specularColorMap,t(g.specularColorMap,m.specularColorMapTransform)),g.specularIntensityMap&&(m.specularIntensityMap.value=g.specularIntensityMap,t(g.specularIntensityMap,m.specularIntensityMapTransform))}function p(m,g){g.matcap&&(m.matcap.value=g.matcap)}function _(m,g){let y=e.get(g).light;m.referencePosition.value.setFromMatrixPosition(y.matrixWorld),m.nearDistance.value=y.shadow.camera.near,m.farDistance.value=y.shadow.camera.far}return{refreshFogUniforms:n,refreshMaterialUniforms:i}}function yv(s,e,t,n){let i={},r={};function o(y,A){let v=A.program;n.uniformBlockBinding(y,v,i[y.id])}function a(y,A){let v=i[y.id];v===void 0&&(p(y),v=l(y),i[y.id]=v,y.addEventListener("dispose",m));let b=A.program;n.updateUBOMapping(y,b);let E=e.render.frame;r[y.id]!==E&&(c(y),r[y.id]=E)}function l(y){let A=s.createBuffer(),v=y.__size,b=y.usage;return s.bindBuffer(s.UNIFORM_BUFFER,A),s.bufferData(s.UNIFORM_BUFFER,v,b),s.bindBuffer(s.UNIFORM_BUFFER,null),A}function c(y){let A=i[y.id],v=y.uniforms,b=y.__cache;s.bindBuffer(s.UNIFORM_BUFFER,A);for(let E=0,x=v.length;E<x;E++){let S=v[E];if(Array.isArray(S))for(let C=0,R=S.length;C<R;C++)h(S[C],E,C,b);else h(S,E,0,b)}s.bindBuffer(s.UNIFORM_BUFFER,null)}function h(y,A,v,b){if(d(y,A,v,b)===!0){let E=y.__offset,x=y.value;if(Array.isArray(x)){let S=0;for(let C=0;C<x.length;C++){let R=x[C],L=_(R,!0);u(R,y.__data,S),S+=L.storage/Float32Array.BYTES_PER_ELEMENT}}else u(x,y.__data,0);s.bufferSubData(s.UNIFORM_BUFFER,E,y.__data)}}function u(y,A,v){typeof y=="number"||typeof y=="boolean"?A[v]=y:y.isMatrix3?(A[v]=y.elements[0],A[v+1]=y.elements[1],A[v+2]=y.elements[2],A[v+3]=0,A[v+4]=y.elements[3],A[v+5]=y.elements[4],A[v+6]=y.elements[5],A[v+7]=0,A[v+8]=y.elements[6],A[v+9]=y.elements[7],A[v+10]=y.elements[8],A[v+11]=0):ArrayBuffer.isView(y)?A.set(y.subarray(0,A.length-v),v):y.toArray(A,v)}function d(y,A,v,b){let E=y.value,x=A+"_"+v;if(Array.isArray(E)){b[x]===void 0&&(b[x]=[]);let S=b[x],C=!1;for(let R=0;R<E.length;R++)f(E[R],S,R)===!0&&(C=!0);return C}return f(E,b,x)}function f(y,A,v){if(A[v]===void 0)return typeof y=="number"||typeof y=="boolean"?A[v]=y:ArrayBuffer.isView(y)?A[v]=y.slice():A[v]=y.clone(),!0;{let b=A[v];if(typeof y=="number"||typeof y=="boolean"){if(b!==y)return A[v]=y,!0}else{if(ArrayBuffer.isView(y))return!0;if(b.equals(y)===!1)return b.copy(y),!0}}return!1}function p(y){let A=y.uniforms,v=0,b=16;for(let x=0,S=A.length;x<S;x++){let C=Array.isArray(A[x])?A[x]:[A[x]];for(let R=0,L=C.length;R<L;R++){let D=C[R],k=Array.isArray(D.value)?D.value:[D.value],I=Array.isArray(A[x])||Array.isArray(D.value),W=v;for(let U=0,Q=k.length;U<Q;U++){let B=k[U],j=_(B,I),Z=v%b,oe=Z%j.boundary,Me=Z+oe;v+=oe,Me!==0&&b-Me<j.storage&&(v+=b-Me),U===0&&(W=v),v+=j.storage}let O=D.type==="int"?Int32Array:D.type==="uint"?Uint32Array:Float32Array;D.__data=new O((v-W)/Float32Array.BYTES_PER_ELEMENT),D.__offset=W}}let E=v%b;return E>0&&(v+=b-E),y.__size=v,y.__cache={},this}function _(y,A){let v={boundary:0,storage:0};return typeof y=="number"||typeof y=="boolean"?(v.boundary=4,v.storage=4):y.isVector2?(v.boundary=8,v.storage=8):y.isVector3||y.isColor?(v.boundary=16,v.storage=12):y.isVector4?(v.boundary=16,v.storage=16):y.isMatrix3?(v.boundary=16,v.storage=48):y.isMatrix4?(v.boundary=16,v.storage=64):y.isTexture?Ce("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(y)?(v.boundary=16,v.storage=y.byteLength):Ce("WebGLRenderer: Unsupported uniform value type.",y),A===!0&&(v.boundary=16,v.storage=Math.ceil(v.storage/16)*16),v}function m(y){let A=y.target;A.removeEventListener("dispose",m),s.deleteBuffer(i[A.id]),delete i[A.id],delete r[A.id]}function g(){for(let y in i)s.deleteBuffer(i[y]);i={},r={}}return{bind:o,update:a,dispose:g}}var vv=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),ri=null;function Sv(){return ri===null&&(ri=new or(vv,16,16,Ki,Xn),ri.name="DFG_LUT",ri.minFilter=It,ri.magFilter=It,ri.wrapS=Tn,ri.wrapT=Tn,ri.generateMipmaps=!1,ri.needsUpdate=!0),ri}var Fl=class{constructor(e={}){let{canvas:t=Nf(),context:n=null,depth:i=!0,stencil:r=!1,alpha:o=!1,antialias:a=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:u=!1,reversedDepthBuffer:d=!1,outputBufferType:f=rn}=e;this.isWebGLRenderer=!0;let p;if(n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");p=n.getContextAttributes().alpha}else p=o;let _=f,m=new Set([Qa,Ja,ja]),g=new Set([rn,Wn,xr,As,Ka,Za]),y=new Uint32Array(4),A=new Int32Array(4),v={textures:[],min:[],max:[],resolution:[]},b=null,E=null,x=[],S=[],C=null;this.domElement=t,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=ii,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let R=this,L=!1,D=null,k=null,I=null,W=null;this._outputColorSpace=ft;let O=0,U=0,Q=null,B=-1,j=null,Z=new ot,oe=new ot,Me=null,q=new Ee(0),ae=0,ce=t.width,ne=t.height,ie=1,_e=null,He=null,be=new ot(0,0,ce,ne),Ge=new ot(0,0,ce,ne),Ke=!1,Be=new Wi,at=new wa,Fe=!1,Xe=!1,st=new Oe,_n=new F,Ut=new ot,yn={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},vn=!1;function Sn(){return Q===null?ie:1}let z=n;function Mn(T,N){return t.getContext(T,N)}let ut,dt,xe,wt,Ne,ze,w,M,G,se,te,he,me,$,J,de,P,ee,K,fe,le,ue,Ie;try{let T={alpha:!0,depth:i,stencil:r,antialias:a,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:u};if("setAttribute"in t&&t.setAttribute("data-engine",`three.js r${"187"}`),t.addEventListener("webglcontextlost",Pe,!1),t.addEventListener("webglcontextrestored",Ve,!1),t.addEventListener("webglcontextcreationerror",ye,!1),z===null){let N="webgl2";if(z=Mn(N,T),z===null)throw Mn(N)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}qe()}catch(T){throw t.removeEventListener("webglcontextlost",Pe,!1),t.removeEventListener("webglcontextrestored",Ve,!1),t.removeEventListener("webglcontextcreationerror",ye,!1),De("WebGLRenderer: "+T.message),T}function qe(){ut=new L_(z),ut.init(),le=new pv(z,ut),dt=new S_(z,ut,e,le),xe=new dv(z,ut),dt.reversedDepthBuffer&&d&&xe.buffers.depth.setReversed(!0),k=z.createFramebuffer(),I=z.createFramebuffer(),W=z.createFramebuffer(),wt=new O_(z),Ne=new Jy,ze=new fv(z,ut,xe,Ne,dt,le,wt),w=new P_(R),M=new Fg(z),ue=new y_(z,M),G=new N_(z,M,wt,ue),se=new F_(z,G,M,ue,wt),ee=new U_(z,dt,ze),J=new M_(Ne),te=new jy(R,w,ut,dt,ue,J),he=new _v(R,Ne),me=new ev,$=new ov(ut),P=new __(R,w,xe,se,p,l),de=new uv(R,se,dt),Ie=new yv(z,wt,dt,xe),K=new v_(z,ut,wt),fe=new D_(z,ut,wt),wt.programs=te.programs,R.capabilities=dt,R.extensions=ut,R.properties=Ne,R.renderLists=me,R.shadowMap=de,R.state=xe,R.info=wt}_!==rn&&(C=new B_(_,t.width,t.height,a,i,r));let re=new Hh(R,z);this.xr=re,this.getContext=function(){return z},this.getContextAttributes=function(){return z.getContextAttributes()},this.forceContextLoss=function(){let T=ut.get("WEBGL_lose_context");T&&T.loseContext()},this.forceContextRestore=function(){let T=ut.get("WEBGL_lose_context");T&&T.restoreContext()},this.getPixelRatio=function(){return ie},this.setPixelRatio=function(T){T!==void 0&&(ie=T,this.setSize(ce,ne,!1))},this.getSize=function(T){return T.set(ce,ne)},this.setSize=function(T,N,X=!0){if(re.isPresenting){Ce("WebGLRenderer: Can't change size while VR device is presenting.");return}ce=T,ne=N,t.width=Math.floor(T*ie),t.height=Math.floor(N*ie),X===!0&&(t.style.width=T+"px",t.style.height=N+"px"),C!==null&&C.setSize(t.width,t.height),this.setViewport(0,0,T,N)},this.getDrawingBufferSize=function(T){return T.set(ce*ie,ne*ie).floor()},this.setDrawingBufferSize=function(T,N,X){ce=T,ne=N,ie=X,t.width=Math.floor(T*X),t.height=Math.floor(N*X),this.setViewport(0,0,T,N)},this.setEffects=function(T){if(_===rn){De("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(T){for(let N=0;N<T.length;N++)if(T[N].isOutputPass===!0){Ce("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}C.setEffects(T||[])},this.getCurrentViewport=function(T){return T.copy(Z)},this.getViewport=function(T){return T.copy(be)},this.setViewport=function(T,N,X,H){T.isVector4?be.set(T.x,T.y,T.z,T.w):be.set(T,N,X,H),xe.viewport(Z.copy(be).multiplyScalar(Sn()).round())},this.getScissor=function(T){return T.copy(Ge)},this.setScissor=function(T,N,X,H){T.isVector4?Ge.set(T.x,T.y,T.z,T.w):Ge.set(T,N,X,H),xe.scissor(oe.copy(Ge).multiplyScalar(Sn()).round())},this.getScissorTest=function(){return Ke},this.setScissorTest=function(T){xe.setScissorTest(Ke=T)},this.setOpaqueSort=function(T){_e=T},this.setTransparentSort=function(T){He=T},this.getClearColor=function(T){return T.copy(P.getClearColor())},this.setClearColor=function(){P.setClearColor(...arguments)},this.getClearAlpha=function(){return P.getClearAlpha()},this.setClearAlpha=function(){P.setClearAlpha(...arguments)},this.clear=function(T=!0,N=!0,X=!0){let H=0;if(T){let V=!1;if(Q!==null){let ge=Q.texture.format;V=m.has(ge)}if(V){let ge=Q.texture.type,Te=g.has(ge),pe=P.getClearColor(),Se=P.getClearAlpha(),Re=pe.r,ke=pe.g,Je=pe.b;Te?(y[0]=Re,y[1]=ke,y[2]=Je,y[3]=Se,z.clearBufferuiv(z.COLOR,0,y)):(A[0]=Re,A[1]=ke,A[2]=Je,A[3]=Se,z.clearBufferiv(z.COLOR,0,A))}else H|=z.COLOR_BUFFER_BIT}N&&(H|=z.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),X&&(H|=z.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),H!==0&&z.clear(H)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(T){T.setRenderer(this),D=T},this.dispose=function(){t.removeEventListener("webglcontextlost",Pe,!1),t.removeEventListener("webglcontextrestored",Ve,!1),t.removeEventListener("webglcontextcreationerror",ye,!1),P.dispose(),me.dispose(),$.dispose(),ze.dispose(),Ne.dispose(),w.dispose(),se.dispose(),G.dispose(),ue.dispose(),Ie.dispose(),te.dispose(),re.dispose(),re.removeEventListener("sessionstart",td),re.removeEventListener("sessionend",nd),ts.stop()};function Pe(T){T.preventDefault(),Hr("WebGLRenderer: Context Lost."),L=!0}function Ve(){Hr("WebGLRenderer: Context Restored."),L=!1;let T=wt.autoReset,N=de.enabled,X=de.autoUpdate,H=de.needsUpdate,V=de.type;qe(),wt.autoReset=T,de.enabled=N,de.autoUpdate=X,de.needsUpdate=H,de.type=V}function ye(T){De("WebGLRenderer: A WebGL context could not be created. Reason: ",T.statusMessage)}function rt(T){let N=T.target;N.removeEventListener("dispose",rt),Ft(N)}function Ft(T){Oi(T),Ne.remove(T)}function Oi(T){let N=Ne.get(T).programs;N!==void 0&&(N.forEach(function(X){te.releaseProgram(X)}),T.isShaderMaterial&&te.releaseShaderCache(T))}this.renderBufferDirect=function(T,N,X,H,V,ge){N===null&&(N=yn);let Te=V.isMesh&&V.matrixWorld.determinantAffine()<0,pe=Cm(T,N,X,H,V);xe.setMaterial(H,Te);let Se=X.index,Re=1;if(H.wireframe===!0){if(Se=G.getWireframeAttribute(X),Se===void 0)return;Re=2}let ke=X.drawRange,Je=X.attributes.position,Ae=ke.start*Re,Qe=(ke.start+ke.count)*Re;ge!==null&&(Ae=Math.max(Ae,ge.start*Re),Qe=Math.min(Qe,(ge.start+ge.count)*Re)),Se!==null?(Ae=Math.max(Ae,0),Qe=Math.min(Qe,Se.count)):Je!=null&&(Ae=Math.max(Ae,0),Qe=Math.min(Qe,Je.count));let Tt=Qe-Ae;if(Tt<0||Tt===1/0)return;ue.setup(V,H,pe,X,Se);let ht,ct=K;if(Se!==null&&(ht=M.get(Se),ct=fe,ct.setIndex(ht)),V.isMesh)H.wireframe===!0?(xe.setLineWidth(H.wireframeLinewidth*Sn()),ct.setMode(z.LINES)):ct.setMode(z.TRIANGLES);else if(V.isLine){let Vt=H.linewidth;Vt===void 0&&(Vt=1),xe.setLineWidth(Vt*Sn()),V.isLineSegments?ct.setMode(z.LINES):V.isLineLoop?ct.setMode(z.LINE_LOOP):ct.setMode(z.LINE_STRIP)}else V.isPoints?ct.setMode(z.POINTS):V.isSprite&&ct.setMode(z.TRIANGLES);if(V.isBatchedMesh)if(ut.get("WEBGL_multi_draw"))ct.renderMultiDraw(V._multiDrawStarts,V._multiDrawCounts,V._multiDrawCount);else{let Vt=V._multiDrawStarts,we=V._multiDrawCounts,Zt=V._multiDrawCount,tt=Se?M.get(Se).bytesPerElement:1,ns=Ne.get(H).currentProgram.getUniforms();for(let Wt=0;Wt<Zt;Wt++)ns.setValue(z,"_gl_DrawID",Wt),ct.render(Vt[Wt]/tt,we[Wt])}else if(V.isInstancedMesh)ct.renderInstances(Ae,Tt,V.count);else if(X.isInstancedBufferGeometry){let Vt=X._maxInstanceCount!==void 0?X._maxInstanceCount:1/0,we=Math.min(X.instanceCount,Vt);ct.renderInstances(Ae,Tt,we)}else ct.render(Ae,Tt)};function ed(T,N,X,H){D!==null&&T.isNodeMaterial&&D.setObject(H,T),Fe===!0&&J.setState(T,X,!1),T.transparent===!0&&T.side===sn&&T.forceSinglePass===!1?(T.side=Qt,T.needsUpdate=!0,Rr(T,N,H),T.side=ni,T.needsUpdate=!0,Rr(T,N,H),T.side=sn):Rr(T,N,H)}this.compile=function(T,N,X=null){X===null&&(X=T),D!==null&&D.renderStart(T,N,X),E=$.get(X),E.init(N),S.push(E),X.traverseVisible(function(V){V.isLight&&V.layers.test(N.layers)&&(E.pushLight(V),V.castShadow&&E.pushShadow(V))}),T!==X&&T.traverseVisible(function(V){V.isLight&&V.layers.test(N.layers)&&(E.pushLight(V),V.castShadow&&E.pushShadow(V))}),E.setupLights(),D!==null&&D.updateLights(E.state.lightsArray),Xe=this.localClippingEnabled,Fe=J.init(this.clippingPlanes,Xe),Fe===!0&&J.setGlobalState(this.clippingPlanes,N),D!==null&&de.render(E.state.shadowsArray,X,N);let H=new Set;return T.traverse(function(V){if(!(V.isMesh||V.isPoints||V.isLine||V.isSprite))return;let ge=V.material;if(ge)if(Array.isArray(ge))for(let Te=0;Te<ge.length;Te++){let pe=ge[Te];ed(pe,X,N,V),H.add(pe)}else ed(ge,X,N,V),H.add(ge)}),E=S.pop(),D!==null&&D.renderEnd(),H},this.compileAsync=function(T,N,X=null){let H=this.compile(T,N,X);return new Promise(V=>{function ge(){if(H.forEach(function(Te){let Se=Ne.get(Te).currentProgram;(Se===void 0||Se.isReady())&&H.delete(Te)}),H.size===0){V(T);return}setTimeout(ge,10)}ut.get("KHR_parallel_shader_compile")!==null?ge():setTimeout(ge,10)})};let uc=null;function wm(T){uc&&uc(T)}function td(){ts.stop()}function nd(){ts.start()}let ts=new lp;ts.setAnimationLoop(wm),typeof self<"u"&&ts.setContext(self),this.setAnimationLoop=function(T){uc=T,re.setAnimationLoop(T),T===null?ts.stop():ts.start()},re.addEventListener("sessionstart",td),re.addEventListener("sessionend",nd),this.render=function(T,N){if(N!==void 0&&N.isCamera!==!0){De("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(L===!0)return;D!==null&&D.renderStart(T,N);let X=re.enabled===!0&&re.isPresenting===!0,H=C!==null&&(Q===null||X)&&C.begin(R,Q);if(T.matrixWorldAutoUpdate===!0&&T.updateMatrixWorld(),N.parent===null&&N.matrixWorldAutoUpdate===!0&&N.updateMatrixWorld(),re.enabled===!0&&re.isPresenting===!0&&(C===null||C.isCompositing()===!1)&&(re.cameraAutoUpdate===!0&&re.updateCamera(N),N=re.getCamera()),T.isScene===!0&&T.onBeforeRender(R,T,N,Q),E=$.get(T,S.length),E.init(N),E.state.textureUnits=ze.getTextureUnits(),S.push(E),st.multiplyMatrices(N.projectionMatrix,N.matrixWorldInverse),N.isArrayCamera?at.setFromArrayCamera(N):Be.setFromProjectionMatrix(st,En,N.reversedDepth),Xe=this.localClippingEnabled,Fe=J.init(this.clippingPlanes,Xe),b=me.get(T,x.length),b.init(),x.push(b),this.info.render.frame++,re.enabled===!0&&re.isPresenting===!0){let Te=R.xr.getDepthSensingMesh();Te!==null&&dc(Te,N,-1/0,R.sortObjects)}dc(T,N,0,R.sortObjects),b.finish(),D!==null&&D.updateLights(E.state.lightsArray),R.sortObjects===!0&&b.sort(_e,He),vn=re.enabled===!1||re.isPresenting===!1||re.hasDepthSensing()===!1,vn&&P.addToRenderList(b,T),this.info.autoReset===!0&&this.info.reset(),Fe===!0&&J.beginShadows();let V=E.state.shadowsArray;if(de.render(V,T,N),Fe===!0&&J.endShadows(),(H&&C.hasRenderPass())===!1){let Te=b.opaque,pe=b.transmissive;if(E.setupLights(),N.isArrayCamera){let Se=N.cameras;if(pe.length>0)for(let Re=0,ke=Se.length;Re<ke;Re++){let Je=Se[Re];sd(Te,pe,T,Je)}vn&&P.render(T);for(let Re=0,ke=Se.length;Re<ke;Re++){let Je=Se[Re];id(b,T,Je,Je.viewport)}}else pe.length>0&&sd(Te,pe,T,N),vn&&P.render(T),id(b,T,N)}Q!==null&&U===0&&(ze.updateMultisampleRenderTarget(Q),ze.updateRenderTargetMipmap(Q)),H&&C.end(R),T.isScene===!0&&T.onAfterRender(R,T,N),ue.resetDefaultState(),B=-1,j=null,S.pop(),S.length>0?(E=S[S.length-1],ze.setTextureUnits(E.state.textureUnits),Fe===!0&&J.setGlobalState(R.clippingPlanes,E.state.camera)):E=null,x.pop(),x.length>0?b=x[x.length-1]:b=null,D!==null&&D.renderEnd()};function dc(T,N,X,H){if(T.visible===!1)return;if(T.layers.test(N.layers)){if(T.isGroup)X=T.renderOrder;else if(T.isLOD)T.autoUpdate===!0&&T.update(N);else if(T.isLight)E.pushLight(T),T.castShadow&&E.pushShadow(T);else if(T.isSprite){let Te=N.isArrayCamera?at:Be;if(!T.frustumCulled||T.intersectsFrustum(Te)){H&&Ut.setFromMatrixPosition(T.matrixWorld).applyMatrix4(st);let pe=se.update(T),Se=T.material;Se.visible&&b.push(T,pe,Se,X,Ut.z,null,N)}}else if(T.isMesh||T.isLine||T.isPoints){let Te=N.isArrayCamera?at:Be;if(!T.frustumCulled||T.intersectsFrustum(Te)){let pe=se.update(T),Se=T.material;if(H&&(T.boundingSphere!==void 0?(T.boundingSphere===null&&T.computeBoundingSphere(),Ut.copy(T.boundingSphere.center)):(pe.boundingSphere===null&&pe.computeBoundingSphere(),Ut.copy(pe.boundingSphere.center)),Ut.applyMatrix4(T.matrixWorld).applyMatrix4(st)),Array.isArray(Se)){let Re=pe.groups;for(let ke=0,Je=Re.length;ke<Je;ke++){let Ae=Re[ke],Qe=Se[Ae.materialIndex];Qe&&Qe.visible&&b.push(T,pe,Qe,X,Ut.z,Ae,N)}}else Se.visible&&b.push(T,pe,Se,X,Ut.z,null,N)}}}let ge=T.children;for(let Te=0,pe=ge.length;Te<pe;Te++)dc(ge[Te],N,X,H)}function id(T,N,X,H){let{opaque:V,transmissive:ge,transparent:Te}=T;E.setupLightsView(X),Fe===!0&&J.setGlobalState(R.clippingPlanes,X),H&&xe.viewport(Z.copy(H)),V.length>0&&Bo(V,N,X),ge.length>0&&Bo(ge,N,X),Te.length>0&&Bo(Te,N,X),xe.buffers.depth.setTest(!0),xe.buffers.depth.setMask(!0),xe.buffers.color.setMask(!0),xe.setPolygonOffset(!1)}function sd(T,N,X,H){if((X.isScene===!0?X.overrideMaterial:null)!==null)return;if(E.state.transmissionRenderTarget[H.id]===void 0){let Ae=ut.has("EXT_color_buffer_half_float")||ut.has("EXT_color_buffer_float");E.state.transmissionRenderTarget[H.id]=new pn(1,1,{generateMipmaps:!0,type:Ae?Xn:rn,minFilter:An,samples:Math.max(4,dt.samples),stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:Ze.workingColorSpace})}let ge=E.state.transmissionRenderTarget[H.id],Te=H.viewport||Z;ge.setSize(Te.z*R.transmissionResolutionScale,Te.w*R.transmissionResolutionScale);let pe=R.getRenderTarget(),Se=R.getActiveCubeFace(),Re=R.getActiveMipmapLevel();R.setRenderTarget(ge),R.getClearColor(q),ae=R.getClearAlpha(),ae<1&&R.setClearColor(16777215,.5),R.clear(),vn&&P.render(X);let ke=R.toneMapping;R.toneMapping=ii;let Je=H.viewport;if(H.viewport!==void 0&&(H.viewport=void 0),E.setupLightsView(H),Fe===!0&&J.setGlobalState(R.clippingPlanes,H),Bo(T,X,H),ze.updateMultisampleRenderTarget(ge),ze.updateRenderTargetMipmap(ge),ut.has("WEBGL_multisampled_render_to_texture")===!1){let Ae=!1;for(let Qe=0,Tt=N.length;Qe<Tt;Qe++){let ht=N[Qe],{object:ct,geometry:Vt,material:we,group:Zt}=ht;if(we.side===sn&&ct.layers.test(H.layers)){let tt=we.side;we.side=Qt,we.needsUpdate=!0,rd(ct,X,H,Vt,we,Zt),we.side=tt,we.needsUpdate=!0,Ae=!0}}Ae===!0&&(ze.updateMultisampleRenderTarget(ge),ze.updateRenderTargetMipmap(ge))}R.setRenderTarget(pe,Se,Re),R.setClearColor(q,ae),Je!==void 0&&(H.viewport=Je),R.toneMapping=ke}function Bo(T,N,X){let H=N.isScene===!0?N.overrideMaterial:null;for(let V=0,ge=T.length;V<ge;V++){let Te=T[V],{object:pe,geometry:Se,group:Re}=Te,ke=Te.material;ke.allowOverride===!0&&H!==null&&(ke=H),pe.layers.test(X.layers)&&rd(pe,N,X,Se,ke,Re)}}function rd(T,N,X,H,V,ge){D!==null&&V.isNodeMaterial&&D.setObject(T,V),T.onBeforeRender(R,N,X,H,V,ge),T.modelViewMatrix.multiplyMatrices(X.matrixWorldInverse,T.matrixWorld),T.normalMatrix.getNormalMatrix(T.modelViewMatrix),V.onBeforeRender(R,N,X,H,T,ge),V.transparent===!0&&V.side===sn&&V.forceSinglePass===!1?(V.side=Qt,V.needsUpdate=!0,R.renderBufferDirect(X,N,H,V,T,ge),V.side=ni,V.needsUpdate=!0,R.renderBufferDirect(X,N,H,V,T,ge),V.side=sn):R.renderBufferDirect(X,N,H,V,T,ge),T.onAfterRender(R,N,X,H,V,ge)}function od(T){let N=0;for(let X of T)X.texture!==null&&N++;return N}function Rr(T,N,X){N.isScene!==!0&&(N=yn);let H=Ne.get(T),V=E.state.lights,ge=E.state.shadowsArray,Te=V.state.version,pe=te.getParameters(T,V.state,ge,N,X,E.state.lightProbeGridArray),Se=te.getProgramCacheKey(pe),Re=H.programs;H.environment=T.isMeshStandardMaterial||T.isMeshLambertMaterial||T.isMeshPhongMaterial?N.environment:null,H.fog=N.fog;let ke=T.isMeshStandardMaterial||T.isMeshLambertMaterial&&!T.envMap||T.isMeshPhongMaterial&&!T.envMap;H.envMap=w.get(T.envMap||H.environment,ke),H.envMapRotation=H.environment!==null&&T.envMap===null?N.environmentRotation:T.envMapRotation,Re===void 0&&(T.addEventListener("dispose",rt),Re=new Map,H.programs=Re,H.programVariants=new Map);let Je=Re.get(Se);if(Je!==void 0){if(H.currentProgram===Je&&H.lightsStateVersion===Te)return ld(T,pe),Je}else pe.uniforms=te.getUniforms(T),D!==null&&T.isNodeMaterial&&D.build(T,X,pe),T.onBeforeCompile(pe,R),Je=te.acquireProgram(pe,Se),Re.set(Se,Je),H.uniforms=pe.uniforms;let Ae=H.uniforms;return(!T.isShaderMaterial&&!T.isRawShaderMaterial||T.clipping===!0)&&(Ae.clippingPlanes=J.uniform),ld(T,pe),H.needsLights=Pm(T),H.lightsStateVersion=Te,H.needsLights&&(Ae.ambientLightColor.value=V.state.ambient,Ae.lightProbe.value=V.state.probe,Ae.sunLights.value=V.state.sun,Ae.sunLightShadows.value=V.state.sunShadow,Ae.directionalLights.value=V.state.directional,Ae.directionalLightShadows.value=V.state.directionalShadow,Ae.spotLights.value=V.state.spot,Ae.spotLightShadows.value=V.state.spotShadow,Ae.rectAreaLights.value=V.state.rectArea,Ae.ltc_1.value=V.state.rectAreaLTC1,Ae.ltc_2.value=V.state.rectAreaLTC2,Ae.pointLights.value=V.state.point,Ae.pointLightShadows.value=V.state.pointShadow,Ae.hemisphereLights.value=V.state.hemi,Ae.sunShadowMatrix.value=V.state.sunShadowMatrix,Ae.sunShadowCascade.value=V.state.sunShadowCascade,Ae.directionalShadowMatrix.value=V.state.directionalShadowMatrix,Ae.spotLightMatrix.value=V.state.spotLightMatrix,Ae.spotLightMap.value=V.state.spotLightMap,Ae.pointShadowMatrix.value=V.state.pointShadowMatrix),H.numLightProbeGrids=od(E.state.lightProbeGridArray),H.currentProgram=Je,H.uniformsList=null,Je}function Rm(T,N,X,H,V){let ge=Ne.get(T),Te=ge.currentProgram.id+","+H+","+V,pe=ge.programVariants.get(Te);return pe===void 0?(pe=Rr(T,N,X),ge.programVariants.set(Te,pe)):(ge.currentProgram=pe,ge.uniformsList=null,ge.outputColorSpace=H,ge.toneMapping=V),pe}function ad(T){if(T.uniformsList===null){let N=T.currentProgram.getUniforms();T.uniformsList=vr.seqWithValue(N.seq,T.uniforms)}return T.uniformsList}function ld(T,N){let X=Ne.get(T);X.outputColorSpace=N.outputColorSpace,X.batching=N.batching,X.batchingColor=N.batchingColor,X.instancing=N.instancing,X.instancingColor=N.instancingColor,X.instancingMorph=N.instancingMorph,X.skinning=N.skinning,X.morphTargets=N.morphTargets,X.morphNormals=N.morphNormals,X.morphColors=N.morphColors,X.morphTargetsCount=N.morphTargetsCount,X.numClippingPlanes=N.numClippingPlanes,X.numIntersection=N.numClipIntersection,X.vertexAlphas=N.vertexAlphas,X.vertexTangents=N.vertexTangents,X.toneMapping=N.toneMapping}function Cm(T,N,X,H,V){N.isScene!==!0&&(N=yn),ze.resetTextureUnits();let ge=N.fog,Te=H.isMeshStandardMaterial||H.isMeshLambertMaterial||H.isMeshPhongMaterial?N.environment:null,pe=Q===null?R.outputColorSpace:Q.isXRRenderTarget===!0?Q.texture.colorSpace:Ze.workingColorSpace,Se=H.isMeshStandardMaterial||H.isMeshLambertMaterial&&!H.envMap||H.isMeshPhongMaterial&&!H.envMap,Re=w.get(H.envMap||Te,Se),ke=H.vertexColors===!0&&!!X.attributes.color&&X.attributes.color.itemSize===4,Je=!!X.attributes.tangent&&(!!H.normalMap||H.anisotropy>0),Ae=!!X.morphAttributes.position,Qe=!!X.morphAttributes.normal,Tt=!!X.morphAttributes.color,ht=ii;H.toneMapped&&(Q===null||Q.isXRRenderTarget===!0)&&(ht=R.toneMapping);let ct=X.morphAttributes.position||X.morphAttributes.normal||X.morphAttributes.color,Vt=ct!==void 0?ct.length:0,we=Ne.get(H),Zt=E.state.lights;if(Fe===!0&&(Xe===!0||T!==j)){let _t=T===j&&H.id===B;J.setState(H,T,_t)}let tt=!1,ns=!1;H.version===we.__version?we.needsLights&&we.lightsStateVersion!==Zt.state.version||V.isBatchedMesh&&we.batching===!1||!V.isBatchedMesh&&we.batching===!0||V.isBatchedMesh&&we.batchingColor===!0&&V._colorsTexture===null||V.isBatchedMesh&&we.batchingColor===!1&&V._colorsTexture!==null||V.isInstancedMesh&&we.instancing===!1||!V.isInstancedMesh&&we.instancing===!0||V.isSkinnedMesh&&we.skinning===!1||!V.isSkinnedMesh&&we.skinning===!0||V.isInstancedMesh&&we.instancingColor===!0&&V.instanceColor===null||V.isInstancedMesh&&we.instancingColor===!1&&V.instanceColor!==null||V.isInstancedMesh&&we.instancingMorph===!0&&V.morphTexture===null||V.isInstancedMesh&&we.instancingMorph===!1&&V.morphTexture!==null||we.envMap!==Re||H.fog===!0&&we.fog!==ge||we.numClippingPlanes!==void 0&&(we.numClippingPlanes!==J.numPlanes||we.numIntersection!==J.numIntersection)||we.vertexAlphas!==ke||we.vertexTangents!==Je||we.morphTargets!==Ae||we.morphNormals!==Qe||we.morphColors!==Tt||we.morphTargetsCount!==Vt||we.numLightProbeGrids!==od(E.state.lightProbeGridArray)?tt=!0:(we.outputColorSpace!==pe||we.toneMapping!==ht)&&(ns=!0):(tt=!0,we.__version=H.version);let Wt=we.currentProgram;(tt===!0||ns===!0)&&(Wt=ns===!0?Rm(H,N,V,pe,ht):Rr(H,N,V),D&&H.isNodeMaterial&&D.onUpdateProgram(H,Wt,we));let ko=!1,Ui=!1,is=!1,et=Wt.getUniforms(),Gt=we.uniforms;if(xe.useProgram(Wt.program)&&(ko=!0,Ui=!0,is=!0),H.id!==B&&(B=H.id,Ui=!0),ko||j!==T){xe.buffers.depth.getReversed()&&T.reversedDepth!==!0&&(T._reversedDepth=!0,T.updateProjectionMatrix()),et.setValue(z,"projectionMatrix",T.projectionMatrix),et.setValue(z,"viewMatrix",T.matrixWorldInverse);let zt=et.map.cameraPosition;zt!==void 0&&zt.setValue(z,_n.setFromMatrixPosition(T.matrixWorld)),dt.logarithmicDepthBuffer&&et.setValue(z,"logDepthBufFC",2/(Math.log(T.far+1)/Math.LN2)),(H.isMeshPhongMaterial||H.isMeshToonMaterial||H.isMeshLambertMaterial||H.isMeshBasicMaterial||H.isMeshStandardMaterial||H.isShaderMaterial)&&et.setValue(z,"isOrthographic",T.isOrthographicCamera===!0),j!==T&&(j=T,Ui=!0,is=!0)}if(we.needsLights&&(Zt.state.sunShadowMap.length>0&&et.setValue(z,"sunShadowMap",Zt.state.sunShadowMap,ze),Zt.state.directionalShadowMap.length>0&&et.setValue(z,"directionalShadowMap",Zt.state.directionalShadowMap,ze),Zt.state.spotShadowMap.length>0&&et.setValue(z,"spotShadowMap",Zt.state.spotShadowMap,ze),Zt.state.pointShadowMap.length>0&&et.setValue(z,"pointShadowMap",Zt.state.pointShadowMap,ze)),V.isSkinnedMesh){et.setOptional(z,V,"bindMatrix"),et.setOptional(z,V,"bindMatrixInverse");let _t=V.skeleton;_t&&(_t.boneTexture===null&&_t.computeBoneTexture(),et.setValue(z,"boneTexture",_t.boneTexture,ze))}V.isBatchedMesh&&(et.setOptional(z,V,"batchingTexture"),et.setValue(z,"batchingTexture",V._matricesTexture,ze),et.setOptional(z,V,"batchingIdTexture"),et.setValue(z,"batchingIdTexture",V._indirectTexture,ze),et.setOptional(z,V,"batchingColorTexture"),V._colorsTexture!==null&&et.setValue(z,"batchingColorTexture",V._colorsTexture,ze));let Fn=X.morphAttributes;if((Fn.position!==void 0||Fn.normal!==void 0||Fn.color!==void 0)&&ee.update(V,X,Wt),(Ui||we.receiveShadow!==V.receiveShadow)&&(we.receiveShadow=V.receiveShadow,et.setValue(z,"receiveShadow",V.receiveShadow)),(H.isMeshStandardMaterial||H.isMeshLambertMaterial||H.isMeshPhongMaterial)&&H.envMap===null&&N.environment!==null&&(Gt.envMapIntensity.value=N.environmentIntensity),Gt.dfgLUT!==void 0&&(Gt.dfgLUT.value=Sv()),Ui){if(et.setValue(z,"toneMappingExposure",R.toneMappingExposure),we.needsLights&&Im(Gt,is),ge&&H.fog===!0&&he.refreshFogUniforms(Gt,ge),he.refreshMaterialUniforms(Gt,H,ie,ne,E.state.transmissionRenderTarget[T.id]),we.needsLights&&we.numLightProbeGrids>0){let _t=v,zt=0;for(let ui of E.state.lightProbeGridArray)ui.texture!==null&&(_t.textures[zt]=ui.texture,_t.min[zt]=ui.boundingBox.min,_t.max[zt]=ui.boundingBox.max,_t.resolution[zt]=ui.resolution,zt++);for(let ui in _t)_t[ui].length=zt;Gt.probesSH.value=_t.textures,Gt.probesMin.value=_t.min,Gt.probesMax.value=_t.max,Gt.probesResolution.value=_t.resolution}vr.upload(z,ad(we),Gt,ze)}if(H.isShaderMaterial&&H.uniformsNeedUpdate===!0&&(vr.upload(z,ad(we),Gt,ze),H.uniformsNeedUpdate=!1),H.isSpriteMaterial&&et.setValue(z,"center",V.center),et.setValue(z,"modelViewMatrix",V.modelViewMatrix),et.setValue(z,"normalMatrix",V.normalMatrix),et.setValue(z,"modelMatrix",V.matrixWorld),H.uniformsGroups!==void 0){let _t=H.uniformsGroups;for(let zt=0,ui=_t.length;zt<ui;zt++){let hd=_t[zt];Ie.update(hd,Wt),Ie.bind(hd,Wt)}}return Wt}function Im(T,N){T.ambientLightColor.needsUpdate=N,T.lightProbe.needsUpdate=N,T.sunLights.needsUpdate=N,T.sunLightShadows.needsUpdate=N,T.directionalLights.needsUpdate=N,T.directionalLightShadows.needsUpdate=N,T.pointLights.needsUpdate=N,T.pointLightShadows.needsUpdate=N,T.spotLights.needsUpdate=N,T.spotLightShadows.needsUpdate=N,T.rectAreaLights.needsUpdate=N,T.hemisphereLights.needsUpdate=N}function Pm(T){return T.isMeshLambertMaterial||T.isMeshToonMaterial||T.isMeshPhongMaterial||T.isMeshStandardMaterial||T.isShadowMaterial||T.isShaderMaterial&&T.lights===!0}this.getActiveCubeFace=function(){return O},this.getActiveMipmapLevel=function(){return U},this.getRenderTarget=function(){return Q},this.setRenderTargetTextures=function(T,N,X){let H=Ne.get(T);H.__autoAllocateDepthBuffer=T.resolveDepthBuffer===!1,H.__autoAllocateDepthBuffer===!1&&(H.__useRenderToTexture=!1),Ne.get(T.texture).__webglTexture=N,Ne.get(T.depthTexture).__webglTexture=H.__autoAllocateDepthBuffer?void 0:X,H.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(T,N){let X=Ne.get(T);X.__webglFramebuffer=N,X.__useDefaultFramebuffer=N===void 0},this.setRenderTarget=function(T,N=0,X=0){Q=T,O=N,U=X;let H=null,V=!1,ge=!1;if(T){let pe=Ne.get(T);if(pe.__useDefaultFramebuffer!==void 0){xe.bindFramebuffer(z.FRAMEBUFFER,pe.__webglFramebuffer),Z.copy(T.viewport),oe.copy(T.scissor),Me=T.scissorTest,xe.viewport(Z),xe.scissor(oe),xe.setScissorTest(Me),B=-1;return}else if(pe.__webglFramebuffer===void 0)ze.setupRenderTarget(T);else if(pe.__hasExternalTextures)ze.rebindTextures(T,Ne.get(T.texture).__webglTexture,Ne.get(T.depthTexture).__webglTexture);else if(T.depthBuffer){let ke=T.depthTexture;if(pe.__boundDepthTexture!==ke){if(ke!==null&&Ne.has(ke)&&(T.width!==ke.image.width||T.height!==ke.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");ze.setupDepthRenderbuffer(T)}}let Se=T.texture;(Se.isData3DTexture||Se.isDataArrayTexture||Se.isCompressedArrayTexture)&&(ge=!0);let Re=Ne.get(T).__webglFramebuffer;T.isWebGLCubeRenderTarget?(Array.isArray(Re[N])?H=Re[N][X]:H=Re[N],V=!0):T.samples>0&&ze.useMultisampledRTT(T)===!1?H=Ne.get(T).__webglMultisampledFramebuffer:Array.isArray(Re)?H=Re[X]:H=Re,Z.copy(T.viewport),oe.copy(T.scissor),Me=T.scissorTest}else Z.copy(be).multiplyScalar(ie).floor(),oe.copy(Ge).multiplyScalar(ie).floor(),Me=Ke;if(X!==0&&(H=k),xe.bindFramebuffer(z.FRAMEBUFFER,H)&&xe.drawBuffers(T,H),xe.viewport(Z),xe.scissor(oe),xe.setScissorTest(Me),V){let pe=Ne.get(T.texture);z.framebufferTexture2D(z.FRAMEBUFFER,z.COLOR_ATTACHMENT0,z.TEXTURE_CUBE_MAP_POSITIVE_X+N,pe.__webglTexture,X)}else if(ge){let pe=N;for(let Se=0;Se<T.textures.length;Se++){let Re=Ne.get(T.textures[Se]);z.framebufferTextureLayer(z.FRAMEBUFFER,z.COLOR_ATTACHMENT0+Se,Re.__webglTexture,X,pe)}}else if(T!==null&&X!==0){let pe=Ne.get(T.texture);z.framebufferTexture2D(z.FRAMEBUFFER,z.COLOR_ATTACHMENT0,z.TEXTURE_2D,pe.__webglTexture,X)}B=-1};function cd(T){let N=Ne.get(T);return(N.__readFormat!==T.format||N.__readType!==T.type)&&(N.__readFormat=T.format,N.__readType=T.type,N.__formatReadable=dt.textureFormatReadable(T.format),N.__typeReadable=dt.textureTypeReadable(T.type)),N}this.readRenderTargetPixels=function(T,N,X,H,V,ge,Te,pe=0){if(!(T&&T.isWebGLRenderTarget)){De("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let Se=Ne.get(T).__webglFramebuffer;if(T.isWebGLCubeRenderTarget&&Te!==void 0&&(Se=Se[Te],Array.isArray(Se)&&(Se=Se[0])),Se){xe.bindFramebuffer(z.FRAMEBUFFER,Se);try{let Re=T.textures[pe],ke=Re.format,Je=Re.type;T.textures.length>1&&z.readBuffer(z.COLOR_ATTACHMENT0+pe);let Ae=cd(Re);if(Ae.__formatReadable===!1){De("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(Ae.__typeReadable===!1){De("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}N>=0&&N<=T.width-H&&X>=0&&X<=T.height-V&&z.readPixels(N,X,H,V,le.convert(ke),le.convert(Je),ge)}finally{let Re=Q!==null?Ne.get(Q).__webglFramebuffer:null;xe.bindFramebuffer(z.FRAMEBUFFER,Re)}}},this.readRenderTargetPixelsAsync=async function(T,N,X,H,V,ge,Te,pe=0){if(!(T&&T.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Se=Ne.get(T).__webglFramebuffer;if(T.isWebGLCubeRenderTarget&&Te!==void 0&&(Se=Se[Te],Array.isArray(Se)&&(Se=Se[0])),Se)if(N>=0&&N<=T.width-H&&X>=0&&X<=T.height-V){xe.bindFramebuffer(z.FRAMEBUFFER,Se);let Re=T.textures[pe],ke=Re.format,Je=Re.type;T.textures.length>1&&z.readBuffer(z.COLOR_ATTACHMENT0+pe);let Ae=cd(Re);if(Ae.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(Ae.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let Qe=z.createBuffer();z.bindBuffer(z.PIXEL_PACK_BUFFER,Qe),z.bufferData(z.PIXEL_PACK_BUFFER,ge.byteLength,z.STREAM_READ),z.readPixels(N,X,H,V,le.convert(ke),le.convert(Je),0),z.bindBuffer(z.PIXEL_PACK_BUFFER,null);let Tt=Q!==null?Ne.get(Q).__webglFramebuffer:null;xe.bindFramebuffer(z.FRAMEBUFFER,Tt);let ht=z.fenceSync(z.SYNC_GPU_COMMANDS_COMPLETE,0);return z.flush(),await Of(z,ht,4),z.bindBuffer(z.PIXEL_PACK_BUFFER,Qe),z.getBufferSubData(z.PIXEL_PACK_BUFFER,0,ge),z.bindBuffer(z.PIXEL_PACK_BUFFER,null),z.deleteBuffer(Qe),z.deleteSync(ht),ge}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(T,N=null,X=0){let H=Math.pow(2,-X),V=Math.floor(T.image.width*H),ge=Math.floor(T.image.height*H),Te=N!==null?N.x:0,pe=N!==null?N.y:0;ze.setTexture2D(T,0),z.copyTexSubImage2D(z.TEXTURE_2D,X,0,0,Te,pe,V,ge),xe.unbindTexture()},this.copyTextureToTexture=function(T,N,X=null,H=null,V=0,ge=0){let Te,pe,Se,Re,ke,Je,Ae,Qe,Tt,ht=T.isCompressedTexture?T.mipmaps[ge]:T.image;if(X!==null)Te=X.max.x-X.min.x,pe=X.max.y-X.min.y,Se=X.isBox3?X.max.z-X.min.z:1,Re=X.min.x,ke=X.min.y,Je=X.isBox3?X.min.z:0;else{let et=Math.pow(2,-V);Te=Math.floor(ht.width*et),pe=Math.floor(ht.height*et),T.isDataArrayTexture?Se=ht.depth:T.isData3DTexture?Se=Math.floor(ht.depth*et):Se=1,Re=0,ke=0,Je=0}H!==null?(Ae=H.x,Qe=H.y,Tt=H.z):(Ae=0,Qe=0,Tt=0);let ct=le.convert(N.format),Vt=le.convert(N.type),we;N.isData3DTexture?(ze.setTexture3D(N,0),we=z.TEXTURE_3D):N.isDataArrayTexture||N.isCompressedArrayTexture?(ze.setTexture2DArray(N,0),we=z.TEXTURE_2D_ARRAY):(ze.setTexture2D(N,0),we=z.TEXTURE_2D),xe.activeTexture(z.TEXTURE0),xe.pixelStorei(z.UNPACK_FLIP_Y_WEBGL,N.flipY),xe.pixelStorei(z.UNPACK_PREMULTIPLY_ALPHA_WEBGL,N.premultiplyAlpha),xe.pixelStorei(z.UNPACK_ALIGNMENT,N.unpackAlignment);let Zt=xe.getParameter(z.UNPACK_ROW_LENGTH),tt=xe.getParameter(z.UNPACK_IMAGE_HEIGHT),ns=xe.getParameter(z.UNPACK_SKIP_PIXELS),Wt=xe.getParameter(z.UNPACK_SKIP_ROWS),ko=xe.getParameter(z.UNPACK_SKIP_IMAGES);xe.pixelStorei(z.UNPACK_ROW_LENGTH,ht.width),xe.pixelStorei(z.UNPACK_IMAGE_HEIGHT,ht.height),xe.pixelStorei(z.UNPACK_SKIP_PIXELS,Re),xe.pixelStorei(z.UNPACK_SKIP_ROWS,ke),xe.pixelStorei(z.UNPACK_SKIP_IMAGES,Je);let Ui=T.isDataArrayTexture||T.isData3DTexture,is=N.isDataArrayTexture||N.isData3DTexture;if(T.isDepthTexture){let et=Ne.get(T),Gt=Ne.get(N),Fn=Ne.get(et.__renderTarget),_t=Ne.get(Gt.__renderTarget);xe.bindFramebuffer(z.READ_FRAMEBUFFER,Fn.__webglFramebuffer),xe.bindFramebuffer(z.DRAW_FRAMEBUFFER,_t.__webglFramebuffer);for(let zt=0;zt<Se;zt++)Ui&&(z.framebufferTextureLayer(z.READ_FRAMEBUFFER,z.COLOR_ATTACHMENT0,Ne.get(T).__webglTexture,V,Je+zt),z.framebufferTextureLayer(z.DRAW_FRAMEBUFFER,z.COLOR_ATTACHMENT0,Ne.get(N).__webglTexture,ge,Tt+zt)),z.blitFramebuffer(Re,ke,Re+Te,ke+pe,Ae,Qe,Ae+Te,Qe+pe,z.DEPTH_BUFFER_BIT,z.NEAREST);xe.bindFramebuffer(z.READ_FRAMEBUFFER,null),xe.bindFramebuffer(z.DRAW_FRAMEBUFFER,null)}else if(V!==0||T.isRenderTargetTexture||Ne.has(T)){let et=Ne.get(T),Gt=Ne.get(N);xe.bindFramebuffer(z.READ_FRAMEBUFFER,I),xe.bindFramebuffer(z.DRAW_FRAMEBUFFER,W);for(let Fn=0;Fn<Se;Fn++)Ui?z.framebufferTextureLayer(z.READ_FRAMEBUFFER,z.COLOR_ATTACHMENT0,et.__webglTexture,V,Je+Fn):z.framebufferTexture2D(z.READ_FRAMEBUFFER,z.COLOR_ATTACHMENT0,z.TEXTURE_2D,et.__webglTexture,V),is?z.framebufferTextureLayer(z.DRAW_FRAMEBUFFER,z.COLOR_ATTACHMENT0,Gt.__webglTexture,ge,Tt+Fn):z.framebufferTexture2D(z.DRAW_FRAMEBUFFER,z.COLOR_ATTACHMENT0,z.TEXTURE_2D,Gt.__webglTexture,ge),V!==0?z.blitFramebuffer(Re,ke,Re+Te,ke+pe,Ae,Qe,Ae+Te,Qe+pe,z.COLOR_BUFFER_BIT,z.NEAREST):is?z.copyTexSubImage3D(we,ge,Ae,Qe,Tt+Fn,Re,ke,Te,pe):z.copyTexSubImage2D(we,ge,Ae,Qe,Re,ke,Te,pe);xe.bindFramebuffer(z.READ_FRAMEBUFFER,null),xe.bindFramebuffer(z.DRAW_FRAMEBUFFER,null)}else is?T.isDataTexture||T.isData3DTexture?z.texSubImage3D(we,ge,Ae,Qe,Tt,Te,pe,Se,ct,Vt,ht.data):N.isCompressedArrayTexture?z.compressedTexSubImage3D(we,ge,Ae,Qe,Tt,Te,pe,Se,ct,ht.data):z.texSubImage3D(we,ge,Ae,Qe,Tt,Te,pe,Se,ct,Vt,ht):T.isDataTexture?z.texSubImage2D(z.TEXTURE_2D,ge,Ae,Qe,Te,pe,ct,Vt,ht.data):T.isCompressedTexture?z.compressedTexSubImage2D(z.TEXTURE_2D,ge,Ae,Qe,ht.width,ht.height,ct,ht.data):z.texSubImage2D(z.TEXTURE_2D,ge,Ae,Qe,Te,pe,ct,Vt,ht);xe.pixelStorei(z.UNPACK_ROW_LENGTH,Zt),xe.pixelStorei(z.UNPACK_IMAGE_HEIGHT,tt),xe.pixelStorei(z.UNPACK_SKIP_PIXELS,ns),xe.pixelStorei(z.UNPACK_SKIP_ROWS,Wt),xe.pixelStorei(z.UNPACK_SKIP_IMAGES,ko),ge===0&&N.generateMipmaps===!0&&N.mipmapsAutoUpdate===!0&&z.generateMipmap(we),xe.unbindTexture()},this.initRenderTarget=function(T){Ne.get(T).__webglFramebuffer===void 0&&ze.setupRenderTarget(T)},this.initTexture=function(T){T.isCubeTexture?ze.setTextureCube(T,0):T.isData3DTexture?ze.setTexture3D(T,0):T.isDataArrayTexture||T.isCompressedArrayTexture?ze.setTexture2DArray(T,0):ze.setTexture2D(T,0),xe.unbindTexture()},this.resetState=function(){O=0,U=0,Q=null,xe.reset(),ue.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return En}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=Ze._getDrawingBufferColorSpace(e),t.unpackColorSpace=Ze._getUnpackColorSpace()}};var yp=Object.freeze({grass_top:[.0078125,.7578125,.2421875,.9921875],grass_side:[.2578125,.7578125,.4921875,.9921875],dirt:[.5078125,.7578125,.7421875,.9921875],rock:[.7578125,.7578125,.9921875,.9921875],sand:[.0078125,.5078125,.2421875,.7421875],snow_top:[.2578125,.5078125,.4921875,.7421875],snow_side:[.5078125,.5078125,.7421875,.7421875],farmland_dry:[.7578125,.5078125,.9921875,.7421875],farmland_wet:[.0078125,.2578125,.2421875,.4921875],stone_path:[.2578125,.2578125,.4921875,.4921875],wood_planks:[.5078125,.2578125,.7421875,.4921875],stone_brick:[.7578125,.2578125,.9921875,.4921875],dirt_layers:[.0078125,.0078125,.2421875,.2421875],sand_layers:[.2578125,.0078125,.4921875,.2421875],moss_rock:[.5078125,.0078125,.7421875,.2421875],moss_rock_top:[.7578125,.0078125,.9921875,.2421875]}),on=Object.freeze({grass:Object.freeze({top:"grass_top",side:"grass_side",bottom:"dirt"}),dirt:Object.freeze({top:"dirt",side:"dirt_layers",bottom:"dirt"}),stone:Object.freeze({all:"rock"}),sand:Object.freeze({top:"sand",side:"sand_layers",bottom:"sand"}),snow:Object.freeze({top:"snow_top",side:"snow_side",bottom:"dirt"}),farmland_dry:Object.freeze({top:"farmland_dry",side:"dirt",bottom:"dirt"}),farmland_wet:Object.freeze({top:"farmland_wet",side:"dirt",bottom:"dirt"}),stone_path:Object.freeze({all:"stone_path"}),plank:Object.freeze({all:"wood_planks"}),stone_brick:Object.freeze({all:"stone_brick"}),moss_rock:Object.freeze({top:"moss_rock_top",side:"moss_rock",bottom:"rock"})});function Cn(s,e){let t=s&&s.tiles;return t?t.all?t.all:t[e]||t.side||null:null}var Y=Object.freeze({AIR:0,GRASS:1,DIRT:2,STONE:3,SAND:4,WATER:5,PLANK:6,SNOW:7,FARMLAND_DRY:8,FARMLAND_WET:9,STONE_PATH:10,STONE_BRICK:11,MOSS_ROCK:12,GRASS_SLOPE:13,STONE_STEPS:14}),vp=Object.freeze({cube:Object.freeze({id:"cube",name:"\u5B8C\u6574\u65B9\u5757",prototype:!1,height:1}),slab:Object.freeze({id:"slab",name:"\u534A\u9AD8\u65B9\u5757",prototype:!0,height:.5}),wedge:Object.freeze({id:"wedge",name:"\u8349\u5761\uFF08\u6954\u5F62\uFF09",prototype:!0,height:1}),steps:Object.freeze({id:"steps",name:"\u77F3\u9636\uFF08\u4E24\u7EA7\uFF09",prototype:!0,height:1})}),Mv={[Y.AIR]:{id:"air",name:"\u7A7A\u6C14",solid:!1,opaque:!1,liquid:!1,editable:!1,colors:null,tiles:null,shape:"cube",lip:null},[Y.GRASS]:{id:"grass",name:"\u8349\u5730",solid:!0,opaque:!0,liquid:!1,editable:!0,colors:{top:7844437,side:9070660,bottom:7951674,sideTop:6989902},tiles:on.grass,shape:"cube",lip:"grass"},[Y.DIRT]:{id:"dirt",name:"\u6CE5\u571F",solid:!0,opaque:!0,liquid:!1,editable:!0,colors:{top:9070660,side:8215612,bottom:7295286},tiles:on.dirt,shape:"cube",lip:null},[Y.STONE]:{id:"stone",name:"\u5CA9\u77F3",solid:!0,opaque:!0,liquid:!1,editable:!0,colors:{top:9276820,side:8158340,bottom:7039858},tiles:on.stone,shape:"cube",lip:null},[Y.SAND]:{id:"sand",name:"\u6C99\u5730",solid:!0,opaque:!0,liquid:!1,editable:!0,colors:{top:14930587,side:14272142,bottom:13351039},tiles:on.sand,shape:"cube",lip:null},[Y.WATER]:{id:"water",name:"\u6C34\u57DF",solid:!1,opaque:!1,liquid:!0,editable:!1,colors:{top:4165567,side:3506094,bottom:2911641},tiles:null,shape:"cube",lip:null},[Y.PLANK]:{id:"plank",name:"\u6728\u677F",solid:!0,opaque:!0,liquid:!1,editable:!0,colors:{top:11569492,side:10254149,bottom:9070652},tiles:on.plank,shape:"cube",lip:null},[Y.SNOW]:{id:"snow",name:"\u79EF\u96EA",solid:!0,opaque:!0,liquid:!1,editable:!0,colors:{top:15922674,side:14936550,bottom:7951674,sideTop:16251639},tiles:on.snow,shape:"cube",lip:"snow"},[Y.FARMLAND_DRY]:{id:"farmland_dry",name:"\u8015\u5730\uFF08\u5E72\uFF09",solid:!0,opaque:!0,liquid:!1,editable:!0,colors:{top:10122064,side:9070660,bottom:7951674},tiles:on.farmland_dry,shape:"cube",lip:null},[Y.FARMLAND_WET]:{id:"farmland_wet",name:"\u8015\u5730\uFF08\u6E7F\uFF09",solid:!0,opaque:!0,liquid:!1,editable:!0,colors:{top:7229235,side:8215612,bottom:7295286},tiles:on.farmland_wet,shape:"cube",lip:null},[Y.STONE_PATH]:{id:"stone_path",name:"\u77F3\u677F\u8DEF\uFF08\u534A\u9AD8\xB7\u9884\u89C8\uFF09",solid:!1,opaque:!1,liquid:!1,editable:!1,previewOnly:!0,colors:{top:11117722,side:9999242,bottom:9078140},tiles:on.stone_path,shape:"slab",lip:null},[Y.STONE_BRICK]:{id:"stone_brick",name:"\u77F3\u7816",solid:!0,opaque:!0,liquid:!1,editable:!0,colors:{top:11117722,side:10328207,bottom:9078140},tiles:on.stone_brick,shape:"cube",lip:null},[Y.MOSS_ROCK]:{id:"moss_rock",name:"\u82D4\u85D3\u5CA9\u77F3",solid:!0,opaque:!0,liquid:!1,editable:!0,colors:{top:8231786,side:9276820,bottom:7039858},tiles:on.moss_rock,shape:"cube",lip:null},[Y.GRASS_SLOPE]:{id:"grass_slope",name:"\u8349\u5761\uFF08\u539F\u578B\xB7\u9884\u89C8\uFF09",solid:!1,opaque:!1,liquid:!1,editable:!1,previewOnly:!0,colors:{top:7844437,side:9070660,bottom:7951674,sideTop:6989902},tiles:on.grass,shape:"wedge",lip:null},[Y.STONE_STEPS]:{id:"stone_steps",name:"\u77F3\u9636\uFF08\u539F\u578B\xB7\u9884\u89C8\uFF09",solid:!1,opaque:!1,liquid:!1,editable:!1,previewOnly:!0,colors:{top:11117722,side:10328207,bottom:9078140},tiles:on.stone_brick,shape:"steps",lip:null}},Gh=Object.freeze(Object.fromEntries(Object.entries(Mv).map(([s,e])=>[s,Object.freeze(e)])));function Dt(s){return Gh[s]||Gh[Y.AIR]}function an(s){return Dt(s).solid}function Vh(s){return Dt(s).opaque}function In(s){return Dt(s).liquid}var Sp=Object.freeze(Object.keys(Gh).map(Number).filter(s=>s!==Y.AIR));function Mp(s){let e=Dt(s);return vp[e.shape||"cube"]||vp.cube}var E1=Object.freeze({name:"voxel",stage:"20.2B",dependsOn:Object.freeze([])}),gt=16,bv="orbit3d-world/v1";function Co(s){return`${s.x},${s.y},${s.z}`}function Tv(s,e,t){return{x:Math.floor(s/gt),y:Math.floor(e/gt),z:Math.floor(t/gt)}}function Ev(s){return{coord:{x:s.x,y:s.y,z:s.z},data:new Uint8Array(gt*gt*gt),dirty:!0}}function bp(s,e,t){return(e*gt+t)*gt+s}function Wh(s,e,t,n){return s.data[bp(e,t,n)]}function Av(s,e,t,n,i){let r=bp(e,t,n);return s.data[r]===i?!1:(s.data[r]=i,s.dirty=!0,!0)}var Zi=class{constructor({sizeX:e=32,sizeY:t=16,sizeZ:n=32,seed:i=1}={}){this.sizeX=e,this.sizeY=t,this.sizeZ=n,this.seed=i|0,this.format=bv,this.chunks=new Map,this.edits=new Map}inBounds(e,t,n){return e>=0&&t>=0&&n>=0&&e<this.sizeX&&t<this.sizeY&&n<this.sizeZ}chunkAt(e,t,n,i=!1){let r=Tv(e,t,n),o=Co(r),a=this.chunks.get(o);return!a&&i&&(a=Ev(r),this.chunks.set(o,a)),a||null}get(e,t,n){if(!this.inBounds(e,t,n))return Y.AIR;let i=this.chunkAt(e,t,n,!1);return i?Wh(i,e-i.coord.x*gt,t-i.coord.y*gt,n-i.coord.z*gt):Y.AIR}set(e,t,n,i,r=!1){if(!this.inBounds(e,t,n))return[];let o=this.chunkAt(e,t,n,!0),a=e-o.coord.x*gt,l=t-o.coord.y*gt,c=n-o.coord.z*gt;if(!Av(o,a,l,c,i))return[];r&&this.edits.set(`${e},${t},${n}`,i);let h=new Set([Co(o.coord)]),u=[[a===0,e-1,t,n],[a===gt-1,e+1,t,n],[l===0,e,t-1,n],[l===gt-1,e,t+1,n],[c===0,e,t,n-1],[c===gt-1,e,t,n+1]];for(let[d,f,p,_]of u){if(!d||!this.inBounds(f,p,_))continue;let m=this.chunkAt(f,p,_,!1);m&&(m.dirty=!0,h.add(Co(m.coord)))}return[...h]}columnTop(e,t){if(e<0||t<0||e>=this.sizeX||t>=this.sizeZ)return-1;for(let n=this.sizeY-1;n>=0;n-=1)if(this.get(e,n,t)!==Y.AIR)return n;return-1}standHeight(e,t){if(e<0||t<0||e>=this.sizeX||t>=this.sizeZ)return null;for(let n=this.sizeY-1;n>=0;n-=1){let i=this.get(e,n,t);if(an(i))return n+1;if(In(i))return null}return null}isWaterColumn(e,t){let n=this.columnTop(e,t);return n>=0&&In(this.get(e,n,t))}*allChunks(){yield*this.chunks.values()}serializeEdits(){let e={};for(let[t,n]of this.edits)e[t]=n;return{format:this.format,seed:this.seed,edits:e}}applyEdits(e){let t=new Set;if(!e||e.format!==this.format||!e.edits)return[];for(let[n,i]of Object.entries(e.edits)){let[r,o,a]=n.split(",").map(Number);if(!Number.isFinite(r+o+a))continue;let l=Number(i)|0;this.edits.set(n,l);for(let c of this.set(r,o,a,l,!1))t.add(c)}return[...t]}clearEdits(){this.edits.clear()}};var kl=1/1024,wv=.05,Tp=[.42,.64,.82,1],Rv=[[0,0],[.03,.045],[.033,.095],[.01,.15],[0,.085]],qh=[{dir:[1,0,0],pick:"side",O:[1,0,1],U:[0,0,-1],V:[0,1,0]},{dir:[-1,0,0],pick:"side",O:[0,0,0],U:[0,0,1],V:[0,1,0]},{dir:[0,1,0],pick:"top",O:[0,1,1],U:[1,0,0],V:[0,0,-1]},{dir:[0,-1,0],pick:"bottom",O:[0,0,0],U:[1,0,0],V:[0,0,1]},{dir:[0,0,1],pick:"side",O:[0,0,1],U:[1,0,0],V:[0,1,0]},{dir:[0,0,-1],pick:"side",O:[1,0,0],U:[-1,0,0],V:[0,1,0]}],Mr=[.82,.82,1,.55,.7,.7],Ep={px:0,nx:1,py:2,ny:3,pz:4,nz:5},Ap=[{key:"px",d:[1,0]},{key:"nx",d:[-1,0]},{key:"pz",d:[0,1]},{key:"nz",d:[0,-1]}];function Pn(s){return[(s>>16&255)/255,(s>>8&255)/255,(s&255)/255]}function Hl(s,e,t){let n=s|0;return n=Math.imul(n^(e|0),374761393),n=Math.imul(n^(t|0),668265263),n=n^n>>>13|0,((n^n>>>16)>>>0)/4294967296}function wp(s,e,t){let n=Math.floor(e),i=Math.floor(t),r=e-n,o=t-i,a=r*r*(3-2*r),l=o*o*(3-2*o),c=Hl(s,n,i),h=Hl(s,n+1,i),u=Hl(s,n,i+1),d=Hl(s,n+1,i+1);return c+(h-c)*a+(u-c)*l+(c-h-u+d)*a*l}function Io(s,e,t){let n=wp(s,e*.09+13.7,t*.09+3.1),i=wp(s+101,e*.33+7.3,t*.33+19.9);return .935+.09*n+.04*i}function Ln(s){let e=yp[s];return e?[e[0]+kl,e[1]+kl,e[2]-kl,e[3]-kl]:null}function ln(s,e,t){return[s[0]+e*(s[2]-s[0]),s[1]+t*(s[3]-s[1])]}var Yh=class{constructor(){this.positions=[],this.normals=[],this.colors=[],this.uvs=[],this.indices=[]}v(e,t,n,i,r,o,a,l,c,h,u){return this.positions.push(e,t,n),this.normals.push(i,r,o),this.colors.push(a,l,c),this.uvs.push(h,u),this.positions.length/3-1}tri(e,t,n){this.indices.push(e,t,n)}quad(e,t,n,i,r){let o=this.v(...e.p,...e.n,...e.c,...e.uv),a=this.v(...t.p,...t.n,...t.c,...t.uv),l=this.v(...n.p,...n.n,...n.c,...n.uv),c=this.v(...i.p,...i.n,...i.c,...i.uv);Kh(e.p,t.p,n.p,r)?(this.tri(o,a,l),this.tri(l,a,c)):(this.tri(o,l,a),this.tri(a,l,c))}fan(e,t,n){let i=this.v(...e.p,...e.n,...e.c,...e.uv),r=t.map(a=>this.v(...a.p,...a.n,...a.c,...a.uv)),o=!1;r.length>=2&&(o=!Kh(e.p,t[0].p,t[1].p,n));for(let a=0;a<r.length;a+=1){let l=(a+1)%r.length;o?this.tri(i,r[l],r[a]):this.tri(i,r[a],r[l])}}finish(){return{positions:new Float32Array(this.positions),normals:new Float32Array(this.normals),colors:new Float32Array(this.colors),uvs:new Float32Array(this.uvs),indices:new Uint32Array(this.indices)}}};function Kh(s,e,t,n){let i=e[0]-s[0],r=e[1]-s[1],o=e[2]-s[2],a=t[0]-s[0],l=t[1]-s[1],c=t[2]-s[2],h=r*c-o*l,u=o*a-i*c,d=i*l-r*a;return h*n[0]+u*n[1]+d*n[2]>=0}function Ht(s,e,t,n){return Vh(s.get(e,t,n))}function Gl(s,e,t,n,i,r,o,a,l){let c=e+i[0],h=t+i[1],u=n+i[2],d=Ht(s,c+r[0]*o,h+r[1]*o,u+r[2]*o)?1:0,f=Ht(s,c+a[0]*l,h+a[1]*l,u+a[2]*l)?1:0,p=Ht(s,c+r[0]*o+a[0]*l,h+r[1]*o+a[1]*l,u+r[2]*o+a[2]*l)?1:0;return d&&f?Tp[0]:Tp[3-(d+f+p)]}function cn(s,e,t,n,i,r,o,a){let l;if(s.textured){let c=n*i;l=[c,c,c]}else{let c=(a??1)*n*i;l=[o[0]*c,o[1]*c,o[2]*c]}return{p:e,n:t,c:l,uv:r}}function Rp(s){return[Math.abs(s[0]),Math.abs(s[1]),Math.abs(s[2])]}function Cp(s,e){let t=s[0]!==0?0:s[1]!==0?1:2;return e[t]>.5?1:-1}function Ip(s,e,t,n,i,r){return[e+s.O[0]+s.U[0]*i+s.V[0]*r,t+s.O[1]+s.U[1]*i+s.V[1]*r,n+s.O[2]+s.U[2]*i+s.V[2]*r]}function Pp(s,e,t,n,i,r){return!Ht(s,e+i,t,n+r)&&!Ht(s,e+i,t+1,n+r)}function Cv(s,e,t,n,i){let{world:r}=s,o=s.opaqueB,a=s.r,l=s.S,c=l>0&&a>0,h=s.seed,u=qh.map(O=>!Ht(r,e+O.dir[0],t+O.dir[1],n+O.dir[2])),d=u[Ep.py],f=Dt(r.get(e,t+1,n)),p=f.shape!=="cube"&&!f.liquid,_=Ap.map(({d:O})=>c&&d&&!p&&Pp(r,e,t,n,O[0],O[1])),m=O=>_[Ap.findIndex(U=>U.key===O)],g=[[!1,!1],[!1,!1]];if(c)for(let O of[0,1])for(let U of[0,1]){let Q=O?1:-1,B=U?1:-1;g[O][U]=!Ht(r,e+Q,t,n)&&!Ht(r,e,t,n+B)&&!Ht(r,e+Q,t,n+B)}let y=i.tiles,A=y?Ln(Cn(i,"top")):null,v=y?Ln(Cn(i,"side")):null,b=y?Ln(Cn(i,"bottom")):null,E=!d&&(i.id==="grass"||i.id==="snow"),x=E&&y?Ln("dirt_layers"):v,S=Pn(i.colors.top),C=Pn(i.colors.side),R=Pn(i.colors.bottom),L=i.colors.sideTop?Pn(i.colors.sideTop):C,D=[[0,0],[0,0],[0,0],[0,0]];for(let O of[0,1])for(let U of[0,1])D[O][U]=Gl(r,e,t,n,[0,1,0],[1,0,0],O?1:-1,[0,0,1],U?1:-1);let k=O=>Io(h,O[0],O[2]),I=(O,U,Q)=>{let B=O.sx?1:-1,j=O.sz?1:-1,Z=[Math.sign(O.c[0]-U.c[0]),Math.sign(O.c[1]-U.c[1])],oe=[O.c[0]-Z[0]*a,O.c[1]-Z[1]*a],Me=ne=>[O.c[0]-B*a*(1-Math.cos(ne)),O.c[1]-j*a*(1-Math.sin(ne))],q=Me(0),ae=Math.abs(q[0]-oe[0])+Math.abs(q[1]-oe[1])<1e-9,ce=[];for(let ne=0;ne<=l;ne+=1){let ie=(ae?ne:l-ne)/l*Math.PI/2,[_e,He]=Me(ie);ce.push([_e,He,O.sx,O.sz])}return ce};if(d){let O=m("nx")?a:0,U=1-(m("px")?a:0),Q=m("nz")?a:0,B=1-(m("pz")?a:0),j=[{c:[O,B],sx:0,sz:1},{c:[U,B],sx:1,sz:1},{c:[U,Q],sx:1,sz:0},{c:[O,Q],sx:0,sz:0}],Z=[];for(let ce=0;ce<4;ce+=1){let ne=j[ce],ie=j[(ce+3)%4],_e=j[(ce+1)%4],He=ne.sx?m("px"):m("nx"),be=ne.sz?m("pz"):m("nz"),Ge=g[ne.sx][ne.sz]&&!(He&&be);if(Ge&&!(He||be))Z.push(...I(ne,ie,_e));else if(Ge){let Ke=[ne.c[0],ne.c[1]],Be=[ne.sx?1-a:a,ne.sz?1-a:a],Xe=(ie.sz===ne.sz&&ie.sx!==ne.sx?be:He)?[Be,Ke]:[Ke,Be];for(let[st,_n]of Xe)Z.push([st,_n,ne.sx,ne.sz])}else Z.push([ne.c[0],ne.c[1],ne.sx,ne.sz])}let oe=Z.map(([ce,ne,ie,_e])=>{let He=[e+ce,t+1,n+ne],be=A?ln(A,ce,1-ne):[0,0];return cn(s,He,[0,1,0],D[ie][_e],k(He),be,S,Mr[2])}),Me=[e+.5,t+1,n+.5],q=(D[0][0]+D[0][1]+D[1][0]+D[1][1])/4,ae=cn(s,Me,[0,1,0],q,k(Me),A?ln(A,.5,.5):[0,0],S,Mr[2]);o.fan(ae,oe,[0,1,0])}if(u[Ep.ny]){let O=[{c:[0,0],sx:0,sz:0},{c:[1,0],sx:1,sz:0},{c:[1,1],sx:1,sz:1},{c:[0,1],sx:0,sz:1}],U=[];for(let Z=0;Z<4;Z+=1){let oe=O[Z],Me=O[(Z+3)%4],q=O[(Z+1)%4];g[oe.sx][oe.sz]?U.push(...I(oe,Me,q)):U.push([oe.c[0],oe.c[1],oe.sx,oe.sz])}let Q=U.map(([Z,oe,Me,q])=>{let ae=[e+Z,t,n+oe],ce=Gl(r,e,t,n,[0,-1,0],[1,0,0],Me?1:-1,[0,0,1],q?1:-1);return cn(s,ae,[0,-1,0],ce,k(ae),b?ln(b,Z,oe):[0,0],R,Mr[3])}),B=[e+.5,t,n+.5],j=cn(s,B,[0,-1,0],.85,k(B),b?ln(b,.5,.5):[0,0],R,Mr[3]);o.fan(j,Q,[0,-1,0])}let W=[{key:"px",fi:0,uLoC:[1,1],uHiC:[1,0]},{key:"nx",fi:1,uLoC:[0,0],uHiC:[0,1]},{key:"pz",fi:4,uLoC:[0,1],uHiC:[1,1]},{key:"nz",fi:5,uLoC:[1,0],uHiC:[0,0]}];for(let O of W){let U=qh[O.fi];if(!u[O.fi])continue;let Q=g[O.uLoC[0]][O.uLoC[1]]?a:0,B=1-(g[O.uHiC[0]][O.uHiC[1]]?a:0),j=1-(m(O.key)?a:0),Z=(oe,Me)=>{let q=Ip(U,e,t,n,oe,Me),ae=[q[0]-e,q[1]-t,q[2]-n],ce=Gl(r,e,t,n,U.dir,Rp(U.U),Cp(U.U,ae),Rp(U.V),Cp(U.V,ae)),ne=!s.textured&&i.id==="grass"&&Me>.5&&!E?L:C;return cn(s,q,U.dir,ce,k(q),x?ln(x,oe,Me):[0,0],ne,Mr[O.fi])};if(o.quad(Z(Q,0),Z(B,0),Z(Q,j),Z(B,j),U.dir),m(O.key)){let oe=g[O.uLoC[0]][O.uLoC[1]]?a:0,Me=1-(g[O.uHiC[0]][O.uHiC[1]]?a:0),q=D[O.uLoC[0]][O.uLoC[1]],ae=D[O.uHiC[0]][O.uHiC[1]],ce=U.U[0]!==0?0:2,ne=(ie,_e)=>{let He=Ip(U,e,t,n,ie,1),be=[He[0]+U.dir[0]*(a*Math.sin(_e)-a),t+1-a+a*Math.cos(_e),He[2]+U.dir[2]*(a*Math.sin(_e)-a)],Ge=[U.dir[0]*Math.sin(_e),Math.cos(_e),U.dir[2]*Math.sin(_e)],Ke=(q+(ae-q)*(ie-oe)/Math.max(1e-6,Me-oe))*(1-.1*Math.sin(_e)),Be=be[ce],at=!s.textured&&i.id==="grass"?L:C;return cn(s,be,Ge,Ke,k(be),v?ln(v,Be-Math.floor(Be),1-.3*Math.sin(_e)):[0,0],at,Mr[O.fi])};for(let ie=0;ie<l;ie+=1){let _e=ie/l*Math.PI/2,He=(ie+1)/l*Math.PI/2,be=(_e+He)/2,Ge=[U.dir[0]*Math.sin(be),Math.cos(be),U.dir[2]*Math.sin(be)];o.quad(ne(oe,_e),ne(Me,_e),ne(oe,He),ne(Me,He),Ge)}}}for(let O of[0,1])for(let U of[0,1]){if(!g[O][U])continue;let Q=O?1:-1,B=U?1:-1,j=O?1:0,Z=U?1:0,oe=m(O?"px":"nx"),Me=m(U?"pz":"nz"),q=oe||Me?1-a:1,ae=ne=>Gl(r,e,t,n,[Q,0,0],[0,1,0],ne?1:-1,[0,0,1],B),ce=(ne,ie)=>{let _e=[e+j-Q*a*(1-Math.cos(ne)),t+ie,n+Z-B*a*(1-Math.sin(ne))],He=[Q*Math.cos(ne),0,B*Math.sin(ne)];return cn(s,_e,He,ae(ie>.5),k(_e),x?ln(x,O?.97:.03,ie):[0,0],C,.82)};for(let ne=0;ne<l;ne+=1){let ie=ne/l*Math.PI/2,_e=(ne+1)/l*Math.PI/2,He=[Q*Math.cos((ie+_e)/2),0,B*Math.sin((ie+_e)/2)];o.quad(ce(ie,0),ce(_e,0),ce(ie,q),ce(_e,q),He)}if(oe||Me){let ne=[e+j-Q*a,t+1-a,n+Z-B*a],ie=1/Math.sqrt(3),_e=[Q*ie,ie,B*ie],He=[ne[0]+_e[0]*a,ne[1]+_e[1]*a,ne[2]+_e[2]*a],be=D[O][U],Ge=(Fe,Xe)=>cn(s,Fe,Xe,be,k(Fe),A?ln(A,Fe[0]-e,1-(Fe[2]-n)):[0,0],S,1),Ke=[],Be=[e+(oe?O?1-a:a:j),t+1,n+(Me?U?1-a:a:Z)];if(Ke.push(Ge(Be,[0,1,0])),Me)for(let Fe=0;Fe<=l;Fe+=1){let Xe=Fe/l*Math.PI/2;Ke.push(Ge([ne[0],t+1-a+a*Math.cos(Xe),n+Z+B*(a*Math.sin(Xe)-a)],[0,Math.cos(Xe),B*Math.sin(Xe)]))}for(let Fe=l;Fe>=0;Fe-=1){let Xe=Fe/l*Math.PI/2;Ke.push(Ge([ne[0]+Q*a*Math.cos(Xe),t+1-a,n+Z+B*(a*Math.sin(Xe)-a)],[Q*Math.cos(Xe),0,B*Math.sin(Xe)]))}if(oe)for(let Fe=l;Fe>=0;Fe-=1){let Xe=Fe/l*Math.PI/2;Ke.push(Ge([e+j+Q*(a*Math.sin(Xe)-a),t+1-a+a*Math.cos(Xe),ne[2]],[Q*Math.sin(Xe),Math.cos(Xe),0]))}let at=Ke.filter((Fe,Xe)=>{if(Xe===0)return!0;let st=Ke[Xe-1].p;return Math.abs(Fe.p[0]-st[0])+Math.abs(Fe.p[1]-st[1])+Math.abs(Fe.p[2]-st[2])>1e-9});if(at.length>1){let Fe=at[0].p,Xe=at[at.length-1].p;Math.abs(Fe[0]-Xe[0])+Math.abs(Fe[1]-Xe[1])+Math.abs(Fe[2]-Xe[2])<=1e-9&&at.pop()}at.length>=3&&o.fan(Ge(He,_e),at,_e)}}i.lip&&d&&s.lips&&Pv(s,e,t,n,i,{rimOf:m,topAO:D,sideRect:v,flatSideTop:L})}function Vl(s,e,t,n,i){let r=s.v(...e.p,...e.n,...e.c,...e.uv),o=s.v(...t.p,...t.n,...t.c,...t.uv),a=s.v(...n.p,...n.n,...n.c,...n.uv);Kh(e.p,t.p,n.p,i)?s.tri(r,o,a):s.tri(r,a,o)}function Iv(s){let e=Rv.map(([n,i])=>({o:n,v:s+i})),t=[];for(let n=0;n<e.length-1;n+=1){let i=e[n+1].o-e[n].o,r=e[n+1].v-e[n].v,o=Math.hypot(r,i)||1;t.push([r/o,i/o])}return e.map((n,i)=>{let r=t[Math.max(0,i-1)],o=t[Math.min(t.length-1,i)],a=r[0]+o[0],l=r[1]+o[1],c=Math.hypot(a,l)||1;return{...n,no:a/c,nu:l/c}})}function Pv(s,e,t,n,i,{rimOf:r,topAO:o,sideRect:a}){let{world:l}=s,c=s.opaqueB,h=s.r>0?s.r:.015,u=Iv(h),d=Pn(i.colors.sideTop||i.colors.side),f=y=>Io(s.seed,y[0],y[2]),p=[{key:"px",outAxis:0,outSign:1,alongAxis:2,c0:[1,0],c1:[1,1]},{key:"nx",outAxis:0,outSign:-1,alongAxis:2,c0:[0,0],c1:[0,1]},{key:"pz",outAxis:2,outSign:1,alongAxis:0,c0:[0,1],c1:[1,1]},{key:"nz",outAxis:2,outSign:-1,alongAxis:0,c0:[1,0],c1:[0,0]}],_=(y,A)=>`${y},${A}`,m=new Set;for(let y of[0,1])for(let A of[0,1]){let v=y?1:-1,b=A?1:-1,E=y?"px":"nx",x=A?"pz":"nz";r(E)&&r(x)&&!Ht(l,e+v,t,n+b)&&m.add(_(y,A))}let g=(y,A,v,b)=>{let E=[e,t,n],x=y.outAxis===0?e:n;E[y.outAxis]=(y.outSign>0?x+1:x)+y.outSign*v.o,E[y.alongAxis]=(y.alongAxis===0?e:n)+A,E[1]=t+1-v.v;let S=[0,v.nu,0];S[y.outAxis]=y.outSign*v.no;let C=(b[0]+(b[1]-b[0])*A)*(1-.13*(v.v/.26));return cn(s,E,S,C,f(E),a?ln(a,E[y.alongAxis]-Math.floor(E[y.alongAxis]),1-v.v/.26*.38):[0,0],d,1)};for(let y of p){if(!r(y.key))continue;let A=[o[y.c0[0]][y.c0[1]],o[y.c1[0]][y.c1[1]]],v=[0,1].map(E=>u.map(x=>g(y,E,x,A)));for(let E=0;E<u.length-1;E+=1){let x=u[E+1],S=[0,x.nu,0];S[y.outAxis]=y.outSign*x.no,c.quad(v[0][E],v[1][E],v[0][E+1],v[1][E+1],S)}let b={px:[1,0],nx:[-1,0],pz:[0,1],nz:[0,-1]}[y.key];for(let E of[0,1]){let x=E===0?y.c0:y.c1;if(m.has(_(x[0],x[1])))continue;let S=[e,t,n];S[y.alongAxis]+=E===0?-1:1;let C=l.get(S[0],S[1],S[2]),R=C!==Y.AIR?Dt(C):null;if(R&&R.lip&&!Ht(l,S[0],S[1]+1,S[2])&&Pp(l,S[0],S[1],S[2],b[0],b[1]))continue;let L=v[E],D=[0,0,0];for(let U of L)D[0]+=U.p[0]/L.length,D[1]+=U.p[1]/L.length,D[2]+=U.p[2]/L.length;let k=[0,0,0];k[y.alongAxis]=1;let I=E===0?1:-1;D[y.alongAxis]+=k[y.alongAxis]*I*.012;let W=[0,0,0];W[y.alongAxis]=E===0?-1:1;let O={p:D,n:W,c:L[0].c,uv:L[0].uv};c.fan(O,L,W)}}for(let y of m){let[A,v]=y.split(",").map(Number),b=A?1:-1,E=v?1:-1,x=A?1:0,S=v?1:0,C=[0,0,E],R=[b,0,0],L=o[A][v],D=Math.max(1,s.S),k=W=>{let O=[C[0]*Math.cos(W)+R[0]*Math.sin(W),0,C[2]*Math.cos(W)+R[2]*Math.sin(W)];return u.map(U=>{let Q=[e+x+O[0]*U.o,t+1-U.v,n+S+O[2]*U.o],B=[O[0]*U.no,U.nu,O[2]*U.no];return cn(s,Q,B,L*(1-.13*(U.v/.26)),f(Q),a?ln(a,.5+W/(Math.PI/2)*.4,1-U.v/.26*.38):[0,0],d,1)})},I=k(0);for(let W=1;W<=D;W+=1){let O=W/D*Math.PI/2,U=k(O),Q=[C[0]*Math.cos(O-.2)+R[0]*Math.sin(O-.2),0,C[2]*Math.cos(O-.2)+R[2]*Math.sin(O-.2)];for(let B=0;B<u.length-1;B+=1)u[B].o===0?Vl(c,U[B],I[B+1],U[B+1],Q):u[B+1].o===0?Vl(c,I[B],U[B],I[B+1],Q):c.quad(I[B],U[B],I[B+1],U[B+1],Q);I=U}}}function Zh(s,e,t,n,i,r,{skip:o=new Set,cull:a=!0}={}){let{world:l}=s,c=s.opaqueB,[h,u,d,f,p,_]=r,m={top:Ln(Cn(i,"top")),side:Ln(Cn(i,"side")),bottom:Ln(Cn(i,"bottom"))},g={top:Pn(i.colors.top),side:Pn(i.colors.side),bottom:Pn(i.colors.bottom)},y=b=>Io(s.seed,b[0],b[2]),A=(b,E,x,S,C,R,L,D)=>{let k=[e+b,t+E,n+x],I=m[C];return cn(s,k,S,1,y(k),I?ln(I,R,L):[0,0],g[C],D)},v=[{key:"py",pick:"top",shade:1,ref:[0,1,0],nb:[0,1,0],pts:[[h,p,_],[f,p,_],[h,p,d],[f,p,d]],uv:b=>[(b[0]-h)/(f-h),1-(b[2]-d)/(_-d)]},{key:"ny",pick:"bottom",shade:.55,ref:[0,-1,0],nb:[0,-1,0],pts:[[h,u,d],[f,u,d],[h,u,_],[f,u,_]],uv:b=>[(b[0]-h)/(f-h),(b[2]-d)/(_-d)]},{key:"px",pick:"side",shade:.82,ref:[1,0,0],nb:[1,0,0],pts:[[f,u,_],[f,u,d],[f,p,_],[f,p,d]],uv:b=>[1-(b[2]-d)/(_-d),(b[1]-u)/(p-u)]},{key:"nx",pick:"side",shade:.82,ref:[-1,0,0],nb:[-1,0,0],pts:[[h,u,d],[h,u,_],[h,p,d],[h,p,_]],uv:b=>[(b[2]-d)/(_-d),(b[1]-u)/(p-u)]},{key:"pz",pick:"side",shade:.7,ref:[0,0,1],nb:[0,0,1],pts:[[h,u,_],[f,u,_],[h,p,_],[f,p,_]],uv:b=>[(b[0]-h)/(f-h),(b[1]-u)/(p-u)]},{key:"nz",pick:"side",shade:.7,ref:[0,0,-1],nb:[0,0,-1],pts:[[f,u,d],[h,u,d],[f,p,d],[h,p,d]],uv:b=>[1-(b[0]-h)/(f-h),(b[1]-u)/(p-u)]}];for(let b of v){if(o.has(b.key)||a&&Ht(l,e+b.nb[0],t+b.nb[1],n+b.nb[2]))continue;let E=b.pts.map(x=>A(x[0],x[1],x[2],b.ref,b.pick,...b.uv(x),b.shade));c.quad(E[0],E[1],E[2],E[3],b.ref)}}function Lv(s,e,t,n,i){Zh(s,e,t,n,i,[0,0,0,1,.5,1])}function Nv(s,e,t,n,i){Zh(s,e,t,n,i,[0,0,.5,1,.5,1],{skip:new Set(["nz","py"])}),Zh(s,e,t,n,i,[0,0,0,1,1,.5],{skip:new Set(["pz","ny"])});let r=s.opaqueB,o=Ln(Cn(i,"top")),a=Ln(Cn(i,"side")),l=Pn(i.colors.top),c=Pn(i.colors.side),h=f=>Io(s.seed,f[0],f[2]),u=(f,p,_,m,g,y,A,v)=>{let b=[e+f,t+p,n+_];return cn(s,b,m,1,h(b),o?ln(o,g,y):[0,0],A,v)};r.quad(u(0,.5,1,[0,1,0],0,0,l,1),u(1,.5,1,[0,1,0],1,0,l,1),u(0,.5,.5,[0,1,0],0,.5,l,1),u(1,.5,.5,[0,1,0],1,.5,l,1),[0,1,0]);let d=(f,p,_,m,g,y,A,v)=>{let b=[e+f,t+p,n+_];return cn(s,b,m,1,h(b),a?ln(a,g,y):[0,0],A,v)};r.quad(d(0,.5,.5,[0,0,1],0,.5,c,.7),d(1,.5,.5,[0,0,1],1,.5,c,.7),d(0,1,.5,[0,0,1],0,1,c,.7),d(1,1,.5,[0,0,1],1,1,c,.7),[0,0,1])}function Dv(s,e,t,n,i){let r=s.opaqueB,o=Ln(Cn(i,"top")),a=Ln(Cn(i,"side")),l=Ln(Cn(i,"bottom")),c=Pn(i.colors.top),h=Pn(i.colors.side),u=p=>Io(s.seed,p[0],p[2]),d=(p,_,m,g,y,A,v,b,E)=>{let x=[e+p,t+_,n+m];return cn(s,x,g,1,u(x),y?ln(y,A,v):[0,0],b,E)},f=Math.SQRT1_2;r.quad(d(0,0,1,[0,f,f],o,0,0,c,1),d(1,0,1,[0,f,f],o,1,0,c,1),d(0,1,0,[0,f,f],o,0,.7071,c,1),d(1,1,0,[0,f,f],o,1,.7071,c,1),[0,f,f]),r.quad(d(0,0,0,[0,0,-1],a,0,0,h,.7),d(1,0,0,[0,0,-1],a,1,0,h,.7),d(0,1,0,[0,0,-1],a,0,1,h,.7),d(1,1,0,[0,0,-1],a,1,1,h,.7),[0,0,-1]),Vl(r,d(0,0,0,[-1,0,0],l,0,0,h,.82),d(0,0,1,[-1,0,0],l,1,0,h,.82),d(0,1,0,[-1,0,0],l,0,1,h,.82),[-1,0,0]),Vl(r,d(1,0,1,[1,0,0],l,1,0,h,.82),d(1,0,0,[1,0,0],l,0,0,h,.82),d(1,1,0,[1,0,0],l,0,1,h,.82),[1,0,0]),Ht(s.world,e,t-1,n)||r.quad(d(0,0,0,[0,-1,0],l,0,0,h,.55),d(1,0,0,[0,-1,0],l,1,0,h,.55),d(0,0,1,[0,-1,0],l,0,1,h,.55),d(1,0,1,[0,-1,0],l,1,1,h,.55),[0,-1,0])}var br=[.33,.71,.64],Xh=[.05,.33,.46],Ov=[.88,.96,.93];function Uv(s,e,t,n,i){let{world:r}=s,o=s.waterB,a=t;for(;r.get(e,a,n)===Y.WATER;)a-=1;let l=t+1-(a+1),c=h=>[h.O,[h.O[0]+h.U[0],h.O[1]+h.U[1],h.O[2]+h.U[2]],[h.O[0]+h.V[0],h.O[1]+h.V[1],h.O[2]+h.V[2]],[h.O[0]+h.U[0]+h.V[0],h.O[1]+h.U[1]+h.V[1],h.O[2]+h.U[2]+h.V[2]]];for(let h of qh){let u=e+h.dir[0],d=t+h.dir[1],f=n+h.dir[2],p=r.get(u,d,f);if(Vh(p)||p===Y.WATER)continue;let _=o.positions.length/3,m=c(h);for(let g=0;g<4;g+=1){let y=m[g],A=[e+y[0],t+y[1],n+y[2]],v=y[1]===1,b=l+(v?0:.7),E=Math.min(1,Math.max(0,(b-.4)/1.7)),x=[br[0]+(Xh[0]-br[0])*E,br[1]+(Xh[1]-br[1])*E,br[2]+(Xh[2]-br[2])*E];if(v&&h.pick==="top"){let S=y[0]?1:-1,C=y[2]?1:-1;(Ht(r,e+S,t,n)||Ht(r,e,t,n+C)||Ht(r,e+S,t,n+C)||Ht(r,e+S,t+1,n)||Ht(r,e,t+1,n+C))&&(x=x.map((L,D)=>L+(Ov[D]-L)*.45))}o.positions.push(A[0],A[1],A[2]),o.normals.push(h.dir[0],h.dir[1],h.dir[2]),o.colors.push(x[0],x[1],x[2]),h.pick==="top"||h.pick==="bottom"?o.uvs.push(A[0]*.35,A[2]*.35):h.dir[0]!==0?o.uvs.push(A[2]*.35,A[1]*.35):o.uvs.push(A[0]*.35,A[1]*.35)}o.indices.push(_,_+1,_+2,_+2,_+1,_+3)}}function Lp(s,e,t={}){let n={world:s,seed:s.seed|0,textured:t.textured!==!1,S:t.cornerSegments==null?2:t.cornerSegments,r:0,lips:t.lips!==!1,opaqueB:new Yh,waterB:null};n.r=n.S>0?t.cornerRadius==null?wv:t.cornerRadius:0;let i={positions:[],normals:[],colors:[],uvs:[],indices:[]};n.waterB=i;let r=e.coord.x*gt,o=e.coord.y*gt,a=e.coord.z*gt;for(let l=0;l<gt;l+=1)for(let c=0;c<gt;c+=1)for(let h=0;h<gt;h+=1){let u=Wh(e,h,l,c);if(u===Y.AIR)continue;let d=Dt(u),f=r+h,p=o+l,_=a+c;if(d.liquid){Uv(n,f,p,_,d);continue}let m=d.shape||"cube";m==="slab"?Lv(n,f,p,_,d):m==="wedge"?Dv(n,f,p,_,d):m==="steps"?Nv(n,f,p,_,d):Cv(n,f,p,_,d)}return{opaque:n.opaqueB.finish(),water:{positions:new Float32Array(i.positions),normals:new Float32Array(i.normals),colors:new Float32Array(i.colors),uvs:new Float32Array(i.uvs),indices:new Uint32Array(i.indices)}}}var L1=Object.freeze(["voxel-opaque","voxel-water"]),Fv=Object.freeze([.4,.7,1]),zv=.7,$h=Object.freeze({albedo:"terrain_albedo.png",normal:"terrain_normal.png",roughness:"terrain_roughness.png"});function Bv(){let e=document.createElement("canvas");e.width=128,e.height=128;let t=e.getContext("2d");t.fillStyle="#dcebe7",t.fillRect(0,0,128,128);let n=1234567,i=()=>(n=Math.imul(n^n>>>15,2246822519)>>>0,((n^n>>>13)>>>0)/4294967296);for(let o=0;o<46;o+=1){let a=i()*128,l=14+i()*42,c=i()*128,h=t.createLinearGradient(c,a,c+l,a);h.addColorStop(0,"rgba(255,255,255,0)"),h.addColorStop(.5,"rgba(255,255,255,0.4)"),h.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=h,t.fillRect(c,a,l,1.6+i()*1.6)}let r=new Jr(e);return r.wrapS=fn,r.wrapT=fn,r.colorSpace=ft,r}var Wl=class{constructor(){this.materials=new Map,this.terrainStatus="pending",this.terrainTextures=null,this.normalStrength=zv,this.flowTexture=Bv(),this.materials.set("voxel-opaque",new Jn({vertexColors:!0})),this.materials.set("voxel-water",new ro({vertexColors:!0,transparent:!0,opacity:.82,depthWrite:!1,shininess:60,specular:new Ee(7317664),map:this.flowTexture})),this.materials.set("placeholder",new Jn({color:13421772}))}async prepareTerrain(e="/world/terrain/"){let t=new _s,n=i=>new Promise((r,o)=>{t.load(e+i,r,void 0,o)});try{let[i,r,o]=await Promise.all([n($h.albedo),n($h.normal),n($h.roughness)]);for(let l of[i,r,o])l.wrapS=fn,l.wrapT=fn,l.anisotropy=4;i.colorSpace=ft,r.colorSpace=Rn,o.colorSpace=Rn,this.terrainTextures={albedo:i,normal:r,roughness:o};let a=this.materials.get("voxel-opaque");this.materials.set("voxel-opaque",new Ti({map:i,normalMap:r,normalScale:new Le(this.normalStrength,this.normalStrength),roughnessMap:o,roughness:1,metalness:0,vertexColors:!0})),a&&a.dispose(),this.terrainStatus="atlas"}catch(i){this.terrainStatus="fallback-flat",console.warn("[orbit3d] \u5730\u5F62\u56FE\u96C6\u52A0\u8F7D\u5931\u8D25\uFF0C\u964D\u7EA7\u4E3A\u5360\u4F4D\u8272\u6750\u8D28\uFF08fallback-flat\uFF09",i)}return this.terrainStatus}setNormalStrength(e){if(!Fv.includes(e))return this.normalStrength;this.normalStrength=e;let t=this.materials.get("voxel-opaque");return t&&t.normalScale&&t.normalScale.set(e,e),this.normalStrength}get(e){let t=this.materials.get(e);if(!t)throw new Error(`\u672A\u767B\u8BB0\u7684\u6750\u8D28\uFF1A${e}`);return t}dispose(){for(let e of this.materials.values())e.dispose();if(this.materials.clear(),this.terrainTextures){for(let e of Object.values(this.terrainTextures))e.dispose();this.terrainTextures=null}this.flowTexture&&(this.flowTexture.dispose(),this.flowTexture=null)}};function xt(s,e,t,n){let i=s|0;return i=Math.imul(i^(e|0),374761393),i=Math.imul(i^(t|0),668265263),i=Math.imul(i^(n|0),974634211),i=i^i>>>13|0,((i^i>>>16)>>>0)/4294967296}var Np=[6924367,8172638,6068805,8830314],Dp=[16181153,15907014,16777215,15240352],Op=[12170148,11051668,13025456],Up=[9070660,7951930,9728332],Fp=[6136398,7189340,5215296,6794325];function Po(s,e,t){let n=new ps(s,e,t.length),i=new Oe,r=new Ct,o=new mn,a=new Ee;return t.forEach((l,c)=>{o.set(l.rx||0,l.ry||0,l.rz||0),r.setFromEuler(o),i.compose(new F(l.x,l.y,l.z),r,new F(l.s,l.sy||l.s,l.s)),n.setMatrixAt(c,i),n.setColorAt(c,a.setHex(l.color))}),n.instanceMatrix.needsUpdate=!0,n.instanceColor&&(n.instanceColor.needsUpdate=!0),n.castShadow=!1,n.receiveShadow=!0,n}function zp(s,{density:e=1}={}){let t=new pt;t.name="decorations";let n=Array.isArray(s.decorSpots)?s.decorSpots:[],i=s.seed|0,r=[],o=[],a=[],l=[],c=[];for(let u of n){if(xt(i,u.x,u.z,991)>e)continue;let d=u.x+.5,f=u.z+.5,p=u.topY+1;if(u.kind==="tree"){let _=.9+xt(i,u.x,u.z,21)*.5;l.push({x:d,y:p+.55*_,z:f,ry:xt(i,u.x,u.z,22)*Math.PI,s:_,color:Up[Math.floor(xt(i,u.x,u.z,23)*Up.length)]}),c.push({x:d,y:p+1.62*_,z:f,ry:xt(i,u.x,u.z,24)*Math.PI,s:_*(.9+xt(i,u.x,u.z,25)*.3),color:Fp[Math.floor(xt(i,u.x,u.z,26)*Fp.length)]});continue}if(u.kind==="tuft"){let _=3+Math.floor(xt(i,u.x,u.z,1)*3);for(let m=0;m<_;m+=1)r.push({x:d+(xt(i,u.x*3+m,u.z,2)-.5)*.62,y:p+.13,z:f+(xt(i,u.x,u.z*3+m,3)-.5)*.62,ry:xt(i,u.x+m,u.z,4)*Math.PI,s:.75+xt(i,u.x,u.z+m,5)*.6,color:Np[Math.floor(xt(i,u.x+m,u.z,6)*Np.length)]})}else if(u.kind==="flower"){let _=2+Math.floor(xt(i,u.x,u.z,7)*2);for(let m=0;m<_;m+=1)o.push({x:d+(xt(i,u.x*5+m,u.z,8)-.5)*.55,y:p+.17,z:f+(xt(i,u.x,u.z*5+m,9)-.5)*.55,s:.8+xt(i,u.x,u.z+m,10)*.5,color:Dp[Math.floor(xt(i,u.x+m,u.z,11)*Dp.length)]})}else{let _=2+Math.floor(xt(i,u.x,u.z,12)*2);for(let m=0;m<_;m+=1)a.push({x:d+(xt(i,u.x*7+m,u.z,13)-.5)*.6,y:p+.03,z:f+(xt(i,u.x,u.z*7+m,14)-.5)*.6,ry:xt(i,u.x+m,u.z,15)*Math.PI,s:.7+xt(i,u.x,u.z+m,16)*.7,sy:.4,color:Op[Math.floor(xt(i,u.x+m,u.z,17)*Op.length)]})}}let h=()=>new Jn({color:16777215});if(r.length&&t.add(Po(new $n(.15,.3,5),h(),r)),o.length&&t.add(Po(new lr(.075,0),h(),o)),a.length&&t.add(Po(new io(.1,0),h(),a)),l.length){let u=Po(new qi(.09,.14,1.1,6),h(),l);u.castShadow=!0,t.add(u);let d=Po(new lr(.85,0),h(),c);d.castShadow=!0,t.add(d)}return t.userData.counts={tuft:r.length,flower:o.length,pebble:a.length,tree:l.length,instances:r.length+o.length+a.length+l.length+c.length},t}function jh(s){s&&s.traverse(e=>{e.geometry&&e.geometry.dispose(),e.material&&e.material.dispose()})}var B1=Object.freeze({name:"rendering",stage:"20.2B",dependsOn:Object.freeze(["engine","voxel","assets"])}),k1=Object.freeze(["low","medium","high"]),Rs=Object.freeze({low:{dprCap:1,shadows:!1,shadowMapSize:0,antialias:!1,cornerSegments:1,decorDensity:.45},medium:{dprCap:1.5,shadows:!0,shadowMapSize:1024,antialias:!0,cornerSegments:2,decorDensity:.75},high:{dprCap:2,shadows:!0,shadowMapSize:2048,antialias:!0,cornerSegments:3,decorDensity:1}}),Xl=class{constructor(e,{quality:t="medium"}={}){this.canvas=e,this.quality=Rs[t]?t:"medium",this.materials=new Wl,this.chunkMeshes=new Map,this.decorations=null,this.disposed=!1,this._flowT=0,this.meshOptions={textured:!1,cornerSegments:Rs[this.quality].cornerSegments,lips:!0},this._buildThree(),this._buildScene()}async prepare(){let e=await this.materials.prepareTerrain();return this.meshOptions.textured=e==="atlas",e}materialStatus(){return{terrain:this.materials.terrainStatus,textured:this.meshOptions.textured,cornerSegments:this.meshOptions.cornerSegments,normalStrength:this.materials.normalStrength}}setNormalStrength(e){return this.materials.setNormalStrength(e)}_buildThree(){let e=Rs[this.quality];this.renderer=new Fl({canvas:this.canvas,antialias:e.antialias,powerPreference:"high-performance"}),this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,e.dprCap)),this.renderer.outputColorSpace=ft,this.renderer.toneMapping=xo,this.renderer.toneMappingExposure=1.12,e.shadows&&(this.renderer.shadowMap.enabled=!0,this.renderer.shadowMap.type=Va)}_buildScene(){let e=Rs[this.quality];this.scene=new Wr,this.scene.background=new Ee(10473710),this.scene.fog=new Vr(10473710,60,125);let t=new lo(15135743,7439706,1);this.scene.add(t);let n=new Ss(16771524,2);n.position.set(-18,30,-12),e.shadows&&(n.castShadow=!0,n.shadow.mapSize.set(e.shadowMapSize,e.shadowMapSize),n.shadow.camera.left=-30,n.shadow.camera.right=30,n.shadow.camera.top=30,n.shadow.camera.bottom=-30,n.shadow.camera.far=90,n.shadow.bias=-8e-4),n.target.position.set(16,0,16),this.scene.add(n),this.scene.add(n.target),this.sun=n,this.worldGroup=new pt,this.worldGroup.name="voxel-world",this.scene.add(this.worldGroup),this.entityGroup=new pt,this.entityGroup.name="entities",this.scene.add(this.entityGroup)}buildWorld(e){this.world=e;for(let t of e.allChunks())this.rebuildChunk(e,t);this._buildDecorations()}_buildDecorations(){if(this.decorations&&(this.worldGroup.remove(this.decorations),jh(this.decorations),this.decorations=null),!this.world||!Array.isArray(this.world.decorSpots))return;let e=Rs[this.quality];this.decorations=zp(this.world,{density:e.decorDensity}),this.worldGroup.add(this.decorations)}rebuildChunk(e,t){let n=Co(t.coord);this._removeChunkMeshes(n);let i=Lp(e,t,this.meshOptions),r={};for(let o of["opaque","water"]){let a=i[o];if(!a.indices.length)continue;let l=new Mt;l.setAttribute("position",new yt(a.positions,3)),l.setAttribute("normal",new yt(a.normals,3)),l.setAttribute("color",new yt(a.colors,3)),l.setAttribute("uv",new yt(a.uvs,2)),l.setIndex(new yt(a.indices,1)),l.computeBoundingSphere();let c=new vt(l,this.materials.get(o==="water"?"voxel-water":"voxel-opaque"));c.name=`chunk:${n}:${o}`,c.matrixAutoUpdate=!1,o==="opaque"&&(c.castShadow=!1,c.receiveShadow=!0),this.worldGroup.add(c),r[o]=c}this.chunkMeshes.set(n,r),t.dirty=!1}refreshDirtyChunks(e){let t=0;for(let n of e.allChunks())n.dirty&&(this.rebuildChunk(e,n),t+=1);return t}_removeChunkMeshes(e){let t=this.chunkMeshes.get(e);if(t){for(let n of Object.values(t))this.worldGroup.remove(n),n.geometry.dispose();this.chunkMeshes.delete(e)}}setSize(e,t){this.renderer.setSize(e,t,!1)}setQuality(e){if(!Rs[e]||e===this.quality)return;this.quality=e;let t=Rs[e];this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,t.dprCap)),this.renderer.shadowMap.enabled=t.shadows,this.sun&&(this.sun.castShadow=t.shadows,t.shadows&&this.sun.shadow.mapSize.x!==t.shadowMapSize&&(this.sun.shadow.mapSize.set(t.shadowMapSize,t.shadowMapSize),this.sun.shadow.map&&(this.sun.shadow.map.dispose(),this.sun.shadow.map=null)));for(let n of this.materials.materials.values())n.needsUpdate=!0;if(this.meshOptions.cornerSegments=t.cornerSegments,this.world){for(let n of this.world.allChunks())n.dirty=!0;this.refreshDirtyChunks(this.world),this._buildDecorations()}}update(e){this._flowT+=e;let t=this.materials.flowTexture;t&&t.offset.set(this._flowT*.008%1,this._flowT*.0053%1)}render(e){this.renderer.render(this.scene,e)}info(){let e=this.renderer.info;return{drawCalls:e.render.calls,triangles:e.render.triangles,geometries:e.memory.geometries,textures:e.memory.textures,programs:e.programs?e.programs.length:0}}handleContextRestored(){if(this.world){for(let e of this.world.allChunks())e.dirty=!0;this.refreshDirtyChunks(this.world)}}dispose(){if(!this.disposed){this.disposed=!0,this.decorations&&(jh(this.decorations),this.decorations=null);for(let e of[...this.chunkMeshes.keys()])this._removeChunkMeshes(e);this.scene.traverse(e=>{e.geometry&&e.name&&!e.name.startsWith("chunk:")&&e.geometry.dispose(),e.material&&e.material._ownedByEntity&&e.material.dispose()}),this.materials.dispose(),this.renderer.dispose(),typeof this.renderer.forceContextLoss=="function"&&this.renderer.forceContextLoss()}}};var V1=Object.freeze({name:"terrain",stage:"20.2C",dependsOn:Object.freeze(["voxel"])}),Ot=Object.freeze({x:32,y:16,z:32}),Qh=20261207;function kv(s){let e=s|0;return function(){e=e+1831565813|0;let n=Math.imul(e^e>>>15,1|e);return n=n+Math.imul(n^n>>>7,61|n)^n,((n^n>>>14)>>>0)/4294967296}}function Li(s,e,t){let n=s|0;return n=Math.imul(n^(e|0),374761393),n=Math.imul(n^(t|0),668265263),n=n^n>>>13|0,((n^n>>>16)>>>0)/4294967296}function ql(s){return 16+Math.round(Math.sin(s*.32)*1.6)}var Jh=1,Bp=3,Nn=4,Hv=Object.freeze([20,21]),Dn=Object.freeze({x:5,z:25}),ai=Object.freeze({x0:22,z0:22,x1:30,z1:30});function Tr(s,e,t,n,i){for(let r=0;r<=n;r+=1){let o;r===n?o=i:r>=n-2?o=Y.DIRT:o=Y.STONE,s.set(e,r,t,o,!1)}}function kp(s=Qh){let e=new Zi({sizeX:Ot.x,sizeY:Ot.y,sizeZ:Ot.z,seed:s}),t=kv(s);for(let r=0;r<32;r+=1)for(let o=0;o<32;o+=1){let a=ql(r),l=Math.abs(o-a);if(l<=Jh){Tr(e,o,r,2,Y.SAND),e.set(o,Bp,r,Y.WATER,!1);continue}if(l===Jh+1){Tr(e,o,r,Nn,Y.SAND);continue}let c=Math.max(8-o,0,o-10),h=Math.max(8-r,0,r-10),u=Math.max(c,h);if(u<=2){Tr(e,o,r,Nn+3-u,Y.GRASS);continue}let f=Li(s,o,r)>.86?Nn+1:Nn;Tr(e,o,r,f,Y.GRASS)}for(let r of Hv){let o=ql(r);for(let a=o-3;a<=o+3;a+=1){for(let l=Nn;l<Ot.y;l+=1)e.set(a,l,r,Y.AIR,!1);e.set(a,Nn,r,Y.PLANK,!1),Math.abs(a-o)===2&&e.set(a,Bp,r,Y.STONE,!1)}}for(let r=Dn.z-1;r<=Dn.z+1;r+=1)for(let o=Dn.x-1;o<=Dn.x+1;o+=1){for(let a=Nn+1;a<Ot.y;a+=1)e.set(o,a,r,Y.AIR,!1);Tr(e,o,r,Nn,Y.GRASS)}for(let r=ai.z0;r<=ai.z1;r+=1)for(let o=ai.x0;o<=ai.x1;o+=1){for(let l=Nn+1;l<Ot.y;l+=1)e.set(o,l,r,Y.AIR,!1);Tr(e,o,r,Nn,Y.GRASS),(o===ai.x0||o===ai.x1||r===ai.z0||r===ai.z1)&&e.set(o,Nn,r,Y.PLANK,!1)}let n=0,i=0;for(;n<5&&i<200;){i+=1;let r=2+Math.floor(t()*28),o=2+Math.floor(t()*28);if(Math.abs(r-ql(o))<=3||r>=ai.x0-1&&o>=ai.z0-1||Math.abs(r-Dn.x)<=2&&Math.abs(o-Dn.z)<=2||r<=12&&o<=12)continue;let a=e.columnTop(r,o);a<0||e.get(r,a,o)!==Y.GRASS||(e.set(r,a+1,o,Y.STONE,!1),n+=1)}for(let r=0;r<32;r+=1)for(let[o,a]of[[r,0],[r,31],[0,r],[31,r]]){if(Math.abs(o-ql(a))<=Jh)continue;let l=e.columnTop(o,a);for(let c=l+1;c<=Nn+1;c+=1)e.set(o,c,a,Y.STONE,!1)}return e}var Y1=Object.freeze({name:"terrain-showcase",stage:"20.2A",dependsOn:Object.freeze(["voxel","terrain"])}),Hp="dev-showcase-v1",tu=20261208,Cs=Object.freeze({x:6,z:14});function eu(s){return 21+Math.round(Math.sin(s*.22)*2)}function Yn(s,e,t,n,i,r=null){for(let o=0;o<=n;o+=1){let a;o===n?a=i:r?a=r:o>=n-2?a=Y.DIRT:a=Y.STONE,s.set(e,o,t,a,!1)}}var $i=(s,e,t)=>s>=t.x0&&s<=t.x1&&e>=t.z0&&e<=t.z1,Gv=Object.freeze({terraces:Object.freeze({x0:0,z0:0,x1:8,z1:8}),cliff:Object.freeze({x0:10,z0:0,x1:17,z1:2}),snow:Object.freeze({x0:26,z0:2,x1:30,z1:8}),farmland:Object.freeze({x0:24,z0:16,x1:29,z1:22}),cornerPlatform:Object.freeze({x0:8,z0:18,x1:11,z1:21}),pond:Object.freeze({x0:10,z0:23,x1:16,z1:29}),platform:Object.freeze({x0:11,z0:25,x1:14,z1:27}),buildingReserve:Object.freeze({x0:25,z0:24,x1:29,z1:29}),vegetation:Object.freeze({x0:2,z0:24,x1:7,z1:29})});function Gp(s=tu){let e=new Zi({sizeX:Ot.x,sizeY:Ot.y,sizeZ:Ot.z,seed:s}),t=Gv;for(let r=0;r<32;r+=1)for(let o=0;o<32;o+=1){let a=eu(r),l=Math.abs(o-a);if(l<=1){Yn(e,o,r,2,Y.SAND),e.set(o,3,r,Y.WATER,!1);continue}if(l===2){Yn(e,o,r,4,Y.SAND);continue}if($i(o,r,t.terraces)){let c=Math.max(3-o,0,o-5),h=Math.max(3-r,0,r-5),u=Math.max(c,h);if(u<=2){Yn(e,o,r,7-u,Y.GRASS);continue}}if($i(o,r,t.cliff)){let c=Li(s,o*5+11,r*7+3)>.55;Yn(e,o,r,7,c?Y.MOSS_ROCK:Y.STONE,Y.STONE);continue}if($i(o,r,t.snow)){let c=4;o>=27&&o<=29&&r>=4&&r<=6&&(c=5),o===28&&r===5&&(c=6),Yn(e,o,r,c,Y.SNOW);continue}if($i(o,r,t.pond)){let c=o>=11&&o<=15&&r>=24&&r<=28;Yn(e,o,r,c?2:3,Y.DIRT),e.set(o,c?3:4,r,Y.WATER,!1),c&&e.set(o,4,r,Y.WATER,!1);continue}if($i(o,r,t.cornerPlatform)&&!(o>=10&&r>=20)){Yn(e,o,r,5,Y.GRASS);continue}if($i(o,r,t.farmland)){Yn(e,o,r,4,Y.DIRT);continue}Yn(e,o,r,4,Y.GRASS)}for(let r=17;r<=19;r+=1)for(let o=24;o<=26;o+=1)e.set(o,4,r,Y.FARMLAND_DRY,!1);for(let r=20;r<=22;r+=1)for(let o=27;o<=29;o+=1)e.set(o,4,r,Y.FARMLAND_WET,!1);for(let r of[14,15]){let o=eu(r);for(let a=o-3;a<=o+3;a+=1){for(let l=4;l<Ot.y;l+=1)e.set(a,l,r,Y.AIR,!1);e.set(a,4,r,Y.PLANK,!1),Math.abs(a-o)===2&&e.set(a,3,r,Y.STONE,!1)}}for(let r=t.platform.z0;r<=t.platform.z1;r+=1)for(let o=t.platform.x0;o<=t.platform.x1;o+=1){for(let a=5;a<Ot.y;a+=1)e.set(o,a,r,Y.AIR,!1);Yn(e,o,r,6,Y.STONE_BRICK,Y.STONE)}let n=[[11,25,Y.GRASS_SLOPE],[12,25,Y.STONE_STEPS],[13,25,Y.STONE_PATH],[14,25,Y.GRASS],[11,27,Y.SNOW],[12,27,Y.FARMLAND_DRY],[13,27,Y.MOSS_ROCK],[14,27,Y.STONE_BRICK]];for(let[r,o,a]of n)e.set(r,7,o,a,!1);for(let r=t.buildingReserve.z0;r<=t.buildingReserve.z1;r+=1)for(let o=t.buildingReserve.x0;o<=t.buildingReserve.x1;o+=1)(o===t.buildingReserve.x0||o===t.buildingReserve.x1||r===t.buildingReserve.z0||r===t.buildingReserve.z1)&&e.set(o,4,r,Y.PLANK,!1);for(let r=Cs.z-1;r<=Cs.z+1;r+=1)for(let o=Cs.x-1;o<=Cs.x+1;o+=1){for(let a=5;a<Ot.y;a+=1)e.set(o,a,r,Y.AIR,!1);Yn(e,o,r,4,Y.GRASS)}for(let r=0;r<32;r+=1)for(let[o,a]of[[r,0],[r,31],[0,r],[31,r]]){if(Math.abs(o-eu(a))<=1)continue;let l=e.columnTop(o,a);for(let c=l+1;c<=5;c+=1)e.set(o,c,a,Y.STONE,!1)}let i=[];for(let r=1;r<31;r+=1)for(let o=1;o<31;o+=1){let a=e.columnTop(o,r);if(a!==4||e.get(o,a,r)!==Y.GRASS||Math.abs(o-Cs.x)<=1&&Math.abs(r-Cs.z)<=1||$i(o,r,t.buildingReserve))continue;let l=$i(o,r,t.vegetation);if(Li(s,o*3+1,r*3+7)>(l?.5:.16))continue;let h=Li(s,o*7+13,r*5+29);i.push({x:o,z:r,topY:a,kind:h<.55?"tuft":h<.8?"flower":"pebble"})}return e.spawnPoint={...Cs},e.decorSpots=i,e}var j1=Object.freeze({name:"terrain-home",stage:"20.2C",dependsOn:Object.freeze(["voxel","terrain"])}),Vp="dev-home-v1",iu=20261209,Is=Object.freeze({x:6,z:10}),su=Object.freeze({x:8,z:10}),ru=Object.freeze({x:12,z:5}),ou=Object.freeze({x:11,z:8}),J1=Object.freeze({x:17,z:18}),Vv=Object.freeze({x0:17,z0:9,x1:22,z1:11,label:"\u679C\u6811\u6797"});function nu(s){return 27+Math.round(Math.sin(s*.2)*2)}function Ni(s,e,t,n,i,r=null){for(let o=0;o<=n;o+=1){let a;o===n?a=i:r?a=r:o>=n-2?a=Y.DIRT:a=Y.STONE,s.set(e,o,t,a,!1)}}var ji=(s,e,t)=>s>=t.x0&&s<=t.x1&&e>=t.z0&&e<=t.z1,Wv=Object.freeze({home:Object.freeze({x0:2,z0:2,x1:10,z1:11,label:"\u60C5\u4FA3\u4F4F\u5B85\u533A"}),garden:Object.freeze({x0:12,z0:12,x1:19,z1:19,label:"\u4E2D\u592E\u82B1\u56ED"}),river:Object.freeze({x0:24,z0:0,x1:31,z1:31,label:"\u6CB3\u6D41\u53CA\u6728\u6865"}),farm:Object.freeze({x0:2,z0:20,x1:10,z1:28,label:"\u519C\u7530\u533A"}),forest:Object.freeze({x0:0,z0:12,x1:4,z1:19,label:"\u68EE\u6797\u533A"}),cat:Object.freeze({x0:11,z0:3,x1:15,z1:8,label:"\u732B\u54AA\u6D3B\u52A8\u533A"}),reserve:Object.freeze({x0:17,z0:23,x1:23,z1:29,label:"\u81EA\u7531\u5EFA\u9020\u9884\u7559\u533A"}),highland:Object.freeze({x0:13,z0:1,x1:23,z1:8,label:"\u81EA\u7136\u9AD8\u5730"})});function Wp(s=iu){let e=new Zi({sizeX:Ot.x,sizeY:Ot.y,sizeZ:Ot.z,seed:s}),t=Wv;for(let o=0;o<32;o+=1)for(let a=0;a<32;a+=1){let l=nu(o),c=Math.abs(a-l);if(c<=1){Ni(e,a,o,2,Y.SAND),e.set(a,3,o,Y.WATER,!1);continue}if(c===2){Ni(e,a,o,4,Y.SAND);continue}if(ji(a,o,t.highland)){let h=5;if(a>=15&&a<=21&&o>=3&&o<=6&&(h=6),a>=17&&a<=19&&o>=4&&o<=5&&(h=7),h===7){let u=Li(s,a*3+5,o*3+9)>.5;Ni(e,a,o,h,u?Y.MOSS_ROCK:Y.GRASS)}else Ni(e,a,o,h,Y.GRASS);continue}if(ji(a,o,t.farm)){Ni(e,a,o,4,Y.DIRT);continue}Ni(e,a,o,4,Y.GRASS)}for(let o=21;o<=24;o+=1){for(let a=2;a<=5;a+=1)e.set(a,4,o,Y.FARMLAND_DRY,!1);for(let a=7;a<=10;a+=1)e.set(a,4,o,Y.FARMLAND_WET,!1)}for(let o=2;o<=10;o+=1)Ni(e,o,26,2,Y.SAND),e.set(o,3,26,Y.WATER,!1);for(let o of[15,16]){let a=nu(o);for(let l=a-3;l<=a+3;l+=1){for(let c=4;c<Ot.y;c+=1)e.set(l,c,o,Y.AIR,!1);e.set(l,4,o,Y.PLANK,!1),Math.abs(l-a)===2&&e.set(l,3,o,Y.STONE,!1)}}let n=[],i=(o,a,l,c)=>{for(let h=a;h<=c;h+=1)for(let u=o;u<=l;u+=1)n.push([u,h])};i(5,8,6,14),i(5,14,12,15),i(15,12,16,19),i(12,15,24,16),i(11,20,12,25),i(13,5,14,12);for(let[o,a]of n)e.get(o,4,a)===Y.GRASS&&e.set(o,4,a,Y.SAND,!1);for(let o=4;o<=6;o+=1)for(let a=11;a<=13;a+=1)e.set(a,4,o,Y.SAND,!1);for(let o=7;o<=9;o+=1)for(let a=10;a<=12;a+=1)e.set(a,4,o,Y.PLANK,!1);e.set(11,4,8,Y.SAND,!1);for(let o of[5,6]){for(let a=10;a<=12;a+=1)e.set(a,o,9,Y.PLANK,!1);for(let a of[10,12])for(let l=7;l<=9;l+=1)e.set(a,o,l,Y.PLANK,!1)}for(let o of[17,18])e.set(o,5,18,Y.STONE,!1),e.set(o,6,18,Y.PLANK,!1);for(let o=t.reserve.z0;o<=t.reserve.z1;o+=1)for(let a=t.reserve.x0;a<=t.reserve.x1;a+=1)(a===t.reserve.x0||a===t.reserve.x1||o===t.reserve.z0||o===t.reserve.z1)&&e.set(a,4,o,Y.PLANK,!1);for(let o=3;o<=7;o+=1)for(let a=3;a<=8;a+=1)e.set(a,4,o,Y.PLANK,!1);for(let o=5;o<=7;o+=1){for(let a=3;a<=8;a+=1)for(let l of[3,7]){let c=a===3||a===8;e.set(a,o,l,c?Y.STONE_BRICK:Y.PLANK,!1)}for(let a=4;a<=6;a+=1)for(let l of[3,8])e.set(l,o,a,Y.PLANK,!1)}for(let o of[3,8])for(let a of[3,7])for(let l=5;l<=7;l+=1)e.set(o,l,a,Y.STONE_BRICK,!1);for(let o of[5,6])for(let a of[5,6])e.set(o,a,7,Y.AIR,!1);e.set(3,6,5,Y.AIR,!1),e.set(8,6,5,Y.AIR,!1);for(let o=2;o<=8;o+=1)for(let a=2;a<=9;a+=1)e.set(a,8,o,Y.STONE_BRICK,!1);for(let o=4;o<=6;o+=1)for(let a=4;a<=7;a+=1)e.set(a,9,o,Y.GRASS,!1);for(let o=0;o<32;o+=1)for(let[a,l]of[[o,0],[o,31],[0,o],[31,o]]){if(Math.abs(a-nu(l))<=2)continue;let c=e.columnTop(a,l);c!==null&&c<5?Ni(e,a,l,5,Y.GRASS):c===5&&e.get(a,5,l)!==Y.GRASS&&e.set(a,5,l,Y.GRASS,!1)}for(let o=Is.z-1;o<=Is.z+1;o+=1)for(let a=Is.x-1;a<=Is.x+1;a+=1){for(let l=5;l<Ot.y;l+=1)e.get(a,l,o)!==Y.AIR&&e.set(a,l,o,Y.AIR,!1);Ni(e,a,o,4,Y.GRASS)}let r=[];for(let o=1;o<31;o+=1)for(let a=1;a<31;a+=1){let l=e.columnTop(a,o);if(l===null||e.get(a,l,o)!==Y.GRASS||Math.abs(a-Is.x)<=1&&Math.abs(o-Is.z)<=1)continue;let c=Li(s,a*3+1,o*3+7),h=Li(s,a*7+13,o*5+29),u=a===1||o===1||a===30||o===30;if(ji(a,o,Vv)&&(a+o)%2===0){r.push({x:a,z:o,topY:l,kind:"tree"});continue}if(ji(a,o,t.forest)?c<.5:u?c<.42:c<.045){r.push({x:a,z:o,topY:l,kind:"tree"});continue}if(ji(a,o,t.home)||ji(a,o,t.reserve))continue;let d=ji(a,o,t.garden);c>(d?.55:.85)?r.push({x:a,z:o,topY:l,kind:h<.4?"tuft":h<.85?"flower":"pebble"}):ji(a,o,t.cat)&&h>.6&&r.push({x:a,z:o,topY:l,kind:"pebble"})}return e.spawnPoint={...Is},e.decorSpots=r,e}function au(s,e){if(e===fh)return console.warn("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Geometry already defined as triangles."),s;if(e===_r||e===To){let t=s.getIndex();if(t===null){let r=[],o=s.getAttribute("position");if(o!==void 0){for(let a=0;a<o.count;a++)r.push(a);s.setIndex(r),t=s.getIndex()}else return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Undefined position attribute. Processing not possible."),s}let n=t.count-2,i=[];if(e===_r)for(let r=1;r<=n;r++)i.push(t.getX(0)),i.push(t.getX(r)),i.push(t.getX(r+1));else for(let r=0;r<n;r++)r%2===0?(i.push(t.getX(r)),i.push(t.getX(r+1)),i.push(t.getX(r+2))):(i.push(t.getX(r+2)),i.push(t.getX(r+1)),i.push(t.getX(r)));return i.length/3!==n&&console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unable to generate correct amount of triangles."),s.setIndex(i),s.clearGroups(),s}else return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unknown draw mode:",e),s}function Yl(s){let e=new Map,t=new Map,n=s.clone();return Xp(s,n,function(i,r){e.set(r,i),t.set(i,r)}),n.traverse(function(i){if(!i.isSkinnedMesh)return;let r=i,o=e.get(i),a=o.skeleton.bones;r.skeleton=o.skeleton.clone(),r.bindMatrix.copy(o.bindMatrix),r.skeleton.bones=a.map(function(l){return t.get(l)}),r.bind(r.skeleton,r.bindMatrix)}),n}function Xp(s,e,t){t(s,e);for(let n=0;n<s.children.length;n++)Xp(s.children[n],e.children[n],t)}var Kl=class extends ti{constructor(e){super(e),this.dracoLoader=null,this.ktx2Loader=null,this.meshoptDecoder=null,this.pluginCallbacks=[],this.register(function(t){return new pu(t)}),this.register(function(t){return new mu(t)}),this.register(function(t){return new gu(t)}),this.register(function(t){return new Eu(t)}),this.register(function(t){return new Au(t)}),this.register(function(t){return new wu(t)}),this.register(function(t){return new _u(t)}),this.register(function(t){return new yu(t)}),this.register(function(t){return new vu(t)}),this.register(function(t){return new Su(t)}),this.register(function(t){return new fu(t)}),this.register(function(t){return new Mu(t)}),this.register(function(t){return new xu(t)}),this.register(function(t){return new Tu(t)}),this.register(function(t){return new bu(t)}),this.register(function(t){return new uu(t)}),this.register(function(t){return new Zl(t,$e.EXT_MESHOPT_COMPRESSION)}),this.register(function(t){return new Zl(t,$e.KHR_MESHOPT_COMPRESSION)}),this.register(function(t){return new Ru(t)})}load(e,t,n,i){let r=this,o;if(this.resourcePath!=="")o=this.resourcePath;else if(this.path!==""){let c=Ci.extractUrlBase(e);o=Ci.resolveURL(c,this.path)}else o=Ci.extractUrlBase(e);this.manager.itemStart(e);let a=function(c){i?i(c):console.error(c),r.manager.itemError(e),r.manager.itemEnd(e)},l=new cr(this.manager);l.setPriority(this.priority),l.setCache(this.cache),l.setPath(this.path),l.setResponseType("arraybuffer"),l.setRequestHeader(this.requestHeader),l.setWithCredentials(this.withCredentials),l.load(e,function(c){try{r.parse(c,o,function(h){t(h),r.manager.itemEnd(e)},a)}catch(h){a(h)}},n,a)}setDRACOLoader(e){return this.dracoLoader=e,this}setKTX2Loader(e){return this.ktx2Loader=e,this}setMeshoptDecoder(e){return this.meshoptDecoder=e,this}register(e){return this.pluginCallbacks.indexOf(e)===-1&&this.pluginCallbacks.push(e),this}unregister(e){return this.pluginCallbacks.indexOf(e)!==-1&&this.pluginCallbacks.splice(this.pluginCallbacks.indexOf(e),1),this}parse(e,t,n,i){let r,o={},a={},l=new TextDecoder;if(typeof e=="string")r=JSON.parse(e);else if(e instanceof ArrayBuffer)if(l.decode(new Uint8Array(e,0,4))===$p){try{o[$e.KHR_BINARY_GLTF]=new Cu(e)}catch(u){i&&i(u);return}r=JSON.parse(o[$e.KHR_BINARY_GLTF].content)}else r=JSON.parse(l.decode(e));else r=e;if(r.asset===void 0||r.asset.version[0]<2){i&&i(new Error("THREE.GLTFLoader: Unsupported asset. glTF versions >=2.0 are supported."));return}let c=new Uu(r,{path:t||this.resourcePath||"",crossOrigin:this.crossOrigin,priority:this.priority,cache:this.cache,withCredentials:this.withCredentials,requestHeader:this.requestHeader,manager:this.manager,ktx2Loader:this.ktx2Loader,meshoptDecoder:this.meshoptDecoder});c.fileLoader.setRequestHeader(this.requestHeader);for(let h=0;h<this.pluginCallbacks.length;h++){let u=this.pluginCallbacks[h](c);u.name||console.error("THREE.GLTFLoader: Invalid plugin found: missing name"),a[u.name]=u,o[u.name]=!0}if(r.extensionsUsed)for(let h=0;h<r.extensionsUsed.length;++h){let u=r.extensionsUsed[h],d=r.extensionsRequired||[];switch(u){case $e.KHR_MATERIALS_UNLIT:o[u]=new du;break;case $e.KHR_DRACO_MESH_COMPRESSION:o[u]=new Iu(r,this.dracoLoader);break;case $e.KHR_TEXTURE_TRANSFORM:o[u]=new Pu;break;case $e.KHR_MESH_QUANTIZATION:o[u]=new Lu;break;default:d.indexOf(u)>=0&&a[u]===void 0&&console.warn('THREE.GLTFLoader: Unknown extension "'+u+'".')}}c.setExtensions(o),c.setPlugins(a),c.parse(n,i)}parseAsync(e,t){let n=this;return new Promise(function(i,r){n.parse(e,t,i,r)})}};function Xv(){let s={};return{get:function(e){return s[e]},add:function(e,t){s[e]=t},remove:function(e){delete s[e]},removeAll:function(){s={}}}}function St(s,e,t){let n=s.json.materials[e];return n.extensions&&n.extensions[t]?n.extensions[t]:null}var $e={KHR_BINARY_GLTF:"KHR_binary_glTF",KHR_DRACO_MESH_COMPRESSION:"KHR_draco_mesh_compression",KHR_LIGHTS_PUNCTUAL:"KHR_lights_punctual",KHR_MATERIALS_CLEARCOAT:"KHR_materials_clearcoat",KHR_MATERIALS_DIFFUSE_ROUGHNESS:"KHR_materials_diffuse_roughness",KHR_MATERIALS_DISPERSION:"KHR_materials_dispersion",KHR_MATERIALS_IOR:"KHR_materials_ior",KHR_MATERIALS_SHEEN:"KHR_materials_sheen",KHR_MATERIALS_SPECULAR:"KHR_materials_specular",KHR_MATERIALS_TRANSMISSION:"KHR_materials_transmission",KHR_MATERIALS_IRIDESCENCE:"KHR_materials_iridescence",KHR_MATERIALS_ANISOTROPY:"KHR_materials_anisotropy",KHR_MATERIALS_UNLIT:"KHR_materials_unlit",KHR_MATERIALS_VOLUME:"KHR_materials_volume",KHR_TEXTURE_BASISU:"KHR_texture_basisu",KHR_TEXTURE_TRANSFORM:"KHR_texture_transform",KHR_MESH_QUANTIZATION:"KHR_mesh_quantization",KHR_MATERIALS_EMISSIVE_STRENGTH:"KHR_materials_emissive_strength",EXT_MATERIALS_BUMP:"EXT_materials_bump",EXT_TEXTURE_WEBP:"EXT_texture_webp",EXT_TEXTURE_AVIF:"EXT_texture_avif",EXT_MESHOPT_COMPRESSION:"EXT_meshopt_compression",KHR_MESHOPT_COMPRESSION:"KHR_meshopt_compression",EXT_MESH_GPU_INSTANCING:"EXT_mesh_gpu_instancing"},uu=class{constructor(e){this.parser=e,this.name=$e.KHR_LIGHTS_PUNCTUAL,this.cache={refs:{},uses:{}}}_markDefs(){let e=this.parser,t=this.parser.json.nodes||[];for(let n=0,i=t.length;n<i;n++){let r=t[n];r.extensions&&r.extensions[this.name]&&r.extensions[this.name].light!==void 0&&e._addNodeRef(this.cache,r.extensions[this.name].light)}}_loadLight(e){let t=this.parser,n="light:"+e,i=t.cache.get(n);if(i)return i;let r=t.json,l=((r.extensions&&r.extensions[this.name]||{}).lights||[])[e],c,h=new Ee(16777215);l.color!==void 0&&h.setRGB(l.color[0],l.color[1],l.color[2],jt);let u=l.range!==void 0?l.range:0;switch(l.type){case"directional":c=new Ss(h),c.target.position.set(0,0,-1),c.add(c.target);break;case"point":c=new uo(h),c.distance=u;break;case"spot":c=new ho(h),c.distance=u,l.spot=l.spot||{},l.spot.innerConeAngle=l.spot.innerConeAngle!==void 0?l.spot.innerConeAngle:0,l.spot.outerConeAngle=l.spot.outerConeAngle!==void 0?l.spot.outerConeAngle:Math.PI/4,c.angle=l.spot.outerConeAngle,c.penumbra=1-l.spot.innerConeAngle/l.spot.outerConeAngle,c.target.position.set(0,0,-1),c.add(c.target);break;default:throw new Error("THREE.GLTFLoader: Unexpected light type: "+l.type)}return c.position.set(0,0,0),li(c,l),l.intensity!==void 0&&(c.intensity=l.intensity),c.name=t.createUniqueName(l.name||"light_"+e),i=Promise.resolve(c),t.cache.add(n,i),i}getDependency(e,t){if(e==="light")return this._loadLight(t)}createNodeAttachment(e){let t=this,n=this.parser,r=n.json.nodes[e],a=(r.extensions&&r.extensions[this.name]||{}).light;return a===void 0?null:this._loadLight(a).then(function(l){return n._getNodeRef(t.cache,a,l)})}},du=class{constructor(){this.name=$e.KHR_MATERIALS_UNLIT}getMaterialType(){return tn}extendParams(e,t,n){let i=[];e.color=new Ee(1,1,1),e.opacity=1;let r=t.pbrMetallicRoughness;if(r){if(Array.isArray(r.baseColorFactor)){let o=r.baseColorFactor;e.color.setRGB(o[0],o[1],o[2],jt),e.opacity=o[3]}r.baseColorTexture!==void 0&&i.push(n.assignTexture(e,"map",r.baseColorTexture,ft))}return Promise.all(i)}},fu=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_EMISSIVE_STRENGTH}extendMaterialParams(e,t){let n=St(this.parser,e,this.name);return n===null||n.emissiveStrength!==void 0&&(t.emissiveIntensity=n.emissiveStrength),Promise.resolve()}},pu=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_CLEARCOAT}getMaterialType(e){return St(this.parser,e,this.name)!==null?Jt:null}extendMaterialParams(e,t){let n=St(this.parser,e,this.name);if(n===null)return Promise.resolve();let i=[];if(n.clearcoatFactor!==void 0&&(t.clearcoat=n.clearcoatFactor),n.clearcoatTexture!==void 0&&i.push(this.parser.assignTexture(t,"clearcoatMap",n.clearcoatTexture)),n.clearcoatRoughnessFactor!==void 0&&(t.clearcoatRoughness=n.clearcoatRoughnessFactor),n.clearcoatRoughnessTexture!==void 0&&i.push(this.parser.assignTexture(t,"clearcoatRoughnessMap",n.clearcoatRoughnessTexture)),n.clearcoatNormalTexture!==void 0&&(i.push(this.parser.assignTexture(t,"clearcoatNormalMap",n.clearcoatNormalTexture)),n.clearcoatNormalTexture.scale!==void 0)){let r=n.clearcoatNormalTexture.scale;t.clearcoatNormalScale=new Le(r,r)}return Promise.all(i)}},mu=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_DIFFUSE_ROUGHNESS}getMaterialType(e){return St(this.parser,e,this.name)!==null?Jt:null}extendMaterialParams(e,t){let n=St(this.parser,e,this.name);if(n===null)return Promise.resolve();let i=[];return t.diffuseRoughness=n.diffuseRoughnessFactor!==void 0?n.diffuseRoughnessFactor:0,n.diffuseRoughnessTexture!==void 0&&i.push(this.parser.assignTexture(t,"diffuseRoughnessMap",n.diffuseRoughnessTexture)),Promise.all(i)}},gu=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_DISPERSION}getMaterialType(e){return St(this.parser,e,this.name)!==null?Jt:null}extendMaterialParams(e,t){let n=St(this.parser,e,this.name);return n===null||(t.dispersion=n.dispersion!==void 0?n.dispersion:0),Promise.resolve()}},xu=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_IRIDESCENCE}getMaterialType(e){return St(this.parser,e,this.name)!==null?Jt:null}extendMaterialParams(e,t){let n=St(this.parser,e,this.name);if(n===null)return Promise.resolve();let i=[];return n.iridescenceFactor!==void 0&&(t.iridescence=n.iridescenceFactor),n.iridescenceTexture!==void 0&&i.push(this.parser.assignTexture(t,"iridescenceMap",n.iridescenceTexture)),n.iridescenceIor!==void 0&&(t.iridescenceIOR=n.iridescenceIor),n.iridescenceThicknessMinimum!==void 0&&(t.iridescenceThicknessMinimum=n.iridescenceThicknessMinimum),n.iridescenceThicknessMaximum!==void 0&&(t.iridescenceThicknessMaximum=n.iridescenceThicknessMaximum),n.iridescenceThicknessTexture!==void 0&&i.push(this.parser.assignTexture(t,"iridescenceThicknessMap",n.iridescenceThicknessTexture)),Promise.all(i)}},_u=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_SHEEN}getMaterialType(e){return St(this.parser,e,this.name)!==null?Jt:null}extendMaterialParams(e,t){let n=St(this.parser,e,this.name);if(n===null)return Promise.resolve();let i=[];if(t.sheenColor=new Ee(0,0,0),t.sheenRoughness=0,t.sheen=1,n.sheenColorFactor!==void 0){let r=n.sheenColorFactor;t.sheenColor.setRGB(r[0],r[1],r[2],jt)}return n.sheenRoughnessFactor!==void 0&&(t.sheenRoughness=n.sheenRoughnessFactor),n.sheenColorTexture!==void 0&&i.push(this.parser.assignTexture(t,"sheenColorMap",n.sheenColorTexture,ft)),n.sheenRoughnessTexture!==void 0&&i.push(this.parser.assignTexture(t,"sheenRoughnessMap",n.sheenRoughnessTexture)),Promise.all(i)}},yu=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_TRANSMISSION}getMaterialType(e){return St(this.parser,e,this.name)!==null?Jt:null}extendMaterialParams(e,t){let n=St(this.parser,e,this.name);if(n===null)return Promise.resolve();let i=[];return n.transmissionFactor!==void 0&&(t.transmission=n.transmissionFactor),n.transmissionTexture!==void 0&&i.push(this.parser.assignTexture(t,"transmissionMap",n.transmissionTexture)),Promise.all(i)}},vu=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_VOLUME}getMaterialType(e){return St(this.parser,e,this.name)!==null?Jt:null}extendMaterialParams(e,t){let n=St(this.parser,e,this.name);if(n===null)return Promise.resolve();let i=[];t.thickness=n.thicknessFactor!==void 0?n.thicknessFactor:0,n.thicknessTexture!==void 0&&i.push(this.parser.assignTexture(t,"thicknessMap",n.thicknessTexture)),t.attenuationDistance=n.attenuationDistance||1/0;let r=n.attenuationColor||[1,1,1];return t.attenuationColor=new Ee().setRGB(r[0],r[1],r[2],jt),Promise.all(i)}},Su=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_IOR}getMaterialType(e){return St(this.parser,e,this.name)!==null?Jt:null}extendMaterialParams(e,t){let n=St(this.parser,e,this.name);return n===null||(t.ior=n.ior!==void 0?n.ior:1.5,t.ior===0&&(t.ior=1e3)),Promise.resolve()}},Mu=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_SPECULAR}getMaterialType(e){return St(this.parser,e,this.name)!==null?Jt:null}extendMaterialParams(e,t){let n=St(this.parser,e,this.name);if(n===null)return Promise.resolve();let i=[];t.specularIntensity=n.specularFactor!==void 0?n.specularFactor:1,n.specularTexture!==void 0&&i.push(this.parser.assignTexture(t,"specularIntensityMap",n.specularTexture));let r=n.specularColorFactor||[1,1,1];return t.specularColor=new Ee().setRGB(r[0],r[1],r[2],jt),n.specularColorTexture!==void 0&&i.push(this.parser.assignTexture(t,"specularColorMap",n.specularColorTexture,ft)),Promise.all(i)}},bu=class{constructor(e){this.parser=e,this.name=$e.EXT_MATERIALS_BUMP}getMaterialType(e){return St(this.parser,e,this.name)!==null?Jt:null}extendMaterialParams(e,t){let n=St(this.parser,e,this.name);if(n===null)return Promise.resolve();let i=[];return t.bumpScale=n.bumpFactor!==void 0?n.bumpFactor:1,n.bumpTexture!==void 0&&i.push(this.parser.assignTexture(t,"bumpMap",n.bumpTexture)),Promise.all(i)}},Tu=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_ANISOTROPY}getMaterialType(e){return St(this.parser,e,this.name)!==null?Jt:null}extendMaterialParams(e,t){let n=St(this.parser,e,this.name);if(n===null)return Promise.resolve();let i=[];return n.anisotropyStrength!==void 0&&(t.anisotropy=n.anisotropyStrength),n.anisotropyRotation!==void 0&&(t.anisotropyRotation=n.anisotropyRotation),n.anisotropyTexture!==void 0&&i.push(this.parser.assignTexture(t,"anisotropyMap",n.anisotropyTexture)),Promise.all(i)}},Eu=class{constructor(e){this.parser=e,this.name=$e.KHR_TEXTURE_BASISU}loadTexture(e){let t=this.parser,n=t.json,i=n.textures[e];if(!i.extensions||!i.extensions[this.name])return null;let r=i.extensions[this.name],o=t.options.ktx2Loader;if(!o){if(n.extensionsRequired&&n.extensionsRequired.indexOf(this.name)>=0)throw new Error("THREE.GLTFLoader: setKTX2Loader must be called before loading KTX2 textures");return null}return t.loadTextureImage(e,r.source,o)}},Au=class{constructor(e){this.parser=e,this.name=$e.EXT_TEXTURE_WEBP}loadTexture(e){let t=this.name,n=this.parser,i=n.json,r=i.textures[e];if(!r.extensions||!r.extensions[t])return null;let o=r.extensions[t],a=i.images[o.source],l=n.textureLoader;if(a.uri){let c=n.options.manager.getHandler(a.uri);c!==null&&(l=c)}return n.loadTextureImage(e,o.source,l)}},wu=class{constructor(e){this.parser=e,this.name=$e.EXT_TEXTURE_AVIF}loadTexture(e){let t=this.name,n=this.parser,i=n.json,r=i.textures[e];if(!r.extensions||!r.extensions[t])return null;let o=r.extensions[t],a=i.images[o.source],l=n.textureLoader;if(a.uri){let c=n.options.manager.getHandler(a.uri);c!==null&&(l=c)}return n.loadTextureImage(e,o.source,l)}},Zl=class{constructor(e,t){this.name=t,this.parser=e}loadBufferView(e){let t=this.parser.json,n=t.bufferViews[e];if(n.extensions&&n.extensions[this.name]){let i=n.extensions[this.name],r=this.parser.getDependency("buffer",i.buffer),o=this.parser.options.meshoptDecoder;if(!o||!o.supported){if(t.extensionsRequired&&t.extensionsRequired.indexOf(this.name)>=0)throw new Error("THREE.GLTFLoader: setMeshoptDecoder must be called before loading compressed files");return null}return r.then(function(a){let l=i.byteOffset||0,c=i.byteLength||0,h=i.count,u=i.byteStride,d=new Uint8Array(a,l,c);return o.decodeGltfBufferAsync?o.decodeGltfBufferAsync(h,u,d,i.mode,i.filter).then(function(f){return f.buffer}):o.ready.then(function(){let f=new ArrayBuffer(h*u);return o.decodeGltfBuffer(new Uint8Array(f),h,u,d,i.mode,i.filter),f})})}else return null}},Ru=class{constructor(e){this.name=$e.EXT_MESH_GPU_INSTANCING,this.parser=e}createNodeMesh(e){let t=this.parser.json,n=t.nodes[e];if(!n.extensions||!n.extensions[this.name]||n.mesh===void 0)return null;let i=t.meshes[n.mesh];for(let c of i.primitives)if(c.mode!==On.TRIANGLES&&c.mode!==On.TRIANGLE_STRIP&&c.mode!==On.TRIANGLE_FAN&&c.mode!==void 0)return null;let o=n.extensions[this.name].attributes,a=[],l={};for(let c in o)a.push(this.parser.getDependency("accessor",o[c]).then(h=>(l[c]=h,l[c])));return a.length<1?null:(a.push(this.parser.createNodeMesh(e)),Promise.all(a).then(c=>{let h=c.pop(),u=h.isGroup?h.children:[h],d=c[0].count,f=[];for(let p of u){let _=new Oe,m=new F,g=new Ct,y=new F(1,1,1),A=new ps(p.geometry,p.material,d);for(let b=0;b<d;b++)l.TRANSLATION&&m.fromBufferAttribute(l.TRANSLATION,b),l.ROTATION&&g.fromBufferAttribute(l.ROTATION,b),l.SCALE&&y.fromBufferAttribute(l.SCALE,b),A.setMatrixAt(b,_.compose(m,g,y));let v=null;for(let b in l)if(b==="_COLOR_0"){let E=l[b];A.instanceColor=new Si(E.array,E.itemSize,E.normalized)}else if(b!=="TRANSLATION"&&b!=="ROTATION"&&b!=="SCALE"){if(v===null){let x=A.geometry;v=new Mt,v.name=x.name;for(let S in x.attributes)v.setAttribute(S,x.attributes[S]);for(let S in x.morphAttributes)v.morphAttributes[S]=x.morphAttributes[S];x.index!==null&&v.setIndex(x.index),v.morphTargetsRelative=x.morphTargetsRelative;for(let S of x.groups)v.addGroup(S.start,S.count,S.materialIndex);x.boundingBox!==null&&(v.boundingBox=x.boundingBox.clone()),x.boundingSphere!==null&&(v.boundingSphere=x.boundingSphere.clone()),v.drawRange.start=x.drawRange.start,v.drawRange.count=x.drawRange.count,v.userData=Object.assign({},x.userData),A.geometry=v}let E=l[b];v.setAttribute(b,new Si(E.array,E.itemSize,E.normalized))}mt.prototype.copy.call(A,p),this.parser.assignFinalMaterial(A),f.push(A)}return h.isGroup?(h.clear(),h.add(...f),h):f[0]}))}},$p="glTF",Lo=12,qp={JSON:1313821514,BIN:5130562},Cu=class{constructor(e){this.name=$e.KHR_BINARY_GLTF,this.content=null,this.body=null;let t=new DataView(e,0,Lo),n=new TextDecoder;if(this.header={magic:n.decode(new Uint8Array(e.slice(0,4))),version:t.getUint32(4,!0),length:t.getUint32(8,!0)},this.header.magic!==$p)throw new Error("THREE.GLTFLoader: Unsupported glTF-Binary header.");if(this.header.version<2)throw new Error("THREE.GLTFLoader: Legacy binary file detected.");let i=this.header.length-Lo,r=new DataView(e,Lo),o=0;for(;o<i;){let a=r.getUint32(o,!0);o+=4;let l=r.getUint32(o,!0);if(o+=4,l===qp.JSON){let c=new Uint8Array(e,Lo+o,a);this.content=n.decode(c)}else if(l===qp.BIN){let c=Lo+o;this.body=e.slice(c,c+a)}o+=a}if(this.content===null)throw new Error("THREE.GLTFLoader: JSON content not found.")}},Iu=class{constructor(e,t){if(!t)throw new Error("THREE.GLTFLoader: No DRACOLoader instance provided.");this.name=$e.KHR_DRACO_MESH_COMPRESSION,this.json=e,this.dracoLoader=t,this.dracoLoader.preload()}decodePrimitive(e,t){let n=this.json,i=this.dracoLoader,r=e.extensions[this.name].bufferView,o=e.extensions[this.name].attributes,a={},l={},c={};for(let h in o){let u=Du[h]||h.toLowerCase();a[u]=o[h]}for(let h in e.attributes){let u=Du[h]||h.toLowerCase();if(o[h]!==void 0){let d=n.accessors[e.attributes[h]],f=Er[d.componentType];c[u]=f.name,l[u]=d.normalized===!0}}return t.getDependency("bufferView",r).then(function(h){return new Promise(function(u,d){i.decodeDracoFile(h,function(f){for(let p in f.attributes){let _=f.attributes[p],m=l[p];m!==void 0&&(_.normalized=m)}u(f)},a,c,jt,d)})})}},Pu=class{constructor(){this.name=$e.KHR_TEXTURE_TRANSFORM}extendTexture(e,t){if((t.texCoord===void 0||t.texCoord===e.channel)&&t.offset===void 0&&t.rotation===void 0&&t.scale===void 0)return e;if(e=e.clone(),t.texCoord!==void 0&&(e.channel=t.texCoord),t.offset!==void 0&&e.offset.fromArray(t.offset),t.rotation!==void 0&&(e.rotation=t.rotation),t.scale!==void 0&&e.repeat.fromArray(t.scale),t.rotation!==void 0){let n=Math.cos(e.rotation),i=Math.sin(e.rotation);e.matrix.set(e.repeat.x*n,e.repeat.y*i,e.offset.x,-e.repeat.x*i,e.repeat.y*n,e.offset.y,0,0,1),e.matrixAutoUpdate=!1}return e.needsUpdate=!0,e}},Lu=class{constructor(){this.name=$e.KHR_MESH_QUANTIZATION}},$l=class extends Qn{constructor(e,t,n,i){super(e,t,n,i)}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,i=this.valueSize,r=e*i*3+i;for(let o=0;o!==i;o++)t[o]=n[r+o];return t}interpolate_(e,t,n,i){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=a*2,c=a*3,h=i-t,u=(n-t)/h,d=u*u,f=d*u,p=e*c,_=p-c,m=-2*f+3*d,g=f-d,y=1-m,A=g-d+u;for(let v=0;v!==a;v++){let b=o[_+v+a],E=o[_+v+l]*h,x=o[p+v+a],S=o[p+v]*h;r[v]=y*b+A*E+m*x+g*S}return r}},qv=new Ct,Nu=class extends $l{interpolate_(e,t,n,i){let r=super.interpolate_(e,t,n,i);return qv.fromArray(r).normalize().toArray(r),r}},On={FLOAT:5126,FLOAT_MAT3:35675,FLOAT_MAT4:35676,FLOAT_VEC2:35664,FLOAT_VEC3:35665,FLOAT_VEC4:35666,LINEAR:9729,REPEAT:10497,SAMPLER_2D:35678,POINTS:0,LINES:1,LINE_LOOP:2,LINE_STRIP:3,TRIANGLES:4,TRIANGLE_STRIP:5,TRIANGLE_FAN:6,UNSIGNED_BYTE:5121,UNSIGNED_SHORT:5123},Er={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},Yp={9728:bt,9729:It,9984:qa,9985:gr,9986:Es,9987:An},Kp={33071:Tn,33648:$s,10497:fn},lu={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16},Du={POSITION:"position",NORMAL:"normal",TANGENT:"tangent",TEXCOORD_0:"uv",TEXCOORD_1:"uv1",TEXCOORD_2:"uv2",TEXCOORD_3:"uv3",COLOR_0:"color",WEIGHTS_0:"skinWeight",JOINTS_0:"skinIndex"},Ji={scale:"scale",translation:"position",rotation:"quaternion",weights:"morphTargetInfluences"},Yv={CUBICSPLINE:void 0,LINEAR:ds,STEP:us},cu={OPAQUE:"OPAQUE",MASK:"MASK",BLEND:"BLEND"};function Kv(s){return s.DefaultMaterial===void 0&&(s.DefaultMaterial=new Ti({color:16777215,emissive:0,metalness:1,roughness:1,transparent:!1,depthTest:!0,side:ni})),s.DefaultMaterial}function Ps(s,e,t){for(let n in t.extensions)s[n]===void 0&&(e.userData.gltfExtensions=e.userData.gltfExtensions||{},e.userData.gltfExtensions[n]=t.extensions[n])}function li(s,e){e.extras!==void 0&&(typeof e.extras=="object"?Object.assign(s.userData,e.extras):console.warn("THREE.GLTFLoader: Ignoring primitive type .extras, "+e.extras))}function Zv(s,e,t){let n=!1,i=!1,r=!1;for(let c=0,h=e.length;c<h;c++){let u=e[c];if(u.POSITION!==void 0&&(n=!0),u.NORMAL!==void 0&&(i=!0),u.COLOR_0!==void 0&&(r=!0),n&&i&&r)break}if(!n&&!i&&!r)return Promise.resolve(s);let o=[],a=[],l=[];for(let c=0,h=e.length;c<h;c++){let u=e[c];if(n){let d=u.POSITION!==void 0?t.getDependency("accessor",u.POSITION):s.attributes.position;o.push(d)}if(i){let d=u.NORMAL!==void 0?t.getDependency("accessor",u.NORMAL):s.attributes.normal;a.push(d)}if(r){let d=u.COLOR_0!==void 0?t.getDependency("accessor",u.COLOR_0):s.attributes.color;l.push(d)}}return Promise.all([Promise.all(o),Promise.all(a),Promise.all(l)]).then(function(c){let h=c[0],u=c[1],d=c[2];return n&&(s.morphAttributes.position=h),i&&(s.morphAttributes.normal=u),r&&(s.morphAttributes.color=d),s.morphTargetsRelative=!0,s})}function $v(s,e){if(s.updateMorphTargets(),e.weights!==void 0)for(let t=0,n=e.weights.length;t<n;t++)s.morphTargetInfluences[t]=e.weights[t];if(e.extras&&Array.isArray(e.extras.targetNames)){let t=e.extras.targetNames;if(s.morphTargetInfluences.length===t.length){s.morphTargetDictionary={};for(let n=0,i=t.length;n<i;n++)s.morphTargetDictionary[t[n]]=n}else console.warn("THREE.GLTFLoader: Invalid extras.targetNames length. Ignoring names.")}}function jv(s){let e,t=s.extensions&&s.extensions[$e.KHR_DRACO_MESH_COMPRESSION];if(t?e="draco:"+t.bufferView+":"+t.indices+":"+hu(t.attributes):e=s.indices+":"+hu(s.attributes)+":"+s.mode,s.targets!==void 0)for(let n=0,i=s.targets.length;n<i;n++)e+=":"+hu(s.targets[n]);return e}function hu(s){let e="",t=Object.keys(s).sort();for(let n=0,i=t.length;n<i;n++)e+=t[n]+":"+s[t[n]]+";";return e}function Ou(s){switch(s){case Int8Array:return 1/127;case Uint8Array:return 1/255;case Int16Array:return 1/32767;case Uint16Array:return 1/65535;default:throw new Error("THREE.GLTFLoader: Unsupported normalized accessor component type.")}}function Jv(s){return s.search(/\.jpe?g($|\?)/i)>0||s.search(/^data\:image\/jpeg/)===0?"image/jpeg":s.search(/\.webp($|\?)/i)>0||s.search(/^data\:image\/webp/)===0?"image/webp":s.search(/\.ktx2($|\?)/i)>0||s.search(/^data\:image\/ktx2/)===0?"image/ktx2":"image/png"}var Qv=new Oe,Uu=class{constructor(e={},t={}){this.json=e,this.extensions={},this.plugins={},this.options=t,this.cache=new Xv,this.associations=new Map,this.primitiveCache={},this.nodeCache={},this.meshCache={refs:{},uses:{}},this.cameraCache={refs:{},uses:{}},this.lightCache={refs:{},uses:{}},this.sourceCache={},this.textureCache={},this.nodeNamesUsed={};let n=!1,i=-1,r=!1,o=-1;if(typeof navigator<"u"&&typeof navigator.userAgent<"u"){let a=navigator.userAgent;n=/^((?!chrome|android).)*safari/i.test(a)===!0;let l=a.match(/Version\/(\d+)/);i=n&&l?parseInt(l[1],10):-1,r=a.indexOf("Firefox")>-1,o=r?a.match(/Firefox\/([0-9]+)\./)[1]:-1}typeof createImageBitmap>"u"||n&&i<17||r&&o<98?(this.textureLoader=new _s(this.options.manager),this.textureLoader.setPriority(this.options.priority),this.textureLoader.setCache(this.options.cache)):(this.textureLoader=new fo(this.options.manager),this.textureLoader.setPriority(this.options.priority),this.textureLoader.setCache(this.options.cache)),this.textureLoader.setCrossOrigin(this.options.crossOrigin),this.textureLoader.setWithCredentials(this.options.withCredentials),this.textureLoader.setRequestHeader(this.options.requestHeader),this.fileLoader=new cr(this.options.manager),this.fileLoader.setPriority(this.options.priority),this.fileLoader.setCache(this.options.cache),this.fileLoader.setResponseType("arraybuffer"),(this.options.withCredentials||this.options.crossOrigin==="use-credentials")&&this.fileLoader.setWithCredentials(!0)}setExtensions(e){this.extensions=e}setPlugins(e){this.plugins=e}parse(e,t){let n=this,i=this.json,r=this.extensions;this.cache.removeAll(),this.nodeCache={},this._invokeAll(function(o){return o._markDefs&&o._markDefs()}),Promise.all(this._invokeAll(function(o){return o.beforeRoot&&o.beforeRoot()})).then(function(){return Promise.all([n.getDependencies("scene"),n.getDependencies("animation"),n.getDependencies("camera")])}).then(function(o){let a={scene:o[0][i.scene||0],scenes:o[0],animations:o[1],cameras:o[2],asset:i.asset,parser:n,userData:{}};return Ps(r,a,i),li(a,i),Promise.all(n._invokeAll(function(l){return l.afterRoot&&l.afterRoot(a)})).then(function(){for(let l of a.scenes)l.updateMatrixWorld();e(a)})}).catch(t)}_markDefs(){let e=this.json.nodes||[],t=this.json.skins||[],n=this.json.meshes||[];for(let i=0,r=t.length;i<r;i++){let o=t[i].joints;for(let a=0,l=o.length;a<l;a++)e[o[a]].isBone=!0}for(let i=0,r=e.length;i<r;i++){let o=e[i];o.mesh!==void 0&&(this._addNodeRef(this.meshCache,o.mesh),o.skin!==void 0&&(n[o.mesh].isSkinnedMesh=!0)),o.camera!==void 0&&this._addNodeRef(this.cameraCache,o.camera)}}_addNodeRef(e,t){t!==void 0&&(e.refs[t]===void 0&&(e.refs[t]=e.uses[t]=0),e.refs[t]++)}_getNodeRef(e,t,n){if(e.refs[t]<=1)return n;let i=n.clone(),r=(o,a)=>{let l=this.associations.get(o);l!=null&&this.associations.set(a,l);for(let[c,h]of o.children.entries())r(h,a.children[c])};return r(n,i),i.name+="_instance_"+e.uses[t]++,i}_invokeOne(e){let t=Object.values(this.plugins);t.push(this);for(let n=0;n<t.length;n++){let i=e(t[n]);if(i)return i}return null}_invokeAll(e){let t=Object.values(this.plugins);t.unshift(this);let n=[];for(let i=0;i<t.length;i++){let r=e(t[i]);r&&n.push(r)}return n}getDependency(e,t){let n=e+":"+t,i=this.cache.get(n);if(!i){switch(e){case"scene":i=this.loadScene(t);break;case"node":i=this._invokeOne(function(r){return r.loadNode&&r.loadNode(t)});break;case"mesh":i=this._invokeOne(function(r){return r.loadMesh&&r.loadMesh(t)});break;case"accessor":i=this.loadAccessor(t);break;case"bufferView":i=this._invokeOne(function(r){return r.loadBufferView&&r.loadBufferView(t)});break;case"buffer":i=this.loadBuffer(t);break;case"material":i=this._invokeOne(function(r){return r.loadMaterial&&r.loadMaterial(t)});break;case"texture":i=this._invokeOne(function(r){return r.loadTexture&&r.loadTexture(t)});break;case"skin":i=this.loadSkin(t);break;case"animation":i=this._invokeOne(function(r){return r.loadAnimation&&r.loadAnimation(t)});break;case"camera":i=this.loadCamera(t);break;default:if(i=this._invokeOne(function(r){return r!=this&&r.getDependency&&r.getDependency(e,t)}),!i)throw new Error("Unknown type: "+e);break}this.cache.add(n,i)}return i}getDependencies(e){let t=this.cache.get(e);if(!t){let n=this,i=this.json[e+(e==="mesh"?"es":"s")]||[];t=Promise.all(i.map(function(r,o){return n.getDependency(e,o)})),this.cache.add(e,t)}return t}loadBuffer(e){let t=this.json.buffers[e],n=this.fileLoader;if(t.type&&t.type!=="arraybuffer")throw new Error("THREE.GLTFLoader: "+t.type+" buffer type is not supported.");if(t.uri===void 0&&e===0)return Promise.resolve(this.extensions[$e.KHR_BINARY_GLTF].body);let i=this.options;return new Promise(function(r,o){n.load(Ci.resolveURL(t.uri,i.path),r,void 0,function(){o(new Error('THREE.GLTFLoader: Failed to load buffer "'+t.uri+'".'))})})}loadBufferView(e){let t=this.json.bufferViews[e];return this.getDependency("buffer",t.buffer).then(function(n){let i=t.byteLength||0,r=t.byteOffset||0;return n.slice(r,r+i)})}loadAccessor(e){let t=this,n=this.json,i=this.json.accessors[e];if(i.bufferView===void 0&&i.sparse===void 0){let o=lu[i.type],a=Er[i.componentType],l=i.normalized===!0,c=new a(i.count*o);return Promise.resolve(new yt(c,o,l))}let r=[];return i.bufferView!==void 0?r.push(this.getDependency("bufferView",i.bufferView)):r.push(null),i.sparse!==void 0&&(r.push(this.getDependency("bufferView",i.sparse.indices.bufferView)),r.push(this.getDependency("bufferView",i.sparse.values.bufferView))),Promise.all(r).then(function(o){let a=o[0],l=lu[i.type],c=Er[i.componentType],h=c.BYTES_PER_ELEMENT,u=h*l,d=i.byteOffset||0,f=i.bufferView!==void 0?n.bufferViews[i.bufferView].byteStride:void 0,p=i.normalized===!0,_,m;if(f&&f!==u){let g=Math.floor(d/f),y="InterleavedBuffer:"+i.bufferView+":"+i.componentType+":"+g+":"+i.count,A=t.cache.get(y);A||(_=new c(a,g*f,i.count*f/h),A=new ir(_,f/h),t.cache.add(y,A)),m=new sr(A,l,d%f/h,p)}else a===null?_=new c(i.count*l):_=new c(a,d,i.count*l),m=new yt(_,l,p);if(i.sparse!==void 0){let g=lu.SCALAR,y=Er[i.sparse.indices.componentType],A=i.sparse.indices.byteOffset||0,v=i.sparse.values.byteOffset||0,b=new y(o[1],A,i.sparse.count*g),E=new c(o[2],v,i.sparse.count*l);a!==null&&(m=new yt(m.array.slice(),m.itemSize,m.normalized)),m.normalized=!1;for(let x=0,S=b.length;x<S;x++){let C=b[x];if(m.setX(C,E[x*l]),l>=2&&m.setY(C,E[x*l+1]),l>=3&&m.setZ(C,E[x*l+2]),l>=4&&m.setW(C,E[x*l+3]),l>=5)throw new Error("THREE.GLTFLoader: Unsupported itemSize in sparse BufferAttribute.")}m.normalized=p}return m})}loadTexture(e){let t=this.json,n=this.options,r=t.textures[e].source,o=t.images[r],a=this.textureLoader;if(o.uri){let l=n.manager.getHandler(o.uri);l!==null&&(a=l)}return this.loadTextureImage(e,r,a)}loadTextureImage(e,t,n){let i=this,r=this.json,o=r.textures[e],a=r.images[t],l=(a.uri||a.bufferView)+":"+o.sampler;if(this.textureCache[l])return this.textureCache[l];let c=this.loadImageSource(t,n).then(function(h){h.flipY=!1,h.name=o.name||a.name||"",h.name===""&&typeof a.uri=="string"&&a.uri.startsWith("data:image/")===!1&&(h.name=a.uri);let d=(r.samplers||{})[o.sampler]||{};return h.magFilter=Yp[d.magFilter]||It,h.minFilter=Yp[d.minFilter]||An,h.wrapS=Kp[d.wrapS]||fn,h.wrapT=Kp[d.wrapT]||fn,h.generateMipmaps=!h.isCompressedTexture&&h.minFilter!==bt&&h.minFilter!==It,i.associations.set(h,{textures:e}),h}).catch(function(){return null});return this.textureCache[l]=c,c}loadImageSource(e,t){let n=this,i=this.json,r=this.options;if(this.sourceCache[e]!==void 0)return this.sourceCache[e].then(d=>d.clone());let o=i.images[e],a=self.URL||self.webkitURL,l=o.uri||"",c=!1,h;if(t.isKTX2Loader===!0&&o.bufferView!==void 0)h=n.getDependency("bufferView",o.bufferView).then(function(d){return new Promise(function(f,p){t.parse(d,f,p)})});else{if(o.bufferView!==void 0)l=n.getDependency("bufferView",o.bufferView).then(function(d){c=!0;let f=new Blob([d],{type:o.mimeType});return l=a.createObjectURL(f),l});else if(o.uri===void 0)throw new Error("THREE.GLTFLoader: Image "+e+" is missing URI and bufferView");h=Promise.resolve(l).then(function(d){return new Promise(function(f,p){let _=f;t.isImageBitmapLoader===!0&&(_=function(m){let g=new Pt(m);g.needsUpdate=!0,f(g)}),t.load(Ci.resolveURL(d,r.path),_,void 0,p)})})}let u=h.then(function(d){return c===!0&&a.revokeObjectURL(l),li(d,o),d.userData.mimeType=o.mimeType||Jv(o.uri),d}).catch(function(d){throw console.error("THREE.GLTFLoader: Couldn't load texture",l),d});return this.sourceCache[e]=u,u}assignTexture(e,t,n,i){let r=this;return this.getDependency("texture",n.index).then(function(o){if(!o)return null;if(n.texCoord!==void 0&&n.texCoord>0&&(o=o.clone(),o.channel=n.texCoord),r.extensions[$e.KHR_TEXTURE_TRANSFORM]){let a=n.extensions!==void 0?n.extensions[$e.KHR_TEXTURE_TRANSFORM]:void 0;if(a){let l=r.associations.get(o);o=r.extensions[$e.KHR_TEXTURE_TRANSFORM].extendTexture(o,a),r.associations.set(o,l)}}return i!==void 0&&(o.colorSpace=i),e[t]=o,o})}assignFinalMaterial(e){let t=e.geometry,n=e.material,i=t.attributes.tangent===void 0,r=t.attributes.color!==void 0,o=t.attributes.normal===void 0;if(e.isPoints){let a="PointsMaterial:"+n.uuid,l=this.cache.get(a);l||(l=new ar,Yt.prototype.copy.call(l,n),l.color.copy(n.color),l.map=n.map,l.sizeAttenuation=!1,this.cache.add(a,l)),n=l}else if(e.isLine){let a="LineBasicMaterial:"+n.uuid,l=this.cache.get(a);l||(l=new Mi,Yt.prototype.copy.call(l,n),l.color.copy(n.color),l.map=n.map,this.cache.add(a,l)),n=l}if(i||r||o){let a="ClonedMaterial:"+n.uuid+":";i&&(a+="derivative-tangents:"),r&&(a+="vertex-colors:"),o&&(a+="flat-shading:");let l=this.cache.get(a);l||(l=n.clone(),r&&(l.vertexColors=!0),o&&(l.flatShading=!0),i&&(l.normalScale&&(l.normalScale.y*=-1),l.clearcoatNormalScale&&(l.clearcoatNormalScale.y*=-1)),this.cache.add(a,l),this.associations.set(l,this.associations.get(n))),n=l}e.material=n}getMaterialType(){return Ti}loadMaterial(e){let t=this,n=this.json,i=this.extensions,r=n.materials[e],o,a={},l=r.extensions||{},c=[];if(l[$e.KHR_MATERIALS_UNLIT]){let u=i[$e.KHR_MATERIALS_UNLIT];o=u.getMaterialType(),c.push(u.extendParams(a,r,t))}else{let u=r.pbrMetallicRoughness||{};if(a.color=new Ee(1,1,1),a.opacity=1,Array.isArray(u.baseColorFactor)){let d=u.baseColorFactor;a.color.setRGB(d[0],d[1],d[2],jt),a.opacity=d[3]}u.baseColorTexture!==void 0&&c.push(t.assignTexture(a,"map",u.baseColorTexture,ft)),a.metalness=u.metallicFactor!==void 0?u.metallicFactor:1,a.roughness=u.roughnessFactor!==void 0?u.roughnessFactor:1,u.metallicRoughnessTexture!==void 0&&(c.push(t.assignTexture(a,"metalnessMap",u.metallicRoughnessTexture)),c.push(t.assignTexture(a,"roughnessMap",u.metallicRoughnessTexture))),o=this._invokeOne(function(d){return d.getMaterialType&&d.getMaterialType(e)}),c.push(Promise.all(this._invokeAll(function(d){return d.extendMaterialParams&&d.extendMaterialParams(e,a)})))}r.doubleSided===!0&&(a.side=sn);let h=r.alphaMode||cu.OPAQUE;if(h===cu.BLEND?(a.transparent=!0,a.depthWrite=!1):(a.transparent=!1,h===cu.MASK&&(a.alphaTest=r.alphaCutoff!==void 0?r.alphaCutoff:.5)),r.normalTexture!==void 0&&o!==tn&&(c.push(t.assignTexture(a,"normalMap",r.normalTexture)),a.normalScale=new Le(1,1),r.normalTexture.scale!==void 0)){let u=r.normalTexture.scale;a.normalScale.set(u,u)}if(r.occlusionTexture!==void 0&&o!==tn&&(c.push(t.assignTexture(a,"aoMap",r.occlusionTexture)),r.occlusionTexture.strength!==void 0&&(a.aoMapIntensity=r.occlusionTexture.strength)),r.emissiveFactor!==void 0&&o!==tn){let u=r.emissiveFactor;a.emissive=new Ee().setRGB(u[0],u[1],u[2],jt)}return r.emissiveTexture!==void 0&&o!==tn&&c.push(t.assignTexture(a,"emissiveMap",r.emissiveTexture,ft)),Promise.all(c).then(function(){let u=new o(a);return r.name&&(u.name=r.name),li(u,r),t.associations.set(u,{materials:e}),r.extensions&&Ps(i,u,r),u})}createUniqueName(e){let t=lt.sanitizeNodeName(e||"");return t in this.nodeNamesUsed?t+"_"+ ++this.nodeNamesUsed[t]:(this.nodeNamesUsed[t]=0,t)}loadGeometries(e){let t=this,n=this.extensions,i=this.primitiveCache;function r(a){return n[$e.KHR_DRACO_MESH_COMPRESSION].decodePrimitive(a,t).then(function(l){return Zp(l,a,t)})}let o=[];for(let a=0,l=e.length;a<l;a++){let c=e[a],h=jv(c),u=i[h];if(u)o.push(u.promise);else{let d;c.extensions&&c.extensions[$e.KHR_DRACO_MESH_COMPRESSION]?d=r(c):d=Zp(new Mt,c,t),c.mode===On.TRIANGLE_STRIP?d=d.then(f=>au(f,To)):c.mode===On.TRIANGLE_FAN&&(d=d.then(f=>au(f,_r))),i[h]={primitive:c,promise:d},o.push(d)}}return Promise.all(o)}loadMesh(e){let t=this,n=this.json,i=this.extensions,r=n.meshes[e],o=r.primitives,a=[];for(let l=0,c=o.length;l<c;l++){let h=o[l].material===void 0?Kv(this.cache):this.getDependency("material",o[l].material);a.push(h)}return a.push(t.loadGeometries(o)),Promise.all(a).then(async function(l){let c=l.slice(0,l.length-1),h=l[l.length-1],u=[];for(let f=0,p=h.length;f<p;f++){let _=h[f],m=o[f],g,y=c[f];if(m.mode===On.TRIANGLES||m.mode===On.TRIANGLE_STRIP||m.mode===On.TRIANGLE_FAN||m.mode===void 0){let A=r.isSkinnedMesh===!0,v=_.hasAttribute("skinIndex")&&_.hasAttribute("skinWeight");A&&v===!1&&console.warn("THREE.GLTFLoader: Missing skinIndex or skinWeight attributes. Skinning disabled."),g=A&&v?new Yr(_,y):new vt(_,y),g.isSkinnedMesh===!0&&g.normalizeSkinWeights()}else if(m.mode===On.LINES)g=new Xi(_,y);else if(m.mode===On.LINE_STRIP)g=new ms(_,y);else if(m.mode===On.LINE_LOOP)g=new Zr(_,y);else if(m.mode===On.POINTS)g=new $r(_,y);else throw new Error("THREE.GLTFLoader: Primitive mode unsupported: "+m.mode);Object.keys(g.geometry.morphAttributes).length>0&&$v(g,r),g.name=t.createUniqueName(r.name||"mesh_"+e),li(g,r),m.extensions&&Ps(i,g,m),t.assignFinalMaterial(g),u.push(g)}for(let f=0,p=u.length;f<p;f++)t.associations.set(u[f],{meshes:e,primitives:f});if(u.length===1)return r.extensions&&Ps(i,u[0],r),u[0];let d=new pt;r.extensions&&Ps(i,d,r),t.associations.set(d,{meshes:e});for(let f=0,p=u.length;f<p;f++)d.add(u[f]);return d})}loadCamera(e){let t,n=this.json.cameras[e],i=n[n.type];if(!i){console.warn("THREE.GLTFLoader: Missing camera parameters.");return}return n.type==="perspective"?t=new Rt(kt.radToDeg(i.yfov),i.aspectRatio||1,i.znear||1,i.zfar||2e6):n.type==="orthographic"&&(t=new vs(-i.xmag,i.xmag,i.ymag,-i.ymag,i.znear,i.zfar)),n.name&&(t.name=this.createUniqueName(n.name)),li(t,n),Promise.resolve(t)}loadSkin(e){let t=this.json.skins[e],n=[];for(let i=0,r=t.joints.length;i<r;i++)n.push(this._loadNodeShallow(t.joints[i]));return t.inverseBindMatrices!==void 0?n.push(this.getDependency("accessor",t.inverseBindMatrices)):n.push(null),Promise.all(n).then(function(i){let r=i.pop(),o=i,a=[],l=[];for(let c=0,h=o.length;c<h;c++){let u=o[c];if(u){a.push(u);let d=new Oe;r!==null&&d.fromArray(r.array,c*16),l.push(d)}else console.warn('THREE.GLTFLoader: Joint "%s" could not be found.',t.joints[c])}return new Kr(a,l)})}loadAnimation(e){let t=this.json,n=this,i=t.animations[e],r=i.name?i.name:"animation_"+e,o=[],a=[],l=[],c=[],h=[];for(let u=0,d=i.channels.length;u<d;u++){let f=i.channels[u],p=i.samplers[f.sampler],_=f.target,m=_.node,g=i.parameters!==void 0?i.parameters[p.input]:p.input,y=i.parameters!==void 0?i.parameters[p.output]:p.output;_.node!==void 0&&(o.push(this.getDependency("node",m)),a.push(this.getDependency("accessor",g)),l.push(this.getDependency("accessor",y)),c.push(p),h.push(_))}return Promise.all([Promise.all(o),Promise.all(a),Promise.all(l),Promise.all(c),Promise.all(h)]).then(function(u){let d=u[0],f=u[1],p=u[2],_=u[3],m=u[4],g=[];for(let A=0,v=d.length;A<v;A++){let b=d[A],E=f[A],x=p[A],S=_[A],C=m[A];if(b===void 0)continue;b.updateMatrix&&b.updateMatrix();let R=n._createAnimationTracks(b,E,x,S,C);if(R)for(let L=0;L<R.length;L++)g.push(R[L])}let y=new Yi(r,void 0,g);return li(y,i),y})}createNodeMesh(e){let t=this.json,n=this,i=t.nodes[e];return i.mesh===void 0?null:n.getDependency("mesh",i.mesh).then(function(r){let o=n._getNodeRef(n.meshCache,i.mesh,r);return i.weights!==void 0&&o.traverse(function(a){if(a.isMesh)for(let l=0,c=i.weights.length;l<c;l++)a.morphTargetInfluences[l]=i.weights[l]}),o})}loadNode(e){let t=this.json,n=this,i=t.nodes[e],r=n._loadNodeShallow(e),o=[],a=i.children||[];for(let c=0,h=a.length;c<h;c++)o.push(n.getDependency("node",a[c]));let l=i.skin===void 0?Promise.resolve(null):n.getDependency("skin",i.skin);return Promise.all([r,Promise.all(o),l]).then(function(c){let h=c[0],u=c[1],d=c[2];d!==null&&h.traverse(function(f){f.isSkinnedMesh&&f.bind(d,Qv)});for(let f=0,p=u.length;f<p;f++)h.add(u[f]);if(h.userData.pivot!==void 0&&u.length>0){let f=h.userData.pivot,p=u[0];h.pivot=new F().fromArray(f),h.position.x-=f[0],h.position.y-=f[1],h.position.z-=f[2],p.position.set(0,0,0),delete h.userData.pivot}return h})}_loadNodeShallow(e){let t=this.json,n=this.extensions,i=this;if(this.nodeCache[e]!==void 0)return this.nodeCache[e];let r=t.nodes[e],o=r.name?i.createUniqueName(r.name):"",a=[],l=i._invokeOne(function(c){return c.createNodeMesh&&c.createNodeMesh(e)});return l&&a.push(l),r.camera!==void 0&&a.push(i.getDependency("camera",r.camera).then(function(c){return i._getNodeRef(i.cameraCache,r.camera,c)})),i._invokeAll(function(c){return c.createNodeAttachment&&c.createNodeAttachment(e)}).forEach(function(c){a.push(c)}),this.nodeCache[e]=Promise.all(a).then(function(c){let h;if(r.isBone===!0?h=new rr:c.length>1?h=new pt:c.length===1?h=c[0]:h=new mt,h!==c[0])for(let u=0,d=c.length;u<d;u++)h.add(c[u]);if(r.name&&(h.userData.name=r.name,h.name=o),li(h,r),r.extensions&&Ps(n,h,r),r.matrix!==void 0){let u=new Oe;u.fromArray(r.matrix),h.applyMatrix4(u)}else r.translation!==void 0&&h.position.fromArray(r.translation),r.rotation!==void 0&&h.quaternion.fromArray(r.rotation),r.scale!==void 0&&h.scale.fromArray(r.scale);if(!i.associations.has(h))i.associations.set(h,{});else if(r.mesh!==void 0&&i.meshCache.refs[r.mesh]>1){let u=i.associations.get(h);i.associations.set(h,{...u})}return i.associations.get(h).nodes=e,h}),this.nodeCache[e]}loadScene(e){let t=this.extensions,n=this.json.scenes[e],i=this,r=new pt;n.name&&(r.name=i.createUniqueName(n.name)),li(r,n),n.extensions&&Ps(t,r,n);let o=n.nodes||[],a=[];for(let l=0,c=o.length;l<c;l++)a.push(i.getDependency("node",o[l]));return Promise.all(a).then(function(l){for(let h=0,u=l.length;h<u;h++){let d=l[h];d.parent!==null?r.add(Yl(d)):r.add(d)}let c=h=>{let u=new Map;for(let[d,f]of i.associations)(d instanceof Yt||d instanceof Pt)&&u.set(d,f);return h.traverse(d=>{let f=i.associations.get(d);f!=null&&u.set(d,f)}),u};return i.associations=c(r),r})}_createAnimationTracks(e,t,n,i,r){let o=[],a=e.name?e.name:e.uuid,l=[];function c(f){f.morphTargetInfluences&&l.push(f.name?f.name:f.uuid)}Ji[r.path]===Ji.weights?(c(e),e.isGroup&&e.children.forEach(c)):l.push(a);let h;switch(Ji[r.path]){case Ji.weights:h=Ai;break;case Ji.rotation:h=ei;break;case Ji.translation:case Ji.scale:h=Ri;break;default:n.itemSize===1?h=Ai:h=Ri;break}let u=i.interpolation!==void 0?Yv[i.interpolation]:ds,d=this._getArrayFromAccessor(n);for(let f=0,p=l.length;f<p;f++){let _=new h(l[f]+"."+Ji[r.path],t.array,d,u);i.interpolation==="CUBICSPLINE"&&this._createCubicSplineTrackInterpolant(_),o.push(_)}return o}_getArrayFromAccessor(e){let t=e.array;if(e.normalized){let n=Ou(t.constructor),i=new Float32Array(t.length);for(let r=0,o=t.length;r<o;r++)i[r]=t[r]*n;t=i}return t}_createCubicSplineTrackInterpolant(e){e.createInterpolant=function(n){let i=this instanceof ei?Nu:$l;return new i(this.times,this.values,this.getValueSize()/3,n)},e.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline=!0}};function eS(s,e,t){let n=e.attributes,i=new gn;if(n.POSITION!==void 0){let a=t.json.accessors[n.POSITION],l=a.min,c=a.max;if(l!==void 0&&c!==void 0){if(i.set(new F(l[0],l[1],l[2]),new F(c[0],c[1],c[2])),a.normalized){let h=Ou(Er[a.componentType]);i.min.multiplyScalar(h),i.max.multiplyScalar(h)}}else{console.warn("THREE.GLTFLoader: Missing min/max properties for accessor POSITION.");return}}else return;let r=e.targets;if(r!==void 0){let a=new F,l=new F;for(let c=0,h=r.length;c<h;c++){let u=r[c];if(u.POSITION!==void 0){let d=t.json.accessors[u.POSITION],f=d.min,p=d.max;if(f!==void 0&&p!==void 0){if(l.setX(Math.max(Math.abs(f[0]),Math.abs(p[0]))),l.setY(Math.max(Math.abs(f[1]),Math.abs(p[1]))),l.setZ(Math.max(Math.abs(f[2]),Math.abs(p[2]))),d.normalized){let _=Ou(Er[d.componentType]);l.multiplyScalar(_)}a.max(l)}else console.warn("THREE.GLTFLoader: Missing min/max properties for accessor POSITION.")}}i.expandByVector(a)}s.boundingBox=i;let o=new en;i.getCenter(o.center),o.radius=i.min.distanceTo(i.max)/2,s.boundingSphere=o}function Zp(s,e,t){let n=e.attributes,i=[];function r(o,a){return t.getDependency("accessor",o).then(function(l){s.setAttribute(a,l)})}for(let o in n){let a=Du[o]||o.toLowerCase();a in s.attributes||i.push(r(n[o],a))}if(e.indices!==void 0&&!s.index){let o=t.getDependency("accessor",e.indices).then(function(a){s.setIndex(a)});i.push(o)}return Ze.workingColorSpace!==jt&&"COLOR_0"in n&&console.warn(`THREE.GLTFLoader: Converting vertex colors from "srgb-linear" to "${Ze.workingColorSpace}" not supported.`),li(s,e),eS(s,e,t),Promise.all(i).then(function(){return e.targets!==void 0?Zv(s,e.targets,t):s})}var lT=Object.freeze({upAxis:"Y",unit:"1 voxel = 1 unit",characterOrigin:"feet",characterFacing:"+z",blockOrigin:"base-center"}),tS=Object.freeze(["CHARACTER","PET","TERRAIN","VEGETATION","BUILDING","FURNITURE","DECORATION","RESOURCE","INTERACTIVE"]),nS=[{assetId:"char-boy",name:"\u7537\u5B69\uFF08V2 \u6B63\u5F0F\u6A21\u578B\uFF09",category:"CHARACTER",glb:"/assets3d/char-boy-v2.glb",version:"2.1.0",size:{x:.99,y:1.75,z:.83},scale:1,origin:"feet",facing:"+z",footprint:{x:1,z:1},rotations:[0,90,180,270],collider:{type:"aabb",half:{x:.32,z:.32},height:1.8},connectors:[],interactPoints:[],animations:["Idle","Walk","Run","Jump","Wave"],animationConfig:{walkNominalSpeed:3.2,runNominalSpeed:5.6,blendSeconds:.22},priority:0,placeholderOf:null,placeholderAsset:"char-boy-placeholder",lod:{enabled:!0,distances:[9,20],files:["/assets3d/char-boy-v2.glb","/assets3d/char-boy-v2-lod1.glb","/assets3d/char-boy-v2-lod2.glb"],tris:[48166,24e3,12e3]},placeholder:!1,note:"rev2\uFF082026-12-08\uFF09\uFF1A\u8D44\u4EA7\u6765\u6E90\u53D8\u66F4\u4E3A\u7528\u6237\u81EA\u5236\u4F4E\u9762\u6A21\u578B\uFF08\u84DD\u53D1/\u5976\u6CB9\u536B\u8863/\u84DD\u77ED\u88E4/\u68D5\u80CC\u5305\uFF1B\u539F\u4EF6 48,166 \u9762\u3001\u5355\u7F51\u683C\u5355\u6750\u8D28\u30013 \u5F20\u5185\u5D4C 4096 JPEG\uFF0CSHA-256 283527557027bfa4bda52d377be2a38a9bdf10242d36bcdd102df982b1d0b483\uFF0C\u7528\u6237\u7ECF GitHub \u4ED3\u5E93 master \u63D0\u4EA4 7f2b89a \u4E0A\u4F20\uFF0C\u53EA\u8BFB\u5B58\u6863\u4E8E\u4ED3\u5E93\u5916 orbit-model-lowpoly/\uFF09\u3002LOD0 \u76F4\u63A5\u91C7\u7528\u539F\u4EF6 48k \u539F\u59CB\u62D3\u6251\u4E0D\u51CF\u9762\u2014\u2014\u8D85 20.2C \u5EFA\u8BAE\u4E0A\u9650 35k\uFF0C\u767B\u8BB0\u4E3A\u300C\u7528\u6237\u81EA\u5236\u6B63\u5F0F\u8D44\u4EA7\u4F8B\u5916\u300D\uFF08\u7528\u6237\u786E\u8BA4\u300C\u5C31\u7528\u6211\u8FD9\u7248\u300D\uFF09\uFF1BLOD1/LOD2\uFF0824,000/12,000\uFF09\u7531 LOD0 \u4EE5 Decimate \u6D3E\u751F\u3002\u5F52\u4E00\u5316\uFF1A\u5747\u5300\u7F29\u653E \xD71.5715 \u81F3\u8EAB\u9AD8 1.75\u3001\u811A\u5E95\u539F\u70B9\u3001+Z \u671D\u5411\uFF08\u4E0E 20.2C \u53E3\u5F84\u4E00\u81F4\uFF0Cscale=1\uFF09\u300217 \u9AA8\u9AA8\u67B6\u6CBF\u7528 20.2C \u5951\u7EA6\u4E0E\u547D\u540D\uFF0C\u9AA8\u4F4D\u6309\u65B0\u7F51\u683C\u5207\u7247\u8D28\u5FC3\u5B9E\u6D4B\u91CD\u5B9A\uFF1B\u6743\u91CD\u4E3A\u95E8\u63A7\u8DDD\u79BB\u5E73\u6ED1\u6743\u91CD\uFF08Bone Heat \u5728\u8BE5\u7F51\u683C\u4E0A\u540C\u6837\u9759\u9ED8\u5931\u6548\u2014\u2014\u8FD4\u56DE\u6210\u529F\u4F46 100% \u9876\u70B9\u65E0\u6743\u91CD\uFF1B\u95E8\u63A7\u542B\u4E0B\u5DF4/\u4FA7\u5411/\u624B\u81C2\u8D70\u5ECA/\u80CC\u90E8/\u817F\u9876/\u624B\u81C2\u7BA1\u5F84/\u788E\u7247/\u81C2\u817F\u65CF\u6392\u65A5/\u8FDC\u573A\u6DF7\u5408\u622A\u65AD/\u6B63\u9762\u63A5\u89E6\u533A\u7B49\u89C4\u5219\uFF0C\u65B9\u6CD5\u4E0E\u53D8\u5F62\u9A8C\u8BC1\u89C1 MODEL-REPORT-V2 rev2 \u8282\uFF09\u3002\u8D34\u56FE\u968F LOD \u7F29\u653E 2048/1024/512\uFF08\u539F\u4EF6 JPEG\uFF0C\u672A\u8F6C\u7801\uFF09\u3002Idle/Walk/Run/Jump/Wave \u4E3A\u7A0B\u5E8F\u5316\u9AA8\u9ABC\u52A8\u753B\uFF08\u6CBF\u7528 20.2C \u5DF2\u9A8C\u6536\u7684\u7A0B\u5E8F\u5316\u5173\u952E\u5E27\u51FD\u6570\uFF0C\u5728\u65B0\u9AA8\u9ABC\u4E0A\u91CD\u5EFA\u5E76\u9010\u5E27\u62BD\u67E5\uFF09\u3002\u5DF2\u77E5\u95EE\u9898\uFF1AWave \u5CF0\u503C\u5E27\u62AC\u81C2\u4FA7\u8EAB\u524D\u63A5\u89E6\u533A\u6709\u8F7B\u5FAE\u5E03\u6599\u72B6\u62C9\u4F38\uFF08\u624B\u81C2\u8D34\u8EAB\u5782\u843D\u7684\u56FA\u6709\u6743\u91CD\u96BE\u9898\uFF0C\u4E0E 20.2C \u540C\u7EA7\uFF09\u3002\u6B64\u524D\u5F85\u88C1\u51B3\u7684\u300E\u7537\u5B69 31k vs 45k \u5019\u9009\u300F\u95EE\u9898\u968F\u672C\u6B21\u6765\u6E90\u53D8\u66F4\u4F5C\u5E9F\u3002\u7F3A\u5931\u72B6\u6001 Fall/Land/Sit/Happy/Interact \u89C1 stage20.2c \u5F85\u8865\u6E05\u5355\uFF08\u4E0D\u53D8\uFF09\u3002"},{assetId:"char-girl",name:"\u5973\u5B69\uFF08V2 \u6B63\u5F0F\u6A21\u578B\uFF09",category:"CHARACTER",glb:"/assets3d/char-girl-v2.glb",version:"2.1.0",size:{x:1.45,y:1.75,z:.78},scale:1,origin:"feet",facing:"+z",footprint:{x:1,z:1},rotations:[0,90,180,270],collider:{type:"aabb",half:{x:.32,z:.32},height:1.8},connectors:[],interactPoints:[],animations:["Idle","Walk","Run","Jump","Wave"],animationConfig:{walkNominalSpeed:3.2,runNominalSpeed:5.6,blendSeconds:.22},priority:0,placeholderOf:null,placeholderAsset:"char-girl-placeholder",lod:{enabled:!0,distances:[9,20],files:["/assets3d/char-girl-v2.glb","/assets3d/char-girl-v2-lod1.glb","/assets3d/char-girl-v2-lod2.glb"],tris:[48366,24e3,11999]},placeholder:!1,note:"rev2\uFF082026-12-08\uFF09\uFF1A\u8D44\u4EA7\u6765\u6E90\u53D8\u66F4\u4E3A\u7528\u6237\u81EA\u5236\u4F4E\u9762\u6A21\u578B\uFF08\u7C89\u53CC\u9A6C\u5C3E/\u7C89\u80CC\u5E26\u88D9/\u5976\u6CB9\u4E0A\u8863/\u68D5\u659C\u630E\u5305\uFF1B\u539F\u4EF6 48,366 \u9762\u3001\u5355\u7F51\u683C\u5355\u6750\u8D28\u30013 \u5F20\u5185\u5D4C 4096 JPEG\uFF0CSHA-256 3287f2e80ab958210bc12629cc770ed6163e7b9b3c80f54476bc86eb13fea374\uFF0C\u7528\u6237\u7ECF GitHub \u4ED3\u5E93 master \u63D0\u4EA4 7f2b89a \u4E0A\u4F20\uFF0C\u53EA\u8BFB\u5B58\u6863\u4E8E\u4ED3\u5E93\u5916 orbit-model-lowpoly/\uFF09\u3002LOD0 \u76F4\u63A5\u91C7\u7528\u539F\u4EF6 48k \u539F\u59CB\u62D3\u6251\u4E0D\u51CF\u9762\u2014\u2014\u8D85 20.2C \u5EFA\u8BAE\u4E0A\u9650 35k\uFF0C\u767B\u8BB0\u4E3A\u300C\u7528\u6237\u81EA\u5236\u6B63\u5F0F\u8D44\u4EA7\u4F8B\u5916\u300D\uFF08\u7528\u6237\u786E\u8BA4\u300C\u5C31\u7528\u6211\u8FD9\u7248\u300D\uFF09\uFF1BLOD1/LOD2\uFF0824,000/11,999\uFF09\u7531 LOD0 \u4EE5 Decimate \u6D3E\u751F\u3002\u5F52\u4E00\u5316\uFF1A\u5747\u5300\u7F29\u653E \xD71.6411 \u81F3\u8EAB\u9AD8 1.75\u3001\u811A\u5E95\u539F\u70B9\u3001+Z \u671D\u5411\uFF08scale=1\uFF09\u300217 \u9AA8\u5951\u7EA6\u6CBF\u7528 20.2C\uFF0C\u9AA8\u4F4D\u6309\u65B0\u7F51\u683C\u5207\u7247\u8D28\u5FC3\u5B9E\u6D4B\u91CD\u5B9A\uFF1B\u6743\u91CD\u4E3A\u95E8\u63A7\u8DDD\u79BB\u5E73\u6ED1\u6743\u91CD\uFF08Bone Heat \u540C\u6837\u9759\u9ED8\u5931\u6548\uFF1B\u95E8\u63A7\u89C4\u5219\u540C\u7537\u5B69\u5E76\u8FFD\u52A0\u659C\u630E\u5305\u80CC\u90E8\u8D28\u91CF\u95E8\uFF0C\u8BE6\u89C1 MODEL-REPORT-V2 rev2 \u8282\uFF09\u3002\u8D34\u56FE\u968F LOD \u7F29\u653E 2048/1024/512\uFF08\u539F\u4EF6 JPEG\uFF09\u3002Idle/Walk/Run/Jump/Wave \u4E3A\u7A0B\u5E8F\u5316\u9AA8\u9ABC\u52A8\u753B\uFF08\u540C\u7537\u5B69\uFF0C\u91CD\u5EFA+\u62BD\u67E5\uFF09\u3002\u5DF2\u77E5\u95EE\u9898\uFF1AWave \u5CF0\u503C\u5E27\u659C\u630E\u5305\u4E00\u4FA7\u6709\u6247\u5F62\u62C9\u4F38\uFF08\u521A\u6027\u914D\u9970\u4E0E\u5355\u7F51\u683C\u5408\u5E76\u8499\u76AE\u7684\u56FA\u6709\u9650\u5236\uFF09\uFF1B\u53CC\u9A6C\u5C3E\u968F head \u9AA8\uFF1B\u88D9\u6446\u968F\u817F\u90E8\u6743\u91CD\u3002\u6B64\u524D\u5F85\u88C1\u51B3\u7684\u300E\u5973\u5B69 LOD2 10,961 \u4F8B\u5916\u300F\u968F\u672C\u6B21\u6765\u6E90\u53D8\u66F4\u4F5C\u5E9F\uFF08\u65B0 LOD2 \u4E3A 11,999\uFF0C\u843D\u5728\u65B0\u9884\u7B97\u5185\uFF09\u3002\u7F3A\u5931\u72B6\u6001\u89C1 stage20.2c \u5F85\u8865\u6E05\u5355\uFF08\u4E0D\u53D8\uFF09\u3002"},{assetId:"pet-cat",name:"\u732B\u54AA\uFF08V2 \u6B63\u5F0F\u6A21\u578B\uFF09",category:"PET",glb:"/assets3d/pet-cat-v2.glb",version:"2.0.0",size:{x:.48,y:.45,z:.3},scale:1,origin:"feet",facing:"+z",footprint:{x:1,z:1},rotations:[0,90,180,270],collider:{type:"aabb",half:{x:.24,z:.16},height:.5},connectors:[],interactPoints:[{id:"pet",label:"\u629A\u6478",offset:{x:0,y:.45,z:.3}}],animations:["Idle","Walk","Run"],animationConfig:{walkNominalSpeed:1.7,runNominalSpeed:3,blendSeconds:.22},priority:1,placeholderOf:null,placeholderAsset:"char-cat-placeholder",lod:{enabled:!0,distances:[7,15],files:["/assets3d/pet-cat-v2.glb","/assets3d/pet-cat-v2-lod1.glb","/assets3d/pet-cat-v2-lod2.glb"],tris:[10364,5922,3354]},placeholder:!1,note:"20.2C\uFF1A\u6E90\u9AD8\u6A21 1,999,798 \u9762\uFF08\u767D\u732B/\u7C89\u8033/\u7EA2\u9879\u5708\u91D1\u94C3\u94DB\uFF0C\u56DB\u8DB3\u7AD9\u7ACB\uFF09\u2192 Weld+Decimate \u4E09\u6863\uFF0810,364/5,922/3,354 \u9762\uFF09\uFF0C\u8D34\u56FE 4096\u21921024/1024/512 \u5E76\u8F6C\u7801 JPEG\uFF08LOD0 3.39MB\u21920.87MB\uFF09\u3002\u6CD5\u7EBF\u70D8\u7119\u4E24\u8BD5\u5747\u51FA\u73B0\u6591\u5757\u4F2A\u5F71\uFF0C\u56DE\u9000\u539F\u6CD5\u7EBF\u8D34\u56FE\u300221 \u9AA8\u56DB\u8DB3\u9AA8\u67B6\uFF08root/hips/spine/chest/neck/head/tail.1-3/\u56DB\u817F\u5404 3 \u9AA8\uFF09+ \u8DDD\u79BB\u5E73\u6ED1\u6743\u91CD\uFF08\u9AA8\u70ED\u5931\u8D25\u56DE\u9000\uFF09\uFF1BIdle/Walk/Run \u4E3A\u7A0B\u5E8F\u5316\u9AA8\u9ABC\u52A8\u753B\uFF0C\u732B\u54AA\u81EA 20.2C \u8D77\u4E0D\u518D\u662F\u9759\u6001\u6A21\u578B\u3002\u94C3\u94DB\u968F chest/neck \u6DF7\u5408\u6743\u91CD\uFF0CRun \u65F6\u80F8\u8179\u8854\u63A5\u6709\u8F7B\u5FAE\u62C9\u4F38\u6591\uFF08\u5DF2\u77E5\u95EE\u9898\uFF09\u3002\u7F3A\u5931\u72B6\u6001\u89C1 stage20.2c \u5F85\u8865\u6E05\u5355\u3002"},{assetId:"char-boy-v1",name:"\u7537\u5B69\u300C\u84DD\u7FBD\u300D\uFF08V1 \u5F52\u6863\uFF09",category:"CHARACTER",glb:"/assets3d/char-boy-v1.glb",version:"1.0.0",size:{x:2.51,y:4.206,z:2.03},scale:.416,origin:"feet",facing:"+z",footprint:{x:1,z:1},rotations:[0,90,180,270],collider:{type:"aabb",half:{x:.32,z:.32},height:1.8},connectors:[],interactPoints:[],animations:["Idle","Walk","Run","Jump","Wave"],animationConfig:{walkNominalSpeed:3.2,runNominalSpeed:5.6,blendSeconds:.22},priority:9,placeholderOf:null,placeholderAsset:"char-boy-placeholder",lod:{enabled:!1,distances:[]},placeholder:!1,archived:!0,note:"20.2B \u6B63\u5F0F\u8D44\u4EA7\uFF08Rigify \u9AA8\u9ABC\uFF0C256k \u9762\uFF0C11.0MB\uFF09\uFF0C20.2C \u8D77\u5F52\u6863\u4E3A\u5F00\u53D1\u56DE\u9000\uFF0C\u4E0D\u968F\u9996\u5C4F\u52A0\u8F7D\u300220.3A rev3 \u8D77\u6587\u4EF6\u4FDD\u7559\u5728 src/assets3d/ \u4ED3\u5E93\u5185\uFF0C\u4F46\u4E0D\u518D\u968F Worker \u4E0B\u53D1\uFF08\u672A import\u3001\u4E0D\u5728\u767D\u540D\u5355\uFF09\uFF0C\u4EC5\u4F9B\u672C\u5730\u5BF9\u7167\u3002"},{assetId:"char-girl-v1",name:"\u5973\u5B69\uFF08V1 \u5F52\u6863\uFF09",category:"CHARACTER",glb:"/assets3d/char-girl-v1.glb",version:"1.0.0",size:{x:3.98,y:5.125,z:2},scale:.3415,origin:"feet",facing:"+z",footprint:{x:1,z:1},rotations:[0,90,180,270],collider:{type:"aabb",half:{x:.32,z:.32},height:1.8},connectors:[],interactPoints:[],animations:["Idle","Walk","Run","Jump","Wave"],animationConfig:{walkNominalSpeed:3.2,runNominalSpeed:5.6,blendSeconds:.22},priority:9,placeholderOf:null,placeholderAsset:"char-girl-placeholder",lod:{enabled:!1,distances:[]},placeholder:!1,archived:!0,note:"20.2B \u6B63\u5F0F\u8D44\u4EA7\uFF0817 \u9AA8 + 5 \u7A0B\u5E8F\u5316\u7247\u6BB5\uFF0C171k \u9762\uFF0C6.15MB\uFF09\uFF0C20.2C \u8D77\u5F52\u6863\u4E3A\u5F00\u53D1\u56DE\u9000\uFF0C\u4E0D\u968F\u9996\u5C4F\u52A0\u8F7D\u300220.3A rev3 \u8D77\u6587\u4EF6\u4FDD\u7559\u5728\u4ED3\u5E93\u5185\uFF0C\u4E0D\u518D\u968F Worker \u4E0B\u53D1\uFF0C\u4EC5\u4F9B\u672C\u5730\u5BF9\u7167\u3002"},{assetId:"pet-cat-v1",name:"\u732B\u54AA\u300C\u84DD\u94C3\u300D\uFF08V1 \u5F52\u6863\uFF09",category:"PET",glb:"/assets3d/pet-cat-v1.glb",version:"1.0.0",size:{x:3,y:3.885,z:2.56},scale:.1158,origin:"feet",facing:"+z",footprint:{x:1,z:1},rotations:[0,90,180,270],collider:{type:"aabb",half:{x:.22,z:.26},height:.5},connectors:[],interactPoints:[{id:"pet",label:"\u629A\u6478",offset:{x:0,y:.45,z:.3}}],animations:[],animationConfig:{walkNominalSpeed:1.7,runNominalSpeed:3,blendSeconds:.22},priority:9,placeholderOf:null,placeholderAsset:"char-cat-placeholder",lod:{enabled:!1,distances:[]},placeholder:!1,archived:!0,note:"20.2B \u6B63\u5F0F\u8D44\u4EA7\uFF08\u65E0\u9AA8\u9ABC\u9759\u6001\u6A21\u578B\uFF0C382k \u9762\uFF0C7.73MB\uFF1BHair Curves \u6BDB\u53D1\u672A\u8FDB GLB\uFF09\uFF0C20.2C \u8D77\u5F52\u6863\u4E3A\u5F00\u53D1\u56DE\u9000\uFF0C\u4E0D\u968F\u9996\u5C4F\u52A0\u8F7D\u300220.3A rev3 \u8D77\u6587\u4EF6\u4FDD\u7559\u5728\u4ED3\u5E93\u5185\uFF0C\u4E0D\u518D\u968F Worker \u4E0B\u53D1\uFF0C\u4EC5\u4F9B\u672C\u5730\u5BF9\u7167\u3002"},{assetId:"char-boy-v2dec",name:"\u7537\u5B69\uFF08V2 \u9AD8\u6A21\u51CF\u9762\u7248\u5F52\u6863\uFF09",category:"CHARACTER",glb:"/assets3d/char-boy-v2dec.glb",version:"2.0.0",size:{x:.98,y:1.75,z:.85},scale:1,origin:"feet",facing:"+z",footprint:{x:1,z:1},rotations:[0,90,180,270],collider:{type:"aabb",half:{x:.32,z:.32},height:1.8},connectors:[],interactPoints:[],animations:["Idle","Walk","Run","Jump","Wave"],animationConfig:{walkNominalSpeed:3.2,runNominalSpeed:5.6,blendSeconds:.22},priority:9,placeholderOf:null,placeholderAsset:"char-boy-placeholder",lod:{enabled:!1,distances:[]},placeholder:!1,archived:!0,note:"20.2C \u6B63\u5F0F\u8D44\u4EA7\uFF08\u6E90\u9AD8\u6A21 1,982,076 \u9762 \u2192 Decimate 31,000/16,000/7,500 \u4E09\u6863\uFF0C\u6587\u4EF6 char-boy-v2dec*.glb \u542B\u4E09\u6863\u539F\u4EF6\uFF09\uFF0Crev2 \u8D77\u5F52\u6863\u4E3A\u5F00\u53D1\u56DE\u9000\uFF0C\u4E0D\u968F\u9996\u5C4F\u52A0\u8F7D\u300220.3A rev3 \u8D77\u6587\u4EF6\u4FDD\u7559\u5728\u4ED3\u5E93\u5185\uFF0C\u4E0D\u518D\u968F Worker \u4E0B\u53D1\uFF08\u8FD9\u516D\u4EF6\u662F 20.3A \u4E4B\u524D\u751F\u4EA7\u73AF\u5883\u5728\u7528\u7684\u8D44\u4EA7\uFF0C\u56DE\u6EDA 20.2C \u7248\u672C\u5373\u53EF\u6062\u590D\uFF09\u3002"},{assetId:"char-girl-v2dec",name:"\u5973\u5B69\uFF08V2 \u9AD8\u6A21\u51CF\u9762\u7248\u5F52\u6863\uFF09",category:"CHARACTER",glb:"/assets3d/char-girl-v2dec.glb",version:"2.0.0",size:{x:1.42,y:1.75,z:.79},scale:1,origin:"feet",facing:"+z",footprint:{x:1,z:1},rotations:[0,90,180,270],collider:{type:"aabb",half:{x:.32,z:.32},height:1.8},connectors:[],interactPoints:[],animations:["Idle","Walk","Run","Jump","Wave"],animationConfig:{walkNominalSpeed:3.2,runNominalSpeed:5.6,blendSeconds:.22},priority:9,placeholderOf:null,placeholderAsset:"char-girl-placeholder",lod:{enabled:!1,distances:[]},placeholder:!1,archived:!0,note:"20.2C \u6B63\u5F0F\u8D44\u4EA7\uFF08\u6E90\u9AD8\u6A21 1,990,398 \u9762 \u2192 Decimate 29,999/16,000/10,961 \u4E09\u6863\uFF0C\u6587\u4EF6 char-girl-v2dec*.glb \u542B\u4E09\u6863\u539F\u4EF6\uFF09\uFF0Crev2 \u8D77\u5F52\u6863\u4E3A\u5F00\u53D1\u56DE\u9000\uFF0C\u4E0D\u968F\u9996\u5C4F\u52A0\u8F7D\u300220.3A rev3 \u8D77\u6587\u4EF6\u4FDD\u7559\u5728\u4ED3\u5E93\u5185\uFF0C\u4E0D\u518D\u968F Worker \u4E0B\u53D1\u3002"},{assetId:"char-boy-placeholder",name:"\u7537\u5B69\uFF08\u5F00\u53D1\u5360\u4F4D\uFF09",category:"CHARACTER",glb:null,version:"placeholder-1",size:{x:.64,y:1.8,z:.64},scale:1,origin:"feet",facing:"+z",footprint:{x:1,z:1},rotations:[0,90,180,270],collider:{type:"aabb",half:{x:.32,z:.32},height:1.8},connectors:[],interactPoints:[],animations:[],priority:0,placeholderOf:"char-boy",lod:{enabled:!1,distances:[]},placeholder:!0,note:"Three.js \u57FA\u7840\u51E0\u4F55\u4F53\uFF08\u80F6\u56CA+\u7403\uFF09\u62FC\u88C5\uFF0C\u5360\u4F4D\u8272\uFF1B\u6B63\u5F0F GLB \u52A0\u8F7D\u5931\u8D25\u65F6\u7684\u964D\u7EA7\u76EE\u6807\u3002"},{assetId:"char-girl-placeholder",name:"\u5973\u5B69\uFF08\u5F00\u53D1\u5360\u4F4D\uFF09",category:"CHARACTER",glb:null,version:"placeholder-1",size:{x:.64,y:1.8,z:.64},scale:1,origin:"feet",facing:"+z",footprint:{x:1,z:1},rotations:[0,90,180,270],collider:{type:"aabb",half:{x:.32,z:.32},height:1.8},connectors:[],interactPoints:[],animations:[],priority:0,placeholderOf:"char-girl",lod:{enabled:!1,distances:[]},placeholder:!0,note:"\u540C\u7537\u5B69\u5360\u4F4D\uFF0C\u4EC5\u5360\u4F4D\u8272\u4E0D\u540C\uFF1B\u6B63\u5F0F GLB \u52A0\u8F7D\u5931\u8D25\u65F6\u7684\u964D\u7EA7\u76EE\u6807\u3002"},{assetId:"char-cat-placeholder",name:"\u732B\u54AA\uFF08\u5F00\u53D1\u5360\u4F4D\uFF09",category:"PET",glb:null,version:"placeholder-1",size:{x:.5,y:.55,z:.7},scale:1,origin:"feet",facing:"+z",footprint:{x:1,z:1},rotations:[0,90,180,270],collider:{type:"aabb",half:{x:.25,z:.3},height:.55},connectors:[],interactPoints:[{id:"pet",label:"\u629A\u6478",offset:{x:0,y:.5,z:.4}}],animations:[],priority:1,placeholderOf:"pet-cat",lod:{enabled:!1,distances:[]},placeholder:!0,note:"\u57FA\u7840\u51E0\u4F55\u4F53\u5360\u4F4D\uFF08\u4F53+\u5934+\u8033+\u5C3E\uFF09\uFF1B\u6B63\u5F0F GLB \u52A0\u8F7D\u5931\u8D25\u65F6\u7684\u964D\u7EA7\u76EE\u6807\u3002"},{assetId:"building-house-prototype",name:"\u60C5\u4FA3\u5C0F\u5C4B\uFF08\u4F53\u7D20\u642D\u5EFA\u539F\u578B\uFF09",category:"BUILDING",glb:null,version:"prototype-1",size:{x:6,y:4,z:5},scale:1,origin:"base",facing:"+z",footprint:{x:6,z:5},rotations:[0,90,180,270],collider:null,connectors:[{id:"door",offset:{x:0,y:0,z:2.5}}],interactPoints:[],animations:[],priority:5,placeholderOf:null,lod:{enabled:!1,distances:[]},placeholder:!0,note:"\u5BB6\u56ED\u6D4B\u8BD5\u5730\u56FE\u4E2D\u4EE5\u4F53\u7D20\u65B9\u5757\uFF08\u6728\u677F/\u77F3\u7816/\u8349\u9876\uFF09\u642D\u5EFA\u7684\u4F4F\u5B85\u539F\u578B\uFF0C\u4E0D\u662F\u6B63\u5F0F\u5EFA\u7B51 GLB \u8D44\u4EA7\uFF1B\u6B63\u5F0F\u5EFA\u7B51\u7531\u7528\u6237\u540E\u7EED\u63D0\u4F9B\u3002"},{assetId:"building-cathouse-prototype",name:"\u732B\u54AA\u5C0F\u5C4B\uFF08\u4F53\u7D20\u642D\u5EFA\u539F\u578B\uFF09",category:"BUILDING",glb:null,version:"prototype-1",size:{x:3,y:3,z:3},scale:1,origin:"base",facing:"+z",footprint:{x:3,z:3},rotations:[0,90,180,270],collider:null,connectors:[],interactPoints:[{id:"cat-wait",label:"\u732B\u54AA\u7B49\u5F85\u70B9",offset:{x:1,y:0,z:1}}],animations:[],priority:5,placeholderOf:null,lod:{enabled:!1,distances:[]},placeholder:!0,note:"\u5BB6\u56ED\u6D4B\u8BD5\u5730\u56FE\u4E2D\u4EE5\u4F53\u7D20\u65B9\u5757\uFF08\u6728\u677F\u5730\u677F/\u53CC\u5C42\u5899\u3001\u6C99\u57AB\uFF09\u642D\u5EFA\u7684\u65E0\u9876\u732B\u5C4B\u539F\u578B\uFF08x10..12/z7..9\uFF0C\u5317\u4FA7 (11,7) \u7559\u5165\u53E3\uFF0C\u8FDB\u6DF1 3 \u683C\uFF1B\u6709\u9876\u683C\u5728\u73B0\u884C\u5BFB\u8DEF\u7AD9\u7ACB\u9762\u53E3\u5F84\u4E0B\u4E0D\u53EF\u8FBE\uFF0C\u6545\u672C\u9636\u6BB5\u4E0D\u8BBE\u5C4B\u9876\uFF09\uFF0C\u4E0D\u662F\u6B63\u5F0F\u5EFA\u7B51 GLB \u8D44\u4EA7\uFF1B\u5C4B\u5185\u57AB\u5B50\u683C (11,8) \u4E3A PetBrain \u56DE\u732B\u5C4B/\u7B49\u5F85\u884C\u4E3A\u7684 homePoint\u3002\u6B63\u5F0F\u732B\u5C4B\u7531\u7528\u6237\u540E\u7EED\u63D0\u4F9B\u3002"},{assetId:"furniture-bench-prototype",name:"\u4F11\u606F\u957F\u6905\uFF08\u4F53\u7D20\u642D\u5EFA\u539F\u578B\uFF09",category:"FURNITURE",glb:null,version:"prototype-1",size:{x:2,y:2,z:1},scale:1,origin:"base",facing:"+z",footprint:{x:2,z:1},rotations:[0,90,180,270],collider:null,connectors:[],interactPoints:[],animations:[],priority:5,placeholderOf:null,lod:{enabled:!1,distances:[]},placeholder:!0,note:"\u5BB6\u56ED\u6D4B\u8BD5\u5730\u56FE\u4E2D\u592E\u82B1\u56ED\u5357\u7F18\u4EE5\u4F53\u7D20\u65B9\u5757\uFF08\u77F3\u817F+\u6728\u677F\u5EA7\u9762\uFF09\u642D\u5EFA\u7684\u957F\u6905\u539F\u578B\uFF0C\u4E0D\u662F\u6B63\u5F0F\u5BB6\u5177 GLB \u8D44\u4EA7\uFF1B\u6B63\u5F0F\u957F\u6905\u7531\u7528\u6237\u540E\u7EED\u63D0\u4F9B\u3002"},{assetId:"vegetation-tree-prototype",name:"\u6811\u6728\uFF08\u5B9E\u4F8B\u5316\u5360\u4F4D\uFF09",category:"VEGETATION",glb:null,version:"prototype-1",size:{x:.9,y:2.6,z:.9},scale:1,origin:"base",facing:"+z",footprint:{x:1,z:1},rotations:[0,45,90,135,180,225,270,315],collider:null,connectors:[],interactPoints:[],animations:[],priority:5,placeholderOf:null,lod:{enabled:!0,distances:[24]},placeholder:!0,note:"\u5706\u67F1\u6811\u5E72+\u7403\u4F53\u6811\u51A0\u7684\u57FA\u7840\u51E0\u4F55\u5360\u4F4D\uFF0C\u7ECF decorations \u4EE5 InstancedMesh \u5B9E\u4F8B\u5316\uFF08\u6811\u5E72/\u6811\u51A0\u5404\u4E00\u4EFD\u5B9E\u4F8B\u7F51\u683C\uFF09\uFF1B\u6B63\u5F0F\u690D\u88AB GLB \u5230\u4F4D\u540E\u66FF\u6362\u767B\u8BB0\u5373\u53EF\u3002"},{assetId:"decoration-meadow-set",name:"\u8349\u5730\u88C5\u9970\u7EC4\uFF08\u8349\u7C07/\u5C0F\u82B1/\u788E\u77F3\uFF09",category:"DECORATION",glb:null,version:"prototype-1",size:{x:.3,y:.3,z:.3},scale:1,origin:"base",facing:"+z",footprint:{x:1,z:1},rotations:[0,45,90,135,180,225,270,315],collider:null,connectors:[],interactPoints:[],animations:[],priority:6,placeholderOf:null,lod:{enabled:!0,distances:[24]},placeholder:!0,note:"\u7A0B\u5E8F\u51E0\u4F55\u88C5\u9970\uFF08\u9525\u4F53\u8349\u7C07/\u4E8C\u5341\u9762\u4F53\u82B1/\u5341\u4E8C\u9762\u4F53\u788E\u77F3\uFF09\uFF0CInstancedMesh \u5B9E\u4F8B\u5316\uFF0C\u7EAF\u89C6\u89C9\u65E0\u78B0\u649E\u3002"},{assetId:"test-cube-glb",name:"\u7BA1\u7EBF\u6D4B\u8BD5\u65B9\u5757\uFF08\u7A0B\u5E8F\u751F\u6210 GLB\uFF09",category:"RESOURCE",glb:null,version:"test-1",size:{x:1,y:1,z:1},scale:1,origin:"base",facing:"+z",footprint:{x:1,z:1},rotations:[0,90,180,270],collider:{type:"aabb",half:{x:.5,z:.5},height:1},connectors:[],interactPoints:[],animations:[],priority:9,placeholderOf:null,lod:{enabled:!1,distances:[]},placeholder:!0,note:"\u4EC5\u7528\u4E8E\u9A8C\u8BC1 GLB \u5BFC\u5165\u7BA1\u7EBF\u4E0E\u8D44\u4EA7\u66FF\u6362\u6D41\u7A0B\uFF0C\u7531\u4EE3\u7801\u751F\u6210\u51E0\u4F55\u4F53\u5BFC\u51FA\uFF0C\u4E0D\u662F\u7F8E\u672F\u8D44\u4EA7\u3002"}],jp=Object.freeze(nS.map(s=>Object.freeze(s))),iS=new Map(jp.map(s=>[s.assetId,s]));function hn(s){return iS.get(s)||null}var No=Object.freeze({boy:"char-boy",girl:"char-girl",cat:"pet-cat"});var mT=Object.freeze({name:"assets",stage:"20.2C",dependsOn:Object.freeze([])}),gT=Object.freeze(["model","texture","animation","audio"]);var sS=Object.freeze({"+z":0,"-z":Math.PI,"+x":-Math.PI/2,"-x":Math.PI/2});function jl(s,e){if(!e)return s;let t=e.scale||1,n=sS[e.facing]||0,i=e.originOffset||null;if(t===1&&n===0&&!i)return s;let r=new pt;return r.name=`asset-transform:${e.assetId}`,i&&s.position.set(i.x||0,i.y||0,i.z||0),s.scale.setScalar(t),s.rotation.y=n,r.add(s),r}var Jl=class{constructor(){this.loader=new Kl,this.cache=new Map,this.overrides=new Map,this.disposed=!1}registerAsset(e){if(!e||!e.assetId)throw new Error("registerAsset \u9700\u8981 assetId");return this.overrides.set(e.assetId,e.object||null),this.cache.delete(e.assetId),e.assetId}registerRuntimeOverride(e,t){this.overrides.set(e,t),this.cache.delete(e)}clearOverride(e){this.overrides.delete(e),this.cache.delete(e)}async loadAsset(e){return this.loadModel(e)}async loadModel(e){if(this.overrides.has(e)){let i=this.overrides.get(e);return i&&i.group?Do(i):{group:Fu(e),animations:[],placeholder:!0}}if(this.cache.has(e))try{let i=Do(await this.cache.get(e));return i.group=jl(i.group,hn(e)),i}catch(i){return this.cache.delete(e),this._fallback(e,i)}let t=hn(e);if(!t)throw new Error(`\u672A\u767B\u8BB0\u7684\u8D44\u4EA7\uFF1A${e}`);if(!t.glb)return{group:Fu(e),animations:[],placeholder:!0};let n=(async()=>{let i=await this.loader.loadAsync(t.glb);return{group:i.scene,animations:i.animations||[],placeholder:!1}})();this.cache.set(e,n);try{let i=Do(await n);return i.group=jl(i.group,t),i}catch(i){return this.cache.delete(e),this._fallback(e,i)}}_fallback(e,t){let n=hn(e);console.warn(`[orbit3d] \u6B63\u5F0F\u6A21\u578B\u52A0\u8F7D\u5931\u8D25\uFF0C\u964D\u7EA7\u4E3A\u5360\u4F4D\uFF1A${e}`,t);let i=n&&n.placeholderAsset||e;return{group:Fu(i),animations:[],placeholder:!0,fallback:!0,fallbackFor:e}}async loadModelFile(e,t){this._fileCache||(this._fileCache=new Map);let n=`${e}@${t}`,i=hn(e);if(this._fileCache.has(n)){let o=Do(await this._fileCache.get(n));return o.group=jl(o.group,i),o}let r=(async()=>{let o=await this.loader.loadAsync(t);return{group:o.scene,animations:o.animations||[],placeholder:!1}})();this._fileCache.set(n,r);try{let o=Do(await r);return o.group=jl(o.group,i),o}catch(o){return this._fileCache.delete(n),console.warn(`[orbit3d] LOD \u53D8\u4F53\u52A0\u8F7D\u5931\u8D25\uFF0C\u56DE\u9000\u4E3B\u6587\u4EF6\uFF1A${n}`,o),this.loadModel(e)}}async loadModelFromBuffer(e){let t=await this.loader.parseAsync(e,"");return{group:t.scene,animations:t.animations||[],placeholder:!1}}dispose(){this.disposed=!0,this.cache.clear(),this._fileCache&&this._fileCache.clear(),this.overrides.clear()}};function Do(s){return{group:Yl(s.group),animations:s.animations||[],placeholder:!!s.placeholder}}function Fu(s){let e=new pt;e.name=`placeholder:${s}`;let t=(r,o,a,l,c)=>{let h=new vt(r,new Jn({color:o}));return h.position.set(a,l,c),h.castShadow=!0,e.add(h),h},n=hn(s);if(s==="char-cat-placeholder"||n&&n.category==="PET"){t(new xs(.26,12,10),15921906,0,.26,0),t(new xs(.17,12,10),15921906,0,.48,.22),t(new $n(.06,.14,6),15921906,-.1,.64,.22),t(new $n(.06,.14,6),15921906,.1,.64,.22);let r=t(new qi(.035,.05,.42,6),15263976,0,.34,-.3);return r.rotation.x=.7,e}let i=s==="char-girl-placeholder"?15240112:6000089;return t(new to(.3,.85,4,10),i,0,.95,0),t(new xs(.24,14,12),15911328,0,1.62,0),t(new Vn(.34,.1,.34),4013373,0,1.86,0),e}var yT=Object.freeze({name:"physics",stage:"20.1",dependsOn:Object.freeze(["voxel"])}),rS=-24,oS=-32,Jp=1.02;function Qp(s={}){let e=s.position||{x:0,y:0,z:0};return{position:{x:e.x,y:e.y,z:e.z},velocity:{x:0,y:0,z:0},halfWidth:s.halfWidth??.32,height:s.height??1.8,onGround:!1,inWater:!1}}function em(s){let e=s.halfWidth;return{minX:s.position.x-e,maxX:s.position.x+e,minY:s.position.y,maxY:s.position.y+s.height,minZ:s.position.z-e,maxZ:s.position.z+e}}function tm(s,e,t,n,i){if(e<0||n<0||e>=s.sizeX||n>=s.sizeZ)return!0;let r=s.get(e,t,n);return!!(an(r)||In(r))}function aS(s,e,t){let n=em(e),i=Math.floor(n.minX),r=Math.floor(n.maxX),o=Math.floor(n.minZ),a=Math.floor(n.maxZ),l=null;for(let c=i;c<=r;c+=1)for(let h=o;h<=a;h+=1)for(let u=Math.floor(t);u>=Math.floor(t)-2;u-=1){if(!tm(s,c,u,h,e))continue;let d=u+1;d<=t+.001&&(l===null||d>l)&&(l=d)}return l}function Qi(s,e){let t=em(e),n=Math.floor(t.minX),i=Math.floor(t.maxX),r=Math.floor(t.minY),o=Math.floor(t.maxY),a=Math.floor(t.minZ),l=Math.floor(t.maxZ);for(let c=r;c<=o;c+=1)for(let h=n;h<=i;h+=1)for(let u=a;u<=l;u+=1)if(tm(s,h,c,u,e)&&t.maxX>h&&t.minX<h+1&&t.maxY>c&&t.minY<c+1&&t.maxZ>u&&t.minZ<u+1)return!0;return!1}function lS(s,e,t,n){if(t===0&&n===0)return!1;let i=e.position.x,r=e.position.z;if(e.position.x+=t,e.position.z+=n,!Qi(s,e))return!1;let o=e.position.y;for(let a=.25;a<=Jp;a+=.25)if(e.position.y=o+a,!Qi(s,e)){e.position.y=o+a-.5;let l=Qi(s,e);if(e.position.y=o+a,l)return!0}return e.position.y=o,e.position.x=i+t,e.position.z=r,Qi(s,e)&&(e.position.x=i),e.position.z=r+n,Qi(s,e)&&(e.position.z=r),!1}function nm(s,e,t,n,{gravity:i=!0}={}){i&&(e.velocity.y=Math.max(oS,e.velocity.y+rS*t));let r=e.onGround,o=e.position.x,a=e.position.z,l=lS(s,e,n.x*t,n.z*t);if(r&&(e.position.x!==o||e.position.z!==a)){let d=Math.floor(e.position.x),f=Math.floor(e.position.z);if(s.isWaterColumn(d,f)){let p=s.columnTop(d,f)+1;if(e.position.y<p+Jp){let _=Math.floor(e.position.x+Math.sign(e.position.x-o)*(e.halfWidth+.15)),m=Math.floor(e.position.z+Math.sign(e.position.z-a)*(e.halfWidth+.15));s.isWaterColumn(_,m)&&(e.position.x=o,e.position.z=a)}}}let c=e.velocity.y*t;if(e.onGround=!1,c!==0){let d=e.position.y;if(e.position.y+=c,Qi(s,e)){if(c<0){let f=aS(s,e,d);e.position.y=f!==null?f:d,e.onGround=!0}else{let f=0;for(;Qi(s,e)&&f<64;)e.position.y-=.02,f+=1}e.velocity.y=0}}if(!e.onGround&&e.velocity.y<=0){let d=e.position.y;e.position.y=d-.06,Qi(s,e)&&(e.onGround=!0,e.velocity.y<0&&(e.velocity.y=0)),e.position.y=d}e.position.x=Math.min(s.sizeX-e.halfWidth-.01,Math.max(e.halfWidth+.01,e.position.x)),e.position.z=Math.min(s.sizeZ-e.halfWidth-.01,Math.max(e.halfWidth+.01,e.position.z)),e.position.y<0&&(e.position.y=0,e.velocity.y=0,e.onGround=!0);let h=Math.floor(e.position.x),u=Math.floor(e.position.z);return e.inWater=s.isWaterColumn(h,u)&&e.position.y<=s.columnTop(h,u)+1.01,{stepped:l}}function Ar(s,e,t,n,{hitLiquid:i=!1}={}){let r=Math.hypot(t.x,t.y,t.z)||1,o=t.x/r,a=t.y/r,l=t.z/r,c=Math.floor(e.x),h=Math.floor(e.y),u=Math.floor(e.z),d=o>0?1:-1,f=a>0?1:-1,p=l>0?1:-1,_=o!==0?Math.abs(1/o):1/0,m=a!==0?Math.abs(1/a):1/0,g=l!==0?Math.abs(1/l):1/0,y=e.x-c,A=e.y-h,v=e.z-u,b=o!==0?(o>0?1-y:y)*_:1/0,E=a!==0?(a>0?1-A:A)*m:1/0,x=l!==0?(l>0?1-v:v)*g:1/0,S=0,C=0,R=0,L=0;for(let D=0;D<256;D+=1){let k=s.get(c,h,u);if(k!==Y.AIR&&(an(k)||i&&In(k)))return{x:c,y:h,z:u,nx:S,ny:C,nz:R,distance:L,blockId:k};if(b<E&&b<x?(c+=d,L=b,b+=_,S=-d,C=0,R=0):E<x?(h+=f,L=E,E+=m,S=0,C=-f,R=0):(u+=p,L=x,x+=g,S=0,C=0,R=-p),L>n)return null}return null}var MT=Object.freeze({name:"navigation",stage:"20.1",dependsOn:Object.freeze(["voxel","physics"])}),cS=2;function es(s,e,t){let n=s.standHeight(e,t);if(n===null)return!1;for(let i=0;i<cS;i+=1){let r=s.get(e,n+i,t);if(an(r))return!1}return!0}function Ls(s,e){return s+","+e}function im(s,e,t){if(!es(s,t.x,t.z)){let p=s.get(t.x,s.columnTop(t.x,t.z),t.z);return{ok:!1,reason:In(p)?"\u76EE\u6807\u5728\u6C34\u57DF\u4E2D":"\u76EE\u6807\u4E0D\u53EF\u7AD9\u7ACB"}}if(!es(s,e.x,e.z))return{ok:!1,reason:"\u8D77\u70B9\u4E0D\u53EF\u7AD9\u7ACB"};let n=new zu,i=new Map,r=new Map([[Ls(e.x,e.z),0]]),o=new Set,a=(p,_)=>Math.hypot(p-t.x,_-t.z);n.push({x:e.x,z:e.z,f:a(e.x,e.z)});let l=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[-1,-1,Math.SQRT2]],c=null,h=0;for(;n.size&&h<2e4;){h+=1;let p=n.pop(),_=Ls(p.x,p.z);if(o.has(_))continue;if(o.add(_),p.x===t.x&&p.z===t.z){c=p;break}let m=s.standHeight(p.x,p.z);for(let[g,y,A]of l){let v=p.x+g,b=p.z+y;if(!es(s,v,b))continue;let E=s.standHeight(v,b);if(Math.abs(E-m)>1||g!==0&&y!==0&&(!es(s,p.x+g,p.z)||!es(s,p.x,p.z+y)))continue;let x=Ls(v,b),S=(r.get(_)??1/0)+A;S<(r.get(x)??1/0)&&(r.set(x,S),i.set(x,p),n.push({x:v,z:b,f:S+a(v,b)}))}}if(!c)return{ok:!1,reason:"\u6CA1\u6709\u53EF\u8FBE\u8DEF\u5F84"};let u=[],d=c;for(;d;)u.push({x:d.x,z:d.z}),d=i.get(Ls(d.x,d.z));return u.reverse(),{ok:!0,path:uS(s,u).map(p=>({x:p.x+.5,y:s.standHeight(p.x,p.z),z:p.z+.5}))}}function hS(s,e,t){let n=Math.hypot(t.x-e.x,t.z-e.z),i=Math.max(1,Math.ceil(n/.25)),r=s.standHeight(e.x,e.z),o=Ls(e.x,e.z);for(let a=1;a<=i;a+=1){let l=a/i,c=Math.floor(e.x+.5+(t.x-e.x)*l),h=Math.floor(e.z+.5+(t.z-e.z)*l);if(Ls(c,h)===o)continue;if(o=Ls(c,h),!es(s,c,h))return!1;let u=s.standHeight(c,h);if(Math.abs(u-r)>1)return!1;r=u}return!0}function uS(s,e){if(e.length<=2)return e;let t=[e[0]],n=0;for(;n<e.length-1;){let i=e.length-1;for(;i>n+1&&!hS(s,e[n],e[i]);)i-=1;t.push(e[i]),n=i}return t}var zu=class{constructor(){this.items=[]}get size(){return this.items.length}push(e){let t=this.items;t.push(e);let n=t.length-1;for(;n>0;){let i=n-1>>1;if(t[i].f<=t[n].f)break;[t[i],t[n]]=[t[n],t[i]],n=i}}pop(){let e=this.items,t=e[0],n=e.pop();if(e.length){e[0]=n;let i=0;for(;;){let r=i*2+1,o=r+1,a=i;if(r<e.length&&e[r].f<e[a].f&&(a=r),o<e.length&&e[o].f<e[a].f&&(a=o),a===i)break;[e[a],e[i]]=[e[i],e[a]],i=a}}return t}};var sm=Object.freeze(["idle","walk","run","jump","fall","land","sit","wave","happy","interact"]),Bu=Object.freeze(["idle","walk","run","jump","fall"]),ku=Object.freeze(["land","wave","happy","interact"]),rm=Object.freeze([["idle",/idle|stand|wait/i],["walk",/walk/i],["run",/run|sprint/i],["jump",/jump/i],["fall",/fall|air|drop/i],["land",/land/i],["sit",/sit|seat/i],["wave",/wave|hello|greet/i],["happy",/happy|joy|cheer/i],["interact",/interact|pet|touch|play/i]]);function om(s=[]){let e=new Map;for(let[n,i]of rm){let r=s.find(o=>i.test(o.name));r&&e.set(n,r)}let t=sm.filter(n=>!e.has(n));return{byState:e,missing:t}}var Oo=class{constructor(e,t=[],n={}){this.root=e,this.blendSeconds=kt.clamp(n.blendSeconds??.22,.15,.3),this.walkNominalSpeed=n.walkNominalSpeed||3.2,this.runNominalSpeed=n.runNominalSpeed||5.6,this.loco="idle",this.active="idle",this.speed=0,this.speedRatio=1,this.walkCycle=0,this.sitHeld=!1,this._oneshot=null,this.mixer=null,this.actions=new Map,this.currentAction=null;let{byState:i,missing:r}=om(t||[]);if(this.missing=r,i.size){this.mixer=new dr(e);for(let[o,a]of i)this.actions.set(o,this.mixer.clipAction(a));this.mode="clips",this.mixer.addEventListener("finished",o=>{this._oneshot&&o.action===this._oneshot&&this._endOneshot()}),this._switchTo("idle")}else n.allowProcedural?this.mode="procedural":this.mode="static"}get hasClips(){return this.mode==="clips"}hasState(e){return this.actions.has(e)}missingStates(){return[...this.missing]}_actionFor(e){return e==="fall"&&!this.actions.has("fall")?this.actions.get("jump"):this.actions.get(e)||this.actions.get("idle")}_switchTo(e,{once:t=!1}={}){if(!this.mixer){this.active=e;return}let n=this._actionFor(e);this.active=e,!(!n||n===this.currentAction)&&(n.reset(),n.setLoop(t?Il:Pl),n.clampWhenFinished=t,n.timeScale=1,n.fadeIn(this.blendSeconds).play(),this.currentAction&&this.currentAction.fadeOut(this.blendSeconds),this.currentAction=n,t&&(this._oneshot=n))}_endOneshot(){this._oneshot=null,this._switchTo(this.loco)}setLocomotion(e,t=0){if(Bu.includes(e)&&(this.loco=e,this.speed=t,!this._oneshot)){if(this.sitHeld){if(e==="idle")return;this.sitHeld=!1}e!==this.active&&this._switchTo(e)}}playOnce(e){return!ku.includes(e)||!this.mixer||!this.actions.has(e)?!1:(this.sitHeld=!1,this._switchTo(e,{once:!0}),!0)}toggleSit(){return!this.mixer||!this.actions.has("sit")?!1:(this.sitHeld?(this.sitHeld=!1,this._switchTo(this.loco)):(this.sitHeld=!0,this._oneshot=null,this._switchTo("sit")),!0)}get sitting(){return this.sitHeld}setState(e,t=0){return Bu.includes(e)?this.setLocomotion(e,t):e==="sit"?this.toggleSit():this.playOnce(e)}get state(){return this.active}snapshotState(){return{loco:this.loco,active:this.active,sitHeld:this.sitHeld,oneshot:!!this._oneshot,time:this.currentAction?this.currentAction.time:0,speed:this.speed}}restoreState(e){if(e){if(this.loco=e.loco||"idle",this.speed=e.speed||0,!this.mixer){this.active=this.loco;return}if(e.sitHeld&&this.actions.has("sit")?(this.sitHeld=!0,this._switchTo("sit")):e.oneshot&&ku.includes(e.active)&&this.actions.has(e.active)?this._switchTo(e.active,{once:!0}):this._switchTo(this.loco),this.currentAction){let t=this.currentAction.getClip?this.currentAction.getClip().duration:0;t>0&&e.time>0&&(this.currentAction.time=e.time%t)}}}update(e){if(this.mixer){if(this.currentAction&&(this.active==="walk"||this.active==="run")){let r=this.active==="run"?this.runNominalSpeed:this.walkNominalSpeed;this.speedRatio=kt.clamp(this.speed/Math.max(.01,r),.55,1.7),this.currentAction.timeScale=this.speedRatio}this.mixer.update(e);return}if(this.mode!=="procedural")return;let t=this.root.children[0];if(!t)return;let n=performance.now()/1e3,i=this.loco;if(i==="walk"||i==="run"){let r=i==="run"?11:8;this.walkCycle+=e*r,t.position.y=Math.abs(Math.sin(this.walkCycle))*(i==="run"?.09:.06),t.rotation.x=Math.sin(this.walkCycle*.5)*.02+(i==="run"?.08:.03)}else i==="jump"||i==="fall"?(t.position.y=.04,t.rotation.x=-.06):(t.position.y=Math.sin(n*1.6)*.015,t.rotation.x=0)}dispose(){this.mixer&&(this.mixer.stopAllAction(),this.mixer.uncacheRoot(this.root),this.mixer=null)}};var IT=Object.freeze({name:"character",stage:"20.2C",dependsOn:Object.freeze(["assets","physics","navigation"])}),PT=Object.freeze(["boy","girl","cat"]),dS=3.2,fS=5.6,pS=8.2,mS=8,gS=.32,Uo=class{constructor({world:e,spawn:t,bodySize:n={},walkSpeed:i=dS,runSpeed:r=fS,jumpVelocity:o=pS,canJump:a=!0,turnRate:l=mS}){this.world=e,this.body=Qp({position:{x:t.x,y:t.y,z:t.z},halfWidth:n.halfWidth??.32,height:n.height??1.8}),this.walkSpeed=i,this.runSpeed=r,this.jumpVelocity=o,this.canJump=a,this.turnRate=l,this.facing=0,this.intent={x:0,z:0,run:!1,jump:!1},this.path=null,this.pathIndex=0,this.pathRun=!1,this.modelRoot=null,this.anim=null,this.wasGrounded=!0,this.landPulse=0,this.lastLanding=null,this._vel={x:0,z:0},this._airState="jump",this.animState="idle"}attachModel(e,t={}){let n=new pt;n.name="character-model-wrap";let i=new pt;i.name="character-model";let r=e.group;return i.add(r),n.add(i),this.modelRoot=n,this.anim=new Oo(n,e.animations||[],{allowProcedural:!!e.placeholder,blendSeconds:t.blendSeconds,walkNominalSpeed:t.walkNominalSpeed,runNominalSpeed:t.runNominalSpeed}),this.modelPlaceholder=!!e.placeholder,this.modelFallback=!!e.fallback,this._animationConfig=t||{},this._syncModel(),n}swapModel(e,t=null){if(!this.modelRoot||!this.anim)return!1;let n=t||this._animationConfig||{},i=this.anim.snapshotState?this.anim.snapshotState():null;this.anim.dispose();let r=this.modelRoot.children[0];if(!r)return!1;for(;r.children.length;)r.remove(r.children[0]);return r.add(e.group),this.anim=new Oo(this.modelRoot,e.animations||[],{allowProcedural:!!e.placeholder,blendSeconds:n.blendSeconds,walkNominalSpeed:n.walkNominalSpeed,runNominalSpeed:n.runNominalSpeed}),i&&this.anim.restoreState(i),this.modelPlaceholder=!!e.placeholder,this.modelFallback=!!e.fallback,this._animationConfig=n,!0}setIntent({x:e=0,z:t=0,run:n=!1,jump:i=!1}={}){this.intent={x:e,z:t,run:n,jump:i},(e!==0||t!==0)&&this.cancelPath()}moveTo(e){let t={x:Math.floor(this.body.position.x),z:Math.floor(this.body.position.z)},n={x:Math.floor(e.x),z:Math.floor(e.z)},i=im(this.world,t,n);return i.ok?(this.path=i.path,this.pathIndex=0,{ok:!0,points:i.path.length}):i}cancelPath(){this.path=null,this.pathIndex=0}get followingPath(){return!!this.path}teleport(e,t,n){this.body.position.x=e,this.body.position.y=t,this.body.position.z=n,this.body.velocity.y=0,this._vel.x=0,this._vel.z=0,this.cancelPath(),this._syncModel()}update(e){let t=this.body,n=0,i=0,r=!1;if(this.path&&this.pathIndex<this.path.length){let u=this.path[this.pathIndex],d=u.x-t.position.x,f=u.z-t.position.z,p=Math.hypot(d,f);if(p<gS)this.pathIndex+=1,this.pathIndex>=this.path.length&&this.cancelPath();else{let _=this.pathRun?this.runSpeed:this.walkSpeed;n=d/p*_,i=f/p*_,this.pathRun&&(r=!0)}}if(this.intent.x!==0||this.intent.z!==0){let u=this.intent.run?this.runSpeed:this.walkSpeed,d=Math.hypot(this.intent.x,this.intent.z)||1;n=this.intent.x/d*u*Math.min(1,d),i=this.intent.z/d*u*Math.min(1,d),r=this.intent.run}this.intent.jump&&this.canJump&&t.onGround&&(t.velocity.y=this.jumpVelocity,t.onGround=!1,this._airState="jump"),this.intent.jump=!1;let o=(t.onGround?20:7)*e;this._vel.x=lm(this._vel.x,n,o),this._vel.z=lm(this._vel.z,i,o),Math.abs(this._vel.x)<.01&&n===0&&(this._vel.x=0),Math.abs(this._vel.z)<.01&&i===0&&(this._vel.z=0);let a=t.velocity.y,l=t.onGround;nm(this.world,t,e,{x:this._vel.x,z:this._vel.z});let c=Math.hypot(this._vel.x,this._vel.z);if(c>.1){let u=Math.atan2(this._vel.x,this._vel.z);this.facing=am(this.facing,u,this.turnRate*e)}let h;return t.onGround?(!l&&a<-3.2&&(this.lastLanding={fallSpeed:Math.round(-a*10)/10},this.landPulse=.25,this.anim&&this.anim.playOnce("land")),h=c<.15?"idle":r||c>this.walkSpeed+.3?"run":"walk"):(t.velocity.y>.8?this._airState="jump":t.velocity.y<-.8&&(this._airState="fall"),h=this._airState),this.animState=h,this.anim&&this.anim.setLocomotion(h,c),this.anim&&this.anim.update(e),this._syncModel(),{state:h,speed:c}}facePoint(e,t,n){let i=e-this.body.position.x,r=t-this.body.position.z;if(Math.hypot(i,r)<.05)return;let o=Math.atan2(i,r);this.facing=am(this.facing,o,this.turnRate*n),this._syncModel()}playEmote(e){return this.anim?e==="sit"?this.anim.toggleSit():this.anim.playOnce(e):!1}_syncModel(){this.modelRoot&&(this.modelRoot.position.set(this.body.position.x,this.body.position.y,this.body.position.z),this.modelRoot.rotation.y=this.facing)}get position(){return this.body.position}get speed2d(){return Math.hypot(this._vel.x,this._vel.z)}dispose(){this.anim&&this.anim.dispose()}};function am(s,e,t){let n=e-s;for(;n>Math.PI;)n-=Math.PI*2;for(;n<-Math.PI;)n+=Math.PI*2;return Math.abs(n)<=t?e:s+Math.sign(n)*t}function lm(s,e,t){return s<e?Math.min(e,s+t):Math.max(e,s-t)}var DT=Object.freeze(["rest","wander","follow","approach","stay","gohome","wait"]),Hu=class{constructor({rng:e=Math.random}={}){this.rng=e,this.state="rest",this.timer=2+e()*2,this.homePoint=null,this.waitPoint=null}interact(){return this.state="approach",this.timer=8,this.state}setHome(e){return this.homePoint=e?{x:e.x,z:e.z}:null,this.homePoint}goHome(){return this.homePoint?(this._to("gohome",25),!0):!1}waitAt(e,t=8){return e?(this.waitPoint={x:e.x,z:e.z},this._to("wait",t),!0):!1}update(e,t){this.timer-=e;let n=this.rng;switch(this.state){case"rest":t.dist>4.2?this._to("follow"):this.timer<=0&&(this.homePoint&&t.homeDist!=null&&t.homeDist>3&&n()<.3?this._to("gohome",25):this._to(n()<.6?"wander":"rest",2+n()*3));break;case"wander":t.dist>5.2?this._to("follow"):(t.arrived||this.timer<=0)&&this._to("rest",2.5+n()*3.5);break;case"follow":t.dist<=1.7&&this._to("stay",2+n()*2);break;case"approach":t.dist<=1.35?this._to("stay",3+n()*2):this.timer<=0&&this._to("stay",2);break;case"stay":t.dist>3.4?this._to("follow"):this.timer<=0&&!t.ownerMoving&&this._to(n()<.5?"wander":"rest",2+n()*3);break;case"gohome":t.homeDist!=null&&t.homeDist<=.9?(this.waitPoint=this.homePoint?{...this.homePoint}:null,this._to("wait",6+n()*6)):this.timer<=0&&this._to("rest",2);break;case"wait":t.dist>6.5?this._to("follow"):this.timer<=0&&this._to("rest",2+n()*3);break;default:this._to("rest",2)}return this.state}_to(e,t){return this.state=e,t!==void 0&&(this.timer=t),e}get wantsFaceOwner(){return this.state==="stay"}};function Gu(s){let e=s|0;return()=>{e=e+1831565813|0;let t=Math.imul(e^e>>>15,1|e);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296}}var Ql=class{constructor({world:e,character:t,rng:n,homePoint:i=null}){this.world=e,this.character=t,this.brain=new Hu({rng:n||Gu(20261208)}),this._repath=0,this._hasTarget=!1,this.homePoint=i?{x:i.x,z:i.z}:null,this.homePoint&&this.brain.setHome(this.homePoint)}get state(){return this.brain.state}interact(){this.brain.interact(),this._repath=0}goHome(){let e=this.brain.goHome();return e&&(this._repath=0),e}waitAt(e,t=8){let n=this.brain.waitAt(e,t);return n&&(this._repath=0),n}_distTo(e){if(!e)return null;let t=this.character.position;return Math.hypot(e.x-t.x,e.z-t.z)}pickWanderPoint(){let e=this.character.position,t=this.brain.rng;for(let n=0;n<8;n+=1){let i=t()*Math.PI*2,r=1.6+t()*3.2,o=Math.floor(e.x+Math.cos(i)*r),a=Math.floor(e.z+Math.sin(i)*r);if(!(o<1||a<1||o>=this.world.sizeX-1||a>=this.world.sizeZ-1)&&es(this.world,o,a))return{x:o+.5,z:a+.5}}return null}update(e,t){let n=this.character,i=t.position,r=n.position,o=Math.hypot(i.x-r.x,i.z-r.z),a=this._distTo(this.homePoint),l=!n.followingPath&&this._hasTarget,c=this.brain.update(e,{dist:o,ownerMoving:t.speed2d>.3,arrived:l,homeDist:a});if(this._repath-=e,c==="gohome"&&this.homePoint){if(n.pathRun=a!==null&&a>5.5,a!==null&&a<=.9)n.followingPath&&n.cancelPath(),this._hasTarget=!1;else if(this._repath<=0){let h=n.moveTo({x:this.homePoint.x,z:this.homePoint.z});this._hasTarget=h.ok,this._repath=.6}}else if(c==="wait"){n.pathRun=!1;let h=this.brain.waitPoint,u=this._distTo(h);if(h&&u!==null&&u>1.1){if(this._repath<=0){let d=n.moveTo({x:h.x,z:h.z});this._hasTarget=d.ok,this._repath=.6}}else n.followingPath&&n.cancelPath(),this._hasTarget=!1}else if(c==="follow"||c==="approach"){if(n.pathRun=o>5.5,o<1.45)n.followingPath&&n.cancelPath(),this._hasTarget=!1;else if(this._repath<=0){let h=n.moveTo({x:i.x,z:i.z});this._hasTarget=h.ok,this._repath=.6}}else if(c==="wander"){if(n.pathRun=!1,!n.followingPath&&this._repath<=0){let h=this.pickWanderPoint();if(h){let u=n.moveTo(h);this._hasTarget=u.ok}else this._hasTarget=!0;this._repath=.6}}else n.pathRun=!1,n.followingPath&&n.cancelPath(),this._hasTarget=!1,c==="stay"&&n.facePoint(i.x,i.z,e);return n.update(e),c}dispose(){this.character&&this.character.dispose()}};var xS=Object.freeze({low:.55,medium:1,high:1.25});function cm(s,e,t="medium"){if(!Array.isArray(e)||e.length<2)return 0;let n=xS[t]??1;return s<e[0]*n?0:s<e[1]*n?1:2}function Vu(s){if(!s||!s.lod||!s.lod.enabled)return null;let e=s.lod.files;return!Array.isArray(e)||e.length!==3?null:e}var zT=Object.freeze({name:"camera",stage:"20.2B",dependsOn:Object.freeze(["engine"])}),_S=Object.freeze(["follow","overhead","free"]),Un={minDistance:3.5,maxDistance:16,defaultDistance:8.5,minPitch:.12,maxPitch:1.35,defaultPitch:.62,defaultYaw:-.47,targetHeight:1.55},BT=Object.freeze({...Un}),ec=class{constructor({world:e,camera:t}){this.world=e,this.camera=t,this.mode="follow",this.yaw=Un.defaultYaw,this.pitch=Un.defaultPitch,this.distance=Un.defaultDistance,this.target=new F(5.5,6.5,25.5),this.freePos=new F(5.5,9,34),this.freeYaw=Math.PI,this.freePitch=-.35,this.overheadHeight=26,this.overheadCenter=new F(16,5,16),this._desired=new F}setMode(e){if(!_S.includes(e))return!1;if(e==="free"&&this.mode!=="free"){this.freePos.copy(this.camera.position);let t=new F;this.camera.getWorldDirection(t),this.freeYaw=Math.atan2(t.x,-t.z),this.freePitch=Math.asin(kt.clamp(t.y,-1,1))}return e==="overhead"&&this.overheadCenter.set(this.target.x,0,this.target.z),this.mode=e,!0}orbit(e,t){this.mode==="follow"?(this.yaw-=e,this.pitch=kt.clamp(this.pitch+t,Un.minPitch,Un.maxPitch)):this.mode==="free"&&(this.freeYaw-=e,this.freePitch=kt.clamp(this.freePitch+t,-1.4,1.4))}pan(e,t){this.mode==="overhead"&&(this.overheadCenter.x=kt.clamp(this.overheadCenter.x+e,0,this.world.sizeX),this.overheadCenter.z=kt.clamp(this.overheadCenter.z+t,0,this.world.sizeZ))}zoom(e){if(this.mode==="follow")this.distance=kt.clamp(this.distance*e,Un.minDistance,Un.maxDistance);else if(this.mode==="overhead")this.overheadHeight=kt.clamp(this.overheadHeight*e,14,40);else{let t=new F;this.camera.getWorldDirection(t),this.freePos.addScaledVector(t,(1-e)*6)}}reset(){this.yaw=Un.defaultYaw,this.pitch=Un.defaultPitch,this.distance=Un.defaultDistance,this.mode!=="follow"&&this.setMode("follow")}moveFree(e,t,n,i,r=10){let o=Math.sin(this.freeYaw),a=Math.cos(this.freeYaw),l=Math.sin(this.freeYaw),c=-Math.cos(this.freeYaw);this.freePos.x+=(l*e+-c*t)*r*i,this.freePos.z+=(c*e+l*t)*r*i,this.freePos.y=kt.clamp(this.freePos.y+n*r*i,1,40),this.freePos.x=kt.clamp(this.freePos.x,-6,this.world.sizeX+6),this.freePos.z=kt.clamp(this.freePos.z,-6,this.world.sizeZ+6)}update(e,t){let n=this.camera;if(this.mode==="follow"){let i=this._desired.set(t.x,t.y+Un.targetHeight,t.z),r=1-Math.exp(-e*7);this.target.lerp(i,r);let o=Math.cos(this.pitch),a=Math.sin(this.pitch),l=new F(Math.sin(this.yaw)*o,a,Math.cos(this.yaw)*o),c=this.distance,h=l.clone(),u=Ar(this.world,{x:this.target.x,y:this.target.y,z:this.target.z},{x:h.x,y:h.y,z:h.z},this.distance,{hitLiquid:!1});u&&(c=Math.max(1.4,u.distance-.35));let d=this.target.clone().addScaledVector(l,c),f=this.world.standHeight(Math.floor(d.x),Math.floor(d.z)),p=f===null?.6:f+.45;d.y<p&&(d.y=p),d.y<.6&&(d.y=.6),n.position.lerp(d,1-Math.exp(-e*10)),n.lookAt(this.target.x,this.target.y,this.target.z)}else if(this.mode==="overhead"){let i=new F(this.overheadCenter.x,this.overheadHeight,this.overheadCenter.z+.02);n.position.lerp(i,1-Math.exp(-e*8)),n.lookAt(this.overheadCenter.x,0,this.overheadCenter.z)}else{n.position.copy(this.freePos);let i=new F(Math.sin(this.freeYaw)*Math.cos(this.freePitch),Math.sin(this.freePitch),-Math.cos(this.freeYaw)*Math.cos(this.freePitch));n.lookAt(this.freePos.clone().add(i))}}get headingYaw(){return this.mode==="free"?Math.PI-this.freeYaw:this.mode==="overhead"?Math.PI:this.yaw+Math.PI}};var VT=Object.freeze({name:"interaction",stage:"20.1",dependsOn:Object.freeze(["physics","character"])});function hm(s,e,t){let n=new Ii;n.setFromCamera(new Le(t.x,t.y),e);let i=n.ray.origin,r=n.ray.direction,o=Ar(s,{x:i.x,y:i.y,z:i.z},{x:r.x,y:r.y,z:r.z},60,{hitLiquid:!0});return o?{block:{x:o.x,y:o.y,z:o.z,id:o.blockId,def:Dt(o.blockId)},point:{x:i.x+r.x*o.distance,y:i.y+r.y*o.distance,z:i.z+r.z*o.distance},face:{x:o.nx,y:o.ny,z:o.nz},distance:o.distance}:null}function um(s,e,t){return t==="inspect"?!e||!e.def?{ok:!1,reason:"\u6CA1\u6709\u53EF\u67E5\u770B\u7684\u76EE\u6807"}:{ok:!0,action:t,message:`${e.def.name}\uFF08${e.x}, ${e.y}, ${e.z}\uFF09`+(e.def.liquid?" \xB7 \u6C34\u57DF\u4E0D\u53EF\u8FDB\u5165":e.def.solid?" \xB7 \u5B9E\u4F53\u65B9\u5757":"")}:{ok:!1,reason:`\u52A8\u4F5C\u300C${t}\u300D\u5C1A\u672A\u5F00\u653E`,notOpen:!0}}var XT=Object.freeze({name:"persistence",stage:"20.1",dependsOn:Object.freeze(["voxel"])}),dm="orbit3d-world/v1",yS="orbit3d:";function Wu(){try{return typeof localStorage<"u"?localStorage:null}catch{return null}}var tc=new Map,Xu=class{constructor(e="local-test-world"){this.worldId=e,this.key=yS+e}load(){let e=Wu(),t=null;if(e)try{t=e.getItem(this.key)}catch{t=null}if(t||(t=tc.get(this.key)||null),!t)return null;try{let n=JSON.parse(t);return!n||n.format!==dm?null:n}catch{return null}}save(e){let t=this.load(),n=e.expectedRevision??null;if(n!==null&&t&&t.revision!==n)return{ok:!1,reason:"revision \u51B2\u7A81",revision:t.revision};let i={format:dm,worldId:this.worldId,seed:e.seed,revision:(t?t.revision:0)+1,edits:e.edits||{},savedAt:Date.now()},r=JSON.stringify(i),o=Wu();if(o)try{o.setItem(this.key,r)}catch{tc.set(this.key,r)}else tc.set(this.key,r);return{ok:!0,revision:i.revision}}clear(){let e=Wu();if(e)try{e.removeItem(this.key)}catch{}tc.delete(this.key)}};function fm(s){return new Xu(s)}var wr="orbit3d-build/v1",At=Object.freeze({PLACE:"place",REMOVE:"remove",ROTATE:"rotate"}),qu=Object.freeze([At.PLACE,At.REMOVE,At.ROTATE]),YT=Object.freeze([Object.freeze({x:1,y:0,z:0}),Object.freeze({x:-1,y:0,z:0}),Object.freeze({x:0,y:1,z:0}),Object.freeze({x:0,y:-1,z:0}),Object.freeze({x:0,z:1,y:0}),Object.freeze({x:0,z:-1,y:0})]);function vS(s){if(!s)return null;let e=Math.sign(Number(s.x)||0),t=Math.sign(Number(s.y)||0),n=Math.sign(Number(s.z)||0);return Math.abs(e)+Math.abs(t)+Math.abs(n)!==1?null:{x:e,y:t,z:n}}function SS(s){return((Number.isFinite(s)?Math.round(s):0)%4+4)%4}var pm=0;function MS(s="op"){pm+=1;let e=Math.random().toString(36).slice(2,8);return`${s}-${Date.now().toString(36)}-${pm.toString(36)}-${e}`}function ci({type:s=At.PLACE,opId:e=MS(),actor:t="local",worldVersion:n=0,baseVersion:i=null,x:r=0,y:o=0,z:a=0,blockId:l=0,face:c=null,rot:h=0,expectedBlockId:u=null,affected:d=null,ts:f=0}={}){let p=Array.isArray(d)?d.filter(_=>_&&Number.isFinite(_.x)&&Number.isFinite(_.y)&&Number.isFinite(_.z)).map(_=>Object.freeze({x:Math.round(_.x),y:Math.round(_.y),z:Math.round(_.z),id:Math.round(Number(_.id)||0)})):null;return Object.freeze({protocol:wr,opId:String(e),type:String(s),actor:String(t),worldVersion:Number.isFinite(n)?n:0,baseVersion:Number.isFinite(i)?i:null,x:Math.round(Number(r)||0),y:Math.round(Number(o)||0),z:Math.round(Number(a)||0),blockId:Math.round(Number(l)||0),face:vS(c),rot:SS(h),expectedBlockId:Number.isFinite(u)?Math.round(u):null,affected:p?Object.freeze(p):null,ts:Number.isFinite(f)?f:0})}function bS(s){if(!s)return"";let e=s.face?`${s.face.x},${s.face.y},${s.face.z}`:"0,0,0",t=(s.affected||[]).map(n=>`${n.x},${n.y},${n.z},${n.id}`).join(";");return[s.protocol,s.opId,s.type,s.actor,s.worldVersion,s.baseVersion===null?"-":s.baseVersion,s.x,s.y,s.z,s.blockId,e,s.rot,s.expectedBlockId===null?"-":s.expectedBlockId,t,s.ts].join("|")}function mm(s){if(typeof s!="string"||s.length===0)return null;let e=[];for(let t of s.split(";")){if(!t)continue;let n=t.split(",").map(Number);if(n.length<3||n.some(i=>!Number.isFinite(i)))return null;e.push({x:n[0],y:n[1],z:n[2],id:n.length>3&&Number.isFinite(n[3])?n[3]:0})}return e.length>0?e:null}function TS(s){if(typeof s!="string"||s.length===0)return{ok:!1,reason:"\u547D\u4EE4\u4E3A\u7A7A"};let e=s.split("|");if(e.length<15)return{ok:!1,reason:"\u547D\u4EE4\u683C\u5F0F\u4E0D\u5B8C\u6574"};let[t,n,i,r,o,a,l,c,h,u,d,f,p,_,m]=e;if(t!==wr)return{ok:!1,reason:`\u534F\u8BAE\u7248\u672C\u4E0D\u517C\u5BB9\uFF1A${t}`};if(!qu.includes(i))return{ok:!1,reason:`\u672A\u77E5\u547D\u4EE4\u7C7B\u578B\uFF1A${i}`};if(!n)return{ok:!1,reason:"\u547D\u4EE4\u7F3A\u5C11 opId\uFF08\u65E0\u6CD5\u4FDD\u8BC1\u5E42\u7B49\uFF09"};let g=(v,b=null)=>{let E=Number(v);return Number.isFinite(E)?E:b},y=String(d).split(",").map(Number);return{ok:!0,command:ci({protocol:t,opId:n,type:i,actor:r,worldVersion:g(o,0),baseVersion:a==="-"?null:g(a,null),x:g(l,0),y:g(c,0),z:g(h,0),blockId:g(u,0),face:y.length===3&&y.every(Number.isFinite)?{x:y[0],y:y[1],z:y[2]}:null,rot:g(f,0),expectedBlockId:p==="-"?null:g(p,null),affected:mm(_),ts:g(m,0)})}}function ic(s){let e=bS(s),t=2166136261;for(let n=0;n<e.length;n+=1)t^=e.charCodeAt(n),t=Math.imul(t,16777619);return(t>>>0).toString(16)}function gm(s){if(typeof s=="string")return TS(s);if(!s||typeof s!="object")return{ok:!1,reason:"\u547D\u4EE4\u4E3A\u7A7A"};if(s.protocol&&s.protocol!==wr)return{ok:!1,reason:`\u534F\u8BAE\u7248\u672C\u4E0D\u517C\u5BB9\uFF1A${s.protocol}`};if(!qu.includes(s.type))return{ok:!1,reason:`\u672A\u77E5\u547D\u4EE4\u7C7B\u578B\uFF1A${s.type}`};if(!s.opId)return{ok:!1,reason:"\u547D\u4EE4\u7F3A\u5C11 opId\uFF08\u65E0\u6CD5\u4FDD\u8BC1\u5E42\u7B49\uFF09"};let e=Number(s.x),t=Number(s.y),n=Number(s.z);return!Number.isFinite(e)||!Number.isFinite(t)||!Number.isFinite(n)?{ok:!1,reason:"\u547D\u4EE4\u5750\u6807\u975E\u6CD5"}:{ok:!0,command:ci({...s,affected:Array.isArray(s.affected)?s.affected:mm(s.affected)})}}var nc=class{constructor(e=4096){this.limit=e,this.entries=new Map}get size(){return this.entries.size}check(e,t){return this.entries.has(e)?this.entries.get(e)===t?"duplicate":"conflict":"new"}record(e,t){for(this.entries.set(e,t);this.entries.size>this.limit;){let n=this.entries.keys().next().value;this.entries.delete(n)}return t}admit(e){let t=ic(e),n=this.check(e.opId,t);return n==="new"&&this.record(e.opId,t),n}clear(){this.entries.clear()}};function Yu(s,e={}){if(!s)return{ok:!1,reason:"\u547D\u4EE4\u4E3A\u7A7A",code:"INVALID"};if(s.protocol!==wr)return{ok:!1,reason:`\u534F\u8BAE\u7248\u672C\u4E0D\u517C\u5BB9\uFF1A${s.protocol}`,code:"PROTOCOL"};if(!qu.includes(s.type))return{ok:!1,reason:`\u672A\u77E5\u547D\u4EE4\u7C7B\u578B\uFF1A${s.type}`,code:"INVALID"};if(!s.opId)return{ok:!1,reason:"\u7F3A\u5C11 opId",code:"INVALID"};let t=e.world;if(t){if(!t.inBounds(s.x,s.y,s.z))return{ok:!1,reason:"\u5750\u6807\u8D85\u51FA\u4E16\u754C\u8303\u56F4",code:"OUT_OF_BOUNDS"};if(Array.isArray(s.affected)){for(let n of s.affected)if(!t.inBounds(n.x,n.y,n.z))return{ok:!1,reason:"\u53D7\u5F71\u54CD\u683C\u8D85\u51FA\u4E16\u754C\u8303\u56F4",code:"OUT_OF_BOUNDS"}}}if(s.type===At.PLACE){let n=e.allowedBlocks;if(n&&!n.has(s.blockId))return{ok:!1,reason:"\u65B9\u5757\u7C7B\u578B\u4E0D\u5728\u5141\u8BB8\u6E05\u5355\u5185",code:"BLOCK_NOT_ALLOWED"};if(t&&t.get(s.x,s.y,s.z)!==0)return{ok:!1,reason:"\u76EE\u6807\u683C\u5DF2\u88AB\u5360\u7528",code:"OCCUPIED"};if(e.checkSupport!==!1&&t&&e.supportOk===!1)return{ok:!1,reason:"\u7F3A\u5C11\u652F\u6491",code:"NO_SUPPORT"}}else if(s.type===At.REMOVE){if(t&&t.get(s.x,s.y,s.z)===0)return{ok:!1,reason:"\u8BE5\u683C\u6CA1\u6709\u53EF\u62C6\u9664\u7684\u65B9\u5757",code:"EMPTY"}}else if(s.type===At.ROTATE&&t&&t.get(s.x,s.y,s.z)===0)return{ok:!1,reason:"\u8BE5\u683C\u6CA1\u6709\u53EF\u65CB\u8F6C\u7684\u65B9\u5757",code:"EMPTY"};return Number.isFinite(e.revision)&&Number.isFinite(s.baseVersion)&&s.baseVersion!==e.revision&&t&&Number.isFinite(s.expectedBlockId)&&t.get(s.x,s.y,s.z)!==s.expectedBlockId?{ok:!1,reason:`\u4E16\u754C\u7248\u672C\u51B2\u7A81\uFF08\u672C\u5730 ${e.revision}\uFF0C\u547D\u4EE4\u57FA\u51C6 ${s.baseVersion}\uFF09`,code:"VERSION_CONFLICT"}:{ok:!0}}var $T=Object.freeze([Object.freeze({x:1,y:0,z:0,name:"east"}),Object.freeze({x:-1,y:0,z:0,name:"west"}),Object.freeze({x:0,y:1,z:0,name:"top"}),Object.freeze({x:0,y:-1,z:0,name:"bottom"}),Object.freeze({x:0,y:0,z:1,name:"south"}),Object.freeze({x:0,y:0,z:-1,name:"north"})]),ES=Object.freeze([Object.freeze({x:1,y:0,z:0}),Object.freeze({x:-1,y:0,z:0}),Object.freeze({x:0,y:1,z:0}),Object.freeze({x:0,y:-1,z:0}),Object.freeze({x:0,y:0,z:1}),Object.freeze({x:0,y:0,z:-1})]),xm=Object.freeze([Object.freeze({x:0,y:-1,z:0}),Object.freeze({x:1,y:0,z:0}),Object.freeze({x:-1,y:0,z:0}),Object.freeze({x:0,y:0,z:1}),Object.freeze({x:0,y:0,z:-1})]);function _m(){let s=new Set;for(let e of Object.values(Y))sc(e)&&s.add(e);return s}function sc(s){let e=Dt(s);if(!e||!e.solid||e.liquid||e.previewOnly)return!1;let t=Mp(s);return!(t&&t.prototype)}function Ku(s){if(!s||!s.block)return null;let e=s.face||(s.nx!==void 0?{x:s.nx,y:s.ny,z:s.nz}:null);return e?{x:s.block.x+e.x,y:s.block.y+e.y,z:s.block.z+e.z}:null}function AS(s,e,t,n,i=null){for(let r of xm){let o=s.get(e+r.x,t+r.y,n+r.z);if(!(i&&i.has(`${e+r.x},${t+r.y},${n+r.z}`))&&an(o))return!0}return!1}function Fo(s,e,t,n={}){if(!e)return{ok:!1,reason:"\u65E0\u6548\u76EE\u6807\u683C",code:"INVALID"};if(!sc(t))return{ok:!1,reason:"\u8BE5\u65B9\u5757\u4E0D\u53EF\u5EFA\u9020",code:"BLOCK_NOT_BUILDABLE"};let{x:i,y:r,z:o}=e;if(!Number.isInteger(i)||!Number.isInteger(r)||!Number.isInteger(o))return{ok:!1,reason:"\u5750\u6807\u4E0D\u662F\u6574\u6570\u683C",code:"INVALID"};if(!s.inBounds(i,r,o))return{ok:!1,reason:"\u8D85\u51FA\u4E16\u754C\u8303\u56F4",code:"OUT_OF_BOUNDS"};if(s.get(i,r,o)!==0)return{ok:!1,reason:"\u76EE\u6807\u683C\u5DF2\u88AB\u5360\u7528",code:"OCCUPIED"};if(!AS(s,i,r,o))return{ok:!1,reason:"\u7F3A\u5C11\u652F\u6491\uFF08\u9700\u8D34\u9760\u5DF2\u6709\u65B9\u5757\uFF09",code:"NO_SUPPORT"};let l=n.actors||[];for(let c of l)if(wS(c,i,r,o))return{ok:!1,reason:"\u8BE5\u4F4D\u7F6E\u88AB\u89D2\u8272\u5360\u636E",code:"ACTOR_OCCUPIED"};return{ok:!0}}function zo(s,e){if(!e)return{ok:!1,reason:"\u65E0\u6548\u76EE\u6807\u683C",code:"INVALID"};let{x:t,y:n,z:i}=e;if(!s.inBounds(t,n,i))return{ok:!1,reason:"\u8D85\u51FA\u4E16\u754C\u8303\u56F4",code:"OUT_OF_BOUNDS"};let r=s.get(t,n,i);return r===0?{ok:!1,reason:"\u8BE5\u683C\u6CA1\u6709\u65B9\u5757",code:"EMPTY"}:In(r)?{ok:!1,reason:"\u6C34\u57DF\u4E0D\u53EF\u62C6\u9664",code:"LIQUID"}:an(r)?{ok:!0}:{ok:!1,reason:"\u8BE5\u65B9\u5757\u4E0D\u53EF\u62C6\u9664",code:"NOT_SOLID"}}function Zu(s,e,t=512){let n=new Map;n.set(`${e.x},${e.y},${e.z}`,{x:e.x,y:e.y,z:e.z});let i=!0;for(;i&&n.size<t;){i=!1;let o=new Map;for(let a of n.values())for(let l of ES){let c=a.x+l.x,h=a.y+l.y,u=a.z+l.z,d=`${c},${h},${u}`;if(n.has(d)||!s.inBounds(c,h,u))continue;let f=s.get(c,h,u);f===0||!an(f)||o.set(d,{x:c,y:h,z:u})}for(let[a,l]of o){let c=!1;for(let h of xm){let u=l.x+h.x,d=l.y+h.y,f=l.z+h.z;if(!n.has(`${u},${d},${f}`)&&an(s.get(u,d,f))){c=!0;break}}c||(n.set(a,l),i=!0)}}let r=[...n.values()];return r.sort((o,a)=>o.y-a.y||o.x-a.x||o.z-a.z),r}function wS(s,e,t,n){if(!s||!s.body)return!1;let{position:i,halfWidth:r,height:o}=s.body;return!(i.x+r<=e||i.x-r>=e+1||i.z+r<=n||i.z-r>=n+1||i.y+o<=t||i.y>=t+1)}var hi=Object.freeze({PLACE:"place",REMOVE:"remove",ROTATE:"rotate"}),rc=class{constructor({world:e,actorId:t="local",getActors:n=()=>[],onCommand:i=null,onChange:r=null,allowedBlocks:o=null}={}){this.world=e,this.actorId=t,this.getActors=n,this.onCommand=i,this.onChange=r,this.allowedBlocks=o||_m(),this.revision=0,this.tool=hi.PLACE,this.blockId=Y.PLANK,this.rot=0,this.ledger=new nc,this.undoStack=[],this.redoStack=[],this.log=[],this.stats={placed:0,removed:0,rotated:0,commands:0,cascades:0}}setTool(e){return Object.values(hi).includes(e)?(this.tool=e,!0):!1}setBlock(e){return sc(e)?(this.blockId=e,!0):!1}rotate(e=1){return this.rot=((this.rot+e)%4+4)%4,this.rot}previewPlace(e,t=this.blockId){return Fo(this.world,e,t,{actors:this.getActors()})}previewRemove(e){return zo(this.world,e)}place({cell:e,face:t=null,blockId:n=this.blockId,opId:i=null,rot:r=this.rot}={}){if(!e)return{ok:!1,reason:"\u65E0\u6548\u76EE\u6807\u683C",code:"INVALID"};let o=Fo(this.world,e,n,{actors:this.getActors()});if(!o.ok)return o;let a=ci({type:At.PLACE,opId:i||void 0,actor:this.actorId,baseVersion:this.revision,x:e.x,y:e.y,z:e.z,blockId:n,face:t,rot:r,expectedBlockId:this.world.get(e.x,e.y,e.z),affected:[{x:e.x,y:e.y,z:e.z,id:n}],ts:Date.now()});return this._applyLocal(a)}remove({cell:e,opId:t=null}={}){if(!e)return{ok:!1,reason:"\u65E0\u6548\u76EE\u6807\u683C",code:"INVALID"};let n=zo(this.world,e);if(!n.ok)return n;let i=this.world.get(e.x,e.y,e.z),r=Zu(this.world,e),o=r.map(c=>({x:c.x,y:c.y,z:c.z,id:this.world.get(c.x,c.y,c.z)})),a=ci({type:At.REMOVE,opId:t||void 0,actor:this.actorId,baseVersion:this.revision,x:e.x,y:e.y,z:e.z,blockId:i,expectedBlockId:i,affected:o,ts:Date.now()}),l=this._applyLocal(a);return l.ok&&r.length>1&&(this.stats.cascades+=r.length-1),l}rotateBlock({cell:e,opId:t=null,rot:n=null}={}){if(!e)return{ok:!1,reason:"\u65E0\u6548\u76EE\u6807\u683C",code:"INVALID"};let i=this.world.get(e.x,e.y,e.z);if(i===0)return{ok:!1,reason:"\u8BE5\u683C\u6CA1\u6709\u65B9\u5757",code:"EMPTY"};let r=n===null?(this.rot+1)%4:(n%4+4)%4,o=ci({type:At.ROTATE,opId:t||void 0,actor:this.actorId,baseVersion:this.revision,x:e.x,y:e.y,z:e.z,blockId:i,rot:r,expectedBlockId:i,affected:[{x:e.x,y:e.y,z:e.z,id:i}],ts:Date.now()});return this.rot=r,this._applyLocal(o)}_applyLocal(e){let t=ic(e),n=this.ledger.check(e.opId,t);if(n==="duplicate")return{ok:!1,reason:"\u91CD\u590D\u547D\u4EE4\u5DF2\u5FFD\u7565",code:"DUPLICATE",duplicate:!0};if(n==="conflict")return{ok:!1,reason:"opId \u51B2\u7A81\uFF08\u8F7D\u8377\u4E0D\u4E00\u81F4\uFF09",code:"OP_CONFLICT"};let i=Yu(e,{world:this.world,allowedBlocks:this.allowedBlocks,revision:this.revision});if(!i.ok)return i;let r=this._resolveAction(e);if(!r)return{ok:!1,reason:"\u547D\u4EE4\u65E0\u6CD5\u843D\u5730",code:"NOT_APPLICABLE"};let o=this._writeAction(r);this.revision+=1,this.ledger.record(e.opId,t);let a=ci({...e,worldVersion:this.revision});return this.log.push(a),this.log.length>512&&this.log.shift(),this.stats.commands+=1,e.type===At.PLACE?this.stats.placed+=1:e.type===At.REMOVE?this.stats.removed+=r.cells.length:e.type===At.ROTATE&&(this.stats.rotated+=1),this.undoStack.push(r),this.undoStack.length>200&&this.undoStack.shift(),this.redoStack.length=0,this.onCommand&&this.onCommand(a,{source:"local"}),this.onChange&&this.onChange({cells:r.cells,chunks:o,command:a,action:r}),{ok:!0,command:a,cells:r.cells,chunks:o,revision:this.revision}}applyRemote(e){let t=null;if(e&&e.protocol&&e.opId&&e.type)t=ci(e);else{let c=gm(e);if(!c.ok)return c;t=c.command}let n=ic(t),i=this.ledger.check(t.opId,n);if(i==="duplicate")return this.ledger.record(t.opId,n),{ok:!0,duplicate:!0,command:t};if(i==="conflict")return{ok:!1,reason:"opId \u51B2\u7A81\uFF08\u8F7D\u8377\u4E0D\u4E00\u81F4\uFF09",code:"OP_CONFLICT"};let r=Yu(t,{world:this.world,allowedBlocks:this.allowedBlocks,revision:this.revision});if(!r.ok)return r;let o=this._resolveAction(t,{remote:!0});if(!o)return{ok:!1,reason:"\u547D\u4EE4\u65E0\u6CD5\u843D\u5730",code:"NOT_APPLICABLE"};let a=this._writeAction(o);this.revision+=1,this.ledger.record(t.opId,n);let l=ci({...t,worldVersion:this.revision});return this.stats.commands+=1,this.onCommand&&this.onCommand(l,{source:"remote"}),this.onChange&&this.onChange({cells:o.cells,chunks:a,command:l,action:o}),{ok:!0,command:l,cells:o.cells,chunks:a,revision:this.revision}}undo(){let e=this.undoStack.pop();if(!e)return{ok:!1,reason:"\u6CA1\u6709\u53EF\u64A4\u9500\u7684\u64CD\u4F5C",code:"EMPTY"};let t=RS(e),n=this._writeAction(t);if(this.revision+=1,this.redoStack.push(e),this.onChange&&this.onChange({cells:t.cells,chunks:n,command:null,action:t,undo:!0}),this.onCommand){let i=t.cells[0]||{x:0,y:0,z:0,id:0};this.onCommand(ci({type:t.kind==="place"?At.PLACE:t.kind==="remove"?At.REMOVE:At.ROTATE,actor:this.actorId,baseVersion:this.revision,x:i.x,y:i.y,z:i.z,blockId:t.kind==="remove"?i.id:i.id||0,affected:t.cells.map(r=>({x:r.x,y:r.y,z:r.z,id:t.kind==="remove"?r.id:r.id||0})),ts:Date.now()}),{source:"local",undo:!0})}return{ok:!0,cells:t.cells,chunks:n,revision:this.revision}}redo(){let e=this.redoStack.pop();if(!e)return{ok:!1,reason:"\u6CA1\u6709\u53EF\u91CD\u505A\u7684\u64CD\u4F5C",code:"EMPTY"};let t=this._writeAction(e);return this.revision+=1,this.undoStack.push(e),this.onChange&&this.onChange({cells:e.cells,chunks:t,command:null,action:e,redo:!0}),{ok:!0,cells:e.cells,chunks:t,revision:this.revision}}_resolveAction(e,{remote:t=!1}={}){if(e.type===At.PLACE)return{kind:"place",cells:[{x:e.x,y:e.y,z:e.z,id:e.blockId}]};if(e.type===At.ROTATE)return{kind:"rotate",cells:[{x:e.x,y:e.y,z:e.z,id:e.blockId,rot:e.rot}]};if(e.type===At.REMOVE){let n=Array.isArray(e.affected)&&e.affected.length>0?e.affected.map(i=>({x:i.x,y:i.y,z:i.z,id:i.id})):null;return n||(n=Zu(this.world,{x:e.x,y:e.y,z:e.z}).map(r=>({x:r.x,y:r.y,z:r.z,id:this.world.get(r.x,r.y,r.z)}))),{kind:"remove",cells:n}}return null}_writeAction(e){let t=new Set;for(let n of e.cells){let i=e.kind==="remove"?0:n.id,r=this.world.set(n.x,n.y,n.z,i,!0);for(let o of r||[])t.add(o)}return[...t]}snapshot(){return{revision:this.revision,tool:this.tool,blockId:this.blockId,rot:this.rot,undoDepth:this.undoStack.length,redoDepth:this.redoStack.length,ledger:this.ledger.size,stats:{...this.stats}}}serializeCommands(){return{protocol:wr,revision:this.revision,commands:this.log.map(e=>({...e,affected:e.affected?e.affected.map(t=>({...t})):null}))}}};function RS(s){let e=s.cells.map(t=>({x:t.x,y:t.y,z:t.z,id:t.id,rot:t.rot}));return s.kind==="place"?{kind:"remove",cells:e}:s.kind==="remove"?{kind:"place",cells:e}:{kind:"rotate",cells:e}}var $u=7267182,CS=14703194,IS=16777215,oc=class{constructor({scene:e,gridSize:t=32}={}){this.scene=e||null,this.gridSize=t,this.group=new pt,this.group.name="orbit3d-build-preview",this.group.visible=!1,this.group.renderOrder=10;let n=new Vn(1.02,1.02,1.02);this.ghostMaterial=new tn({color:$u,transparent:!0,opacity:.42,depthWrite:!1}),this.ghost=new vt(n,this.ghostMaterial),this.ghost.name="build-ghost";let i=new Xi(new so(new Vn(1.04,1.04,1.04)),new Mi({color:$u,transparent:!0,opacity:.95,depthTest:!1}));this.outline=i,this.faceMaterial=new tn({color:IS,transparent:!0,opacity:.22,side:sn,depthWrite:!1}),this.face=new vt(new gs(.98,.98),this.faceMaterial),this.rotMark=new vt(new $n(.12,.28,4),new tn({color:16769162,transparent:!0,opacity:.95,depthTest:!1})),this.rotMark.rotation.z=-Math.PI/2,this.group.add(this.ghost,this.outline,this.face,this.rotMark),this.grid=new po(t,t,10475775,7313076),this.grid.name="build-grid",this.grid.material.transparent=!0,this.grid.material.opacity=.28,this.grid.material.depthWrite=!1,this.grid.visible=!1,this.group.add(this.grid),this.scene&&this.scene.add(this.group)}show(e,t=!0,n=0){if(!e)return this.hide();let i=t?$u:CS;this.ghostMaterial.color.setHex(i),this.outline.material.color.setHex(i);let r=e.x+.5,o=e.y+.5,a=e.z+.5;this.ghost.position.set(r,o,a),this.outline.position.set(r,o,a);let l=n%4*(Math.PI/2),c=.56;return this.rotMark.position.set(r+Math.cos(l)*c,o,a+Math.sin(l)*c),this.rotMark.rotation.set(0,-l,-Math.PI/2),this.group.visible=!0,this}setFace(e,t){if(!e||!t)return this.face.visible=!1,this;this.face.visible=!0;let n=t.x+.5,i=t.y+.5,r=t.z+.5;return this.face.position.set(n+e.x*.51,i+e.y*.51,r+e.z*.51),e.y!==0?this.face.rotation.set(-Math.PI/2*Math.sign(e.y),0,0):e.x!==0?this.face.rotation.set(0,Math.PI/2*Math.sign(e.x),0):this.face.rotation.set(0,0,e.z>0?0:Math.PI),this}hide(){return this.group.visible=!1,this.face.visible=!1,this}setGridVisible(e,t=null){return this.grid.visible=!!e,e&&t&&this.grid.position.set(Math.floor(t.x/this.gridSize)*this.gridSize+this.gridSize/2,.02,Math.floor(t.z/this.gridSize)*this.gridSize+this.gridSize/2),this}liftGrid(e){return this.grid.position.y=(Number.isFinite(e)?e:0)+.02,this}dispose(){this.ghost.geometry.dispose(),this.ghostMaterial.dispose(),this.outline.geometry.dispose(),this.outline.material.dispose(),this.face.geometry.dispose(),this.faceMaterial.dispose(),this.rotMark.geometry.dispose(),this.rotMark.material.dispose(),this.grid&&(this.grid.geometry&&this.grid.geometry.dispose(),this.grid.material&&this.grid.material.dispose()),this.scene&&this.scene.remove(this.group)}};function PS(s,e,t,n,{hitLiquid:i=!1,ignore:r=null}={}){let o=Math.hypot(t.x,t.y,t.z)||1,a=t.x/o,l=t.y/o,c=t.z/o,h=Math.floor(e.x),u=Math.floor(e.y),d=Math.floor(e.z),f=a>0?1:-1,p=l>0?1:-1,_=c>0?1:-1,m=a!==0?Math.abs(1/a):1/0,g=l!==0?Math.abs(1/l):1/0,y=c!==0?Math.abs(1/c):1/0,A=e.x-h,v=e.y-u,b=e.z-d,E=a!==0?(a>0?1-A:A)*m:1/0,x=l!==0?(l>0?1-v:v)*g:1/0,S=c!==0?(c>0?1-b:b)*y:1/0,C=0,R=0,L=0,D=0;for(let k=0;k<256;k+=1){let I=s.get(h,u,d);if(!(r?r.has(`${h},${u},${d}`):!1)&&I!==Y.AIR&&(an(I)||i&&In(I)))return{x:h,y:u,z:d,nx:C,ny:R,nz:L,distance:D,blockId:I};if(E<x&&E<S?(h+=f,D=E,E+=m,C=-f,R=0,L=0):x<S?(u+=p,D=x,x+=g,C=0,R=-p,L=0):(d+=_,D=S,S+=y,C=0,R=0,L=-_),D>n)return null}return null}function ac(s,e,t,{ignore:n=null,maxDistance:i=60}={}){let r=new Ii;r.setFromCamera(new Le(t.x,t.y),e);let o=r.ray.origin,a=r.ray.direction,l=PS(s,{x:o.x,y:o.y,z:o.z},{x:a.x,y:a.y,z:a.z},i,{hitLiquid:!0,ignore:n});if(!l)return null;let c={x:l.nx,y:l.ny,z:l.nz};return{block:{x:l.x,y:l.y,z:l.z,id:l.blockId,def:Dt(l.blockId)},point:{x:o.x+a.x*l.distance,y:o.y+a.y*l.distance,z:o.z+a.z*l.distance},face:c,distance:l.distance,target:{x:l.x+c.x,y:l.y+c.y,z:l.z+c.z}}}var bE=Object.freeze({name:"engine",stage:"20.3A",dependsOn:Object.freeze([])}),TE=Object.freeze(["boot","tick","resize","shutdown","toast","path","quality","camera-mode","context-lost","context-restored","build","build-mode"]),lc=class{constructor(e){this.canvas=e.canvas,this.sceneKind=e.scene==="showcase"?"showcase":e.scene==="home"?"home":"test",this.worldId=e.worldId||(this.sceneKind==="showcase"?Hp:this.sceneKind==="home"?Vp:"local-test-world"),this.quality=e.quality||"medium",this.onEvent=e.onEvent||(()=>{}),this.onFrame=e.onFrame||null,this.store=fm(this.worldId),this.assets=new Jl,this.running=!1,this.disposed=!1,this.contextLost=!1,this.inputEnabled=!0,this.input={moveX:0,moveZ:0,run:!1,jump:!1},this.stats={fps:0,frameMs:0,drawCalls:0,triangles:0,geometries:0,textures:0,chunks:0,heapMB:null},this._raf=0,this.build={enabled:!1,tool:hi.PLACE,blockId:Y.PLANK,rot:0,session:null,preview:null,lastPaintCell:null,ignoreCells:new Set,pendingSaveMs:0,lastAction:null,chunkRebuilds:0,lastChunkRebuilds:0},this.lodState=new Map,this._lodTimer=0,this._lastTs=0,this._statAccum=0,this._statFrames=0,this._statTime=0,this._boundLoop=t=>this._loop(t),this._onContextLost=t=>{t.preventDefault(),this.contextLost=!0,this.emit("context-lost",{})},this._onContextRestored=()=>{this.contextLost=!1,this.renderer&&this.renderer.handleContextRestored(),this.emit("context-restored",{})},this._onVisibility=()=>{document.hidden?this._pauseLoop():this.running&&!this.disposed&&this._resumeLoop()}}emit(e,t){this.onEvent(e,t)}_defaultSeed(){return this.sceneKind==="showcase"?tu:this.sceneKind==="home"?iu:Qh}_generateWorld(e){return this.sceneKind==="showcase"?Gp(e):this.sceneKind==="home"?Wp(e):kp(e)}async init(){let e=this.store.load(),t=e&&Number.isFinite(e.seed)?e.seed:this._defaultSeed();return this.worldSeed=t,this.world=this._generateWorld(t),e&&this.world.applyEdits(e),this.spawnCol=this.world.spawnPoint||Dn,this.renderer=new Xl(this.canvas,{quality:this.quality}),await this.renderer.prepare(),this.renderer.buildWorld(this.world),this.camera=new Rt(58,1,.1,220),this.camera.position.set(this.spawnCol.x-4,10,this.spawnCol.z+8),this.cameraController=new ec({world:this.world,camera:this.camera}),this.characterAssetId=No.boy,await this._spawnCharacter(this.characterAssetId),await this._spawnCompanions(),this._initBuilding(),this.canvas.addEventListener("webglcontextlost",this._onContextLost),this.canvas.addEventListener("webglcontextrestored",this._onContextRestored),document.addEventListener("visibilitychange",this._onVisibility),this.emit("boot",{seed:t}),this}async _spawnCharacter(e){let t=hn(e),n=await this.assets.loadModel(e);if(!this.character){let r=this.spawnCol||Dn,o=this.world.standHeight(r.x,r.z)??5;this.character=new Uo({world:this.world,spawn:{x:r.x+.5,y:o,z:r.z+.5},bodySize:t&&t.collider?{halfWidth:t.collider.half.x,height:t.collider.height}:{}})}let i=this.character.attachModel(n,t?t.animationConfig:void 0);this._charWrap&&this._charWrap!==i&&this.renderer.entityGroup.remove(this._charWrap),this._charWrap=i,this.renderer.entityGroup.add(i),this.characterAssetId=e,this._trackLod(this.character,e)}async _spawnEntity(e,t,n={}){let i=No[e],r=hn(i),o=await this.assets.loadModel(i),l=this.world.standHeight(t.x,t.z)===null?this.spawnCol||Dn:t,c=this.world.standHeight(l.x,l.z)??5,h=new Uo({world:this.world,spawn:{x:l.x+.5,y:c,z:l.z+.5},bodySize:r&&r.collider?{halfWidth:r.collider.half.x,height:r.collider.height}:{},...n}),u=h.attachModel(o,r?r.animationConfig:void 0);return this.renderer.entityGroup.add(u),this._trackLod(h,i),{controller:h,wrap:u,assetId:i}}_trackLod(e,t){if(!e)return;let n=hn(t);if(!Vu(n)){this.lodState.delete(e);return}this.lodState.set(e,{assetId:t,level:0,candidate:-1,since:0,busy:!1})}async _applyLod(e,t,n){let i=hn(e.assetId),r=Vu(i);if(!(!r||e.busy)){e.busy=!0;try{let o=await this.assets.loadModelFile(e.assetId,r[n]);if(this.disposed)return;t.swapModel(o,i?i.animationConfig:void 0)&&(e.level=n)}catch(o){console.warn(`[orbit3d] LOD \u5207\u6362\u5931\u8D25\uFF0C\u4FDD\u6301\u5F53\u524D\u6863\u4F4D\uFF1A${e.assetId} -> LOD${n}`,o)}finally{e.busy=!1}}}_updateLod(e){if(!this.camera||this.lodState.size===0||(this._lodTimer+=e,this._lodTimer<.25))return;let t=this._lodTimer;this._lodTimer=0;let n=this.camera.position;for(let[i,r]of this.lodState){if(r.busy)continue;let o=hn(r.assetId);if(!o||!o.lod)continue;let a=i.position,l=Math.hypot(n.x-a.x,n.y-a.y,n.z-a.z),c=cm(l,o.lod.distances,this.quality);if(c===r.level){r.candidate=-1,r.since=0;continue}if(r.candidate!==c){r.candidate=c,r.since=0;continue}r.since+=t,r.since>=.4&&(r.candidate=-1,r.since=0,this._applyLod(r,i,c))}}async _spawnCompanions(){let e=this.spawnCol||Dn,t=this.sceneKind==="home"?su:{x:e.x+2,z:e.z+1},n=await this._spawnEntity("girl",t);this.girl=n.controller,this.girlAssetId=n.assetId;let i=hn(No.cat),r=this.sceneKind==="home"?ru:{x:e.x-2,z:e.z+2},o=await this._spawnEntity("cat",r,{walkSpeed:i&&i.animationConfig&&i.animationConfig.walkNominalSpeed||1.7,runSpeed:i&&i.animationConfig&&i.animationConfig.runNominalSpeed||3,canJump:!1,turnRate:6});this.cat=o.controller,this.catAssetId=o.assetId,this.pet=new Ql({world:this.world,character:this.cat,rng:Gu((this.worldSeed||0)+7),homePoint:this.sceneKind==="home"?{x:ou.x+.5,z:ou.z+.5}:null})}_initBuilding(){this.build.session=new rc({world:this.world,actorId:"local",getActors:()=>this._buildActors(),onChange:e=>this._onBuildChanged(e)}),this.build.preview=new oc({scene:this.renderer.scene,gridSize:32}),this.build.blockId=Y.PLANK,this.build.tool=hi.PLACE}_buildActors(){return[this.character,this.girl,this.cat].filter(e=>e&&e.body)}_onBuildChanged({cells:e,chunks:t,command:n}={}){this.build.lastAction={cells:e,chunks:t,command:n},this._refreshPathAfterBuild(),this.build.pendingSaveMs=600,this.emit("build",{cells:(e||[]).map(i=>({x:i.x,y:i.y,z:i.z})),chunks:t||[],revision:this.build.session?this.build.session.revision:0,command:n||null})}_refreshPathAfterBuild(){let e=this.character;if(!e||!e.followingPath||!e.path||e.path.length===0)return;let t=e.path[e.path.length-1];e.moveTo({x:t.x+.5,y:t.y,z:t.z+.5}).ok||(e.cancelPath(),this.emit("toast",{text:"\u65B0\u5EFA\u7B51\u6321\u4F4F\u4E86\u53BB\u8DEF\uFF0C\u89D2\u8272\u5DF2\u505C\u4E0B",kind:"warn"}))}setBuildMode(e){let t=!!e;return this.build.enabled=t,this.build.lastPaintCell=null,this.build.preview&&(this.build.preview.setGridVisible(t,this.character?this.character.position:null),t||this.build.preview.hide()),this.emit("build-mode",{enabled:t,tool:this.build.tool,blockId:this.build.blockId,rot:this.build.rot}),t}toggleBuildMode(){return this.setBuildMode(!this.build.enabled)}setBuildTool(e){return!this.build.session||!this.build.session.setTool(e)?!1:(this.build.tool=this.build.session.tool,this.build.lastPaintCell=null,this.emit("build-mode",{enabled:this.build.enabled,tool:this.build.tool,blockId:this.build.blockId,rot:this.build.rot}),!0)}setBuildBlock(e){return!this.build.session||!this.build.session.setBlock(e)?!1:(this.build.blockId=this.build.session.blockId,this.emit("build-mode",{enabled:this.build.enabled,tool:this.build.tool,blockId:this.build.blockId,rot:this.build.rot}),!0)}rotateBuild(){return this.build.session?(this.build.rot=this.build.session.rotate(1),this.emit("build-mode",{enabled:this.build.enabled,tool:this.build.tool,blockId:this.build.blockId,rot:this.build.rot}),this.build.rot):0}undoBuild(){if(!this.build.session)return{ok:!1,reason:"\u5EFA\u9020\u4F1A\u8BDD\u672A\u5C31\u7EEA"};let e=this.build.session.undo();return e.ok&&this.emit("toast",{text:"\u5DF2\u64A4\u9500",kind:"info"}),e}redoBuild(){if(!this.build.session)return{ok:!1,reason:"\u5EFA\u9020\u4F1A\u8BDD\u672A\u5C31\u7EEA"};let e=this.build.session.redo();return e.ok&&this.emit("toast",{text:"\u5DF2\u91CD\u505A",kind:"info"}),e}buildSnapshot(){let e=this.build.session;return{enabled:this.build.enabled,tool:this.build.tool,blockId:this.build.blockId,rot:this.build.rot,revision:e?e.revision:0,undoDepth:e?e.undoStack.length:0,redoDepth:e?e.redoStack.length:0,chunkRebuilds:this.build.chunkRebuilds||0,lastChunkRebuilds:this.build.lastChunkRebuilds||0,stats:e?{...e.stats}:null}}updateBuildPreview(e){if(!this.build.enabled||!this.build.preview)return null;let t=ac(this.world,this.camera,e,{ignore:this.build.ignoreCells});if(!t)return this.build.preview.hide(),null;let n=this.build.tool,i=null,r=null;if(n===hi.REMOVE||n===hi.ROTATE)i={x:t.block.x,y:t.block.y,z:t.block.z},r=n===hi.REMOVE?zo(this.world,i):{ok:this.world.get(i.x,i.y,i.z)!==0,reason:"\u8BE5\u683C\u6CA1\u6709\u65B9\u5757"};else{if(i=Ku(t),!i)return this.build.preview.hide(),null;r=Fo(this.world,i,this.build.blockId,{actors:this._buildActors()})}return this.build.preview.show(i,!!r.ok,this.build.rot),this.build.preview.setFace(t.face,t.block),{cell:i,valid:!!r.ok,reason:r.reason||null,tool:n,hit:t}}probeBuildHit(e){return this.build.enabled?ac(this.world,this.camera,e,{ignore:this.build.ignoreCells}):null}beginBuildGesture(){this.build.ignoreCells.clear(),this.build.lastPaintCell=null}endBuildGesture(){this.build.ignoreCells.clear(),this.build.lastPaintCell=null}_sameCell(e,t){return!!e&&!!t&&e.x===t.x&&e.y===t.y&&e.z===t.z}handleBuildAction(e,{continuous:t=!1}={}){if(!this.build.enabled||!this.build.session)return{ok:!1,reason:"\u5EFA\u9020\u6A21\u5F0F\u672A\u5F00\u542F"};let n=ac(this.world,this.camera,e,{ignore:this.build.ignoreCells});if(!n)return{ok:!1,reason:"\u6CA1\u6709\u547D\u4E2D\u4E16\u754C"};let i=this.build.session,r=this.build.tool;if(r===hi.REMOVE){let l={x:n.block.x,y:n.block.y,z:n.block.z};if(t&&this._sameCell(this.build.lastPaintCell,l))return{ok:!0,skipped:!0};this.build.lastPaintCell=l;let c=i.remove({cell:l});return c.ok?this.build.ignoreCells.delete(`${l.x},${l.y},${l.z}`):this.emit("toast",{text:c.reason||"\u65E0\u6CD5\u62C6\u9664",kind:"warn"}),c}if(r===hi.ROTATE){let l={x:n.block.x,y:n.block.y,z:n.block.z},c=i.rotateBlock({cell:l});return c.ok||this.emit("toast",{text:c.reason||"\u65E0\u6CD5\u65CB\u8F6C",kind:"warn"}),c}let o=Ku(n);if(!o)return{ok:!1,reason:"\u65E0\u6548\u76EE\u6807\u683C"};if(t&&this._sameCell(this.build.lastPaintCell,o))return{ok:!0,skipped:!0};this.build.lastPaintCell=o;let a=i.place({cell:o,face:n.face,blockId:this.build.blockId});return a.ok?this.build.ignoreCells.add(`${o.x},${o.y},${o.z}`):this.emit("toast",{text:a.reason||"\u65E0\u6CD5\u653E\u7F6E",kind:"warn"}),a}async setCharacterAsset(e){let t={...this.character.position},n=this.character.facing;return await this._spawnCharacter(e),this.character.teleport(t.x,t.y,t.z),this.character.facing=n,{ok:!0,assetId:e}}start(){this.running||this.disposed||(this.running=!0,this._lastTs=performance.now(),this._raf=requestAnimationFrame(this._boundLoop))}_pauseLoop(){this._raf&&cancelAnimationFrame(this._raf),this._raf=0}_resumeLoop(){this._raf||this.disposed||(this._lastTs=performance.now(),this._raf=requestAnimationFrame(this._boundLoop))}stop(){this.running=!1,this._pauseLoop()}_loop(e){if(!this.running||this.disposed)return;this._raf=requestAnimationFrame(this._boundLoop);let t=(e-this._lastTs)/1e3;this._lastTs=e;let n=Math.min(t,.1);if(n<=0)return;let i=performance.now(),r=this.character;if(this.inputEnabled&&!this.contextLost){let{moveX:o,moveZ:a}=this.input;if(o!==0||a!==0){let c=this.cameraController.headingYaw,h=Math.sin(c),u=Math.cos(c),d=-a,f=o,p=h*d+-u*f,_=u*d+h*f;r.setIntent({x:p,z:_,run:this.input.run,jump:this.input.jump})}else r.setIntent({x:0,z:0,run:!1,jump:this.input.jump});this.input.jump=!1;let l=Math.min(4,Math.max(1,Math.ceil(n/(1/45))));for(let c=0;c<l;c+=1)r.update(n/l);if(this.girl){for(let h=0;h<l;h+=1)this.girl.update(n/l);let c=this.girl.position;Math.hypot(c.x-r.position.x,c.z-r.position.z)<4.5&&this.girl.facePoint(r.position.x,r.position.z,n)}if(this.pet)for(let c=0;c<l;c+=1)this.pet.update(n/l,r)}if(this.cameraController.update(n,r.position),this._updateLod(n),this.renderer&&this.renderer.refreshDirtyChunks){let o=this.renderer.refreshDirtyChunks(this.world)||0;o>0&&this.build&&(this.build.chunkRebuilds=(this.build.chunkRebuilds||0)+o,this.build.lastChunkRebuilds=o)}if(this.build&&this.build.enabled&&this.build.preview){let o=this.world.standHeight(Math.floor(r.position.x),Math.floor(r.position.z));this.build.preview.liftGrid(o===null?0:o)}if(this.build&&this.build.pendingSaveMs>0&&(this.build.pendingSaveMs-=n*1e3,this.build.pendingSaveMs<=0&&(this.build.pendingSaveMs=0,this.saveWorld())),this.renderer.update(n),this.onFrame&&this.onFrame(n),this.contextLost||this.renderer.render(this.camera),this._statFrames+=1,this._statTime+=Math.min(t,1),this._statAccum+=performance.now()-i,this._statTime>=.5){let o=this.renderer.info();this.stats.fps=Math.round(this._statFrames/this._statTime),this.stats.frameMs=Math.round(this._statAccum/this._statFrames*10)/10,this.stats.drawCalls=o.drawCalls,this.stats.triangles=o.triangles,this.stats.geometries=o.geometries,this.stats.textures=o.textures,this.stats.chunks=this.renderer.chunkMeshes.size,this.stats.heapMB=typeof performance<"u"&&performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576*10)/10:null,this._statFrames=0,this._statTime=0,this._statAccum=0,this.emit("tick",{stats:this.stats})}}resize(e,t){!this.renderer||!this.camera||e<=0||t<=0||(this.renderer.setSize(e,t),this.camera.aspect=e/t,this.camera.updateProjectionMatrix(),this.emit("resize",{width:e,height:t}))}handleTap(e){if(!this.inputEnabled||this.contextLost)return{ok:!1,reason:"\u8F93\u5165\u5DF2\u6682\u505C"};if(this.cat&&this.cat.modelRoot){let i=new Ii;if(i.setFromCamera(new Le(e.x,e.y),this.camera),i.intersectObject(this.cat.modelRoot,!0).length)return this.pet.interact(),this.emit("toast",{text:"\u6478\u4E86\u6478\u84DD\u94C3 \xB7 \u5B83\u51D1\u4E86\u8FC7\u6765",kind:"info"}),{ok:!0,entity:"cat"}}if(this.build&&this.build.enabled)return this.handleBuildAction(e,{continuous:!1});let t=hm(this.world,this.camera,e);if(!t)return{ok:!1,reason:"\u6CA1\u6709\u547D\u4E2D\u4E16\u754C"};if(t.block.def.liquid){let i="\u6C34\u57DF\u4E0D\u53EF\u8FDB\u5165\uFF08\u70B9\u6865\u9762\u6216\u5CB8\u8FB9\u53EF\u4EE5\u5BFB\u8DEF\u8FC7\u6CB3\uFF09";return this.emit("toast",{text:i,kind:"warn"}),{ok:!1,reason:i}}let n=this.character.moveTo(t.point);return n.ok?this.emit("path",{points:n.points}):this.emit("toast",{text:n.reason||"\u65E0\u6CD5\u5230\u8FBE\u90A3\u91CC",kind:"warn"}),n}interactAhead(){let e=this.character.position,t={x:Math.sin(this.character.facing),y:0,z:Math.cos(this.character.facing)},n=Ar(this.world,{x:e.x,y:e.y+1.2,z:e.z},t,3.2,{hitLiquid:!0});if(!n)return this.emit("toast",{text:"\u524D\u65B9\u6CA1\u6709\u53EF\u67E5\u770B\u7684\u65B9\u5757",kind:"info"}),{ok:!1,reason:"no-target"};let i=um(this.character,{x:n.x,y:n.y,z:n.z,def:Dt(n.blockId)},"inspect");return i.ok&&this.emit("toast",{text:i.message,kind:"info"}),i}setQuality(e){this.quality=e,this.renderer&&this.renderer.setQuality(e),this.emit("quality",{quality:e})}setNormalStrength(e){if(!this.renderer)return null;let t=this.renderer.setNormalStrength(e);return this.emit("normal-strength",{value:t}),t}triggerEmote(e){let t={wave:"\u6325\u624B",sit:"\u5750\u4E0B",happy:"\u5F00\u5FC3",interact:"\u4E92\u52A8"};return this.character.playEmote(e)?(e==="wave"&&this.girl&&this.girl.playEmote("wave"),{ok:!0,state:e}):(this.emit("toast",{text:`\u300C${t[e]||e}\u300D\u52A8\u4F5C\u5F85\u8865\uFF1A\u5F53\u524D\u6A21\u578B\u6682\u65E0\u6B64\u52A8\u753B\u7247\u6BB5`,kind:"warn"}),{ok:!1,reason:"clip-missing",state:e})}setCameraMode(e){let t=this.cameraController.setMode(e);return t&&this.emit("camera-mode",{mode:e}),t}saveWorld(){return this.store.save(this.world.serializeEdits())}async resetWorld(){this.store.clear(),this.worldSeed=this._defaultSeed(),this.world=this._generateWorld(this.worldSeed),this.spawnCol=this.world.spawnPoint||Dn,this.build&&this.build.session&&(this.build.session.world=this.world,this.build.session.undoStack.length=0,this.build.session.redoStack.length=0,this.build.session.revision=0,this.build.lastPaintCell=null),this.renderer.buildWorld(this.world);let e=this.world.standHeight(this.spawnCol.x,this.spawnCol.z)??5;this.character.teleport(this.spawnCol.x+.5,e,this.spawnCol.z+.5),this.character.world=this.world;for(let t of[this.girl,this.cat])t&&(t.world=this.world);if(this.pet&&(this.pet.world=this.world),this.cameraController&&(this.cameraController.world=this.world),this.girl){let t=this.sceneKind==="home"?su:{x:this.spawnCol.x+2,z:this.spawnCol.z+1},n=this.world.standHeight(t.x,t.z)??e;this.girl.teleport(t.x+.5,n,t.z+.5)}if(this.cat){let t=this.sceneKind==="home"?ru:{x:this.spawnCol.x-2,z:this.spawnCol.z+2},n=this.world.standHeight(t.x,t.z)??e;this.cat.teleport(t.x+.5,n,t.z+.5)}return{ok:!0}}debugSnapshot(){let e=this.character?this.character.position:null,t=(r,o,a)=>o?{slot:r,assetId:a,assetVersion:(hn(a)||{}).version||null,lod:this.lodState.has(o)?this.lodState.get(o).level:null,x:Math.round(o.position.x*10)/10,y:Math.round(o.position.y*10)/10,z:Math.round(o.position.z*10)/10,onGround:o.body.onGround,animState:o.anim?o.anim.state:null,animMode:o.anim?o.anim.mode:null,placeholder:!!o.modelPlaceholder,fallback:!!o.modelFallback}:null,n=[t("boy",this.character,this.characterAssetId),t("girl",this.girl,this.girlAssetId),t("cat",this.cat,this.catAssetId)].filter(Boolean),i=n.filter(r=>r.animMode==="clips").length;return{running:this.running,disposed:this.disposed,contextLost:this.contextLost,quality:this.quality,scene:this.sceneKind,worldId:this.worldId,material:this.renderer?this.renderer.materialStatus():null,cameraMode:this.cameraController?this.cameraController.mode:null,camera:this.cameraController?{pitch:Math.round(this.cameraController.pitch*1e3)/1e3,distance:Math.round(this.cameraController.distance*10)/10}:null,character:e?{x:e.x,y:e.y,z:e.z,onGround:this.character.body.onGround,inWater:this.character.body.inWater,animState:this.character.anim?this.character.anim.state:null,animMode:this.character.anim?this.character.anim.mode:null,speed:Math.round(this.character.speed2d*10)/10,lastLanding:this.character.lastLanding}:null,characterAssetId:this.characterAssetId,entities:n,entityCount:n.length,activeAnimations:i,pet:this.pet?{state:this.pet.state}:null,followingPath:this.character?this.character.followingPath:!1,build:this.buildSnapshot(),stats:{...this.stats}}}dispose(){this.disposed||(this.stop(),this.disposed=!0,this.canvas.removeEventListener("webglcontextlost",this._onContextLost),this.canvas.removeEventListener("webglcontextrestored",this._onContextRestored),document.removeEventListener("visibilitychange",this._onVisibility),this.character&&this.character.dispose(),this.girl&&this.girl.dispose(),this.pet&&this.pet.dispose(),this.build&&this.build.preview&&this.build.preview.dispose(),this.renderer&&this.renderer.dispose(),this.assets&&this.assets.dispose(),this.emit("shutdown",{}))}};var ju=class{constructor({surface:e,joystickBase:t,joystickKnob:n,engine:i,onTap:r}){this.surface=e,this.joyBase=t,this.joyKnob=n,this.engine=i,this.onTap=r||(()=>{}),this._listeners=[],this._joyPointer=null,this._lookPointers=new Map,this._pinchDist=0,this._paintKey=null,this._keys=new Set,this._disposed=!1,this._attach()}_on(e,t,n,i){e.addEventListener(t,n,i),this._listeners.push([e,t,n,i])}get listenerCount(){return this._listeners.length}_attach(){let e=this.surface;this._on(e,"pointerdown",t=>this._pointerDown(t)),this._on(e,"pointermove",t=>this._pointerMove(t)),this._on(e,"pointerup",t=>this._pointerUp(t)),this._on(e,"pointercancel",t=>this._pointerUp(t)),this._on(e,"wheel",t=>{t.preventDefault(),this.engine.cameraController.zoom(t.deltaY>0?1.12:.9)},{passive:!1}),this._on(this.joyBase,"pointerdown",t=>this._joyDown(t)),this._on(window,"pointermove",t=>this._joyMove(t)),this._on(window,"pointerup",t=>this._joyUp(t)),this._on(window,"pointercancel",t=>this._joyUp(t)),this._on(window,"keydown",t=>this._key(t,!0)),this._on(window,"keyup",t=>this._key(t,!1)),this._on(window,"blur",()=>{this._keys.clear(),this._applyKeys()})}_joyDown(e){this._joyPointer===null&&(this._joyPointer=e.pointerId,this.joyBase.setPointerCapture&&this.joyBase.setPointerCapture(e.pointerId),this._joyMove(e),e.preventDefault())}_joyMove(e){if(e.pointerId!==this._joyPointer)return;let t=this.joyBase.getBoundingClientRect(),n=t.left+t.width/2,i=t.top+t.height/2,r=e.clientX-n,o=e.clientY-i,a=Math.hypot(r,o),l=52;a>l&&(r=r/a*l,o=o/a*l),this.joyKnob.style.transform=`translate(${r}px, ${o}px)`;let c=this.engine.input;c.moveX=r/l,c.moveZ=o/l}_joyUp(e){e.pointerId===this._joyPointer&&(this._joyPointer=null,this.joyKnob.style.transform="translate(0px, 0px)",this._keys.size?this._applyKeys():(this.engine.input.moveX=0,this.engine.input.moveZ=0))}_ndc(e){let t=this.surface.getBoundingClientRect();return{x:(e.clientX-t.left)/t.width*2-1,y:-((e.clientY-t.top)/t.height*2-1)}}_pointerDown(e){if(e.target!==this.surface&&!this.surface.contains(e.target)||e.target.closest&&e.target.closest("[data-hud]"))return;let t=!!(this.engine.build&&this.engine.build.enabled),n=!1;if(t&&this.engine.probeBuildHit(this._ndc(e))&&(n=!0,this.engine.beginBuildGesture()),this._lookPointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,startT:performance.now(),moved:0,paint:n}),this._lookPointers.size===2){let[i,r]=[...this._lookPointers.values()];this._pinchDist=Math.hypot(i.x-r.x,i.y-r.y)}e.preventDefault()}_pointerMove(e){let t=this._lookPointers.get(e.pointerId);if(!t)return;let n=e.clientX-t.x,i=e.clientY-t.y;t.x=e.clientX,t.y=e.clientY,t.moved=Math.max(t.moved,Math.hypot(e.clientX-t.startX,e.clientY-t.startY));let r=this.engine.cameraController;if(this._lookPointers.size===2){let[o,a]=[...this._lookPointers.values()],l=Math.hypot(o.x-a.x,o.y-a.y);this._pinchDist>0&&l>0&&r.zoom(this._pinchDist/l),this._pinchDist=l;return}if(t.paint&&this.engine.build&&this.engine.build.enabled){let o=this.engine.updateBuildPreview(this._ndc(e));if(o&&o.cell){let a=`${o.cell.x},${o.cell.y},${o.cell.z}`;a!==this._paintKey&&(this._paintKey=a,this.engine.handleBuildAction(this._ndc(e),{continuous:!0}))}return}if(r.mode==="overhead"){let o=this.engine.cameraController.overheadHeight/Math.max(200,this.surface.clientHeight);r.pan(-n*o,-i*o)}else r.orbit(n*.0052,i*.0052)}_pointerUp(e){let t=this._lookPointers.get(e.pointerId);if(!t)return;this._lookPointers.delete(e.pointerId),this._lookPointers.size<2&&(this._pinchDist=0);let i=performance.now()-t.startT<=260&&t.moved<=9&&this._lookPointers.size===0;if(t.paint&&this.engine.build&&this.engine.build.enabled){i&&this.engine.handleBuildAction(this._ndc(e),{continuous:!1}),this.engine.endBuildGesture(),this._paintKey=null;return}i&&this.onTap(this._ndc(e))}_key(e,t){let n=e.code;if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(n)&&e.preventDefault(),t&&n==="Space"){this.engine.input.jump=!0;return}if(t&&!e.repeat){let i=this.engine.cameraController;n==="Digit1"&&this.engine.setCameraMode("follow"),n==="Digit2"&&this.engine.setCameraMode("overhead"),n==="Digit3"&&this.engine.setCameraMode("free"),n==="KeyR"&&i.reset()}t?this._keys.add(n):this._keys.delete(n),this._applyKeys()}_applyKeys(){if(this.engine.cameraController.mode==="free"){this.engine.input.moveX=0,this.engine.input.moveZ=0,this.engine.input.run=!1;return}if(this._joyPointer!==null)return;let e=this._keys,t=(e.has("KeyD")||e.has("ArrowRight")?1:0)-(e.has("KeyA")||e.has("ArrowLeft")?1:0),n=(e.has("KeyS")||e.has("ArrowDown")?1:0)-(e.has("KeyW")||e.has("ArrowUp")?1:0);this.engine.input.moveX=t,this.engine.input.moveZ=n,this.engine.input.run=e.has("ShiftLeft")||e.has("ShiftRight")}updateFreeCamera(e){let t=this.engine.cameraController;if(t.mode!=="free")return;let n=this._keys,i=(n.has("KeyW")||n.has("ArrowUp")?1:0)-(n.has("KeyS")||n.has("ArrowDown")?1:0),r=(n.has("KeyD")||n.has("ArrowRight")?1:0)-(n.has("KeyA")||n.has("ArrowLeft")?1:0),o=(n.has("KeyE")?1:0)-(n.has("KeyQ")?1:0);(i||r||o)&&t.moveFree(i,r,o,e,n.has("ShiftLeft")?20:9)}pressJump(){this.engine.input.jump=!0}dispose(){if(!this._disposed){this._disposed=!0;for(let[e,t,n,i]of this._listeners)e.removeEventListener(t,n,i);this._listeners=[],this._lookPointers.clear(),this._keys.clear()}}};function ym(s){return new ju(s)}var Ju=class{constructor({root:e,onGuide:t,onResize:n}){this.root=e,this.onGuide=t||(()=>{}),this.onResize=n||(()=>{}),this.state="idle",this.fullscreenByGame=!1,this.lockSupported=typeof screen<"u"&&!!screen.orientation&&typeof screen.orientation.lock=="function",this.lastError=null,this._listeners=[],this._disposed=!1}_on(e,t,n,i){e.addEventListener(t,n,i),this._listeners.push([e,t,n,i])}isLandscape(){return window.innerWidth>=window.innerHeight}async enter(){try{!document.fullscreenElement&&this.root.requestFullscreen&&(await this.root.requestFullscreen({navigationUI:"hide"}).catch(async()=>{await this.root.requestFullscreen()}),this.fullscreenByGame=!!document.fullscreenElement)}catch(e){this.lastError=`fullscreen: ${e&&e.name||e}`}if(this.lockSupported)try{await screen.orientation.lock("landscape")}catch(e){this.lastError=`orientation-lock: ${e&&e.name||e}`}else this.lastError="orientation-lock: unsupported";return this._on(window,"resize",()=>{this.evaluate(),this.onResize()}),this._on(window,"orientationchange",()=>{this.evaluate(),this.onResize()}),this._on(document,"fullscreenchange",()=>{document.fullscreenElement||(this.fullscreenByGame=!1),this.evaluate(),this.onResize()}),this.evaluate(),this.state}evaluate(){let t=this.isLandscape()?"landscape":"guide";return t!==this.state&&(this.state=t,this.onGuide(t==="guide",{lockSupported:this.lockSupported,fullscreen:!!document.fullscreenElement,lastError:this.lastError})),this.state}async retry(){return this.lastError=null,await this.enter(),this.state}async exit(){try{screen.orientation&&typeof screen.orientation.unlock=="function"&&screen.orientation.unlock()}catch{}try{this.fullscreenByGame&&document.fullscreenElement&&await document.exitFullscreen()}catch{}this.fullscreenByGame=!1,this.dispose()}dispose(){if(!this._disposed){this._disposed=!0;for(let[e,t,n,i]of this._listeners)e.removeEventListener(t,n,i);this._listeners=[],this.state="idle"}}};function vm(s){return new Ju(s)}function cc(s,e){return s?s.avatarUrl?`<img class="avatar" alt="" src="${s.avatarUrl.replace(/"/g,"%22")}">`:`<span class="avatar avatar-emoji">${s.emoji||e}</span>`:`<span class="avatar avatar-emoji">${e}</span>`}function hc(s){return String(s??"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e])}var Qu=class{constructor(e){this.root=e,this.coupleEl=e.querySelector("#hudCouple"),this.toastEl=e.querySelector("#hudToast"),this.modeEl=e.querySelector("#hudMode"),this._toastTimer=0}setCoupleInfo(e){if(!this.coupleEl)return;if(!e||e.state==="guest"){this.coupleEl.innerHTML=`${cc(null,"\u{1F319}")}<div class="couple-meta"><b>\u6E38\u5BA2\u8BD5\u73A9</b><small>\u672A\u767B\u5F55 \xB7 \u672C\u5730\u6D4B\u8BD5\u4E16\u754C</small></div>`;return}let t=e.home?e.home.me:e.user;if(e.state!=="bound"||!e.home){this.coupleEl.innerHTML=`${cc(t,"\u{1F319}")}<div class="couple-meta"><b>${hc(t?t.nickName:"\u6211")}</b><small>\u5C1A\u672A\u7ED1\u5B9A\u4F34\u4FA3 \xB7 \u4E16\u754C\u53EF\u5355\u4EBA\u8BD5\u73A9</small></div>`;return}let n=e.home.partner;this.coupleEl.innerHTML=`${cc(t,"\u{1F319}")}${cc(n,"\u2B50")}<div class="couple-meta"><b>${hc(t.nickName)} \u2665 ${hc(n?n.nickName:"\u4F34\u4FA3")}</b><small>${hc(e.home.daysLabel)} ${e.home.days} \u5929 \xB7 \u5BF9\u65B9\u72B6\u6001\u672A\u63A5\u5165\uFF08\u591A\u4EBA\u9636\u6BB5\uFF09</small></div>`}setModeLabel(e){this.modeEl&&(this.modeEl.textContent=e)}toast(e,t="info",n=2600){this.toastEl&&(this.toastEl.textContent=e,this.toastEl.dataset.kind=t,this.toastEl.classList.add("show"),clearTimeout(this._toastTimer),this._toastTimer=setTimeout(()=>this.toastEl.classList.remove("show"),n))}dispose(){clearTimeout(this._toastTimer)}};function Sm(s){return new Qu(s)}function Mm(s){let e=document.createElement("div");e.className="dbg-panel",e.hidden=!0,s.appendChild(e);let t=!1;return{el:e,toggle(){return t=!t,e.hidden=!t,t},get visible(){return t},update(n){if(!t||!n)return;let i=n.stats||{},r=n.character||{},o=(a,l=1)=>a==null?"\u2014":Number(a).toFixed(l);e.innerHTML=`<b>DEBUG \xB7 \u6027\u80FD</b><span>FPS ${i.fps??"\u2014"} \xB7 \u5E27\u65F6 ${o(i.frameMs)}ms</span><span>DrawCall ${i.drawCalls??"\u2014"} \xB7 \u4E09\u89D2\u9762 ${i.triangles??"\u2014"}</span><span>\u51E0\u4F55 ${i.geometries??"\u2014"} \xB7 \u7EB9\u7406 ${i.textures??"\u2014"} \xB7 \u533A\u5757 ${i.chunks??"\u2014"}</span><span>JS \u5806 ${i.heapMB===null||i.heapMB===void 0?"\u2014":i.heapMB+"MB"} \xB7 \u753B\u8D28 ${n.quality}</span><span>\u5B9E\u4F53 ${n.entityCount??"\u2014"} \xB7 \u9AA8\u9ABC\u52A8\u753B ${n.activeAnimations??"\u2014"} \xB7 \u6CD5\u7EBF ${n.material?n.material.normalStrength:"\u2014"}</span><span>\u89D2\u8272 ${o(r.x)}, ${o(r.y)}, ${o(r.z)} \xB7 ${n.cameraMode} \xB7 ${r.onGround?"\u63A5\u5730":"\u7A7A\u4E2D"}${r.inWater?" \xB7 \u6C34\u9762":""}</span><span>\u8D44\u4EA7 ${n.characterAssetId||"\u2014"}${n.contextLost?" \xB7 \u4E0A\u4E0B\u6587\u4E22\u5931":""}</span><span>${(n.entities||[]).map(a=>`${a.slot}:${a.animState||"\u2014"}${a.fallback?"(\u964D\u7EA7\u5360\u4F4D)":""}`).join(" \xB7 ")}${n.pet?` \xB7 \u732B\u884C\u4E3A:${n.pet.state}`:""}</span>`},dispose(){e.remove()}}}var We=s=>document.getElementById(s),Di=null,Tm=LS();async function LS(){try{let s=await fetch("/api/world",{headers:{accept:"application/json"}});return s.ok?await s.json():null}catch{return null}}function Em(){let s=We("landingStatus");if(s){if(!Di){s.textContent="\u767B\u5F55\u72B6\u6001\u672A\u786E\u8BA4\uFF08\u53EF\u6E38\u5BA2\u8BD5\u73A9\u672C\u5730\u4E16\u754C\uFF09";return}Di.state==="guest"?s.textContent="\u5F53\u524D\u672A\u767B\u5F55\uFF1A\u5C06\u4EE5\u6E38\u5BA2\u8EAB\u4EFD\u8BD5\u73A9\u672C\u5730\u4E16\u754C":Di.state==="bound"?s.textContent=`\u6B22\u8FCE\u56DE\u6765\uFF0C${Di.home.me.nickName}`:s.textContent=`\u6B22\u8FCE\u56DE\u6765\uFF0C${Di.user?Di.user.nickName:""}\uFF08\u5C1A\u672A\u7ED1\u5B9A\u4F34\u4FA3\uFF0C\u53EF\u5355\u4EBA\u8BD5\u73A9\uFF09`}}function Am(){let s=We("enterBtn");!s||s.dataset.enterBound||(s.dataset.enterBound="1",s.addEventListener("click",NS))}async function bm(){Am();let s=We("landingStatus");s&&(s.textContent="\u6B63\u5728\u786E\u8BA4\u767B\u5F55\u72B6\u6001\u2026"),Di=await Tm,Em()}async function NS(){let s=We("enterBtn");if(s.disabled)return;s.disabled=!0,Di=await Tm,Em();let e=We("landing"),t=We("stage");e.hidden=!0,t.hidden=!1;let n=We("loadingOverlay"),i=We("loadingText"),r=We("loadingFill"),o=(p,_)=>{i.textContent=p,r.style.width=`${Math.round(_*100)}%`};n.hidden=!1,o("\u8BF7\u6C42\u5168\u5C4F\u4E0E\u6A2A\u5C4F\u2026",.08);let a=Sm(t);a.setCoupleInfo(Di);let l=Mm(We("dbgMount")),c=null,h=null,u=!1,d=async()=>{if(!u){u=!0;try{c&&c.saveWorld()}catch{}h&&h.dispose(),f&&await f.exit(),c&&c.dispose(),window.__orbit3d===c&&delete window.__orbit3d,a.dispose(),l.dispose(),location.href="/"}},f=vm({root:t,onGuide:(p,_)=>{let m=We("guideOverlay");m.hidden=!p,c&&(c.inputEnabled=!p),p&&(We("guideNote").textContent=_.lockSupported?"\u81EA\u52A8\u6A2A\u5C4F\u9501\u5B9A\u672A\u751F\u6548\uFF08\u6D4F\u89C8\u5668\u9650\u5236\uFF09\uFF0C\u6A2A\u653E\u540E\u5C06\u81EA\u52A8\u8FDB\u5165\u3002":"\u6B64\u6D4F\u89C8\u5668\u4E0D\u652F\u6301\u81EA\u52A8\u6A2A\u5C4F\u9501\u5B9A\uFF0C\u6A2A\u653E\u540E\u5C06\u81EA\u52A8\u8FDB\u5165\u3002")},onResize:()=>{c&&c.resize(t.clientWidth,t.clientHeight)}});await f.enter();try{o("\u751F\u6210\u4F53\u7D20\u4E16\u754C\u2026",.3);let p=new URLSearchParams(location.search).get("scene");c=new lc({canvas:We("gl"),quality:"medium",scene:p||"test",onEvent:(_,m)=>{_==="toast"&&a.toast(m.text,m.kind),_==="path"&&a.toast("\u6B63\u5728\u524D\u5F80\u76EE\u7684\u5730\u2026","info",1400),_==="camera-mode"&&a.setModeLabel({follow:"\u8DDF\u968F\u955C\u5934",overhead:"\u4FEF\u89C6\u955C\u5934",free:"\u81EA\u7531\u955C\u5934"}[m.mode]||""),_==="context-lost"&&(We("contextOverlay").hidden=!1),_==="context-restored"&&(We("contextOverlay").hidden=!0,a.toast("\u753B\u9762\u5DF2\u6062\u590D","info")),_==="tick"&&l.update(c.debugSnapshot()),_==="build-mode"&&(We("buildPanel").hidden=!m.enabled,We("btnBuild").classList.toggle("on",!!m.enabled),We("hotbar").style.opacity=m.enabled?"1":".72")},onFrame:_=>{h&&h.updateFreeCamera(_)}}),await c.init(),o("\u52A0\u8F7D\u89D2\u8272\u2026",.75),c.resize(t.clientWidth,t.clientHeight),window.__orbit3d=c,o("\u5B8C\u6210",1)}catch(p){n.hidden=!0,a.toast(`\u8FDB\u5165\u4E16\u754C\u5931\u8D25\uFF1A${p&&p.message||p}`,"warn",5e3),t.hidden=!0,e.hidden=!1,s.disabled=!1;return}h=ym({surface:t,joystickBase:We("joyBase"),joystickKnob:We("joyKnob"),engine:c,onTap:p=>c.handleTap(p)}),window.__orbit3dInput=h,DS(a,c),We("btnJump").addEventListener("pointerdown",p=>{p.preventDefault(),h.pressJump()}),We("btnInteract").addEventListener("click",()=>c.interactAhead()),We("btnBuild").addEventListener("click",()=>{let p=c.toggleBuildMode();a.toast(p?"\u5DF2\u8FDB\u5165\u5EFA\u9020\u6A21\u5F0F\uFF1A\u62D6\u52A8\u65B9\u5757\u8868\u9762\u653E\u7F6E\uFF0C\u62D6\u7A7A\u767D\u5904\u8F6C\u955C\u5934":"\u5DF2\u9000\u51FA\u5EFA\u9020\u6A21\u5F0F","info")});for(let p of document.querySelectorAll("#buildPanel [data-tool]"))p.addEventListener("click",()=>{c.setBuildTool(p.dataset.tool);for(let _ of document.querySelectorAll("#buildPanel [data-tool]"))_.classList.toggle("on",_===p)});We("btnRotate90").addEventListener("click",()=>{c.rotateBuild(),a.toast("\u671D\u5411\u5DF2\u65CB\u8F6C 90\xB0","info",1200)}),We("btnUndo").addEventListener("click",()=>c.undoBuild()),We("btnRedo").addEventListener("click",()=>c.redoBuild()),We("btnExit").addEventListener("click",d),We("btnSettings").addEventListener("click",()=>{let p=We("settingsPanel");p.hidden=!p.hidden});for(let p of document.querySelectorAll("#qualityRow [data-quality]"))p.dataset.quality===c.quality&&p.classList.add("on"),p.addEventListener("click",()=>{c.setQuality(p.dataset.quality);for(let _ of document.querySelectorAll("#qualityRow [data-quality]"))_.classList.toggle("on",_===p)});for(let p of document.querySelectorAll("#cameraRow [data-cam]"))p.dataset.cam==="follow"&&p.classList.add("on"),p.addEventListener("click",()=>{c.setCameraMode(p.dataset.cam);for(let _ of document.querySelectorAll("#cameraRow [data-cam]"))_.classList.toggle("on",_===p)});We("btnResetView").addEventListener("click",()=>c.cameraController.reset());for(let p of document.querySelectorAll("#normalRow [data-normal]"))p.dataset.normal==="0.7"&&p.classList.add("on"),p.addEventListener("click",()=>{c.setNormalStrength(parseFloat(p.dataset.normal));for(let _ of document.querySelectorAll("#normalRow [data-normal]"))_.classList.toggle("on",_===p)});We("btnEmoteWave").addEventListener("click",()=>c.triggerEmote("wave")),We("btnEmoteSit").addEventListener("click",()=>c.triggerEmote("sit")),We("btnDebug").addEventListener("click",()=>{let p=l.toggle();We("btnDebug").classList.toggle("on",p),p&&l.update(c.debugSnapshot())}),We("btnResetWorld").addEventListener("click",async()=>{await c.resetWorld(),a.toast("\u672C\u5730\u4E16\u754C\u5DF2\u91CD\u7F6E\uFF08\u9ED8\u8BA4\u79CD\u5B50\u91CD\u65B0\u751F\u6210\uFF09","info")}),We("btnGuideRetry").addEventListener("click",()=>f.retry()),We("btnGuideBack").addEventListener("click",d),We("btnContextBack").addEventListener("click",d),n.hidden=!0,f.evaluate(),c.inputEnabled=f.state!=="guide",c.start(),a.toast("\u70B9\u6309\u5730\u9762\u53EF\u81EA\u52A8\u5BFB\u8DEF \xB7 \u62D6\u52A8\u7A7A\u767D\u5904\u65CB\u8F6C\u955C\u5934","info",3400)}function DS(s,e){let t=We("hotbar"),n={grass:"#77b255",dirt:"#8a6844",stone:"#8d8d94",sand:"#e3d29b",water:"#3f8fbf",plank:"#b08954",snow:"#f2f7f5",farmland_dry:"#9a6b43",farmland_wet:"#6f4c30",stone_brick:"#9a938a",moss_rock:"#7d8f6d"};for(let i of Sp){let r=Dt(i);if(r.previewOnly)continue;let o=document.createElement("div");o.className="slot",o.style.background=n[r.id]||"#888",o.textContent=r.name,o.setAttribute("data-hud",""),o.dataset.blockId=String(i),o.addEventListener("click",()=>{if(!e.setBuildBlock(i)){s.toast(`${r.name} \u6682\u4E0D\u53EF\u5EFA\u9020`,"warn");return}e.setBuildTool("place");for(let a of document.querySelectorAll("#hotbar .slot"))a.classList.toggle("on",a===o);for(let a of document.querySelectorAll("#buildPanel [data-tool]"))a.classList.toggle("on",a.dataset.tool==="place");e.build.enabled||(e.setBuildMode(!0),We("buildPanel").hidden=!1,We("btnBuild").classList.add("on")),s.toast(`\u5DF2\u9009\u62E9 ${r.name}`,"info",1200)}),t.appendChild(o)}}document.readyState==="loading"?(Am(),document.addEventListener("DOMContentLoaded",bm)):bm();})();
