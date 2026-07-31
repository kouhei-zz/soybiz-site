/* assets/js/animations.js - integrated animations (reveal, parallax, svg, gsap/lottie optional, micro-interactions) */
(function(){
  'use strict';
  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const supportsIntersection = 'IntersectionObserver' in window;

  /* A. リビール */
  function initReveal(){
    const els = document.querySelectorAll('.reveal');
    if(!els.length) return;
    if(prefersReduced || !supportsIntersection){
      els.forEach(el => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if(entry.isIntersecting){
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    els.forEach(el => io.observe(el));
  }

  /* B. パララックス - 軽量 */
  function initParallax(){
    const els = document.querySelectorAll('.parallax[data-speed]');
    if(!els.length || prefersReduced) return;
    let ticking = false;
    function update(){
      const scrollY = window.scrollY || window.pageYOffset;
      els.forEach(el => {
        const speed = parseFloat(el.dataset.speed) || 0.2;
        const rect = el.getBoundingClientRect();
        const offset = (rect.top + scrollY) * speed * -1;
        el.style.transform = `translateY(${offset * 0.05}px)`;
      });
      ticking = false;
    }
    function onScroll(){ if(ticking) return; ticking = true; requestAnimationFrame(update); }
    window.addEventListener('scroll', onScroll, { passive: true });
    update();
  }

  /* C. ヒーロー ロードアニメ */
  function initHero(){
    const title = document.querySelector('.hero-title');
    if(!title) return;
    if(prefersReduced){ title.classList.add('animate-in'); return; }
    requestAnimationFrame(() => setTimeout(() => title.classList.add('animate-in'), 120));
  }

  /* D. SVG パス描画 */
  function animateLogo(){
    const path = document.getElementById('logo-path');
    if(!path) return;
    const len = path.getTotalLength ? path.getTotalLength() : 300;
    path.style.strokeDasharray = len;
    if(prefersReduced){ path.style.strokeDashoffset = 0; return; }
    setTimeout(() => { path.style.transition = 'stroke-dashoffset 1s cubic-bezier(.2,.9,.3,1)'; path.style.strokeDashoffset = 0; }, 300);
  }

  /* E. GSAP optional */
  function initGSAPOptional(){
    if(prefersReduced) return;
    if(window.gsap && window.ScrollTrigger){
      try{
        gsap.registerPlugin(ScrollTrigger);
        const tl = gsap.timeline();
        tl.from('.hero .hero-inner', { y: 30, opacity: 0, duration: 0.8, ease: 'power2.out' });
        tl.from('.reveal', { y: 20, opacity: 0, duration: 0.6, stagger: 0.12 }, '-=0.4');
        gsap.utils.toArray('.panel').forEach(panel => {
          gsap.from(panel, { scrollTrigger: { trigger: panel, start: 'top 80%' }, y: 30, opacity: 0, duration: 0.6, ease: 'power2.out' });
        });
      }catch(e){ console.warn('GSAP init failed', e); }
    }
  }

  /* F. マイクロインタラクション (ripple) */
  function initButtonRipple(){
    document.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.btn-cta');
      if(!btn) return;
      if(prefersReduced) return;
      const rect = btn.getBoundingClientRect();
      const ripple = document.createElement('span');
      ripple.className = 'btn-ripple';
      const size = Math.max(rect.width, rect.height) * 1.2;
      ripple.style.width = ripple.style.height = size + 'px';
      ripple.style.left = (ev.clientX - rect.left - size/2) + 'px';
      ripple.style.top = (ev.clientY - rect.top - size/2) + 'px';
      ripple.style.background = 'rgba(255,255,255,0.2)';
      ripple.style.position = 'absolute';
      ripple.style.transform = 'scale(0)';
      ripple.style.borderRadius = '50%';
      ripple.style.pointerEvents = 'none';
      ripple.style.transition = 'transform 400ms ease, opacity 400ms ease';
      btn.style.position = btn.style.position || 'relative';
      btn.appendChild(ripple);
      requestAnimationFrame(() => ripple.style.transform = 'scale(1)');
      setTimeout(() => { ripple.style.opacity = '0'; setTimeout(() => ripple.remove(), 450); }, 350);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initReveal(); initParallax(); initHero(); animateLogo(); initGSAPOptional(); initButtonRipple();
  });

  window.initLottieHero = function(jsonPath){
    if(prefersReduced || !window.lottie) return;
    const container = document.getElementById('hero-lottie');
    if(!container) return;
    lottie.loadAnimation({ container, renderer: 'svg', loop: true, autoplay: true, path: jsonPath });
  };
})();
