// Keep the reading position and the typing buffer when closing overlays.
function setMenu(open) {
  nav.classList.toggle("open", open);
  $("menu").setAttribute("aria-expanded", open);
}
$("menu").onclick = () => setMenu(!nav.classList.contains("open"));
document.addEventListener("click", e => {
  if (!e.target.closest("#menu")) setMenu(false);
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && nav.classList.contains("open")) {
    setMenu(false);
    $("menu").focus();
  }
});
nav.addEventListener("focusout", e => {
  if (e.relatedTarget && !nav.contains(e.relatedTarget)) setMenu(false);
});

const film = $("film"), player = film.querySelector("video");
document.querySelector(".watch").onclick = () => {
  film.showModal();
  player.play().catch(() => { /* native controls remain available */ });
};
$("close-film").onclick = () => film.close();
film.addEventListener("close", () => player.pause());
film.addEventListener("click", e => {
  if (e.target === film && !film.matches(":hover")) film.close();
});

// A reading from the river scene links all three reference tables. Reuse the
// same pitch samples as the charts so the sun traces the selected tone.
const {paintPitch, matchReading} = (() => {
  const choices = [...document.querySelectorAll(".choices [aria-controls]")];
  const words = [...document.querySelectorAll("#spelling-words button")];
  const ridge = $("pitch-hills"), path = $("pitch-path"), sun = $("pitch-sun");
  const caption = document.querySelector(".pitch-caption");
  const scheme = $("scheme"), practiceButton = $("try-reading");
  let word, samples, last = -1;
  const hills = [];
  for (let layer=0;layer<2;layer++) {
    for(let row=0;row<39;row++){
      const f=row/39;
      let d="M0 198";
      for(let x=0;x<=480;x+=3){
        const u=x+36*f;
        const peak=(center,spread)=>Math.exp(-(((u-center)/spread)**2));
        const height=layer ? 84*peak(423,63)+38*peak(326,50) : 85*peak(168,70)+50*peak(72,39)+57*peak(300,76);
        const h=height*(1-f)*(1+.075*Math.sin(u/9)+.035*Math.cos(u/3.4)+.022*Math.sin(u*1.3));
        d+="L"+x+" "+(198-h*Math.sin(Math.PI*x/480)**.48).toFixed(1);
      }
      hills.push('<path d="'+d+'" stroke="'+(layer?"#315955":"#74958d")+'" stroke-width=".65" fill="'+(row?"none":"#f9f8f2")+'"/>');
    }
  }
  ridge.innerHTML=hills.join("");
  function paint() {
    const rect=scheme.getBoundingClientRect();
    if(rect.top>innerHeight || rect.bottom<0)return;
    const p=motion.matches ? ramp((innerHeight-rect.top)/(innerHeight*.83)) : 1;
    if(last===p)return;
    last=p;
    ridge.setAttribute("transform","translate(0 "+(1-p)*18+")");
    trace(p);
  }
  function trace(p){
    const k=p*(samples.length-1), i=Math.min(samples.length-2,Math.floor(k));
    sun.setAttribute("cx",60+p*360);
    sun.setAttribute("cy",samples[i]+(samples[i+1]-samples[i])*(k-i));
    path.style.strokeDashoffset=1-p;
  }
  function select(example) {
    word=example;
    words.forEach(item=>item.setAttribute("aria-pressed",item===word));
    riverVoice.update();
    const {initial,final,tone}=word.dataset;
    const {zh,en,pitch:values}=riverTones[tone-1];
    const pieces=[initial,final,tone];
    const indices=[INITIALS.findIndex(row=>row[0]===initial),FINALS.findIndex(row=>row[0]===final),tone-1];
    choices.forEach((button,i)=>{
      button.querySelector("code").textContent=pieces[i];
      const table=$(button.getAttribute("aria-controls"));
      [...table.children].forEach((cell,j)=>cell.classList.toggle("echo",j===indices[i]));
    });
    practiceButton.querySelector("b").textContent=word.textContent;
    caption.innerHTML='<b>'+word.textContent+'</b> <code>'+pieces.join("")+'</code> · <span class="zh">'+zh+'</span><span class="en">'+en+'</span> '+values;
    samples=[...values].map(n=>24+23*(5-n));
    path.setAttribute("d",samples.map((y,i)=>(i?"L":"M")+(60+360*i/(samples.length-1))+" "+y).join(""));
    last=-1;
    paint();
  }
  choices.forEach(button=>button.onclick=()=>{
    choices.forEach(item=>{
      item.setAttribute("aria-pressed",item===button);
      $(item.getAttribute("aria-controls")).hidden=item!==button;
    });
    $("tone-help").hidden=$("tones").hidden;
    $("initial-help").hidden=$("initials").hidden;
    $("final-help").hidden=$("finals").hidden;
    schedulePaint();
  });
  words.forEach(item=>item.onclick=()=>{
    select(item);
    riverVoice.play(riverTones[item.dataset.tone-1],trace);
  });
  $("scene-tone").onclick=()=>{
    pauseDay();
    matchReading($("tone-glyph").textContent);
    choices.find(item=>item.getAttribute("aria-controls")==="tones").click();
    scheme.scrollIntoView();
    word.focus({preventScroll:true});
  };
  practiceButton.onclick=()=>{
    practice(word.dataset.initial+word.dataset.final,word.textContent);
    $("back-to-spelling").hidden=false;
    document.querySelector(".demo").scrollIntoView({block:"center"});
  };
  $("back-to-spelling").onclick=()=>{
    scheme.scrollIntoView();
    practiceButton.focus({preventScroll:true});
  };
  select(words[0]);
  function matchReading(glyph) {
    const example=words.find(item=>item.textContent===glyph);
    if(example && word!==example)select(example);
  }
  return {paintPitch:paint,matchReading};
})();
document.querySelectorAll(".examples [data-sample], .tone[data-sample]").forEach(button => button.onclick = () => {
  practice(button.dataset.sample, button.dataset.glyph || button.firstChild.textContent);
  if(button.classList.contains("tone")) $("back-to-spelling").hidden=false;
  document.querySelector(".demo").scrollIntoView({block:"center"});
});

let resetNotice;
$("copy").onclick = async () => {
  const en = root.lang === "en";
  let message = en ? "Choose a character first" : "請先選字";
  if (out.textContent) {
    try {
      await navigator.clipboard.writeText(out.textContent);
      message = en ? "Copied" : "已複製";
    } catch {
      window.getSelection().selectAllChildren(out);
      message = en ? "Copy the selected text manually" : "請手動複製已選文字";
    }
  }
  $("notice").textContent = message;
  $("notice").hidden = false;
  $("shortcuts").hidden = true;
  clearTimeout(resetNotice);
  resetNotice = setTimeout(() => {
    $("notice").hidden = true;
    $("shortcuts").hidden = false;
  }, 2200);
};
