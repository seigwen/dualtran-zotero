/**
 * Feedback-channel gate (FEEDBACK SPEC 1.0.0, rules F1–F4).
 *
 * The pane half (labels, click → io.launchURL) lives in `preferences.test.js`
 * and drives the real xhtml markup. This file covers the shipped URL builders,
 * the diagnostics red line, the locale matrix and the shared validator with its
 * negative controls.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "..");
const require = createRequire(import.meta.url);
const feedback = require(path.join(ROOT, "content/feedback.js"));
const pkg = require(path.join(ROOT, "package.json"));

const INFO = { version: pkg.version, platform: "Linux" };
const KEYS = ["btnFeedback", "feedbackIntro", "feedbackOpenIssue", "feedbackSendEmail"];
const LOCALE_CODES = fs
  .readdirSync(path.join(ROOT, "locales"))
  .filter((name) => name.endsWith(".json"))
  .map((name) => name.slice(0, -5));

function localeMessages(code) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, "locales", `${code}.json`), "utf8"));
}

describe("feedback destinations (F2)", () => {
  it("opens this repository's pre-filled issue form", () => {
    const url = new URL(feedback.buildIssueUrl(INFO));
    expect(`${url.origin}${url.pathname}`).toBe(`https://github.com/${feedback.REPO}/issues/new`);
    const body = url.searchParams.get("body") || "";
    expect(url.searchParams.get("title")).toContain("Zotero");
    expect(body).toContain("Zotero");
    expect(body).toContain(pkg.version);
    expect(body).toMatch(/platform/i);
    expect(feedback.buildIssueUrl(INFO).length).toBeLessThanOrEqual(1800);
  });

  it("offers the no-account mailto fallback", () => {
    const url = new URL(feedback.buildMailtoUrl(INFO));
    expect(url.protocol).toBe("mailto:");
    expect(url.pathname).toBe(feedback.EMAIL);
    expect(url.searchParams.get("subject")).toContain(pkg.version);
    expect(url.searchParams.get("body")).toContain("Zotero");
  });

  it("never carries a key or an endpoint", () => {
    for (const needle of ["apiKey", "api_key", "Bearer ", "sk-live-abcdef123456"]) {
      expect(feedback.buildIssueUrl(INFO)).not.toContain(needle);
      expect(feedback.buildMailtoUrl(INFO)).not.toContain(needle);
    }
    expect(feedback.formatDiagnostics({ ...INFO, platform: "Linux sk-live-abcdef123456" })).not.toMatch(/https?:\/\//);
  });
});

describe("feedback i18n (F3)", () => {
  it("ships every key in all 38 languages, translated outside zh/ja", () => {
    expect(LOCALE_CODES).toHaveLength(38);
    for (const code of LOCALE_CODES) {
      const messages = localeMessages(code);
      for (const key of KEYS) expect(messages[key], `${code}:${key}`).toBeTruthy();
      if (!/^zh|^ja/.test(code)) {
        expect(KEYS.map((key) => messages[key]).join(" "), code).not.toMatch(/[\u4e00-\u9fff]/);
      }
    }
    expect(localeMessages("zh_CN").btnFeedback).toBe("反馈问题");
  });
});

describe("feedback gate", () => {
  it("caught all negative controls before validating the payload", async () => {
    const kit = await import("../scripts/feedback/validate.mjs");
    expect(kit.feedbackSelfTest()).toBe(6);
    const en = localeMessages("en");
    const payload = {
      spec: kit.FEEDBACK_SPEC_VERSION,
      host: "dualtran-zotero",
      displayName: "Zotero",
      repo: feedback.REPO,
      email: feedback.EMAIL,
      version: pkg.version,
      entries: [{ kind: "settings", label: en.btnFeedback, labelKey: "btnFeedback", actions: 2 }],
      destinations: { issue: feedback.buildIssueUrl(INFO), mailto: feedback.buildMailtoUrl(INFO) },
      i18n: {
        localeCount: LOCALE_CODES.length,
        keys: KEYS,
        missing: LOCALE_CODES.filter((code) => KEYS.some((key) => !localeMessages(code)[key])),
      },
      platformLimits: [],
      silent: false,
    };
    expect(kit.validateFeedback(payload)).toMatchObject({ host: "dualtran-zotero", entries: 1, locales: 38 });
  });
});
