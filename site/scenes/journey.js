// Share one layout breakpoint and timeline across the film and keyboard.
const stageFits = matchMedia("(min-height:560px), (min-height:350px) and (min-width:600px)");
// Both clocks use the anchor geometry, including after the viewport changes.
function measureJourney() {
  const hero = $("top"), stage = hero.querySelector(".stage");
  const start = scrollY + hero.getBoundingClientRect().top;
  const film = $("day").offsetHeight;
  const lesson = $("journey").offsetTop - nav.offsetHeight;
  const length = Math.max(1, hero.offsetHeight - stage.offsetHeight - lesson);
  const y = scrollY - start;
  return {start, film, lesson, length, y};
}
function ramp(value) {
  const x = Math.min(1, Math.max(0, value));
  return x * x * (3 - 2 * x);
}
const renderJourney = (() => {
  const hero = $("top"), stage = hero.querySelector(".stage");
  const intro = stage.querySelector(".intro"), cue = stage.querySelector(".cue");
  const title = stage.querySelector(".wordmark"), keys = [...title.querySelectorAll("button")];
  const invitation = intro.querySelector(".invitation");
  const screen = stage.querySelector(".day-screen");
  const lesson = stage.querySelector(".lesson"), sequence = lesson.querySelector(".sequence");
  const matches = lesson.querySelector(".matches"), play = lesson.querySelector(".play");
  const chapters = [...lesson.querySelectorAll(".chapter")];
  const clamp = n => Math.max(0, Math.min(1, n));
  const duration = 1 / keys.length;
  let rolling, current = -1, playback = 0, ready = false;
  let handX = 0, handY = 0, inFilm = false, pastLesson = false;

  function show(index) {
    current = index;
    ready = Boolean(INDEX);
    const {letter, reading} = keys[index].dataset;
    const query = reading.slice(0, -1);
    const results = ready ? lookup(query) : [];
    const rank = results.findIndex(c => c.t === letter);
    sequence.innerHTML = [...query].map(c => '<kbd>' + c + '</kbd>').join("") +
      '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.7"><path d="M2 12h19m-8-8 8 8-8 8"/></svg>' +
      '<strong>' + letter + '</strong>';
    // Keep the numbering identical to the actual nine-candidate pages.
    const first = Math.max(0, Math.floor(rank / 9) * 9);
    const slot = rank - first;
    const start = Math.max(0, slot - 5);
    matches.replaceChildren();
    if (rank >= 0) {
      results.slice(first + start, first + Math.min(9, start + 6)).forEach(({t}, i) => {
        const item = document.createElement("span");
        const number = document.createElement("small");
        number.textContent = start + i + 1;
        item.append(number, t);
        if (t === letter) item.className = "selected";
        matches.append(item);
      });
    }
    const number = rank < 0 ? "" : "<b>" + (slot + 1) + "</b> ";
    $("instruction").innerHTML =
      '<span class="zh">輸入 <b>' + query + '</b>，省略聲調，選 ' + number + '「' + letter + '」。</span>' +
      '<span class="en">Type <b>' + query + '</b> without the tone, then choose ' + number + letter + '.</span>';
    $("practice-letter").innerHTML = '<span class="zh">試打「' + letter + '」</span><span class="en">Try ' + letter + '</span> ↗';
    chapters.forEach((chapter, i) => {
      if (i === index) chapter.setAttribute("aria-current", "step");
      else chapter.removeAttribute("aria-current");
    });
  }

  function draw() {
    if (!rolling) {
      renderDay(0,0,0,0,false);
      if (current < 0 || ready !== Boolean(INDEX)) show(Math.max(0, current));
      return;
    }
    const {y, film, lesson:begin, length} = measureJourney();
    if (pastLesson && y > begin + length) return;
    pastLesson = y > begin + length;
    const phase = ramp((y - film) / Math.max(1, begin - film));
    const time = clamp((y - begin) / length) / duration;
    const position = clamp(y / film);
    const opening = 1 - ramp(position * createEstuary.duration / 3.48);
    const seconds = position * createEstuary.duration;
    const closing = ramp((seconds-50.7)/3.45);
    hero.classList.toggle("teaching",phase > .25);
    intro.inert = opening + closing === 0;
    intro.style.opacity = opening + closing;
    intro.style.translate = "0 " + (seconds > 49 ? 24*(1-closing) : -38*(1-opening)) + "px";
    invitation.inert = cue.inert = opening === 0;
    invitation.style.opacity = cue.style.opacity = opening;
    renderDay(position,phase,handX,handY,true);
    lesson.inert = phase <= .6;
    lesson.style.opacity = ramp((phase - .6) / .4);
    lesson.style.translate = "0 " + (1-phase)*56 + "px";

    const travelling = seconds < 49 && phase === 0;
    if (travelling && inFilm && ready === Boolean(INDEX)) return;
    inFilm = travelling;
    const index = Math.min(keys.length - 1, Math.max(0, Math.floor(time)));
    const part = clamp(time - index);
    if (current !== index || ready !== Boolean(INDEX)) show(index);
    const height = stage.clientHeight;
    const sideBySide = height < 560;
    const scale = Math.min(1, height * .24 / title.offsetHeight);
    const dx = stage.clientWidth * (sideBySide ? .23 : .5) - intro.offsetLeft - title.offsetLeft - title.offsetWidth/2;
    const dy = height * (sideBySide ? .56 : .315) - intro.offsetTop - title.offsetTop - title.offsetHeight/2;
    // The wordmark materialises over the canal, then takes its place above
    // the keyboard. Interpolate from centre for short landscape screens.
    const placement=ramp((seconds-49)/1.65);
    const offsetX=sideBySide ? stage.clientWidth*.27*(1-phase) : 0;
    const offsetY=height*(sideBySide ? .31 : .065)*(1-phase);
    title.style.translate = (dx+offsetX)*placement+"px "+(dy-offsetY)*placement+"px";
    title.style.scale = 1 + placement*(scale-1);
    keys.forEach((key,i) => {
      key.style.opacity = i === index ? 1 : 1-phase*.67;
      const selected = phase > .52 && i === index;
      if (selected !== (key.getAttribute("aria-pressed") === "true")) key.setAttribute("aria-pressed", selected);
    });
    const letters = sequence.querySelectorAll("kbd");
    const hit = Math.floor(part * (letters.length + 1));
    letters.forEach((key, i) => {
      key.classList.toggle("typed", i < hit);
      key.classList.toggle("pressed", i === hit);
    });
  }

  function pause() {
    cancelAnimationFrame(playback);
    playback = 0;
    play.classList.remove("playing");
  }
  function configure() {
    pause();
    rolling = motion.matches && stageFits.matches;
    hero.classList.toggle("rolling", rolling);
    handX = handY = 0;
    inFilm = pastLesson = false;
    hero.classList.remove("teaching");
    for (const part of [intro, invitation, cue, screen, title, ...keys, lesson]) {
      part.inert = false;
      part.removeAttribute("style");
    }
    keys.forEach(key => key.removeAttribute("aria-pressed"));
    show(Math.max(0, current));
    draw();
  }
  function select(index) {
    pause();
    pauseDay();
    if (!rolling) {
      show(index);
      lesson.scrollIntoView({block:"center"});
      return;
    }
    const {start, lesson:beginAt, length} = measureJourney();
    window.scrollTo({top:start + beginAt + length * duration * (index + .5), behavior:"smooth"});
  }
  keys.forEach((key, i) => {
    key.onclick = chapters[i].onclick = () => select(i);
  });
  $("practice-letter").onclick = () => {
    pause();
    const index = current;
    const {reading, letter} = keys[index].dataset;
    practice(reading.slice(0,-1), letter);
    $("back-to-film").hidden = true;
    $("return-scene").hidden = false;
    $("return-scene").onclick = () => {
      select(index);
      chapters[index].focus({preventScroll:true});
    };
    document.querySelector(".demo").scrollIntoView({block:"center", behavior:rolling ? "smooth" : "instant"});
  };
  function run(from) {
    pause();
    const {start, lesson:beginAt, length} = measureJourney();
    const begin = performance.now();
    function tick(now) {
      const t = clamp(from + (now - begin) / 10000);
      window.scrollTo({top:start + beginAt + length*t, behavior:"instant"});
      if (t < 1) playback = requestAnimationFrame(tick);
      else pause();
    }
    play.classList.add("playing");
    playback = requestAnimationFrame(tick);
  }
  $("start-demo").onclick = () => {
    if (!rolling) return select(0);
    pauseDay();
    run(0);
  };
  cue.onclick = event => {
    if (!rolling || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    pauseDay();
    const {start,film} = measureJourney();
    window.scrollTo({top:start + film * 5 / createEstuary.duration, behavior:"smooth"});
  };
  play.onclick = () => {
    if (playback) return pause();
    const {y, lesson:begin, length} = measureJourney();
    const position = clamp((y - begin) / length);
    run(position >= .99 ? 0 : position);
  };
  for (const type of ["wheel","touchstart","keydown","pointerdown","resize"]) {
    window.addEventListener(type, event => {
      if (playback && (type === "wheel" || type === "resize" || !event.composedPath().includes(play))) pause();
    }, {passive:true});
  }
  document.addEventListener("visibilitychange", pause);
  stage.onpointermove = e => {
    if (!rolling || !finePointer.matches || e.pointerType === "touch") return;
    handX = e.clientX / innerWidth * 2 - 1;
    handY = e.clientY / innerHeight * 2 - 1;
    schedulePaint();
  };
  stage.onpointerleave = () => {
    handX = handY = 0;
    schedulePaint();
  };
  window.addEventListener("hashchange",pause);
  motion.addEventListener("change", configure);
  stageFits.addEventListener("change", configure);
  configure();
  return draw;
})();
