// Scene position follows native scroll. Local movement keeps its own clock so a
// stationary reader can still watch the boatman, birds and ripples.
const {renderDay, pauseDay} = (() => {
  const canvas = $("day-film"), ctx = canvas.getContext("2d", {alpha:false});
  const compact = matchMedia("(pointer: coarse), (max-width: 740px)").matches;
  function makeCanvas(width,height) {
    const sheet = document.createElement("canvas");
    sheet.width = width;
    sheet.height = height;
    return sheet;
  }
  const screen = canvas.parentElement, info = screen.querySelector(".day-info");
  const controls = screen.querySelector(".day-controls"), toggle = $("day-toggle");
  const moments = [...info.querySelectorAll(".moment")], takes = [...controls.querySelectorAll(".take")];
  const player = $("ink-player"), video = player.querySelector("video");
  const duration = createEstuary.duration, starts = moments.map(el => Number(el.dataset.time)/duration);
  let position = 0, seconds = 0, prev = 0, frame = 0, visible = true, moving = false;
  const strip=$("tone-strip"), examples=[...strip.querySelectorAll("button")];
  let selected=-1, voiceProgress=null, inTones=false;
  const sound=$("river-sound"), recorder=$("recorder");
  let enabled=null, cue=null, pending=0, spoken=null;
  function clearCue(){
    clearTimeout(pending);
    pending=0;
    if(spoken)riverVoice.stop();
    cue=spoken=voiceProgress=null;
  }
  function pronounce(tone,trace){
    spoken=tone;
    riverVoice.play(tone,p=>{
      if(trace){voiceProgress=p;refresh();}
    });
  }
  function cueAt(time){
    if(time>=3.45 && time<6.55)return riverVoice.boat;
    if(time>=8.45 && time<11.8)return riverTones[4];
    if(time>=23.5 && time<28.65)return riverTones[0];
    if(time>=29.75 && time<49.6)return riverToneAt(time).tone;
    return null;
  }
  function syncSound(){
    const time=drawn*duration;
    const active=visible && !document.hidden && !player.open && !recorder.open && linked && phase===0;
    const tone=active ? cueAt(time) : null;
    riverVoice.water(enabled && active && time<55 ? (time>=29 && time<50 ? .48 : .85) : 0,seconds);
    if(tone===cue || (!enabled && !cue))return;
    clearCue();
    if(!enabled || !tone)return;
    cue=tone;
    // Let a flick pass intermediate words. Only the glyph still on screen
    // may speak once the recording is ready, even on a slow connection.
    const timer=setTimeout(async()=>{
      await riverVoice.loadVoices();
      if(pending===timer && cue===tone && riverVoice.has(tone))pronounce(tone,time>=29);
    },85);
    pending=timer;
  }
  let attempt=0, swipe=null;
  const retry=$("sound-retry");
  async function setSound(on,early=false){
    const id=++attempt;
    retry.hidden=true;
    if(on){
      // Call resume synchronously in the gesture, but only show "on" and
      // start the river mix once the audio clock is actually running.
      try{await riverVoice.unlock();}
      catch{
        if(id===attempt && !early)blocked();
        return;
      }
      if(id!==attempt)return;
    }else clearCue();
    enabled=on;
    stage.classList.remove("swipe-sound");
    sound.setAttribute("aria-pressed",on);
    riverVoice.update();
    syncSound();
    refresh();
  }
  function blocked(){
    setSound(false);
    retry.hidden=false;
  }
  window.addEventListener("river-audio-blocked",blocked);
  $("sound-again").onclick=()=>setSound(true);
  $("sound-dismiss").onclick=()=>setSound(false);
  sound.onclick=()=>setSound(!enabled);

  // Only a single-finger forward swipe on the film opts in. A scroll event
  // may be history restoration, an anchor jump or the film's own playback.
  const stage=screen.parentElement;
  function canStart(){
    return enabled===null && linked && visible && !document.hidden && !player.open &&
      !recorder.open && phase===0 && position<55/duration;
  }
  function forward(touch){
    const dy=swipe.y-touch.clientY;
    return dy>=12 && dy>Math.abs(swipe.x-touch.clientX);
  }
  if(compact && navigator.maxTouchPoints>0){
    stage.classList.add("swipe-sound");
    const passive={passive:true};
    stage.addEventListener("touchstart",event=>{
      swipe=null;
      if(!event.isTrusted || event.touches.length!==1 || !canStart())return;
      const touch=event.touches[0];
      swipe={x:touch.clientX,y:touch.clientY,started:false};
    },passive);
    stage.addEventListener("touchmove",event=>{
      if(event.touches.length!==1){swipe=null;return;}
      if(!swipe || swipe.started || !canStart() || !forward(event.touches[0]))return;
      swipe.started=true;
      setSound(true,true);
    },passive);
    stage.addEventListener("touchend",event=>{
      // Some browsers grant activation only at touchend. Retry in that
      // event even if the earlier promise is still pending.
      if(swipe && canStart() && (swipe.started || forward(event.changedTouches[0])))setSound(true);
      swipe=null;
    },passive);
    stage.addEventListener("touchcancel",()=>{
      if(swipe?.started && enabled===null)attempt++;
      swipe=null;
    },passive);
    stage.querySelector(".cue").addEventListener("click",event=>{
      if(event.isTrusted && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && canStart())setSound(true);
    });
  }
  new MutationObserver(syncSound).observe(recorder,{attributes:true,attributeFilter:["open"]});
  function showTone(time) {
    const {tone,index}=riverToneAt(time);
    const inPassage=time>=30 && time<49.6;
    if(inPassage && (selected!==index || !inTones))matchReading(tone.glyph);
    inTones=inPassage;
    if(selected===index)return;
    selected=index;
    const numeral="一二三四五六七八"[tone.number-1];
    $("tone-name").innerHTML='<span class="zh">第'+numeral+'調 · '+tone.zh+'</span><span class="en">Tone '+tone.number+' · '+tone.en+'</span> '+tone.pitch;
    $("tone-glyph").textContent=tone.glyph;
    $("tone-reading").textContent=tone.label;
    examples.forEach((button,i)=>button.setAttribute("aria-pressed",i===index));
    riverVoice.update();
  }
  examples.forEach((button,i)=>{
    button.onclick=()=>{
      pauseDay();
      const tone=passageTones[i];
      // Hold the finished contour while the audio clock moves its marker.
      drawn=position=(35.55+i*2)/duration;
      speed=0;
      go(position);
      showTone(position*duration);
      clearCue();
      cue=tone;
      pronounce(tone,true);
    };
  });
  $("replay-tone").onclick=()=>examples[selected]?.click();
  let drawn = -1, openingSpace = 1, speed = 0;
  const intro = document.querySelector(".intro");
  let x = 0, y = 0, aimX = 0, aimY = 0, playback = 0, expected = 0, returnTo = 0;

  // Changing either canvas dimension clears its pixels. Record the desired
  // dimensions here and commit them only in the frame that repaints the scene.
  let width=0, height=0, dirty=true;
  let phase=0, linked=null, lastOverlay=-1, lastPhase=-1;
  let worker, draw, busy=false;
  function fallback() {
    worker?.terminate();
    worker=null;
    busy=false;
    dirty=true;
    refresh();
  }
  function sizeCanvas(){
    if(canvas.width!==width)canvas.width=width;
    if(canvas.height!==height)canvas.height=height;
  }
  if(compact && window.Worker && window.OffscreenCanvas && OffscreenCanvas.prototype.transferToImageBitmap){
    try {
      worker=new Worker("scenes/river-worker.js?v=oars");
      worker.onerror=fallback;
      worker.onmessageerror=fallback;
      worker.onmessage=({data:bitmap})=>{
        busy=false;
        if(bitmap.width===width && bitmap.height===height && phase<2/3){
          sizeCanvas();
          ctx.drawImage(bitmap,0,0);
        }
        bitmap.close();
        if(dirty || moving || phase!==lastPhase || position!==lastOverlay)refresh();
      };
    } catch { fallback(); }
  }
  function resizeFilm() {
    const w=screen.clientWidth, h=screen.clientHeight;
    if(!w || !h) return;
    const scale=compact ? Math.min(devicePixelRatio,1.25,Math.sqrt(800000/(w*h)))
                        : Math.min(devicePixelRatio,2,2200/Math.max(w,h));
    const nextW=Math.round(w*scale), nextH=Math.round(h*scale);
    const space=1-(intro.offsetTop+intro.offsetHeight)/h;
    if(width===nextW && height===nextH && openingSpace===space)return;
    width=nextW;
    height=nextH;
    openingSpace=space;
    dirty=true;
    refresh();
  }
  if ("ResizeObserver" in window) {
    const sizes=new ResizeObserver(resizeFilm);
    sizes.observe(screen);
    sizes.observe(intro);
  }
  else window.addEventListener("resize",resizeFilm);
  resizeFilm();

  function animate(now) {
    frame = 0;
    if (!visible || document.hidden || player.open) {prev=0;return;}
    if (!width || !height) return;
    // One outstanding frame at most. While it is being painted scroll events
    // only update the target, so an old queue cannot trail a fast swipe.
    if(busy)return;
    const trackingVoice=voiceProgress!==null && voiceProgress<1;
    if (dirty || trackingVoice || !prev || now-prev >= 1000/32 || position !== drawn || !moving) {
      const dt = prev ? Math.min(.08,(now-prev)/1000) : 0;
      if (moving) seconds += dt;
      prev = now;
      x += (aimX-x)*.18;
      y += (aimY-y)*.18;
      // Ease wheel steps without intercepting native scrolling. Anchor jumps,
      // reduced motion and the end of the film must land on the exact frame.
      const delta = position-drawn;
      if (drawn>=0 && moving && !playback && Math.abs(delta)<.21 && Math.abs(delta)>.0001) {
        // Critically damped follow. Preserve the velocity across wheel events
        // to avoid a fresh burst of speed on every tick of a mouse wheel.
        const rate=compact ? 28 : 22, decay=Math.exp(-rate*dt);
        const slope=speed-rate*delta;
        drawn=position+(-delta+slope*dt)*decay;
        speed=(speed-rate*slope*dt)*decay;
      } else {
        drawn=position;
        speed=0;
      }
      if (drawn!==lastOverlay || phase!==lastPhase || dirty) {
        showTone(drawn*duration);
        paintOverlay(drawn,phase,linked);
        lastOverlay=drawn;
        lastPhase=phase;
      }
      syncSound();
      if (phase<2/3) {
        const args=[drawn,seconds,x,y,width,height,openingSpace,voiceProgress];
        if(worker){
          busy=true;
          worker.postMessage(args);
        }else{
          draw??=createEstuary(makeCanvas,Path2D,compact);
          sizeCanvas();
          draw(ctx,...args);
        }
      }
      dirty=false;
    }
    if (moving) frame = requestAnimationFrame(animate);
  }
  function refresh() {
    // journey.js supplies the first position after its helpers are loaded.
    if (linked!==null && !frame) frame = requestAnimationFrame(animate);
  }
  function pauseDay() {
    cancelAnimationFrame(playback);
    playback = 0;
    toggle.classList.remove("playing");
  }
  function go(p) {
    const {start,film} = measureJourney();
    window.scrollTo({top:start + p*film,behavior:"instant"});
    expected = scrollY;
  }
  function play() {
    if(enabled!==false || !retry.hidden)setSound(true);
    const from = position >= .995 ? 4.4/duration : position;
    const began = performance.now();
    expected = scrollY;
    function advance(now) {
      if (Math.abs(scrollY-expected)>1) return pauseDay();
      const p = Math.min(1,from+(now-began)/(duration*1000));
      go(p);
      if (p < 1) playback = requestAnimationFrame(advance);
      else pauseDay();
    }
    toggle.classList.add("playing");
    playback = requestAnimationFrame(advance);
  }
  // Keep play() in the original click stack. A WebView can decline the
  // first request or start muted, in which case offer a second direct tap.
  const resume=$("ink-resume"), track=$("ink-track"), listen=$("ink-audio");
  function videoState(){
    resume.hidden=!player.open || !(video.paused || video.muted || video.error);
  }
  function stopTrack(){
    track.pause();
    track.hidden=true;
    listen.hidden=false;
  }
  function playFilm(){
    stopTrack();
    riverVoice.session();
    video.defaultMuted=false;
    video.muted=false;
    if(video.error)video.load();
    video.play().catch(()=>{if(player.open)resume.hidden=false;});
  }
  for(const type of ["playing","pause","volumechange","error"])video.addEventListener(type,videoState);
  resume.onclick=playFilm;
  video.addEventListener("play",stopTrack);
  function listenOnly(){
    riverVoice.session();
    video.pause();
    track.hidden=false;
    listen.hidden=true;
    resume.hidden=false;
    track.muted=false;
    track.currentTime=0;
    track.play().catch(()=>track.focus()); // Native controls remain available.
  }
  listen.onclick=listenOnly;
  $("sound-track").onclick=()=>{
    pauseDay();
    player.showModal();
    syncSound();
    listenOnly();
  };
  function watch() {
    pauseDay();
    player.showModal();
    syncSound();
    video.currentTime=0;
    resume.hidden=false;
    playFilm();
  }
  $("close-ink").onclick = () => player.close();
  player.addEventListener("close", () => {
    video.pause();
    stopTrack();
    syncSound();
    refresh();
  });
  $("day-expand").onclick = watch;
  toggle.onclick = () => playback ? pauseDay() : play();
  takes.forEach((take,i) => {
    take.onclick = () => {
      pauseDay();
      go([5,10,25.5,33][i]/duration);
    };
  });
  info.querySelectorAll("[data-sample]").forEach(button => {
    button.onclick = () => {
      pauseDay();
      returnTo = position;
      practice(button.dataset.sample,button.dataset.glyph);
      $("return-scene").hidden = true;
      $("back-to-film").hidden = false;
      document.querySelector(".demo").scrollIntoView({block:"center"});
    };
  });
  $("back-to-film").onclick = () => {
    go(returnTo);
    requestAnimationFrame(()=>toggle.focus({preventScroll:true}));
  };
  document.querySelector('nav a[href="#day"]').addEventListener("click",event=>{
    if (compact || !$("top").classList.contains("rolling")) {
      event.preventDefault();
      watch();
    }
  });
  for (const type of ["wheel","touchstart","pointerdown","keydown","hashchange"]) {
    window.addEventListener(type,event=>{
      if (playback && !event.composedPath().includes(sound) && (!event.composedPath().includes(toggle) || type==="wheel")) pauseDay();
    },{passive:true});
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry])=>{
      visible = entry.isIntersecting;
      syncSound();
      if (visible) refresh();
      else pauseDay();
    }).observe(screen);
  }
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden){swipe=null;attempt++;}
    syncSound();
    if (document.hidden) pauseDay();
    else {
      if(enabled && !player.open && !recorder.open)setSound(true);
      refresh();
    }
  });

  window.addEventListener("pagehide",()=>{clearCue();riverVoice.water(0);});
  function renderDay(p,nextPhase,mx,my,nextLinked) {
    if(linked!==nextLinked)dirty=true;
    linked=nextLinked;
    phase=nextPhase;
    position = p;
    aimX = mx;
    aimY = my;
    moving = linked && phase < 2/3;
    if (!moving) { x=0; y=0; if(playback)pauseDay(); }
    if(!moving && !dirty && lastPhase===phase && lastOverlay===position)return;
    refresh();
  }
  function paintOverlay(p,phase,linked) {
    const time = p*duration;
    const show = ramp((time-2.88)/1.44)*(1-ramp(phase/.27));
    const cut = Math.min(...starts.slice(1).map(start=>Math.abs(p-start)*duration));
    const passage = ramp((time-10.5)/1.55)*(1-ramp((time-22)/1.8));
    const wordsVisible=1-ramp((time-49.6)/1.2);
    const caption = wordsVisible*show*ramp(cut/1.25)*(1-passage)*(time<8?1-ramp((time-5.42)/1.34):1);
    screen.classList.toggle("opening",time<2.9);
    screen.classList.toggle("canal",p>=starts[1]);
    screen.classList.toggle("tone-ending",p>=starts[3]);
    nav.classList.toggle("immersed",linked && time>7.8 && phase<.22);
    screen.style.setProperty("--river",ramp((time-5.76)/3.24)*show);
    canvas.style.opacity = 1 - ramp(phase*1.5);
    const reveal=wordsVisible*show*ramp((time-30.6)/1.65);
    strip.style.opacity=reveal;
    strip.inert=reveal<.1;
    info.inert = caption < .05;
    controls.inert = show < .05;
    info.style.opacity = caption;
    info.style.translate = "0 " + (1-caption)*18 + "px";
    controls.style.opacity = show;
    moments.forEach((moment,i)=>{
      const end=starts[i+1]??1;
      const active=p>=starts[i] && (p<end || end===1);
      moment.hidden=!active;
      if (active !== takes[i].hasAttribute("aria-current")) {
        if (active) takes[i].setAttribute("aria-current","step");
        else takes[i].removeAttribute("aria-current");
      }
      takes[i].style.setProperty("--fill",Math.min(1,Math.max(0,(p-starts[i])/(end-starts[i]))));
    });
  }
  return {renderDay,pauseDay};
})();
