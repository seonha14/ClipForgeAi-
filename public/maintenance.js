// UploadIn maintenance/join: language toggle + beta form.
// External file because CSP is script-src 'self' / script-src-attr 'none'
// (inline scripts and onclick handlers are blocked by the browser).
(function(){
"use strict";
var LANG='en';
function store(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function read(k){try{return localStorage.getItem(k)}catch(e){return null}}
function setLang(l){
  LANG=(l==='id')?'id':'en';
  document.documentElement.lang=LANG;
  store('uploadin-lang',LANG);
  var els=document.querySelectorAll('[data-en]');
  for(var i=0;i<els.length;i++){var v=els[i].getAttribute('data-'+LANG);if(v!==null)els[i].textContent=v;}
  var ph=document.querySelectorAll('[data-ph-en]');
  for(var j=0;j<ph.length;j++){ph[j].placeholder=ph[j].getAttribute('data-ph-'+LANG)||'';}
  var btns=document.querySelectorAll('[data-lang-btn]');
  for(var b=0;b<btns.length;b++){btns[b].classList.toggle('on',btns[b].getAttribute('data-lang-btn')===LANG);}
}
window.__uploadinSetLang=setLang;
var btns=document.querySelectorAll('[data-lang-btn]');
for(var b=0;b<btns.length;b++){
  (function(btn){btn.addEventListener('click',function(){setLang(btn.getAttribute('data-lang-btn'));});})(btns[b]);
}
setLang(read('uploadin-lang')||'en');

// Beta form (only on /join)
var form=document.getElementById('f');
if(!form)return;
var CONSENT="Saya mengerti ini versi beta, masih bisa ada bug dan fitur bisa berubah, dan saya bersedia dihubungi untuk follow-up";
function vals(id){var out=[],els=document.querySelectorAll('#'+id+' input:checked');for(var i=0;i<els.length;i++)out.push(els[i].value);return out;}
function val(id){var e=document.getElementById(id);return e?e.value:'';}
form.addEventListener('submit',function(e){
  e.preventDefault();
  var btn=document.getElementById('submit'),msg=document.getElementById('msg');
  btn.disabled=true;btn.textContent=(LANG==='id'?'Mengirim\u2026':'Sending\u2026');msg.className='msg';
  var body={email:val('email'),whatsapp:val('whatsapp'),niche:val('niche'),platform:vals('platform'),videoPerMinggu:val('videoPerMinggu'),masalah:val('masalah'),fitur:vals('fitur'),laporBug:val('laporBug'),feedback:val('feedback'),grup:val('grup'),persetujuan:document.getElementById('persetujuan').checked?CONSENT:''};
  fetch('/api/beta-join',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  .then(function(r){return r.json().catch(function(){return{}}).then(function(data){return{r:r,data:data}});})
  .then(function(x){
    if(!x.r.ok)throw new Error(x.data.error||(LANG==='id'?'Gagal mengirim, coba lagi ya.':'Sending failed, please try again.'));
    msg.className='msg ok';
    msg.textContent=x.data.already?(LANG==='id'?'Kamu sudah terdaftar! Cek email kamu, kami hubungi kalau gelombangmu dibuka.':'You are already registered! Check your email, we will contact you when your wave opens.'):(LANG==='id'?'Sudah terdaftar! Cek email kamu, kami hubungi kalau gelombangmu dibuka.':'You are registered! Check your email, we will contact you when your wave opens.');
    form.reset();msg.scrollIntoView({behavior:'smooth'});
  })
  .catch(function(err){msg.className='msg err';msg.textContent=''+err.message;})
  .then(function(){btn.disabled=false;btn.textContent='Join Beta Tester';});
});
})();
