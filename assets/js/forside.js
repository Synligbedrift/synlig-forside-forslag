/* Forsiden: tilbudene, skjemaet og ringelinja på mobil.
   Poster til /api/leads (samme vei som book-modalen): lagres i D1 «leads» og varsles
   på e-post. Suksess vises i #form-success, som tracking.js teller som lead. */
(function () {
  'use strict';
  var NAVN = {
    bilder: 'Bilder',
    film: 'Film',
    hjemmeside: 'Designforslag innen 24 timer',
    annonser: 'Annonser på Google og Facebook',
    google: 'Google-sjekk',
    ai: 'AI-sjekk',
    nettbutikk: 'Ny nettbutikk',
    prat: 'Et spørsmål'
  };

  var f = document.querySelector('[data-forside-skjema]');
  if (f) {
    var feil = f.querySelector('.feil');
    var takk = document.getElementById('form-success');
    var btn = f.querySelector('.send');
    var btnTekst = btn.textContent;

    // Knappene på tilbudene velger riktig tilbud i skjemaet.
    document.querySelectorAll('[data-valg]').forEach(function (a) {
      a.addEventListener('click', function () {
        var r = f.querySelector('input[name="valg"][value="' + a.getAttribute('data-valg') + '"]');
        if (r) r.checked = true;
        var navn = f.elements.navn;
        setTimeout(function () { if (navn && !navn.value) navn.focus({ preventScroll: true }); }, 500);
      });
    });

    f.addEventListener('input', function (e) {
      if (e.target && e.target.removeAttribute) e.target.removeAttribute('aria-invalid');
    });

    function visFeil(html, felt) {
      feil.innerHTML = html;
      feil.hidden = false;
      if (felt) {
        felt.setAttribute('aria-invalid', 'true');
        felt.focus();
      }
    }

    f.addEventListener('submit', function (e) {
      e.preventDefault();
      feil.hidden = true;
      var navn = f.elements.navn.value.trim();
      var kontakt = f.elements.kontakt.value.trim();
      var erEpost = kontakt.indexOf('@') !== -1;

      if (!navn) { visFeil('Skriv inn navnet ditt.', f.elements.navn); return; }
      if (erEpost ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(kontakt) : kontakt.replace(/\D/g, '').length < 8) {
        visFeil('Skriv inn et telefonnummer eller en e-post jeg kan nå deg på.', f.elements.kontakt);
        return;
      }

      var valg = f.elements.valg.value || 'prat';

      var attr = (typeof window.sbAttribution === 'function') ? window.sbAttribution() : {};
      btn.disabled = true;
      btn.textContent = 'Sender…';

      fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          navn: navn,
          bedrift: f.elements.bedrift.value.trim(),
          telefon: erEpost ? '' : kontakt,
          epost: erEpost ? kontakt : '',
          pakke: (f.getAttribute('data-kilde') || 'Forside') + ': ' + NAVN[valg],
          melding: 'Ønsker: ' + NAVN[valg] + (f.elements.melding && f.elements.melding.value.trim() ? '\n\n' + f.elements.melding.value.trim() : ''),
          kilde: attr.utm_source || (f.getAttribute('data-kilde') || 'forside').toLowerCase(),
          landingsside: location.pathname,
          gclid: attr.gclid || '',
          kampanje: attr.utm_campaign || '',
          henvisning: attr.referrer || ''
        })
      }).then(function (r) {
        if (!r.ok) throw new Error('svar ' + r.status);
        return r.json();
      }).then(function () {
        f.hidden = true;
        var tittel = document.getElementById('skjema-tittel');
        if (tittel) tittel.hidden = true;
        takk.hidden = false;
        takk.style.display = 'block';
        takk.focus();
      }).catch(function () {
        btn.disabled = false;
        btn.textContent = btnTekst;
        visFeil('Det gikk ikke å sende. Prøv igjen, eller ring <a href="tel:+4794474444">944 74 444</a>.');
      });
    });
  }

  // «Send melding» åpner SMS på mobil. På PC går den til skjemaet, for der finnes ingen SMS.
  if (window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.querySelectorAll('[data-melding]').forEach(function (a) { a.setAttribute('href', '#skjema-tittel'); });
  }

  // Filmen får egen spill-knapp i stedet for nettleserens kontroller før den er startet.
  document.querySelectorAll('.film').forEach(function (r) {
    var v = r.querySelector('video');
    var b = r.querySelector('.spill');
    if (!v || !b) return;
    v.removeAttribute('controls');
    b.hidden = false;
    b.addEventListener('click', function () {
      b.hidden = true;
      v.setAttribute('controls', '');
      v.play();
    });
  });

  // Ringelinja vises når knappene i toppen er ute av syne, og skjules ved den store telefonen.
  var linje = document.querySelector('.ringlinje');
  var hero = document.querySelector('.hero-cta');
  var slutt = document.querySelector('.bestill');
  if (linje && hero && slutt && 'IntersectionObserver' in window) {
    var iHero = true, iSlutt = false;
    var oppdater = function () { linje.classList.toggle('vis', !iHero && !iSlutt); };
    new IntersectionObserver(function (es) { iHero = es[0].intersectionRatio >= 0.5; oppdater(); }, { threshold: [0, 0.5, 1] }).observe(hero);
    new IntersectionObserver(function (es) { iSlutt = es[0].isIntersecting; oppdater(); }).observe(slutt);
  }
})();
