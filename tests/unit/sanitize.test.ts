import { describe, expect, it } from "vitest";
import { sanitizeHtml } from "@/lib/utils/sanitize";

describe("sanitizeHtml", () => {
  it("removes script tags, event handlers, and dangerous URLs", () => {
    const dirty = [
      '<p onclick="alert(1)">Halo</p>',
      "<script>alert('xss')</script>",
      '<img src="x" onerror="fetch(\'https://evil.test\')" alt="aman" />',
      '<a href="javascript:alert(1)" target="_blank">Klik</a>',
      '<a href="https://example.org" target="_blank">Tautan</a>',
    ].join("");

    const clean = sanitizeHtml(dirty);

    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("alert(");
    expect(clean).not.toContain("onerror");
    expect(clean).not.toContain("onclick");
    expect(clean).not.toContain("javascript:");
    expect(clean).toContain("<p>Halo</p>");
    expect(clean).toContain(
      '<a href="https://example.org" target="_blank" rel="noopener noreferrer">Tautan</a>',
    );
  });

  it("preserves safe article typography and strips style/iframe", () => {
    const articleHtml = [
      "<h2>Judul Bagian</h2>",
      "<blockquote>Kutipan amanah</blockquote>",
      '<iframe src="https://evil.test"></iframe>',
      '<p style="color:red">Paragraf</p>',
      '<table><thead><tr><th colspan="2">Kolom</th></tr></thead><tbody><tr><td>A</td><td>B</td></tr></tbody></table>',
    ].join("");

    const clean = sanitizeHtml(articleHtml);

    expect(clean).toContain("<h2>Judul Bagian</h2>");
    expect(clean).toContain("<blockquote>Kutipan amanah</blockquote>");
    expect(clean).toContain('<th colspan="2">Kolom</th>');
    expect(clean).not.toContain("<iframe");
    expect(clean).not.toContain("style=");
  });

  it("blocks entity-encoded javascript URIs", () => {
    const encoded = '<a href="&#106;avascript:alert(1)">Bypass</a>';
    const clean = sanitizeHtml(encoded);
    expect(clean).not.toContain("javascript:");
    expect(clean).toContain("<a>Bypass</a>");
  });

  it("ignores out-of-range numeric entities without crashing and blocks protocol-relative URLs", () => {
    const malformed =
      '<a href="&#x110000;x">BadHex</a><a href="&#999999999;x">BadDec</a>' +
      '<a href="//evil.test/phish">ProtoLink</a>' +
      '<a href="&#47;/evil.test/phish">EntityProtoLink</a>' +
      '<img src="//evil.test/pixel.png" alt="tracker" />' +
      '<img src="/images/safe.png" alt="safe" />';
    const clean = sanitizeHtml(malformed);

    expect(clean).toContain("<a>BadHex</a>");
    expect(clean).toContain("<a>BadDec</a>");
    expect(clean).toContain("<a>ProtoLink</a>");
    expect(clean).toContain("<a>EntityProtoLink</a>");
    expect(clean).not.toContain("evil.test");
    expect(clean).toContain('<img src="/images/safe.png" alt="safe">');
  });

  it("is idempotent across save + render for & query params and preserves plain-text < and >", () => {
    const htmlWithAmp =
      '<p>Harta < nisab dan > 0. Baca <a href="https://example.com/?a=1&b=2" title="A & B">tautan</a>.</p>' +
      '<script>if (a < b) alert(1)</script><p>Tetap aman</p>';

    const saved = sanitizeHtml(htmlWithAmp);
    const rendered = sanitizeHtml(saved);

    expect(saved).toBe(rendered);
    expect(rendered).toContain("Harta &lt; nisab dan &gt; 0.");
    expect(rendered).toContain('href="https://example.com/?a=1&amp;b=2"');
    expect(rendered).toContain('title="A &amp; B"');
    expect(rendered).not.toContain("&amp;amp;");
    expect(rendered).not.toContain("alert(1)");
    expect(rendered).toContain("<p>Tetap aman</p>");
  });
});
