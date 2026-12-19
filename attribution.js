/* First-party gclid + utm capture, persisted locally and passed to outbound app links. */
(function () {
  "use strict";
  var STORE_KEY = "selfdrive_attribution_v1";
  var PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid"];
  var data = {};

  function readQuery() {
    var found = {};
    try {
      var query = new URLSearchParams(window.location.search || "");
      PARAMS.forEach(function (name) {
        var value = query.get(name);
        if (value) found[name] = value.slice(0, 300);
      });
    } catch (_err) {
      /* URLSearchParams unavailable */
    }
    return found;
  }

  function readStored() {
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      var parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_err) {
      return {};
    }
  }

  function writeStored(value) {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(value));
    } catch (_err) {
      /* storage may be blocked; the in-memory copy still works for this page */
    }
  }

  function capture() {
    var now = new Date().toISOString();
    var stored = readStored();
    var query = readQuery();
    data = {};
    Object.keys(stored).forEach(function (key) { data[key] = stored[key]; });
    Object.keys(query).forEach(function (key) { data[key] = query[key]; });
    if (!data.first_seen) data.first_seen = now;
    data.last_seen = now;
    if (!data.landing_page) {
      data.landing_page = String(window.location.href || "").split("#")[0];
    }
    writeStored(data);
    if (Object.keys(query).length > 0) {
      pushEvent("selfdrive_attribution_captured", {
        utm_source: data.utm_source || "",
        utm_medium: data.utm_medium || "",
        utm_campaign: data.utm_campaign || "",
        utm_term: data.utm_term || "",
        utm_content: data.utm_content || "",
        has_gclid: Boolean(data.gclid)
      });
    }
    return data;
  }

  function pushEvent(name, payload) {
    try {
      window.dataLayer = window.dataLayer || [];
      var event = { event: name };
      Object.keys(payload || {}).forEach(function (key) { event[key] = payload[key]; });
      window.dataLayer.push(event);
    } catch (_err) {
      /* dataLayer is optional */
    }
  }

  function decorateUrl(href) {
    var attribution = capture();
    var names = PARAMS.filter(function (name) { return Boolean(attribution[name]); });
    if (names.length === 0) return href;
    try {
      var url = new URL(href, window.location.href);
      if (url.protocol !== "https:" && url.protocol !== "http:") return href;
      names.forEach(function (name) { url.searchParams.set(name, attribution[name]); });
      return url.toString();
    } catch (_err) {
      return href;
    }
  }

  function bindOutboundLinks() {
    var links = document.querySelectorAll("a[data-attribution]");
    for (var i = 0; i < links.length; i += 1) {
      links[i].addEventListener("click", function (event) {
        var anchor = event.currentTarget;
        var original = anchor.getAttribute("href") || "";
        var decorated = decorateUrl(original);
        if (decorated !== original) anchor.setAttribute("href", decorated);
        pushEvent("selfdrive_outbound_click", {
          link_url: decorated,
          link_text: (anchor.textContent || "").trim().slice(0, 80)
        });
      });
    }
  }

  capture();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindOutboundLinks);
  } else {
    bindOutboundLinks();
  }
  window.__selfdriveAttribution = {
    params: PARAMS.slice(),
    get: function () { return capture(); },
    decorateUrl: decorateUrl
  };
})();
