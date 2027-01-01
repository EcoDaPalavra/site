const fs = require("node:fs");
const path = require("node:path");

const OUT = path.resolve("dist");
const BASE_PATH = normalizeBase(process.env.BASE_PATH || "/site/");
const PUBLICATION_ORIGIN = cleanOrigin(process.env.PUBLICATION_ORIGIN || "https://ecodapalavra.github.io");
const CANONICAL_ORIGIN = cleanOrigin(process.env.CANONICAL_ORIGIN || PUBLICATION_ORIGIN);
const INDEXABLE = String(process.env.INDEXABLE || "false").toLowerCase() === "true";
const GTM_CONTAINER_ID = String(process.env.GTM_CONTAINER_ID || "").trim();
const GOOGLE_SITE_VERIFICATION = String(process.env.GOOGLE_SITE_VERIFICATION || "").trim();
const ENVIRONMENT = INDEXABLE ? "production" : "staging";

function normalizeBase(value) {
  let result = String(value || "/").trim();
  if (!result.startsWith("/")) result = "/" + result;
  if (!result.endsWith("/")) result += "/";
  return result;
}
function cleanOrigin(value) {
  return String(value || "").replace(/\/+$/, "");
}
function walk(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function routeFor(file) {
  const relative = path.relative(OUT, file).split(path.sep).join("/");
  if (relative === "index.html") return BASE_PATH;
  if (relative.endsWith("/index.html")) return BASE_PATH + relative.slice(0, -"index.html".length);
  if (relative.endsWith(".html")) return BASE_PATH + relative.slice(0, -5) + "/";
  return BASE_PATH;
}
function replaceMeta(html, pattern, replacement) {
  return pattern.test(html) ? html.replace(pattern, replacement) : html;
}

function metaValue(html, attribute, key) {
  const pattern = new RegExp("<meta\\b(?=[^>]*\\b" + attribute + "=[\\"']" + key + "[\\"'])[^>]*\\bcontent=[\\"']([^\\"']*)[\\"'][^>]*>", "i");
  const match = html.match(pattern);
  return match ? match[1] : "";
}
function setMeta(html, attribute, key, value) {
  const pattern = new RegExp("<meta\\b(?=[^>]*\\b" + attribute + "=[\\"']" + key + "[\\"'])[^>]*>", "gi");
  const tag = '<meta ' + attribute + '="' + escapeHtml(key) + '" content="' + escapeHtml(value) + '">';
  let found = false;
  html = html.replace(pattern, () => { if (found) return ""; found = true; return tag; });
  return found ? html : html.replace("</head>", tag + "</head>");
}
function normalizeMetadata(html, canonical) {
  const titleMatch = html.match(/<title[^>]*>([\\s\\S]*?)<\\/title>/i);
  const h1Match = html.match(/<h1[^>]*>([\\s\\S]*?)<\\/h1>/i);
  const title = (titleMatch ? titleMatch[1] : h1Match ? h1Match[1] : "Eco da Palavra").replace(/<[^>]+>/g, "").replace(/\\s+/g, " ").trim();
  let description = metaValue(html, "name", "description");
  if (!description) description = (h1Match ? h1Match[1] : title).replace(/<[^>]+>/g, "").replace(/\\s+/g, " ").trim();
  description = description.slice(0, 160);
  const image = metaValue(html, "property", "og:image") || "https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/655a8-logo-eco-da-palavra-para-shared.png";
  const isArticle = /<article[^>]*class=["'][^"']*(?:angelus-editorial|post-article)[^"']*["']/i.test(html);
  html = setMeta(html, "name", "description", description);
  html = setMeta(html, "property", "og:type", isArticle ? "article" : "website");
  html = setMeta(html, "property", "og:locale", "pt_BR");
  html = setMeta(html, "property", "og:site_name", "Eco da Palavra");
  html = setMeta(html, "property", "og:title", title);
  html = setMeta(html, "property", "og:description", description);
  html = setMeta(html, "property", "og:url", canonical);
  html = setMeta(html, "property", "og:image", image);
  html = setMeta(html, "property", "og:image:alt", title);
  html = setMeta(html, "name", "twitter:card", "summary_large_image");
  html = setMeta(html, "name", "twitter:title", title);
  html = setMeta(html, "name", "twitter:description", description);
  html = setMeta(html, "name", "twitter:image", image);
  return html;
}

function jsonLdFor(html, canonical) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const descMatch = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["'][^>]*>/i);
  const title = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim() : "Eco da Palavra";
  const description = descMatch ? descMatch[1] : "";
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const pageName = h1Match ? h1Match[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim() : title;
  const imageMatch = html.match(/<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i);
  const image = imageMatch ? imageMatch[1] : "";
  const graph = [
    {
      "@type": "Organization",
      "@id": CANONICAL_ORIGIN + "/#organization",
      "name": "Eco da Palavra",
      "url": CANONICAL_ORIGIN + "/",
      "logo": {"@type":"ImageObject","url":"https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/655a8-logo-eco-da-palavra-para-shared.png"}
    },
    {
      "@type": "WebSite",
      "@id": CANONICAL_ORIGIN + "/#website",
      "url": CANONICAL_ORIGIN + "/",
      "name": "Eco da Palavra",
      "inLanguage": "pt-BR",
      "publisher": {"@id": CANONICAL_ORIGIN + "/#organization"}
    },
    {
      "@type": "WebPage",
      "@id": canonical + "#webpage",
      "url": canonical,
      "name": pageName || title,
      "description": description,
      "inLanguage": "pt-BR",
      "isPartOf": {"@id": CANONICAL_ORIGIN + "/#website"},
      "publisher": {"@id": CANONICAL_ORIGIN + "/#organization"}
    }
  ];
  const isAngelusArticle = /<article[^>]*class=["\'][^"\']*angelus-editorial[^"\']*["\']/i.test(html);
  if (isAngelusArticle || /<(?:article|div)[^>]*class=["\'][^"\']*(?:post-article|post-content)[^"\']*["\']/i.test(html)) {
    const article = {
      "@type": "Article",
      "@id": canonical + "#article",
      "mainEntityOfPage": {"@id": canonical + "#webpage"},
      "headline": pageName || title,
      "description": description,
      "inLanguage": "pt-BR",
      "publisher": {"@id": CANONICAL_ORIGIN + "/#organization"}
    };
    if (image) article.image = [image];
    const date = html.match(/<time[^>]+datetime=["']([^"']+)["']/i);
    if (date) article.datePublished = date[1];
    if (isAngelusArticle) {
      article.author = {"@type":"Organization","name":"Eco da Palavra","url":CANONICAL_ORIGIN + "/"};
      article.articleSection = "Angelus do Papa";
      const pope = html.match(/class=["']angelus-byline["'][\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/i);
      if (pope) article.about = {"@type":"Person","name":pope[1].replace(/<[^>]+>/g,"").trim()};
      const source = html.match(/class=["']angelus-source-box["'][\s\S]*?<a[^>]+href=["']([^"']+)["']/i);
      if (source) { article.isBasedOn = source[1]; article.citation = source[1]; }
      const tags = html.match(/<ul[^>]*class=["']angelus-tags["'][^>]*>([\s\S]*?)<\/ul>/i);
      if (tags) article.keywords = Array.from(tags[1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)).map(match => match[1].replace(/<[^>]+>/g,"").trim()).filter(Boolean);
      graph.push({
        "@type":"BreadcrumbList",
        "@id":canonical + "#breadcrumb",
        "itemListElement":[
          {"@type":"ListItem","position":1,"name":"Início","item":CANONICAL_ORIGIN + "/"},
          {"@type":"ListItem","position":2,"name":"Angelus do Papa","item":CANONICAL_ORIGIN + "/angelus/"},
          {"@type":"ListItem","position":3,"name":pageName || title,"item":canonical}
        ]
      });
    }
    const author = html.match(/class=["'][^"']*author[^"']*["'][^>]*>([\s\S]{0,300}?)<\//i);
    if (author) article.author = {"@type":"Person","name":author[1].replace(/<[^>]+>/g,"").trim()};
    graph.push(article);
  }
  return '<script type="application/ld+json" id="eco-global-schema">' +
    JSON.stringify({"@context":"https://schema.org","@graph":graph}).replace(/</g,"\\u003c") +
    "</script>";
}

if (!fs.existsSync(OUT)) throw new Error("A pasta dist não existe.");

// Os geradores copiam apenas os assets próprios do site. Garanta que os
// recursos globais de consentimento/dataLayer também sejam publicados em dist.
const outputAssets = path.join(OUT, "assets");
fs.mkdirSync(outputAssets, { recursive: true });
for (const asset of ["site-integrations.css", "site-integrations.js"]) {
  const source = path.resolve("assets", asset);
  if (!fs.existsSync(source)) throw new Error("Asset global não encontrado: " + source);
  fs.copyFileSync(source, path.join(outputAssets, asset));
}

const htmlFiles = walk(OUT).filter(file => file.endsWith(".html"));
if (!htmlFiles.length) throw new Error("Nenhuma página HTML encontrada para aplicar a infraestrutura global.");

for (const file of htmlFiles) {
  let html = fs.readFileSync(file, "utf8");
  const route = routeFor(file);
  const canonical = CANONICAL_ORIGIN + route;
  html = normalizeMetadata(html, canonical);
  html = html.replace(/<meta\s+name=["']robots["'][^>]*>/i, "");
  html = html.replace(/<link\s+rel=["']canonical["'][^>]*>/i, "");
  html = html.replace(/<meta\s+property=["']og:url["'][^>]*>/i, "");
  html = html.replace(/<script[^>]*id=["']structured-data["'][^>]*>[\s\S]*?<\/script>/i, "");
  html = html.replace("</head>",
    '<meta name="robots" content="' + (INDEXABLE ? "index,follow,max-image-preview:large" : "noindex,follow,noarchive") + '">' +
    '<link rel="canonical" href="' + escapeHtml(canonical) + '">' +
    '<meta property="og:url" content="' + escapeHtml(canonical) + '">' +
    '<meta name="googlebot" content="' + (INDEXABLE ? "index,follow,max-image-preview:large" : "noindex,follow,noarchive") + '">' +
    (GOOGLE_SITE_VERIFICATION ? '<meta name="google-site-verification" content="' + escapeHtml(GOOGLE_SITE_VERIFICATION) + '">' : "") +
    '<script>window.ECO_SITE_CONFIG=' + JSON.stringify({gtmId:GTM_CONTAINER_ID,environment:ENVIRONMENT,publicationOrigin:PUBLICATION_ORIGIN}) + ';</script>' +
    '<link rel="stylesheet" href="' + BASE_PATH + 'assets/site-integrations.css">' +
    '<script src="' + BASE_PATH + 'assets/site-integrations.js" defer></script>' +
    jsonLdFor(html, canonical) + "</head>");
  fs.writeFileSync(file, html, "utf8");
}

for (const file of walk(OUT).filter(file => /\.(xml|txt)$/i.test(file))) {
  let content = fs.readFileSync(file, "utf8");
  content = content.replace(/https:\/\/ecodapalavra\.com\.br/g, CANONICAL_ORIGIN);
  if (file.endsWith("robots.txt") && !INDEXABLE) {
    content = "User-agent: *\nAllow: /\n# Ambiente de homologação: páginas HTML usam noindex.\n";
  }
  fs.writeFileSync(file, content, "utf8");
}
const robotsFile = path.join(OUT, "robots.txt");
if (!fs.existsSync(robotsFile) || !INDEXABLE) {
  const robots = INDEXABLE
    ? "User-agent: *\nAllow: /\nSitemap: " + CANONICAL_ORIGIN + "/sitemap_index.xml\n"
    : "User-agent: *\nAllow: /\n# Ambiente de homologação: páginas HTML usam noindex.\n";
  fs.writeFileSync(robotsFile, robots, "utf8");
}

console.log("Infraestrutura global aplicada em " + htmlFiles.length + " páginas. Ambiente: " + ENVIRONMENT + "; indexável: " + INDEXABLE + ".");
