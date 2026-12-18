// The web scroll and the film export share this drawing. Progress controls the
// landscape, while seconds controls the continuous motion of its inhabitants.
function createEstuary(makeCanvas, Path, compact=false) {
  const tones=typeof module!=="undefined" ? require("./tones.js") : {passageTones,riverToneAt,pitchAt};
  const paper = "#f9f8f2", ink = "#203f3c", red = "#c54632", pine = "#315955";
  const {sin,cos,PI} = Math, tau = 2*PI;
  const ease = x => (x = Math.max(0,Math.min(x,1)), x*x*(3-2*x));
  const paths = new Map();
  let c, seed = 11;
  function random() {
    seed = seed*16807%2147483647;
    return seed/2147483647;
  }
  function mark(d,fill,stroke,width=1) {
    if (!paths.has(d)) paths.set(d,new Path(d));
    const path = paths.get(d);
    if (fill) { c.fillStyle=fill; c.fill(path); }
    if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(path); }
  }
  function line(x,y,u,v,color=ink,width=1) {
    c.beginPath(); c.moveTo(x,y); c.lineTo(u,v);
    c.strokeStyle=color; c.lineWidth=width; c.stroke();
  }
  function oval(x,y,w,h,color) {
    c.beginPath(); c.ellipse(x,y,w,h,0,0,tau); c.fillStyle=color; c.fill();
  }
  function group(x,y,s=1,alpha=1) {
    c.save(); c.translate(x,y); c.scale(s,s); c.globalAlpha*=alpha;
  }
  // Bake the fine ridgelines once; keep the strata separate for parallax.
  function plate(w,h,draw) {
    const density=compact ? 1.15 : 1.5;
    const canvas=makeCanvas(Math.ceil(w*density),Math.ceil(h*density));
    c=canvas.getContext("2d"); c.scale(density,density); draw();
    return (x,y)=>c.drawImage(canvas,x,y,w,h);
  }
  const hills = [
    [496, 340, "#829d96", .59, [[499,60,120],[660,145,114],[852,120,85],[1120,249,204]]],
    [520, 260, "#648781", .78, [[432,33,81],[555,64,148],[759,98,93],[992,190,100],[1194,165,184]]],
    [563, 744, "#285452", .94, [[913,77,124],[1098,124,91],[1250,214,154]]],
    [832, 318, "#234947", .95, [[488,48,180],[726,64,172],[955,157,138],[1165,218,165]]]
  ];
  function tower() {
    group(1098,352,.84);
    mark("M-13 0L-8-74H8L13 0ZM0-100L2-80H-2Z",pine);
    for(let i=0;i<8;i++) {
      group(0,-11*i,1-i*.046);
      mark("M-22 0Q-10 1 0-9Q10 1 22 0L19 3H-19Z",pine);
      if(i) for(const x of [-6,0,6]) line(x,4,x,9,paper,1.6);
      c.restore();
    }
    c.restore();
  }
  const ranges=hills.map(([floor,left,color,strength,peaks],i)=>{
    const top=[170,230,204,542][i];
    const image=plate(1440-left,floor-top+4,()=>{
      c.translate(-left,-top);
      if(i===2) tower();
      const count=[68,72,89,91][i];
      for(let j=0;j<=count;j++) {
        const f=j/count;
        c.beginPath(); c.moveTo(left,floor);
        for(let x=left;x<=1438;x+=3) {
          const a=x+f*(54+16*i)+i*163;
          const h=peaks.reduce((sum,[center,height,w])=>
            sum+height*Math.exp(-(((x+f*(23*i-32)-center)/w)**2)),0);
          const rough=.062*sin(a*.042)+.039*sin(a*.089)+.014*sin(a*.203)+.009*sin(a*.428)+.004*cos(a*1.77);
          const slope=Math.min(1,(x-left)/148);
          c.lineTo(x,floor-slope*(1-f)*h*(1+rough*(1-f)**2)+slope*f*(1-f)*20*sin(a*.027+f*4));
        }
        if(!j) { c.lineTo(1438,floor); c.fillStyle=paper; c.fill(); }
        c.strokeStyle=color; c.lineWidth=.91; c.globalAlpha=strength*(1-.76*f**3); c.stroke();
      }
    });
    return (x,y)=>image(left+x,top+y);
  });

  // A one-point perspective down the Tanghe. Both quays, the arcades and the
  // sloping tile courses share a vanishing point just inside the bridge.
  function polygon(points,fill,stroke,width=1) {
    c.beginPath();
    for(const [x,y] of points) c.lineTo(x,y);
    c.closePath();
    if(fill) {c.fillStyle=fill;c.fill();}
    if(stroke) {c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
  }
  const wash="#c2cfc6", slate="#597771", shade="#e0e6dd";
  // At phone scale, many complete shop fronts fit into a few pixels.
  // Keep the silhouettes and perspective, batching the window mullions,
  // quay courses and roof tiles instead of stroking subpixel ornaments.
  function smallFront(a,b,h,bays,balcony) {
    const span=b-a;
    const face=(y,z,fill)=>polygon([[a,a*y],[b,b*y],[b,b*z],[a,a*z]],fill);
    polygon([[b,b*.41],[b*1.34,b*.41],[b*1.34,-b*h],[b*1.18,-b*(h+.16)],[b,-b*h]],paper,pine);
    face(-h,.41,paper);
    face(.27,.41,slate);
    face(-h+.045,-.075,balcony?pine:slate);
    face(-.02,.245,ink);
    const course=y=>{c.moveTo(a,a*y);c.lineTo(b,b*y)};
    c.beginPath();
    course(.34);course(.38);
    for(let i=0;i<bays;i++){
      const u=a+i*span/bays;
      c.moveTo(u,-u*h);c.lineTo(u,.265*u);
    }
    c.strokeStyle=paper;c.lineWidth=Math.max(1,b*.013);c.stroke();
    c.beginPath();
    const bars=4;
    for(let j=1;j<bays*bars;j++){
      const u=a+j*span/(bays*bars);
      c.moveTo(u,(-h+.045)*u);c.lineTo(u,-.075*u);
      if(j%bars){c.moveTo(u,.045*u);c.lineTo(u,.23*u)}
    }
    c.strokeStyle=wash;c.lineWidth=.8;c.stroke();
    for(const [edge,depth] of [[-.046,.04],[-h,.125]]){
      polygon([[a*1.11,a*(edge-depth)],[b*1.11,b*(edge-depth)],[b*.93,b*edge],[a*.93,a*edge]],pine,ink,1.4);
      c.beginPath();
      for(let j=0;j<=18;j++){
        const d=a+span*j/18;
        c.moveTo(1.11*d,(edge-depth)*d);c.lineTo(.93*d,edge*d);
      }
      c.strokeStyle=wash;c.lineWidth=.7;c.stroke();
    }
    line(a,.41*a,b,.41*b,pine,1.5);
  }

  function riverfront(a,b,h,bays,balcony) {
    // Coordinates relative to the vanishing point. d grows towards the viewer.
    const point=(d,e,setback=0)=>[d*(1+setback),d*e];
    const face=(u,v,y,z,fill,stroke,weight=1)=>polygon(
      [point(u,y),point(v,y),point(v,z),point(u,z)],fill,stroke,weight);
    const rule=(u,v,y,color,width)=>line(...point(u,y),...point(v,y),color,width);
    const post=(u,y,z,color,width)=>line(...point(u,y),...point(u,z),color,width);
    const w=b*.34, top=-h*b;
    // Exposed gable ends stand proud of the receding street.
    polygon([[b,b*.3],[b+w,b*.3],[b+w,top],[b+w*.53,top-b*.16],[b,top]],paper,pine,1.2);
    for(let i=0;i<5;i++) {
      const d=b+i*w*.054;
      line(d,top+3*i,d,b*.28,shade,1.4);
    }
    polygon([[b+w*.39,top*.56],[b+w*.68,top*.56],[b+w*.68,top*.56+b*.105],[b+w*.39,top*.56+b*.105]],pine);
    for(let j=0;j<5;j++) line(b+w*(.41+j*.06),top*.56,b+w*(.41+j*.06),top*.56+b*.105,wash,.9);
    face(a,b,-h,.32,paper,pine);
    face(a,b,-.02,.247,ink);
    face(a,b,.247,.335,slate);
    for(let i=0;i<5;i++) rule(a,b,.254+.018*i,wash,.65);
    const upper=-h+.055,lower=-.074;
    for(let i=0;i<bays;i++) {
      const u=a+(b-a)*i/bays,v=a+(b-a)*(i+1)/bays;
      const pad=(v-u)*.11;
      if(h>.21) {
        face(u+pad,v-pad,upper,lower,balcony?pine:slate);
        for(let j=1;j<8;j++) post(u+pad+(v-u-2*pad)*j/8,upper,lower,paper,j===4?1.55:.7);
        rule(u+pad,v-pad,upper+.035,paper,.8);
        rule(u+pad,v-pad,lower-.021,paper,.65);
      }
      // Posts and folding shop doors below the covered walkway.
      post(u,-.02,.26,paper,Math.max(1,u*.014));
      if((i+bays)%3) {
        face(u+pad,v-pad,.054,.234,balcony?slate:wash);
        for(let j=1;j<7;j++) post(u+pad+(v-u-2*pad)*j/7,.058,.23,ink,.85);
        rule(u+pad,v-pad,.15,pine,1.6);
      }
      post(v,-h,.254,pine,Math.max(1.1,v*.008));
    }
    if(balcony) {
      rule(a,b,-.096,ink,2);
      for(let i=0;i<bays*6;i++) post(a+i*(b-a)/(bays*6),-.096,-.035,ink,1);
    }
    for(const [edge,depth] of [[-.046,.04],[-h,.125]]) {
      const far=point(a,edge-depth,.11),near=point(b,edge-depth,.11);
      const lip=point(b,edge,-.07),end=point(a,edge,-.07);
      polygon([far,near,lip,end],pine,ink,1.5);
      const tiles=58;
      for(let j=0;j<=tiles;j++) {
        const d=a+(b-a)*j/tiles;
        line(...point(d,edge-depth,.11),...point(d,edge,-.07),j%3?wash:paper,.65);
      }
      line(...end,...lip,ink,3.3);
      line(...far,...near,ink,2);
      c.beginPath(); c.moveTo(...lip);
      c.quadraticCurveTo(b*1.02,edge*b,b*1.11,(edge-depth)*b);
      c.strokeStyle=ink;c.lineWidth=3;c.stroke();
    }
    line(b*1.11,top-.125*b,b*1.18,top-.18*b,pine,3);
    line(b*1.18,top-.18*b,b+w*1.05,top-3,pine,3);
  }
  function willow(u,v,scale) {
    group(u,v,scale);
    mark("M-6 0Q-15-105 18-154Q37-174 97-188Q31-165 24-139Q-3-93 6 0Z",pine);
    mark("M4-110Q49-162 119-150Q47-153 3-94Z",pine);
    for(let i=0;i<52;i++) {
      const x=16+random()*99,y=-179+random()*38;
      const h=32+random()*91;
      const tone=random()>.4?pine:slate;
      c.beginPath();c.moveTo(9,-118);
      c.quadraticCurveTo(x+19,y-83,x,y+h);
      c.strokeStyle=tone;c.lineWidth=.66;c.stroke();
      for(let j=0;j<16;j++) {
        const f=.52+j*.03;
        const a=(1-f)**2*9+2*f*(1-f)*(x+19)+f*f*x;
        const b=(1-f)**2*(-118)+2*f*(1-f)*(y-83)+f*f*(y+h);
        line(a,b,a+3*sin(i*7+j),b+5+random()*6,tone,1);
      }
    }
    c.restore();
  }
  // World units are half the distance between the quays. Lots keep their
  // world coordinates as the camera passes, including on reverse scroll.
  const willowImage=plate(180,260,()=>willow(24,247,1));
  const copse=plate(330,235,()=>{
    for(let i=0;i<13;i++) {
      const x=56+random()*210,y=38+random()*90;
      line(x,235,x*.94,y,slate,2);
      for(let j=0;j<96;j++){
        const u=x+(random()-.5)*104, v=y+(random()-.5)*56+Math.abs(u-x)*.44;
        oval(u,v,1+random()*8,1+random()*4,random()<.54?"#a5b8ae":slate);
      }
    }
  });
  const portal=4.35, exit=5.06;
  function street(side) {
    const lots=[];
    for(const [start,end] of [[-.6,portal],[exit,22]]) {
      let z=start;
      while(z<end) {
        const far=Math.min(end,z+.51+random()*.53);
        lots.push({z,far,height:.26+random()*.35,bays:random()<.5?3:4,
          gallery:random()<.52,tree:random()<.45,steps:random()<.34});
        z=far;
      }
    }
    return {side,lots};
  }
  const streets=[street(-1),street(1)];
  function quay({side,lots},eye,f,limit,dusk,t) {
    c.save(); c.scale(side,1);
    const near=f/(limit*1.86);
    for(let i=lots.length-1;i>=0;i--){
      const lot=lots[i], z=lot.z-eye, far=lot.far-eye;
      if(far<=near || far>15.1) continue;
      const a=f/far, b=f/Math.max(near,z);
      const opacity=1-ease((far-4.1)/11);
      group(0,0,1,opacity);
      if(compact && b-a<14){
        // Distant lots use a single wash. Fade in the facade as it approaches.
        polygon([[a,.41*a],[a,-a*(lot.height+.08)],[b,-b*(lot.height+.08)],[b,.41*b]],shade);
        line(a,-a*lot.height,b,-b*lot.height,pine,1.6);
        line(a,.35*a,b,.35*b,slate,2.4);
        line(a,0,b,0,slate,2);
        if(b-a<=6){c.restore();continue}
        c.globalAlpha*=ease((b-a-6)/8);
      }
      if(lot.tree){
        group(b*1.19,-b*.16,b*.005,.58);
        copse(-165,-205);c.restore();
      }
      if(compact)smallFront(a,b,lot.height,lot.bays,lot.gallery);
      else {
        polygon([[a,.30*a],[b,.30*b],[b,.41*b],[a,.41*a]],slate,ink);
        for(let j=0;j<4;j++){
          const k=.338+.018*j;
          line(a,k*a,b,k*b,shade,.85);
          for(let m=1;m<9;m++) {
            const d=a+(b-a)*(m-.5*(j%2))/9;
            line(d,k*d,d,(k+.018)*d,wash,.8);
          }
        }
        riverfront(a,b,lot.height,lot.bays,lot.gallery);
        line(a,.34*a,b,.34*b,ink,2);
        line(a,.41*a,b,.41*b,pine,1.6);
      }
      const d=f/(far-.19);
      if(lot.steps && d<limit*1.6 && d>0){
        for(let j=0;j<7;j++){
          const k=d*(.338+.012*j),u=d*(1-.022*j);
          polygon([[u,k],[u+d*.18,k+d*.074],[u+d*.18,k+d*.086],[u,k+d*.012]],shade,pine,.85);
        }
        for(const u of [d*.82,d*1.08]) line(u,.335*u,u,.47*u,ink,u*.015);
      }
      if(i%4===(side>0?1:3) && d>0 && d<limit*1.8){
        group(.94*d,.382*d,d*.00445);
        c.scale(-1,1); willowImage(-24,-247);c.restore();
      } else if(i%3!==1 && d>0 && d<limit*1.2){
        group(0,0,1,.58+.42*dusk);
        lantern(.91*d,-.04*d,d/805,t);
        c.restore();
      }
      c.restore();
    }
    c.restore();
  }

  // Project both ends of a vaulted passage. The soffit remains overhead
  // after the near face passes the eye, until the far opening clears it.
  let bridgeFace;
  function arch(eye,f,limit,reflection) {
    const z=portal-eye, far=exit-eye;
    if(far<=0) return;
    const back=f/far, front=f/Math.max(.001,z);
    const maxScale=Math.max(2600,limit*3);
    if(back>maxScale) return;
    const radius=.665, level=.41;
    const point=(a,d,r=radius)=>[d*r*sin(a),d*(level-r*cos(a))];
    const steps=compact ? 44 : 80;
    const rim=(d,r=radius)=>Array.from({length:steps+1},(_,i)=>point((i/steps-.5)*PI,d,r));
    const cover=Math.min(front,maxScale);
    const inside=c.createLinearGradient(0,-.25*cover,0,.4*cover);
    inside.addColorStop(0,"#132f30"); inside.addColorStop(1,"#668581");
    polygon([...rim(back),...rim(cover).reverse()],inside,pine,1);
    c.beginPath();
    for(let j=-10;j<=10;j++) {
      const a=j*PI/20;
      c.moveTo(...point(a,back));c.lineTo(...point(a,cover));
    }
    c.strokeStyle="#afc1b55c";c.lineWidth=.9;c.stroke();
    for(let j=1;j<7;j++){
      const s=f/(far-(exit-portal)*j/7);
      if(s<back || s>cover) continue;
      c.beginPath();c.arc(0,s*level,radius*s,PI,2*PI);
      c.strokeStyle="#a8b9ac55";c.lineWidth=.85;c.stroke();
    }
    if(front>maxScale)return;
    group(0,0,front);
    // Only the vault changes shape. On phones the masonry, parapet and
    // their reflection share one transparent elevation at a fixed scale.
    if(compact){
      if(!bridgeFace){
        const target=c;
        bridgeFace=makeCanvas(1540,700);
        c=bridgeFace.getContext("2d");
        c.setTransform(700,0,0,700,770,400);
        masonry();
        c=target;
      }
      c.drawImage(bridgeFace,-1.1,-400/700,2.2,1);
    }else masonry();
    if(!reflection) {
      c.scale(.001,.001);
      c.fillStyle=ink;c.fillRect(-83,-444,166,64);
      c.fillStyle=paper;c.font='500 48px "Songti TC", "Songti SC", serif';c.textAlign="center";
      c.fillText("塘 河",0,-395);
    }
    c.restore();

    function masonry(){
      const slope=x=>-.455+.49*x*x;
      const deck=Array.from({length:65},(_,i)=>{const x=(i-32)/30;return [x,slope(x)]});
      const wall=[...deck,[1.067,level],...rim(1).reverse(),[-1.067,level]];
      polygon(wall,"#e1e6da",ink,.004);
      c.save(); c.clip();
      c.beginPath();
      for(let j=-8;j<8;j++){
        const y=j*.055;
        c.moveTo(-1.1,y);c.lineTo(1.1,y);
        for(let x=-1.1+(j%2)*.076;x<1.1;x+=.152){c.moveTo(x,y);c.lineTo(x,y+.055)}
      }
      c.strokeStyle=slate;c.lineWidth=.0012;c.stroke();
      c.restore();
      polygon([...rim(1,.752),...rim(1).reverse()],paper,pine,.004);
      for(let j=-18;j<=18;j++){
        const a=j*PI/36;
        line(...point(a,1),...point(a,1,.752),pine,.002);
      }
      for(let j=-12;j<=12;j++){
        const x=j/12,y=slope(x);
        line(x,y,x,y-.086,ink,.013);
        oval(x,y-.087,.01,.012,pine);
      }
      for(const [h,w] of [[0,.019],[-.069,.008],[.031,.004]]){
        c.beginPath(); for(const [x,y] of deck)c.lineTo(x,y+h);
        c.strokeStyle=ink;c.lineWidth=w;c.stroke();
      }
    }
  }
  // Ripples vary in length and spacing with depth; they never re-seed between frames.
  const waves=Array.from({length:390},()=>[245+random()*1040,523+random()*291,4+random()**3*124,random()*tau]);
  function water(t,p,light,enter,eye,viewWidth) {
    for(let i=0;i<waves.length;i+=compact ? 2 : 1) {
      const [x,y,w,a]=waves[i];
      const phase=a+t*(.8+y*.001), u=x+10*sin(phase)+p*18;
      if(compact && enter===1 && Math.abs(u-776)>viewWidth/2+25+w*1.1)continue;
      const depth=(y-523)/291;
      const v=y+1.5*sin(phase*.6)+enter*(400*((depth+eye*.07)%1)-291*depth);
      if(enter && v-496<Math.abs(u-776)*.41*enter)continue;
      c.globalAlpha=Math.min(1,(x-235)/240)*(.22+.12*cos(phase));
      line(u,v,u+w*(.78+.28*sin(phase)),v,"#527872",.55+(y-520)/390);
    }
    for(let i=0;i<56;i++) {
      const y=526+i*3.1+2*sin(i+t);
      const x=light+sin(i*43)*(.6*i+16)+8*sin(i+t*1.3);
      c.globalAlpha=.24+.18*cos(i+t*2);
      const w=10+i*.54+8*sin(t+i*7);
      line(x-w,y,x+w,y,red,1);
    }
    c.globalAlpha=1;
  }
  function flock(t,p) {
    const offsets=[[0,0,1],[43,-23,.72],[74,-14,.52],[-39,3,.65],[-65,28,.46]];
    offsets.forEach(([x,y,size],i)=>{
      const a=t*(4.9+i*.17)+i*1.8;
      group(562+x+390*p+24*sin(t*.23+i*.21),237+y-96*p+8*sin(.85*t+i)+2*cos(a),size,1-ease((p-.62)/.3));
      const wing=sin(a)*9-4;
      c.rotate(.09*sin(t+i));
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        c.beginPath(); c.moveTo(0,2);
        c.quadraticCurveTo(7,wing-3,18,wing+side*1.8);
        c.quadraticCurveTo(9,wing,0,4); c.fillStyle=ink;c.fill(); c.restore();
      }
      c.restore();
    });
  }
  function boatman(t) {
    // The planted pole sweeps aft, then clears the water on recovery.
    const stroke=t/3.7%1;
    const push=stroke<.66;
    const load=push?ease(stroke/.66):1-ease((stroke-.66)/.34);
    const lift=push?0:sin(PI*(stroke-.66)/.34);
    const hip=-44+6*load, waist=-26-2*load;
    const neck=hip-8+12*load, shoulder=-41+3*cos(stroke*tau);
    const foot=-63+44*load, base=4-12*lift;
    const angle=-.04-.50*load;
    const grip=(dist)=>[foot+sin(angle)*dist,base-cos(angle)*dist];
    const tip=grip(76);
    line(foot,base,...tip,ink,1.65);
    if(push){
      c.save(); c.globalAlpha=.55*sin(PI*stroke/.66);
      c.beginPath(); c.ellipse(foot,base,5+stroke*17,1+stroke,0,0,tau);
      c.strokeStyle=pine; c.lineWidth=.9; c.stroke();c.restore();
    }
    for(const side of [-1,1]) {
      const knee=hip+side*4-2-3*load;
      line(hip,waist,knee,-18,ink,5);
      line(knee,-18,-44+side*6,-9,ink,4);
    }
    c.beginPath();c.moveTo(neck-4,shoulder);c.lineTo(neck+3,shoulder-1);
    c.lineTo(hip+7,waist+3);c.lineTo(hip-7,waist+3);c.closePath();c.fillStyle=ink;c.fill();
    group(neck-1,shoulder-6); c.rotate(-.15+.27*load);
    oval(0,0,4,5,ink);
    mark("M-12-2L-1-9L11-3Q4-1-12-2Z",ink);
    c.restore();
    for(const hand of [-1,1]) {
      // Opposite hands slide along the same shaft at the end of each pull.
      const [x,y]=grip(42-9*lift+hand*6*cos(t*PI/3.7));
      const elbow=(neck+x)/2+2, bend=(shoulder+y)/2+5+hand;
      line(neck,shoulder+2,elbow,bend,ink,3.6);
      line(elbow,bend,x,y,ink,2.5); oval(x,y,1.8,1.8,ink);
    }
  }
  // Rotate the long axis of the sampan into the canal. Project the ribs,
  // deck, poling platform and wake with the same heading and foreshortening.
  function boat(t,p,turn,eye) {
    const angle=turn*(1.29+.085*sin(eye*.9));
    const dx=cos(angle),dy=sin(angle);
    const x=(-58-65*p)*(1-turn)-turn*(8+23*cos(eye*.91))-7*sin(t*.44)-3*sin(t*1.7);
    const y=188+turn*(18+8*cos(eye))+1.5*sin(t*2.2);
    const size=1+turn*(.86+.07*sin(eye));
    const project=(u,v,h=0)=>[u*dx+v*dy,(v*dx-u*dy)*.38-h];
    group(x,y,size);
    const strength=c.globalAlpha;
    for(let i=0;i<18;i++){
      c.globalAlpha=strength*(1-i/19)*.45;
      const v=4+i*1.7,w=(65*dx+14*dy-i*1.4+5*sin(i*4+t*2));
      const u=6*cos(i*2+t*1.7)-14*turn;
      line(u-w,v,u+w,v,ink,1.1);
    }
    c.globalAlpha=strength;
    for(let j=0;j<12;j++) {
      const f=(j/12+t*.27)%1;
      for(const side of [-1,1]) {
        const [u,v]=project(-55-108*f,side*(18+34*f));
        const w=5+f*9;
        line(u-w,v+4,u+w,v+4,"rgba(49,89,85,"+(.45*(1-f))+")",1.2);
      }
    }
    c.rotate(.012*sin(t*2.1));
    c.lineCap="round";
    const hull=[[-76,0,13],[-50,-17,10],[36,-16,11],[68,0,16],[36,16,11],[-50,17,10]];
    const deck=hull.map(pt=>project(...pt));
    polygon([...deck.slice(0,4),project(51,0,2),project(30,14),project(-49,15),project(-68,0,4)],ink,ink);
    polygon(deck,pine,ink);
    line(...deck[0],...deck[5],paper,1);
    line(...deck[5],...deck[4],paper,1);
    // Side-on, the top and bottom of each section form a filled strip.
    const rib=(u,j)=>project(u-dx*(u*.51-2)*(1-cos(j*PI/20)),16*cos(j*PI/20),11+24*sin(j*PI/20));
    const arch=u=>Array.from({length:21},(_,j)=>rib(u,j));
    for(let u=33;u>=-21;u-=9) {
      polygon([rib(u,0),rib(u,10),rib(u-9,10),rib(u-9,0)],ink,ink);
      if(dy>.1) polygon(arch(u),ink,ink);
      const edge=arch(u);
      for(let j=0;j<10;j++) line(...edge[j],...edge[j+1],paper,1);
    }
    const opening=arch(-30);
    if(dy>.1) polygon(opening,"#102e2c",paper,.95);
    else for(let j=0;j<10;j++) line(...opening[j],...opening[j+1],paper,1);
    const foot=project(-54,-11,10);
    c.translate(foot[0]+44,foot[1]+10);
    boatman(t);
    c.restore();
  }

  function lantern(x,y,size,t) {
    group(x,y,size);c.rotate(.075*sin(t*1.75+x));
    line(0,0,0,24,ink,1.4);
    oval(0,57,36,33,red);
    for(const width of [11,23,31]){
      c.beginPath();c.ellipse(0,57,width,33,0,0,tau);
      c.strokeStyle="#f4c397";c.lineWidth=.85;c.stroke();
    }
    c.fillStyle=ink; c.fillRect(-14,22,28,5); c.fillRect(-14,87,28,5);
    line(0,92,0,109,red,2);oval(0,102,3,4,red);
    for(let i=-3;i<=3;i++) line(i*.6,107,i+sin(t*2)*4,127,red,.9);
    c.restore();
  }

  // Cache the detailed architecture between scroll events. Reflections are
  // sampled in horizontal bands, so they continue to ripple while we pause.
  let banks, lastKey, bankEye;
  function town(eye,f,w,t,dusk) {
    const width=Math.ceil(w*1.22), limit=width/2, key=[f,width,dusk].join("/");
    const top=compact ? Math.min(480,Math.ceil(1.45*limit)) : 480;
    const height=compact ? top+Math.min(420,Math.ceil(.53*limit)) : 900;
    // Reuse the quay until the nearest visible facade has moved half a
    // pixel. Keep projecting the vault on every frame as the lens enters.
    const threshold=compact ? .5*f/(limit*limit) : 0;
    if(lastKey!==key || Math.abs(eye-bankEye)>threshold){
      bankEye=eye;
      lastKey=key;
      const target=c, scale=Math.min(compact ? 1 : 1.24,2200/width);
      const pixels=Math.ceil(width*scale);
      if(!banks || banks.width!==pixels) banks=makeCanvas(pixels,Math.ceil(height*scale));
      c=banks.getContext("2d");
      c.setTransform(1,0,0,1,0,0);
      c.clearRect(0,0,banks.width,banks.height);
      c.scale(scale,scale);c.translate(limit,top);
      for(const street of streets) quay(street,eye,f,limit,dusk,0);
      c=target;
    }
    for(const side of [-1,1]) {
      group(0,0,1,.154);
      c.beginPath();c.moveTo(0,0);c.lineTo(side*limit,.41*limit);c.lineTo(side*limit,480);c.lineTo(0,480);c.clip();
      c.transform(1,side*.82,0,-1,0,0);
      const offset=2*sin(t*1.6);
      if(compact){
        const start=side<0 ? 0 : limit;
        c.drawImage(banks,start,0,limit,height,start-limit+offset,-top,limit,height);
      }else c.drawImage(banks,-limit+offset,-top,width,height);
      c.restore();
      if(compact)c.beginPath();
      for(let i=0;i<(compact ? 56 : 140);i++){
        const x=(i*113%997)/997*limit,y=x*.41+7+(i*29)%131;
        const u=side*x+5*sin(t+i),r=7+11*(1+cos(i+t));
        if(compact){c.moveTo(u-r,y);c.lineTo(u+r,y);}
        else line(u-r,y,u+r,y,i%3?"#f9f8f2ad":"#31595530",1.85);
      }
      if(compact){c.strokeStyle="#f9f8f29c";c.lineWidth=1.85;c.stroke();}
    }
    const z=portal-eye;
    if(z>.15 && (!compact || .41*f/z<480)) {
      group(0,.82*f/z,1,.19);
      c.scale(1,-1);
      arch(eye,f,limit,true);
      c.restore();
    }
    c.drawImage(banks,-limit,-top,width,height);
    arch(eye,f,limit,false);
  }

  const toneHills=plate(1020,150,()=>{
    group(-348,148);
    c.scale(1,.45);
    ranges[0](0,-496);ranges[1](0,-520);
    c.restore();
    const soft=c.createLinearGradient(0,0,1020,0);
    soft.addColorStop(0,"transparent");soft.addColorStop(.26,ink);
    soft.addColorStop(.69,ink);soft.addColorStop(1,"transparent");
    c.globalCompositeOperation="destination-in";
    c.fillStyle=soft;c.fillRect(0,0,1020,150);
  });

  // The small ink drawings share the same shoreline and boat as the crossing.
  function onBank(glyph,t,w,base,alpha) {
    if(alpha<=0)return;
    group(0,base,Math.min(1,w/595),alpha);
    function traveller(x,y,s) {
      group(x,y,s);
      oval(0,-36,4,5,ink);
      mark("M-11-38L-1-45L10-39Z M-4-31L4-31L8-9L-8-9Z",pine);
      line(-3,-12,-5,0,ink,3);line(3,-12,6,0,ink,3);
      line(1,-26,10,-19,ink,3);c.restore();
    }
    function shore(x){
      group(x,0);
      mark("M-126 0Q-56-4-21-12Q3-17 22-13L52-10Q65-4 105 0Z",pine);
      line(-95,5,81,5,slate,.8);
      c.restore();
    }
    switch(glyph) {
      case "水":
        for(let j=0;j<5;j++){
          const f=(t*.35+j/5)%1;
          c.beginPath();c.ellipse(54,1,16+132*f,2+14*f,0,0,tau);
          c.strokeStyle=pine;c.lineWidth=1.6*(1-f);c.stroke();
        }
        break;
      case "柳":
        shore(98);
        group(90,-9,.46);c.scale(-1,1);c.rotate(.035*sin(t));willowImage(-24,-247);c.restore();
        break;
      case "橋":
        group(53,-32,1,.2);c.translate(0,64);c.scale(1,-1);arch(0,340,220,true);c.restore();
        group(53,-32);arch(0,340,220,false);c.restore();
        break;
      case "客":
        shore(89);traveller(74,-11,1.21);
        line(88,-47,90,-10,ink,2);line(54,-45,94,-49,ink,1.5);
        oval(58,-37,7,9,red);
        break;
      case "唱":
        group(90,-15);
        for(let j=0;j<3;j++){
          const f=(t*.6+j/3)%1;
          c.beginPath();c.arc(0,-26,17+f*43,2.83,3.9);
          c.strokeStyle=pine;c.lineWidth=2*(1-f);c.stroke();
        }
        c.restore();
        shore(118);traveller(108,-11,1.1);
        break;
      case "燈":
        shore(-111);line(-138,-9,-138,-92,ink,4);
        line(-150,-86,-52,-86,ink,3);line(-138,-67,-116,-86,ink,2);
        lantern(-82,-86,.57,t);lantern(-116,-86,.4,t+.5);
        break;
      case "月":
        oval(-106,-68,31,31,red);
        oval(-95,-78,28,28,paper);
        for(let j=0;j<8;j++){
          const x=-106+9*cos(t+j);
          line(x-j*2,j*3,x+j*2,j*3,"#c5463277",1);
        }
        break;
      case "話":
        shore(-110);traveller(-128,-12,1.15);
        group(-96,-13);c.scale(-1,1);traveller(0,0,.98);c.restore();
        break;
    }
    c.restore();
  }

  // The low wake broadens into five level guides. Keep the same vertices
  // throughout the turn from reflected light to the eight pitch contours.
  function traceTone(time,t,w,horizon,reading,opacity) {
    const {index,tone,progress}=tones.riverToneAt(time);
    const prior=tones.passageTones[Math.max(0,index-1)];
    const morph=reading==null ? ease(progress/.18) : 1;
    const gather=ease((time-26)/3.1), rise=ease((time-28)/5.2);
    const settle=ease((time-29.5)/4.15), markAt=reading ?? ease(progress);
    const half=Math.min(w*.365,388);
    const middle=674-horizon+(379-674)*rise;
    const spacing=12+34*rise;
    const amp=(1-settle)*(5+11*gather);
    const wave=(u,i)=>amp*(.8*sin(4*PI*u+t*1.45+i*.25)+.23*cos(10*PI*u-t+i));
    const x=u=>(2*u-1)*half;
    const y=u=>{
      const before=tones.pitchAt(prior.pitch,u), after=tones.pitchAt(tone.pitch,u);
      return middle+wave(u,0)+settle*spacing*(3-before-(after-before)*morph);
    };
    c.save();
    c.lineCap="round";
    for(let row=-2;row<=2;row++) {
      c.strokeStyle=pine;
      c.lineWidth=1.05;
      c.beginPath();
      for(let j=0;j<=144;j++){
        const u=j/144;
        const gap=sin(u*55+row*23+t*.56)>1.28*gather-.27;
        const v=middle+row*spacing+wave(u,row);
        if(gap)c.moveTo(x(u),v);
        else c.lineTo(x(u),v);
      }
      c.globalAlpha=opacity*gather*(.28-.115*rise);
      c.stroke();
    }
    // A moving highlight in the wave becomes the point that reads the tone.
    c.globalAlpha=opacity*gather;
    const inkWash=c.createLinearGradient(-half,0,half,0);
    inkWash.addColorStop(0,"#b63c2b");
    inkWash.addColorStop(markAt,"#b63c2b");
    inkWash.addColorStop(Math.min(1,markAt+.1),"rgba(185,70,48,"+(.65+.35*markAt)+")");
    c.strokeStyle=inkWash;
    c.lineWidth=1.5+1.75*settle;
    c.beginPath();
    for(let j=0;j<=144;j++)c.lineTo(x(j/144),y(j/144));
    c.stroke();
    const fade=reading!=null || index===tones.passageTones.length-1?1:1-ease((time-(35.74+2*index))/.26);
    const r=(w<660?10:14)*fade*(index?morph:ease((time-29.35)/1.2));
    if(r>0)oval(x(markAt),y(markAt),r,r,red);
    c.restore();
  }

  // The tunnel shadow only changes opacity. Reuse its soft edges rather
  // than evaluating the large radial gradient for every pixel on phones.
  let tunnelShade;
  function shadeTunnel(width){
    const shade=c.createRadialGradient(0,0,35,0,0,480);
    shade.addColorStop(0,"#15373400");shade.addColorStop(1,"#142e2dcc");
    c.fillStyle=shade;c.fillRect(-width,-600,2*width,1200);
  }

  return function draw(ctx,progress,t,mx=0,my=0,width=1200,height=800,openingSpace=1,reading=null) {
    const time=progress*createEstuary.duration;
    const p=createEstuary.camera(time);
    const drift=ease((time-26)/5.5), closing=ease((time-49.6)/2.4);
    const mist=ease((time-27.2)/5.1)*(1-closing);
    const distance=ease((time-51)/4.95);
    const dissolve=ease((time-52.1)/3.8);
    c=ctx;
    c.save();
    c.fillStyle=paper; c.fillRect(0,0,width,height);
    const w=800*width/height, portrait=ease((1150-w)/520);
    c.scale(height/800,height/800);
    // Preserve the original river composition, then move the lens to the
    // middle of the waterway as the two banks enter the frame.
    const enter=ease((p-.16)/.215), village=ease((p-.225)/.16);
    const dusk=ease((p-.716)/.25), turn=ease((p-.17)/.23);
    const stacked=w<=800 || (width<=740 && height>=560 && openingSpace>.4);
    const startScale=stacked ? Math.min(w*1.79/1200,.82,Math.max(.4,openingSpace*1.16)) : Math.min(.95*w/1200,1.015);
    const scale=startScale+(1-startScale)*enter;
    const left=stacked ? w*.57-737*startScale : w*1.02-1200*startScale;
    const vx=w/2+mx*10+12*sin(7*p);
    const horizon=396+portrait*36+my*5;
    c.translate((left+776*startScale)*(1-enter)+vx*enter,
      (808-350*startScale)*(1-enter)+horizon*enter);
    c.scale(scale,scale);
    const f=Math.min(940,Math.max(445,w*.56));
    const run=Math.max(0,(p-.315)/.685);
    const eye=8.35*(run+.05*sin(PI*run));
    const shadow=ease((eye-3.3)/.96)*(1-ease((eye-4.8)/.83));
    const light=-39+66*p+mx*6+enter*(w*.098-42);
    const sky= -225+151*p*p+my*5+enter*40;
    if(mist<1){
      oval(light,sky,79-portrait*26,79-portrait*26,red);
      group(-776,-450+enter*68);
      flock(t,p);
      c.restore();
      group(-776,-450-68*enter,1,1-.48*village);
      ranges[0](-65*p+mx*6,my*3);
      ranges[1](-120*p+mx*9,my*5);
      c.restore();
      group(-776,-450);
      if(village<1){
        group(0,0,1,1-village);
        ranges[2](mx*12+120*village,my*5);
        ranges[3](mx*22+215*village,my*13);
        c.restore();
      }
      c.restore();
      if(village>0){
        group(0,0,1,village);
        town(eye,f,w,t,dusk);
        c.restore();
      }
      group(-776,-450-46*enter);
      water(t,p,light+776,enter,eye,w);
      c.restore();

    }
    if(mist>0) {
      c.globalAlpha=mist;
      c.fillStyle=paper;
      c.fillRect(-w,-600,2*w,1200);
      c.globalAlpha=1;
      // The same mountains settle behind the pitch contour as the banks fade.
      const scaleX=Math.min(.91,w/1080), base=591-horizon;
      group(-510*scaleX,base-148,1,mist*.42);
      c.scale(scaleX,1);
      toneHills(0,0);
      c.restore();
      for(let i=1;i<60;i++){
        const u=sin(i*11)*scaleX*301+4*sin(t+i),v=base+5+(i*23)%54;
        c.globalAlpha=mist*.2*(1-(v-base)/63);
        line(u-22,v,u+26+16*cos(t+i),v,pine,.95);
      }
      c.globalAlpha=1;
    }
    if(time>26){
      const {index,tone,progress:stroke}=tones.riverToneAt(time);
      const blend=index===0 || reading!=null ? 1 : ease(stroke/.19);
      const base=591-horizon;
      if(index>0)onBank(tones.passageTones[index-1].glyph,t,w,base,mist*(1-blend));
      onBank(tone.glyph,t,w,base,mist*blend);
      traceTone(time,t,w,horizon,reading,1-ease((time-49.6)/1.2));
    }
    // One continuous skiff crosses the small paintings, turns downstream,
    // then contracts towards the vanishing point as the title is revealed.
    const across=ease((time-31)/19), home=ease((time-47.5)/3);
    const mini=Math.min(1,w/630);
    const skiffScale=(1-drift+drift*mini*(.64-.23*home)+.68*closing)*(1-.96*distance);
    const skiffX=drift*mini*(-148+230*across)*(1-distance);
    const skiffY=drift*(594-horizon)*(1-distance);
    const heading=turn*(1-drift+drift*home);
    group(skiffX+skiffScale*drift*(123-123*home),skiffY-skiffScale*drift*(188+18*home),skiffScale,1-dissolve);
    boat(t,p,heading,eye);
    c.restore();
    if(closing>0){
      const wash=c.createLinearGradient(0,-horizon,0,120);
      wash.addColorStop(0,paper);wash.addColorStop(.44,"#f9f8f2e8");wash.addColorStop(.86,"#f9f8f200");
      c.globalAlpha=closing;c.fillStyle=wash;c.fillRect(-w,-600,2*w,1200);
      c.globalAlpha=dissolve*.92;c.fillStyle=paper;c.fillRect(-w,-600,2*w,1200);
      c.globalAlpha=1;
    }
    if(shadow>0) {
      c.globalAlpha=shadow;
      if(compact && w<=2000){
        if(!tunnelShade){
          const target=c;
          tunnelShade=makeCanvas(440,240);
          c=tunnelShade.getContext("2d");
          c.setTransform(.2,0,0,.2,220,120);
          shadeTunnel(1100);
          c=target;
        }
        c.drawImage(tunnelShade,-1100,-600,2200,1200);
      }else shadeTunnel(w);
    }
    c.restore();
  };
}
// Seconds, position on the original river path, and velocity. Cubic Hermite
// segments match velocity at each join, including when scrubbing backwards.
createEstuary.duration=56;
createEstuary.camera=function(time){
  const track=[
    [10,10/24,1/24],[13,.534,.026],[16,.589,.014],[19,.628,.013],
    [21,.659,.019],[24,.75,.04],[27,.875,.04],[32,1,0]
  ];
  if(time<=10)return time/24;
  for(let i=1;i<track.length;i++){
    const [end,b,vb]=track[i];
    if(time>end)continue;
    const [start,a,va]=track[i-1],dt=end-start,u=(time-start)/dt;
    return a+(b-a)*u*u*(3-2*u)+dt*u*(1-u)*(va*(1-u)-vb*u);
  }
  return 1;
};
if (typeof module !== "undefined") module.exports = createEstuary;
