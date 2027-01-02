const fs = require("node:fs");
const path = require("node:path");

const OUT = path.resolve("dist");
const BASE = String(process.env.BASE_PATH || "/").replace(/^\/?/, "/").replace(/\/?$/, "/");
const failures = [];
const qualityWarnings = [];
const canonicalUrls = new Map();
const titleValues = new Map();
let htmlCount = 0;

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, {withFileTypes:true}).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

function fail(message) {
  failures.push(message);
}

if (!fs.existsSync(OUT)) throw new Error("A pasta dist não foi gerada.");

const htmlFiles = walk(OUT).filter(file => file.toLowerCase().endsWith(".html"));
if (!htmlFiles.length) fail("Nenhuma página HTML foi gerada.");

for (const file of htmlFiles) {
  htmlCount++;
  const html = fs.readFileSync(file, "utf8");
  const relative = path.relative(OUT, file);
  const titleMatch = html.match(/<title[^>]*>([\\s\\S]*?)<\\/title>/i);
  const titleText = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, "").replace(/\\s+/g, " ").trim() : "";
  if (!titleText) fail(relative + ": título HTML ausente ou vazio.");
  else titleValues.set(titleText, (titleValues.get(titleText) || 0) + 1);
  const canonicalMatchForAudit = html.match(/<link\\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i);
  if (!canonicalMatchForAudit || !/^https:\\/\\//i.test(canonicalMatchForAudit[1])) fail(relative + ": canonical ausente ou não usa HTTPS absoluto.");
  else canonicalUrls.set(canonicalMatchForAudit[1], (canonicalUrls.get(canonicalMatchForAudit[1]) || 0) + 1);
  const descriptionForAudit = html.match(/<meta\\b[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i);
  if (!descriptionForAudit || !descriptionForAudit[1].trim()) fail(relative + ": meta description vazia.");
  else if (descriptionForAudit[1].trim().length < 50) qualityWarnings.push(relative + ": meta description curta (" + descriptionForAudit[1].trim().length + " caracteres).");
  const ogImageForAudit = html.match(/<meta\\b[^>]*property=["']og:image["'][^>]*content=["']([^"']*)["']/i);
  const twitterImageForAudit = html.match(/<meta\\b[^>]*name=["']twitter:image["'][^>]*content=["']([^"']*)["']/i);
  if (!ogImageForAudit || !/^https:\\/\\//i.test(ogImageForAudit[1])) fail(relative + ": og:image ausente ou não usa HTTPS absoluto.");
  if (!twitterImageForAudit || !/^https:\\/\\//i.test(twitterImageForAudit[1])) fail(relative + ": twitter:image ausente ou não usa HTTPS absoluto.");

  // A entrada administrativa é uma página isolada, sem navegação pública nem sidebar.
  // Todas as páginas editoriais continuam obrigadas a incluir o layout global.
  const isStandaloneAdminEntry = relative.replace(/\\\\/g, "/") === "admin/index.html";
  if (!isStandaloneAdminEntry) {
    if (!html.includes('class="site-sidebar"')) fail(relative + ": sidebar global ausente.");
    if (!html.includes('class="site-layout"') && !html.includes('class="layout"')) fail(relative + ": contêiner global da sidebar ausente.");
  }

  if (!html.includes('id="eco-global-schema"')) fail(relative + ": Schema.org global ausente.");
  if (!html.includes("assets/site-integrations.js")) fail(relative + ": script global de consentimento/dataLayer ausente.");
  if (!html.includes('name="robots"')) fail(relative + ": diretiva robots ausente.");
  if (!html.includes('rel="canonical"')) fail(relative + ": URL canônica ausente.");
  const requiredMeta = [
    ["name", "description"], ["property", "og:type"], ["property", "og:locale"],
    ["property", "og:site_name"], ["property", "og:title"], ["property", "og:description"],
    ["property", "og:url"], ["property", "og:image"], ["name", "twitter:card"],
    ["name", "twitter:title"], ["name", "twitter:description"], ["name", "twitter:image"]
  ];
  for (const [attribute, key] of requiredMeta) {
    const escaped = key;
    const count = (html.match(new RegExp('<meta\\b(?=[^>]*\\b' + attribute + '="' + escaped + '")[^>]*>', 'gi')) || []).length;
    if (count !== 1) fail(relative + ": metadado " + key + " deve aparecer uma única vez (encontrado: " + count + ").");
  }
  const canonicalMatch = html.match(/<link\b(?=[^>]*rel=["']canonical["'])[^>]*href=["']([^"']+)["'][^>]*>/i);
  const ogUrlMatch = html.match(/<meta\b(?=[^>]*property=["']og:url["'])[^>]*content=["']([^"']+)["'][^>]*>/i);
  if (canonicalMatch && ogUrlMatch && canonicalMatch[1] !== ogUrlMatch[1]) fail(relative + ": canonical e og:url não correspondem.");
  const globalSchema = html.match(/<script[^>]*id=["']eco-global-schema["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!globalSchema) fail(relative + ": bloco JSON-LD global ausente.");
  else {
    try {
      const parsed = JSON.parse(globalSchema[1]);
      const graph = Array.isArray(parsed["@graph"]) ? parsed["@graph"] : [];
      for (const type of ["Organization", "WebSite", "WebPage"]) {
        if (graph.filter(node => node["@type"] === type).length !== 1) fail(relative + ": Schema.org deve conter exatamente um " + type + ".");
      }
    } catch (error) { fail(relative + ": JSON-LD global inválido: " + error.message); }
  }
  // Todos os blocos JSON-LD, inclusive os específicos de cada seção, precisam ser JSON válido.
  const jsonLdBlocks = Array.from(html.matchAll(/<script\b(?=[^>]*type=["']application\/ld\+json["'])[^>]*>([\s\S]*?)<\/script>/gi));
  if (!jsonLdBlocks.length) fail(relative + ": nenhum bloco JSON-LD encontrado.");
  const schemaTypes = [];
  for (let index = 0; index < jsonLdBlocks.length; index++) {
    try {
      const parsed = JSON.parse(jsonLdBlocks[index][1]);
      const collectTypes = value => {
        if (!value || typeof value !== "object") return;
        if (value["@type"]) schemaTypes.push(...(Array.isArray(value["@type"]) ? value["@type"] : [value["@type"]]));
        if (Array.isArray(value)) value.forEach(collectTypes);
        else Object.keys(value).forEach(key => { if (key !== "@context") collectTypes(value[key]); });
      };
      collectTypes(parsed);
    } catch (error) {
      fail(relative + ": bloco JSON-LD " + (index + 1) + " inválido: " + error.message);
    }
  }
  const bibleRoute = relative.replace(/\\/g, "/");
  if (/^biblia\/index\.html$/.test(bibleRoute) && !schemaTypes.includes("CollectionPage")) {
    fail(relative + ": Schema.org CollectionPage ausente no índice da Bíblia.");
  } else if (/^biblia\/[^/]+\/index\.html$/.test(bibleRoute) && !schemaTypes.includes("Book")) {
    fail(relative + ": Schema.org Book ausente na página do livro bíblico.");
  } else if (/^biblia\/[^/]+\/\d+\/index\.html$/.test(bibleRoute) && !schemaTypes.includes("Chapter")) {
    fail(relative + ": Schema.org Chapter ausente na página do capítulo bíblico.");
  }
  const links = html.match(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi) || [];
  for (const tag of links) {
    const match = tag.match(/href=["']([^"']+)["']/i);
    if (!match) continue;
    const href = match[1];
    if (/^(https?:)?\/\//i.test(href) || href.startsWith("data:")) continue;
    let asset = href;
    if (asset.startsWith(BASE)) asset = asset.slice(BASE.length);
    asset = asset.replace(/^\/+/, "").split(/[?#]/)[0];
    const target = path.resolve(OUT, asset);
    if (!target.startsWith(OUT + path.sep) || !fs.existsSync(target)) {
      fail(relative + ": folha de estilos não encontrada: " + href);
    }
  }
}

const robotsPath = path.join(OUT, "robots.txt");
if (!fs.existsSync(robotsPath)) fail("robots.txt ausente em dist.");
else {
  const robots = fs.readFileSync(robotsPath, "utf8");
  if (robots.includes("\\n")) fail("robots.txt contém sequências literais \\n em vez de quebras de linha.");
  if (!robots.includes("\n")) fail("robots.txt não contém quebras de linha reais.");
  const indexable = process.env.INDEXABLE == null ? /Sitemap:\s+https?:\/\//i.test(robots) : String(process.env.INDEXABLE).toLowerCase() === "true";
  if (indexable && !/Sitemap:\s+https?:\/\//i.test(robots)) {
    fail("robots.txt de produção sem referência ao sitemap.");
  }
  if (!indexable && !robots.includes("noindex")) {
    fail("robots.txt de homologação sem aviso de não indexação.");
  }
}

const sharedCss = path.join(OUT, "assets", "site-integrations.css");
const sharedJs = path.join(OUT, "assets", "site-integrations.js");
if (!fs.existsSync(sharedCss)) fail("CSS compartilhado de consentimento ausente.");
if (!fs.existsSync(sharedJs)) fail("JavaScript compartilhado de consentimento/dataLayer ausente.");
if (fs.existsSync(sharedJs)) {
  const integrations = fs.readFileSync(sharedJs, "utf8");
  for (const eventName of ["eco_page_context", "page_view", "eco_consent_update", "eco_cookie_consent_saved", "eco_read_aloud", "eco_share", "eco_outbound_click", "eco_internal_navigation", "eco_accessibility_setting"]) {
    if (!integrations.includes('event: "' + eventName + '"')) fail("dataLayer sem evento esperado: " + eventName + ".");
  }
  if (!/analytics_storage:\s*"denied"/.test(integrations) || !/ad_storage:\s*"denied"/.test(integrations)) {
    fail("Consent Mode deve iniciar com armazenamento de análise e publicidade negados.");
  }
  if (!integrations.includes("if (analytics || marketing) {") ||
      !integrations.includes("if (gtmId) loadGtm();")) {
    fail("GTM deve ser carregado somente após consentimento não essencial.");
  }
  if (!integrations.includes('typeof saved.analytics !== "boolean"') ||
      !integrations.includes('typeof saved.marketing !== "boolean"')) {
    fail("Preferências armazenadas precisam ser validadas antes de serem aplicadas.");
  }
  if (!integrations.includes("var pageViewSent = false;") ||
      !integrations.includes('if (!pageViewSent)') ||
      (integrations.match(/event: "page_view"/g) || []).length !== 1) {
    fail("page_view deve ser emitido uma única vez e somente após consentimento.");
  }
  for (const accessibilityFeature of [
    'event.key === "Escape"',
    'event.key !== "Tab"',
    'dialog.querySelectorAll(',
    'preferencesReturnFocus',
    'consent_action: action || "customize"',
    'target.id === "themeBtn"',
    'target.id === "fontDown"',
    'target.id === "fontUp"'
  ]) {
    if (!integrations.includes(accessibilityFeature)) {
      fail("Consentimento sem recurso de acessibilidade/rastreabilidade: " + accessibilityFeature);
    }
  }
}


const mainCss = path.join(OUT, "assets", "style.css");
if (!fs.existsSync(mainCss) || fs.statSync(mainCss).size < 5000) {
  fail("CSS principal ausente ou incompleto em dist/assets/style.css.");
} else {
  const css = fs.readFileSync(mainCss, "utf8");
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const withoutStrings = withoutComments.replace(/(["'])(?:\\\\.|(?!\1)[^\\\\])*\1/g, "");
  const opens = (withoutStrings.match(/\{/g) || []).length;
  const closes = (withoutStrings.match(/\}/g) || []).length;
  if (opens !== closes) fail("CSS principal com blocos desbalanceados: " + opens + " aberturas e " + closes + " fechamentos.");
  for (const selector of [".site-layout", ".site-sidebar", ".santo-editorial-head", ".santo-story-section"]) {
    if (!css.includes(selector)) fail("CSS principal sem regra esperada: " + selector);
  }
}

const homeShell = fs.readFileSync(path.join(OUT, "index.html"), "utf8");
function shellFragment(html, start, end) {
  const from = html.indexOf(start);
  if (from < 0) return "";
  const to = html.indexOf(end, from);
  return to < 0 ? "" : html.slice(from, to + end.length);
}
const sharedHeader = shellFragment(homeShell, '<div class="topline">', "</header>");
const sharedFooter = shellFragment(homeShell, '<footer class="site-footer">', "</footer>");
for (const file of walk(path.join(OUT, "angelus")).filter(file => file.endsWith(".html"))) {
  const html = fs.readFileSync(file, "utf8");
  if (!sharedHeader || shellFragment(html, '<div class="topline">', "</header>") !== sharedHeader) {
    fail(path.relative(OUT, file) + ": cabeçalho/menu institucional diverge da página inicial.");
  }
  if (!sharedFooter || shellFragment(html, '<footer class="site-footer">', "</footer>") !== sharedFooter) {
    fail(path.relative(OUT, file) + ": rodapé institucional diverge da página inicial.");
  }
}
const angelusIndex = path.join(OUT, "angelus", "index.html");
const angelusArticle = path.join(OUT, "angelus", "a-paz-ja-existe-e-e-dom-de-deus", "index.html");
if (!fs.existsSync(angelusIndex)) fail("Arquivo do Angelus ausente: dist/angelus/index.html.");
else {
  const html = fs.readFileSync(angelusIndex, "utf8");
  if (!html.includes("Angelus do Papa") || !html.includes("vaticannews.va/pt/papa.pagelist.angelus.html")) {
    fail("Arquivo do Angelus sem título ou referência à listagem oficial.");
  }
  if (!html.includes('class="site-sidebar"')) fail("Arquivo do Angelus sem destaque na sidebar.");
  if (!/<aside[^>]*class="site-sidebar"[\s\S]*?Angelus do Papa/i.test(html)) fail("Atalho do Angelus ausente na sidebar.");
  if (!html.includes("angelus-sidebar-feature")) fail("Card de destaque do Angelus ausente na sidebar.");
  if (html.includes('data-speech="play"')) fail("O leitor de texto não deve aparecer no arquivo do Angelus.");
}
if (!fs.existsSync(angelusArticle)) fail("Página editorial inicial do Angelus ausente.");
else {
  const html = fs.readFileSync(angelusArticle, "utf8");
  if (!html.includes("Síntese editorial") || !html.includes("vaticannews.va/pt/papa/news/")) {
    fail("Página editorial do Angelus sem síntese ou link para a fonte original.");
  }
  if (!html.includes("Vídeo oficial")) fail("Página editorial do Angelus sem área de mídia acessível.");
  if (!html.includes('data-speech="play"') || !html.includes('data-speech="pause"') || !html.includes('data-speech="stop"') || !html.includes('data-speech="rate"')) fail("Leitor de texto incompleto na página editorial do Angelus.");
  if (!html.includes('aria-live="polite"')) fail("Status acessível do leitor de texto ausente.");
  if (!html.includes("assets/accessibility.js") || !html.includes("data-site-theme") || !html.includes("data-site-font")) fail("Ferramentas globais de acessibilidade não estão integradas à página do Angelus.");
  const schemaMatch = html.match(/<script[^>]*id="eco-global-schema"[^>]*>([\s\S]*?)<\/script>/i);
  if (!schemaMatch) fail("Dados estruturados globais ausentes na página do Angelus.");
  else {
    try {
      const schema = JSON.parse(schemaMatch[1]);
      const graph = schema["@graph"] || [];
      const article = graph.find(node => node["@type"] === "Article");
      const breadcrumb = graph.find(node => node["@type"] === "BreadcrumbList");
      if (!article) fail("Schema.org Article ausente na página editorial do Angelus.");
      else {
        if (!article.headline || !article.datePublished || !article.author || !article.isBasedOn) fail("Schema.org Article do Angelus sem headline, data, autoria ou fonte.");
        if (article.author.name !== "Eco da Palavra") fail("Autoria editorial incorreta no Schema.org do Angelus.");
      }
      if (!breadcrumb || !Array.isArray(breadcrumb.itemListElement) || breadcrumb.itemListElement.length !== 3) fail("BreadcrumbList do Angelus ausente ou incompleto.");
    } catch (error) { fail("JSON-LD do Angelus inválido: " + error.message); }
  }
  if (!html.includes('property="og:type" content="article"') || !html.includes('name="twitter:card"')) fail("Metadados sociais do artigo do Angelus incompletos.");
  if (!html.includes('class="angelus-share-links"') || !html.includes('data-copy-url=') || !html.includes("facebook.com/sharer/sharer.php") || !html.includes("api.whatsapp.com/send?text=")) fail("Botões de compartilhamento do artigo do Angelus incompletos.");
}

const integrationsSource = fs.readFileSync(path.join(process.cwd(), "assets", "site-integrations.js"), "utf8");
const integrationsCss = fs.readFileSync(path.join(process.cwd(), "assets", "site-integrations.css"), "utf8");
if (!integrationsSource.includes("function buildShareControls()") ||
    !integrationsSource.includes("className = \"eco-share-links\"") ||
    !integrationsSource.includes("share_method: \"copy_link\"") ||
    !integrationsSource.includes("data-share")) {
  fail("Compartilhamento global ou rastreamento do botão copiar link ausente.");
}
if (!integrationsSource.includes("new MutationObserver(function () { buildShareControls(); })") ||
    !integrationsSource.includes("copy.setAttribute(\"data-copy-url\", shareUrl)") ||
    !integrationsSource.includes("links[0].href = \"https://www.facebook.com/sharer/sharer.php?u=\"")) {
  fail("Compartilhamento não acompanha conteúdo e URL atualizados dinamicamente.");
}
if (!integrationsSource.includes('target.matches(".eco-copy-link,.copy-link,.angelus-copy-link")') ||
    !integrationsSource.includes('share_method: "copy_link"')) {
  fail("A ação de copiar link deve ser rastreada em todas as seções editoriais.");
}
if (!integrationsCss.includes(".eco-share-links") || !integrationsCss.includes("@media(max-width:520px)")) {
  fail("Estilos responsivos do compartilhamento global ausentes.");
}

for (const [url, count] of canonicalUrls) {
  if (count > 1) fail("URL canônica duplicada em " + count + " páginas: " + url);
}
for (const [title, count] of titleValues) {
  if (count > 1) qualityWarnings.push("Título HTML repetido em " + count + " páginas: " + title);
}
if (qualityWarnings.length) {
  console.warn("Alertas de qualidade SEO (não bloqueantes):");
  qualityWarnings.forEach(item => console.warn(" - " + item));
}

if (failures.length) {
  console.error("Falhas na validação do site:");
  failures.forEach(item => console.error(" - " + item));
  process.exit(1);
}
console.log("Validação concluída: " + htmlCount + " páginas HTML com sidebar global e todas as folhas de estilo encontradas.");
