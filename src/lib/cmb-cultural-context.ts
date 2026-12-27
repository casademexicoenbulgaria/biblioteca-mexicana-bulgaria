// Editorial projections only. The future shared CMB-AI registry is the authority for revisions.
export type ReviewState = "source_checked_preview" | "approved_public";
export type ContextArticle = {
  slug: string; title: string; version: number; review: ReviewState;
  paragraphs: { text: string; sources: string[]; interpretation?: true }[];
  sources: { id: string; label: string; url: string }[];
  related: string[];
};
export const articles: ContextArticle[] = [
  {
    slug: "como-agua-para-chocolate-cocina-y-frontera", title: "Como agua para chocolate: cocina, familia y frontera", version: 1, review: "source_checked_preview",
    paragraphs: [
      {text:"La novela de Laura Esquivel, publicada en 1989, sitúa su historia en el entorno de Piedras Negras, Coahuila, durante la Revolución mexicana. La cocina desempeña un papel central en la vida de Tita.",sources:["uvp"]},
      {text:"La película dirigida por Alfonso Arau, estrenada en 1992, traslada a la pantalla los conflictos familiares de la novela en una hacienda de la frontera norte.",sources:["sic","canal22"]},
      {text:"Una lectura cultural permite explorar cómo la comida comunica afectos, conserva memorias familiares y expresa tensiones entre las personas y las normas de su época. Esta es una interpretación, no una afirmación acerca de las intenciones privadas de la autora.",sources:["uvp"],interpretation:true}
    ],
    sources:[
      {id:"uvp",label:"Universidad del Valle de Puebla — reseña de la novela",url:"https://uvp.mx/uvpblog/como-agua-para-chocolate/"},
      {id:"sic",label:"Secretaría de Cultura — ficha de la película",url:"https://sic.cultura.gob.mx/ficha.php?table=produccion_cine&table_id=589"},
      {id:"canal22",label:"Canal 22 — sinopsis de la adaptación cinematográfica",url:"https://cinema22.canal22.org.mx/sinopsis.php?id=1069"}
    ],
    related:["piedras-negras-eagle-pass","laredo-comercio-fronterizo"]
  },
  {
    slug:"piedras-negras-eagle-pass",title:"Piedras Negras y Eagle Pass: dos ciudades de frontera",version:1,review:"source_checked_preview",
    paragraphs:[
      {text:"Piedras Negras se encuentra en el noreste de Coahuila, frente a Eagle Pass, Texas. Ambas ciudades se comunican mediante puentes internacionales vehiculares y ferroviarios.",sources:["coahuila"]},
      {text:"El territorio fronterizo ofrece una perspectiva para leer Como agua para chocolate más allá de la trama: permite pensar en la relación entre las comunidades, sus costumbres y su entorno geográfico. No implica que cada fenómeno contemporáneo descrito forme parte de la novela.",sources:["canal22"],interpretation:true}
    ],
    sources:[
      {id:"coahuila",label:"Gobierno de Coahuila — ficha de Piedras Negras",url:"https://coahuila.gob.mx/flash/conoce_coahuila/mapas/pdfs/piedrasnegras.pdf"},
      {id:"canal22",label:"Canal 22 — sinopsis",url:"https://cinema22.canal22.org.mx/sinopsis.php?id=1069"}
    ],
    related:["como-agua-para-chocolate-cocina-y-frontera","laredo-comercio-fronterizo"]
  },
  {
    slug:"laredo-comercio-fronterizo",title:"Laredo y Nuevo Laredo: el comercio en la frontera norte",version:1,review:"source_checked_preview",
    paragraphs:[
      {text:"Según la Oficina de Estadísticas de Transporte de Estados Unidos (BTS), en 2025 el puerto terrestre de Laredo recibió 2.945.388 camiones procedentes de México: el 38,8 % del total de entradas de camiones por la frontera sur estadounidense. Fue el principal puerto para ese flujo.",sources:["bts"]},
      {text:"Laredo, Texas, y Nuevo Laredo, Tamaulipas, constituyen un corredor fronterizo distinto de Piedras Negras y Eagle Pass. Su papel comercial es una ampliación temática para conocer la frontera contemporánea, no una localización de la novela ni una afirmación de liderazgo mundial.",sources:["bts","texastribune"],interpretation:true}
    ],
    sources:[
      {id:"bts",label:"Bureau of Transportation Statistics — Border Crossing Data Annual Release: 2025",url:"https://www.bts.gov/newsroom/border-crossing-data-annual-release-2025"},
      {id:"texastribune",label:"The Texas Tribune — comercio y vida en la frontera",url:"https://www.texastribune.org/2024/09/25/texas-border-24-hours-trump-harris-migrants/"}
    ],
    related:["piedras-negras-eagle-pass","como-agua-para-chocolate-cocina-y-frontera"]
  }
];
export function canRead(a:ContextArticle, preview:boolean) {
  return a.review === "approved_public" || (preview && a.review === "source_checked_preview");
}
export function findArticle(slug:string,preview:boolean) {
  return articles.find(a=>a.slug===slug && canRead(a,preview));
}
function normalize(s:string) {return s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\s+/g," ").trim();}
export function relatedForBook(book:{title:string;author:string|null},preview:boolean) {
  const title=normalize(book.title), author=normalize(book.author??"").replace(/[,\.]/g,"").replace(/\s+/g," ");
  if(!/^como agua para chocolate(?:$|\s*[:;–—-])/.test(title) || !["laura esquivel","esquivel laura"].includes(author)) return [];
  return [
    {slug:"como-agua-para-chocolate-cocina-y-frontera",relation:"Lectura cultural"},
    {slug:"piedras-negras-eagle-pass",relation:"Lugar de la obra"},
    {slug:"laredo-comercio-fronterizo",relation:"Conexión regional"}
  ].flatMap(r=>{const a=findArticle(r.slug,preview);return a?[{slug:a.slug,title:a.title,relation:r.relation}]:[];});
}
export const isContextPreview = process.env.NEXT_PUBLIC_VERCEL_ENV === "preview" || process.env.NODE_ENV === "development";
