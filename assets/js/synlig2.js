/* Synlig Bedrift — delt JS for det nye designet
 * - Header som blir solid ved scroll
 * - Mobilmeny (hamburger)
 * - Scroll-reveal
 * - «Book en prat»-modal: åpnes av alle elementer med [data-book] eller href="#book"
 *   -> tracker book_open / book_submit (GA4 + /api/track), poster lead til /api/leads
 * Krever synlig2.css. Spiller på lag med assets/tracking.js (tel/sms/mailto + view).
 */
(function () {
  'use strict';

  /* ── Header ── */
  var hdr = document.querySelector('header.site');
  if (hdr) {
    addEventListener('scroll', function () { hdr.classList.toggle('solid', scrollY > 40); }, { passive: true });
  }

  /* ── Mobilmeny ── */
  var burger = document.querySelector('.burger');
  if (burger) {
    burger.addEventListener('click', function () { document.body.classList.toggle('menu-open'); });
    document.querySelectorAll('.mobile-menu a').forEach(function (a) {
      a.addEventListener('click', function () { document.body.classList.remove('menu-open'); });
    });
  }

  /* ── Reveal ──
   * threshold må være 0. 0.12 krevde 12 % av elementets areal synlig;
   * på /innsikt/ er .notiser én kjempehøy boks (40+ kort), så 12 % blir
   * aldri oppfylt i en vanlig viewport. Resultat: opacity 0, «hvit» tekst
   * og usynlige miniatyrbilder. threshold 0 fyrer når toppen treffer
   * viewport. rootMargin starter animasjonen like før elementet syns.
   * Above-the-fold får .in med en gang, uten å vente på observer.
   */
  var reveals = document.querySelectorAll('.reveal');
  function showReveal(el) { el.classList.add('in'); }

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) {
          showReveal(e.target);
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0, rootMargin: '80px 0px' });

    var vh = window.innerHeight || document.documentElement.clientHeight;
    reveals.forEach(function (el) {
      if (el.getBoundingClientRect().top < vh) showReveal(el);
      else io.observe(el);
    });
  } else {
    reveals.forEach(showReveal);
  }

  /* ── Sporing (samme mønster som tracking.js) ── */
  function gt() { return (typeof window.gtag === 'function') ? window.gtag : function () {}; }
  var _last = {};
  function beacon(type) {
    var key = type + '|' + location.pathname;
    var now = Date.now();
    if (_last[key] && (now - _last[key]) < 2000) return;
    _last[key] = now;
    try {
      var payload = JSON.stringify({
        type: type,
        path: location.pathname,
        device: /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') ? 'mobile' : 'desktop'
      });
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/track', new Blob([payload], { type: 'application/json' }));
      } else {
        fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload, keepalive: true });
      }
    } catch (e) {}
  }

  /* ── Modal ── */
  var modal = null;

  function buildModal() {
    var m = document.createElement('div');
    m.className = 'kmodal';
    m.innerHTML =
      '<div class="bak" data-lukk></div>' +
      '<div class="boks" role="dialog" aria-modal="true" aria-label="Send meg en melding">' +
        '<button class="lukk" data-lukk aria-label="Lukk">×</button>' +
        '<h3>Send meg en <em>uforpliktende melding</em></h3>' +
        '<p class="under">Skriv kort hva du lurer på eller trenger hjelp til. Vil du bare ha et tilbud, sender jeg det på e-post – du trenger ikke snakke med meg.</p>' +
        '<form novalidate>' +
          '<label for="km-melding">Hva trenger du hjelp til?</label>' +
          '<textarea id="km-melding" name="melding" rows="3" placeholder="F.eks. ny nettside, bilder av butikken, eller et spørsmål"></textarea>' +
          '<label for="km-navn">Navn *</label>' +
          '<input id="km-navn" name="navn" type="text" autocomplete="name" required />' +
          '<label for="km-bedrift">Bedrift</label>' +
          '<input id="km-bedrift" name="bedrift" type="text" autocomplete="organization" />' +
          '<label for="km-tlf">Telefon</label>' +
          '<input id="km-tlf" name="telefon" type="tel" autocomplete="tel" />' +
          '<label for="km-epost">E-post</label>' +
          '<input id="km-epost" name="epost" type="email" autocomplete="email" />' +
          '<button type="submit" class="btn btn-amber send">Send</button>' +
          '<p class="feil"></p>' +
        '</form>' +
        '<div class="takk">' +
          '<div class="hake">✓</div>' +
          '<h3>Takk!</h3>' +
          '<p>Meldingen er sendt. Jeg svarer så fort jeg kan – som regel samme dag.</p>' +
        '</div>' +
        '<p class="ring">…eller ring meg direkte:<br /><a href="tel:+4794474444">944 74 444</a></p>' +
      '</div>';
    document.body.appendChild(m);

    m.addEventListener('click', function (e) {
      if (e.target.closest('[data-lukk]')) closeModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && m.classList.contains('open')) closeModal();
    });

    m.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f     = e.target;
      var navn  = f.navn.value.trim();
      var tlf   = f.telefon.value.trim();
      var epost = f.epost.value.trim();
      var feil  = m.querySelector('.feil');

      if (!navn)          { feil.textContent = 'Skriv inn navnet ditt.'; feil.style.display = 'block'; return; }
      if (!tlf && !epost) { feil.textContent = 'Legg igjen telefon eller e-post, så får jeg tak i deg.'; feil.style.display = 'block'; return; }
      feil.style.display = 'none';

      var attr = (typeof window.sbAttribution === 'function') ? window.sbAttribution() : {};
      var btn = f.querySelector('.send');
      btn.disabled = true; btn.textContent = 'Sender…';

      fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          navn: navn,
          bedrift: f.bedrift.value.trim(),
          telefon: tlf,
          epost: epost,
          pakke: 'Melding',
          melding: f.melding.value.trim(),
          landingsside: location.pathname,
          gclid: attr.gclid || '',
          kilde: attr.utm_source || '',
          kampanje: attr.utm_campaign || '',
          henvisning: attr.referrer || ''
        })
      })
      .then(function (r) { if (!r.ok) throw new Error('svar ' + r.status); return r.json(); })
      .then(function () {
        m.classList.add('sendt');
        beacon('book_submit');
        gt()('event', 'generate_lead', { method: 'book_modal', page: location.pathname });
        gt()('event', 'lead_submitted', { method: 'book_modal', page: location.pathname });
        // Direkte Google Ads-konvertering «Skjema sendt (kode)» – lagt til 17.08.2026.
        // De to GA4-hendelsene over er nå SEKUNDÆRE i Ads og teller ikke lenger;
        // de beholdes for rapportering i GA4. Denne linja er den som teller.
        if (typeof window.sbAdsLead === 'function') window.sbAdsLead();
      })
      .catch(function () {
        btn.disabled = false; btn.textContent = 'Send – så ringer jeg deg';
        feil.textContent = 'Noe gikk galt. Prøv igjen – eller ring 944 74 444.';
        feil.style.display = 'block';
      });
    });

    return m;
  }

  function openModal() {
    if (!modal) modal = buildModal();
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
    beacon('book_open');
    gt()('event', 'book_open', { page: location.pathname });
    var first = modal.querySelector('#km-navn');
    if (first) setTimeout(function () { first.focus(); }, 60);
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('open');
    document.body.style.overflow = '';
  }

  // Alle «Book en prat»-knapper: [data-book], .book-btn eller href="#book"
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-book], .book-btn, a[href="#book"]') : null;
    if (!t) return;
    e.preventDefault();
    openModal();
  }, true);
})();

/* Fast «Ring / Send melding»-linje nederst på mobil (28.11.2026).
 * De nyeste sidene har den i HTML-en (side26.css + forside.js). Resten får den her,
 * så nye artikler fra Grok-boten også får den uten at noen må huske det. */
(function () {
  if (document.querySelector('.ringlinje')) return;
  var l = document.createElement('div');
  l.className = 'ringlinje ringlinje-auto';
  l.innerHTML = '<a href="tel:+4794474444">Ring 944 74 444</a><a href="sms:+4794474444" data-melding>Send melding</a>';
  document.body.appendChild(l);
  document.body.classList.add('har-ringlinje');
  var fot = document.querySelector('footer');
  var iFot = false;
  function oppdater() { l.classList.toggle('vis', window.scrollY > window.innerHeight * 0.6 && !iFot); }
  if (fot && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { iFot = es[0].isIntersecting; oppdater(); }).observe(fot);
  }
  window.addEventListener('scroll', oppdater, { passive: true });
  oppdater();
})();
