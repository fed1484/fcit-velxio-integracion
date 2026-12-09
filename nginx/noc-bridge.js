/* SPDX-License-Identifier: AGPL-3.0-or-later
 * Copyright (C) 2026 Fundacion Ciencia, Ingenieria y Tecnologia (FCIT)
 *
 * Adaptacion para usar el editor Velxio (https://github.com/davidmonterocrespo24/velxio) dentro de un marco (iframe).
 * Velxio es software libre de David Montero Crespo bajo GNU AGPLv3; este archivo se publica bajo la misma licencia.
 * Este programa se ofrece SIN GARANTIA. Texto de la licencia: https://www.gnu.org/licenses/agpl-3.0.html
 * Codigo fuente de esta adaptacion: https://github.com/fed1484/fcit-velxio-integracion
 */
/* Puente NOC <-> editor de electronica.
 * Se inyecta desde el proxy. Solo actua cuando el editor esta dentro de un marco (iframe)
 * y solo obedece al documento que lo contiene. Permite exportar/importar el proyecto (.vlx)
 * sin que el alumno tenga que manejar archivos. No modifica el codigo del editor: opera sobre
 * su interfaz publica (menu File > Export project (.vlx) y el selector de archivos de Import). */
(function () {
  "use strict";
  if (window.top === window) return;

  var NS = "noc-velxio-bridge";
  var BOOT = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  var blobs = {};
  var capture = null;
  var busy = false;

  /* ---- estilos: el menu se oculta mientras la automatizacion lo usa; Account no aplica aqui ---- */
  try {
    var st = document.createElement("style");
    st.textContent = ".noc-capturing .emb-menu{visibility:hidden!important}" +
      /* sin logo, sin menu Ayuda (el ultimo de la barra) y sin funciones PRO */
      ".header-brand{display:none!important}" +
      ".editor-menubar>.emb-root:last-child{display:none!important}" +
      ".emb-item:has(.emb-pro){display:none!important}";
    (document.head || document.documentElement).appendChild(st);
  } catch (e) {}

  /* ---- captura de la descarga .vlx (sin que el navegador la guarde en disco) ---- */
  var origCreate = URL.createObjectURL;
  URL.createObjectURL = function (obj) {
    var u = origCreate.apply(URL, arguments);
    try { if (obj instanceof Blob) blobs[u] = obj; } catch (e) {}
    return u;
  };
  var origRevoke = URL.revokeObjectURL;
  URL.revokeObjectURL = function (u) {
    delete blobs[u];
    return origRevoke.apply(URL, arguments);
  };
  var origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    try {
      if (capture && /\.vlx$/i.test(this.download || "") && blobs[this.href]) {
        var cb = capture;
        capture = null;
        cb(blobs[this.href], this.download);
        return;
      }
    } catch (e) {}
    return origClick.apply(this, arguments);
  };

  function waitFor(fn, ms, step) {
    return new Promise(function (resolve) {
      var t0 = Date.now();
      (function tick() {
        var v = fn();
        if (v) return resolve(v);
        if (Date.now() - t0 > ms) return resolve(null);
        setTimeout(tick, step || 30);
      })();
    });
  }

  function isReady() {
    return document.querySelectorAll(".emb-trigger").length > 0;
  }

  function closeMenus() {
    var t = document.querySelector(".emb-trigger-open");
    if (t) t.click();
  }

  /* Velxio cierra el menu por si solo tras ejecutar un comando; si se alterna el menu en ese
   * mismo instante (antes de que se redibuje) se vuelve a abrir. Se revisa despues del redibujado. */
  function closeMenusLater() {
    setTimeout(function () {
      var t = document.querySelector(".emb-trigger-open");
      if (t && document.querySelector(".emb-menu")) t.click();
      if (!busy) document.documentElement.classList.remove("noc-capturing");
    }, 200);
  }

  function findVlxItem() {
    var items = document.querySelectorAll(".emb-menu [role=menuitem]");
    for (var i = 0; i < items.length; i++) {
      if ((items[i].textContent || "").indexOf(".vlx") >= 0) return items[i];
    }
    return null;
  }

  function exportVlx() {
    if (busy) return Promise.reject(new Error("busy"));
    busy = true;
    return waitFor(function () { return !document.querySelector(".emb-menu"); }, 400, 40).then(function (clear) {
      var triggers = document.querySelectorAll(".emb-trigger");
      if (!clear) { busy = false; throw new Error("menu-open"); }
      if (!triggers.length) { busy = false; throw new Error("no-menu"); }
      document.documentElement.classList.add("noc-capturing");
      return new Promise(function (resolve, reject) {
        var finished = false;
        var timer = setTimeout(function () { finish(new Error("timeout")); }, 5000);
        function finish(err, blob, name) {
          if (finished) return;
          finished = true;
          capture = null;
          clearTimeout(timer);
          busy = false;
          closeMenusLater();
          if (err) reject(err); else resolve({ blob: blob, name: name });
        }
        capture = function (blob, name) { finish(null, blob, name); };
        function tryTrigger(i) {
          if (finished) return;
          if (i >= triggers.length) return finish(new Error("export-item-not-found"));
          triggers[i].click();
          waitFor(findVlxItem, 500).then(function (item) {
            if (finished) return;
            if (item && !item.disabled && item.getAttribute("aria-disabled") !== "true") {
              item.click();
              return;
            }
            closeMenus();
            setTimeout(function () { tryTrigger(i + 1); }, 60);
          });
        }
        tryTrigger(0);
      });
    });
  }

  function summarize(text) {
    var info = { boards: 0, components: 0, blank: true };
    try {
      var p = JSON.parse(text);
      info.boards = Array.isArray(p.boards) ? p.boards.length : 0;
      info.components = Array.isArray(p.components) ? p.components.length : 0;
      var starter = info.boards === 1 && p.boards[0].id === "arduino-uno" && info.components === 2 &&
        p.components.every(function (c) { return c.id === "led_builtin" || c.id === "r_builtin"; });
      info.blank = info.boards === 0 || starter;
    } catch (e) {}
    return info;
  }

  function importVlx(text, name) {
    var inputs = document.querySelectorAll("input[type=file]");
    var input = null;
    for (var i = 0; i < inputs.length; i++) {
      if ((inputs[i].getAttribute("accept") || "").indexOf(".vlx") >= 0) { input = inputs[i]; break; }
    }
    if (!input) return Promise.reject(new Error("no-import-input"));
    var dt = new DataTransfer();
    dt.items.add(new File([text], name || "proyecto.vlx", { type: "application/json" }));
    input.files = dt.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return new Promise(function (resolve) {
      setTimeout(function () {
        var c = document.querySelector(".new-project-cancel");
        if (c) c.click();
        resolve();
      }, 700);
    });
  }

  function reply(ev, msg) {
    msg.ns = NS;
    var origin = ev.origin && ev.origin !== "null" ? ev.origin : "*";
    try { window.parent.postMessage(msg, origin); } catch (e) {}
  }

  function fail(ev, d, err) {
    reply(ev, { id: d.id, cmd: d.cmd, ok: false, error: String((err && err.message) || err) });
  }

  window.addEventListener("message", function (ev) {
    var d = ev.data;
    if (ev.source !== window.parent || !d || d.ns !== NS || !d.cmd) return;

    if (d.cmd === "ping") {
      return reply(ev, { id: d.id, cmd: d.cmd, ok: true, ready: isReady(), boot: BOOT });
    }

    if (d.cmd === "export") {
      exportVlx().then(function (r) {
        return r.blob.text().then(function (text) {
          var info = summarize(text);
          reply(ev, { id: d.id, cmd: d.cmd, ok: true, name: r.name, text: text,
                      boards: info.boards, components: info.components, blank: info.blank });
        });
      }).catch(function (e) { fail(ev, d, e); });
      return;
    }

    if (d.cmd === "import") {
      var want = summarize(String(d.text || ""));
      if (!d.text || want.boards === 0) return fail(ev, d, new Error("invalid-project"));
      importVlx(String(d.text), d.name).then(function () {
        return exportVlx();
      }).then(function (r) {
        return r.blob.text();
      }).then(function (text) {
        var got = summarize(text);
        if (got.boards !== want.boards) throw new Error("import-mismatch");
        reply(ev, { id: d.id, cmd: d.cmd, ok: true, boards: got.boards, components: got.components });
      }).catch(function (e) { fail(ev, d, e); });
      return;
    }

    fail(ev, d, new Error("unknown-command"));
  });

  /* ---- placas PRO: en esta instalacion no se pueden ejecutar, se ocultan de los selectores ---- */
  function hidePro() {
    if (!document.querySelector(".new-project-overlay, .component-card")) return;
    var cards = document.querySelectorAll(".new-project-card, .component-card");
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      if (c.getAttribute("data-noc-pro")) continue;
      var sp = c.querySelectorAll("span");
      for (var j = 0; j < sp.length; j++) {
        if ((sp[j].textContent || "").trim() === "PRO") {
          c.style.display = "none";
          c.setAttribute("data-noc-pro", "1");
          break;
        }
      }
    }
    var titles = document.querySelectorAll(".new-project-section-title");
    for (var k = 0; k < titles.length; k++) {
      var g = titles[k].nextElementSibling;
      if (!g || !g.classList.contains("new-project-grid")) continue;
      var vis = g.querySelector(".new-project-card:not([data-noc-pro])");
      titles[k].style.display = vis ? "" : "none";
      g.style.display = vis ? "" : "none";
    }
  }
  setInterval(function () { try { hidePro(); } catch (e) {} }, 300);

  /* ---- respaldo para navegadores sin :has(): oculta los items PRO de los menus abiertos ---- */
  setInterval(function () {
    try {
      if (!document.querySelector(".emb-menu")) return;
      var pro = document.querySelectorAll(".emb-item .emb-pro");
      for (var i = 0; i < pro.length; i++) {
        var it = pro[i].closest(".emb-item");
        if (it) it.style.display = "none";
      }
    } catch (e) {}
  }, 120);

  /* ---- aviso de listo + limpieza de la interfaz ---- */
  var announced = false;
  setInterval(function () {
    try {
      var tr = document.querySelectorAll(".emb-trigger");
      for (var i = 0; i < tr.length; i++) {
        if (/^(account|cuenta|conta)$/i.test((tr[i].textContent || "").trim())) {
          var root = tr[i].closest(".emb-root");
          if (root) root.style.display = "none";
        }
      }
      if (!announced && tr.length) {
        announced = true;
        window.parent.postMessage({ ns: NS, cmd: "ready", boot: BOOT }, "*");
      }
    } catch (e) {}
  }, 1500);

  /* ---- aviso de licencia y enlace al codigo fuente (AGPLv3, art. 13) ---- */
  (function () {
    var SOURCE_URL = "https://github.com/fed1484/fcit-velxio-integracion";
    var TXT = {
      es: ["Velxio \u00b7 AGPLv3 \u00b7 C\u00f3digo fuente",
           "Velxio \u00a9 David Montero Crespo. Software libre bajo GNU AGPLv3 y sin garant\u00eda. Clic para ver el c\u00f3digo fuente de las adaptaciones de esta instalaci\u00f3n."],
      en: ["Velxio \u00b7 AGPLv3 \u00b7 Source code",
           "Velxio \u00a9 David Montero Crespo. Free software under GNU AGPLv3, with no warranty. Click to view the source code of this installation's adaptations."],
      pt: ["Velxio \u00b7 AGPLv3 \u00b7 C\u00f3digo-fonte",
           "Velxio \u00a9 David Montero Crespo. Software livre sob GNU AGPLv3 e sem garantia. Clique para ver o c\u00f3digo-fonte das adapta\u00e7\u00f5es desta instala\u00e7\u00e3o."]
    };
    function mount() {
      try {
        if (document.getElementById("noc-aviso-licencia")) return;
        var lg = String(document.documentElement.lang || navigator.language || "es").slice(0, 2).toLowerCase();
        var t = TXT[lg] || TXT.es;
        var a = document.createElement("a");
        a.id = "noc-aviso-licencia";
        a.href = SOURCE_URL;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = t[0];
        a.title = t[1];
        a.style.cssText = "position:fixed;left:50%;bottom:4px;transform:translateX(-50%);z-index:2147483000;" +
          "font:11px/1.4 sans-serif;color:#8b949e;background:rgba(13,17,23,.78);padding:2px 10px;border-radius:4px;" +
          "text-decoration:none;white-space:nowrap";
        (document.body || document.documentElement).appendChild(a);
      } catch (e) {}
    }
    if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
  })();
})();
