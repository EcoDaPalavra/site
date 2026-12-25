const fs = require("node:fs");
const path = require("node:path");

const API = "https://public-api.wordpress.com/wp/v2/sites/ecodapalavra8.wordpress.com";
const SITE_URL = "https://ecodapalavra.com.br";
const BASE_PATH = normalizeBasePath(process.env.BASE_PATH || "/site/");
const OUT = path.join(process.cwd(), "dist");
const SITEMAP_CHUNK_SIZE = 1000;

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
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    esc(title) + ' | Eco da Palavra</title><meta name="description" content="' + desc +
    '"><link rel="canonical" href="' + esc(canonicalUrl) +
    '"><meta property="og:type" content="website"><meta property="og:title" content="' + esc(title) +
    '"><meta property="og:description" content="' + desc +
    '"><meta property="og:url" content="' + esc(canonicalUrl) +
    '"><link rel="stylesheet" href="' + urlPath("assets/style.css") +
    '"></head><body><header class="site-header"><a class="brand" href="' + urlPath("") +
    '">Eco da Palavra</a><nav><a href="' + urlPath("") +
    '">Início</a><a href="' + urlPath("category/musica") +
    '">Músicas</a></nav></header><main class="container">' + body +
    '</main><footer class="site-footer">Eco da Palavra</footer></body></html>';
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
  return ':root{--ink:#29251f;--muted:#716b62;--gold:#a47a36;--paper:#fbfaf7;--line:#e9e3d9}*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.65 Georgia,serif}.site-header{display:flex;justify-content:space-between;padding:18px 5%;background:#fff;border-bottom:1px solid var(--line)}.brand{font-size:1.35rem;font-weight:bold;color:var(--gold);text-decoration:none}nav{display:flex;gap:20px}nav a{color:var(--ink);text-decoration:none}.container{width:min(900px,92%);margin:42px auto 70px}h1{font-size:clamp(2rem,5vw,3rem)}.cover{display:block;width:min(100%,560px);margin:24px auto;border-radius:12px}.video{position:relative;aspect-ratio:16/9;margin:28px 0}.video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}.song{margin:28px 0;padding:clamp(16px,4vw,30px);background:#fff;border:1px solid var(--line);border-radius:12px;overflow-x:auto}.song-title{text-align:center;color:var(--gold)}.song-composer{text-align:center;color:var(--muted)}.song-comment{margin:28px 0 10px;color:var(--gold);font-size:1rem}.song section{margin:18px 0;padding:12px 16px;border-left:3px solid var(--line)}.song .chorus{background:#fbf7ef;border-color:var(--gold);border-radius:0 8px 8px 0}.line{display:flex;min-width:max-content;white-space:pre;font:16px/1.8 system-ui,sans-serif}.pair{display:inline-flex;flex-direction:column;align-items:flex-start}.pair b{min-height:1.2em;color:#a16c20;font-size:.82em;line-height:1.25}.pair span{white-space:pre}.intro{color:var(--muted)}.print{text-align:center}.print button{padding:9px 18px;border:1px solid var(--gold);border-radius:22px;background:#fff}.site-footer{text-align:center;padding:24px;border-top:1px solid var(--line);color:var(--muted)}.card{padding:18px;margin:16px 0;background:white;border:1px solid var(--line);border-radius:10px}.card a{color:var(--ink)}@media(max-width:600px){.site-header{flex-direction:column;gap:10px}.container{margin-top:25px}.song{padding:12px}.line{font-size:15px}}@media print{.site-header,.site-footer,.print{display:none}.container{width:100%;margin:0}.song{border:0}}';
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

  const homeCards=posts.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(p=>{
    const title=p.title && p.title.rendered || "Sem título";
    const desc=plain(p.excerpt && p.excerpt.rendered || p.content && p.content.rendered || "").slice(0,180);
    return '<article class="card"><h2><a href="'+urlPath(postPath(p))+'">'+esc(title)+'</a></h2><p>'+esc(desc)+'</p></article>';
  }).join("");
  write(path.join(OUT,"index.html"),shell("Início",'<h1>Eco da Palavra</h1><p>Fé, música e Palavra que transforma.</p>'+homeCards,"Fé, música e Palavra que transforma.",SITE_URL+"/"));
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
  for(let i=0;i<tagEntries.length;i+=SITEMAP_CHUNK_SIZE){
    const number=Math.floor(i/SITEMAP_CHUNK_SIZE)+1;
    const filename="post_tag-sitemap"+number+".xml";
    writeUrlset(filename,tagEntries.slice(i,i+SITEMAP_CHUNK_SIZE));
    tagFiles.push(filename);
  }
  if(!tagFiles.length){
    writeUrlset("post_tag-sitemap1.xml",[]);
    tagFiles.push("post_tag-sitemap1.xml");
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
