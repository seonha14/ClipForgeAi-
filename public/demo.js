
"use strict";
/* ================= Icons (lucide-style) ================= */
var P = {
  dashboard:'<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  link2:'<path d="M9 17H7A5 5 0 0 1 7 7h2"/><path d="M15 7h2a5 5 0 1 1 0 10h-2"/><path d="M8 12h8"/>',
  library:'<path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/>',
  chart:'<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  user:'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  bag:'<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  lock:'<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  arrowUp:'<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>',
  gear:'<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  youtube:'<path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/><path d="m10 15 5-3-5-3z"/>',
  music:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  instagram:'<rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><path d="M17.5 6.5h.01"/>',
  facebook:'<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  play:'<path d="M6 3l14 9-14 9V3z"/>',
  trash:'<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  refresh:'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  checkC:'<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  xC:'<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/>',
  alert:'<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  calendar:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  zap:'<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  type:'<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>',
  search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  filter:'<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>',
  edit:'<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  archive:'<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  recycle:'<path d="m7 19-4.3-4.3a2.4 2.4 0 0 1 0-3.4l2.6-2.6"/><path d="m17 5 4.3 4.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  history:'<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  video:'<path d="m22 8-6 4 6 4V8Z"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
  crown:'<path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7z"/><path d="M5 20h14"/>',
  users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  send:'<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  repeat:'<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  percent:'<path d="M19 5 5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  activity:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  shield:'<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  power:'<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8"/>',
  moon:'<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
  external:'<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  msg:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  help:'<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  fileVideo:'<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m10 11 5 3-5 3v-6z"/>',
  info:'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  check:'<path d="M20 6 9 17l-5-5"/>',
  copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>',
  loader:'<path d="M21 12a9 9 0 1 1-6.2-8.56"/>',
  warn:'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>'
};
function ic(name, size, cls){
  return '<svg width="'+(size||18)+'" height="'+(size||18)+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"'+(cls?' class="'+cls+'"':'')+'>'+P[name]+'</svg>';
}

/* ================= Data (generic demo seed) ================= */
var PLATFORMS = [
  {id:'youtube', label:'YouTube Shorts', short:'YouTube', solid:'var(--yt-solid)', dot:'#ff0000',
   badgeBg:'var(--yt-solid)', badgeLabel:'YOUTUBE', chart:'#ff0000', chartGrad:null, fill:'rgba(255,0,0,.10)'},
  {id:'tiktok', label:'TikTok', short:'TikTok', solid:'var(--tt-solid)', dot:'#111111',
   badgeBg:'var(--tt-solid)', badgeLabel:'TIKTOK', chart:'#fe2c55', chartGrad:['#00b8c4','#fe2c55'], fill:'rgba(254,44,85,.10)'},
  {id:'instagram', label:'Instagram Reels', short:'Instagram', solid:'var(--ig-grad)', dot:'linear-gradient(45deg,#feda75,#fa7e1e,#d62976,#962fbf)',
   badgeBg:'var(--ig-grad)', badgeLabel:'INSTAGRAM', chart:'#d62976', chartGrad:['#fa7e1e','#d62976','#962fbf'], fill:'rgba(214,41,118,.10)'},
  {id:'facebook', label:'Facebook Reels', short:'Facebook', solid:'var(--fb-solid)', dot:'#1877f2',
   badgeBg:'var(--fb-solid)', badgeLabel:'FACEBOOK', chart:'#1877f2', chartGrad:null, fill:'rgba(24,119,242,.10)'}
];
/* Logo brand asli, sederhana: glyph putih di tile warna brand.
   YouTube play merah, TikTok note hitam, Instagram kamera
   gradasi, Facebook f biru. Warna brand hanya di tile ini. */
var BRAND_GLYPH = {
  youtube:'<path fill="#ffffff" d="M21.58 7.19a2.5 2.5 0 0 0-1.76-1.77C18.25 5 12 5 12 5s-6.25 0-7.82.42A2.5 2.5 0 0 0 2.42 7.2 26.2 26.2 0 0 0 2 12a26.2 26.2 0 0 0 .42 4.81 2.5 2.5 0 0 0 1.76 1.77C5.75 19 12 19 12 19s6.25 0 7.82-.42a2.5 2.5 0 0 0 1.76-1.77A26.2 26.2 0 0 0 22 12a26.2 26.2 0 0 0-.42-4.81zM10 15.13V8.87L15.5 12z"/>',
  tiktok:'<path fill="#ffffff" d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.3-.05.6 0 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.04-.1z"/>',
  instagram:'<g fill="none" stroke="#ffffff" stroke-width="2"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><circle cx="12" cy="12" r="3.8"/></g><circle cx="17.2" cy="6.8" r="1.3" fill="#ffffff"/>',
  facebook:'<path fill="#ffffff" d="M24 12.07C24 5.45 18.63.07 12 .07S0 5.45 0 12.07c0 5.99 4.39 10.95 10.13 11.85v-8.38H7.08v-3.47h3.05V9.43c0-3.01 1.79-4.67 4.53-4.67 1.31 0 2.69.24 2.69.24v2.95h-1.52c-1.49 0-1.95.93-1.95 1.87v2.25h3.33l-.53 3.47h-2.8v8.38C19.61 23.02 24 18.06 24 12.07z"/>'
};
function platLogo(p, tile){
  tile = tile || 32;
  var g = Math.round(tile * 0.72);
  return '<span aria-hidden="true" style="display:inline-flex;align-items:center;justify-content:center;width:'+tile+'px;height:'+tile+'px;border-radius:'+Math.round(tile*0.3)+'px;background:'+p.solid+';flex:none">' +
    '<svg width="'+g+'" height="'+g+'" viewBox="0 0 24 24">'+BRAND_GLYPH[p.id]+'</svg></span>';
}
function platIcon(p, size){
  return platLogo(p, Math.max(18, (size || 16) + 6));
}
function plat(id){ for(var i=0;i<PLATFORMS.length;i++) if(PLATFORMS[i].id===id) return PLATFORMS[i]; return PLATFORMS[0]; }
var SOLIDS = ['#e5e5e3','#d4d4d2','#f0f0ee','#c9c9c7','#dededb','#ececea'];
var H = 3600e3, D = 24*H;
function seed(){
  var now = Date.now();
  var tomorrow = new Date(now + D); tomorrow.setHours(12,0,0,0);
  return {
    accounts:[
      {id:'acc-yt-1', platform:'youtube', name:'Sanha', username:'sanhacreator', status:'active', followers:128400, videos:342, views:2840000, connectedAt:now-180*D},
      {id:'acc-yt-2', platform:'youtube', name:'Sanha Clips', username:'sanhaclips', status:'active', followers:18200, videos:96, views:412000, connectedAt:now-90*D},
      {id:'acc-tt-1', platform:'tiktok', name:'Sanha', username:'sanha.creator', status:'active', followers:256800, videos:518, views:5920000, connectedAt:now-160*D},
      {id:'acc-tt-2', platform:'tiktok', name:'Sanha Backup', username:'sanha.backup', status:'expired', followers:9400, videos:61, views:188000, connectedAt:now-120*D},
      {id:'acc-ig-1', platform:'instagram', name:'Sanha', username:'sanha.creator', status:'active', followers:89400, videos:287, views:1730000, connectedAt:now-140*D},
      {id:'acc-fb-1', platform:'facebook', name:'Sanha Official', username:'sanhaofficial', status:'active', followers:45200, videos:198, views:864000, connectedAt:now-110*D}
    ],
    queue:[
      {id:'q1', title:'Podcast moment nobody saw coming', platform:'tiktok', account:'Sanha', at:now+2*H+14*60e3, status:'queued', grad:0},
      {id:'q2', title:'Podcast moment nobody saw coming', platform:'youtube', account:'Sanha', at:now+2*H+24*60e3, status:'queued', grad:0},
      {id:'q3', title:'Behind the scenes: studio tour', platform:'instagram', account:'Sanha', at:tomorrow.getTime(), status:'queued', grad:2},
      {id:'q4', title:'Behind the scenes: studio tour', platform:'facebook', account:'Sanha Official', at:tomorrow.getTime()+10*60e3, status:'queued', grad:2},
      {id:'q5', title:'Morning routine that actually works', platform:'youtube', account:'Sanha Clips', at:now-2*60e3, status:'uploading', grad:3},
      {id:'q6', title:'5 editing tricks in 60 seconds', platform:'tiktok', account:'Sanha', at:now-D+3*H, status:'published', grad:1, priv:true},
      {id:'q7', title:'5 editing tricks in 60 seconds', platform:'youtube', account:'Sanha', at:now-D+3*H+10*60e3, status:'published', grad:1},
      {id:'q8', title:'Q&A: your questions answered', platform:'instagram', account:'Sanha', at:now-2*D, status:'published', grad:4},
      {id:'q9', title:'Weekly recap: best clips', platform:'facebook', account:'Sanha Official', at:now-3*D, status:'failed', grad:5, error:'Token expired — reconnect the account', retry:2},
      {id:'q10', title:'Studio setup tour 2026', platform:'facebook', account:'Sanha Official', at:now-4*D, status:'published', grad:3}
    ],
    library:[
      {id:'l1', title:'Podcast moment nobody saw coming', desc:'The reaction at the end says it all. Full episode linked in bio.', tags:['podcast','clip','viral'], platforms:['tiktok','youtube'], status:'queued', createdAt:now-2*H, grad:0},
      {id:'l2', title:'Behind the scenes: studio tour', desc:'A quick look at where every video gets made.', tags:['bts','studio'], platforms:['instagram','facebook'], status:'queued', createdAt:now-5*H, grad:2},
      {id:'l3', title:'Morning routine that actually works', desc:'No 4am club, just a routine that sticks.', tags:['routine','productivity'], platforms:['youtube'], status:'processing', createdAt:now-26*H, grad:3},
      {id:'l4', title:'5 editing tricks in 60 seconds', desc:'Five cuts that make any clip feel faster.', tags:['editing','tutorial','shorts'], platforms:['tiktok','youtube'], status:'posted', createdAt:now-D, grad:1},
      {id:'l5', title:'Q&A: your questions answered', desc:'Answering the most asked questions from last week.', tags:['qna','community'], platforms:['instagram'], status:'posted', createdAt:now-2*D, grad:4},
      {id:'l6', title:'Weekly recap: best clips', desc:'The best moments from this week in one video.', tags:['recap','weekly'], platforms:['facebook'], status:'failed', createdAt:now-3*D, grad:5},
      {id:'l7', title:'Studio setup tour 2026', desc:'Every light, mic and camera I use right now.', tags:['setup','gear'], platforms:['facebook','youtube'], status:'posted', createdAt:now-4*D, grad:3},
      {id:'l8', title:'Answering comments with clips', desc:'Your comments, turned into videos.', tags:['comments','series'], platforms:['tiktok','instagram'], status:'posted', createdAt:now-6*D, grad:0}
    ],
    activity:[
      {status:'posted', title:'5 editing tricks in 60 seconds', message:'Published to YouTube Shorts', platform:'youtube', at:now-D+3*H+10*60e3},
      {status:'posted', title:'5 editing tricks in 60 seconds', message:'Published to TikTok (private)', platform:'tiktok', at:now-D+3*H},
      {status:'posted', title:'Q&A: your questions answered', message:'Published to Instagram Reels', platform:'instagram', at:now-2*D},
      {status:'error', title:'Weekly recap: best clips', message:'Facebook Reels publish failed: token expired', platform:'facebook', at:now-3*D},
      {status:'posted', title:'Studio setup tour 2026', message:'Published to Facebook Reels', platform:'facebook', at:now-4*D}
    ],
    pub:{
      requests:48, attempts:132, published:121, failed:11,
      daily:[ [3,0],[4,1],[5,0],[4,0],[6,1],[7,0],[5,1],[6,0],[8,1],[7,0],[6,2],[8,1],[9,0],[7,1] ],
      byPlatform:{ youtube:[38,36,2], tiktok:[41,37,4], instagram:[29,26,3], facebook:[24,22,2] }
    },
    groups:[{id:'g1', name:'Main channels', accountIds:['acc-yt-1','acc-tt-1','acc-ig-1','acc-fb-1']}],
    settings:{ delay:true, retention:true },
    nextId:100
  };
}
var state = seed();
var ANALYTICS = {
  youtube:{ likes:184200, comments:12640, top:[
    {title:'5 editing tricks in 60 seconds', views:486200, likes:31200, at:Date.now()-D},
    {title:'Studio setup tour 2026', views:298400, likes:18900, at:Date.now()-4*D},
    {title:'Morning routine that actually works', views:187600, likes:12400, at:Date.now()-9*D},
    {title:'Podcast moment nobody saw coming', views:142800, likes:9800, at:Date.now()-12*D},
    {title:'Answering comments with clips', views:96400, likes:6100, at:Date.now()-6*D} ],
    daily:[8200,9100,8600,10400,11800,13200,12400,11900,13800,14600,13900,15200,16100,15800] },
  tiktok:{ likes:412800, comments:28400, top:[
    {title:'Podcast moment nobody saw coming', views:892400, likes:68400, at:Date.now()-2*D},
    {title:'5 editing tricks in 60 seconds', views:654200, likes:49100, at:Date.now()-D},
    {title:'Answering comments with clips', views:421800, likes:29800, at:Date.now()-6*D},
    {title:'Q&A: your questions answered', views:286400, likes:18200, at:Date.now()-8*D},
    {title:'Morning routine that actually works', views:198600, likes:12400, at:Date.now()-11*D} ],
    daily:[18400,20100,19200,22600,24800,27900,26400,25100,28600,30200,29400,31800,33600,32900] },
  instagram:{ likes:98600, comments:7200, top:[
    {title:'Q&A: your questions answered', views:214800, likes:16400, at:Date.now()-2*D},
    {title:'Behind the scenes: studio tour', views:168200, likes:12800, at:Date.now()-7*D},
    {title:'Answering comments with clips', views:124600, likes:9100, at:Date.now()-6*D},
    {title:'5 editing tricks in 60 seconds', views:98400, likes:7200, at:Date.now()-D},
    {title:'Studio setup tour 2026', views:76200, likes:5400, at:Date.now()-4*D} ],
    daily:[6200,6800,6400,7300,8100,9200,8800,8400,9600,10200,9900,10800,11400,11100] },
  facebook:{ likes:null, comments:3900, top:[
    {title:'Studio setup tour 2026', views:96400, likes:null, at:Date.now()-4*D},
    {title:'Behind the scenes: studio tour', views:78200, likes:null, at:Date.now()-7*D},
    {title:'Weekly recap: best clips', views:54600, likes:null, at:Date.now()-3*D},
    {title:'Morning routine that actually works', views:42800, likes:null, at:Date.now()-9*D},
    {title:'Q&A: your questions answered', views:36400, likes:null, at:Date.now()-2*D} ],
    daily:[3100,3400,3200,3700,4100,4600,4400,4200,4800,5100,4900,5400,5700,5600] }
};
var PLATFORM_META = {
  youtube:{title:'YouTube analytics.', description:'Review the current audience snapshot across your YouTube channels, plus daily views and your latest or top-performing videos.', note:'YouTube analytics are estimates and can lag public counters by up to two days.'},
  tiktok:{title:'TikTok analytics.', description:'Review the current audience snapshot across your TikTok accounts, plus your latest or top-performing videos.', note:'TikTok profile metrics are current totals captured when analytics was fetched; the selected date range does not change these totals.'},
  instagram:{title:'Instagram analytics.', description:'Review the current audience snapshot across your Instagram accounts, plus your latest or top-performing videos.', note:'Instagram profile metrics are current totals captured when analytics was fetched; the selected date range does not change these totals. Video totals count Reels and video posts.'},
  facebook:{title:'Facebook analytics.', description:'Review the current audience snapshot across your Facebook Pages, plus your latest or top-performing videos.', note:'Facebook Page metrics are current totals captured when analytics was fetched; the selected date range does not change these totals. Views are a 28-day total from Page insights.'}
};

/* ================= Helpers ================= */
function $(s){ return document.querySelector(s); }
function $$(s){ return Array.prototype.slice.call(document.querySelectorAll(s)); }
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function fmt(n){ return n == null ? '—' : Number(n).toLocaleString('en-US'); }
var MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function pad(n){ return (n < 10 ? '0' : '') + n; }
function fmtWhen(ts){ var d = new Date(ts); return MONTHS[d.getMonth()] + ' ' + pad(d.getDate()) + ' • ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function fmtDate(ts){ var d = new Date(ts); return MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear(); }
function fmtTime(ts){ var d = new Date(ts); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function toast(msg){
  var t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(function(){ t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(function(){ t.remove(); }, 320); }, 3400);
}
function thumbHtml(grad, size, platformId){
  var dot = platformId ? plat(platformId).dot : '#ffd600';
  return '<div class="thumb" style="width:'+size+'px;height:'+size+'px;background:'+SOLIDS[grad % SOLIDS.length]+';color:#111111">'+ic('play', Math.round(size*0.34))+'<span style="position:absolute;top:6px;right:6px;width:8px;height:8px;border-radius:50%;background:'+dot+';border:1px solid rgba(0,0,0,.12)"></span></div>';
}
function badge(variant, text, style){
  return '<span class="badge '+variant+'"'+(style?' style="'+style+'"':'')+'>'+esc(text)+'</span>';
}
function openModal(title, bodyHtml, footHtml, maxW){
  $('#modal-root').innerHTML =
    '<div class="modal-back" id="modal-back"><div class="modal" role="dialog" aria-modal="true" aria-label="'+esc(title)+'" style="max-width:'+(maxW||560)+'px">' +
    '<div class="modal-head"><h3>'+esc(title)+'</h3><button class="x-btn" id="modal-x" aria-label="Close">'+ic('x',16)+'</button></div>' +
    '<div class="modal-body">'+bodyHtml+'</div>' +
    (footHtml ? '<div class="modal-foot">'+footHtml+'</div>' : '') +
    '</div></div>';
  $('#modal-x').addEventListener('click', closeModal);
  $('#modal-back').addEventListener('click', function(e){ if(e.target === this) closeModal(); });
}
function closeModal(){ $('#modal-root').innerHTML = ''; }
document.addEventListener('keydown', function(e){ if(e.key === 'Escape') closeModal(); });
function confirmModal(title, body, confirmLabel, onConfirm){
  openModal(title, '<p style="margin:0;font-size:14px;font-weight:500;line-height:1.6">'+body+'</p>',
    '<button class="btn-soft" id="cf-cancel" style="padding:12px 20px;font-size:14px">Cancel</button>' +
    '<button id="cf-ok" style="padding:12px 20px;font-size:14px;font-weight:700;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow-sm)">'+esc(confirmLabel)+'</button>');
  $('#cf-cancel').addEventListener('click', closeModal);
  $('#cf-ok').addEventListener('click', function(){ closeModal(); onConfirm(); });
}
var chartSeq = 0;
function lineChart(series, labels, height){
  var W = 720, Hh = height || 260, padL = 34, padR = 10, padT = 12, padB = 26;
  var max = 0;
  series.forEach(function(s){ s.data.forEach(function(v){ if(v > max) max = v; }); });
  max = Math.max(4, Math.ceil(max * 1.15));
  var n = series[0].data.length;
  function X(i){ return padL + (W - padL - padR) * (n === 1 ? 0.5 : i / (n - 1)); }
  function Y(v){ return padT + (Hh - padT - padB) * (1 - v / max); }
  var out = '<svg viewBox="0 0 '+W+' '+Hh+'" style="width:100%;height:auto" role="img" aria-label="Line chart">';
  for(var g = 0; g <= 4; g++){
    var v = max * g / 4, y = Y(v);
    out += '<line x1="'+padL+'" y1="'+y+'" x2="'+(W-padR)+'" y2="'+y+'" stroke="currentColor" stroke-opacity=".12" stroke-dasharray="3 3"/>';
    out += '<text x="'+(padL-6)+'" y="'+(y+3)+'" text-anchor="end" font-size="10" font-weight="700" fill="currentColor" fill-opacity=".55">'+(v >= 1000 ? Math.round(v/100)/10+'k' : Math.round(v))+'</text>';
  }
  labels.forEach(function(l, i){
    if(n > 8 && i % 2 === 1) return;
    out += '<text x="'+X(i)+'" y="'+(Hh-6)+'" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" fill-opacity=".55">'+esc(l)+'</text>';
  });
  series.forEach(function(s, si){
    var pts = s.data.map(function(v, i){ return X(i).toFixed(1) + ',' + Y(v).toFixed(1); }).join(' ');
    var stroke = s.color, fillPaint = s.fill || null;
    if(s.gradient && s.gradient.length){
      var gid = 'lcg' + (++chartSeq);
      var stops = s.gradient.map(function(c, ci){
        return '<stop offset="'+Math.round(ci / (s.gradient.length - 1) * 100)+'%" stop-color="'+c+'"/>';
      }).join('');
      out += '<defs><linearGradient id="'+gid+'" x1="0" y1="0" x2="1" y2="0">'+stops+'</linearGradient></defs>';
      stroke = 'url(#' + gid + ')';
      if(fillPaint === 'gradient') fillPaint = 'url(#' + gid + ')';
    }
    if(fillPaint){
      var base = Y(0).toFixed(1);
      out += '<polygon points="'+X(0).toFixed(1)+','+base+' '+pts+' '+X(n-1).toFixed(1)+','+base+'" fill="'+fillPaint+'"'+(s.fillOpacity != null ? ' fill-opacity="'+s.fillOpacity+'"' : '')+'/>';
    }
    out += '<polyline points="'+pts+'" fill="none" stroke="'+stroke+'" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"'+(s.dash?' stroke-dasharray="6 5"':'')+'/>';
    s.data.forEach(function(v, i){
      out += '<circle cx="'+X(i)+'" cy="'+Y(v)+'" r="7" fill="transparent"><title>'+esc(s.name)+': '+fmt(v)+(labels[i] ? ' · ' + esc(labels[i]) : '')+'</title></circle>';
    });
  });
  return out + '</svg>';
}
function dayLabels(n){
  var out = [], now = new Date();
  for(var i = n - 1; i >= 0; i--){
    var d = new Date(now.getTime() - i * D);
    out.push(MONTHS[d.getMonth()] + ' ' + d.getDate());
  }
  return out;
}

/* ================= Shell + router ================= */
var NAV = [
  {id:'dashboard', name:'Dashboard', short:'Dashboard', icon:'dashboard'},
  {id:'upload', name:'Upload Center', short:'Upload', icon:'upload'},
  {id:'queue', name:'Distribution Queue', short:'Queue', icon:'clock'},
  {id:'accounts', name:'Connected Accounts', short:'Accounts', icon:'link2'},
  {id:'library', name:'Content Library', short:'Library', icon:'library'},
  {id:'analytics', name:'Analytics', short:'Analytics', icon:'chart'},
  {id:'profile', name:'Profile', short:'Profile', icon:'user'},
  {id:'billing', name:'Billing', short:'Billing', icon:'bag', frozen:true}
];
var page = 'dashboard';
var PAGES = {};
function renderShell(){
  $('#sidebar').innerHTML =
    '<div class="side-logo"><button id="side-logo-btn" style="display:flex;align-items:center;gap:10px" aria-label="UploadIn — back to landing">' +
      '<span class="mark"><img src="data:image/png;base64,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" alt=""></span>' +
      '<span class="wordmark">Upload<span class="in">In</span><sup class="reg" aria-hidden="true">®</sup></span></button></div>' +
    '<nav class="side-nav">' + NAV.map(function(n){
      if(n.frozen) return '<span class="nav-item frozen" title="Coming soon" aria-disabled="true">'+ic(n.icon,18)+'<span class="lbl">'+n.name+'</span><span style="padding:2px 6px;border-radius:10px;font-size:8px;font-weight:700;text-transform:uppercase;letter-spacing:.12em;border:1px solid var(--line);color:var(--grey);white-space:nowrap">Coming soon</span><span class="lock">'+ic('lock',14)+'</span></span>';
      return '<button class="nav-item'+(page===n.id?' active':'')+'" data-nav="'+n.id+'">'+ic(n.icon,18)+'<span class="lbl">'+n.name+'</span></button>';
    }).join('') + '</nav>' +
    '<div class="side-foot"><div class="side-user"><div class="avatar purple">S</div><div style="min-width:0"><div class="nm">Sanha</div><div class="rl">Pro Account</div></div></div></div>';
  $('#topbar').innerHTML =
    '<div class="head-left"><span class="mark"><img src="data:image/png;base64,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" alt=""></span>' +
    '<span class="wordmark">Upload<span class="in">In</span><sup class="reg" aria-hidden="true">®</sup></span>' +
    '<span class="ver-badge">v1.9.53</span><span class="demo-badge">Demo</span></div>' +
    '<nav class="head-links" aria-label="UploadIn site">' +
      '<a class="head-link" href="https://uploadin.id/">&#8592; Landing</a>' +
      '<a class="head-link primary" href="https://uploadin.id/join">Join Beta</a>' +
    '</nav>' +
    '<div class="head-right">' +
      '<button class="icon-btn" id="head-upload" aria-label="Create Content" title="Create Content">'+ic('arrowUp',20)+'</button>' +
      '<button class="icon-btn" id="head-theme" aria-label="Toggle dark / light theme" title="Theme">'+ic(document.documentElement.getAttribute('data-theme')==='dark'?'sun':'moon',19)+'</button>' +
      '<button class="icon-btn" id="head-settings" aria-label="Settings" title="Settings">'+ic('gear',20)+'</button>' +
      '<div class="head-user"><div class="avatar orange">S<span class="dot"></span></div>' +
      '<div class="who"><div class="nm">Sanha</div><div class="rl">Pro Creator</div></div></div>' +
    '</div>';
  $('#bottomnav').innerHTML = '<div class="grid8">' + NAV.map(function(n){
    if(n.frozen) return '<button class="frozen" disabled aria-disabled="true" title="Coming soon"><span class="icwrap">'+ic(n.icon,20)+'<span class="lock">'+ic('lock',10)+'</span></span><span class="bl">'+n.short+'</span></button>';
    return '<button data-nav="'+n.id+'" class="'+(page===n.id?'active':'')+'"'+(page===n.id?' aria-current="page"':'')+'>'+ic(n.icon,20)+'<span class="bl">'+n.short+'</span></button>';
  }).join('') + '</div>';
  $$('[data-nav]').forEach(function(b){ b.addEventListener('click', function(){ go(b.getAttribute('data-nav')); }); });
  $('#side-logo-btn').addEventListener('click', function(){ go('dashboard'); });
  $('#head-upload').addEventListener('click', function(){ go('upload'); });
  $('#head-settings').addEventListener('click', function(){ go('settings'); });
  $('#head-theme').addEventListener('click', function(){
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    document.documentElement.setAttribute('data-theme', dark ? 'light' : 'dark');
    renderShell();
    toast(dark ? 'Light theme' : 'Dark theme');
  });
}
function go(id){
  page = id;
  renderShell();
  PAGES[id]();
  $('#content').scrollTop = 0;
}
function rerender(){ renderShell(); PAGES[page](); }
$$('[data-legal]').forEach(function(a){
  a.addEventListener('click', function(e){ e.preventDefault(); toast(a.getAttribute('data-legal') + ' page lives on uploadin.id — this is the demo app.'); });
});
$('#yr').textContent = new Date().getFullYear();

/* ================= Shared state actions ================= */
function addActivity(status, title, message, platform){
  state.activity.unshift({status:status, title:title, message:message, platform:platform || null, at:Date.now()});
}
function publishItem(item, done){
  item.status = 'uploading'; delete item.error;
  if(page === 'queue' || page === 'dashboard') rerender();
  setTimeout(function(){
    item.status = 'published'; item.at = Date.now();
    state.pub.attempts++; state.pub.published++;
    state.pub.daily[state.pub.daily.length-1][0]++;
    state.pub.byPlatform[item.platform][0]++; state.pub.byPlatform[item.platform][1]++;
    addActivity('posted', item.title, 'Published to ' + plat(item.platform).label + (item.priv ? ' (private)' : ''), item.platform);
    var lib = state.library.filter(function(l){ return l.title === item.title; })[0];
    if(lib && lib.status !== 'posted') lib.status = 'posted';
    toast('Published to ' + plat(item.platform).label + ' (demo simulation)');
    if(done) done();
    rerender();
  }, 2600);
}
function removeQueueItem(item){
  confirmModal('Remove from Queue?', 'Remove &ldquo;' + esc(item.title) + '&rdquo; from the Distribution Queue? This only affects the demo data on this page.', 'Remove', function(){
    state.queue = state.queue.filter(function(q){ return q.id !== item.id; });
    toast('Removed from queue');
    rerender();
  });
}
function connectedAccounts(){ return state.accounts; }
function activeAccounts(){ return state.accounts.filter(function(a){ return a.status === 'active'; }); }

/* ================= Dashboard ================= */
var timerInt = null;
PAGES.dashboard = function(){
  var active = activeAccounts().length, total = state.accounts.length;
  var platformsActive = PLATFORMS.filter(function(p){ return state.accounts.some(function(a){ return a.platform === p.id && a.status === 'active'; }); }).length;
  var inactive = total - active;
  var uploadsPeriod = state.pub.published;
  var rate = state.pub.attempts ? Math.round(state.pub.published / state.pub.attempts * 100) : null;
  var upcoming = state.queue.filter(function(q){ return ['queued','uploading','failed'].indexOf(q.status) >= 0; })
    .sort(function(a,b){ return a.at - b.at; }).slice(0,5);
  var processing = state.queue.some(function(q){ return q.status === 'uploading'; });

  function statCard(label, icon, value, sub){
    /* Pola benar: kartu putih, kuning hanya di background ikon. */
    return '<div class="card stat-card"><div class="stat-top"><p class="stat-label" style="margin:0">'+label+'</p><div class="stat-ic">'+ic(icon,16)+'</div></div>' +
      '<div class="stat-val">'+value+'</div>' + (sub ? '<p class="stat-sub">'+sub+'</p>' : '') + '</div>';
  }
  var pubStats = [
    statCard('Requests','send',fmt(state.pub.requests)),
    statCard('Attempts','repeat',fmt(state.pub.attempts)),
    statCard('Published','checkC',fmt(state.pub.published)),
    statCard('Failed','xC',fmt(state.pub.failed)),
    statCard('Success rate','percent', rate === null ? '--' : rate + '%')
  ].join('');

  $('#page').innerHTML =
  '<div class="stack gap10">' +
    '<div class="stack gap6">' +
      '<div class="sec-head" style="margin-bottom:0"><h1>Workspace overview.</h1>' +
      '<p>Track your publishing activity and account health from one place. Manage connections in Connected Accounts.</p></div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:16px">' +
        '<button class="btn-primary" id="d-create" style="padding:16px 24px;font-size:16px;width:100%;max-width:100%">Create New Post</button>' +
        '<button class="btn-white" id="d-manage" style="padding:16px 24px;font-size:16px">Manage Social Accounts</button>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:16px">' +
        '<div class="card" style="padding:12px 20px;display:flex;align-items:center;gap:16px">' +
          '<div style="padding:8px;background:var(--yellow);border-radius:16px;color:#141310">'+ic('clock',18,processing?'spin':'')+'</div>' +
          '<div><p style="margin:0;font-size:10px;font-weight:700;color:var(--grey);text-transform:uppercase;letter-spacing:.1em">Next Post In</p>' +
          '<p class="mono" id="next-timer" style="margin:0;font-size:14px;font-weight:700">—</p></div>' +
        '</div>' +
      '</div>' +
    '</div>' +

    '<div class="stack gap6"><h3 class="kicker" style="margin:0">Workspace status</h3>' +
      '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:24px">' +
        statCard('Current plan','crown','Free','No billing yet') +
        statCard('Uploads this period','upload',fmt(uploadsPeriod),'published') +
        statCard('Connected accounts','users',active + ' / ' + total, (inactive === 0 ? 'No inactive accounts' : inactive + ' inactive') + ' · <button class="link-purple" id="d-manage2" style="font-size:12px">Manage</button>') +
        statCard('Platforms active','grid',platformsActive + ' / 4','platforms with an active account') +
      '</div></div>' +

    '<div class="stack gap6">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:16px">' +
        '<div><h3 style="margin:0;font-size:20px;font-weight:700">Publishing analytics</h3>' +
        '<p class="small-bold mut" style="margin:2px 0 0">Publishing outcomes for the last 30 days.</p></div>' +
      '</div>' +
      '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:24px">' + pubStats + '</div>' +
      '<div class="card" style="padding:32px">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:24px">' +
          '<div><h3 style="margin:0;font-size:20px;font-weight:700">Published vs failed</h3>' +
          '<p class="small-bold mut" style="margin:2px 0 0">Daily attempts in UTC. Today is a partial day.</p></div>' +
          '<span style="font-size:10px;font-weight:700;color:var(--faint);text-transform:uppercase;letter-spacing:.1em">All platforms</span>' +
        '</div>' +
        lineChart([
          {name:'Published', color:'currentColor', fill:'rgba(255,214,0,.35)', data:state.pub.daily.map(function(d){ return d[0]; })},
          {name:'Failed', color:'#e02424', dash:true, data:state.pub.daily.map(function(d){ return d[1]; })}
        ], dayLabels(state.pub.daily.length), 280) +
        '<div style="display:flex;align-items:center;justify-content:center;gap:24px;margin-top:16px">' +
          '<span style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--grey)"><span style="width:12px;height:12px;border-radius:50%;background:#e02424"></span>Failed</span>' +
          '<span style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--grey)"><span style="width:12px;height:12px;border-radius:50%;background:var(--yellow);border:1px solid rgba(0,0,0,.2)"></span>Published</span>' +
        '</div>' +
      '</div>' +
      '<div class="stack gap6">' +
        '<div><h3 style="margin:0;font-size:20px;font-weight:700">By platform</h3>' +
        '<p class="small-bold mut" style="margin:2px 0 0">Publishing outcomes per platform in this period.</p></div>' +
        '<div class="card" style="padding:24px"><table><thead><tr><th>Platform</th><th class="r">Attempts</th><th class="r">Published</th><th class="r">Failed</th><th class="r">Rate</th></tr></thead><tbody>' +
        PLATFORMS.map(function(p){
          var r = state.pub.byPlatform[p.id];
          return '<tr><td><span style="display:flex;align-items:center;gap:10px">'+platLogo(p,28)+'<span style="font-weight:700">'+p.short+'</span></span></td>' +
            '<td class="r">'+fmt(r[0])+'</td><td class="r" style="color:var(--ink)">'+fmt(r[1])+'</td><td class="r" style="color:var(--ink)">'+fmt(r[2])+'</td>' +
            '<td class="r">'+(r[0] ? Math.round(r[1]/r[0]*100)+'%' : '—')+'</td></tr>';
        }).join('') +
        '</tbody></table></div>' +
      '</div>' +
    '</div>' +

    '<div class="grid dash-cols" style="gap:32px;align-items:start">' +
      '<div class="stack gap6" style="min-width:0">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:16px">' +
          '<h3 class="kicker" style="margin:0">Active Queue</h3>' +
          '<button class="link-purple" id="d-queue" style="font-size:12px">Queue Manager</button>' +
        '</div>' +
        (upcoming.length === 0
          ? '<div class="empty-dash"><div style="display:flex;justify-content:center;color:var(--faint);margin-bottom:16px">'+ic('video',32)+'</div><p style="margin:0;color:var(--faint);font-size:14px;font-weight:700">No active items in queue.</p></div>'
          : '<div class="stack" style="gap:16px">' + upcoming.map(function(item){
              var p = plat(item.platform);
              return '<div class="card3 dash-row" data-qid="'+item.id+'" role="button" tabindex="0" aria-label="View details for '+esc(item.title)+'" style="display:flex;align-items:center;gap:16px;padding:16px;cursor:pointer' +
                (item.status==='uploading' ? ';border-color:var(--ink);background:var(--bg)' : '') +
                (item.status==='failed' ? ';border-color:var(--ink);background:var(--danger-soft)' : '') + '">' +
                '<div style="position:relative">' + thumbHtml(item.grad, 56, item.platform) +
                  (item.status==='uploading' ? '<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--purple)">'+ic('loader',24,'spin')+'</div>' : '') +
                '</div>' +
                '<div style="flex:1;min-width:0">' +
                  '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><h4 style="margin:0;font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%">'+esc(item.title)+'</h4>' +
                  (item.status==='failed' ? badge('error','FAILED','font-size:10px;padding:0 8px') : '') +
                  (item.status==='uploading' ? badge('info','UPLOADING','font-size:10px;padding:0 8px') : '') + '</div>' +
                  '<div style="display:flex;align-items:center;gap:12px;margin-top:4px;flex-wrap:wrap">' +
                    '<span style="display:inline-flex;align-items:center;gap:5px;padding:3px 8px;background:var(--card-solid);border-radius:8px;border:1px solid var(--line);color:var(--ink);font-size:10px;font-weight:700">'+platIcon(p,10)+p.short+'</span>' +
                    '<span style="font-size:10px;color:var(--faint);font-weight:700">Planned: '+fmtWhen(item.at).replace(' • ',' @ ')+'</span>' +
                  '</div>' +
                '</div>' +
                (item.status==='failed' ? '<button class="d-retry" data-qid="'+item.id+'" aria-label="Retry publish" style="padding:8px;background:var(--bg);color:var(--grey);border-radius:16px;border:1px solid var(--line);box-shadow:var(--shadow-sm)">'+ic('refresh',14)+'</button>' : '') +
                (item.status==='queued' ? '<button class="d-remove" data-qid="'+item.id+'" title="Remove from queue" aria-label="Remove '+esc(item.title)+' from queue" style="padding:8px;background:var(--bg);color:var(--ink);border-radius:16px;border:1px solid var(--line);box-shadow:var(--shadow-sm)">'+ic('trash',14)+'</button>' : '') +
              '</div>';
            }).join('') + '</div>') +
      '</div>' +
      '<div class="card" style="padding:24px;min-width:0">' +
        '<h3 class="kicker" style="margin:0 0 24px;display:flex;align-items:center;justify-content:space-between">Activity Feed <span style="font-size:10px;color:var(--faint);text-transform:none;letter-spacing:0;font-weight:600">Latest</span></h3>' +
        (state.activity.length === 0
          ? '<p style="text-align:center;padding:24px 0;color:var(--faint);font-size:12px;font-style:italic;font-weight:700;margin:0">No activity yet</p>'
          : '<div class="stack gap4">' + state.activity.slice(0,5).map(function(log){
              var ok = log.status === 'posted';
              var lp = log.platform ? plat(log.platform) : null;
              return '<div style="display:flex;gap:12px"><div style="width:6px;height:32px;border-radius:99px;margin-top:4px;background:'+(lp?lp.dot:(ok?'var(--yellow)':'#e02424'))+'"></div>' +
                '<div style="flex:1;min-width:0"><p style="margin:0;font-size:12px;font-weight:700;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+(ok?'Success: ':'Error: ')+esc(log.title)+'</p>' +
                '<p style="margin:2px 0 0;font-size:10px;color:var(--faint);font-weight:500;display:flex;align-items:center;gap:5px">'+(lp?platIcon(lp,11):'')+esc(log.message)+' • '+fmtTime(log.at)+'</p></div></div>';
            }).join('') + '</div>') +
        '<button class="btn-soft" id="d-logs" style="width:100%;margin-top:24px;padding:8px;font-size:10px;font-weight:700;color:var(--grey);box-shadow:var(--shadow-sm)">Full Logs</button>' +
      '</div>' +
    '</div>' +
  '</div>' +
  '<style>@media(min-width:1024px){.dash-cols{grid-template-columns:2fr 1fr}#d-create{width:auto!important}}@media(max-width:639px){#d-manage{width:100%}}</style>';

  $('#d-create').addEventListener('click', function(){ go('upload'); });
  $('#d-manage').addEventListener('click', function(){ go('accounts'); });
  var m2 = $('#d-manage2'); if(m2) m2.addEventListener('click', function(){ go('accounts'); });
  $('#d-queue').addEventListener('click', function(){ go('queue'); });
  $('#d-logs').addEventListener('click', function(){ go('queue'); });
  $$('.dash-row').forEach(function(row){
    row.addEventListener('click', function(){ go('queue'); });
  });
  $$('.d-retry').forEach(function(b){
    b.addEventListener('click', function(e){
      e.stopPropagation();
      var item = state.queue.filter(function(q){ return q.id === b.getAttribute('data-qid'); })[0];
      if(item) publishItem(item);
    });
  });
  $$('.d-remove').forEach(function(b){
    b.addEventListener('click', function(e){
      e.stopPropagation();
      var item = state.queue.filter(function(q){ return q.id === b.getAttribute('data-qid'); })[0];
      if(item) removeQueueItem(item);
    });
  });
  function tick(){
    var el = $('#next-timer'); if(!el){ clearInterval(timerInt); return; }
    var next = state.queue.filter(function(q){ return q.status === 'queued'; }).sort(function(a,b){ return a.at - b.at; })[0];
    if(!next){ el.textContent = 'No upcoming posts'; return; }
    var diff = next.at - Date.now();
    if(diff <= 0){ el.textContent = 'Processing...'; return; }
    var h = Math.floor(diff / 3600e3), m = Math.floor(diff % 3600e3 / 60e3), s = Math.floor(diff % 60e3 / 1000);
    el.textContent = h + 'h ' + m + 'm ' + s + 's';
  }
  clearInterval(timerInt); tick(); timerInt = setInterval(tick, 1000);
};

/* ================= Upload Center ================= */
var up = null;
function freshUpload(){
  return { file:null, fileName:'', fileSize:0, title:'', tags:'', desc:'',
    platforms:{youtube:true, tiktok:true, instagram:true, facebook:true},
    selected:{}, timing:'now', date:'', time:'19:00', group:'manual',
    reuse:null, submitting:false };
}
function eligibleAccounts(pid){
  return state.accounts.filter(function(a){ return a.platform === pid && a.status === 'active'; });
}
function selectedAccountList(){
  var out = [];
  PLATFORMS.forEach(function(p){
    if(!up.platforms[p.id]) return;
    var accts = eligibleAccounts(p.id);
    var sel = up.selected[p.id] || accts.map(function(a){ return a.id; });
    accts.forEach(function(a){ if(sel.indexOf(a.id) >= 0) out.push(a); });
  });
  return out;
}
PAGES.upload = function(){
  if(!up) up = freshUpload();
  var selCount = selectedAccountList().length;
  function platformBlock(p){
    var accts = eligibleAccounts(p.id);
    var on = up.platforms[p.id];
    var sel = up.selected[p.id] || accts.map(function(a){ return a.id; });
    var label = p.id === 'instagram' ? 'IG Reels' : p.id === 'facebook' ? 'FB Reels' : p.id === 'youtube' ? 'YouTube Shorts' : 'TikTok';
    var h = '<div class="stack" style="gap:8px">' +
      '<button class="up-plat" data-pid="'+p.id+'" aria-pressed="'+on+'" style="width:100%;display:flex;align-items:center;gap:12px;padding:16px;border-radius:16px;border:1.5px solid '+(on?'var(--ink)':'var(--line)')+';background:var(--card-solid);color:'+(on?'var(--ink)':'var(--grey)')+';transition:all .15s;text-align:left'+(on?';box-shadow:var(--shadow-sm)':'')+'">' +
        platLogo(p, 36) +
        '<span style="font-size:14px;font-weight:700">'+label+'</span>' +
        (on ? '<span style="margin-left:auto;color:var(--ink)">'+ic('check',16)+'</span>' : '') +
      '</button>';
    if(on && accts.length > 0){
      h += accts.map(function(a){
        var checked = sel.indexOf(a.id) >= 0;
        var initials = a.name.split(' ').map(function(w){ return w[0]; }).slice(0,2).join('').toUpperCase();
        return '<button class="up-acct" data-pid="'+p.id+'" data-aid="'+a.id+'" aria-pressed="'+checked+'" style="width:100%;display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:16px;border:1px solid '+(checked?'var(--ink)':'var(--line)')+';background:var(--card-solid);text-align:left;transition:all .15s'+(checked?';box-shadow:var(--shadow-sm)':'')+'">' +
          '<span style="width:32px;height:32px;border-radius:16px;background:var(--bg);color:var(--grey);border:1px solid var(--line);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex:none">'+initials+'</span>' +
          '<span style="flex:1;min-width:0"><span style="display:block;font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(a.name)+'</span>' +
          '<span class="mono" style="display:block;font-size:11px;color:var(--grey);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">@'+esc(a.username)+'</span></span>' +
          '<span style="background:'+p.badgeBg+';color:#ffffff;font-size:8px;font-weight:700;letter-spacing:.08em;padding:2px 6px;border-radius:8px;flex:none">'+p.badgeLabel+'</span>' +
          '<span style="width:20px;height:20px;border-radius:10px;border:1px solid '+(checked?'transparent':'var(--line)')+';background:'+(checked?'var(--ink)':'var(--card-solid)')+';color:var(--bg-page);display:flex;align-items:center;justify-content:center;flex:none">'+(checked?ic('check',12):'')+'</span>' +
        '</button>';
      }).join('');
    }
    if(on && accts.length === 0){
      h += '<p style="margin:0;font-size:10px;color:var(--ink);font-style:italic;padding:0 4px">No account connected</p>';
    }
    return h + '</div>';
  }

  var dropInner;
  if(up.reuse){
    dropInner = '<div style="border:1px solid var(--line);background:var(--card-solid);border-radius:16px;padding:24px;display:flex;flex-wrap:wrap;align-items:center;gap:16px">' +
      thumbHtml(up.reuse.grad, 72) +
      '<div style="flex:1;min-width:200px">' +
        '<p style="margin:0 0 4px;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.2em;color:var(--grey);display:flex;align-items:center;gap:6px">'+ic('info',14)+' Existing Media Attached</p>' +
        '<p style="margin:0 0 4px;font-weight:700;word-break:break-word">'+esc(up.reuse.title)+'</p>' +
        '<p style="margin:0;font-size:11px;color:var(--grey);font-weight:500">From Content Library — no re-upload needed</p>' +
        '<button id="up-stop-reuse" style="margin-top:12px;font-size:12px;font-weight:700;color:var(--ink)">Stop reusing — upload a new video instead</button>' +
      '</div></div>';
  } else if(up.fileName){
    dropInner = '<div id="dropzone" role="button" tabindex="0" aria-label="Replace video file" style="border:1.5px dashed var(--faint);background:var(--card-solid);border-radius:16px;padding:40px;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer">' +
      '<div style="padding:16px;background:var(--yellow);border-radius:16px;color:#141310;margin-bottom:16px">'+ic('fileVideo',48)+'</div>' +
      '<p style="margin:0 0 4px;font-weight:700;text-align:center;word-break:break-all">'+esc(up.fileName)+'</p>' +
      '<p style="margin:0;color:var(--faint);font-size:14px">'+(up.fileSize/1048576).toFixed(2)+' MB • Ready to process</p>' +
      '<button id="up-remove-file" style="margin-top:16px;font-size:12px;font-weight:700;color:var(--ink)">Remove Video</button></div>';
  } else {
    dropInner = '<div id="dropzone" role="button" tabindex="0" aria-label="Upload video file" style="border:1.5px dashed var(--faint);border-radius:16px;padding:40px;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;transition:background .15s">' +
      '<div style="padding:16px;background:var(--yellow);border-radius:16px;color:#141310;margin-bottom:16px">'+ic('upload',48)+'</div>' +
      '<p style="margin:0 0 4px;font-weight:700">Upload Video</p>' +
      '<p style="margin:0;color:var(--faint);font-size:14px">Drag and drop or click to browse</p>' +
      '<div style="margin-top:16px;display:flex;gap:12px">' +
        '<span style="padding:4px 8px;background:var(--bg);border:1px solid var(--line);border-radius:8px;font-size:10px;font-weight:700">MP4, MOV</span>' +
        '<span style="padding:4px 8px;background:var(--bg);border:1px solid var(--line);border-radius:8px;font-size:10px;font-weight:700">Max 500MB</span>' +
      '</div></div>';
  }

  $('#page').innerHTML =
  '<div class="stack gap8">' +
    '<div class="sec-head" style="margin-bottom:0"><h1>Upload Center</h1>' +
    '<p>Optimize and schedule your content across multiple platforms simultaneously.</p></div>' +
    '<div class="grid up-cols" style="gap:32px;align-items:start">' +
      '<div class="stack gap6" style="min-width:0">' +
        (up.reuse ? '<div style="background:var(--card-solid);border:1px solid var(--line);border-radius:16px;padding:20px;box-shadow:var(--shadow-sm)" role="status">' +
          '<div style="display:flex;align-items:flex-start;gap:12px">' +
            '<div style="padding:8px;background:var(--yellow);color:#141310;border-radius:16px;flex:none">'+ic('recycle',18)+'</div>' +
            '<div style="min-width:0;flex:1"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">' +
              '<span style="padding:2px 8px;background:var(--bg);color:var(--grey);border:1px solid var(--line);font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.2em;border-radius:8px">Repurposed from Library</span></div>' +
              '<p style="margin:0;font-size:14px;font-weight:700">Using existing uploaded media from Content Library</p>' +
              '<p style="margin:2px 0 0;font-size:11px;color:var(--grey);font-weight:500;line-height:1.6">Edit the title, hashtags, platforms, or schedule below. The original video will be reused without re-uploading.</p>' +
            '</div></div></div>' : '') +
        '<div class="card3" style="padding:32px"><div class="stack gap6">' +
          dropInner +
          '<input type="file" id="up-file" accept="video/*" hidden>' +
          '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:24px">' +
            '<div><label for="up-title" style="font-size:14px;font-weight:700;color:var(--grey);margin-bottom:8px;display:flex;align-items:center;gap:8px"><span style="color:var(--cyan)">'+ic('type',14)+'</span> Video Title</label>' +
            '<input id="up-title" class="neo-input" type="text" placeholder="e.g. My Viral Workout Clip" value="'+esc(up.title)+'"></div>' +
            '<div><label for="up-tags" style="font-size:14px;font-weight:700;color:var(--grey);margin-bottom:8px;display:flex;align-items:center;gap:8px"><span style="color:var(--cyan)">'+ic('plus',14)+'</span> Hashtags</label>' +
            '<input id="up-tags" class="neo-input" type="text" placeholder="comma separated, e.g. fitness, motivation, gym" value="'+esc(up.tags)+'"></div>' +
          '</div>' +
          '<div><label for="up-desc" style="font-size:14px;font-weight:700;color:var(--grey);margin-bottom:12px;display:block">Description (Captions/Meta)</label>' +
          '<textarea id="up-desc" class="neo-input" rows="4" placeholder="Provide a detailed description for YouTube/TikTok...">'+esc(up.desc)+'</textarea></div>' +
        '</div></div>' +

        '<div class="card3" style="padding:32px">' +
          '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:8px">' +
            '<h3 style="margin:0;font-weight:700">Connected Accounts</h3>' +
            '<button id="up-select-all" style="font-size:12px;font-weight:700;color:var(--purple)">Select All</button>' +
          '</div>' +
          '<p style="margin:0 0 24px;font-size:12px;color:var(--faint)">Tick a platform to select all its accounts, then tap any account row to toggle it — one video can go to several accounts on the same platform at once.</p>' +
          '<div style="display:flex;align-items:flex-end;gap:12px;margin-bottom:24px;flex-wrap:wrap">' +
            '<div style="flex:1;min-width:200px"><label for="up-group" style="font-size:12px;font-weight:700;color:var(--faint);text-transform:uppercase;letter-spacing:.1em;margin-bottom:8px;display:block">Account Group</label>' +
            '<select id="up-group" class="neo-input" style="font-size:14px">' +
              '<option value="manual"'+(up.group==='manual'?' selected':'')+'>Manual selection</option>' +
              state.groups.map(function(g){ return '<option value="'+g.id+'"'+(up.group===g.id?' selected':'')+'>'+esc(g.name)+'</option>'; }).join('') +
            '</select></div>' +
            '<button class="btn-soft" id="up-manage-groups" style="padding:12px 16px;font-size:13px">Manage groups</button>' +
          '</div>' +
          (activeAccounts().length === 0
            ? '<div style="border:1.5px dashed var(--faint);border-radius:16px;padding:32px;text-align:center">' +
              '<p style="margin:0 0 4px;font-size:14px;font-weight:700">No connected accounts</p>' +
              '<p style="margin:0 0 16px;font-size:12px;color:var(--faint)">Connect an account first to choose where this video goes.</p>' +
              '<button id="up-connect" style="padding:8px 16px;background:var(--yellow);color:#141310;font-size:12px;font-weight:700;border-radius:16px;border:1px solid var(--yellow);box-shadow:var(--shadow-sm)">Connect an account</button></div>'
            : '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px">' + PLATFORMS.map(platformBlock).join('') + '</div>') +
        '</div>' +
      '</div>' +

      '<div class="stack gap6" style="min-width:0">' +
        '<div class="card3" style="padding:24px">' +
          '<h3 style="margin:0 0 24px;font-weight:700">Scheduling Options</h3>' +
          '<div class="stack gap6">' +
            '<div><label style="font-size:12px;font-weight:700;color:var(--faint);text-transform:uppercase;letter-spacing:.1em;margin-bottom:8px;display:block">Post timing</label>' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px" role="group" aria-label="Post timing">' +
              '<button class="up-timing" data-t="now" aria-pressed="'+(up.timing==='now')+'" style="padding:12px;border-radius:16px;font-size:14px;font-weight:700;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;gap:8px;background:'+(up.timing==='now'?'var(--yellow)':'var(--bg)')+';color:'+(up.timing==='now'?'#141310':'var(--faint)')+(up.timing==='now'?';box-shadow:var(--shadow-sm)':'')+'">'+ic('zap',16)+' Post Now</button>' +
              '<button class="up-timing" data-t="schedule" aria-pressed="'+(up.timing==='schedule')+'" style="padding:12px;border-radius:16px;font-size:14px;font-weight:700;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;gap:8px;background:'+(up.timing==='schedule'?'var(--yellow)':'var(--bg)')+';color:'+(up.timing==='schedule'?'#141310':'var(--faint)')+(up.timing==='schedule'?';box-shadow:var(--shadow-sm)':'')+'">'+ic('calendar',16)+' Schedule</button>' +
            '</div></div>' +
            (up.timing === 'schedule' ?
              '<div><label for="up-date" style="font-size:12px;font-weight:700;color:var(--faint);text-transform:uppercase;letter-spacing:.1em;margin-bottom:8px;display:flex;align-items:center;gap:8px">'+ic('calendar',14)+' Schedule Date</label>' +
              '<input id="up-date" class="neo-input" type="date" value="'+esc(up.date)+'"></div>' +
              '<div><label for="up-time" style="font-size:12px;font-weight:700;color:var(--faint);text-transform:uppercase;letter-spacing:.1em;margin-bottom:8px;display:flex;align-items:center;gap:8px">'+ic('clock',14)+' Posting Time (UTC)</label>' +
              '<input id="up-time" class="neo-input" type="time" value="'+esc(up.time)+'"></div>' : '') +
          '</div>' +
          '<div class="stack" style="gap:12px;margin-top:32px">' +
            '<button id="up-submit" '+(up.submitting?'disabled':'')+' style="width:100%;background:var(--yellow);color:#141310;font-weight:700;padding:16px;border-radius:16px;display:flex;align-items:center;justify-content:center;gap:12px;border:1px solid var(--yellow);box-shadow:var(--shadow-sm);transition:all .15s'+(up.submitting?';opacity:.7;cursor:not-allowed':'')+'">' +
              ic('checkC',20) + (up.timing === 'now' ? 'Post Now' : 'Schedule &amp; Post') +
            '</button>' +
            '<button id="up-draft" class="btn-soft" style="width:100%;padding:16px">Save as Draft</button>' +
            '<p style="margin:0;text-align:center;font-size:12px;font-weight:700;color:var(--grey)">'+selCount+' account'+(selCount===1?'':'s')+' selected · demo simulation, nothing is really posted</p>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>' +
  '</div>' +
  '<style>@media(min-width:1024px){.up-cols{grid-template-columns:2fr 1fr}}#dropzone:hover{background:var(--bg);border-color:var(--grey)}</style>';

  function syncFields(){
    up.title = $('#up-title').value; up.tags = $('#up-tags').value; up.desc = $('#up-desc').value;
    var d = $('#up-date'), t = $('#up-time');
    if(d) up.date = d.value; if(t) up.time = t.value;
  }
  ['up-title','up-tags','up-desc'].forEach(function(id){
    $('#'+id).addEventListener('input', syncFields);
  });
  var dz = $('#dropzone'), fi = $('#up-file');
  if(dz){
    dz.addEventListener('click', function(e){ if(e.target.id !== 'up-remove-file') fi.click(); });
    dz.addEventListener('keydown', function(e){ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); fi.click(); } });
    dz.addEventListener('dragover', function(e){ e.preventDefault(); });
    dz.addEventListener('drop', function(e){
      e.preventDefault();
      var f = e.dataTransfer.files && e.dataTransfer.files[0];
      if(f) handleFile(f);
    });
  }
  fi.addEventListener('change', function(){ if(fi.files[0]) handleFile(fi.files[0]); });
  function handleFile(f){
    if(f.type && f.type.indexOf('video') !== 0){ toast('Please select a video file'); return; }
    if(f.size > 500 * 1048576){ toast('File too large. Maximum size is 500MB'); return; }
    up.fileName = f.name; up.fileSize = f.size;
    if(!up.title) up.title = f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
    toast('Selected ' + f.name);
    PAGES.upload();
  }
  var rm = $('#up-remove-file');
  if(rm) rm.addEventListener('click', function(e){ e.stopPropagation(); up.fileName = ''; up.fileSize = 0; PAGES.upload(); });
  var sr = $('#up-stop-reuse');
  if(sr) sr.addEventListener('click', function(){ up.reuse = null; PAGES.upload(); });
  $$('.up-plat').forEach(function(b){
    b.addEventListener('click', function(){
      syncFields();
      var pid = b.getAttribute('data-pid');
      up.platforms[pid] = !up.platforms[pid];
      up.group = 'manual';
      PAGES.upload();
    });
  });
  $$('.up-acct').forEach(function(b){
    b.addEventListener('click', function(){
      syncFields();
      var pid = b.getAttribute('data-pid'), aid = b.getAttribute('data-aid');
      var accts = eligibleAccounts(pid);
      var sel = (up.selected[pid] || accts.map(function(a){ return a.id; })).slice();
      var i = sel.indexOf(aid);
      if(i >= 0) sel.splice(i, 1); else sel.push(aid);
      up.selected[pid] = sel;
      up.group = 'manual';
      PAGES.upload();
    });
  });
  $('#up-select-all').addEventListener('click', function(){
    syncFields();
    PLATFORMS.forEach(function(p){ up.platforms[p.id] = true; delete up.selected[p.id]; });
    PAGES.upload();
  });
  $('#up-group').addEventListener('change', function(){
    syncFields();
    up.group = this.value;
    if(up.group !== 'manual'){
      var g = state.groups.filter(function(x){ return x.id === up.group; })[0];
      if(g){
        PLATFORMS.forEach(function(p){
          var ids = eligibleAccounts(p.id).filter(function(a){ return g.accountIds.indexOf(a.id) >= 0; }).map(function(a){ return a.id; });
          up.platforms[p.id] = ids.length > 0;
          up.selected[p.id] = ids;
        });
        toast('Group "' + g.name + '" selected');
      }
    }
    PAGES.upload();
  });
  $('#up-manage-groups').addEventListener('click', function(){ syncFields(); groupManager(); });
  var conn = $('#up-connect');
  if(conn) conn.addEventListener('click', function(){ go('accounts'); });
  $$('.up-timing').forEach(function(b){
    b.addEventListener('click', function(){ syncFields(); up.timing = b.getAttribute('data-t'); PAGES.upload(); });
  });
  $('#up-draft').addEventListener('click', function(){
    syncFields();
    if(!up.title.trim()){ toast('Give the video a title before saving a draft'); $('#up-title').focus(); return; }
    state.library.unshift({ id:'l'+(state.nextId++), title:up.title.trim(), desc:up.desc, tags:parseTags(up.tags),
      platforms:PLATFORMS.filter(function(p){ return up.platforms[p.id]; }).map(function(p){ return p.id; }),
      status:'draft', createdAt:Date.now(), grad:Math.floor(Math.random()*SOLIDS.length) });
    toast('Draft saved successfully!');
    up = freshUpload();
    go('library');
  });
  $('#up-submit').addEventListener('click', function(){ syncFields(); submitUpload(); });
};
function parseTags(s){
  return s.split(/[,\s]+/).map(function(t){ return t.replace(/^#/, '').trim(); }).filter(Boolean);
}
function submitUpload(){
  if(!up.fileName && !up.reuse){ toast('Please select a video file'); var dz = $('#dropzone'); if(dz) dz.focus(); return; }
  if(!up.title.trim()){ toast('Please add a video title'); $('#up-title').focus(); return; }
  var targets = selectedAccountList();
  if(targets.length === 0){ toast('Please select at least one platform'); return; }
  var when = Date.now();
  if(up.timing === 'schedule'){
    if(!up.date || !up.time){ toast('Please pick a valid schedule date and time before publishing.'); return; }
    when = new Date(up.date + 'T' + up.time + ':00Z').getTime();
    if(isNaN(when)){ toast('Please pick a valid schedule date and time before publishing.'); return; }
    if(when < Date.now() + 5*60e3){ toast('Schedule time must be at least 5 minutes ahead.'); return; }
  }
  up.submitting = true;
  var progress = 0;
  openModal('Uploading Video',
    '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">' +
      '<h4 style="margin:0;font-size:14px;font-weight:700;display:flex;align-items:center;gap:8px">'+ic('upload',16)+' '+(up.reuse ? 'Scheduling without re-upload' : 'Uploading to storage...')+'</h4>' +
      '<span class="mono" id="up-pct" style="font-size:12px;color:var(--cyan)">0%</span></div>' +
    '<div class="progress-track" style="margin-bottom:16px"><div class="progress-fill" id="up-bar" style="width:0%"></div></div>' +
    '<p style="margin:0;font-size:10px;color:var(--faint);text-align:center;font-style:italic">Demo simulation — the file never leaves this page.</p>', null, 480);
  var iv = setInterval(function(){
    progress = Math.min(100, progress + 7 + Math.random() * 11);
    var bar = $('#up-bar'), pct = $('#up-pct');
    if(!bar){ clearInterval(iv); up.submitting = false; return; }
    bar.style.width = progress + '%';
    pct.textContent = Math.round(progress) + '%';
    if(progress >= 100){
      clearInterval(iv);
      finishUpload(targets, when);
    }
  }, 160);
}
function finishUpload(targets, when){
  var title = up.title.trim();
  var grad = up.reuse ? up.reuse.grad : Math.floor(Math.random() * SOLIDS.length);
  var delayMs = state.settings.delay ? 10 * 60e3 : 0;
  var items = targets.map(function(a, i){
    var item = { id:'q'+(state.nextId++), title:title, platform:a.platform, account:a.name,
      at: up.timing === 'schedule' ? when + i * delayMs : Date.now(),
      status:'queued', grad:grad, priv: a.platform === 'tiktok' };
    state.queue.unshift(item);
    return item;
  });
  state.pub.requests++;
  state.library.unshift({ id:'l'+(state.nextId++), title:title, desc:up.desc, tags:parseTags(up.tags),
    platforms:targets.map(function(a){ return a.platform; }).filter(function(v,i,arr){ return arr.indexOf(v) === i; }),
    status: up.timing === 'schedule' ? 'queued' : 'processing', createdAt:Date.now(), grad:grad });
  addActivity('posted', title, (up.timing === 'schedule' ? 'Scheduled to ' : 'Queued to ') + targets.length + ' account' + (targets.length === 1 ? '' : 's'));
  var scheduled = up.timing === 'schedule';
  up = freshUpload();
  openModal('Video ready for distribution',
    '<div style="text-align:center;padding:8px 0">' +
      '<div style="display:flex;justify-content:center;color:var(--ink);margin-bottom:16px">'+ic('checkC',48)+'</div>' +
      '<p style="margin:0 0 6px;font-size:16px;font-weight:700">'+esc(title)+'</p>' +
      '<p style="margin:0;font-size:13px;font-weight:500;color:var(--grey);line-height:1.6">' +
      (scheduled
        ? 'Scheduled for ' + fmtWhen(when) + ' UTC on ' + targets.length + ' account' + (targets.length === 1 ? '' : 's') + (delayMs ? ', with a 10 minute delay between platforms.' : '.')
        : 'Publishing now to ' + targets.length + ' account' + (targets.length === 1 ? '' : 's') + (delayMs ? ', staggered 10 minutes apart.' : '.')) +
      '<br>Demo simulation — nothing was really posted.</p></div>',
    '<button class="btn-soft" id="up-done-close" style="flex:1;padding:14px">Close</button>' +
    '<button class="btn-primary" id="up-done-queue" style="flex:1;padding:14px">Lihat Distribution Queue</button>', 480);
  $('#up-done-close').addEventListener('click', function(){ closeModal(); PAGES.upload(); });
  $('#up-done-queue').addEventListener('click', function(){ closeModal(); go('queue'); });
  if(!scheduled){
    items.forEach(function(item, i){
      setTimeout(function(){ if(state.queue.indexOf(item) >= 0 && item.status === 'queued') publishItem(item); }, 1200 + i * 1800);
    });
  }
  toast(scheduled
    ? 'Content queued for distribution on ' + targets.length + ' account' + (targets.length === 1 ? '' : 's')
    : 'Publishing to ' + targets.length + ' account' + (targets.length === 1 ? '' : 's') + '…');
}
function groupManager(){
  function render(){
    openModal('Manage Groups',
      '<div class="stack gap4">' +
      (state.groups.length === 0 ? '<p style="margin:0;font-size:13px;font-weight:500;color:var(--grey)">No groups yet — create one to post to several accounts in one tap.</p>' : '') +
      state.groups.map(function(g){
        var names = g.accountIds.map(function(id){
          var a = state.accounts.filter(function(x){ return x.id === id; })[0];
          return a ? plat(a.platform).short + ' · ' + a.name : null;
        }).filter(Boolean).join(', ');
        return '<div style="border:1px solid var(--line);border-radius:16px;padding:14px 16px;background:var(--bg);display:flex;align-items:center;gap:12px">' +
          '<div style="flex:1;min-width:0"><p style="margin:0;font-size:14px;font-weight:700">'+esc(g.name)+'</p>' +
          '<p style="margin:2px 0 0;font-size:11px;font-weight:500;color:var(--grey)">'+esc(names || 'No accounts')+'</p></div>' +
          '<button class="gm-del" data-gid="'+g.id+'" aria-label="Delete group '+esc(g.name)+'" style="padding:8px;background:var(--bg);color:var(--ink);border-radius:16px;border:1px solid var(--line)">'+ic('trash',14)+'</button></div>';
      }).join('') +
      '<div style="border-top:1px solid var(--line);padding-top:16px" class="stack gap4">' +
        '<div><label for="gm-name" style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;display:block;margin-bottom:8px">Group name</label>' +
        '<input id="gm-name" class="neo-input" type="text" placeholder="e.g. Main channels"></div>' +
        (activeAccounts().length === 0
          ? '<p style="margin:0;font-size:13px;font-weight:500;color:var(--grey)">No connected accounts to add yet.</p>'
          : '<div class="stack" style="gap:8px">' + activeAccounts().map(function(a){
              return '<label style="display:flex;align-items:center;gap:10px;font-size:13px;font-weight:700;cursor:pointer;padding:8px 12px;border:1px solid var(--line);border-radius:16px;background:var(--card-solid)">' +
                '<input type="checkbox" class="gm-acct" value="'+a.id+'" style="width:18px;height:18px;accent-color:var(--ink)">' +
                platIcon(plat(a.platform),14) + esc(plat(a.platform).short) + ' · ' + esc(a.name) + ' <span class="mono" style="color:var(--faint);font-size:11px">@'+esc(a.username)+'</span></label>';
            }).join('') + '</div>') +
      '</div></div>',
      '<button class="btn-soft" id="gm-cancel" style="flex:1;padding:12px">Cancel</button>' +
      '<button class="btn-primary" id="gm-create" style="flex:1;padding:12px">+ New Group</button>', 560);
    $('#gm-cancel').addEventListener('click', function(){ closeModal(); PAGES.upload(); });
    $$('.gm-del').forEach(function(b){
      b.addEventListener('click', function(){
        state.groups = state.groups.filter(function(g){ return g.id !== b.getAttribute('data-gid'); });
        if(up.group === b.getAttribute('data-gid')) up.group = 'manual';
        toast('Group deleted.');
        render();
      });
    });
    $('#gm-create').addEventListener('click', function(){
      var name = $('#gm-name').value.trim();
      if(!name){ toast('Group name is required.'); $('#gm-name').focus(); return; }
      var ids = $$('.gm-acct').filter(function(c){ return c.checked; }).map(function(c){ return c.value; });
      state.groups.push({id:'g'+(state.nextId++), name:name, accountIds:ids});
      toast('Group "' + name + '" created');
      render();
    });
  }
  render();
}

/* ================= Distribution Queue ================= */
var qFilter = 'all', qPage = 1, qSelected = {};
var Q_PAGE_SIZE = 8;
function queueCategory(status){
  if(status === 'queued') return 'queued';
  if(status === 'uploading') return 'processing';
  if(status === 'published') return 'published';
  return 'failed';
}
PAGES.queue = function(){
  var stats = {queued:0, processing:0, published:0, failed:0};
  state.queue.forEach(function(q){ stats[queueCategory(q.status)]++; });
  var filtered = state.queue.filter(function(q){ return qFilter === 'all' || queueCategory(q.status) === qFilter; })
    .sort(function(a,b){
      var order = {uploading:0, queued:1, failed:2, published:3};
      if(order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
      return a.status === 'published' || a.status === 'failed' ? b.at - a.at : a.at - b.at;
    });
  var totalPages = Math.max(1, Math.ceil(filtered.length / Q_PAGE_SIZE));
  if(qPage > totalPages) qPage = totalPages;
  var pageItems = filtered.slice((qPage-1)*Q_PAGE_SIZE, qPage*Q_PAGE_SIZE);
  var selCount = Object.keys(qSelected).filter(function(k){ return qSelected[k]; }).length;

  function statBox(label, icon, color, value, sub, spinIt){
    return '<div style="background:var(--card-solid);border:1px solid var(--line);border-radius:16px;padding:16px;box-shadow:var(--shadow-sm)">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">' +
      '<span style="font-size:12px;font-weight:500;color:var(--grey);text-transform:uppercase;letter-spacing:.05em">'+label+'</span>' +
      '<span style="display:inline-flex;padding:7px;border-radius:11px;background:var(--yellow);color:#141310">'+ic(icon,16,spinIt?'spin':'')+'</span></div>' +
      '<div style="font-size:24px;font-weight:700">'+value+'</div>' +
      '<p style="margin:4px 0 0;font-size:12px;color:var(--grey)">'+sub+'</p></div>';
  }
  function row(item){
    var p = plat(item.platform);
    var meta = '<span style="display:flex;align-items:center;gap:4px">'+ic('calendar',11)+' '+fmtWhen(item.at)+'</span>';
    if(item.retry) meta += '<span style="display:flex;align-items:center;gap:4px;color:var(--grey)">'+ic('refresh',11)+' ×'+item.retry+'</span>';
    if(item.status === 'queued'){
      var diff = item.at - Date.now();
      if(diff > 0){
        var h = Math.floor(diff/3600e3), m = Math.floor(diff%3600e3/60e3);
        meta += '<span class="mono" style="color:var(--grey)">in '+(h ? h+'h ' : '')+m+'m</span>';
      }
    }
    if(item.status === 'uploading') meta += '<span class="mono" style="display:flex;align-items:center;gap:4px;color:var(--grey)">'+ic('loader',11,'spin')+' Publishing...</span>';
    if(item.status === 'published') meta += '<span style="display:flex;align-items:center;gap:4px;color:var(--ink);font-weight:700">'+ic('checkC',11)+' Published</span>';
    if(item.status === 'failed') meta += '<span style="display:flex;align-items:center;gap:4px;color:var(--ink);font-weight:700">'+ic('alert',11)+' Failed</span>';
    if(item.error) meta += '<span style="display:flex;align-items:center;gap:4px;color:var(--ink);max-width:220px" title="'+esc(item.error)+'">'+ic('alert',11)+'<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(item.error)+'</span></span>';
    meta += '<span style="color:var(--grey)">'+esc(item.account)+'</span>';

    var actions = '<label style="display:flex;align-items:center;cursor:pointer;padding:4px" title="Select for mass delete">' +
      '<input type="checkbox" class="q-check" data-qid="'+item.id+'" '+(qSelected[item.id]?'checked':'')+' style="width:16px;height:16px;accent-color:var(--ink)"></label>';
    if(item.status === 'queued'){
      actions += '<button class="q-publish" data-qid="'+item.id+'" title="Publish Now" style="padding:6px 10px;background:var(--yellow);color:#141310;border-radius:16px;font-size:12px;font-weight:700;display:flex;align-items:center;gap:6px;border:1px solid var(--yellow);box-shadow:var(--shadow-sm)">'+ic('play',14)+'<span class="q-act-lbl">Publish Now</span></button>';
    }
    if(item.status === 'published' && !item.priv){
      actions += '<button class="q-live" data-qid="'+item.id+'" title="View Live" style="padding:6px 10px;background:var(--bg);border-radius:16px;border:1px solid var(--line);display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700">'+ic('external',14)+'<span class="q-act-lbl">View Live</span></button>';
    }
    if(item.status === 'published' && item.priv){
      actions += '<span title="This post is not publicly viewable" aria-label="Published privately" style="padding:6px 10px;background:var(--bg);color:var(--grey);border-radius:16px;border:1.5px dashed var(--faint);display:flex;align-items:center;gap:6px;font-size:12px">'+ic('lock',14)+'<span class="q-act-lbl">Private</span></span>';
    }
    if(item.status === 'failed'){
      actions += '<button class="q-retry" data-qid="'+item.id+'" title="Retry Manually" style="padding:6px 10px;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:16px;font-size:12px;font-weight:700;display:flex;align-items:center;gap:6px;box-shadow:var(--shadow-sm)">'+ic('refresh',14)+'<span class="q-act-lbl">Retry</span></button>';
    }
    if(item.status !== 'uploading'){
      actions += '<button class="q-remove" data-qid="'+item.id+'" title="Remove from queue" aria-label="Remove '+esc(item.title)+' from queue" style="padding:6px;background:var(--bg);color:var(--grey);border-radius:16px;border:1px solid var(--line)">'+ic('trash',16)+'</button>';
    }
    return '<div style="background:var(--card-solid);border:1px solid var(--line);border-radius:16px;padding:8px;box-shadow:var(--shadow-sm)">' +
      '<div style="display:flex;align-items:center;gap:10px">' +
        thumbHtml(item.grad, 64, item.platform) +
        '<div style="flex:1;min-width:0">' +
          '<div style="display:flex;align-items:center;gap:8px;min-width:0">' +
            '<span style="font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(item.title)+'</span>' +
            '<span style="flex:none;display:inline-flex;align-items:center;gap:4px;padding:2px 7px;background:var(--card-solid);color:var(--ink);font-size:9px;font-weight:700;text-transform:uppercase;border-radius:8px;border:1px solid var(--line)">'+platIcon(p,10)+p.short+'</span>' +
          '</div>' +
          '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;font-size:11px;line-height:1.35;color:var(--grey);margin-top:2px">'+meta+'</div>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:6px;flex:none">'+actions+'</div>' +
      '</div></div>';
  }

  $('#page').innerHTML =
  '<div class="stack gap8">' +
    '<div style="display:flex;align-items:flex-start;gap:16px">' +
      '<div style="flex:1;min-width:0"><div class="sec-head" style="margin-bottom:0"><h1>Distribution Queue</h1>' +
      '<p>Real-time status of your scheduled and historical uploads across all platforms.</p></div></div>' +
      '<button id="q-refresh" title="Refresh queue" aria-label="Refresh queue" style="padding:10px;background:var(--bg);border:1px solid var(--line);border-radius:16px;color:var(--grey);box-shadow:var(--shadow-sm);flex:none;margin-top:8px">'+ic('refresh',18)+'</button>' +
    '</div>' +
    (!state.settings.delay
      ? '<div style="background:var(--card-solid);border:1px solid var(--line);border-radius:16px;padding:12px 16px;font-size:14px;font-weight:700;display:flex;align-items:center;gap:8px">'+ic('alert',16)+'<span>Delay nonaktif — publish tanpa jeda. Aktifkan lagi di Settings kalau mesin trial ke-stop di tengah publish.</span></div>'
      : '') +
    '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px">' +
      statBox('Scheduled','clock','var(--grey)',stats.queued,'Pending distribution') +
      statBox('Processing','loader','var(--ink)',stats.processing,'Publishing right now', stats.processing > 0) +
      statBox('Published','checkC','var(--ink)',stats.published,'Live on platforms') +
      statBox('Issues','alert','var(--faint)',stats.failed,'Requiring action') +
    '</div>' +
    '<div class="underline-tabs" role="tablist" aria-label="Filter queue">' +
      ['all','queued','processing','published','failed'].map(function(f){
        return '<button data-qfilter="'+f+'" class="'+(qFilter===f?'active':'')+'" role="tab" aria-selected="'+(qFilter===f)+'">'+f+'</button>';
      }).join('') +
    '</div>' +
    (filtered.length > 0
      ? '<div class="stack" style="gap:8px">' +
          '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px">' +
            '<label style="display:flex;align-items:center;gap:8px;font-size:14px;font-weight:700;color:var(--grey);cursor:pointer">' +
            '<input type="checkbox" id="q-select-all" '+(pageItems.length && pageItems.every(function(i){ return qSelected[i.id]; }) ? 'checked' : '')+' style="width:16px;height:16px;accent-color:var(--ink)"> Select all ('+pageItems.length+')</label>' +
            (selCount ? '<button id="q-del-sel" style="padding:10px 16px;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:16px;font-weight:700;font-size:14px;display:flex;align-items:center;gap:8px;box-shadow:var(--shadow-sm)">'+ic('trash',16)+'<span>Delete selected ('+selCount+')</span></button>' : '') +
          '</div>' +
          pageItems.map(row).join('') +
          (totalPages > 1
            ? '<div style="padding-top:12px"><p style="text-align:center;font-size:12px;font-weight:700;color:var(--grey);margin:0 0 8px">Showing '+((qPage-1)*Q_PAGE_SIZE+1)+'–'+Math.min(qPage*Q_PAGE_SIZE, filtered.length)+' of '+filtered.length+'</p>' +
              '<div style="display:flex;align-items:center;justify-content:center;gap:6px">' +
              '<button class="q-page-btn" data-pg="prev" '+(qPage===1?'disabled':'')+' aria-label="Previous page" style="padding:8px 12px;background:var(--bg);border:1px solid var(--line);border-radius:16px;font-size:12px;font-weight:700;box-shadow:var(--shadow-sm)'+(qPage===1?';opacity:.4;cursor:not-allowed':'')+'">‹ Prev</button>' +
              Array.from({length:totalPages}, function(_, i){ return i+1; }).map(function(pg){
                return '<button class="q-page-btn" data-pg="'+pg+'" '+(pg===qPage?'aria-current="page"':'')+' style="width:32px;height:32px;border-radius:16px;border:1px solid '+(pg===qPage?'var(--yellow)':'var(--line)')+';font-size:12px;font-weight:700;background:'+(pg===qPage?'var(--yellow)':'var(--bg)')+';color:'+(pg===qPage?'#141310':'var(--grey)')+';box-shadow:var(--shadow-sm)">'+pg+'</button>';
              }).join('') +
              '<button class="q-page-btn" data-pg="next" '+(qPage===totalPages?'disabled':'')+' aria-label="Next page" style="padding:8px 12px;background:var(--bg);border:1px solid var(--line);border-radius:16px;font-size:12px;font-weight:700;box-shadow:var(--shadow-sm)'+(qPage===totalPages?';opacity:.4;cursor:not-allowed':'')+'">Next ›</button>' +
              '</div></div>'
            : '') +
        '</div>'
      : '<div class="card3" style="padding:64px 32px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;position:relative;overflow:hidden">' +
          '<div style="position:relative;margin-bottom:32px;z-index:1">' +
            '<div style="width:96px;height:96px;background:var(--yellow);border-radius:20px;display:flex;align-items:center;justify-content:center;transform:rotate(3deg);box-shadow:var(--shadow-sm);color:#141310">'+ic('history',40)+'</div>' +
            '<div style="position:absolute;top:-12px;right:-16px;width:40px;height:40px;background:#141310;border-radius:16px;display:flex;align-items:center;justify-content:center;transform:rotate(-12deg);box-shadow:var(--shadow-sm);color:var(--yellow)">'+ic('play',16)+'</div>' +
          '</div>' +
          '<h3 style="margin:0 0 12px;font-size:20px;font-weight:700;z-index:1">No Items in Queue</h3>' +
          '<p style="margin:0 0 32px;font-size:15px;color:var(--grey);max-width:24rem;line-height:1.6;z-index:1">Schedule content from the Upload Center to see it appear here for automated distribution.</p>' +
          '<button class="btn-soft" id="q-go-upload" style="padding:12px 24px;box-shadow:var(--shadow-sm);z-index:1">Go to Upload Center</button>' +
        '</div>') +
  '</div>' +
  '<style>@media(max-width:639px){.q-act-lbl{display:none}}</style>';

  $('#q-refresh').addEventListener('click', function(){
    var b = this; b.innerHTML = ic('refresh',18,'spin');
    setTimeout(function(){ toast('Queue refreshed'); PAGES.queue(); }, 700);
  });
  $$('[data-qfilter]').forEach(function(b){
    b.addEventListener('click', function(){ qFilter = b.getAttribute('data-qfilter'); qPage = 1; PAGES.queue(); });
  });
  var sa = $('#q-select-all');
  if(sa) sa.addEventListener('change', function(){
    var all = pageItems.every(function(i){ return qSelected[i.id]; });
    pageItems.forEach(function(i){ qSelected[i.id] = !all; });
    PAGES.queue();
  });
  $$('.q-check').forEach(function(c){
    c.addEventListener('change', function(){ qSelected[c.getAttribute('data-qid')] = c.checked; PAGES.queue(); });
  });
  var del = $('#q-del-sel');
  if(del) del.addEventListener('click', function(){
    var ids = Object.keys(qSelected).filter(function(k){ return qSelected[k]; });
    confirmModal('Delete selected?', 'Delete ' + ids.length + ' upload' + (ids.length === 1 ? '' : 's') + ' from the queue? This only affects the demo data on this page.', 'Delete selected', function(){
      state.queue = state.queue.filter(function(q){ return ids.indexOf(q.id) < 0; });
      qSelected = {};
      toast('Deleted ' + ids.length + ' upload' + (ids.length === 1 ? '' : 's'));
      PAGES.queue();
    });
  });
  function findItem(b){ return state.queue.filter(function(q){ return q.id === b.getAttribute('data-qid'); })[0]; }
  $$('.q-publish').forEach(function(b){ b.addEventListener('click', function(){ var i = findItem(b); if(i) publishItem(i); }); });
  $$('.q-retry').forEach(function(b){ b.addEventListener('click', function(){ var i = findItem(b); if(i){ i.retry = (i.retry || 0) + 1; publishItem(i); } }); });
  $$('.q-remove').forEach(function(b){ b.addEventListener('click', function(){ var i = findItem(b); if(i) removeQueueItem(i); }); });
  $$('.q-live').forEach(function(b){ b.addEventListener('click', function(){ toast('Demo only — this post is not really live on ' + plat(findItem(b).platform).label + '.'); }); });
  $$('.q-page-btn').forEach(function(b){
    b.addEventListener('click', function(){
      var v = b.getAttribute('data-pg');
      if(v === 'prev') qPage--; else if(v === 'next') qPage++; else qPage = Number(v);
      PAGES.queue();
    });
  });
  var gu = $('#q-go-upload');
  if(gu) gu.addEventListener('click', function(){ go('upload'); });
};

/* ================= Connected Accounts ================= */
var SWITCH_HINT = {
  tiktok:'TikTok langsung memakai akun yang sedang login di browser ini. Mau pakai akun lain? Logout dulu dari TikTok di browser ini, lalu klik Connect lagi.',
  instagram:'Instagram langsung memakai akun Facebook yang sedang login di browser ini. Mau pakai akun lain? Logout dulu dari Facebook di browser ini, lalu klik Connect lagi.',
  facebook:'Facebook Reels hanya bisa publish ke Page, bukan ke profil pribadi (aturan Meta). Pilih Page-nya setelah login.'
};
function connectAccount(pid){
  var p = plat(pid);
  var n = state.accounts.filter(function(a){ return a.platform === pid; }).length + 1;
  var name = pid === 'facebook' ? 'Sanha Page ' + n : 'Sanha ' + n;
  state.accounts.push({ id:'acc-'+pid+'-'+(state.nextId++), platform:pid, name:name,
    username:'sanha.creator.' + n, status:'active', followers:0, videos:0, views:0, connectedAt:Date.now() });
  toast(p.label + ' account connected successfully! (demo)');
  rerender();
}
function disconnectAccount(a){
  confirmModal('Disconnect account?', 'Disconnect <b>' + esc(a.name) + '</b> (' + plat(a.platform).label + ')? Scheduled posts to this account will stop. This only affects the demo data on this page.', 'Disconnect', function(){
    state.accounts = state.accounts.filter(function(x){ return x.id !== a.id; });
    toast('Access revoked');
    rerender();
  });
}
function accountDetail(a){
  var p = plat(a.platform);
  function box(label, value, extra){
    return '<div style="background:var(--bg);border-radius:16px;border:1px solid var(--line);padding:12px;display:flex;align-items:flex-start;justify-content:space-between;gap:8px">' +
      '<div style="min-width:0"><p style="margin:0;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:var(--faint)">'+label+'</p>' +
      '<p class="mono" style="margin:2px 0 0;font-size:12px;word-break:break-all">'+esc(value)+'</p></div>' + (extra || '') + '</div>';
  }
  openModal(a.name,
    '<div class="stack gap4">' +
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
        badge(a.status === 'active' ? 'success' : 'error', a.status, 'font-size:10px;padding:2px 8px') +
        '<span style="display:inline-flex;align-items:center;gap:5px;padding:3px 9px;background:var(--card-solid);border:1px solid var(--line);border-radius:999px;font-weight:700;color:var(--ink);text-transform:uppercase;letter-spacing:.05em;font-size:11px">'+platIcon(p,12)+p.label+'</span>' +
        '<span style="display:flex;align-items:center;gap:2px;font-weight:700;color:var(--grey);text-transform:uppercase;letter-spacing:.05em;font-size:11px">'+ic('shield',12)+' API Authorized</span>' +
      '</div>' +
      box('Account ID', a.id, '<button id="ad-copy" style="display:flex;align-items:center;gap:4px;padding:6px 8px;background:var(--card-solid);border-radius:10px;border:1px solid var(--line);font-size:11px;font-weight:700;flex:none" title="Copy Account ID">'+ic('copy',13)+' Copy</button>') +
      box('Username', '@' + a.username) +
      box('Connection', a.status === 'active' ? 'Connected' : 'Token expired') +
      box('Connected', fmtDate(a.connectedAt)) +
      '<div class="grid" style="grid-template-columns:repeat(3,1fr);gap:12px">' +
        [['Videos', fmt(a.videos)], [a.platform === 'youtube' ? 'Subscribers' : 'Followers', fmt(a.followers)], ['Views', fmt(a.views)]].map(function(s){
          return '<div style="background:var(--bg);border:1px solid var(--line);border-radius:16px;padding:12px;text-align:center"><p style="margin:0;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:var(--faint)">'+s[0]+'</p><p style="margin:4px 0 0;font-size:16px;font-weight:700">'+s[1]+'</p></div>';
        }).join('') +
      '</div>' +
    '</div>',
    '<button class="btn-soft" id="ad-profile" style="flex:1;padding:12px">'+ic('external',14)+' View profile</button>' +
    '<button id="ad-disconnect" style="flex:1;padding:12px;font-weight:700;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow-sm)">Disconnect</button>', 512);
  $('#ad-copy').addEventListener('click', function(){
    var btn = this;
    function done(){ btn.innerHTML = ic('check',13) + ' Copied'; setTimeout(function(){ btn.innerHTML = ic('copy',13) + ' Copy'; }, 1600); }
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(a.id).then(done, function(){ toast('Could not copy — copy the ID manually'); });
    } else toast('Could not copy — copy the ID manually');
  });
  $('#ad-profile').addEventListener('click', function(){ toast('Demo only — no real ' + p.label + ' profile to open.'); });
  $('#ad-disconnect').addEventListener('click', function(){ closeModal(); disconnectAccount(a); });
}
PAGES.accounts = function(){
  function card(p){
    var accts = state.accounts.filter(function(a){ return a.platform === p.id; });
    var h = '<div style="background:var(--card-solid);border:1px solid var(--line);border-radius:16px;padding:12px;box-shadow:var(--shadow-sm)' + (accts.length === 0 ? ';opacity:.85' : '') + '">' +
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">' +
        platLogo(p, 36) +
        '<div style="flex:1;min-width:0"><h3 style="margin:0;font-size:14px;font-weight:700;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+p.label+'</h3>' +
        '<p style="margin:0;font-size:10px;font-weight:700;color:var(--grey);text-transform:uppercase;letter-spacing:.05em;line-height:1.25">' +
          (accts.length === 0 ? 'Not linked' : accts.length + ' account' + (accts.length > 1 ? 's' : '') + ' connected') + '</p></div>' +
        '<button class="acc-add" data-pid="'+p.id+'" title="Connect another '+p.label+' account" style="padding:6px 8px;background:var(--card-solid);color:var(--ink);border-radius:10px;font-size:11px;font-weight:700;border:1px solid var(--line);display:flex;align-items:center;gap:4px;flex:none">'+ic('plus',13)+'<span class="acc-add-lbl">Add account</span></button>' +
      '</div>';
    if(accts.length === 0){
      h += '<div class="stack" style="gap:8px">' +
        '<p style="margin:0;font-size:11px;color:var(--grey)">Connect a channel to start automating content.</p>' +
        '<button class="acc-connect" data-pid="'+p.id+'" style="width:100%;padding:8px;background:var(--ink);color:var(--bg-page);border-radius:16px;font-size:12px;font-weight:700;border:1px solid var(--ink);display:flex;align-items:center;justify-content:center;gap:8px;box-shadow:var(--shadow-sm)">'+ic('plus',14)+' Connect '+p.label+'</button>' +
        (SWITCH_HINT[p.id] ? '<p style="margin:0;font-size:10px;line-height:1.45;color:var(--faint)">'+SWITCH_HINT[p.id]+'</p>' : '') +
        (p.id === 'instagram'
          ? '<button class="acc-ig-direct" style="width:100%;padding:8px;background:var(--card-solid);border-radius:16px;font-size:12px;color:var(--ink);font-weight:700;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;gap:8px;box-shadow:var(--shadow-sm)">'+platLogo(plat('instagram'),20)+' Login with Instagram — no Facebook Page needed</button>' +
            '<p style="margin:0;font-size:10px;line-height:1.45;color:var(--faint)">Business or Creator account required — personal accounts must switch in the Instagram app (free).</p>' +
            '<p style="margin:0;font-size:10px;line-height:1.45;color:var(--faint)">Login with Instagram uses the Instagram account signed in to instagram.com in this browser. Mau pakai akun lain? Logout dulu dari Instagram di browser ini, lalu klik lagi.</p>'
          : '') +
      '</div>';
    } else {
      h += '<div class="stack" style="gap:8px"><ul style="list-style:none;margin:0;padding:0" class="stack">' +
        accts.map(function(a){
          return '<li style="background:var(--bg);border-radius:16px;border:1px solid var(--line);padding:10px;margin-bottom:8px">' +
            '<div style="display:flex;align-items:center;gap:8px">' +
              '<div class="acc-row" data-aid="'+a.id+'" role="button" tabindex="0" title="Tap for account details" style="flex:1;min-width:0;cursor:pointer">' +
                '<div style="display:flex;align-items:center;gap:6px;min-width:0">' +
                  '<p style="margin:0;font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(a.name)+'</p>' +
                  badge(a.status === 'active' ? 'success' : 'error', a.status, 'font-size:9px;padding:0 6px;flex:none') +
                '</div>' +
                '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:2px 8px;font-size:10px;line-height:1.35;color:var(--grey);margin-top:2px">' +
                  '<span class="mono" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:120px">@'+esc(a.username)+'</span>' +
                  '<span style="font-weight:700;color:var(--grey);text-transform:uppercase;letter-spacing:.05em">'+fmt(a.followers)+' '+(a.platform === 'youtube' ? 'Subscribers' : 'Followers')+'</span>' +
                  '<span style="display:flex;align-items:center;gap:2px;font-weight:700;color:var(--grey);text-transform:uppercase;letter-spacing:.05em">'+ic('shield',11)+' API Authorized</span>' +
                  (a.status === 'expired' ? '<span style="display:flex;align-items:center;gap:2px;font-weight:700;color:var(--ink);text-transform:uppercase;letter-spacing:.05em">'+ic('warn',11)+' Token Expired</span>' : '') +
                '</div>' +
              '</div>' +
              '<div style="display:flex;align-items:center;gap:6px;flex:none">' +
                '<button class="acc-refresh" data-aid="'+a.id+'" title="'+(a.status === 'expired' ? 'Re-auth' : 'Refresh token')+'" aria-label="'+(a.status === 'expired' ? 'Re-auth' : 'Refresh token')+'" style="padding:8px;background:var(--card-solid);border-radius:10px;border:1px solid var(--line);display:flex;align-items:center;gap:4px">'+ic('refresh',15)+'<span class="acc-add-lbl" style="font-size:11px;font-weight:700">'+(a.status === 'expired' ? 'Re-auth' : 'Refresh')+'</span></button>' +
                '<button class="acc-disconnect" data-aid="'+a.id+'" title="Disconnect '+esc(a.name)+'" aria-label="Disconnect '+esc(a.name)+'" style="padding:8px;background:var(--bg);color:var(--ink);border-radius:10px;border:1px solid var(--line)">'+ic('power',15)+'</button>' +
              '</div>' +
            '</div></li>';
        }).join('') + '</ul>' +
        (p.id === 'instagram'
          ? '<button class="acc-ig-direct" style="width:100%;padding:8px;background:var(--card-solid);border-radius:16px;font-size:12px;color:var(--ink);font-weight:700;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;gap:8px">'+platLogo(plat('instagram'),20)+' Login with Instagram (direct)</button>' +
            '<p style="margin:0;font-size:10px;line-height:1.45;color:var(--faint)">Business or Creator account required — personal accounts must switch in the Instagram app (free).</p>'
          : '') +
        (SWITCH_HINT[p.id] ? '<p style="margin:0;font-size:10px;line-height:1.45;color:var(--faint)">'+SWITCH_HINT[p.id]+'</p>' : '') +
      '</div>';
    }
    return h + '</div>';
  }

  $('#page').innerHTML =
  '<div class="stack" style="gap:12px">' +
    '<div><h1 style="margin:0;font-size:18px;font-weight:700;line-height:1.25">Connected Accounts</h1>' +
    '<p style="margin:0;font-size:11px;font-weight:500;color:var(--grey);line-height:1.35">Connect accounts to auto-post on your behalf — as many per platform as you like.</p></div>' +
    '<button id="acc-add-main" style="width:100%;padding:10px;background:var(--yellow);color:#141310;border-radius:16px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;display:flex;align-items:center;justify-content:center;gap:8px;border:1px solid var(--yellow);box-shadow:var(--shadow-sm)">'+ic('plus',14)+' Add Account</button>' +
    '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;align-items:start">' + PLATFORMS.map(card).join('') + '</div>' +
    '<div style="background:var(--card-solid);border:1px solid var(--line);border-radius:16px;padding:12px;box-shadow:var(--shadow-sm)">' +
      '<div class="stack" style="gap:4px">' +
        '<h3 style="margin:0;font-size:14px;font-weight:700">OAuth &amp; Security Architecture</h3>' +
        '<p style="margin:0;font-size:11px;color:var(--grey);line-height:1.45;font-weight:500">ClipForge AI uses secure industry-standard OAuth 2.0 protocols. <span style="color:var(--ink);font-weight:700">Safety Mode is active:</span> We never delete your published videos, reels, or shorts.</p>' +
        '<button id="acc-whitepaper" style="display:flex;align-items:center;gap:6px;color:var(--ink);font-size:12px;font-weight:700;align-self:flex-start">Read our Security Whitepaper '+ic('external',13)+'</button>' +
      '</div>' +
    '</div>' +
  '</div>' +
  '<style>@media(max-width:639px){.acc-add-lbl{display:none}}</style>';

  function findAcct(b){ return state.accounts.filter(function(a){ return a.id === b.getAttribute('data-aid'); })[0]; }
  $('#acc-add-main').addEventListener('click', function(){
    openModal('Add Account',
      '<p style="margin:0 0 16px;font-size:13px;font-weight:500;color:var(--grey)">Pick a platform to connect. You can add as many accounts per platform as you like.</p>' +
      '<div class="stack" style="gap:10px">' + PLATFORMS.map(function(p){
        return '<button class="acc-pick" data-pid="'+p.id+'" style="width:100%;display:flex;align-items:center;gap:12px;padding:16px;border-radius:16px;border:1px solid var(--line);background:var(--card-solid);text-align:left;box-shadow:var(--shadow-sm)">' +
          platLogo(p, 36) + '<span style="font-size:14px;font-weight:700">'+p.label+'</span>' +
          '<span style="margin-left:auto;color:var(--grey)">'+ic('plus',16)+'</span></button>';
      }).join('') + '</div>' +
      '<p style="margin:16px 0 0;font-size:11px;font-weight:500;color:var(--grey)">Demo simulation — no real OAuth login happens here.</p>', null, 480);
    $$('.acc-pick').forEach(function(b){
      b.addEventListener('click', function(){ closeModal(); connectAccount(b.getAttribute('data-pid')); });
    });
  });
  $$('.acc-add, .acc-connect').forEach(function(b){
    b.addEventListener('click', function(){ connectAccount(b.getAttribute('data-pid')); });
  });
  $$('.acc-ig-direct').forEach(function(b){
    b.addEventListener('click', function(){ connectAccount('instagram'); });
  });
  $$('.acc-row').forEach(function(r){
    r.addEventListener('click', function(){ var a = findAcct(r); if(a) accountDetail(a); });
    r.addEventListener('keydown', function(e){ if(e.key === 'Enter'){ var a = findAcct(r); if(a) accountDetail(a); } });
  });
  $$('.acc-refresh').forEach(function(b){
    b.addEventListener('click', function(){
      var a = findAcct(b); if(!a) return;
      b.innerHTML = ic('refresh',15,'spin');
      setTimeout(function(){
        if(a.status === 'expired'){ a.status = 'active'; toast(plat(a.platform).label + ' account reconnected (demo)'); }
        else toast('Token refreshed for ' + a.name + ' (demo)');
        rerender();
      }, 800);
    });
  });
  $$('.acc-disconnect').forEach(function(b){
    b.addEventListener('click', function(){ var a = findAcct(b); if(a) disconnectAccount(a); });
  });
  $('#acc-whitepaper').addEventListener('click', function(){ toast('Demo only — the Security Whitepaper is not part of this demo.'); });
};

/* ================= Content Library ================= */
var libSearch = '', libFilter = 'all', libPage = 1;
var LIB_PAGE_SIZE = 8;
function libraryDetail(item){
  openModal(item.title,
    '<div class="stack gap4">' +
      '<div style="display:flex;gap:16px;align-items:flex-start">' + thumbHtml(item.grad, 72, item.platforms[0]) +
        '<div style="min-width:0"><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">' +
          item.platforms.map(function(pid){ var pp = plat(pid); return '<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;background:var(--card-solid);color:var(--ink);border:1px solid var(--line);border-radius:10px;font-size:10px;font-weight:700;text-transform:uppercase">'+platIcon(pp,10)+pp.short+'</span>'; }).join('') +
          badge(item.status === 'posted' ? 'success' : item.status === 'failed' ? 'error' : item.status === 'draft' ? 'plain' : 'warning', item.status, 'font-size:10px;padding:2px 8px') +
        '</div><p style="margin:0;font-size:12px;font-weight:700;color:var(--grey)">Created '+fmtDate(item.createdAt)+'</p></div>' +
      '</div>' +
      (item.desc ? '<div><p style="margin:0 0 6px;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.2em;color:var(--faint)">Caption / Description</p>' +
        '<p style="margin:0;font-size:12px;color:var(--grey);line-height:1.6;white-space:pre-wrap;word-break:break-word">'+esc(item.desc)+'</p></div>' : '') +
      (item.tags.length ? '<div><p style="margin:0 0 6px;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.2em;color:var(--faint)">Hashtags</p>' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px">' + item.tags.map(function(t){
          return '<span style="padding:2px 8px;background:var(--bg);border:1px solid var(--line);border-radius:8px;font-size:10px;font-weight:700;color:var(--grey)">#'+esc(t)+'</span>';
        }).join('') + '</div></div>' : '') +
    '</div>',
    '<button id="lib-repurpose" style="flex:1;min-width:180px;padding:12px;background:var(--yellow);color:#141310;font-weight:700;border-radius:16px;border:1px solid var(--yellow);box-shadow:var(--shadow-sm);display:flex;align-items:center;justify-content:center;gap:8px;font-size:14px">'+ic('recycle',16)+' Repurpose Content</button>' +
    '<button id="lib-remove" style="flex:1;min-width:140px;padding:12px;background:var(--bg);color:var(--ink);font-weight:700;border-radius:16px;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;gap:8px;font-size:14px">'+ic('trash',16)+' Remove from Library</button>', 560);
  $('#lib-repurpose').addEventListener('click', function(){ closeModal(); repurpose(item); });
  $('#lib-remove').addEventListener('click', function(){ closeModal(); removeLibraryItem(item); });
}
function repurpose(item){
  up = freshUpload();
  up.reuse = item;
  up.title = item.title;
  up.tags = item.tags.join(', ');
  up.desc = item.desc || '';
  PLATFORMS.forEach(function(p){ up.platforms[p.id] = item.platforms.indexOf(p.id) >= 0; });
  go('upload');
  toast('Repurposing "' + item.title + '"');
}
function removeLibraryItem(item){
  confirmModal('Remove from Library?', 'Remove &ldquo;' + esc(item.title) + '&rdquo; from your Content Library? This only affects the demo data on this page.', 'Remove', function(){
    state.library = state.library.filter(function(l){ return l.id !== item.id; });
    toast('Removed from Library');
    rerender();
  });
}
function archiveLibraryItem(item){
  confirmModal('Archive Published Content?', 'Archive &ldquo;' + esc(item.title) + '&rdquo; locally? The published posts stay live on their platforms; only the Library copy is removed. Demo data only.', 'Archive', function(){
    state.library = state.library.filter(function(l){ return l.id !== item.id; });
    toast('Archived locally');
    rerender();
  });
}
PAGES.library = function(){
  var filtered = state.library.filter(function(item){
    if(libFilter !== 'all' && item.platforms.indexOf(libFilter) < 0) return false;
    if(libSearch && item.title.toLowerCase().indexOf(libSearch.toLowerCase()) < 0) return false;
    return true;
  });
  var totalPages = Math.max(1, Math.ceil(filtered.length / LIB_PAGE_SIZE));
  if(libPage > totalPages) libPage = totalPages;
  var pageItems = filtered.slice((libPage-1)*LIB_PAGE_SIZE, libPage*LIB_PAGE_SIZE);

  $('#page').innerHTML =
  '<div class="stack gap8">' +
    '<div class="sec-head" style="margin-bottom:0"><h1>Content Library</h1>' +
    '<p>Search, manage, and repurpose your entire history of created short-form content.</p></div>' +
    '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:24px">' +
      '<div style="position:relative;width:100%;max-width:24rem">' +
        '<span style="position:absolute;left:16px;top:50%;transform:translateY(-50%);color:var(--faint)">'+ic('search',18)+'</span>' +
        '<input id="lib-search" class="neo-input" type="text" placeholder="Search by title..." value="'+esc(libSearch)+'" style="padding:16px 16px 16px 48px;font-weight:500">' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:16px">' +
        '<div style="display:flex;align-items:center;gap:8px;padding:12px 16px;background:var(--card-solid);border:1px solid var(--line);border-radius:16px">' +
          '<span style="color:var(--faint)">'+ic('filter',16)+'</span>' +
          '<select id="lib-filter" aria-label="Filter by channel" style="background:transparent;border:none;font-size:14px;font-weight:700;outline:none;cursor:pointer">' +
            '<option value="all"'+(libFilter==='all'?' selected':'')+'>All Channels</option>' +
            '<option value="youtube"'+(libFilter==='youtube'?' selected':'')+'>YouTube</option>' +
            '<option value="tiktok"'+(libFilter==='tiktok'?' selected':'')+'>TikTok</option>' +
            '<option value="instagram"'+(libFilter==='instagram'?' selected':'')+'>Instagram</option>' +
          '</select>' +
        '</div>' +
      '</div>' +
    '</div>' +
    (filtered.length > 0
      ? '<div><div class="card3" style="overflow:hidden">' +
          pageItems.map(function(item, idx){
            return '<div class="lib-row" data-lid="'+item.id+'" role="button" tabindex="0" aria-label="Open '+esc(item.title)+' details" style="padding:16px;display:flex;align-items:center;gap:24px;cursor:pointer' + (idx > 0 ? ';border-top:1px solid var(--line)' : '') + '">' +
              thumbHtml(item.grad, 48, item.platforms[0]) +
              '<div style="flex:1;min-width:0">' +
                '<h4 style="margin:0 0 2px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(item.title)+'</h4>' +
                '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">' +
                  '<span style="font-size:10px;color:var(--faint);text-transform:uppercase;letter-spacing:.1em;font-weight:700">'+fmtDate(item.createdAt)+'</span>' +
                  '<span style="display:flex;gap:4px;flex-wrap:wrap">' + item.platforms.map(function(pid){
                    var pp = plat(pid);
                    return '<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 7px;background:var(--card-solid);color:var(--ink);border:1px solid var(--line);border-radius:8px;font-size:10px;font-weight:700">'+platIcon(pp,10)+pp.short+'</span>';
                  }).join('') + '</span>' +
                  (item.status === 'draft' ? badge('plain','Draft','font-size:9px;padding:0 6px') : '') +
                  (item.status === 'failed' ? badge('error','Failed','font-size:9px;padding:0 6px') : '') +
                '</div>' +
              '</div>' +
              '<div style="display:flex;align-items:center;gap:8px;flex:none">' +
                (item.status === 'failed' ? '<button class="lib-retry" data-lid="'+item.id+'" title="Retry Upload" aria-label="Retry upload '+esc(item.title)+'" style="padding:8px;border-radius:16px;color:var(--ink)">'+ic('refresh',18)+'</button>' : '') +
                '<button class="lib-repurpose" data-lid="'+item.id+'" title="Repurpose Content" aria-label="Repurpose '+esc(item.title)+'" style="padding:8px;border-radius:16px;color:var(--faint)">'+ic('edit',18)+'</button>' +
                (item.status === 'posted'
                  ? '<button class="lib-archive" data-lid="'+item.id+'" title="Archive locally" aria-label="Archive '+esc(item.title)+'" style="padding:8px;border-radius:16px;color:var(--faint)">'+ic('archive',18)+'</button>'
                  : '<button class="lib-remove" data-lid="'+item.id+'" title="Remove from Library" aria-label="Remove '+esc(item.title)+' from library" style="padding:8px;border-radius:16px;color:var(--faint)">'+ic('trash',18)+'</button>') +
              '</div>' +
            '</div>';
          }).join('') +
        '</div>' +
        (totalPages > 1
          ? '<div style="padding-top:12px"><p style="text-align:center;font-size:12px;font-weight:700;color:var(--grey);margin:0 0 8px">Showing '+((libPage-1)*LIB_PAGE_SIZE+1)+'–'+Math.min(libPage*LIB_PAGE_SIZE, filtered.length)+' of '+filtered.length+'</p>' +
            '<div style="display:flex;align-items:center;justify-content:center;gap:6px">' +
            '<button class="lib-page-btn" data-pg="prev" '+(libPage===1?'disabled':'')+' aria-label="Previous page" style="padding:8px 12px;background:var(--bg);border:1px solid var(--line);border-radius:16px;font-size:12px;font-weight:700;box-shadow:var(--shadow-sm)'+(libPage===1?';opacity:.4;cursor:not-allowed':'')+'">‹ Prev</button>' +
            Array.from({length:totalPages}, function(_, i){ return i+1; }).map(function(pg){
              return '<button class="lib-page-btn" data-pg="'+pg+'" '+(pg===libPage?'aria-current="page"':'')+' style="width:32px;height:32px;border-radius:16px;border:1px solid '+(pg===libPage?'var(--yellow)':'var(--line)')+';font-size:12px;font-weight:700;background:'+(pg===libPage?'var(--yellow)':'var(--bg)')+';color:'+(pg===libPage?'#141310':'var(--grey)')+';box-shadow:var(--shadow-sm)">'+pg+'</button>';
            }).join('') +
            '<button class="lib-page-btn" data-pg="next" '+(libPage===totalPages?'disabled':'')+' aria-label="Next page" style="padding:8px 12px;background:var(--bg);border:1px solid var(--line);border-radius:16px;font-size:12px;font-weight:700;box-shadow:var(--shadow-sm)'+(libPage===totalPages?';opacity:.4;cursor:not-allowed':'')+'">Next ›</button>' +
            '</div></div>'
          : '') +
        '</div>'
      : '<div class="card3" style="padding:48px 32px;text-align:center">' +
          '<div style="display:flex;justify-content:center;color:var(--faint);margin-bottom:16px">'+ic('library',40)+'</div>' +
          '<h3 style="margin:0 0 8px;font-size:18px;font-weight:700">No matching content found</h3>' +
          '<p style="margin:0 0 24px;font-size:14px;color:var(--grey)">Try adjusting your filters or search terms to find what you\'re looking for.</p>' +
          '<button class="btn-soft" id="lib-clear" style="padding:10px 20px;box-shadow:var(--shadow-sm)">Clear Filters</button>' +
        '</div>') +
  '</div>' +
  '<style>.lib-row:hover{background:var(--bg)}.lib-repurpose:hover{background:var(--bg);color:var(--ink)}.lib-archive:hover{background:var(--peach);color:var(--peach-ink)}.lib-remove:hover{background:var(--pink-soft);color:var(--pink-ink)}.lib-retry:hover{background:var(--info-soft);color:var(--cyan)}</style>';

  var search = $('#lib-search');
  search.addEventListener('input', function(){
    libSearch = search.value; libPage = 1;
    var pos = search.selectionStart;
    PAGES.library();
    var s2 = $('#lib-search'); s2.focus(); s2.setSelectionRange(pos, pos);
  });
  $('#lib-filter').addEventListener('change', function(){ libFilter = this.value; libPage = 1; PAGES.library(); });
  function findItem(b){ return state.library.filter(function(l){ return l.id === b.getAttribute('data-lid'); })[0]; }
  $$('.lib-row').forEach(function(r){
    r.addEventListener('click', function(){ var i = findItem(r); if(i) libraryDetail(i); });
    r.addEventListener('keydown', function(e){ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); var i = findItem(r); if(i) libraryDetail(i); } });
  });
  $$('.lib-repurpose').forEach(function(b){ b.addEventListener('click', function(e){ e.stopPropagation(); var i = findItem(b); if(i) repurpose(i); }); });
  $$('.lib-archive').forEach(function(b){ b.addEventListener('click', function(e){ e.stopPropagation(); var i = findItem(b); if(i) archiveLibraryItem(i); }); });
  $$('.lib-remove').forEach(function(b){ b.addEventListener('click', function(e){ e.stopPropagation(); var i = findItem(b); if(i) removeLibraryItem(i); }); });
  $$('.lib-retry').forEach(function(b){
    b.addEventListener('click', function(e){
      e.stopPropagation();
      var i = findItem(b); if(!i) return;
      i.status = 'processing'; PAGES.library();
      setTimeout(function(){
        i.status = 'posted';
        addActivity('posted', i.title, 'Retry published', i.platforms[0]);
        toast('Retry published (demo simulation)');
        if(page === 'library') PAGES.library();
      }, 2200);
    });
  });
  $$('.lib-page-btn').forEach(function(b){
    b.addEventListener('click', function(){
      var v = b.getAttribute('data-pg');
      if(v === 'prev') libPage--; else if(v === 'next') libPage++; else libPage = Number(v);
      PAGES.library();
    });
  });
  var clear = $('#lib-clear');
  if(clear) clear.addEventListener('click', function(){ libSearch = ''; libFilter = 'all'; libPage = 1; PAGES.library(); });
};

/* ================= Analytics ================= */
var anPlatform = 'youtube', anPeriod = '30d', anAccount = 'all', anRank = 'views', anLimit = 5;
PAGES.analytics = function(){
  var p = plat(anPlatform), meta = PLATFORM_META[anPlatform], data = ANALYTICS[anPlatform];
  var accts = state.accounts.filter(function(a){ return a.platform === anPlatform; });
  var scoped = anAccount === 'all' ? accts : accts.filter(function(a){ return a.id === anAccount; });
  var sum = function(key){ return scoped.reduce(function(s,a){ return s + (a[key] || 0); }, 0); };
  var factor = anPeriod === '7d' ? 0.32 : 1;
  var cards = [
    {label:'Total views', icon:'eye', value:fmt(Math.round(sum('views') * factor))},
    {label: anPlatform === 'youtube' ? 'Subscribers' : 'Followers', icon:'users', value:fmt(sum('followers'))},
    {label:'Videos', icon:'video', value:fmt(sum('videos'))},
    {label:'Likes', icon:'activity', value: data.likes === null ? '—' : fmt(Math.round(data.likes * factor * (scoped.length / Math.max(1, accts.length))))},
    {label:'Comments', icon:'msg', value:fmt(Math.round(data.comments * factor * (scoped.length / Math.max(1, accts.length))))}
  ];
  var top = data.top.slice().sort(function(a,b){
    if(anRank === 'likes') return (b.likes || 0) - (a.likes || 0);
    if(anRank === 'newest') return b.at - a.at;
    return b.views - a.views;
  }).slice(0, anLimit);
  var daily = anPeriod === '7d' ? data.daily.slice(-7) : data.daily;

  $('#page').innerHTML =
  '<div class="stack gap10">' +
    '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:24px">' +
      '<div class="sec-head" style="margin-bottom:0"><h1>Analytics</h1>' +
      '<p>Channel performance across your connected accounts — no need to open each platform\'s studio app.</p></div>' +
      '<button id="an-refresh" aria-label="Refresh analytics" title="Refresh analytics" style="padding:12px;background:var(--card-solid);border-radius:16px;border:1px solid var(--line);box-shadow:var(--shadow-sm)">'+ic('refresh',18)+'</button>' +
    '</div>' +
    '<div class="scrollrow" role="tablist" aria-label="Filter analytics by platform">' +
      PLATFORMS.map(function(t){
        var act = anPlatform === t.id;
        return '<button class="pill-tab an-tab'+(act?' active':'')+'" data-pid="'+t.id+'" role="tab" aria-selected="'+act+'">'+platIcon(t,14)+' '+t.short+'</button>';
      }).join('') +
    '</div>' +
    '<div><h2 style="margin:0 0 8px;font-size:30px;font-weight:700">'+meta.title+'</h2>' +
    '<p style="margin:0;color:var(--grey);font-size:16px;font-weight:500;max-width:42rem">'+meta.description+'</p></div>' +

    '<div class="card" style="padding:24px">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin-bottom:16px">' +
        '<span style="display:inline-flex;align-items:center;gap:6px;padding:4px 12px;background:var(--card-solid);color:var(--ink);font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;border-radius:10px;border:1px solid var(--line)">'+platIcon(p,12)+p.short+'</span>' +
        '<h3 style="margin:0;font-size:20px;font-weight:700">Current profile snapshot</h3>' +
      '</div>' +
      '<p style="margin:0;font-size:14px;font-weight:700;color:var(--grey)">'+(anPeriod === '7d' ? 'Last 7 days' : 'Last 30 days')+' · '+(anAccount === 'all' ? 'All accounts' : esc((scoped[0] || {}).name || ''))+' · demo data</p>' +
      '<p style="margin:4px 0 0;font-size:14px;font-weight:700;color:var(--grey);display:flex;flex-wrap:wrap;align-items:center;gap:8px">Updated just now ' + badge('success','Live','font-size:10px;padding:2px 8px') + '</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:16px;margin-top:20px;align-items:flex-end">' +
        '<button class="btn-soft" id="an-refresh2" style="padding:10px 20px;font-size:14px;font-weight:700;box-shadow:var(--shadow-sm)">'+ic('refresh',16)+' Refresh</button>' +
        '<label style="display:flex;flex-direction:column;gap:4px"><span style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:var(--faint)">Account</span>' +
          '<select id="an-account" class="neo-input" style="width:auto;padding:8px 12px;font-size:13px;box-shadow:var(--shadow-sm)">' +
            '<option value="all"'+(anAccount==='all'?' selected':'')+'>All accounts</option>' +
            accts.map(function(a){ return '<option value="'+a.id+'"'+(anAccount===a.id?' selected':'')+'>'+esc(a.name)+'</option>'; }).join('') +
          '</select></label>' +
        '<label style="display:flex;flex-direction:column;gap:4px"><span style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:var(--faint)">Period</span>' +
          '<select id="an-period" class="neo-input" style="width:auto;padding:8px 12px;font-size:13px;box-shadow:var(--shadow-sm)">' +
            '<option value="7d"'+(anPeriod==='7d'?' selected':'')+'>Last 7 days</option>' +
            '<option value="30d"'+(anPeriod==='30d'?' selected':'')+'>Last 30 days</option>' +
          '</select></label>' +
      '</div>' +
    '</div>' +

    '<div style="padding:20px;background:var(--card-solid);border:1px solid var(--line);border-radius:16px;font-size:14px;font-weight:700;line-height:1.6;box-shadow:var(--shadow-sm)">'+meta.note+'</div>' +

    (accts.length === 0
      ? '<p style="margin:0;font-size:14px;font-weight:700;color:var(--faint)">No accounts connected for this platform yet. <button class="link-purple" id="an-connect" style="font-size:14px">Connect one →</button></p>'
      : '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:24px">' +
          cards.map(function(c){
            return '<div class="card stat-card"><div class="stat-top"><p class="stat-label" style="margin:0">'+c.label+'</p><div class="stat-ic">'+ic(c.icon,16)+'</div></div><div class="stat-val">'+c.value+'</div></div>';
          }).join('') + '</div>') +

    '<div class="stack gap6">' +
      '<div><h3 style="margin:0;font-size:20px;font-weight:700">Accounts</h3>' +
      '<p class="small-bold mut" style="margin:2px 0 0">Current profile snapshot totals for each account.</p></div>' +
      '<div class="card" style="padding:24px">' +
        (accts.length === 0
          ? '<p style="margin:0;text-align:center;padding:16px 0;font-size:14px;font-weight:700;color:var(--faint)">No '+p.short+' accounts connected yet.</p>'
          : '<div class="an-table-wrap"><table style="table-layout:fixed"><thead><tr><th>Account</th><th class="r" style="width:110px">'+(anPlatform === 'youtube' ? 'Subscribers' : 'Followers')+'</th><th class="r" style="width:70px">Videos</th><th class="r" style="width:140px">Status</th></tr></thead><tbody>' +
            accts.map(function(a){
              var expired = a.status === 'expired';
              return '<tr><td><span style="display:flex;align-items:center;gap:10px;min-width:0">' +
                '<span style="width:32px;height:32px;border-radius:16px;background:var(--card-solid);color:var(--ink);border:1px solid var(--line);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex:none">'+esc(a.name.split(' ').map(function(w){ return w[0]; }).slice(0,2).join('').toUpperCase())+'</span>' +
                '<span style="min-width:0"><span style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(a.name)+'</span>' +
                '<span class="mono" style="display:block;font-size:11px;color:var(--grey);font-weight:500">@'+esc(a.username)+'</span></span></span></td>' +
                '<td class="r">'+fmt(a.followers)+'</td><td class="r">'+fmt(a.videos)+'</td>' +
                '<td class="r">' + (expired
                  ? badge('error','Expired','font-size:10px;padding:2px 8px') + ' <button class="an-reconnect link-purple" data-aid="'+a.id+'" style="font-size:12px;white-space:nowrap">Reconnect →</button>'
                  : badge('success','Synced','font-size:10px;padding:2px 8px')) + '</td></tr>';
            }).join('') + '</tbody></table></div>') +
      '</div>' +
    '</div>' +

    '<div class="stack gap6">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:16px">' +
        '<div><h3 style="margin:0;font-size:20px;font-weight:700">Top videos</h3>' +
        '<p class="small-bold mut" style="margin:2px 0 0">Videos published in this period; metrics are lifetime totals.</p></div>' +
        '<div style="display:flex;gap:16px;flex-wrap:wrap">' +
          '<label style="display:flex;flex-direction:column;gap:4px"><span style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:var(--faint)">Rank by</span>' +
            '<select id="an-rank" class="neo-input" style="width:auto;padding:8px 12px;font-size:13px;box-shadow:var(--shadow-sm)">' +
              '<option value="views"'+(anRank==='views'?' selected':'')+'>Views</option>' +
              '<option value="likes"'+(anRank==='likes'?' selected':'')+'>Likes</option>' +
              '<option value="newest"'+(anRank==='newest'?' selected':'')+'>Newest</option>' +
            '</select></label>' +
          '<label style="display:flex;flex-direction:column;gap:4px"><span style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:var(--faint)">Show</span>' +
            '<select id="an-limit" class="neo-input" style="width:auto;padding:8px 12px;font-size:13px;box-shadow:var(--shadow-sm)">' +
              '<option value="5"'+(anLimit===5?' selected':'')+'>5 posts</option>' +
              '<option value="10"'+(anLimit===10?' selected':'')+'>10 posts</option>' +
              '<option value="20"'+(anLimit===20?' selected':'')+'>20 posts</option>' +
            '</select></label>' +
        '</div>' +
      '</div>' +
      '<div class="card" style="padding:24px"><table style="table-layout:fixed"><thead><tr><th style="width:48px">Rank</th><th>Post</th><th class="r" style="width:96px">'+(anRank === 'likes' ? 'Likes' : anRank === 'newest' ? 'Published' : 'Views')+'</th></tr></thead><tbody>' +
        top.map(function(v, i){
          var metric = anRank === 'likes' ? (v.likes === null ? '—' : fmt(v.likes)) : anRank === 'newest' ? fmtDate(v.at) : fmt(v.views);
          return '<tr><td><span class="mono" style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:9px;font-weight:700;font-size:12px;'+(i===0?'background:var(--yellow);color:#141310':'background:var(--bg);color:var(--grey);border:1px solid var(--line)')+'">'+(i+1)+'</span></td>' +
            '<td><span style="display:flex;align-items:center;gap:12px;min-width:0">'+thumbHtml(i, 40, anPlatform)+
            '<span style="min-width:0"><span style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(v.title)+'</span>' +
            '<span style="display:block;font-size:11px;color:var(--grey);font-weight:500">'+fmt(v.views)+' views · '+(v.likes === null ? '—' : fmt(v.likes))+' likes</span></span></span></td>' +
            '<td class="r" style="font-weight:700">'+metric+'</td></tr>';
        }).join('') +
      '</tbody></table></div>' +
    '</div>' +

    '<div class="stack gap6">' +
      '<div><h3 style="margin:0;font-size:20px;font-weight:700">Daily channel views</h3>' +
      '<p class="small-bold mut" style="margin:2px 0 0">Views per UTC day. Today is a partial day.</p></div>' +
      '<div class="card" style="padding:32px">' +
        lineChart([{name:'Views', color:p.chart, gradient:p.chartGrad, fill:p.chartGrad?'gradient':p.fill, fillOpacity:p.chartGrad?0.16:null, data:daily}], dayLabels(daily.length), 260) +
      '</div>' +
    '</div>' +
  '</div>' +
  '<style>@media(max-width:560px){.an-table-wrap table th:nth-child(3),.an-table-wrap table td:nth-child(3){display:none}}</style>';

  $$('.an-tab').forEach(function(b){
    b.addEventListener('click', function(){ anPlatform = b.getAttribute('data-pid'); anAccount = 'all'; PAGES.analytics(); });
  });
  function doRefresh(btn){
    btn.innerHTML = ic('refresh',18,'spin');
    setTimeout(function(){ toast('Analytics refreshed (demo data)'); PAGES.analytics(); }, 800);
  }
  $('#an-refresh').addEventListener('click', function(){ doRefresh(this); });
  $('#an-refresh2').addEventListener('click', function(){ doRefresh(this); });
  $('#an-account').addEventListener('change', function(){ anAccount = this.value; PAGES.analytics(); });
  $('#an-period').addEventListener('change', function(){ anPeriod = this.value; PAGES.analytics(); });
  $('#an-rank').addEventListener('change', function(){ anRank = this.value; PAGES.analytics(); });
  $('#an-limit').addEventListener('change', function(){ anLimit = Number(this.value); PAGES.analytics(); });
  $$('.an-reconnect').forEach(function(b){
    b.addEventListener('click', function(){
      var a = state.accounts.filter(function(x){ return x.id === b.getAttribute('data-aid'); })[0];
      if(a){ a.status = 'active'; toast(plat(a.platform).label + ' account reconnected (demo)'); PAGES.analytics(); }
    });
  });
  var conn = $('#an-connect');
  if(conn) conn.addEventListener('click', function(){ go('accounts'); });
};

/* ================= Profile ================= */
PAGES.profile = function(){
  var byPlatform = {};
  PLATFORMS.forEach(function(p){ byPlatform[p.id] = state.accounts.filter(function(a){ return a.platform === p.id; }).length; });
  function row(icon, label, value, sub){
    return '<div style="display:flex;align-items:flex-start;gap:16px">' +
      '<div style="padding:12px;background:var(--bg);border-radius:16px;border:1px solid var(--line);color:var(--grey);flex:none">'+ic(icon,20)+'</div>' +
      '<div style="min-width:0"><p style="margin:0;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.2em;color:var(--grey)">'+label+'</p>' +
      '<p style="margin:2px 0 0;font-size:14px;font-weight:700;word-break:break-all">'+esc(value)+'</p>' +
      (sub ? '<p style="margin:2px 0 0;font-size:11px;color:var(--faint);font-weight:500">'+sub+'</p>' : '') +
      '</div></div>';
  }
  $('#page').innerHTML =
  '<div class="stack gap8" style="max-width:42rem">' +
    '<div><h1 style="margin:0;font-size:24px;font-weight:700;display:flex;align-items:center;gap:12px"><span style="display:inline-flex;padding:8px;background:var(--yellow);color:#141310;border-radius:12px">'+ic('user',20)+'</span><span>Profile</span></h1>' +
    '<p style="margin:4px 0 0;font-size:12px;color:var(--grey);font-weight:500">Your account details.</p></div>' +
    '<div class="card3 stack" style="padding:32px;gap:20px">' +
      row('mail','Email','sanha@example.com') +
      row('msg','WhatsApp','Not provided','For marketing updates only — never used for login.') +
      row('user','Account','Tester') +
    '</div>' +
    '<div class="card3" style="padding:24px">' +
      '<p style="margin:0;font-size:18px;font-weight:700">'+state.accounts.length+' account'+(state.accounts.length === 1 ? '' : 's')+' connected</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">' +
        PLATFORMS.map(function(p){
          var label = p.id === 'facebook' ? 'Facebook Reels' : p.short;
          return '<button class="prof-plat" data-pid="'+p.id+'" style="display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:16px;border:1px solid var(--line);background:var(--card-solid);font-size:11px;font-weight:700;color:var(--ink)">'+platIcon(p,12)+label+': '+byPlatform[p.id]+'</button>';
        }).join('') +
      '</div>' +
    '</div>' +
    '<button id="prof-logout" style="align-self:flex-start;padding:12px 24px;background:var(--yellow);color:#141310;font-weight:700;border-radius:16px;border:1px solid var(--yellow);box-shadow:var(--shadow-sm);display:flex;align-items:center;gap:8px;transition:transform .15s">'+ic('logout',16)+' Log out</button>' +
  '</div>';
  $$('.prof-plat').forEach(function(b){ b.addEventListener('click', function(){ go('accounts'); }); });
  $('#prof-logout').addEventListener('click', function(){ toast('Demo only — there is no real session to log out of.'); });
};

/* ================= Settings ================= */
PAGES.settings = function(){
  function toggleRow(icon, title, bodyHtml, on, id){
    return '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:24px">' +
      '<div style="min-width:0"><p style="margin:0;font-size:14px;font-weight:700;display:flex;align-items:center;gap:8px">'+ic(icon,14)+' '+title+'</p>' +
      '<p style="margin:8px 0 0;font-size:12px;color:var(--grey);line-height:1.65">'+bodyHtml+'</p></div>' +
      '<button class="switch'+(on?' on':'')+'" id="'+id+'" role="switch" aria-checked="'+on+'" aria-label="'+esc(title)+'"><i></i></button>' +
    '</div>';
  }
  $('#page').innerHTML =
  '<div class="stack gap8">' +
    '<div class="sec-head" style="margin-bottom:0"><h1>Settings</h1>' +
    '<p>Customize your profile, preferences, and automation settings.</p></div>' +
    '<div class="grid set-cols" style="gap:32px;align-items:start">' +
      '<div class="stack" style="gap:8px">' +
        '<button style="width:100%;display:flex;align-items:center;gap:12px;padding:12px 16px;border-radius:16px;border:1px solid var(--yellow);background:var(--yellow);color:#141310;font-weight:700;text-align:left;box-shadow:var(--shadow-sm)" aria-current="page">' +
          ic('gear',18)+'<span style="font-size:14px;flex:1">General</span></button>' +
        '<button id="set-api" aria-disabled="true" title="API Keys — Future SaaS" style="width:100%;display:flex;align-items:center;gap:12px;padding:12px 16px;border-radius:16px;border:2px solid transparent;color:var(--faint);text-align:left;cursor:not-allowed">' +
          ic('lock',18)+'<span style="font-size:14px;font-weight:600;flex:1">API Keys</span>' +
          '<span style="padding:2px 8px;border-radius:10px;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.15em;border:1px solid var(--line);background:var(--bg);color:var(--grey)">Future SaaS</span></button>' +
      '</div>' +
      '<div class="stack gap8" style="min-width:0">' +
        '<div class="card3" style="padding:32px">' +
          '<h3 style="margin:0 0 16px;font-size:20px;font-weight:700;border-bottom:1px solid var(--line);padding-bottom:16px">Connected Accounts</h3>' +
          (state.accounts.length === 0
            ? '<p style="margin:0;font-size:13px;font-weight:500;color:var(--grey)">No accounts connected yet. <button class="link-purple" id="set-connect" style="font-size:13px">Connect one →</button></p>'
            : '<div class="stack" style="gap:10px">' + state.accounts.map(function(a){
                var p = plat(a.platform);
                return '<div style="display:flex;align-items:center;gap:12px;padding:10px 12px;border:1px solid var(--line);border-radius:16px;background:var(--card-solid)">' +
                  platLogo(p, 32) +
                  '<span style="flex:1;min-width:0"><span style="display:block;font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(a.name)+'</span>' +
                  '<span class="mono" style="display:block;font-size:11px;color:var(--grey)">@'+esc(a.username)+' · '+p.label+'</span></span>' +
                  badge(a.status === 'active' ? 'success' : 'error', a.status, 'font-size:9px;padding:0 6px') +
                  '<button class="set-disconnect" data-aid="'+a.id+'" title="Disconnect '+esc(a.name)+'" aria-label="Disconnect '+esc(a.name)+'" style="padding:8px;background:var(--bg);color:var(--ink);border-radius:10px;border:1px solid var(--line)">'+ic('power',15)+'</button>' +
                '</div>';
              }).join('') + '</div>') +
          '<p style="margin:16px 0 0;font-size:12px;font-weight:500;color:var(--grey)">Or login with Instagram directly — no Facebook Page needed. Business or Creator account required — personal accounts must switch in the Instagram app (free).</p>' +
          '<button class="btn-soft" id="set-ig-direct" style="margin-top:12px;padding:10px 16px;font-size:13px">'+platLogo(plat('instagram'),20)+' Login with Instagram (direct)</button>' +
        '</div>' +

        '<div class="card3" style="padding:32px">' +
          '<h3 style="margin:0 0 32px;font-size:20px;font-weight:700;border-bottom:1px solid var(--line);padding-bottom:16px">Publish Delay</h3>' +
          toggleRow('clock','Delay 10 menit antar publish',
            '<span style="font-weight:700;color:var(--ink)">ON</span> — aman buat mesin trial: tiap platform dijeda 10 menit supaya publish tidak mati di tengah jalan saat mesin ke-stop. ' +
            '<span style="font-weight:700;color:var(--ink)">OFF</span> — tanpa jeda, buat post manual atau infra yang sudah capable (tanpa batas 5 menit). Risiko: publish bisa mati di tengah jalan kalau mesin trial ke-stop.',
            state.settings.delay, 'set-delay') +
        '</div>' +

        '<div class="card3" style="padding:32px">' +
          '<h3 style="margin:0 0 32px;font-size:20px;font-weight:700;border-bottom:1px solid var(--line);padding-bottom:16px">Library Retention</h3>' +
          toggleRow('trash','Simpan konten Library 7 hari',
            '<span style="font-weight:700;color:var(--ink)">ON</span> — file video di Supabase tidak langsung dihapus setelah semua publish selesai; baru dihapus 7 hari setelah publish, supaya masih bisa di-republish dari Library. ' +
            '<span style="font-weight:700;color:var(--ink)">OFF</span> — hapus langsung setelah semua publish selesai (hemat storage, tapi republish butuh re-upload file).',
            state.settings.retention, 'set-retention') +
        '</div>' +

        '<div class="stack gap4">' +
          '<div style="display:flex;align-items:center;gap:8px">'+ic('shield',18)+'<h2 style="margin:0;font-size:18px;font-weight:700">Security</h2></div>' +
          '<div class="card3" style="padding:32px">' +
            '<h3 style="margin:0 0 8px;font-size:18px;font-weight:700">Change Password</h3>' +
            '<p style="margin:0 0 24px;font-size:13px;font-weight:500;color:var(--grey);line-height:1.6">We will email a confirmation link to your registered address. Your password only changes after you click that link.</p>' +
            '<div class="stack gap4">' +
              '<div><label for="pw-current" style="font-size:13px;font-weight:700;display:block;margin-bottom:8px">Current password</label>' +
              '<input id="pw-current" class="neo-input" type="password" autocomplete="current-password"></div>' +
              '<div><label for="pw-new" style="font-size:13px;font-weight:700;display:block;margin-bottom:8px">New password</label>' +
              '<input id="pw-new" class="neo-input" type="password" autocomplete="new-password"></div>' +
              '<div><label for="pw-confirm" style="font-size:13px;font-weight:700;display:block;margin-bottom:8px">Confirm new password</label>' +
              '<input id="pw-confirm" class="neo-input" type="password" autocomplete="new-password"></div>' +
              '<button class="btn-primary" id="pw-submit" style="align-self:flex-start;padding:12px 24px">Change Password</button>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div style="padding-top:40px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap">' +
          '<div style="display:flex;align-items:center;gap:12px">' +
            '<div style="padding:8px;background:var(--bg);border-radius:16px;border:1px solid var(--line);color:var(--grey)">'+ic('help',18)+'</div>' +
            '<div><p style="margin:0;font-size:14px;font-weight:700">Need help?</p>' +
            '<p style="margin:0;font-size:12px;color:var(--faint)">Check our documentation or contact support.</p></div>' +
          '</div>' +
          '<p style="margin:0;font-size:10px;color:var(--faint);font-weight:700;text-transform:uppercase;letter-spacing:.1em">Version v1.9.53</p>' +
        '</div>' +
      '</div>' +
    '</div>' +
  '</div>' +
  '<style>@media(min-width:1024px){.set-cols{grid-template-columns:1fr 3fr}}</style>';

  $('#set-api').addEventListener('click', function(){ toast('API Keys is coming soon'); });
  $$('.set-disconnect').forEach(function(b){
    b.addEventListener('click', function(){
      var a = state.accounts.filter(function(x){ return x.id === b.getAttribute('data-aid'); })[0];
      if(a) disconnectAccount(a);
    });
  });
  var conn = $('#set-connect');
  if(conn) conn.addEventListener('click', function(){ go('accounts'); });
  $('#set-ig-direct').addEventListener('click', function(){ connectAccount('instagram'); });
  $('#set-delay').addEventListener('click', function(){
    state.settings.delay = !state.settings.delay;
    toast(state.settings.delay ? 'Publish delay ON — 10 menit antar platform' : 'Publish delay OFF — tanpa jeda');
    PAGES.settings();
  });
  $('#set-retention').addEventListener('click', function(){
    state.settings.retention = !state.settings.retention;
    toast(state.settings.retention ? 'Library retention ON — simpan 7 hari' : 'Library retention OFF — hapus setelah publish');
    PAGES.settings();
  });
  $('#pw-submit').addEventListener('click', function(){
    var cur = $('#pw-current').value, nw = $('#pw-new').value, cf = $('#pw-confirm').value;
    if(!cur){ toast('Enter your current password'); $('#pw-current').focus(); return; }
    if(nw.length < 8){ toast('New password must be at least 8 characters'); $('#pw-new').focus(); return; }
    if(nw !== cf){ toast('New passwords do not match'); $('#pw-confirm').focus(); return; }
    var btn = this;
    btn.disabled = true; btn.textContent = 'Sending…';
    setTimeout(function(){
      toast('Confirmation link sent — check your email');
      PAGES.settings();
    }, 900);
  });
};

/* ================= Init ================= */
renderShell();
PAGES.dashboard();
/* The seeded "uploading" item finishes shortly after load, like a live queue. */
setTimeout(function(){
  var item = state.queue.filter(function(q){ return q.id === 'q5' && q.status === 'uploading'; })[0];
  if(item) publishItem(item);
}, 16000);
