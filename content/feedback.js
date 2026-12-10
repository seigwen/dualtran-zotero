/**
 * Feedback channel (FEEDBACK SPEC 1.0.0, rules F1–F4) — preference-pane script.
 *
 * Classic browser script on purpose: Zotero's pane evaluates content scripts with
 * loadSubScript, which expects a plain global script. It publishes
 * `DualTranFeedback` on the pane's global object; the gate evaluates this exact
 * file in a sandbox, so what is tested is what ships.
 *
 * Red line (asserted negatively in tests/preferences.test.js): the artifacts NEVER
 * carry an API key, a custom endpoint, message text or the account address.
 * Only the host, the DualTran version and the platform reach the form / draft.
 */
(function (root) {
  "use strict";

  var FEEDBACK_EMAIL = "seigwen@gmail.com";
  var FEEDBACK_REPO = "seigwen/dualtran-zotero";
  var FEEDBACK_HOST = "Zotero";
  var MAX_URL_LENGTH = 1800;

  function clamp(value, max) {
    var text = String(value === undefined || value === null ? "" : value);
    return text.length > max ? text.slice(0, max) : text;
  }

  function diagnostics(info) {
    var host = info.hostVersion ? FEEDBACK_HOST + " " + info.hostVersion : FEEDBACK_HOST;
    return [
      "### What happened",
      "<!-- Describe the problem here -->",
      "",
      "### Diagnostics",
      "- Host: " + clamp(host, 120),
      "- DualTran: " + clamp(info.version, 40),
      "- Platform: " + clamp(info.platform, 120),
    ].join("\n");
  }

  function fitUrl(url) {
    if (url.length <= MAX_URL_LENGTH) return url;
    var marker = "%0A%0A### Diagnostics";
    var cut = url.lastIndexOf(marker);
    return cut > 0 ? url.slice(0, cut) : url.slice(0, MAX_URL_LENGTH);
  }

  function buildIssueUrl(info) {
    var title = "[" + FEEDBACK_HOST + "] Bug report";
    var body = diagnostics(info);
    return fitUrl(
      "https://github.com/" +
        FEEDBACK_REPO +
        "/issues/new?title=" +
        encodeURIComponent(title) +
        "&body=" +
        encodeURIComponent(body)
    );
  }

  function buildSubject(version) {
    return "[DualTran for " + FEEDBACK_HOST + " " + version + "] Feedback";
  }

  function buildMailtoUrl(info) {
    return fitUrl(
      "mailto:" + FEEDBACK_EMAIL + "?subject=" + encodeURIComponent(buildSubject(info.version)) + "&body=" + encodeURIComponent(diagnostics(info))
    );
  }

  function detectPlatform() {
    var ua = (typeof navigator !== "undefined" && navigator.userAgent) || "";
    if (/Android/i.test(ua)) return "Android";
    if (/Windows/i.test(ua)) return "Windows";
    if (/Mac OS X|Macintosh/i.test(ua)) return "macOS";
    if (/Linux/i.test(ua)) return "Linux";
    return "unknown";
  }

  var api = {
    EMAIL: FEEDBACK_EMAIL,
    HOST: FEEDBACK_HOST,
    REPO: FEEDBACK_REPO,
    buildIssueUrl: buildIssueUrl,
    buildMailtoUrl: buildMailtoUrl,
    buildSubject: buildSubject,
    detectPlatform: detectPlatform,
    formatDiagnostics: diagnostics,
  };

  if (typeof module === "object" && module.exports) module.exports = api;
  else root.DualTranFeedback = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
