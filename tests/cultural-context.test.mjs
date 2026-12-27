import assert from "node:assert/strict";
import { articles, findArticle, relatedForBook } from "../src/lib/cmb-cultural-context.ts";
const book={title:"Como agua para chocolate",author:"Laura Esquivel"};
assert.equal(relatedForBook(book,true).length,3);
assert.equal(relatedForBook({...book,title:"Como agua para chocolate: novela"},true).length,3);
assert.equal(relatedForBook({...book,author:"Esquivel, Laura"},true).length,3);
assert.equal(relatedForBook({...book,title:"Como agua para chocolates"},true).length,0);
assert.equal(relatedForBook({...book,author:"Otro autor"},true).length,0);
assert.equal(relatedForBook(book,false).length,0);
assert.equal(findArticle("no-existe",true),undefined);
for(const a of articles){
 assert.equal(findArticle(a.slug,false),undefined);
 assert.ok(findArticle(a.slug,true));
 for(const p of a.paragraphs){assert.ok(p.sources.length);assert.ok(p.sources.every(id=>a.sources.some(s=>s.id===id)));}
 for(const slug of a.related) assert.ok(findArticle(slug,true));
}
console.log("PASS: matching, review gate, source integrity, internal links; 3 articles");
