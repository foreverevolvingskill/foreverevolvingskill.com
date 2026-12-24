// The showcase section of the landing page ("One sentence in. A reel out."). Plain script, no imports.
// Moved here on 24 Dec 2026 from showcase\landing.html; classes are prefixed fs- (see taste.css, "THE SHOWCASE").
// If the section is not on the page, this file does nothing.
if (document.querySelector(".fes-show")) {
/* =====================================================================
   SWAP VIDEOS HERE. This is the only part to edit.
   hero    = the best-of-the-best reel (gold neon frame)
   niches  = 5 niches, each with the sentence that was said,
             one free reel and one premium reel.
   Paths are relative to the page (taste.html). Poster = a still shown before loading.
   ===================================================================== */
var SHOWCASE = {
  hero: { video: "assets/video/showcase/best-loop.mp4", poster: "assets/img/showcase/best-loop.webp" }, // 24 Dec: the 5 s loop of best moments the owner asked for (showcase\\teaser\\, made by the video chat). Before it: r38-web.mp4
  niches: [
    { name: "Food & drink",  said: "make a reel about my smash burger place",
      free:    { video: "assets/video/showcase/food-free.mp4", poster: "assets/img/showcase/food-free.webp" },
      premium: { video: "assets/video/showcase/food-premium.mp4", poster: "assets/img/showcase/food-premium.webp" } },
    { name: "Beauty",        said: "make a reel about winter sunscreen",
      free:    { video: "assets/video/showcase/beauty-free.mp4", poster: "assets/img/showcase/beauty-free.webp" },
      premium: { video: "assets/video/showcase/beauty-premium.mp4", poster: "assets/img/showcase/beauty-premium.webp" } },
    { name: "Fitness",       said: "make a reel about lifting at 40",
      free:    { video: "assets/video/showcase/fitness-free.mp4", poster: "assets/img/showcase/fitness-free.webp" },
      premium: { video: "assets/video/showcase/fitness-premium.mp4", poster: "assets/img/showcase/fitness-premium.webp" } },
    { name: "Creators",      said: "make a reel about my travel channel",
      free:    { video: "assets/video/showcase/creators-free.mp4", poster: "assets/img/showcase/creators-free.webp" },
      premium: { video: "assets/video/showcase/creators-premium.mp4", poster: "assets/img/showcase/creators-premium.webp" } },
    { name: "Shops",         said: "make a reel about my flower shop",
      free:    { video: "assets/video/showcase/shops-free.mp4", poster: "assets/img/showcase/shops-free.webp" },
      premium: { video: "assets/video/showcase/shops-premium.mp4", poster: "assets/img/showcase/shops-premium.webp" } }
  ],
  // What each column promises. Same for every niche.
  freeDiff:    ["Glowing white lines", "Your own voice or captions", "Free forever"],
  premiumDiff: ["Your brand colours and fonts", "Solid 3D and flat 2D looks", "AI voice, newest releases first"]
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
      if(turnOn){v.muted=false;v.currentTime=0;v.play();tile.classList.add('on');}
    });
  }
  // play muted only while on screen (saves data on phones)
  var io=new IntersectionObserver(function(es){es.forEach(function(e){var v=e.target;
    if(e.isIntersecting){if(!v.src)v.src=v.dataset.src;v.play().catch(function(){});}else{v.pause();}});},{threshold:.35});

  var hero=document.getElementById('fs-hero-tile');
  var hv=makeVideo(SHOWCASE.hero.video,SHOWCASE.hero.poster);hero.insertBefore(hv,hero.firstChild);wire(hero);io.observe(hv);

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
    d.innerHTML='<p class="fs-said">Said: <b>"'+n.said+'"</b></p>';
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
