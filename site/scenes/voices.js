// One source and one clock for the ink scene, spelling chart and recorder.
// A take stays on this origin until its owner explicitly exports it.
const riverVoice = (() => {
  const dialog=$("recorder"), record=$("record-take"), preview=$("listen-take");
  const file=$("take-file"), save=$("save-take"), notice=$("take-notice");
  const pickers=[...dialog.querySelectorAll(".river-words button")];
  const local={}, shared={}, key=tone=>"ruian.take."+tone.reading;
  const tr=(zh,en)=>root.lang==="en"?en:zh;
  const get=tone=>local[tone.reading] || shared[tone.reading];
  let context,source,frame,serial=0,recorder,timer,request=0;
  let current=riverTones[0],draft=null,busy=false;
  function update(){
    const count=riverTones.filter(tone=>local[tone.reading]).length;
    $("voice-count").textContent=count+" / 8";
    $("export-takes").disabled=!count;
    for(const button of document.querySelectorAll(".river-words button")){
      const tone=riverTones[button.dataset.tone-1];
      button.classList.toggle("recorded",!!get(tone));
    }
    pickers.forEach(button=>{
      button.setAttribute("aria-pressed",Number(button.dataset.tone)===current.number);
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
      status.textContent=get(tone)?tr("點字聽發音","Tap to listen"):tr("待錄音","Not recorded");
    }
  }
  for(const tone of riverTones){
    try{
      local[tone.reading]=localStorage.getItem(key(tone));
      // Preserve takes saved before 橋 was corrected to jjyu5.
      if(tone.glyph==="橋" && !local[tone.reading]){
        local[tone.reading]=localStorage.getItem("ruian.take.jjia5");
      }
    }catch{}
  }
  fetch("scenes/voices.json?v=jjyu5").then(r=>r.json()).then(data=>{
    for(const tone of riverTones){
      const value=data[tone.reading];
      if(typeof value==="string" && value.startsWith("data:audio/wav;base64,")) shared[tone.reading]=value;
    }
    update();
  }).catch(()=>{});
  function stop(){
    serial++;
    cancelAnimationFrame(frame);
    if(source){source.stop();source=null;}
  }
  function clock(){
    if(!context)context=new AudioContext();
    return context;
  }
  async function play(tone,draw,data=get(tone)){
    stop();
    const id=serial;
    const move=p=>draw(motion.matches?p:1);
    move(0);
    let duration=1.25,readTime=()=>performance.now()/1000;
    if(data){
      try {
        const audio=clock();
        await audio.resume();
        const bytes=Uint8Array.from(atob(data.split(",")[1]),ch=>ch.charCodeAt(0));
        const buffer=await audio.decodeAudioData(bytes.buffer);
        if(serial!==id)return;
        source=audio.createBufferSource();
        source.buffer=buffer;
        source.connect(audio.destination);
        duration=buffer.duration;
        readTime=()=>audio.currentTime;
      }catch{
        if(serial!==id)return;
        const msg=tr("播放失敗，請重新匯入錄音","Playback failed. Import the clip again.");
        if(dialog.open)notice.textContent=msg;
        else for(const el of document.querySelectorAll(".voice-status"))el.textContent=msg;
        source=null;
      }
    }
    const start=readTime();
    if(source)source.start(start);
    function tick(){
      if(id!==serial)return;
      const p=Math.min(1,Math.max(0,(readTime()-start)/duration));
      move(p);
      if(p<1)frame=requestAnimationFrame(tick);
      else source=null;
    }
    tick();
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
  pickers.forEach((button,i)=>button.onclick=()=>select(riverTones[i]));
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
    if(location.hash==="#record")history.replaceState(null,"",location.pathname+location.search);
  };
  function route(){if(location.hash==="#record")open(riverTones[0]);}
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
  return {play,stop,update};
})();
