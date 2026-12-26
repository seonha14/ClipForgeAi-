(function(){
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- i18n ---------- */
  var dict = {
    id:{
      ctaTop:"Join Beta Tester", ctaHero:"Join Beta Tester",
      heroH1:'Satu video. <span class="a">Empat platform.</span> Tanpa upload <span class="hl">ulang-ulang.</span>',
      heroP:"UploadIn memposting videomu ke TikTok, YouTube Shorts, Instagram Reels, dan Facebook Reels — langsung, atau sesuai jadwal yang kamu atur.",
      stmtH2:"Di balik tiap postingan,<br>ada satu upload.",
      stmtP:"Hubungkan akunmu sekali saja. Setelah itu, satu kali upload cukup untuk semua platform tujuanmu.",
      flowH2:'Lihat alurnya, <span class="a">12 detik.</span>',
      flowP:"Dari satu upload sampai tayang di empat platform. Begini jalannya.",
      flowTag:"Alur UploadIn", schedBadge:"19.00 · terjadwal",
      cap1:"Hubungkan akunmu sekali saja.", cap2:"Upload satu video.",
      cap3:"Pilih mau tayang di mana saja.",
      cap4:"UploadIn postingkan — langsung atau terjadwal.",
      step1:"Hubungkan akun", step2:"Upload video",
      step3:"Pilih platform", step4:"Tayang terjadwal",
      featH2:'Cara kerjanya: di mana UploadIn <span class="a">menghemat waktumu.</span>',
      f1k:"Capek upload satu-satu?", f1h:"Upload Sekali, Posting ke Mana-mana",
      f1p:"Pilih videomu, centang mau posting ke mana saja, selesai. UploadIn yang mengantar ke TikTok, YouTube Shorts, Instagram Reels, dan Facebook Reels.",
      f2k:"Jam posting beda-beda?", f2h:"Jadwalkan, Biar UploadIn yang Jalan",
      f2p:"Atur jadwal tayang untuk tiap akun. Kamu bisa tidur, kerja, atau ngopi — videomu tetap tayang di jam yang kamu mau.",
      f3k:"Nggak tahu mana yang jalan?", f3h:"Pantau Semua dari Satu Dashboard",
      f3p:"Status tiap postingan dan statistik channel-mu terkumpul di satu tempat. Nggak perlu buka empat aplikasi buat cek satu video.",
      how:"Cara kerjanya", mockDrop:"TARUH VIDEOMU DI SINI", mockCal:"jadwal tayang",
      mockStat1:"platform tayang", mockStat2:"kali upload", mockStat3:"upload ulang",
      faqH2:"Pertanyaan yang paling sering ditanya", tabUmum:"Umum",
      q1:"UploadIn itu sebenarnya apa?",
      a1:"Alat sederhana buat posting video. Kamu upload satu video, UploadIn mempostingnya ke TikTok, YouTube Shorts, Instagram Reels, dan Facebook Reels — langsung atau terjadwal.",
      q2:"Akun siapa yang dipakai buat posting?",
      a2:"Akunmu sendiri. Kamu menghubungkan akunmu sekali saja, lalu UploadIn posting ke akun itu atas izinmu.",
      q3:"Platform apa saja yang didukung?",
      a3:"Empat platform video pendek: TikTok, YouTube Shorts, Instagram Reels, dan Facebook Reels. Kamu bebas memilih mau posting ke mana saja dari satu upload yang sama.",
      q4:"Bisa beda jam tayang tiap platform?",
      a4:"Bisa. Jadwal diatur per akun, jadi satu video yang sama bisa tayang di jam berbeda di tiap platform.",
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
        flow:"Ini alurnya. Dua belas detik, empat langkah, selesai.",
        join:"Isi formnya, nanti kami email begitu gelombangmu dibuka.",
        features:"Scroll terus — kartunya ganti sendiri. Keren, kan?",
        faq:"Masih ragu? Pertanyaan umum sudah kujawab di sini.",
        final:"Versi singkatnya: daftar beta, tunggu email, mulai posting. Tombolnya di situ."
      }
    },
    en:{
      ctaTop:"Join Beta Tester", ctaHero:"Join Beta Tester",
      heroH1:'One video. <span class="a">Four platforms.</span> No uploading <span class="hl">over and over.</span>',
      heroP:"UploadIn posts your video to TikTok, YouTube Shorts, Instagram Reels and Facebook Reels — right away, or on the schedule you set.",
      stmtH2:"Behind every post,<br>there is one upload.",
      stmtP:"Connect your accounts once. After that, a single upload is enough for every platform you choose.",
      flowH2:'Watch the flow, <span class="a">12 seconds.</span>',
      flowP:"From one upload to live on four platforms. Here is how it runs.",
      flowTag:"UploadIn flow", schedBadge:"19.00 · scheduled",
      cap1:"Connect your accounts once.", cap2:"Upload one video.",
      cap3:"Choose where it should go.",
      cap4:"UploadIn posts it — now or on schedule.",
      step1:"Connect accounts", step2:"Upload video",
      step3:"Choose platforms", step4:"Go live on schedule",
      featH2:'How it works: where UploadIn <span class="a">saves your time.</span>',
      f1k:"Tired of uploading one by one?", f1h:"Upload Once, Post Everywhere",
      f1p:"Pick your video, tick where it should go, done. UploadIn delivers it to TikTok, YouTube Shorts, Instagram Reels and Facebook Reels.",
      f2k:"Different posting times?", f2h:"Schedule It, UploadIn Runs It",
      f2p:"Set a publish time for each account. Sleep, work, grab a coffee — your video still goes live exactly when you planned.",
      f3k:"Not sure what actually posted?", f3h:"Watch Everything From One Dashboard",
      f3p:"Post status and your channel stats in one place. No opening four apps just to check on one video.",
      how:"How it works", mockDrop:"DROP YOUR VIDEO HERE", mockCal:"publish schedule",
      mockStat1:"platforms live", mockStat2:"single upload", mockStat3:"re-uploads",
      faqH2:"Questions everyone asks first", tabUmum:"General",
      q1:"What does UploadIn actually do?",
      a1:"It is a simple video posting tool. You upload one video, UploadIn posts it to TikTok, YouTube Shorts, Instagram Reels and Facebook Reels — instantly or on schedule.",
      q2:"Whose accounts does it post to?",
      a2:"Your own. You connect your accounts once, and UploadIn posts to them with your permission.",
      q3:"Which platforms are supported?",
      a3:"Four short-video platforms: TikTok, YouTube Shorts, Instagram Reels and Facebook Reels. You choose where each upload goes.",
      q4:"Can each platform have a different publish time?",
      a4:"Yes. Scheduling is per account, so the same video can go live at a different time on each platform.",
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
        flow:"Here is the flow. Twelve seconds, four steps, done.",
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
    lang = l;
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

  /* ---------- binary arrow art ---------- */
  var mask = [
    ".................##.................",
    "................####................",
    "...............######...............",
    "..............########..............",
    ".............##########.............",
    "............############............",
    "...........##############...........",
    "..........################..........",
    ".........##################.........",
    "........####################........",
    "...............######...............",
    "...............######...............",
    "...............######...............",
    "...............######...............",
    "...............######...............",
    "...............######...............",
    "..#####........................#####.",
    "..#####........................#####.",
    "..##################################",
    "...################################."
  ];
  var seed = 42;
  function rnd(){ seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
  var cells = [];
  var binEl = document.getElementById("binary");
  function renderBinary(){
    var html = "";
    cells = [];
    mask.forEach(function(row, y){
      row.split("").forEach(function(ch, x){
        if (ch === "#"){
          var amber = rnd() < 0.38;
          html += '<span class="' + (amber ? "y" : "b") + '">' + (rnd() < 0.5 ? "0" : "1") + "</span>";
          cells.push(cells.length);
        } else html += " ";
      });
      html += "\n";
    });
    binEl.innerHTML = html;
  }
  renderBinary();
  if (!reduced){
    var spans = null;
    setInterval(function(){
      if (!spans) spans = binEl.querySelectorAll("span");
      for (var i = 0; i < 26; i++){
        var s = spans[Math.floor(Math.random() * spans.length)];
        if (s) s.textContent = Math.random() < 0.5 ? "0" : "1";
      }
    }, 420);
  }

  /* ---------- binary wave ---------- */
  var wave = document.getElementById("wave");
  function drawWave(){
    var dpr = window.devicePixelRatio || 1;
    var w = wave.clientWidth, h = wave.clientHeight;
    wave.width = w * dpr; wave.height = h * dpr;
    var ctx = wave.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.font = "600 13px 'Geist Mono', monospace";
    ctx.textAlign = "center";
    var step = 17;
    for (var x = 6; x < w; x += step){
      var t = x / w;
      var y = h * 0.52 + Math.sin(t * Math.PI * 2.1 - 0.6) * h * 0.34 * (1 - t * 0.55);
      var fade = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI);
      ctx.globalAlpha = 0.12 + fade * 0.5;
      ctx.fillStyle = (Math.floor(x / step) % 3 === 0) ? "#b88600" : "#141310";
      ctx.fillText(((x / step) | 0) % 2 ? "1" : "0", x, y);
    }
    ctx.globalAlpha = 1;
  }
  drawWave();
  window.addEventListener("resize", drawWave);

  /* ---------- header state ---------- */
  var topbar = document.getElementById("topbar");
  function onScrollHeader(){
    topbar.classList.toggle("scrolled", window.scrollY > window.innerHeight * 0.72);
  }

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
  function onScrollFeatures(){
    var r = track.getBoundingClientRect();
    var total = track.offsetHeight - window.innerHeight;
    var p = Math.min(1, Math.max(0, -r.top / Math.max(1, total)));
    setSlide(Math.min(2, Math.floor(p * 3)));
  }
  dotBtns.forEach(function(b, i){
    b.addEventListener("click", function(){
      var top = track.getBoundingClientRect().top + window.scrollY;
      var total = track.offsetHeight - window.innerHeight;
      window.scrollTo({ top: top + total * (i / 3 + 0.08), behavior: reduced ? "auto" : "smooth" });
    });
  });

  var ticking = false;
  window.addEventListener("scroll", function(){
    if (!ticking){
      ticking = true;
      requestAnimationFrame(function(){
        onScrollHeader(); onScrollFeatures(); ticking = false;
      });
    }
  }, { passive:true });
  onScrollHeader(); onScrollFeatures();

  /* ---------- flow stage animation (12s loop) ---------- */
  var stage = document.getElementById("stage"),
      stageInner = document.getElementById("stageInner"),
      hub = document.getElementById("hub"),
      upFill = document.getElementById("upFill"),
      upPct = document.getElementById("upPct"),
      schedBadge = document.getElementById("schedBadge"),
      stageFill = document.getElementById("stageFill"),
      stageTime = document.getElementById("stageTime"),
      playBtn = document.getElementById("playBtn"),
      playIcon = document.getElementById("playIcon"),
      pchips = stage.querySelectorAll(".pchip"),
      plines = stage.querySelectorAll(".stage-lines line"),
      caps = document.querySelectorAll("#stageCap span"),
      flowSteps = document.querySelectorAll("#flowSteps .flow-step");
  var FLOW_LEN = 12, flowT = 0, flowPlaying = true, flowVisible = false, flowLast = null;

  function flowRender(t){
    var phase = Math.min(3, Math.floor(t / 3));
    caps.forEach(function(c, i){ c.classList.toggle("active", i === phase); });
    flowSteps.forEach(function(s, i){ s.classList.toggle("active", i === phase); });
    pchips.forEach(function(chip, i){
      chip.classList.toggle("on", t >= 0.35 + i * 0.5);
      chip.classList.toggle("done", t >= 6.25 + i * 0.65);
      chip.classList.toggle("live", t >= 9.7);
    });
    plines.forEach(function(line, i){
      line.classList.toggle("on", t >= 0.35 + i * 0.5);
    });
    hub.classList.toggle("uploading", t >= 3 && t < 6);
    var up = Math.min(1, Math.max(0, (t - 3.25) / 2.3));
    upFill.style.width = (up * 100).toFixed(1) + "%";
    upPct.textContent = Math.round(up * 100) + "%";
    schedBadge.classList.toggle("on", t >= 9.25);
    stageInner.classList.toggle("resetting", t >= 11.45);
    stageFill.style.width = (t / FLOW_LEN * 100).toFixed(1) + "%";
    var sec = Math.floor(t);
    stageTime.textContent = "0:" + (sec < 10 ? "0" : "") + sec + " / 0:12";
  }
  function flowTick(now){
    if (flowLast === null) flowLast = now;
    var dt = (now - flowLast) / 1000;
    flowLast = now;
    if (flowPlaying && flowVisible){
      flowT += dt;
      if (flowT >= FLOW_LEN) flowT -= FLOW_LEN;
      flowRender(flowT);
    }
    requestAnimationFrame(flowTick);
  }
  if (reduced){
    flowRender(11.2);
    playBtn.style.display = "none";
  } else {
    flowRender(0);
    requestAnimationFrame(flowTick);
    if ("IntersectionObserver" in window){
      new IntersectionObserver(function(entries){
        flowVisible = entries[0].isIntersecting;
        if (flowVisible) flowLast = null;
      }, { threshold: 0.35 }).observe(stage);
    } else {
      flowVisible = true;
    }
    playBtn.addEventListener("click", function(){
      flowPlaying = !flowPlaying;
      playIcon.textContent = flowPlaying ? "❚❚" : "▶";
      playBtn.setAttribute("aria-label", flowPlaying ? "Pause" : "Play");
      flowLast = null;
    });
  }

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

  /* ---------- cat buddy bubble per section ---------- */
  var bubbleClosed = false;
  document.getElementById("bubbleX").addEventListener("click", function(){
    bubbleClosed = true;
    bubble.classList.add("gone");
  });
  document.getElementById("buddyCat").addEventListener("click", function(){
    bubbleClosed = !bubbleClosed;
    bubble.classList.toggle("gone", bubbleClosed);
  });
  document.getElementById("menuBtn").addEventListener("click", function(){
    document.querySelector(".faq").scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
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

  /* ---------- beta form: POST /api/beta-join (forwards to Google Form) ---------- */
  var CONSENT = "Saya mengerti ini versi beta, masih bisa ada bug dan fitur bisa berubah, dan saya bersedia dihubungi untuk follow-up";
  document.getElementById("betaForm").addEventListener("submit", function(e){
    e.preventDefault();
    var form = e.target;
    var status = document.getElementById("formStatus");
    var btn = form.querySelector(".beta-submit");
    function checked(name){
      return Array.prototype.map.call(
        form.querySelectorAll('input[name="' + name + '"]:checked'),
        function(i){ return i.value; });
    }
    function radio(name){
      var el = form.querySelector('input[name="' + name + '"]:checked');
      return el ? (el.value === "yes" ? "Ya" : "Tidak") : "";
    }
    var platform = checked("platform"), fitur = checked("feature");
    function fail(msgId, msgEn){
      status.className = "form-status err";
      status.textContent = lang === "id" ? msgId : msgEn;
    }
    if (!platform.length) return fail("Pilih minimal satu platform ya.", "Pick at least one platform.");
    if (!fitur.length) return fail("Pilih minimal satu fitur yang kamu butuhkan.", "Pick at least one feature you need.");
    var payload = {
      email: form.email.value.trim(),
      whatsapp: form.whatsapp.value.trim(),
      niche: form.niche.value,
      platform: platform,
      videoPerMinggu: form.videosPerWeek.value,
      masalah: form.problem.value.trim(),
      fitur: fitur,
      laporBug: radio("reportBugs"),
      feedback: radio("feedback"),
      grup: radio("joinGroup"),
      persetujuan: CONSENT
    };
    btn.disabled = true;
    status.className = "form-status";
    status.textContent = lang === "id" ? "Mengirim…" : "Sending…";
    fetch("/api/beta-join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).then(function(r){
      return r.json().catch(function(){ return {}; }).then(function(data){
        if (!r.ok) throw new Error(data.error || "failed");
        status.className = "form-status ok";
        status.textContent = data.already
          ? (lang === "id" ? "Email ini sudah terdaftar. Kami email saat gelombangmu dibuka." : "This email is already registered. We will email you when your wave opens.")
          : (lang === "id" ? "Terdaftar. Kami email kamu begitu gelombangmu dibuka." : "You are in. We will email you when your wave opens.");
        form.reset();
      });
    }).catch(function(){
      fail("Gagal mengirim. Coba lagi, atau email support@uploadin.id.",
           "Could not send. Try again, or email support@uploadin.id.");
    }).then(function(){ btn.disabled = false; });
  });

  var savedLang = "en";
  try { savedLang = localStorage.getItem("uploadin-lang") || "en"; } catch (e) {}
  setLang(savedLang === "id" ? "id" : "en");
})();