(function () {
  "use strict";
  var config = window.ECO_SITE_CONFIG || {};
  var gtmId = String(config.gtmId || "").trim();
  var storageKey = "eco-cookie-consent-v1";
  window.dataLayer = window.dataLayer || [];
  function gtag(){ window.dataLayer.push(arguments); }
  gtag("consent", "default", {
    analytics_storage: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    functionality_storage: "granted",
    security_storage: "granted"
  });

  function readConsent() {
    try {
      var saved = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (!saved || typeof saved !== "object" ||
          typeof saved.analytics !== "boolean" ||
          typeof saved.marketing !== "boolean") return null;
      return { necessary: true, analytics: saved.analytics, marketing: saved.marketing };
    } catch (e) { return null; }
  }
  function updateConsent(consent) {
    var analytics = !!consent.analytics;
    var marketing = !!consent.marketing;
    gtag("consent", "update", {
      analytics_storage: analytics ? "granted" : "denied",
      ad_storage: marketing ? "granted" : "denied",
      ad_user_data: marketing ? "granted" : "denied",
      ad_personalization: marketing ? "granted" : "denied"
    });
    window.dataLayer.push({
      event: "eco_consent_update",
      consent_necessary: true,
      consent_analytics: analytics,
      consent_marketing: marketing
    });
    if (analytics || marketing) {
      if (gtmId) loadGtm();
      if (!pageViewSent) {
        window.dataLayer.push({ event: "page_view" });
        pageViewSent = true;
      }
    }
  }
  var gtmLoaded = false;
  var pageViewSent = false;
  function loadGtm() {
    if (gtmLoaded || !/^GTM-[A-Z0-9]+$/i.test(gtmId)) return;
    gtmLoaded = true;
    var script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(gtmId);
    document.head.appendChild(script);
    window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  }

  function pageType() {
    var path = location.pathname;
    if (/\/liturgia-diaria\/?$/i.test(path)) return "liturgia";
    if (/\/biblia(?:\/|$)/i.test(path)) return "biblia";
    if (/\/santo-do-dia\/?$/i.test(path)) return "santo";
    if (/\/angelus(?:\/|$)/i.test(path)) return document.querySelector(".angelus-editorial") ? "angelus_artigo" : "angelus_arquivo";
    if (/\/category\/|\/tag\//i.test(path)) return "arquivo";
    if (document.querySelector(".post-article, article.post")) return "artigo";
    if (/\/publicacoes\/?$/i.test(path)) return "publicacoes";
    if (path === "/" || /\/site\/?$/.test(path)) return "inicio";
    return "pagina";
  }
  var type = pageType();
  var h1 = document.querySelector("h1");
  window.dataLayer.push({
    event: "eco_page_context",
    page_type: type,
    page_title: document.title,
    page_location: location.href,
    page_path: location.pathname + location.search,
    content_title: h1 ? h1.textContent.trim() : document.title,
    content_type: type,
    site_name: "Eco da Palavra",
    site_environment: config.environment || "unknown",
    publication_origin: config.publicationOrigin || location.origin
  });
  document.addEventListener("click", function (event) {
    var target = event.target.closest("a,button");
    if (!target) return;
    var speech = target.getAttribute("data-speech");
    if (speech) {
      window.dataLayer.push({ event: "eco_read_aloud", action: speech, page_type: type });
      return;
    }
    if (target.matches("[data-site-theme]") || target.id === "themeBtn") {
      window.dataLayer.push({
        event: "eco_accessibility_setting",
        setting: "theme",
        value: document.documentElement.getAttribute("data-theme") || "light",
        page_type: type
      });
    }
    if (target.matches("[data-site-font]") || target.id === "fontDown" || target.id === "fontUp") {
      var fontAdjustment = target.hasAttribute("data-site-font")
        ? Number(target.getAttribute("data-site-font")) || 0
        : target.id === "fontDown" ? -1 : 1;
      window.dataLayer.push({
        event: "eco_accessibility_setting",
        setting: "font_scale",
        adjustment: fontAdjustment,
        value: getComputedStyle(document.documentElement).getPropertyValue("--site-font-scale").trim() ||
          getComputedStyle(document.documentElement).getPropertyValue("--reading-size").trim() || "1",
        page_type: type
      });
    }
    if (target.matches(".eco-copy-link,.copy-link,.angelus-copy-link")) {
      var copyUrl = target.getAttribute("data-copy-url") || location.href;
      if (target.matches(".eco-copy-link")) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(copyUrl).then(function () {
            target.textContent = "Link copiado";
          }).catch(function () { window.prompt("Copie o link:", copyUrl); });
        } else {
          window.prompt("Copie o link:", copyUrl);
        }
      }
      window.dataLayer.push({ event: "eco_share", share_method: "copy_link", share_url: copyUrl, page_type: type });
      return;
    }
    var href = target.href || "";
    var linkText = (target.textContent || "").trim().slice(0,100);
    if (/whatsapp|facebook|instagram|telegram|share/i.test(href) || target.matches("[data-share]")) {
      window.dataLayer.push({ event: "eco_share", share_url: href, page_type: type });
    } else if (href && target.host && target.host !== location.host) {
      window.dataLayer.push({ event: "eco_outbound_click", link_url: href, link_text: linkText, page_type: type });
    } else if (target.tagName === "A" && href && target.host === location.host) {
      window.dataLayer.push({ event: "eco_internal_navigation", link_url: href, link_text: linkText, page_type: type });
    }
  });

  function buildShareControls() {
    if (document.querySelector(".share-links,.angelus-share-links")) return;
    var reader = document.querySelector("main .reading-assistant");
    var nav = document.querySelector("main .eco-share-links");
    if (!reader) {
      if (nav) nav.remove();
      return;
    }
    var target = reader.closest(".oracao-detail,.bible-reading,.post-article,.angelus-editorial") ||
      reader.closest(".bible-chapters") || reader.parentElement;
    if (!target) return;
    var url = new URL(location.href);
    url.hash = "";
    var shareUrl = url.href;
    var titleNode = document.querySelector("main h1");
    var title = titleNode ? titleNode.textContent.trim() : document.title;
    if (!nav) {
      nav = document.createElement("nav");
      nav.className = "eco-share-links";
      nav.setAttribute("aria-label", "Compartilhar conteúdo");
      nav.innerHTML = '<span>Compartilhe este conteúdo:</span>' +
        '<a data-share target="_blank" rel="noopener noreferrer nofollow">Facebook</a>' +
        '<a data-share target="_blank" rel="noopener noreferrer nofollow">WhatsApp</a>' +
        '<a data-share target="_blank" rel="noopener noreferrer nofollow">LinkedIn</a>' +
        '<button type="button" class="eco-copy-link">Copiar link</button>';
    }
    var links = nav.querySelectorAll("a[data-share]");
    if (links.length === 3) {
      links[0].href = "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(shareUrl);
      links[1].href = "https://api.whatsapp.com/send?text=" + encodeURIComponent(title + " " + shareUrl);
      links[2].href = "https://www.linkedin.com/sharing/share-offsite/?url=" + encodeURIComponent(shareUrl);
    }
    var copy = nav.querySelector(".eco-copy-link");
    if (copy) copy.setAttribute("data-copy-url", shareUrl);
    if (nav.parentElement !== target.parentElement || nav.previousElementSibling !== target) {
      target.insertAdjacentElement("afterend", nav);
    }
  }
  buildShareControls();
  var shareObserverRoot = document.querySelector("main");
  if (shareObserverRoot && window.MutationObserver) {
    var shareObserver = new MutationObserver(function () { buildShareControls(); });
    shareObserver.observe(shareObserverRoot, { childList: true, subtree: true });
  }

  var banner, dialog, preferencesReturnFocus;
  function closePreferences() {
    if (!dialog || dialog.hidden) return;
    dialog.hidden = true;
    if (preferencesReturnFocus && !preferencesReturnFocus.closest("[hidden]") &&
        typeof preferencesReturnFocus.focus === "function") {
      preferencesReturnFocus.focus();
    } else {
      var manageButton = document.querySelector(".eco-cookie-manage");
      if (manageButton) manageButton.focus();
    }
    preferencesReturnFocus = null;
  }
  function saveConsent(consent, action) {
    consent.necessary = true;
    consent.updatedAt = new Date().toISOString();
    consent.version = 1;
    try { localStorage.setItem(storageKey, JSON.stringify(consent)); } catch (e) {}
    updateConsent(consent);
    if (banner) banner.hidden = true;
    closePreferences();
    window.dataLayer.push({
      event: "eco_cookie_consent_saved",
      consent_necessary: true,
      consent_analytics: !!consent.analytics,
      consent_marketing: !!consent.marketing,
      consent_action: action || "customize"
    });
  }
  function openPreferences() {
    if (dialog) {
      preferencesReturnFocus = document.activeElement;
      var stored = currentConsent();
      document.getElementById("eco-consent-analytics").checked = !!stored.analytics;
      document.getElementById("eco-consent-marketing").checked = !!stored.marketing;
      dialog.hidden = false;
      var first = document.getElementById("eco-consent-analytics");
      if (first) first.focus();
    }
  }
  function currentConsent() {
    return readConsent() || { necessary: true, analytics: false, marketing: false };
  }
  function buildConsentUi() {
    var style = document.createElement("style");
    style.textContent = [
      "#eco-cookie-banner[hidden],#eco-cookie-dialog[hidden]{display:none!important}",
      "#eco-cookie-banner{position:fixed;z-index:99990;left:16px;right:16px;bottom:16px;max-width:760px;margin:auto;padding:20px;background:#fff;color:#202532;border:1px solid #d9deea;border-radius:14px;box-shadow:0 12px 44px rgba(15,25,45,.22);font:14px/1.55 system-ui,sans-serif}",
      "#eco-cookie-banner h2,#eco-cookie-dialog h2{font:700 18px/1.3 system-ui,sans-serif;margin:0 0 8px;color:#202532}",
      "#eco-cookie-banner p{margin:0 0 14px;color:#4d5668}",
      ".eco-cookie-actions{display:flex;gap:8px;flex-wrap:wrap}",
      ".eco-cookie-actions button,.eco-cookie-save{min-height:42px;padding:9px 14px;border-radius:8px;border:1px solid #cbd2df;background:#fff;color:#263653;font:600 13px system-ui,sans-serif;cursor:pointer}",
      ".eco-cookie-actions .primary,.eco-cookie-save{background:#4057a7;color:#fff;border-color:#4057a7}",
      "#eco-cookie-dialog{position:fixed;z-index:99999;inset:0;background:rgba(12,20,36,.62);display:grid;place-items:center;padding:16px;font:14px/1.5 system-ui,sans-serif}",
      ".eco-cookie-panel{width:min(100%,520px);padding:22px;background:#fff;border-radius:14px;box-shadow:0 16px 50px rgba(0,0,0,.25);color:#202532}",
      ".eco-cookie-option{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:13px 0;border-top:1px solid #e5e8ef}",
      ".eco-cookie-option strong{display:block}.eco-cookie-option small{display:block;color:#626d80;margin-top:3px}",
      ".eco-cookie-option input{width:20px;height:20px;accent-color:#4057a7}",
      ".eco-cookie-manage{position:fixed;z-index:99980;right:14px;bottom:14px;border:1px solid #cbd2df;border-radius:30px;padding:9px 13px;background:#fff;color:#263653;font:600 12px system-ui,sans-serif;box-shadow:0 3px 14px rgba(0,0,0,.12);cursor:pointer}",
      "@media(max-width:520px){#eco-cookie-banner{left:10px;right:10px;bottom:10px;padding:16px}.eco-cookie-actions button{flex:1 1 100%}}"
    ].join("");
    document.head.appendChild(style);

    banner = document.createElement("section");
    banner.id = "eco-cookie-banner";
    banner.setAttribute("role","region");
    banner.setAttribute("aria-label","Preferências de privacidade");
    banner.hidden = !!readConsent();
    banner.innerHTML = '<h2>Privacidade e cookies</h2><p>Utilizamos cookies essenciais para o funcionamento do Eco da Palavra. Com sua autorização, também poderemos utilizar ferramentas de análise para compreender o uso do site e melhorar a experiência. Você pode aceitar, rejeitar ou escolher suas preferências.</p><div class="eco-cookie-actions"><button type="button" class="primary" data-eco-accept>Aceitar todos</button><button type="button" data-eco-reject>Rejeitar não essenciais</button><button type="button" data-eco-customize>Personalizar</button></div>';
    document.body.appendChild(banner);

    dialog = document.createElement("div");
    dialog.id = "eco-cookie-dialog";
    dialog.hidden = true;
    dialog.innerHTML = '<section class="eco-cookie-panel" role="dialog" aria-modal="true" aria-labelledby="eco-cookie-title"><h2 id="eco-cookie-title">Preferências de cookies</h2><p>Os cookies essenciais são necessários para o funcionamento do site e não podem ser desativados. As demais categorias ficam desativadas até sua autorização.</p><div class="eco-cookie-option"><span><strong>Essenciais</strong><small>Segurança, funcionamento e armazenamento da sua escolha.</small></span><input type="checkbox" checked disabled aria-label="Cookies essenciais sempre ativos"></div><label class="eco-cookie-option"><span><strong>Análise</strong><small>Medição de audiência e melhoria da experiência.</small></span><input type="checkbox" id="eco-consent-analytics"></label><label class="eco-cookie-option"><span><strong>Marketing</strong><small>Recursos de publicidade e personalização, se ativados futuramente.</small></span><input type="checkbox" id="eco-consent-marketing"></label><div class="eco-cookie-actions"><button type="button" class="eco-cookie-save" data-eco-save>Salvar preferências</button><button type="button" data-eco-close>Cancelar</button></div></section>';
    document.body.appendChild(dialog);

    var manage = document.createElement("button");
    manage.type = "button";
    manage.className = "eco-cookie-manage";
    manage.textContent = "Preferências de cookies";
    manage.addEventListener("click", openPreferences);
    document.body.appendChild(manage);

    banner.addEventListener("click", function (event) {
      if (event.target.closest("[data-eco-accept]")) saveConsent({analytics:true,marketing:true}, "accept_all");
      if (event.target.closest("[data-eco-reject]")) saveConsent({analytics:false,marketing:false}, "reject_non_essential");
      if (event.target.closest("[data-eco-customize]")) openPreferences();
    });
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog || event.target.closest("[data-eco-close]")) closePreferences();
      if (event.target.closest("[data-eco-save]")) {
        saveConsent({
          analytics: !!document.getElementById("eco-consent-analytics").checked,
          marketing: !!document.getElementById("eco-consent-marketing").checked
        }, "customize");
      }
    });
    dialog.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        event.preventDefault();
        closePreferences();
        return;
      }
      if (event.key !== "Tab") return;
      var focusable = Array.from(dialog.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
      )).filter(function (element) { return element.offsetWidth || element.offsetHeight || element.getClientRects().length; });
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
    var stored = currentConsent();
    document.getElementById("eco-consent-analytics").checked = !!stored.analytics;
    document.getElementById("eco-consent-marketing").checked = !!stored.marketing;
  }

  buildConsentUi();
  var existing = readConsent();
  if (existing) updateConsent(existing);
  else window.dataLayer.push({ event: "eco_consent_required" });
})();