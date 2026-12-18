// Offline render: install @napi-rs/canvas@0.1.80 and pipe stdout to ffmpeg
// with -f rawvideo -pix_fmt rgba -s 1920x1080 -r 24 -i - -c:v libx264 -pix_fmt yuv420p.
const {createCanvas,Path2D}=require("@napi-rs/canvas");
const scene=require("../site/scenes/estuary.js");
const {passageTones,riverToneAt}=require("../site/scenes/tones.js");
const draw=scene(createCanvas,Path2D);
const fps=24, frames=scene.duration*fps;
const [start=0,end=frames]=process.argv.slice(2).map(Number);
const canvas=createCanvas(1920,1080);
const ctx=canvas.getContext("2d");

async function render() {
  for(let i=start;i<end;i++) {
    const time=i/fps;
    draw(ctx,i/frames,time,0,0,1920,1080);
    // Leave the live website typography to the DOM. The film has its own colophon.
    const chapter=time<8?0:time<23?1:time<29?2:3;
    const [from,to]=[[0,6.2],[8,13],[23,28.5],[30.5,50.6]][chapter];
    const alpha=Math.max(0,Math.min(1,time-from,to-time));
    ctx.save();
    ctx.globalAlpha=alpha;
    ctx.textAlign="center";ctx.textBaseline="middle";
    if(time>50.6){
      ctx.globalAlpha=Math.min(1,(time-50.6)/3);
      ctx.fillStyle="#203f3c";ctx.font='bold 158px "Songti TC"';
      ctx.fillText("瑞 安 話",960,260+28*(1-ctx.globalAlpha));
      ctx.font='34px "Songti TC"';ctx.fillText("sseu⁷          e¹          hhu⁷",960,407);
    } else if(chapter===3){
      ctx.fillStyle="#203f3c";ctx.font='bold 96px "Songti TC"';
      const {tone}=riverToneAt(time);
      ctx.fillText(tone.glyph,960,198);
      ctx.font='38px "Songti TC"';ctx.fillText(tone.label+"   ·   "+tone.zh+" "+tone.pitch,960,302);
      for(const [i,item] of passageTones.entries()) {
        const x=960+(i-3.5)*98;
        ctx.fillStyle=item===tone?"#ab3727":"#597771";
        ctx.font='42px "Songti TC"';
        ctx.fillText(item.glyph,x,908);
        if(item===tone)ctx.fillRect(x-20,950,40,3);
      }
    } else {
      ctx.scale(1.55,1.55);
      ctx.translate(149,chapter ? 72 : 226);
      if(chapter){
        const wash=ctx.createRadialGradient(-14,80,76,-14,80,189);
        wash.addColorStop(0,"#f9f8f2f5");wash.addColorStop(1,"#f9f8f200");
        ctx.fillStyle=wash;ctx.fillRect(-220,-120,440,400);
      }
      ctx.fillStyle="#203f3c";ctx.font='bold 48px "Songti TC"';
      const words=["江上行舟","塘河人家","兩岸燈火"][chapter];
      [...words].forEach((glyph,n)=>ctx.fillText(glyph,0,n*58));
      ctx.font='20px "Songti TC"';
      [..."瑞安映像"].forEach((glyph,n)=>ctx.fillText(glyph,-52,2+n*26));
      ctx.fillStyle="#ac3829";ctx.fillRect(-65,103,26,28);
      ctx.fillStyle="#f9f8f2";ctx.fillText("瑞",-52,117);
    }
    ctx.restore();
    if (!process.stdout.write(canvas.data())) {
      await new Promise(resolve=>process.stdout.once("drain",resolve));
    }
  }
}
render();
