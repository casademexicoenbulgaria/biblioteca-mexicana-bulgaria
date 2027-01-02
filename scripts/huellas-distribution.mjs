import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

// Build-time only: no API, no AI calls, no scheduled invocations, no external traffic simulation.
const root=process.cwd();
const src=path.join(root,'public/huellas');
const out=path.join(src,'difusion');
const site='https://bibliotecamexicana.org';
const base=site+'/huellas/difusion';
const langs=['ES','EN','BG'];
const manifest=JSON.parse(await fs.readFile(path.join(src,'manifest.json'),'utf8'));
const issues=JSON.parse(await fs.readFile(path.join(src,'issues.json'),'utf8')).issues;
const issue=issues.filter(x=>x.status==='public_authorized').sort((a,b)=>b.date.localeCompare(a.date))[0];
// An unreviewed new edition must never break the main Biblioteca build or expose stale deep links.
if(!issue || issue.id!=='bienvenido-2027' || issue.revision!=='2.6') {
  await fs.rm(out,{recursive:true,force:true});
  await fs.mkdir(out,{recursive:true});
  const titles={es:'Leer HUELLAS',en:'Read HUELLAS',bg:'Прочетете HUELLAS'};
  for(const l of ['es','en','bg']){
    await fs.mkdir(path.join(out,l),{recursive:true});
    await fs.writeFile(path.join(out,l,'index.html'),'<!doctype html><html lang="'+l+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>HUELLAS</title><h1>HUELLAS</h1><a href="/huellas?lang='+l+'">'+titles[l]+'</a></html>');
    await fs.writeFile(path.join(out,'feed-'+l+'.xml'),'<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>HUELLAS</title><link>'+site+'/huellas</link><description>HUELLAS</description><language>'+l+'</language></channel></rss>');
  }
  await fs.writeFile(path.join(out,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+['es','en','bg'].map(l=>'<url><loc>'+base+'/'+l+'/index.html</loc></url>').join('')+'</urlset>');
  console.warn('HUELLAS: no approved article index for this edition; edition access preserved.');
  process.exit(0);
}
const topics=[
[3,'ano-nuevo-mexico',['Doce deseos para México: Año Nuevo','Twelve wishes for Mexico: New Year','Дванадесет желания за Мексико: Нова година'],['Al sonar las doce campanadas','As twelve chimes mark midnight','При дванадесетте удара']],
[4,'banitsa-bulgaria',['La banitsa de Año Nuevo en Bulgaria','New Year’s banitsa in Bulgaria','Новогодишната баница в България'],['En Bulgaria, la banitsa','In Bulgaria, New Year’s banitsa','В България новогодишната баница']],
[5,'rosca-de-reyes',['Rosca de Reyes: de la Epifanía a la Candelaria','Rosca de Reyes: from Epiphany to Candlemas','Роска де Рейес: от Богоявление до Сретение Господне'],['El 6 de enero, la Rosca','On 6 January, the Rosca','На 6 януари празничният хляб']],
[6,'maiz-cocina-mexicana',['El maíz: de la parcela a la mesa','Maize: from field to table','Царевицата — от нивата до трапезата'],['En 2010 la UNESCO','In 2010 UNESCO','През 2010 г. ЮНЕСКО']],
[9,'centro-historico-ciudad-de-mexico',['Ciudad de México, capas de historia','Mexico City, layers of history','Мексико Сити — пластове история'],['El Centro Histórico de Ciudad','The Historic Centre of Mexico City and','Историческият център на Мексико Сити и']],
[10,'palacio-de-bellas-artes',['Palacio de Bellas Artes: un palacio para todas las artes','Palacio de Bellas Artes: a palace for the arts','„Беляс Артес“ — дворец на всички изкуства'],['El Palacio de Bellas Artes nació','The Palacio de Bellas Artes began','Дворецът на изящните изкуства']],
[11,'xochimilco-chinampas',['Xochimilco: una ciudad que aprendió del agua','Xochimilco: a city that learned from water','Сочимилко — град, който се е учил от водата'],['Al sur del centro de la capital','South of the city centre','Южно от центъра на столицата']],
[12,'guanajuato-ciudad-de-la-plata',['Guanajuato: la ciudad de la plata','Guanajuato: the silver city','Гуанахуато — градът на среброто'],['Guanajuato se comprende mejor','Guanajuato is best understood','Гуанахуато се разбира най-добре']],
[15,'monte-alban-oaxaca',['Oaxaca: Monte Albán y la historia zapoteca','Oaxaca: Monte Albán and Zapotec history','Оахака: Монте Албан и историята на сапотеките'],['Monte Albán fue fundado','Monte Albán was founded','Монте Албан е основан']],
[17,'figura-zapoteca',['El tiempo en barro: una figura zapoteca','Time in clay: a Zapotec figure','Време, изваяно в глина: сапотекска фигура'],['La figura que tenemos ante nosotros','The figure before us','Фигурата пред нас']],
[18,'amado-nervo',['Amado Nervo: una vida en palabras','Amado Nervo: a life in words','Амадо Нерво — живот в думи'],['Nacido en Tepic','Amado Nervo, born in Tepic','Амадо Нерво е мексикански']],
[21,'jorge-gonzalez-camarena',['Jorge González Camarena y La Patria','Jorge González Camarena and La Patria','Хорхе Гонсалес Камарена и „Родината“'],['Jorge González Camarena (1908','Jorge González Camarena (1908','Хорхе Гонсалес Камарена (1908']],
[23,'san-jorge-mexicano',['El San Jorge mexicano: la exposición que no fue','Mexico’s Saint George: the exhibition that never was','Мексиканският „Свети Георги“: неосъществената изложба'],['La relación oficial entre México','Official relations between Mexico','Официалните отношения между Мексико']],
[24,'san-jorge-bulgaria',['San Jorge y la tradición de Bulgaria','Saint George and Bulgarian tradition','Свети Георги и българската традиция'],['El 6 de mayo, Bulgaria','On 6 May, Bulgaria','На 6 май България']],
[28,'jose-guadalupe-posada',['José Guadalupe Posada: el humor como documento','José Guadalupe Posada: humour as a document','Хосе Гуадалупе Посада — хуморът като документ'],['José Guadalupe Posada nació','José Guadalupe Posada was born','Хосе Гуадалупе Посада е роден']],
[27,'veliko-tarnovo-mexico',['El Año de México en Veliko Tarnovo','The Year of Mexico in Veliko Tarnovo','Годината на Мексико във Велико Търново'],['La colaboración académica','Academic collaboration with','Академичното сътрудничество']]
];
const labels={
ES:{index:'Descubrir HUELLAS',intro:'Historias de México y Bulgaria. Lea los artículos de la revista cultural de la Fundación Casa de México en Bulgaria.',read:'Leer la revista completa',article:'Artículo de la edición inaugural',related:'Más historias',sources:'Fuentes y créditos de la edición',feed:'Suscribirse por RSS',home:'Portada de HUELLAS',donate:'Apoyar a la Fundación',page:'Página',share:'Compartir artículo',library:'Biblioteca Mexicana',gallery:'Galería Mexicana'},
EN:{index:'Discover HUELLAS',intro:'Stories from Mexico and Bulgaria. Explore the cultural magazine of the Casa de México en Bulgaria Foundation.',read:'Read the full magazine',article:'From the debut issue',related:'More stories',sources:'Edition sources and credits',feed:'Subscribe via RSS',home:'HUELLAS cover',donate:'Support the Foundation',page:'Page',share:'Share article',library:'Mexican Library',gallery:'Mexican Art Gallery'},
BG:{index:'Открийте HUELLAS',intro:'Истории от Мексико и България. Културно списание на фондация „Каса де Мехико ен Булгария“.',read:'Прочетете цялото списание',article:'От дебютния брой',related:'Още истории',sources:'Източници и авторски права',feed:'Абонирайте се чрез RSS',home:'Начало на HUELLAS',donate:'Подкрепете фондацията',page:'Страница',share:'Споделете статията',library:'Мексиканска библиотека',gallery:'Мексиканска художествена галерия'}
};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lp=l=>l.toLowerCase();
const url=(l,slug='index')=>base+'/'+lp(l)+'/'+slug+'.html';
const feed=l=>base+'/feed-'+lp(l)+'.xml';
const reader=(l,p)=>site+'/huellas/reader.html?lang='+lp(l)+'&p='+p+'&utm_source=huellas_editorial&utm_medium=organic';
const gallery='https://artgallerycmb.org/';
const artSlugs=new Set(['jorge-gonzalez-camarena','san-jorge-mexicano','san-jorge-bulgaria','jose-guadalupe-posada','figura-zapoteca','palacio-de-bellas-artes']);
const bridgeText={ES:'Continúa tu recorrido cultural',EN:'Continue your cultural journey',BG:'Продължете културното пътешествие'};
const bridgeGallery={ES:'Explorar la Galería de Arte Mexicano',EN:'Explore the Mexican Art Gallery',BG:'Разгледайте Мексиканската художествена галерия'};
const bridgeLibrary={ES:'Explorar el catálogo de la Biblioteca Mexicana',EN:'Explore the Mexican Library catalogue',BG:'Разгледайте каталога на Мексиканската библиотека'};
function bridge(l,slug) {
 const gl=slug==='jorge-gonzalez-camarena'||slug==='san-jorge-mexicano'?'https://artgallerycmb.org/#la-patria':'https://artgallerycmb.org/'+(l==='ES'?'':lp(l)+'/')+'obras.html';
 const lib=site+'/catalogo';
 return '<section class="cross"><h2>'+esc(bridgeText[l])+'</h2><p><a href="'+esc(lib)+'">'+esc(bridgeLibrary[l])+'</a> · <a href="'+esc(gl)+'">'+esc(bridgeGallery[l])+'</a></p></section>';
}
const css=`*{box-sizing:border-box}body{margin:0;background:#fff;color:#20221f;font:17px/1.65 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}a{color:#006847;text-underline-offset:4px}header{max-width:1120px;padding:24px 6%;margin:auto;border-bottom:1px solid #d5d9d4;display:flex;justify-content:space-between;align-items:center;gap:12px}header a{text-decoration:none}.wordmark{font:400 36px/1 Georgia,serif;letter-spacing:.11em;color:#20221f}nav{display:flex;gap:14px;font-size:13px;flex-wrap:wrap}nav a[aria-current]{font-weight:700;color:#20221f}main{max-width:1120px;margin:auto;padding:45px 6% 60px}h1,h2,h3{font-family:Georgia,"Times New Roman",serif;font-weight:400;line-height:1.13}h1{font-size:clamp(36px,6vw,65px);margin:14px 0 24px}h2{font-size:30px;margin:40px 0 19px}.kicker{color:#006847;font-size:12px;font-weight:650;letter-spacing:.13em;text-transform:uppercase}.lead{font:400 22px/1.55 Georgia,serif;max-width:760px}.article{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,.7fr);gap:clamp(25px,6vw,75px);align-items:start}.prose{max-width:720px}.prose p{margin:0 0 20px;text-align:left}.preview{display:block;width:100%;height:auto;border:1px solid #d4d7d1}.read{display:inline-block;background:#006847;color:white;padding:13px 20px;text-decoration:none;margin:17px 0}.cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:26px}.card{border-top:1px solid #b9c3ba;padding:14px 0}.card a{font:400 25px/1.2 Georgia,serif;color:#20221f;text-decoration:none}.card p{font-size:15px;color:#4d514c;line-height:1.5}.foot{border-top:1px solid #d5d9d4;padding-top:22px;margin-top:45px;font-size:13px;display:flex;gap:20px;flex-wrap:wrap}.muted{font-size:13px;color:#5d645e}.related{padding-left:20px}.related li{margin:9px 0}a:focus-visible,button:focus-visible{outline:2px solid #006847;outline-offset:4px}@media(max-width:720px){.article{grid-template-columns:1fr}.cards{grid-template-columns:1fr}.wordmark{font-size:27px}main{padding-top:28px}.preview{max-width:420px}.lead{font-size:20px}}`;
const norm=s=>s.replace(/\s+/gu,' ').trim();
const articles={};
for(const l of langs){
  const i=langs.indexOf(l);
  if(manifest[l]?.pageCount!==issue.pages || !manifest[l]?.pages?.length) throw Error('HUELLAS inconsistent manifest for '+l);
  articles[l]=topics.map(([p,slug,titles,anchors])=>{
    const pg=manifest[l].pages[p-1],raw=norm(pg.text);
    const start=raw.indexOf(anchors[i]);
    if(start<0) throw Error('Missing verified body anchor: '+l+' '+slug);
    let body=raw.slice(start).replace(new RegExp('\\s+'+String(p).padStart(2,'0')+'\\s+Huellas\\s*$','i'),'').trim();
    if(body.length<350)throw Error('Insufficient article body '+l+' '+slug);
    // Keep references and original approved text, without inventing captions or facts.
    const paras=body.split(/(?<=\])\s+(?=[\p{Lu}])/u).filter(Boolean);
    const desc=body.replace(/\s*\[[A-Z]\d+\]/g,'').slice(0,190).replace(/\s+\S*$/,'')+'…';
    const sources=[...new Set(pg.links.filter(x=>/^https:\/\//.test(x.url||'')).map(x=>x.url))];
    if(!/^https:\/\//.test(pg.file))throw Error('Unapproved image URL');
    return {p,slug,title:titles[i],body,paras,desc,image:pg.file,sources};
  });
}
const alternates=(slug)=>langs.map(l=>'<link rel="alternate" hreflang="'+lp(l)+'" href="'+url(l,slug)+'">').join('')+'<link rel="alternate" hreflang="x-default" href="'+url('ES',slug)+'">';
function shell(l,slug,title,desc,body,image,structured){
 const t=labels[l],canonical=url(l,slug);
 const meta='<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="index,follow,max-image-preview:large"><title>'+esc(title)+' · HUELLAS</title><meta name="description" content="'+esc(desc)+'"><link rel="canonical" href="'+canonical+'">'+alternates(slug)+'<link rel="alternate" type="application/rss+xml" title="HUELLAS RSS" href="'+feed(l)+'"><meta property="og:type" content="'+(slug==='index'?'website':'article')+'"><meta property="og:title" content="'+esc(title)+' · HUELLAS"><meta property="og:description" content="'+esc(desc)+'"><meta property="og:url" content="'+canonical+'"><meta property="og:site_name" content="HUELLAS"><meta property="og:image" content="'+esc(image)+'"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="'+esc(title)+'"><meta name="twitter:description" content="'+esc(desc)+'"><meta name="twitter:image" content="'+esc(image)+'"><link rel="stylesheet" href="'+base+'/editorial.css">'+(structured?'<script type="application/ld+json">'+JSON.stringify(structured).replace(/</g,'\\u003c')+'</script>':'');
 const nav=langs.map(x=>'<a href="'+url(x,slug)+'" hreflang="'+lp(x)+'"'+(x===l?' aria-current="page"':'')+'>'+x+'</a>').join('');
 return '<!doctype html><html lang="'+lp(l)+'"><head>'+meta+'</head><body><header><a class="wordmark" href="'+url(l)+'">HUELLAS</a><nav aria-label="Languages">'+nav+'</nav></header><main>'+body+'<footer class="foot"><a href="'+site+'/huellas?lang='+lp(l)+'">'+esc(t.home)+'</a><a href="'+feed(l)+'">'+esc(t.feed)+'</a><a href="'+site+'/">'+esc(t.library)+'</a><a href="'+gallery+'">'+esc(t.gallery)+'</a><a href="'+site+'/donar">'+esc(t.donate)+'</a></footer></main><script src="'+base+'/channel.js" defer></script></body></html>';
}
await fs.mkdir(out,{recursive:true});
await fs.writeFile(path.join(out,'editorial.css'),css);
await fs.writeFile(path.join(out,'channel.js'), `(()=>{const q=new URLSearchParams(location.search), allowed=['biblioteca','galeria','rss','huellas_editorial','flipboard','feedspot'], source=allowed.includes(q.get('utm_source'))?q.get('utm_source'):document.referrer.includes('artgallerycmb.org/')?'galeria':null;for(const a of document.querySelectorAll('a[href]')){const u=new URL(a.href);if(u.origin!==location.origin||!u.pathname.startsWith('/huellas/'))continue;if(source)u.searchParams.set('utm_source',source);if(q.get('huellas_test')&&['3f8d63c8-65e5-4e1f-b039-1b7c9f155087','3f8d63c8-65e5-4e1f-b039-1b7c9f155088','a580da2b-f183-4d85-8a7b-8b401f16d3ce'].includes(q.get('huellas_test')))u.searchParams.set('huellas_test',q.get('huellas_test'));a.href=u.href;}})();`);
const sitemap=[];
const receipts=[];
for(const l of langs){
 const t=labels[l],dir=path.join(out,lp(l));await fs.mkdir(dir,{recursive:true});
 const cards=articles[l].map(a=>'<article class="card"><a href="'+url(l,a.slug)+'">'+esc(a.title)+'</a><p>'+esc(a.desc)+'</p></article>').join('');
 const index=shell(l,'index',t.index,t.intro,'<p class="kicker">México · Bulgaria</p><h1>'+esc(t.index)+'</h1><p class="lead">'+esc(t.intro)+'</p><div class="cards">'+cards+'</div>',issue.cover[l]);
 await fs.writeFile(path.join(dir,'index.html'),index);sitemap.push({l,slug:'index'});
 for(const a of articles[l]){
   const pageLink=reader(l,a.p);
   const more=articles[l].filter(x=>x.slug!==a.slug).sort((x,y)=>Number(artSlugs.has(y.slug)===artSlugs.has(a.slug))-Number(artSlugs.has(x.slug)===artSlugs.has(a.slug))).slice(0,4).map(x=>'<li><a href="'+url(l,x.slug)+'">'+esc(x.title)+'</a></li>').join('');
   const links=a.sources.map(s=>'<li><a href="'+esc(s)+'" rel="noopener noreferrer">'+esc(new URL(s).hostname)+'</a></li>').join('');
   const body='<article><p class="kicker">'+esc(t.article)+' · '+esc(issue.period[l])+'</p><h1>'+esc(a.title)+'</h1><div class="article"><div class="prose">'+a.paras.map(p=>'<p>'+esc(p)+'</p>').join('')+'<a class="read" href="'+esc(pageLink)+'">'+esc(t.read)+'</a><p class="muted">'+esc(t.page)+' '+a.p+' / '+issue.pages+'</p></div><aside><a href="'+esc(pageLink)+'"><img class="preview" src="'+esc(a.image)+'" alt="'+esc(t.page+' '+a.p+' — '+a.title)+'" width="638" height="794" loading="lazy"></a><p class="muted"><a href="'+esc(reader(l,32))+'">'+esc(t.sources)+'</a></p></aside></div></article>'+(links?'<h2>'+esc(t.sources)+'</h2><ul class="related">'+links+'</ul>':'')+'<h2>'+esc(t.related)+'</h2><ul class="related">'+more+'</ul>'+bridge(l,a.slug);
   const structured={'@context':'https://schema.org','@type':'Article',headline:a.title,description:a.desc,inLanguage:lp(l),datePublished:issue.date,mainEntityOfPage:url(l,a.slug),image:a.image,publisher:{'@type':'Organization',name:'Casa de México en Bulgaria',url:site}};
   await fs.writeFile(path.join(dir,a.slug+'.html'),shell(l,a.slug,a.title,a.desc,body,a.image,structured));
   sitemap.push({l,slug:a.slug});
 }
 const rss='<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/"><channel><title>'+esc(t.index)+'</title><link>'+url(l)+'</link><description>'+esc(t.intro)+'</description><language>'+lp(l)+'</language><atom:link href="'+feed(l)+'" rel="self" type="application/rss+xml"/>'+articles[l].map(a=>'<item><title>'+esc(a.title)+'</title><link>'+url(l,a.slug)+'?utm_source=rss</link><guid isPermaLink="true">'+url(l,a.slug)+'</guid><description>'+esc(a.desc)+'</description><dc:creator>Fundación Casa de México en Bulgaria</dc:creator><media:content url="'+esc(a.image)+'" medium="image"/><pubDate>'+new Date(issue.date+'T00:00:00Z').toUTCString()+'</pubDate></item>').join('')+'</channel></rss>';
 await fs.writeFile(path.join(out,'feed-'+lp(l)+'.xml'),rss);
 receipts.push({language:lp(l),articlePages:articles[l].length,indexPages:1,rssItems:articles[l].length,sha256:crypto.createHash('sha256').update(index+rss).digest('hex')});
}
const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'+sitemap.map(({l,slug})=>'<url><loc>'+url(l,slug)+'</loc><lastmod>'+issue.date+'</lastmod>'+langs.map(x=>'<xhtml:link rel="alternate" hreflang="'+lp(x)+'" href="'+url(x,slug)+'"/>').join('')+'</url>').join('')+'</urlset>';
await fs.writeFile(path.join(out,'sitemap.xml'),xml);
// Receipts are deterministic publication evidence, not simulated visitors.
await fs.writeFile(path.join(out,'publication.json'),JSON.stringify({issue:issue.id,revision:issue.revision,publishedDate:issue.date,totalArticlePages:sitemap.length-langs.length,languageIndexes:langs.length,feeds:langs.length,sitemapUrls:sitemap.length,receipts},null,2));
console.log(JSON.stringify({event:'huellas-distribution-build',articles:sitemap.length-langs.length,receipts}));
