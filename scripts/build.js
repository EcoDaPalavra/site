const fs = require("node:fs");
const path = require("node:path");
const API = "https://public-api.wordpress.com/wp/v2/sites/ecodapalavra8.wordpress.com";
const OUT = path.join(process.cwd(), "dist");
function esc(v) { return String(v || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function plain(h) { return String(h || "").replace(/<br\s*\/?>/gi,"\n").replace(/<\/p>/gi,"\n").replace(/<[^>]*>/g,"").replace(/&nbsp;/g," ").replace(/&#8211;/g,"–").replace(/&#8217;/g,"’").replace(/&#038;|&amp;/g,"&").replace(/&quot;/g,'"').trim(); }
function write(file, data) { fs.mkdirSync(path.dirname(file),{recursive:true}); fs.writeFileSync(file,data,"utf8"); }
async function fetchAll(type) {
  const out=[];
  for(let page=1;page<=100;page++){
    const response=await fetch(API+"/"+type+"?per_page=100&page="+page+"&_embed=1");
    if(response.status===400 && page>1) break;
    if(!response.ok) throw Error(type+" HTTP "+response.status);
    const batch=await response.json();
    if(!Array.isArray(batch)||!batch.length) break;
    out.push(...batch); if(batch.length<100) break;
  }
  return out;
}
function shell(title,body,description) {
 return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+' | Eco da Palavra</title><meta name="description" content="'+esc(description||title)+'"><link rel="stylesheet" href="/assets/style.css"></head><body><header class="site-header"><a class="brand" href="/">Eco da Palavra</a><nav><a href="/">Início</a><a href="/category/musica/">Músicas</a></nav></header><main class="container">'+body+'</main><footer class="site-footer">Eco da Palavra</footer></body></html>';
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
 const title=p.title&&p.title.rendered||"Sem título", c=p.content&&p.content.rendered||"";
 const m=c.match(/\[chordpress\b[^\]]*\]([\s\S]*?)\[\/chordpress\]/i);
 let body=c;
 if(m){
  const before=c.slice(0,m.index), image=p.jetpack_featured_media_url||"", video=before.match(/youtube\.com\/embed\/([A-Za-z0-9_-]+)/), intro=plain(before).replace(/\s+/g," ").trim();
  body=(image?'<img class="cover" src="'+esc(image)+'" alt="'+esc(title)+'">':"")+(intro?'<p class="intro">'+esc(intro)+'</p>':"")+(video?'<div class="video"><iframe loading="lazy" src="https://www.youtube-nocookie.com/embed/'+video[1]+'" title="'+esc(title)+'" allowfullscreen></iframe></div>':"")+chordPress(m[1])+'<p class="print"><button onclick="window.print()">Imprimir</button></p>';
 }
 const desc=plain(p.excerpt&&p.excerpt.rendered||"").slice(0,155);
 write(path.join(OUT,p.slug,"index.html"),shell(title,'<article><h1>'+esc(title)+'</h1>'+body+'</article>',desc));
}
function css() {
 return ':root{--ink:#29251f;--muted:#716b62;--gold:#a47a36;--paper:#fbfaf7;--line:#e9e3d9}*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.65 Georgia,serif}.site-header{display:flex;justify-content:space-between;padding:18px 5%;background:#fff;border-bottom:1px solid var(--line)}.brand{font-size:1.35rem;font-weight:bold;color:var(--gold);text-decoration:none}nav{display:flex;gap:20px}nav a{color:var(--ink);text-decoration:none}.container{width:min(900px,92%);margin:42px auto 70px}h1{font-size:clamp(2rem,5vw,3rem)}.cover{display:block;width:min(100%,560px);margin:24px auto;border-radius:12px}.video{position:relative;aspect-ratio:16/9;margin:28px 0}.video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}.song{margin:28px 0;padding:clamp(16px,4vw,30px);background:#fff;border:1px solid var(--line);border-radius:12px;overflow-x:auto}.song-title{text-align:center;color:var(--gold)}.song-composer{text-align:center;color:var(--muted)}.song-comment{margin:28px 0 10px;color:var(--gold);font-size:1rem}.song section{margin:18px 0;padding:12px 16px;border-left:3px solid var(--line)}.song .chorus{background:#fbf7ef;border-color:var(--gold);border-radius:0 8px 8px 0}.line{display:flex;min-width:max-content;white-space:pre;font:16px/1.8 system-ui,sans-serif}.pair{display:inline-flex;flex-direction:column;align-items:flex-start}.pair b{min-height:1.2em;color:#a16c20;font-size:.82em;line-height:1.25}.pair span{white-space:pre}.intro{color:var(--muted)}.print{text-align:center}.print button{padding:9px 18px;border:1px solid var(--gold);border-radius:22px;background:#fff}.site-footer{text-align:center;padding:24px;border-top:1px solid var(--line);color:var(--muted)}.card{padding:18px;margin:16px 0;background:white;border:1px solid var(--line);border-radius:10px}@media(max-width:600px){.site-header{flex-direction:column;gap:10px}.container{margin-top:25px}.song{padding:12px}.line{font-size:15px}}@media print{.site-header,.site-footer,.print{display:none}.container{width:100%;margin:0}.song{border:0}}';
}
async function main() {
 fs.rmSync(OUT,{recursive:true,force:true});
 const results=await Promise.all([fetchAll("posts"),fetchAll("pages")]), posts=results[0],pages=results[1];
 posts.forEach(renderPost);
 pages.forEach(p=>write(path.join(OUT,p.slug,"index.html"),shell(p.title&&p.title.rendered||"Página",'<h1>'+esc(p.title&&p.title.rendered||"Página")+'</h1>'+(p.content&&p.content.rendered||""))));
 const cards=posts.map(p=>'<article class="card"><h2><a href="/'+encodeURIComponent(p.slug)+'/">'+esc(p.title&&p.title.rendered||"Sem título")+'</a></h2><p>'+esc(plain(p.excerpt&&p.excerpt.rendered||p.content&&p.content.rendered||"").slice(0,180))+'</p></article>').join("");
 write(path.join(OUT,"index.html"),shell("Início",'<h1>Eco da Palavra</h1><p>Fé, música e Palavra que transforma.</p>'+cards));
 write(path.join(OUT,"assets/style.css"),css());
 write(path.join(OUT,"404.html"),shell("Página não encontrada","<h1>Página não encontrada</h1>"));
 write(path.join(OUT,"robots.txt"),"User-agent: *\nAllow: /\nSitemap: https://ecodapalavra.com.br/sitemap.xml\n");
 const urls=posts.concat(pages).map(p=>'<url><loc>https://ecodapalavra.com.br/'+esc(p.slug)+'/</loc></url>').join("");
 write(path.join(OUT,"sitemap.xml"),'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls+'</urlset>');
 console.log("Build concluído: "+posts.length+" posts e "+pages.length+" páginas.");
}
main().catch(e=>{console.error(e);process.exit(1);});
