const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {search,explanations}=require('../web/engine.js');
const scope={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../web/catalog.js'),'utf8'),scope);
const movies=scope.window.MOVIES,recs={story:[],creative:[]};
for(let i=0;i<Math.ceil(movies.length/100);i++){
  const shard=JSON.parse(fs.readFileSync(path.join(__dirname,'../web/recommendations',i+'.json'),'utf8'));
  for(const mode of ['story','creative'])recs[mode].push(...shard[mode]);
}
test('catalog and recommendation integrity for every movie in both models',()=>{
  assert.ok(movies.length>8000);assert.equal(new Set(movies.map(m=>m.id)).size,movies.length);
  for(const mode of ['story','creative']){
    assert.equal(recs[mode].length,movies.length);
    recs[mode].forEach((rows,source)=>{
      assert.ok(rows.length<=12);let previous=Infinity;
      assert.equal(new Set(rows.map(r=>r[0])).size,rows.length);
      for(const [target,score,terms]of rows){
        assert.ok(Number.isInteger(target)&&target>=0&&target<movies.length);assert.notEqual(target,source);
        assert.ok(score>0&&score<=1.00001);assert.ok(score<=previous);previous=score;
        if(mode==='story')assert.ok(terms.length>0);
      }
    });
  }
});
test('search handles exact titles, people, accents and unknown input',()=>{
  assert.equal(movies[search(movies,' Inception ')[0]].title,'Inception');
  assert.ok(search(movies,'christopher nolan').some(i=>movies[i].director==='Christopher Nolan'));
  assert.ok(search(movies,'leonardo dicaprio').some(i=>movies[i].cast.includes('Leonardo DiCaprio')));
  assert.equal(search(movies,'zzzzthisdoesnotexist').length,0);assert.equal(search(movies,'').length,0);
  assert.equal(search([{title:'Amélie',director:'',cast:[],votes:1}],'amelie')[0],0);
});
test('creative explanations match actual shared metadata',()=>{
  for(let i=0;i<movies.length;i+=23)for(const [j]of recs.creative[i])for(const label of explanations(movies[i],movies[j],'creative')){
    if(label.startsWith('Director: '))assert.equal(movies[i].director,movies[j].director);
    else if(label.startsWith('Cast: '))assert.ok(movies[i].cast.includes(label.slice(6))&&movies[j].cast.includes(label.slice(6)));
    else assert.ok((movies[i].keywords.includes(label)&&movies[j].keywords.includes(label))||(movies[i].genres.includes(label)&&movies[j].genres.includes(label)));
  }
});
test('the algorithms produce different recommendation rankings',()=>{
  const index=movies.findIndex(m=>m.title==='Inception');assert.ok(index>=0);
  assert.notDeepEqual(Array.from(recs.story[index],r=>r[0]),Array.from(recs.creative[index],r=>r[0]));
});
