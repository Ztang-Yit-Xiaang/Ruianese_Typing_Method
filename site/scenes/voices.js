// One source and one clock for the ink scene, spelling chart and recorder.
// A take stays on this origin until its owner explicitly exports it.
const riverVoice = (() => {
  const dialog=$("recorder"), record=$("record-take"), preview=$("listen-take");
  const file=$("take-file"), save=$("save-take"), notice=$("take-notice");
  // 船 accompanies the opening scene but is not a ninth tone.
  const boat={...riverTones[4],glyph:"船",reading:"yu5",label:"yu⁵",initial:"y",final:"u"};
  const words=[...riverTones,boat];
  const extra=document.createElement("button");
  extra.textContent=boat.glyph;
  extra.setAttribute("aria-label","船 yu⁵");
  $("take-words").append(extra);
  const pickers=[...dialog.querySelectorAll(".river-words button")];
  const local={}, shared={}, key=tone=>"ruian.take."+tone.reading;
  const tr=(zh,en)=>root.lang==="en"?en:zh;
  const get=tone=>local[tone.reading] || shared[tone.reading];
  let context,source,frame,serial=0,recorder,timer,request=0;
  let current=riverTones[0],draft=null,busy=false;
  function update(){
    const count=words.filter(tone=>local[tone.reading]).length;
    $("voice-count").textContent=count+" / "+words.length;
    $("export-takes").disabled=!count;
    for(const button of document.querySelectorAll(".river-words button")){
      const tone=button===extra ? boat : riverTones[button.dataset.tone-1];
      button.classList.toggle("recorded",!!get(tone));
    }
    pickers.forEach((button,i)=>{
      button.setAttribute("aria-pressed",words[i]===current);
      button.disabled=busy;
    });
    $("take-word").textContent=current.glyph;
    $("take-code").textContent=current.label+" · "+tr(current.zh,current.en)+" "+current.pitch;
    preview.disabled=busy || !(draft || get(current));
    save.disabled=busy || !draft;
    file.disabled=busy;
    record.disabled=busy && !recorder;
    record.textContent=recorder?tr("停止錄音","Stop"):tr("開始錄音","Record");
    record.classList.toggle("live",!!recorder);
    $("remove-take").disabled=busy || !local[current.reading];
    for(const id of ["spelling-words","tone-strip"]){
      const selected=$(id).querySelector('[aria-pressed="true"]');
      const tone=riverTones[(selected?.dataset.tone||1)-1];
      const status=$(id+"-status");
      const auto=id==="tone-strip" && $("river-sound").getAttribute("aria-pressed")==="true";
      const hint=auto?tr("點字重聽","Tap to replay"):tr("點字聽發音","Tap to listen");
      status.textContent=get(tone)?hint:tr("待錄音","Not recorded");
    }
  }
  for(const tone of words){
    try{
      local[tone.reading]=localStorage.getItem(key(tone));
      // Preserve takes saved before 橋 was corrected to jjyu5.
      if(tone.glyph==="橋" && !local[tone.reading]){
        local[tone.reading]=localStorage.getItem("ruian.take.jjia5");
      }
    }catch{}
  }
  let loadingVoices;
  function loadVoices(){
    return loadingVoices??=fetch("scenes/voices.json?v=boat-yu5").then(r=>r.json()).then(data=>{
      for(const tone of words){
        const value=data[tone.reading];
        if(typeof value==="string" && value.startsWith("data:audio/wav;base64,")) shared[tone.reading]=value;
      }
      update();
    }).catch(()=>{loadingVoices=null;});
  }
  loadVoices();

  // Request media output only after a playback action. Leave routing to
  // the system on older browsers and while using the microphone.
  function session(type="playback"){
    try{
      if(navigator.audioSession && navigator.audioSession.type!==type)navigator.audioSession.type=type;
    }catch{} // Some embedded browsers expose a read-only session.
  }
  const native=new Audio();
  native.preload="none";
  function stop(){
    serial++;
    cancelAnimationFrame(frame);
    native.onended=null;
    native.pause();
    if(source){source.stop();source=null;}
    mix();
  }
  function clock(){
    if(!context || context.state==="closed")context=new (window.AudioContext || window.webkitAudioContext)();
    return context;
  }
  // The river has its own gain and loop. Stopping a syllable must never
  // restart the water, and a late network response must respect mute.
  let loop, loading, waterBuffer, volume, level=0;
  function mix(){
    if(!volume)return;
    volume.gain.setTargetAtTime(level*(source ? .26 : 1)*1.75,context.currentTime,!level || source ? .025 : .13);
  }
  async function water(next,seconds){
    if(next===level)return;
    level=next;
    mix();
    if(!level){
      if(loop){
        loop.stop(context.currentTime+.14);
        loop=null;
        volume=null;
      }
      return;
    }
    if(loop || loading)return;
    try{
      const audio=clock();
      loading=true;
      if(!waterBuffer){
        const data=await fetch("scenes/oars.mp3?v=oars");
        waterBuffer=await audio.decodeAudioData(await data.arrayBuffer());
      }
      if(!level)return;
      loop=audio.createBufferSource();
      loop.buffer=waterBuffer;
      loop.loop=true;
      volume=audio.createGain();
      volume.gain.value=0;
      loop.connect(volume).connect(audio.destination);
      loop.start(0,seconds%waterBuffer.duration);
      mix();
    }catch{loop=null;} // A missing ambience track should not silence speech.
    finally{loading=false;}
  }
  const clips=new Map();
  // The recorder writes a 44-byte WAV header followed by mono PCM16.
  // Apply the film's soft limiter to a playback copy, never the saved take.
  function clipFor(tone,data){
    const cached=clips.get(tone);
    if(cached?.data===data)return cached;
    const bytes=Uint8Array.from(atob(data.split(",")[1]),ch=>ch.charCodeAt(0));
    const header=new DataView(bytes.buffer);
    if(header.getUint32(36)===0x64617461 && header.getUint16(34,true)===16){
      const pcm=new Int16Array(bytes.buffer,44);
      let power=0;
      for(const sample of pcm)power+=sample*sample;
      const gain=Math.min(16/32768,.20/Math.sqrt(power/pcm.length));
      for(let i=0;i<pcm.length;i++)pcm[i]=28835*Math.tanh(pcm[i]*gain);
    }
    const clip={data,bytes};
    clips.set(tone,clip);
    return clip;
  }
  async function unlock(){
    session();
    const audio=clock();
    if(audio.state==="running")return;
    let timer;
    try{
      // A denied resume can stay pending in a web view. Offer another
      // explicit tap instead of displaying a permanently enabled switch.
      await Promise.race([audio.resume(),new Promise((_,reject)=>{timer=setTimeout(reject,2200);})]);
      if(audio.state!=="running")throw Error("Audio interrupted");
    }finally{clearTimeout(timer);}
  }
  async function play(tone,draw,data=get(tone)){
    stop();
    const id=serial;
    const move=p=>draw(motion.matches?p:1);
    move(0);
    try{
      // Taps on a phone use the native media player when no river mix is
      // running. Start playback within the tap, before any asynchronous work.
      const direct=!level && ((data && navigator.maxTouchPoints>0) || !window.AudioContext);
      const resume=direct ? null : unlock();
      if(!data){
        await Promise.all([resume,loadVoices()]);
        if(id!==serial)return;
        data=get(tone);
        if(!data)throw Error("Missing take");
      }
      if(!direct)await resume;
      if(id!==serial)return;
      const clip=clipFor(tone,data);
      let progress;
      if(direct){
        session();
        native.src=wavURL(clip.bytes);
        native.muted=false;
        native.onended=()=>{if(id===serial){cancelAnimationFrame(frame);move(1);}};
        await native.play();
        if(id!==serial)return;
        progress=()=>native.duration ? native.currentTime/native.duration : 0;
      }else{
        const audio=clock();
        clip.buffer??=await audio.decodeAudioData(clip.bytes.slice().buffer);
        if(id!==serial)return;
        source=audio.createBufferSource();
        source.buffer=clip.buffer;
        source.connect(audio.destination);
        mix();
        const start=audio.currentTime;
        source.start(start);
        progress=()=>(audio.currentTime-start)/clip.buffer.duration;
      }
      function tick(){
        if(id!==serial)return;
        const p=Math.min(1,Math.max(0,progress()));
        move(p);
        if(p<1)frame=requestAnimationFrame(tick);
        else {source=null;mix();}
      }
      tick();
    }catch{
      if(id!==serial)return;
      stop();
      move(1);
      const msg=tr("請再點一次播放","Tap again to play");
      if(dialog.open)notice.textContent=msg;
      else for(const el of document.querySelectorAll(".voice-status"))el.textContent=msg;
      if(level)window.dispatchEvent(new Event("river-audio-blocked"));
    }
  }

  // Standardize short takes as mono PCM. Keep a little air on either side
  // of the syllable, without making the cursor travel through long pauses.
  async function trim(blob){
    if(!blob.size || blob.size>12000000)throw Error();
    const rate=16000;
    const audio=await new OfflineAudioContext(1,1,rate).decodeAudioData(await blob.arrayBuffer());
    const samples=audio.getChannelData(0);
    let peak=0;
    for(const x of samples)peak=Math.max(peak,Math.abs(x));
    if(peak<.004)throw Error();
    const gate=Math.max(.002,peak*.025);
    let start=0,end=samples.length;
    while(Math.abs(samples[start])<gate)start++;
    while(Math.abs(samples[end-1])<gate)end--;
    start=Math.max(0,start-.055*rate);end=Math.min(samples.length,end+.085*rate);
    const n=end-start;
    if(n<.09*rate || n>5*rate)throw Error();
    const bytes=new Uint8Array(44+n*2), view=new DataView(bytes.buffer);
    const text=(i,s)=>bytes.set(new TextEncoder().encode(s),i);
    const short=(i,x)=>view.setUint16(i,x,true),long=(i,x)=>view.setUint32(i,x,true);
    text(0,"RIFF");long(4,36+n*2);text(8,"WAVEfmt ");long(16,16);
    short(20,1);short(22,1);long(24,rate);long(28,rate*2);short(32,2);short(34,16);
    text(36,"data");long(40,n*2);
    for(let i=0;i<n;i++)view.setInt16(44+i*2,Math.min(1,Math.max(-1,samples[start+i]))*32767,true);
    return wavURL(bytes);
  }
  function wavURL(bytes){
    let s="";
    for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return "data:audio/wav;base64,"+btoa(s);
  }
  async function prepare(blob,id){
    busy=true;update();
    try{
      const result=await trim(blob);
      if(id!==request)return;
      draft=result;
      notice.textContent=tr("請先試聽，再儲存這個字。","Listen before saving this take.");
    }catch{
      if(id===request)notice.textContent=tr("請錄一個清楚的單字，時長五秒內。","Use a clear recording of one word, up to five seconds.");
    }finally{
      if(id===request){busy=false;update();}
    }
  }
  function endCapture(){
    clearTimeout(timer);
    if(!recorder)return;
    if(recorder.state!=="inactive")recorder.stop();
    recorder.stream.getTracks().forEach(track=>track.stop());
    recorder=null;
  }
  record.onclick=async()=>{
    if(recorder){endCapture();update();return;}
    stop();
    const id=++request;
    busy=true;update();
    let stream;
    session("auto");
    try{
      notice.textContent=tr("等待麥克風權限…","Waiting for microphone access…");
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(id!==request){stream.getTracks().forEach(track=>track.stop());return;}
      const parts=[],capture=new MediaRecorder(stream);
      capture.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
      capture.onstop=()=>{
        if(id!==request)return;
        endCapture();
        prepare(new Blob(parts,{type:capture.mimeType}),id);
      };
      capture.start();
      recorder=capture;
      timer=setTimeout(endCapture,5000);
      notice.textContent=tr("錄音中，讀完後按停止。","Recording. Press Stop when done.");
      update();
    }catch{
      stream?.getTracks().forEach(track=>track.stop());
      if(id!==request)return;
      busy=false;update();
      notice.textContent=tr("無法使用麥克風，請檢查權限或匯入音檔。","Check microphone access or import an audio file.");
    }
  };
  file.onchange=()=>{
    const blob=file.files[0];file.value="";
    if(blob){stop();prepare(blob,++request);}
  };
  function select(tone){
    stop();current=tone;draft=null;update();
    notice.textContent=get(current)?tr("已有錄音，可試聽或重錄。","Listen or record a replacement."):tr("用瑞安話讀這個字一次。","Say the character once in Ruianese.");
    $("take-curve").innerHTML=contour(tone.pitch);
  }
  pickers.forEach((button,i)=>button.onclick=()=>select(words[i]));
  preview.onclick=()=>{
    const dot=$("take-curve").querySelector("circle");
    play(current,p=>{
      dot.setAttribute("cx",12+176*p);
      dot.setAttribute("cy",4+(5-pitchAt(current.pitch,p))*9.5);
    },draft||get(current));
  };
  save.onclick=()=>{
    if(!draft)return;
    try{
      localStorage.setItem(key(current),draft);
      local[current.reading]=draft;
      draft=null;update();
      notice.textContent=tr("已儲存。可選下一個字。","Saved. Choose the next character.");
    }catch{notice.textContent=tr("無法儲存，請檢查瀏覽器儲存空間。","Browser storage unavailable or full.");}
  };
  $("remove-take").onclick=()=>{
    // Keep the removed clip as an unsaved take until another word is selected.
    const removed=local[current.reading];
    stop();
    localStorage.removeItem(key(current));
    if(current.glyph==="橋")localStorage.removeItem("ruian.take.jjia5");
    delete local[current.reading];
    draft=removed;update();
    notice.textContent=tr("已移除。按「儲存」可復原。","Removed. Press Save to restore.");
  };
  $("export-takes").onclick=()=>{
    const takes=Object.fromEntries(Object.entries(local).filter(([,v])=>v));
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([JSON.stringify(takes)],{type:"application/json"}));
    link.download="voices.json";link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  };
  function open(tone){
    if(dialog.open)return;
    pauseDay();select(tone);dialog.showModal();
  }
  document.querySelectorAll("[data-record]").forEach(button=>button.onclick=()=>{
    const selected=$(button.dataset.record).querySelector('[aria-pressed="true"]');
    open(riverTones[(selected?.dataset.tone||1)-1]);
  });
  $("close-recorder").onclick=()=>dialog.close();
  dialog.onclose=()=>{
    request++;endCapture();stop();busy=false;draft=null;
    if(["#record","#record-boat"].includes(location.hash))history.replaceState(null,"",location.pathname+location.search);
  };
  function route(){
    if(location.hash==="#record")open(riverTones[0]);
    if(location.hash==="#record-boat")open(boat);
  }
  window.addEventListener("hashchange",route);
  window.addEventListener("pageshow",route);
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden){
      stop();
      if(recorder)endCapture();
    }
  });
  window.addEventListener("pagehide",()=>{request++;endCapture();stop();});
  update();
  return {play,stop,update,unlock,session,water,loadVoices,boat,has:tone=>!!get(tone)};
})();
