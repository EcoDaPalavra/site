const fs = require("node:fs");
const path = require("node:path");

const API = "https://public-api.wordpress.com/wp/v2/sites/ecodapalavra8.wordpress.com";
const SITE_URL = "https://ecodapalavra.com.br";
const BASE_PATH = normalizeBasePath(process.env.BASE_PATH || "/site/");
const OUT = path.join(process.cwd(), "dist");
const SITEMAP_CHUNK_SIZE = 1000;
const LOGOS = {
  header: "https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/dd84b-logo-principal-header.png",
  shared: "https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/655a8-logo-eco-da-palavra-para-shared.png",
  faviconDark: "https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/24dac-logo_favicon_escura__112x112.png",
  horizontal: "https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/34221-logo-horizontal.png",
  reduced: "https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/7acdc-logo-reduzida.png",
  faviconWhite: "https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/52dbb-logo-favicon-branca.png",
  faviconCropped: "https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/41eb3-cropped-logo-favicon-escura.png",
  favicon: "https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/9d042-logo-favicon-escura.png"
};

function normalizeBasePath(value) {
  let p = String(value || "/").trim();
  if (!p.startsWith("/")) p = "/" + p;
  if (!p.endsWith("/")) p += "/";
  return p;
}
function esc(v) {
  return String(v == null ? "" : v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function xml(v) {
  return String(v == null ? "" : v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
}
function plain(h) {
  return String(h || "").replace(/<br\s*\/?>/gi,"\n").replace(/<\/p>/gi,"\n").replace(/<[^>]*>/g,"").replace(/&nbsp;/g," ").replace(/&#8211;/g,"–").replace(/&#8217;/g,"’").replace(/&#038;|&amp;/g,"&").replace(/&quot;/g,'"').trim();
}
function write(file, data) {
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,data,"utf8");
}
function urlPath(p) {
  return BASE_PATH + String(p || "").replace(/^\/+|\/+$/g,"") + (p ? "/" : "");
}
function absoluteUrl(p) {
  return SITE_URL + "/" + String(p || "").replace(/^\/+/,"");
}
function datePart(value) {
  const m = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) throw Error("Data inválida recebida do WordPress: " + value);
  return m;
}
function postPath(p) {
  const d = datePart(p.date);
  return "/" + d[1] + "/" + d[2] + "/" + d[3] + "/" + p.slug + "/";
}
function modified(p) {
  const value = p.modified_gmt || p.modified || p.date_gmt || p.date;
  if (!value) return "";
  const normalized = String(value).replace(/Z$/,"");
  return /[+-]\d\d:\d\d$/.test(normalized) ? normalized : normalized + "+00:00";
}
async function fetchAll(type) {
  const out = [];
  for (let page = 1; page <= 1000; page++) {
    const response = await fetch(API + "/" + type + "?per_page=100&page=" + page + "&_embed=1");
    if (response.status === 400 && page > 1) break;
    if (!response.ok) throw Error(type + " HTTP " + response.status + " na página " + page);
    const batch = await response.json();
    if (!Array.isArray(batch) || !batch.length) break;
    out.push(...batch);
    if (batch.length < 100) break;
  }
  return out;
}
function featuredImages(p) {
  const embedded = p._embedded && p._embedded["wp:featuredmedia"] && p._embedded["wp:featuredmedia"][0];
  const url = (embedded && (embedded.source_url || embedded.media_details && embedded.media_details.sizes && embedded.media_details.sizes.full && embedded.media_details.sizes.full.source_url)) || p.jetpack_featured_media_url || "";
  return url ? [url] : [];
}
function shell(title, body, description, canonical) {
  const canonicalUrl = canonical || SITE_URL + urlPath("");
  const desc = esc(plain(description || title).slice(0, 160));
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#f8f6f1"><title>' +
    esc(title) + ' | Eco da Palavra</title><meta name="description" content="' + desc +
    '"><link rel="canonical" href="' + esc(canonicalUrl) +
    '"><meta property="og:type" content="website"><meta property="og:title" content="' + esc(title) +
    '"><meta property="og:description" content="' + desc +
    '"><meta property="og:url" content="' + esc(canonicalUrl) +
    '"><meta property="og:image" content="' + LOGOS.shared +
    '"><link rel="icon" type="image/png" href="' + LOGOS.favicon +
    '"><link rel="apple-touch-icon" href="' + LOGOS.faviconDark +
    '"><link rel="preconnect" href="https://i0.wp.com"><link rel="stylesheet" href="' + BASE_PATH + "assets/style.css" +
    '"></head><body><div class="topline"></div><header class="site-header"><div class="header-inner"><a class="brand" href="' + urlPath("") +
    '"><img class="brand-logo" src="' + LOGOS.header + '" alt="Eco da Palavra"></a><nav class="main-nav" aria-label="Navegação principal"><a href="' + urlPath("") +
    '">Início</a><a href="' + urlPath("liturgia-diaria") +
    '">Liturgia Diária</a><a href="' + urlPath("biblia") +
    '">Bíblia</a><a href="' + urlPath("santo-do-dia") +
    '">Santo do Dia</a><a href="' + urlPath("category/musica") +
    '">Músicas</a><a href="' + urlPath("tags") + '">Temas</a><a href="' + urlPath("sobre-mim") + '">Sobre</a></nav></div></header><main class="container">' + body +
    '</main><footer class="site-footer"><div class="footer-inner"><a class="brand brand-footer" href="' + urlPath("") +
    '"><img class="brand-logo-footer" src="' + LOGOS.horizontal + '" alt="Eco da Palavra"></a><p>Que a Palavra encontre morada no coração e ecoe em nossas vidas.</p><span>© Eco da Palavra</span></div></footer></body></html>';
}
function chordLine(line) {
  const re=/\[([^\]]+)\]/g; let m,cursor=0,out="";
  while((m=re.exec(line))!==null){
    const before=line.slice(cursor,m.index);
    if(before) out+='<span class="pair"><b>&nbsp;</b><span>'+esc(before)+'</span></span>';
    const after=(line.slice(re.lastIndex).match(/^[^\[]*/) || [""])[0];
    out+='<span class="pair"><b>'+esc(m[1])+'</b><span>'+esc(after)+'</span></span>';
    cursor=re.lastIndex+after.length; re.lastIndex=cursor;
  }
  if(cursor<line.length) out+='<span class="pair"><b>&nbsp;</b><span>'+esc(line.slice(cursor))+'</span></span>';
  return '<div class="line">'+out+'</div>';
}
function chordPress(raw) {
  const lines=plain(raw).split("\n").map(x=>x.trim()).filter(Boolean), out=[];
  for(const line of lines){
    let m;
    if((m=line.match(/^\{title:\s*(.*?)\}$/i))){out.push('<h2 class="song-title">'+esc(m[1])+'</h2>');continue;}
    if((m=line.match(/^\{composer:\s*(.*?)\}$/i))){out.push('<p class="song-composer">Música: '+esc(m[1])+'</p>');continue;}
    if((m=line.match(/^\{comment:\s*(.*?)\}$/i))){out.push('<h3 class="song-comment">'+esc(m[1])+'</h3>');continue;}
    if(/^\{start_of_chorus\}$/i.test(line)){out.push('<section class="chorus">');continue;}
    if(/^\{end_of_chorus\}$/i.test(line)){out.push('</section>');continue;}
    if(/^\{start_of_verse\}$/i.test(line)){out.push('<section class="verse">');continue;}
    if(/^\{end_of_verse\}$/i.test(line)){out.push('</section>');continue;}
    if(/^\{/.test(line)) continue;
    out.push(chordLine(line));
  }
  return '<div class="song">'+out.join("\n")+'</div>';
}
function renderPost(p) {
  const title=p.title && p.title.rendered || "Sem título";
  const c=p.content && p.content.rendered || "";
  const m=c.match(/\[chordpress\b[^\]]*\]([\s\S]*?)\[\/chordpress\]/i);
  let body=c;
  if(m){
    const before=c.slice(0,m.index);
    const image=featuredImages(p)[0] || "";
    const video=before.match(/youtube\.com\/embed\/([A-Za-z0-9_-]+)/);
    const intro=plain(before).replace(/\s+/g," ").trim();
    body=(image?'<img class="cover" src="'+esc(image)+'" alt="'+esc(title)+'">':"")+
      (intro?'<p class="intro">'+esc(intro)+'</p>':"")+
      (video?'<div class="video"><iframe loading="lazy" src="https://www.youtube-nocookie.com/embed/'+video[1]+'" title="'+esc(title)+'" allowfullscreen></iframe></div>':"")+
      chordPress(m[1])+'<p class="print"><button onclick="window.print()">Imprimir</button></p>';
  }
  const desc=plain(p.excerpt && p.excerpt.rendered || "").slice(0,155);
  const route=postPath(p);
  write(path.join(OUT,route.replace(/^\/|\/$/g,""),"index.html"),
    shell(title,'<article><h1>'+esc(title)+'</h1>'+body+'</article>',desc,SITE_URL+route));
}
function pagePath(p, byId) {
  if (p.parent && byId.has(p.parent)) return pagePath(byId.get(p.parent),byId) + p.slug + "/";
  return "/" + p.slug + "/";
}
function renderPage(p, byId) {
  const title=p.title && p.title.rendered || "Página";
  const route=pagePath(p,byId);
  const body='<article><h1>'+esc(title)+'</h1>'+(p.content && p.content.rendered || "")+'</article>';
  write(path.join(OUT,route.replace(/^\/|\/$/g,""),"index.html"),shell(title,body,plain(p.excerpt && p.excerpt.rendered || title),SITE_URL+route));
}
function renderArchive(title, items, kind, slug) {
  const route="/" + kind + "/" + slug + "/";
  const cards=items.map(p=>{
    const label=p.title && p.title.rendered || "Sem título";
    const href=kind==="post" ? postPath(p) : pagePath(p,new Map());
    const desc=plain(p.excerpt && p.excerpt.rendered || p.content && p.content.rendered || "").slice(0,180);
    return '<article class="card"><h2><a href="'+urlPath(href)+'">'+esc(label)+'</a></h2><p>'+esc(desc)+'</p></article>';
  }).join("");
  const body='<h1>'+esc(title)+'</h1>'+cards;
  write(path.join(OUT,route.replace(/^\/|\/$/g,""),"index.html"),shell(title,body,"Conteúdos: "+title,SITE_URL+route));
}
function sitemapUrl(loc, lastmod, images) {
  let out="<url><loc>"+xml(loc)+"</loc>";
  if(lastmod) out+="<lastmod>"+xml(lastmod)+"</lastmod>";
  for(const img of images || []) out+='<image:image><image:loc>'+xml(img)+'</image:loc></image:image>';
  return out+"</url>";
}
function writeUrlset(filename, entries) {
  const header='<?xml version="1.0" encoding="UTF-8"?>\n<?xml-stylesheet type="text/xsl" href="'+SITE_URL+'/main-sitemap.xsl"?>\n';
  const body=entries.map(e=>sitemapUrl(e.loc,e.lastmod,e.images)).join("\n");
  write(path.join(OUT,filename),header+'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">'+body+'</urlset>');
}
function writeSitemapIndex(files, lastmod) {
  const header='<?xml version="1.0" encoding="UTF-8"?>\n<?xml-stylesheet type="text/xsl" href="'+SITE_URL+'/main-sitemap.xsl"?>\n';
  const body=files.map(f=>'<sitemap><loc>'+xml(SITE_URL+"/"+f)+'</loc><lastmod>'+xml(lastmod)+'</lastmod></sitemap>').join("");
  write(path.join(OUT,"sitemap_index.xml"),header+'<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+body+'</sitemapindex>');
}
function css() {
  return `:root{--ink:#292820;--muted:#777368;--gold:#a47b3d;--gold-dark:#80602f;--paper:#f8f6f1;--white:#fffefa;--line:#e9e3d8;--soft:#f1ede4;--serif:Georgia,"Times New Roman",serif;--sans:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.7 var(--serif)}a{color:inherit}img{max-width:100%;height:auto}.topline{height:4px;background:linear-gradient(90deg,#80602f,#c6a56a,#80602f)}
.site-header{position:relative;background:var(--white);border-bottom:1px solid var(--line)}.header-inner{width:min(1180px,92%);min-height:94px;margin:auto;display:flex;align-items:center;justify-content:space-between;gap:30px}.brand{display:inline-flex;align-items:center;color:var(--ink);text-decoration:none;flex-shrink:0}.brand-logo{display:block;width:min(290px,34vw);max-height:76px;object-fit:contain;object-position:left center}.brand-logo-footer{display:block;width:min(250px,75vw);max-height:72px;object-fit:contain;object-position:left center}
.main-nav{display:flex;align-items:center;justify-content:flex-end;gap:clamp(14px,2.2vw,30px);flex-wrap:wrap}.main-nav a{position:relative;padding:10px 0;color:#504d44;text-decoration:none;font:600 12px/1.3 var(--sans);letter-spacing:.45px}.main-nav a:hover{color:var(--gold-dark)}.main-nav a:hover:after{position:absolute;right:0;bottom:2px;left:0;height:1px;background:var(--gold);content:""}
.container{width:min(1180px,92%);margin:0 auto 76px}.home-intro{padding:34px 0 26px;text-align:center}.eyebrow{margin:0 0 8px;color:var(--gold-dark);font:700 10px/1.4 var(--sans);letter-spacing:2px;text-transform:uppercase}.home-intro h1{margin:0 0 10px;font:400 clamp(29px,4vw,43px)/1.15 var(--serif);letter-spacing:-1px}.home-intro p{max-width:720px;margin:0 auto;color:var(--muted);font-size:16px;line-height:1.8}
.home-hero{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(280px,.8fr);min-height:390px;background:#eee8dc;border:1px solid var(--line);overflow:hidden}.hero-image{position:relative;min-height:390px;background:#e2d9c9}.hero-image img{position:absolute;width:100%;height:100%;inset:0;object-fit:cover}.hero-image.no-image{background:linear-gradient(135deg,#e9e0d0,#d4c5a9)}.hero-copy{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding:clamp(26px,5vw,58px);background:var(--white)}.hero-copy h2{margin:10px 0 14px;font:400 clamp(28px,3.4vw,40px)/1.18 var(--serif);letter-spacing:-.7px}.hero-copy p{margin:0 0 24px;color:var(--muted);font-size:15px;line-height:1.8}.text-link{display:inline-flex;align-items:center;gap:10px;color:var(--gold-dark);font:700 11px/1.4 var(--sans);letter-spacing:1px;text-decoration:none;text-transform:uppercase;border-bottom:1px solid #c7ad82;padding-bottom:6px}.text-link:hover{color:var(--ink);border-color:var(--ink)}
.home-section{padding:54px 0 0}.section-heading{display:flex;align-items:end;justify-content:space-between;gap:18px;margin-bottom:22px;border-bottom:1px solid var(--line);padding-bottom:13px}.section-heading h2{margin:0;font:400 29px/1.2 var(--serif)}.section-heading p{margin:0;color:var(--muted);font:11px/1.4 var(--sans);letter-spacing:1px;text-transform:uppercase}.section-heading a{color:var(--gold-dark);font:700 10px/1.4 var(--sans);letter-spacing:.8px;text-decoration:none;text-transform:uppercase}
.quick-links{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.quick-link{display:flex;align-items:center;gap:13px;min-height:82px;padding:16px;background:var(--white);border:1px solid var(--line);text-decoration:none;transition:border-color .2s,transform .2s}.quick-link:hover{border-color:#c4a875;transform:translateY(-2px)}.quick-icon{display:grid;place-items:center;width:40px;height:40px;flex:0 0 40px;border:1px solid #d8c7a8;border-radius:50%;color:var(--gold-dark);font:20px var(--serif)}.quick-link strong{display:block;font:600 13px/1.3 var(--sans)}.quick-link small{display:block;margin-top:4px;color:var(--muted);font:11px/1.4 var(--sans)}
.post-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px}.post-card{min-width:0;background:var(--white);border:1px solid var(--line)}.post-card-image{display:block;aspect-ratio:16/10;overflow:hidden;background:var(--soft)}.post-card-image img{width:100%;height:100%;object-fit:cover;transition:transform .35s}.post-card:hover .post-card-image img{transform:scale(1.035)}.post-card-content{padding:19px 20px 22px}.post-meta{margin:0 0 8px;color:var(--gold-dark);font:700 10px/1.4 var(--sans);letter-spacing:1px;text-transform:uppercase}.post-card h3{margin:0 0 9px;font:400 22px/1.28 var(--serif)}.post-card h3 a{text-decoration:none}.post-card h3 a:hover{color:var(--gold-dark)}.post-card p{margin:0;color:var(--muted);font-size:14px;line-height:1.65}.post-card .text-link{margin-top:16px}
.featured-strip{display:grid;grid-template-columns:1fr 1fr;gap:18px}.featured-mini{display:flex;gap:17px;padding:16px;background:var(--white);border:1px solid var(--line)}.featured-mini img{width:112px;height:112px;flex:0 0 112px;object-fit:cover}.featured-mini h3{margin:4px 0 7px;font:400 20px/1.25 var(--serif)}.featured-mini h3 a{text-decoration:none}.featured-mini p{margin:0;color:var(--muted);font-size:13px;line-height:1.55}
.empty-image{display:grid;place-items:center;color:#a18b67;font:italic 34px var(--serif)}
.tag-cloud{display:flex;flex-wrap:wrap;gap:10px}.tag-cloud a{display:inline-flex;padding:8px 13px;background:var(--white);border:1px solid var(--line);color:var(--gold-dark);font:600 12px/1.3 var(--sans);text-decoration:none}.tag-cloud a:hover{border-color:var(--gold)}
.archive-intro{margin:42px auto 26px;max-width:800px}.archive-intro h1{margin:0 0 8px;font:400 clamp(30px,4vw,42px)/1.2 var(--serif)}.archive-intro p:last-child{color:var(--muted)}
.tag-tree{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px}.tag-group{padding:18px;background:var(--white);border:1px solid var(--line)}.tag-group h3{margin:0 0 10px;padding-bottom:8px;border-bottom:1px solid var(--line);color:var(--gold-dark);font:400 25px var(--serif)}.tag-group ul{list-style:none;margin:0;padding:0}.tag-group li{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px solid #f0ece5;font:13px/1.4 var(--sans)}.tag-group li:last-child{border:0}.tag-group a{text-decoration:none}.tag-group a:hover{color:var(--gold-dark)}.tag-group li span{color:var(--muted);font-size:10px}
.site-footer{background:#292820;color:#e9e3d8}.footer-inner{width:min(1180px,92%);margin:auto;padding:38px 0;display:flex;align-items:center;justify-content:space-between;gap:25px}.brand-footer{color:#fff}.brand-logo-footer{filter:brightness(0) invert(1)}.footer-inner p{max-width:360px;margin:0;color:#c9c1b4;font-size:13px}.footer-inner>span{color:#bcb5a8;font:11px var(--sans)}
article{max-width:820px;margin:50px auto}.container>h1,.container article>h1{font:400 clamp(30px,4vw,44px)/1.2 var(--serif)}article .cover{display:block;width:min(100%,760px);margin:25px auto;border-radius:2px}article p{line-height:1.85}.video{position:relative;aspect-ratio:16/9;margin:28px 0}.video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}.song{margin:28px 0;padding:clamp(16px,4vw,30px);background:var(--white);border:1px solid var(--line);overflow-x:auto}.song-title{text-align:center;color:var(--gold-dark)}.song-composer{text-align:center;color:var(--muted)}.song-comment{margin:28px 0 10px;color:var(--gold-dark);font-size:1rem}.song section{margin:18px 0;padding:12px 16px;border-left:3px solid var(--line)}.song .chorus{background:#f5f0e7;border-color:var(--gold);border-radius:0 8px 8px 0}.line{display:flex;min-width:max-content;white-space:pre;font:16px/1.8 var(--sans)}.pair{display:inline-flex;flex-direction:column;align-items:flex-start}.pair b{min-height:1.2em;color:#946b2e;font-size:.82em;line-height:1.25}.pair span{white-space:pre}.intro{color:var(--muted)}.print{text-align:center}.print button{padding:9px 18px;border:1px solid var(--gold);border-radius:22px;background:var(--white)}.card{padding:18px;margin:16px 0;background:var(--white);border:1px solid var(--line);border-radius:2px}.card a{color:var(--ink)}
@media(max-width:850px){.header-inner{align-items:flex-start;flex-direction:column;justify-content:center;padding:18px 0;gap:16px}.main-nav{justify-content:flex-start;gap:12px 22px}.home-hero{grid-template-columns:1fr 1fr}.quick-links{grid-template-columns:repeat(2,1fr)}.post-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.footer-inner{flex-wrap:wrap}}
@media(max-width:600px){body{font-size:15px}.header-inner{width:90%}.brand-name{font-size:23px}.main-nav{gap:8px 17px}.main-nav a{font-size:11px}.container{width:90%;margin-bottom:48px}.home-intro{padding:28px 0 22px}.home-intro p{font-size:14px}.home-hero{grid-template-columns:1fr}.hero-image{min-height:225px;aspect-ratio:16/9}.hero-copy{padding:25px 23px 29px}.hero-copy h2{font-size:30px}.home-section{padding-top:38px}.section-heading h2{font-size:25px}.section-heading p{display:none}.quick-links{gap:9px}.quick-link{min-height:76px;padding:11px;gap:9px}.quick-icon{width:34px;height:34px;flex-basis:34px;font-size:17px}.quick-link strong{font-size:12px}.quick-link small{font-size:10px}.post-grid{grid-template-columns:1fr;gap:14px}.post-card{display:grid;grid-template-columns:112px 1fr}.post-card-image{height:100%;min-height:132px;aspect-ratio:auto}.post-card-content{padding:13px}.post-card h3{font-size:18px}.post-card p{font-size:12px}.post-card .text-link{margin-top:9px;font-size:9px}.featured-strip{grid-template-columns:1fr}.tag-tree{grid-template-columns:1fr}.featured-mini{gap:12px;padding:12px}.featured-mini img{width:88px;height:88px;flex-basis:88px}.featured-mini h3{font-size:18px}.footer-inner{align-items:flex-start;flex-direction:column;padding:30px 0}.container article{margin:30px auto}.song{padding:12px}.line{font-size:15px}}
@media print{.site-header,.site-footer,.print{display:none}.container{width:100%;margin:0}.song{border:0}}
`;
}
function sitemapStylesheet() {
  return '<?xml version="1.0" encoding="UTF-8"?>'+
    '<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns:s="http://www.sitemaps.org/schemas/sitemap/0.9">'+
    '<xsl:output method="html" encoding="UTF-8"/><xsl:template match="/"><html lang="pt-BR"><head><meta charset="utf-8"/><title>Sitemaps - Eco da Palavra</title><style>body{font:16px Arial;margin:40px;color:#29251f}table{border-collapse:collapse;width:100%}td,th{padding:10px;border-bottom:1px solid #ddd;text-align:left}a{color:#8a642d}</style></head><body><h1>Sitemap - Eco da Palavra</h1><table><tr><th>Endereço</th><th>Última modificação</th></tr><xsl:for-each select="s:urlset/s:url"><tr><td><a><xsl:attribute name="href"><xsl:value-of select="s:loc"/></xsl:attribute><xsl:value-of select="s:loc"/></a></td><td><xsl:value-of select="s:lastmod"/></td></tr></xsl:for-each><xsl:for-each select="s:sitemapindex/s:sitemap"><tr><td><a><xsl:attribute name="href"><xsl:value-of select="s:loc"/></xsl:attribute><xsl:value-of select="s:loc"/></a></td><td><xsl:value-of select="s:lastmod"/></td></tr></xsl:for-each></table></body></html></xsl:template></xsl:stylesheet>';
}
async function main() {
  fs.rmSync(OUT,{recursive:true,force:true});
  const results=await Promise.all([fetchAll("posts"),fetchAll("pages"),fetchAll("categories"),fetchAll("tags")]);
  const posts=results[0].filter(p=>p.status==="publish" && p.slug);
  const pages=results[1].filter(p=>p.status==="publish" && p.slug);
  const categories=results[2].filter(t=>t.count>0 && t.slug);
  const tags=results[3].filter(t=>t.count>0 && t.slug);
  const pageById=new Map(pages.map(p=>[p.id,p]));
  const seen=new Set();

  for(const p of posts){
    const route=postPath(p);
    if(seen.has(route)) throw Error("URL duplicada entre artigos: "+route);
    seen.add(route);
    renderPost(p);
  }
  for(const p of pages) renderPage(p,pageById);

  const sortedPosts=posts.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const reflectionTag=tags.find(t=>/reflexão dominical/i.test(t.name||""));
  const reflectionPosts=reflectionTag
    ? sortedPosts.filter(p=>(p.tags||[]).includes(reflectionTag.id))
    : [];
  const featured=reflectionPosts[0] || sortedPosts[0];
  const secondary=(reflectionPosts.filter(p=>p.id!== (featured&&featured.id)).concat(sortedPosts.filter(p=>p.id!==(featured&&featured.id)))).slice(0,2);
  const recent=sortedPosts.filter(p=>p.id!==(featured&&featured.id)).slice(0,6);
  const imageFor=(p,cls)=> {
    const image=featuredImages(p)[0];
    return image ? '<img class="'+cls+'" src="'+esc(image)+'" alt="'+esc(p.title&&p.title.rendered||"")+'" loading="lazy">' : '<div class="'+cls+' empty-image" aria-hidden="true">Eco</div>';
  };
  const excerptFor=p=>plain(p.excerpt&&p.excerpt.rendered||p.content&&p.content.rendered||"").slice(0,190);
  const dateFor=p=> {
    if(!p||!p.date) return "";
    const d=new Date(p.date);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("pt-BR",{day:"2-digit",month:"long",year:"numeric"});
  };
  const featureHtml=featured ? '<section class="home-hero"><a class="hero-image'+(featuredImages(featured).length?"":" no-image")+'" href="'+urlPath(postPath(featured))+'">'+imageFor(featured,"")+'</a><div class="hero-copy"><p class="eyebrow">'+(reflectionPosts.length?"Reflexão Dominical":"Em destaque")+'</p><h2>'+esc(plain(featured.title&&featured.title.rendered||"Em destaque"))+'</h2><p>'+esc(excerptFor(featured))+'</p><a class="text-link" href="'+urlPath(postPath(featured))+'">Continuar a leitura <span aria-hidden="true">→</span></a></div></section>' : "";
  const quickLinks='<section class="home-section"><div class="section-heading"><div><p>Alimente sua fé</p><h2>Explore o Eco da Palavra</h2></div></div><div class="quick-links"><a class="quick-link" href="'+urlPath("liturgia-diaria")+'"><span class="quick-icon">†</span><span><strong>Liturgia Diária</strong><small>A Palavra de cada dia</small></span></a><a class="quick-link" href="'+urlPath("biblia")+'"><span class="quick-icon">✦</span><span><strong>Bíblia</strong><small>Encontre a Palavra</small></span></a><a class="quick-link" href="'+urlPath("santo-do-dia")+'"><span class="quick-icon">☼</span><span><strong>Santo do Dia</strong><small>Exemplos de fé</small></span></a><a class="quick-link" href="'+urlPath("category/musica")+'"><span class="quick-icon">♫</span><span><strong>Músicas</strong><small>Cantos e cifras</small></span></a></div></section>';
  const secondaryHtml=secondary.length ? '<section class="home-section"><div class="section-heading"><div><p>Continue sua reflexão</p><h2>Mais para meditar</h2></div></div><div class="featured-strip">'+secondary.map(p=>'<article class="featured-mini">'+imageFor(p,"")+'<div><p class="post-meta">'+esc(dateFor(p))+'</p><h3><a href="'+urlPath(postPath(p))+'">'+esc(plain(p.title&&p.title.rendered||"Sem título"))+'</a></h3><p>'+esc(excerptFor(p).slice(0,115))+'</p></div></article>').join("")+'</div></section>' : "";
  const recentHtml='<section class="home-section" id="ultimas-publicacoes"><div class="section-heading"><div><p>Novidades</p><h2>Últimas publicações</h2></div><a href="'+urlPath("publicacoes")+'">Todas as publicações <span aria-hidden="true">→</span></a></div><div class="post-grid">'+recent.slice(0,9).map(p=>'<article class="post-card"><a class="post-card-image" href="'+urlPath(postPath(p))+'">'+imageFor(p,"")+'</a><div class="post-card-content"><p class="post-meta">'+esc(dateFor(p))+'</p><h3><a href="'+urlPath(postPath(p))+'">'+esc(plain(p.title&&p.title.rendered||"Sem título"))+'</a></h3><p>'+esc(excerptFor(p).slice(0,125))+'</p><a class="text-link" href="'+urlPath(postPath(p))+'">Leia mais →</a></div></article>').join("")+'</div></section>';
  const tagGroups=new Map();
  for(const tag of tags.slice().sort((a,b)=>plain(a.name).localeCompare(plain(b.name),"pt-BR"))){
    const letter=(plain(tag.name).trim().charAt(0)||"#").toLocaleUpperCase("pt-BR");
    if(!tagGroups.has(letter)) tagGroups.set(letter,[]);
    tagGroups.get(letter).push(tag);
  }
  const tagTreeHtml='<section class="tag-tree">'+Array.from(tagGroups.entries()).map(([letter,items])=>'<section class="tag-group"><h3>'+esc(letter)+'</h3><ul>'+items.map(t=>'<li><a href="'+urlPath("tag/"+t.slug)+'">'+esc(plain(t.name))+'</a><span>'+Number(t.count||0)+'</span></li>').join("")+'</ul></section>').join("")+'</section>';
  const popularTags=tags.slice().sort((a,b)=>(b.count||0)-(a.count||0)).slice(0,14);
  const tagPreview='<section class="home-section"><div class="section-heading"><div><p>Navegue pelos assuntos</p><h2>Explore por temas</h2></div><a href="'+urlPath("tags")+'">Todas as tags →</a></div><div class="tag-cloud">'+popularTags.map(t=>'<a href="'+urlPath("tag/"+t.slug)+'">'+esc(plain(t.name))+'</a>').join("")+'</div></section>';
  const homeDescription="No Eco da Palavra, buscamos refletir sobre os detalhes das leituras diárias que podem passar despercebidos nas homilias. Cada versículo tem uma riqueza infinita, e aqui, ecoamos essas pequenas grandes revelações para alimentar a fé e aprofundar a vivência da Palavra de Deus no dia a dia.";
  const homeBody='<section class="home-intro"><p class="eyebrow">Fé, reflexão e encontro</p><h1>A Palavra que ilumina o caminho</h1><p>'+esc(homeDescription)+'</p></section>'+featureHtml+recentHtml+quickLinks+tagPreview;
  write(path.join(OUT,"index.html"),shell("Início",homeBody,homeDescription,SITE_URL+"/"));
  write(path.join(OUT,"tags","index.html"),shell("Temas e tags",'<header class="archive-intro"><p class="eyebrow">Explore o conteúdo</p><h1>Temas e tags</h1><p>Encontre reflexões e publicações organizadas pelos assuntos que atravessam a Palavra de Deus.</p></header>'+tagTreeHtml,"Navegue por todos os temas e tags do Eco da Palavra.",SITE_URL+"/tags/"));
  const publicationCards=sortedPosts.map(p=>'<article class="post-card"><a class="post-card-image" href="'+urlPath(postPath(p))+'">'+imageFor(p,"")+'</a><div class="post-card-content"><p class="post-meta">'+esc(dateFor(p))+'</p><h2><a href="'+urlPath(postPath(p))+'">'+esc(plain(p.title&&p.title.rendered||"Sem título"))+'</a></h2><p>'+esc(excerptFor(p).slice(0,150))+'</p><a class="text-link" href="'+urlPath(postPath(p))+'">Leia mais →</a></div></article>').join("");
  write(path.join(OUT,"publicacoes","index.html"),shell("Todas as publicações",'<header class="archive-intro"><p class="eyebrow">Arquivo completo</p><h1>Todas as publicações</h1><p>Artigos organizados do mais recente para o mais antigo.</p></header><div class="post-grid">'+publicationCards+'</div>',"Todas as publicações do Eco da Palavra, da mais recente para a mais antiga.",SITE_URL+"/publicacoes/"));
  write(path.join(OUT,"assets/style.css"),css());
  write(path.join(OUT,"404.html"),shell("Página não encontrada","<h1>Página não encontrada</h1>","Página não encontrada.",SITE_URL+urlPath("404.html")));
  write(path.join(OUT,"robots.txt"),"User-agent: *\nAllow: /\nSitemap: "+SITE_URL+"/sitemap_index.xml\n");

  const categoryEntries=[];
  for(const cat of categories){
    const items=posts.filter(p=>(p.categories||[]).includes(cat.id));
    renderArchive(cat.name,items,"category",cat.slug);
    categoryEntries.push({loc:SITE_URL+"/category/"+cat.slug+"/",lastmod:items.map(modified).filter(Boolean).sort().pop() || modified(cat),images:Array.from(new Set(items.flatMap(featuredImages)))});
  }
  const tagEntries=[];
  for(const tag of tags){
    const items=posts.filter(p=>(p.tags||[]).includes(tag.id));
    renderArchive(tag.name,items,"tag",tag.slug);
    tagEntries.push({loc:SITE_URL+"/tag/"+tag.slug+"/",lastmod:items.map(modified).filter(Boolean).sort().pop() || modified(tag),images:Array.from(new Set(items.flatMap(featuredImages)))});
  }

  const postEntries=posts.map(p=>({loc:SITE_URL+postPath(p),lastmod:modified(p),images:featuredImages(p)}));
  const pageEntries=pages.map(p=>({loc:SITE_URL+pagePath(p,pageById),lastmod:modified(p),images:featuredImages(p)}));
  writeUrlset("post-sitemap.xml",postEntries);
  writeUrlset("page-sitemap.xml",pageEntries);
  writeUrlset("category-sitemap.xml",categoryEntries);
  const tagFiles=[];
  const tagSitemapCount=Math.max(3,Math.ceil(tagEntries.length/SITEMAP_CHUNK_SIZE));
  for(let i=0;i<tagSitemapCount;i++){
    const filename="post_tag-sitemap"+(i+1)+".xml";
    writeUrlset(filename,tagEntries.slice(i*SITEMAP_CHUNK_SIZE,(i+1)*SITEMAP_CHUNK_SIZE));
    tagFiles.push(filename);
  }
  const sitemapFiles=["post-sitemap.xml","page-sitemap.xml","category-sitemap.xml"].concat(tagFiles);
  const latest=posts.concat(pages,categories,tags).map(modified).filter(Boolean).sort().pop() || new Date().toISOString();
  writeSitemapIndex(sitemapFiles,latest);
  write(path.join(OUT,"main-sitemap.xsl"),sitemapStylesheet());
  write(path.join(OUT,".nojekyll"),"");

  const files=[];
  function walk(dir){
    for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
      const full=path.join(dir,entry.name);
      if(entry.isDirectory()) walk(full); else files.push(full);
    }
  }
  walk(OUT);
  const totalBytes=files.reduce((n,f)=>n+fs.statSync(f).size,0);
  if(totalBytes>1024*1024*1024) throw Error("Site gerado excede o limite de 1 GB do GitHub Pages.");
  console.log("Build concluído.");
  console.log("Posts: "+posts.length+" | Páginas: "+pages.length+" | Categorias: "+categories.length+" | Tags: "+tags.length);
  console.log("Arquivos: "+files.length+" | Tamanho gerado: "+(totalBytes/1024/1024).toFixed(2)+" MB");
  console.log("BASE_PATH: "+BASE_PATH+" | Sitemap index: sitemap_index.xml");
}
main().catch(e=>{console.error(e);process.exit(1);});
