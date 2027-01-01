(function(){
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- i18n ---------- */
  var dict = {
    id:{
      ctaTop:"Join Beta Tester", ctaHero:"Join Beta Tester", ctaDemo:"Lihat Demo", maintBadge:"Sedang Maintenance",
      heroH1:'Satu Video, <span class="a">Empat Platform</span>, Sekali Upload.',
      heroP:"UploadIn memposting videomu ke TikTok, YouTube Shorts, Instagram Reels, dan Facebook Reels — langsung, atau sesuai jadwal yang kamu atur.",
      stmtH2:"Di balik banyak postingan,<br>hanya butuh sekali upload.",
      stmtP:"Hubungkan akunmu sekali saja. Setelah itu, satu kali upload cukup untuk semua platform tujuanmu.",
      flowH2:'Lihat alurnya, <span class="a">18 detik.</span>',
      flowP:"Dari satu upload sampai tayang di empat platform. Begini jalannya.",
      backHome:"Kembali", flowTag:"Alur UploadIn", flowPlaySound:"Putar dengan suara", schedBadge:"19.00 · terjadwal",
      cap1:"Hubungkan akunmu sekali saja.", cap2:"Upload satu video.",
      cap3:"Pilih mau tayang di mana saja.",
      cap4:"UploadIn postingkan — langsung atau terjadwal.",
      step1:"Hubungkan akun", step2:"Upload video",
      step3:"Pilih platform", step4:"Tayang terjadwal", howTitle:"Cara kerja UploadIn",
      featH2:'Fitur UploadIn yang <span class="a">menghemat waktumu.</span>',
      f1k:"Capek upload satu-satu?", f1h:"Upload Sekali, Posting ke Mana-mana",
      f1p:"Pilih videomu, centang mau posting ke mana saja, selesai. UploadIn yang mengantar ke TikTok, YouTube Shorts, Instagram Reels, dan Facebook Reels.",
      f2k:"Jam posting beda-beda?", f2h:"Jadwalkan, Biar UploadIn yang Jalan",
      f2p:"Atur jadwal tayang untuk tiap akun. Kamu bisa tidur, kerja, atau ngopi — videomu tetap tayang di jam yang kamu mau.",
      f3k:"Nggak tahu mana yang jalan?", f3h:"Pantau Semua dari Satu Dashboard",
      f3p:"Status tiap postingan dan statistik channel-mu terkumpul di satu tempat. Nggak perlu buka empat aplikasi buat cek satu video.",
      f4k:"Video mana yang paling jalan?", f4h:"Analytics Semua Platform",
      f4p:"Lihat views, likes, dan performa tiap video dari TikTok, YouTube, Instagram, dan Facebook dalam satu dashboard. Tahu mana yang jalan, tanpa buka empat aplikasi.", mockViews:"views",
      how:"Cara kerjanya", mockDrop:"TARUH VIDEOMU DI SINI", mockCal:"jadwal tayang",
      mockStat1:"platform tayang", mockStat2:"kali upload", mockStat3:"upload ulang",
      apiH2:"API Integrate",apiP:"Hubungkan sistemmu ke UploadIn. Aplikasi, workflow, atau bot milikmu mengirim video dan jadwal lewat API UploadIn, lalu UploadIn mengurus antrean dan penayangan ke akun-akun yang terhubung.",apiCopy:"Salin",apiCopied:"Tersalin",navFitur:"Fitur",howClose:"Tutup",howDesc:["Upload videomu sekali, lalu centang akun tujuan di TikTok, YouTube Shorts, Instagram Reels, dan Facebook Reels. UploadIn mengirim video yang sama ke semua akun pilihanmu, jadi kamu tidak upload ulang satu-satu.","Ini fitur antrean dan jadwal tayang yang sama. Kamu atur jam tayang tiap akun, videomu masuk queue, lalu UploadIn menayangkannya otomatis saat waktunya tiba. Kalau banyak akun, jadwalnya bisa digeser berurutan supaya tidak tayang serentak.","Semua akun dan postinganmu terkumpul di satu dashboard. Kamu bisa lihat mana yang sudah tayang, mana yang masih antre, dan mana yang gagal, tanpa membuka empat aplikasi.","Lihat performa videomu di semua platform dari satu tempat: views, likes, dan video mana yang paling jalan di TikTok, YouTube, Instagram, dan Facebook. Jadi kamu tahu konten seperti apa yang perlu dibuat lagi."],faqH2:"Pertanyaan yang paling sering ditanya", tabUmum:"Umum",
      q1:"UploadIn itu sebenarnya apa?",
      a1:"Alat sederhana buat posting video. Kamu upload satu video, UploadIn mempostingnya ke TikTok, YouTube Shorts, Instagram Reels, dan Facebook Reels — langsung atau terjadwal.",
      q2:"Akun siapa yang dipakai buat posting?",
      a2:"Akunmu sendiri. Kamu menghubungkan akunmu sekali saja, lalu UploadIn posting ke akun itu atas izinmu.",
      q3:"Platform apa saja yang didukung?",
      a3:"Empat platform video pendek: TikTok, YouTube Shorts, Instagram Reels, dan Facebook Reels. Kamu bebas memilih mau posting ke mana saja dari satu upload yang sama.",
      q4:"Bisa multi akun?",
      a4:"Bisa, banyak akun dalam satu platform bisa dihubungkan dan diatur dari satu dashboard.",
      q5:"Gimana cara ikut beta tester?",
      a5:"Isi form Join Beta Tester. Kami hubungi lewat email yang kamu pakai saat daftar kalau gelombangmu dibuka.",
      q6:"Sudah daftar, terus gimana?",
      a6:"Kami email kamu begitu gelombangmu dibuka. Nggak perlu daftar ulang.",
      finalTag:"Langkah berikutnya · Beta gelombang pertama",
      finalH2:'Upload sekali.<br>Biar <span class="y">UploadIn</span> yang posting.',
      finalP:"Daftar jadi beta tester gelombang pertama. Kami email kamu begitu giliranmu dibuka.",
      orMail:"atau email kami",
      joinH2:'Daftar <span class="a">beta tester.</span>',
      joinP:"Upload satu video, auto-post ke TikTok, YouTube Shorts, Instagram Reels, dan Facebook Reels, lengkap dengan penjadwalan. Isi form ini, kami email kamu begitu gelombangmu dibuka.",
      fEmail:"Email aktif", fNiche:"Niche konten utama", chooseNiche:"Pilih niche…",
      nicheStream:"Streaming / Game", nicheMotion:"Motion / Iklan",
      nicheEdu:"Edukasi", nicheClips:"Klip Konten",
      fVideos:"Berapa video yang kamu upload per minggu?", choose:"Pilih…",
      fPlatforms:"Platform yang kamu pakai",
      fProblem:"Masalah terbesar saat posting sekarang",
      fFeatures:"Fitur yang paling kamu butuhkan",
      feat1:"Auto-post ke 4 platform", feat2:"Scheduler / antrean",
      feat4:"Auto-post banyak akun", feat5:"Lainnya",
      fBug:"Bersedia lapor bug + kirim screenshot / screen recording?",
      fFeedback:"Bersedia isi feedback singkat kalau dibutuhkan?",
      fGroup:"Bersedia gabung grup tester?",
      yes:"Ya", no:"Tidak",
      fConsent:"Saya paham ini versi beta, mungkin ada bug dan fitur bisa berubah, dan saya setuju dihubungi untuk tindak lanjut.",
      joinNote:"Pendaftaran resmi di",
      bubbles:{
        hero:"Halo! Aku kucing UploadIn. Satu upload, empat platform. Klik tombolnya, ya.",
        statement:"Empat platform itu tujuanmu. Upload-nya cukup sekali aja.",
        flow:"Ini alurnya. Delapan belas detik, empat langkah, selesai.",
        join:"Isi formnya, nanti kami email begitu gelombangmu dibuka.",
        features:"Scroll terus — kartunya ganti sendiri. Keren, kan?",
        faq:"Masih ragu? Pertanyaan umum sudah kujawab di sini.",
        final:"Versi singkatnya: daftar beta, tunggu email, mulai posting. Tombolnya di situ."
      }
    },
    en:{
      ctaTop:"Join Beta Tester", ctaHero:"Join Beta Tester", ctaDemo:"View Demo", maintBadge:"Under Maintenance",
      heroH1:'One Video, <span class="a">Four Platforms</span>, One Upload.',
      heroP:"UploadIn posts your video to TikTok, YouTube Shorts, Instagram Reels and Facebook Reels — right away, or on the schedule you set.",
      stmtH2:"Behind many posts,<br>only one upload.",
      stmtP:"Connect your accounts once. After that, a single upload is enough for every platform you choose.",
      flowH2:'Watch the flow, <span class="a">18 seconds.</span>',
      flowP:"From one upload to live on four platforms. Here is how it runs.",
      backHome:"Back", flowTag:"UploadIn flow", flowPlaySound:"Play with sound", schedBadge:"19.00 · scheduled",
      cap1:"Connect your accounts once.", cap2:"Upload one video.",
      cap3:"Choose where it should go.",
      cap4:"UploadIn posts it — now or on schedule.",
      step1:"Connect accounts", step2:"Upload video",
      step3:"Choose platforms", step4:"Go live on schedule", howTitle:"How UploadIn works",
      featH2:'UploadIn features that <span class="a">save you time.</span>',
      f1k:"Tired of uploading one by one?", f1h:"Upload Once, Post Everywhere",
      f1p:"Pick your video, tick where it should go, done. UploadIn delivers it to TikTok, YouTube Shorts, Instagram Reels and Facebook Reels.",
      f2k:"Different posting times?", f2h:"Schedule It, UploadIn Runs It",
      f2p:"Set a publish time for each account. Sleep, work, grab a coffee — your video still goes live exactly when you planned.",
      f3k:"Not sure what actually posted?", f3h:"Watch Everything From One Dashboard",
      f3p:"Post status and your channel stats in one place. No opening four apps just to check on one video.",
      f4k:"Which video is performing best?", f4h:"Analytics Across Platforms",
      f4p:"See views, likes and performance for every video from TikTok, YouTube, Instagram and Facebook in one dashboard. Know what works, without opening four apps.", mockViews:"views",
      how:"How it works", mockDrop:"DROP YOUR VIDEO HERE", mockCal:"publish schedule",
      mockStat1:"platforms live", mockStat2:"single upload", mockStat3:"re-uploads",
      apiH2:"API Integrate",apiP:"Connect your system to UploadIn. Your app, workflow or bot sends a video and a schedule through the UploadIn API, and UploadIn handles the queue and publishing to your connected accounts.",apiCopy:"Copy",apiCopied:"Copied",navFitur:"Features",howClose:"Close",howDesc:["Upload your video once, then tick the destination accounts on TikTok, YouTube Shorts, Instagram Reels and Facebook Reels. UploadIn sends the same video to every account you chose, so you never re-upload one by one.","This is the same queue and publish-schedule feature. You set a publish time for each account, your video enters the queue, and UploadIn publishes it automatically when the time comes. With many accounts, times can be staggered so they do not all go live at once.","All your accounts and posts live in one dashboard. See what is already live, what is still queued, and what failed, without opening four apps.","See how your videos perform across every platform in one place: views, likes, and which video is doing best on TikTok, YouTube, Instagram and Facebook. So you know what kind of content to make next."],faqH2:"Questions everyone asks first", tabUmum:"General",
      q1:"What does UploadIn actually do?",
      a1:"It is a simple video posting tool. You upload one video, UploadIn posts it to TikTok, YouTube Shorts, Instagram Reels and Facebook Reels — instantly or on schedule.",
      q2:"Whose accounts does it post to?",
      a2:"Your own. You connect your accounts once, and UploadIn posts to them with your permission.",
      q3:"Which platforms are supported?",
      a3:"Four short-video platforms: TikTok, YouTube Shorts, Instagram Reels and Facebook Reels. You choose where each upload goes.",
      q4:"Can I connect multiple accounts?",
      a4:"Yes, you can connect many accounts on a single platform and manage them all from one dashboard.",
      q5:"How do I join the beta?",
      a5:"Fill in the Join Beta Tester form. We will email the address you registered with when your wave opens.",
      q6:"I already signed up — what happens next?",
      a6:"We will email you when your wave opens. No need to sign up again.",
      finalTag:"Next step · First beta wave",
      finalH2:'Upload once.<br>Let <span class="y">UploadIn</span> do the posting.',
      finalP:"Join the first beta wave. We will email you as soon as your turn opens.",
      orMail:"or email us",
      joinH2:'Join the <span class="a">beta testers.</span>',
      joinP:"Upload one video, auto-post to TikTok, YouTube Shorts, Instagram Reels and Facebook Reels, with scheduling. Fill this in and we will email you when your wave opens.",
      fEmail:"Active email", fNiche:"Main content niche", chooseNiche:"Choose niche…",
      nicheStream:"Streaming / Gaming", nicheMotion:"Motion / Ads",
      nicheEdu:"Education", nicheClips:"Content Clips",
      fVideos:"How many videos do you upload per week?", choose:"Choose…",
      fPlatforms:"Platforms you use",
      fProblem:"Biggest problem when posting now",
      fFeatures:"Features you need most",
      feat1:"Auto-post to 4 platforms", feat2:"Scheduler / queue",
      feat4:"Auto-post multiple accounts", feat5:"Other",
      fBug:"Willing to report bugs + send screenshots / screen recordings?",
      fFeedback:"Willing to fill in short feedback if needed?",
      fGroup:"Willing to join the tester group?",
      yes:"Yes", no:"No",
      fConsent:"I understand this is a beta version, there may be bugs and features may change, and I agree to be contacted for follow-up.",
      joinNote:"Official registration at",
      bubbles:{
        hero:"Hi! I am the UploadIn cat. One upload, four platforms. The button is right there.",
        statement:"Those four platforms are your destinations. The upload happens once.",
        flow:"Here is the flow. Eighteen seconds, four steps, done.",
        join:"Fill in the form and we will email you when your wave opens.",
        features:"Keep scrolling — the card changes on its own. Neat, right?",
        faq:"Still unsure? The common questions are answered here.",
        final:"The short version: join the beta, wait for the email, start posting."
      }
    }
  };
  var lang = "en", bubbleKey = "hero";
  var bubble = document.getElementById("bubble"),
      bubbleText = document.getElementById("bubbleText");

  function setLang(l){
    lang = l; window.__uploadinLang = l; window.__uploadinDict = dict;
    try { localStorage.setItem("uploadin-lang", l); } catch (e) {}
    document.documentElement.lang = l;
    document.querySelectorAll("[data-i18n]").forEach(function(el){
      var v = dict[l][el.getAttribute("data-i18n")];
      if (v !== undefined) el.innerHTML = v;
    });
    document.querySelectorAll(".lang button").forEach(function(b){
      b.classList.toggle("active", b.getAttribute("data-lang") === l);
    });
    document.querySelectorAll("[data-ph-id]").forEach(function(el){
      el.placeholder = el.getAttribute(l === "id" ? "data-ph-id" : "data-ph-en");
    });
    bubbleText.textContent = dict[l].bubbles[bubbleKey];
  }
  document.querySelectorAll(".lang button").forEach(function(b){
    b.addEventListener("click", function(){ setLang(b.getAttribute("data-lang")); });
  });

  /* ---------- header state ---------- */
  var topbar = document.getElementById("topbar");
  var viewportH = window.innerHeight;
  window.addEventListener("resize", function(){ viewportH = window.innerHeight; }, { passive:true });

  /* ---------- sticky feature slides ---------- */
  var track = document.getElementById("track");
  var slides = document.querySelectorAll(".feat-slide");
  var mocks = document.querySelectorAll(".mock");
  var pastels = document.querySelectorAll(".pastel");
  var dotBtns = document.querySelectorAll("#dots button");
  var current = 0;
  function setSlide(i){
    if (i === current && slides[i].classList.contains("active")) return;
    current = i;
    [slides, mocks, pastels, dotBtns].forEach(function(list){
      list.forEach(function(el, j){ el.classList.toggle("active", j === i); });
    });
  }
  // Read all geometry before any DOM write in the same frame;
  // interleaving class writes with rect reads forced a reflow
  // on every scroll tick (Lighthouse forced-reflow insight).
  function onScrollFrame(){
    var y = window.scrollY;
    var r = track.getBoundingClientRect();
    var total = track.offsetHeight - viewportH;
    topbar.classList.toggle("scrolled", y > viewportH * 0.72);
    if (total <= 0) return;
    var p = Math.min(1, Math.max(0, -r.top / Math.max(1, total)));
    setSlide(Math.min(slides.length - 1, Math.floor(p * slides.length)));
  }
  dotBtns.forEach(function(b, i){
    b.addEventListener("click", function(){
      var top = track.getBoundingClientRect().top + window.scrollY;
      var total = track.offsetHeight - viewportH;
      if (total <= 0){ setSlide(i); return; }
      window.scrollTo({ top: top + total * (i / slides.length + 0.08), behavior: reduced ? "auto" : "smooth" });
    });
  });

  var ticking = false;
  window.addEventListener("scroll", function(){
    if (!ticking){
      ticking = true;
      requestAnimationFrame(function(){
        onScrollFrame(); ticking = false;
      });
    }
  }, { passive:true });
  onScrollFrame();

  /* ---------- flow stage video (18s loop) ---------- */
  var stage = document.getElementById("stage"),
      flowVideo = document.getElementById("flowVideo"),
      stageFill = document.getElementById("stageFill"),
      stageTime = document.getElementById("stageTime"),
      playBtn = document.getElementById("playBtn"),
      playIcon = document.getElementById("playIcon"),
      caps = document.querySelectorAll("#stageCap span"),
      flowSteps = document.querySelectorAll("#flowSteps .flow-step");
  var FLOW_LEN = 18, flowPlaying = true, flowVisible = false, flowLang = "en";

  function flowRender(t){
    var phase = Math.min(3, Math.floor(t / (FLOW_LEN / 4)));
    caps.forEach(function(c, i){ c.classList.toggle("active", i === phase); });
    flowSteps.forEach(function(s, i){ s.classList.toggle("active", i === phase); });
    stageFill.style.width = (t / FLOW_LEN * 100).toFixed(1) + "%";
    var sec = Math.floor(t), tot = Math.round(FLOW_LEN);
    stageTime.textContent = "0:" + (sec < 10 ? "0" : "") + sec + " / 0:" + (tot < 10 ? "0" : "") + tot;
  }
  var flowOverlay = document.getElementById("flowOverlay");
  var flowOverlayIcon = document.getElementById("flowOverlayIcon");
  function setPlayUI(){
    var paused = flowVideo.paused;
    playIcon.textContent = paused ? "\u25B6" : "\u275A\u275A";
    playBtn.setAttribute("aria-label", paused ? "Play" : "Pause");
    if (flowOverlayIcon) flowOverlayIcon.textContent = paused ? "\u25B6" : "\u275A\u275A";
    flowOverlay.classList.toggle("is-playing", !paused);
    flowOverlay.classList.toggle("is-paused", paused);
  }
  function tryPlay(){
    var p = flowVideo.play();
    if (p && p.catch){ p.catch(function(){ flowPlaying = false; setPlayUI(); }); }
  }
  function toggleFlow(){
    if (flowVideo.paused){ flowPlaying = true; tryPlay(); }
    else { flowPlaying = false; flowVideo.pause(); }
    setPlayUI();
  }
  function switchFlowLang(l){
    var src = l === "id" ? "/flow-motion-id.mp4" : "/flow-motion.mp4";
    if (flowLang === l && flowVideo.getAttribute("src") === src) return;
    flowLang = l;
    var t = flowVideo.currentTime || 0;
    var wasPlaying = !flowVideo.paused && flowPlaying;
    flowVideo.setAttribute("src", src);
    flowVideo.load();
    flowVideo.addEventListener("loadedmetadata", function onMeta(){
      flowVideo.removeEventListener("loadedmetadata", onMeta);
      if (flowVideo.duration && isFinite(flowVideo.duration)) FLOW_LEN = flowVideo.duration;
      try { flowVideo.currentTime = Math.min(t, Math.max(0, FLOW_LEN - 0.2)); } catch (e) {}
      flowRender(flowVideo.currentTime || 0);
      if (wasPlaying) tryPlay();
    });
  }
  document.querySelectorAll(".lang button").forEach(function(b){
    b.addEventListener("click", function(){ switchFlowLang(b.getAttribute("data-lang")); });
  });
  flowVideo.addEventListener("loadedmetadata", function(){
    if (flowVideo.duration && isFinite(flowVideo.duration)) FLOW_LEN = flowVideo.duration;
  });
  flowVideo.addEventListener("timeupdate", function(){ flowRender(flowVideo.currentTime || 0); });
  flowVideo.addEventListener("play", function(){ flowPlaying = true; setPlayUI(); });
  flowVideo.addEventListener("pause", function(){ setPlayUI(); });
  flowRender(0);
  try { if (localStorage.getItem("uploadin-lang") === "id") switchFlowLang("id"); } catch (e) {}
  if (reduced){
    flowVideo.removeAttribute("autoplay");
    flowVideo.pause();
    flowPlaying = false;
    setPlayUI();
  } else if ("IntersectionObserver" in window){
    new IntersectionObserver(function(entries){
      flowVisible = entries[0].isIntersecting;
      if (flowVisible && flowPlaying){ tryPlay(); }
      else if (!flowVisible && !flowVideo.paused){
        /* scrolled away (e.g. to Fitur): auto-stop, resume only via user play */
        flowPlaying = false;
        flowVideo.pause();
        setPlayUI();
      }
    }, { threshold: 0.35 }).observe(stage);
    document.addEventListener("visibilitychange", function(){
      if (document.hidden && !flowVideo.paused){ flowPlaying = false; flowVideo.pause(); setPlayUI(); }
    });
  } else {
    tryPlay();
  }
  flowOverlay.addEventListener("click", toggleFlow);
  flowVideo.addEventListener("click", toggleFlow);
  playBtn.addEventListener("click", toggleFlow);
  setPlayUI();

  /* ---------- faq ---------- */
  var tabBtns = document.querySelectorAll("#tabs button");
  var qas = document.querySelectorAll(".qa");
  function filterFaq(cat){
    qas.forEach(function(qa){
      var show = qa.getAttribute("data-cat") === cat;
      qa.classList.toggle("hide", !show);
      if (!show) closeQa(qa);
    });
  }
  tabBtns.forEach(function(b){
    b.addEventListener("click", function(){
      tabBtns.forEach(function(x){ x.classList.toggle("active", x === b); });
      filterFaq(b.getAttribute("data-tab"));
    });
  });
  function closeQa(qa){
    qa.classList.remove("open");
    qa.querySelector(".ans").style.maxHeight = "0px";
  }
  qas.forEach(function(qa){
    qa.querySelector(".q").addEventListener("click", function(){
      var open = qa.classList.contains("open");
      qas.forEach(closeQa);
      if (!open){
        qa.classList.add("open");
        var ans = qa.querySelector(".ans");
        ans.style.maxHeight = ans.scrollHeight + "px";
      }
    });
  });
  filterFaq("umum");

  /* ---------- cat buddy bubble: hidden until the cat is clicked ---------- */
  var bubbleOpen = false;
  var buddyCat = document.getElementById("buddyCat");
  function setBubble(open){
    bubbleOpen = !!open;
    bubble.classList.toggle("gone", !bubbleOpen);
    bubble.setAttribute("aria-hidden", bubbleOpen ? "false" : "true");
    if (buddyCat) buddyCat.setAttribute("aria-expanded", bubbleOpen ? "true" : "false");
  }
  setBubble(false);
  document.getElementById("bubbleX").addEventListener("click", function(){ setBubble(false); });
  if (buddyCat) buddyCat.addEventListener("click", function(){ setBubble(!bubbleOpen); });
  document.addEventListener("click", function(e){
    if (bubbleOpen && !e.target.closest(".buddy")) setBubble(false);
  });
  document.addEventListener("keydown", function(e){
    if (bubbleOpen && e.key === "Escape") setBubble(false);
  });

  if ("IntersectionObserver" in window){
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if (e.isIntersecting){
          bubbleKey = e.target.getAttribute("data-bubble");
          bubbleText.textContent = dict[lang].bubbles[bubbleKey];
        }
      });
    }, { rootMargin: "-38% 0px -38% 0px" });
    document.querySelectorAll("[data-bubble]").forEach(function(s){ io.observe(s); });
  }

  var savedLang = "en";
  try { savedLang = localStorage.getItem("uploadin-lang") || "en"; } catch (e) {}
  setLang(savedLang === "id" ? "id" : "en");
  document.documentElement.classList.remove("i18n-pending");

  /* theme toggle (persisted) */
  (function(){
    var btn=document.getElementById("themeBtn"); if(!btn) return;
    function apply(t){document.documentElement.setAttribute("data-theme",t);try{localStorage.setItem("uploadin-theme",t)}catch(e){}}
    var saved="light"; try{saved=localStorage.getItem("uploadin-theme")||"light"}catch(e){}
    apply(saved==="dark"?"dark":"light");
    btn.addEventListener("click",function(){apply(document.documentElement.getAttribute("data-theme")==="dark"?"light":"dark")});
  })();

  /* fade-in sections as they enter viewport */
  (function(){
    var secs=document.querySelectorAll("main section");
    if(reduced||!("IntersectionObserver" in window)){secs.forEach(function(s){s.classList.add("in")});return}
    var rio=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in");rio.unobserve(e.target)}})},{rootMargin:"0px 0px -8% 0px",threshold:.08});
    secs.forEach(function(s){s.classList.add("reveal");rio.observe(s)});
  })();

  /* fullscreen */
  (function(){
    var b=document.getElementById("fsBtn"),w=document.getElementById("stageWrap"),v=document.getElementById("flowVideo");
    if(!b||!w) return;
    b.addEventListener("click",function(){
      if(document.fullscreenElement){document.exitFullscreen();return}
      if(w.requestFullscreen){var p=w.requestFullscreen();if(p&&p.catch)p.catch(function(){if(v.webkitEnterFullscreen)v.webkitEnterFullscreen()})}
      else if(v.webkitEnterFullscreen){v.webkitEnterFullscreen()}
    });
  })();
})();

/* v1.9.23 timeline play on view */
(function(){var t=document.querySelector(".how-timeline");if(!t)return;if(!("IntersectionObserver" in window)){t.classList.add("play");return}new IntersectionObserver(function(es){es.forEach(function(e){t.classList.toggle("play",e.isIntersecting)})},{threshold:.35}).observe(t)})();

/* v1.9.32 feature nav arrows + swipe */
(function(){
var slides=document.querySelectorAll(".feat-slide"),mocks=document.querySelectorAll(".mock"),pastels=document.querySelectorAll(".pastel"),dots=document.querySelectorAll("#dots button"),count=document.getElementById("featCount"),card=document.querySelector(".sticky-card");
if(!slides.length)return;var cur=0;
function go(i){cur=(i+slides.length)%slides.length;[slides,mocks,pastels,dots].forEach(function(l){l.forEach(function(el,j){el.classList.toggle("active",j===cur)})});if(count)count.textContent=(cur+1)+" / "+slides.length}
var p=document.getElementById("featPrev"),n=document.getElementById("featNext");
if(p)p.addEventListener("click",function(){go(cur-1)});
if(n)n.addEventListener("click",function(){go(cur+1)});
dots.forEach(function(b,i){b.addEventListener("click",function(){go(i)})});
var sx=null;
if(card){card.addEventListener("touchstart",function(e){sx=e.touches[0].clientX},{passive:true});
card.addEventListener("touchend",function(e){if(sx===null)return;var dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>48)go(cur+(dx<0?1:-1));sx=null},{passive:true})}
})();

/* v1.9.49 API tabs, macOS window, syntax highlight, copy feedback */
(function(){
var tabs=document.querySelectorAll("[data-api-tab]"),panels=document.querySelectorAll("[data-api-panel]"),copy=document.getElementById("apiCopy"),fileName=document.getElementById("apiFileName");
if(!tabs.length)return;
var files={curl:"publish.sh",javascript:"publish.js",python:"publish.py",php:"publish.php"};
function esc(s){return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}
function highlight(code){
  var re=/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\$[A-Za-z_][A-Za-z0-9_]*)|\b(const|await|import|from|true|false|null|new|return|function|async|let|var)\b|\b(CURLOPT_[A-Z_]+)\b|(\s-[A-Za-z]\b)|([A-Za-z_][A-Za-z0-9_]*)(?=\s*(?::|=>))|([A-Za-z_][A-Za-z0-9_]*)(?=\s*\()|\b(\d+(?:\.\d+)?)\b/g;
  return esc(code).replace(re,function(m,str,varr,kw,konst,flag,key,fn,num){
    if(str)return '<span class="tok-str">'+str+'</span>';
    if(varr)return '<span class="tok-var">'+varr+'</span>';
    if(kw)return '<span class="tok-kw">'+kw+'</span>';
    if(konst)return '<span class="tok-const">'+konst+'</span>';
    if(flag)return '<span class="tok-flag">'+flag+'</span>';
    if(key)return '<span class="tok-key">'+key+'</span>';
    if(fn)return '<span class="tok-fn">'+fn+'</span>';
    if(num)return '<span class="tok-num">'+num+'</span>';
    return m;
  });
}
panels.forEach(function(panel){var code=panel.querySelector("code");if(code&&!code.dataset.hl){code.innerHTML=highlight(code.textContent);code.dataset.hl="1"}});
function show(name){tabs.forEach(function(t){var on=t.getAttribute("data-api-tab")===name;t.classList.toggle("active",on);t.setAttribute("aria-selected",on?"true":"false")});panels.forEach(function(p){var on=p.getAttribute("data-api-panel")===name;p.classList.toggle("active",on);p.hidden=!on});if(fileName&&files[name])fileName.textContent=files[name]}
tabs.forEach(function(t){t.addEventListener("click",function(){show(t.getAttribute("data-api-tab"))})});
var copyTimer=null;
if(copy)copy.addEventListener("click",function(){var active=document.querySelector("[data-api-panel].active code");if(!active)return;var label=copy.querySelector(".api-copy-label");var done=function(){var id=document.documentElement.lang==="id";copy.classList.add("copied");if(label)label.textContent=id?"Tersalin":"Copied";copy.setAttribute("aria-label",id?"Tersalin":"Copied");copy.setAttribute("title",id?"Tersalin":"Copied");clearTimeout(copyTimer);copyTimer=setTimeout(function(){copy.classList.remove("copied");if(label)label.textContent="";copy.setAttribute("aria-label",id?"Salin kode":"Copy code");copy.setAttribute("title",id?"Salin":"Copy")},1800)};if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(active.textContent).then(done).catch(function(){})}else{var ta=document.createElement("textarea");ta.value=active.textContent;document.body.appendChild(ta);ta.select();try{document.execCommand("copy");done()}catch(e){}ta.remove()}});
})();

/* v1.9.37 feature how-it-works fade overlay */
(function(){
var overlay=document.getElementById("howOverlay"),closeBtn=document.getElementById("howClose");
if(!overlay)return;
var kicker=document.getElementById("howDialogKicker"),title=document.getElementById("howDialogTitle"),body=document.getElementById("howDialogBody");
var lastFocus=null,curIdx=0;
function render(i){
 var slide=document.querySelectorAll(".feat-slide")[i]; if(!slide)return;
 curIdx=i;
 var lang=window.__uploadinLang||document.documentElement.lang||"en";
 var dict=window.__uploadinDict||{}; var d=dict[lang]||{};
 kicker.textContent=(slide.querySelector(".kicker")||{}).textContent||"";
 title.textContent=(slide.querySelector("h3")||{}).textContent||"";
 body.textContent=(d.howDesc&&d.howDesc[i])||((slide.querySelector("p")||{}).textContent||"");
 closeBtn.setAttribute("aria-label",d.howClose||"Close");
}
function open(i){
 render(i);
 lastFocus=document.activeElement;
 overlay.hidden=false;
 requestAnimationFrame(function(){overlay.classList.add("open")});
 closeBtn.focus();
}
/* v1.9.43 overlay follows active slide + language while open */
function activeIdx(){var s=document.querySelectorAll(".feat-slide");for(var j=0;j<s.length;j++){if(s[j].classList.contains("active"))return j}return curIdx}
if("MutationObserver" in window){
 var mo=new MutationObserver(function(){if(overlay.hidden)return;var i=activeIdx();if(i!==curIdx)render(i)});
 document.querySelectorAll(".feat-slide").forEach(function(s){mo.observe(s,{attributes:true,attributeFilter:["class"]})});
}
document.querySelectorAll("[data-lang]").forEach(function(b){b.addEventListener("click",function(){setTimeout(function(){if(!overlay.hidden)render(curIdx)},0)})});
function close(){
 overlay.classList.remove("open");
 setTimeout(function(){overlay.hidden=true},220);
 if(lastFocus&&lastFocus.focus)lastFocus.focus();
}
document.querySelectorAll("[data-how]").forEach(function(b){b.addEventListener("click",function(){open(parseInt(b.getAttribute("data-how"),10))})});
closeBtn.addEventListener("click",close);
overlay.addEventListener("click",function(e){if(e.target===overlay)close()});
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!overlay.hidden)close()});
})();

/* v1.9.39 burger menu */
(function(){
var btn=document.getElementById("burgerBtn"),menu=document.getElementById("navMenu");
if(!btn||!menu)return;
function isOpen(){return btn.getAttribute("aria-expanded")==="true"}
function open(){menu.hidden=false;requestAnimationFrame(function(){menu.classList.add("open")});btn.setAttribute("aria-expanded","true")}
function close(){menu.classList.remove("open");btn.setAttribute("aria-expanded","false");setTimeout(function(){if(!isOpen())menu.hidden=true},180)}
btn.addEventListener("click",function(e){e.stopPropagation();isOpen()?close():open()});
menu.querySelectorAll("a").forEach(function(a){a.addEventListener("click",close)});
document.addEventListener("click",function(e){if(isOpen()&&!menu.contains(e.target)&&!btn.contains(e.target))close()});
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&isOpen()){close();btn.focus()}});
})();
