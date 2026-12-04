/*
 * Client del Glossario D&D per gli strumenti (scheda Kindle e altri).
 * ES5, nessuna dipendenza: funziona anche nel browser del Kindle.
 *
 *   var g = new GlossarioClient({
 *     url: 'https://xxxx.supabase.co',        // Supabase → Project Settings → API
 *     anonKey: 'eyJ…' o 'sb_publishable_…',    // chiave pubblica del progetto
 *     chiave: 'gls_…'                          // chiave dello strumento (Gestione → Chiavi)
 *   });
 *   g.cerca('prono', { tipo: 'condizione' }, function (err, risultati) { … });
 *   g.voce('srd521.prono', function (err, voce) { el.innerHTML = g.html(voce.testo, voce.collegamenti); });
 *   g.trova(['Prono', 'Afferrato'], function (err, mappa) { … });   // nome → { id, titolo, tipo }
 *
 * html(testo, collegamenti, opzioni): opzioni.link(id, testo) per i collegamenti tra voci,
 * opzioni.immagine(percorso, didascalia) per le immagini del glossario (private: di default
 * compare solo la didascalia tra parentesi quadre).
 *
 * Le risposte di voce/trova/lessico/facette restano in cache nel browser: se la rete manca
 * il client risponde con l'ultima copia (secondo argomento con .offline = true).
 */
(function (root) {
  'use strict';

  function GlossarioClient(opz) {
    opz = opz || {};
    if (!opz.url || !opz.anonKey) throw new Error('GlossarioClient: servono url e anonKey');
    this.url = String(opz.url).replace(/\/+$/, '');
    this.anonKey = opz.anonKey;
    this.chiave = opz.chiave || null;
    this.token = opz.token || null;          // access token di un utente loggato, in alternativa alla chiave
    this.cache = opz.cache !== false;
    this.timeout = opz.timeout || 15000;
    this.prefisso = 'glossario-cache:' + this.url + ':';
  }

  function salvaCache(k, v) { try { root.localStorage.setItem(k, JSON.stringify({ t: new Date().getTime(), v: v })); } catch (e) { /* pieno o non disponibile */ } }
  function leggiCache(k) { try { var x = JSON.parse(root.localStorage.getItem(k) || 'null'); return x ? x.v : undefined; } catch (e) { return undefined; } }

  GlossarioClient.prototype.rpc = function (fn, args, cb, usaCache) {
    var self = this, x, chiaveCache = this.prefisso + fn + ':' + JSON.stringify(args), fatto = false;
    args = args || {};
    if (this.chiave && !this.token) args.chiave = this.chiave;
    function fine(err, dati) {
      if (fatto) return; fatto = true;
      if (err && usaCache && self.cache) {
        var c = leggiCache(chiaveCache);
        if (c !== undefined) { if (c && typeof c === 'object') c.offline = true; cb(null, c); return; }
      }
      if (!err && usaCache && self.cache) salvaCache(chiaveCache, dati);
      cb(err, dati);
    }
    try { x = new XMLHttpRequest(); } catch (e) { fine(e); return; }
    x.open('POST', this.url + '/rest/v1/rpc/' + fn, true);
    x.setRequestHeader('Content-Type', 'application/json');
    x.setRequestHeader('apikey', this.anonKey);
    var bearer = this.token || (/^eyJ/.test(this.anonKey) ? this.anonKey : null);
    if (bearer) x.setRequestHeader('Authorization', 'Bearer ' + bearer);
    x.timeout = this.timeout;
    x.ontimeout = function () { fine(new Error('Il glossario non risponde')); };
    x.onerror = function () { fine(new Error('Rete non disponibile')); };
    x.onreadystatechange = function () {
      if (x.readyState !== 4 || x.status === 0) return;
      var dati = null;
      try { dati = x.responseText ? JSON.parse(x.responseText) : null; } catch (e) { fine(new Error('Risposta non valida')); return; }
      if (x.status >= 200 && x.status < 300) fine(null, dati);
      else {
        var err = new Error((dati && dati.message) || ('Errore ' + x.status));
        err.status = x.status; err.code = dati && dati.code;
        fine(err);
      }
    };
    x.send(JSON.stringify(args));
  };

  /* filtri: ruleset ('2014' = 5e, '2024' = 5.5e), tipo, fonte, stato, tag, padre, livello, scuola, classe, concentrazione, rituale, ordine, solo_titolo
     opzioni: { limite: 30, scarto: 0 } */
  GlossarioClient.prototype.cerca = function (q, filtri, opzioni, cb) {
    if (typeof opzioni === 'function') { cb = opzioni; opzioni = {}; }
    if (typeof filtri === 'function') { cb = filtri; filtri = {}; opzioni = {}; }
    opzioni = opzioni || {};
    this.rpc('glossario_cerca', { q: q || '', filtri: filtri || {}, limite: opzioni.limite || 30, scarto: opzioni.scarto || 0 }, cb, false);
  };
  GlossarioClient.prototype.voce = function (id, cb) { this.rpc('glossario_voce', { voce_id: id }, cb, true); };
  /* edizione facoltativa: '2014' (5e) o '2024' (5.5e), per preferire la voce di quell'edizione */
  GlossarioClient.prototype.trova = function (nomi, edizione, cb) {
    if (typeof edizione === 'function') { cb = edizione; edizione = null; }
    this.rpc('glossario_trova', { nomi: nomi, edizione: edizione || null }, cb, true);
  };
  GlossarioClient.prototype.facette = function (cb) { this.rpc('glossario_facette', {}, cb, true); };
  GlossarioClient.prototype.lessico = function (ruleset, cb) {
    if (typeof ruleset === 'function') { cb = ruleset; ruleset = null; }
    this.rpc('glossario_lessico', { ruleset_: ruleset || null }, cb, true);
  };

  /* ---------------------------------------------------------------- testo */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  var LINK = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;

  /* Testo senza sintassi Markdown, per campi semplici o lettori di testo */
  GlossarioClient.prototype.testoSemplice = function (md) {
    return String(md || '')
      .replace(LINK, function (m, b, e) { return e || b; })
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, function (m, alt) { return alt ? '[' + alt + ']' : ''; })
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/^\s*\|[\s:|-]+\|\s*$/gm, '')
      .replace(/^\s*\|(.*)\|\s*$/gm, function (m, c) { return c.split('|').map(function (x) { return x.replace(/^\s+|\s+$/g, ''); }).join(' — '); })
      .replace(/\*\*([^*]+)\*\*/g, '$1').replace(/(^|\s)\*([^*]+)\*/g, '$1$2')
      .replace(/^#+\s+/gm, '').replace(/^>\s?/gm, '').replace(/^:::[ \t]*[a-z0-9-]*[ \t]*$/gim, '')
      .replace(/\n{3,}/g, '\n\n').replace(/^\s+|\s+$/g, '');
  };

  /* Markdown essenziale → HTML. collegamenti: la mappa restituita da voce();
     i link diventano <a href="#voce/ID" data-voce="ID">, oppure opzioni.link(id, testo) */
  GlossarioClient.prototype.html = function (md, collegamenti, opzioni) {
    var self = this;
    collegamenti = collegamenti || {}; opzioni = opzioni || {};
    function inline(s) {
      var segnaposto = [];
      s = s.replace(LINK, function (m, b, e) {
        var r = collegamenti[b], t = esc(e || (r && r.titolo) || b);
        segnaposto.push(r ? (opzioni.link ? opzioni.link(r.id, t) : '<a href="#voce/' + encodeURIComponent(r.id) + '" data-voce="' + esc(r.id) + '">' + t + '</a>') : '<span class="g-nolink">' + t + '</span>');
        return '\u0000' + (segnaposto.length - 1) + '\u0000';
      });
      // immagini: quelle del glossario (storage:…) sono private, lo strumento decide come mostrarle
      s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, function (m, alt, url) {
        var h;
        if (/^storage:/.test(url)) h = opzioni.immagine ? opzioni.immagine(url.slice(8), alt) : '<span class="g-immagine">[' + esc(alt || 'immagine') + ']</span>';
        else h = '<img src="' + esc(url) + '" alt="' + esc(alt) + '">';
        segnaposto.push(h);
        return '\u0000' + (segnaposto.length - 1) + '\u0000';
      });
      // link Markdown: verso una voce importata (stessa origine) o esterni
      s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, t, url) {
        var r = collegamenti[url], h;
        if (r) h = opzioni.link ? opzioni.link(r.id, esc(t)) : '<a href="#voce/' + encodeURIComponent(r.id) + '" data-voce="' + esc(r.id) + '">' + esc(t) + '</a>';
        else h = '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(t) + '</a>';
        segnaposto.push(h);
        return '\u0000' + (segnaposto.length - 1) + '\u0000';
      });
      s = esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*]+)\*/g, '$1<i>$2</i>');
      return s.replace(/\u0000(\d+)\u0000/g, function (m, i) { return segnaposto[+i]; });
    }
    var righe = String(md || '').replace(/\r/g, '').split('\n'), out = [], i = 0, r, buf;
    while (i < righe.length) {
      r = righe[i];
      if (/^\s*$/.test(r)) { i++; continue; }
      var box = /^:::[ \t]*([a-z0-9-]*)[ \t]*(.*)$/i.exec(r);
      if (box) {
        buf = []; i++;
        while (i < righe.length && !/^:::[ \t]*$/.test(righe[i])) { buf.push(righe[i]); i++; }
        i++;
        out.push('<aside class="g-riquadro g-riquadro-' + esc((box[1] || 'riquadro').toLowerCase()) + '">' + (box[2] ? '<p><b>' + inline(box[2]) + '</b></p>' : '') + self.html(buf.join('\n'), collegamenti, opzioni) + '</aside>');
        continue;
      }
      if (/^#{1,4}\s/.test(r)) { out.push('<h4>' + inline(r.replace(/^#+\s+/, '')) + '</h4>'); i++; continue; }
      if (/^\s*[-*]\s+/.test(r)) {
        buf = [];
        while (i < righe.length && /^\s*[-*]\s+/.test(righe[i])) { buf.push('<li>' + inline(righe[i].replace(/^\s*[-*]\s+/, '')) + '</li>'); i++; }
        out.push('<ul>' + buf.join('') + '</ul>'); continue;
      }
      if (/^\s*\d+[.)]\s+/.test(r)) {
        buf = [];
        while (i < righe.length && /^\s*\d+[.)]\s+/.test(righe[i])) { buf.push('<li>' + inline(righe[i].replace(/^\s*\d+[.)]\s+/, '')) + '</li>'); i++; }
        out.push('<ol>' + buf.join('') + '</ol>'); continue;
      }
      if (/^\s*>/.test(r)) {
        buf = [];
        while (i < righe.length && /^\s*>/.test(righe[i])) { buf.push(inline(righe[i].replace(/^\s*>\s?/, ''))); i++; }
        out.push('<blockquote>' + buf.join('<br>') + '</blockquote>'); continue;
      }
      if (/^\s*\|/.test(r)) {
        buf = []; var prima = true;
        while (i < righe.length && /^\s*\|/.test(righe[i])) {
          var celle = righe[i].replace(/^\s*\||\|\s*$/g, '').split('|');
          if (!/^[\s:|-]+$/.test(celle.join('|'))) {
            var tag = prima ? 'th' : 'td';
            buf.push('<tr>' + celle.map(function (c) { return '<' + tag + '>' + inline(c.replace(/^\s+|\s+$/g, '')) + '</' + tag + '>'; }).join('') + '</tr>');
            prima = false;
          }
          i++;
        }
        out.push('<table>' + buf.join('') + '</table>'); continue;
      }
      buf = [];
      while (i < righe.length && !/^\s*$/.test(righe[i]) && !/^(#{1,4}\s|\s*[-*]\s+|\s*\d+[.)]\s+|\s*>|\s*\||:::)/.test(righe[i])) { buf.push(inline(righe[i])); i++; }
      out.push('<p>' + buf.join('<br>') + '</p>');
    }
    return out.join('');
  };

  root.GlossarioClient = GlossarioClient;
})(this);
