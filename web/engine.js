(function(root){
  'use strict';
  const normalize = value => value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  function search(movies, query, limit = 8) {
    const q = normalize(query);
    if (!q) return [];
    return movies.map((m,index)=> {
      const title=normalize(m.title);
      const score=title===q ? 4 : title.startsWith(q) ? 3 : title.includes(q) ? 2 : normalize([m.director,...m.cast].join(' ')).includes(q) ? 1 : 0;
      return {index,score,votes:m.votes};
    }).filter(x=>x.score).sort((a,b)=>b.score-a.score || b.votes-a.votes || a.index-b.index).slice(0,limit).map(x=>x.index);
  }
  function explanations(source,target,mode,terms=[]) {
    if(mode==='story') return terms.map(t=>'“'+t+'”');
    const labels=[];
    if(source.director && source.director===target.director) labels.push('Director: '+target.director);
    source.cast.filter(c=>target.cast.includes(c)).forEach(c=>labels.push('Cast: '+c));
    source.keywords.filter(k=>target.keywords.includes(k)).slice(0,2).forEach(k=>labels.push(k));
    source.genres.filter(g=>target.genres.includes(g)).forEach(g=>labels.push(g));
    return labels.slice(0,4);
  }
  const api={normalize,search,explanations};
  if(typeof module!=='undefined')module.exports=api;else root.FilmEngine=api;
})(typeof window==='undefined'?globalThis:window);
