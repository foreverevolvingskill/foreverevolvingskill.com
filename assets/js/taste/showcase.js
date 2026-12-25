// The showcase section of the landing page ("One sentence in. A reel out."). Plain script, no imports.
// Moved here on 24 Dec 2026 from showcase\landing.html; classes are prefixed fs- (see taste.css, "THE SHOWCASE").
// If the section is not on the page, this file does nothing.
if (document.querySelector(".fes-show")) {
/* =====================================================================
   SWAP VIDEOS HERE. This is the only part to edit.
   hero    = the best-of-the-best reel (gold neon frame)
   niches  = 4 businesses, each with the sentence that was said, what premium was also given (also),
             one free reel and one premium reel. 24 Dec: the owner's four pairs, made with version 1.3 (showcase\PAIRS_V4.md).
   Paths are relative to the page (taste.html). Poster = a still shown before loading.
   ===================================================================== */
var SHOWCASE = {
  hero: { video: "assets/video/showcase/trailer-site.mp4", poster: "assets/img/showcase/trailer-site.webp" }, // 25 Dec: the owner pinned his trailer (beta3, site version: showcase\\trailer-site\\, made by the video chat). Before it: best-loop.mp4, r38-web.mp4
  niches: [
    { name: "Flower shop", said: "make a reel about my flower shop Bloom, bouquets from $20, sent today, order online",
      also: "two brand colours, a font and one picture",
      free:    { video: "assets/video/showcase/flowers-free.mp4", poster: "assets/img/showcase/flowers-free.webp" },
      premium: { video: "assets/video/showcase/flowers-premium.mp4", poster: "assets/img/showcase/flowers-premium.webp" } },
    { name: "Burger place", said: "make a reel about my burger place Smash House, the double was $12 and is $9 this week, order online",
      also: "two brand colours, a font and one picture",
      free:    { video: "assets/video/showcase/burger-free.mp4", poster: "assets/img/showcase/burger-free.webp" },
      premium: { video: "assets/video/showcase/burger-premium.mp4", poster: "assets/img/showcase/burger-premium.webp" } },
    { name: "Airport taxi", said: "make a reel about my airport taxi City Cabs, fixed price $45, book online",
      also: "two brand colours, a font and one picture",
      free:    { video: "assets/video/showcase/taxi-free.mp4", poster: "assets/img/showcase/taxi-free.webp" },
      premium: { video: "assets/video/showcase/taxi-premium.mp4", poster: "assets/img/showcase/taxi-premium.webp" } },
    { name: "Furniture shop", said: "make a reel about my furniture shop Sit &amp; Co, 20% off everything this week, order online",
      also: "two brand colours, a font and one picture",
      free:    { video: "assets/video/showcase/furniture-free.mp4", poster: "assets/img/showcase/furniture-free.webp" },
      premium: { video: "assets/video/showcase/furniture-premium.mp4", poster: "assets/img/showcase/furniture-premium.webp" } }
  ],
  // What each column promises. Same for every niche.
  freeDiff:    ["Glowing white lines", "Your own voice or captions", "Free forever"],
  premiumDiff: ["Your brand colours and fonts", "Whole places in solid 3D", "AI voice, newest releases first"]
};
/* ===================================================================== */

(function(){
  function makeVideo(src, poster){
    var v=document.createElement('video');
    v.muted=true;v.loop=true;v.playsInline=true;v.preload='none';v.poster=poster||'';v.dataset.src=src;
    v.setAttribute('playsinline','');return v;
  }
  // tap = sound on/off; only one reel plays with sound at a time
  function wire(tile){
    tile.addEventListener('click',function(){
      var v=tile.querySelector('video');var turnOn=v.muted;
      document.querySelectorAll('.fes-show video').forEach(function(o){o.muted=true;o.closest('.fs-tile').classList.remove('on');});
      var top=document.getElementById('reel');if(top&&turnOn)top.muted=true;   // the trailer in the top phone goes quiet too (main.js resets its label)
      if(turnOn){v.muted=false;v.currentTime=0;v.play();tile.classList.add('on');}
    });
  }
  // play muted only while on screen (saves data on phones)
  var io=new IntersectionObserver(function(es){es.forEach(function(e){var v=e.target;
    if(e.isIntersecting){if(!v.src)v.src=v.dataset.src;v.play().catch(function(){});}else{v.pause();}});},{threshold:.35});

  // 25 Dec: the gold frame is off the page (the trailer plays in the phone at the top). If the frame comes back, this fills it again.
  var hero=document.getElementById('fs-hero-tile');
  if(hero){var hv=makeVideo(SHOWCASE.hero.video,SHOWCASE.hero.poster);hero.insertBefore(hv,hero.firstChild);wire(hero);io.observe(hv);}

  var tabs=document.getElementById('fs-tabs'),box=document.getElementById('fs-niches');
  function col(kind,item,diff){
    var c=document.createElement('div');c.className='fs-col '+(kind==='free'?'free':'prem');
    c.innerHTML='<div class="fs-label"><b>'+(kind==='free'?'FREE':'PREMIUM')+'</b><span>'+(kind==='free'?'$0':'$19.99/mo')+'</span></div>'+
      '<div class="fs-phone fs-tile"><span class="fs-sound">Tap for sound</span></div><ul class="fs-diff">'+diff.map(function(d){return'<li>'+d+'</li>'}).join('')+'</ul>';
    var t=c.querySelector('.fs-tile');var v=makeVideo(item.video,item.poster);t.insertBefore(v,t.firstChild);wire(t);io.observe(v);return c;
  }
  SHOWCASE.niches.forEach(function(n,i){
    var b=document.createElement('button');b.className='fs-tab'+(i===0?' on':'');b.textContent=n.name;tabs.appendChild(b);
    var d=document.createElement('div');d.className='fs-niche'+(i===0?' on':'');
    d.innerHTML='<p class="fs-said">Said: <b>"'+n.said+'"</b><small>A sample business. Premium also got '+n.also+'.</small></p>';
    var p=document.createElement('div');p.className='fs-pair';
    p.appendChild(col('free',n.free,SHOWCASE.freeDiff));p.appendChild(col('premium',n.premium,SHOWCASE.premiumDiff));
    d.appendChild(p);box.appendChild(d);
    p.querySelectorAll('.fs-col').forEach(function(c){c.classList.add('fs-rv');});
    b.onclick=function(){
      document.querySelectorAll('.fes-show .fs-tab').forEach(function(x){x.classList.remove('on')});
      document.querySelectorAll('.fes-show .fs-niche').forEach(function(x){x.classList.remove('on');x.querySelectorAll('video').forEach(function(v){v.pause();v.muted=true;v.closest('.fs-tile').classList.remove('on');});});
      b.classList.add('on');d.classList.add('on');
      d.querySelectorAll('video').forEach(function(v){if(!v.src)v.src=v.dataset.src;v.play().catch(function(){});});
      d.querySelectorAll('.fs-rv').forEach(function(x){x.classList.add('in');});
    };
  });

  // scroll reveal (runs once per element)
  var show=document.querySelector('.fes-show');
  ['.fs-eyebrow','h2','.fs-lead','.fs-hero','.fs-hero-cta','.fs-compare-head','.fs-tabs','.fs-said','.fs-go'].forEach(function(s){show.querySelectorAll(s).forEach(function(e){e.classList.add('fs-rv');});});
  var ro=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');ro.unobserve(e.target);}});},{threshold:.2,rootMargin:'0px 0px -8% 0px'});
  show.querySelectorAll('.fs-rv').forEach(function(e){ro.observe(e);});
  // backup for browsers that throttle the observer: check positions on scroll
  function check(){var h=innerHeight;show.querySelectorAll('.fs-rv:not(.in)').forEach(function(e){var r=e.getBoundingClientRect();
    if(r.height&&r.top<h*.92&&r.bottom>0){e.classList.add('in');}});}
  addEventListener('scroll',check,{passive:true});addEventListener('resize',check);check();
})();
}
