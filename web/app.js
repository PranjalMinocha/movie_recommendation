'use strict';
const $=id=>document.getElementById(id);
if(!window.MOVIES || !window.FilmEngine){
  $('status').textContent='The film catalog could not load. Refresh the page to try again.';
  $('search').disabled=true; $('surprise').disabled=true;
}else{
  const movies=window.MOVIES, shardCache=new Map();
  const {search,explanations}=window.FilmEngine;
  let mode='creative', selected=0, currentRows=null, requestNumber=0;
  const popular=movies.map((m,i)=>i).filter(i=>movies[i].votes>=500 && movies[i].rating>=6.5);
  const colors=['#c1b69b','#8b9a95','#c89574','#9a9aaf','#c8ab71','#9ba985'];
  const node=(tag,className,text)=>{const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el;};
  function artwork(movie,large=false){
    const el=node('div','artwork'+(large?' large':''));
    el.style.setProperty('--poster',colors[movie.id%colors.length]);
    el.append(node('span','art-genre',movie.genres.slice(0,2).join(' / ')||'CINEMA'),node('span','art-title',movie.title),node('span','art-year',movie.year||'—'));
    el.setAttribute('aria-hidden','true');return el;
  }
  async function choose(index,updateUrl=true){
    const request=++requestNumber;
    selected=index; $('search').value=''; closeSearch();
    $('genre').value='';
    if(updateUrl){const url=new URL(location.href);url.searchParams.set('film',movies[index].id);history.replaceState(null,'',url);}
    currentRows=null;renderSelected();render();
    $('retry').hidden=true;$('status').textContent='Finding connections for '+movies[index].title+'…';
    const shard=Math.floor(index/100);
    try {
      if(!shardCache.has(shard)) {
        const pending=fetch('recommendations/'+shard+'.json',{signal:AbortSignal.timeout(10000)})
          .then(response=>{if(!response.ok)throw new Error('Unavailable');return response.json();});
        shardCache.set(shard,pending);
        pending.catch(()=>shardCache.delete(shard));
      }
      const payload=await shardCache.get(shard);
      if(request!==requestNumber)return;
      currentRows={story:payload.story[index%100],creative:payload.creative[index%100]};
      render();$('status').textContent='Showing connections for '+movies[index].title+'.';
    } catch {
      if(request!==requestNumber)return;
      $('status').textContent='Connections could not load. Your film catalog is still available; retry or pick another film.';
      $('retry').hidden=false;
    }
  }
  function renderSelected(){
    const m=movies[selected],root=$('selected');root.replaceChildren();
    const details=node('div','selected-details');
    details.append(node('p','eyebrow','YOU’RE STARTING WITH'),node('h2','',m.title),node('p','film-meta',[m.year,...m.genres].filter(Boolean).join(' · ')),node('p','overview',m.overview||'No plot description is available for this film.'));
    const credits=node('div','credits');
    if(m.director)credits.append(node('p','', 'DIRECTED BY  /  '+m.director));
    if(m.cast.length)credits.append(node('p','', 'STARRING  /  '+m.cast.join(', ')));
    details.append(credits);
    if(m.tagline)details.append(node('p','tagline','“'+m.tagline+'”'));
    root.append(artwork(m,true),details);
  }
  function render(){
    $('story').setAttribute('aria-pressed',mode==='story');$('creative').setAttribute('aria-pressed',mode==='creative');
    $('mode-description').textContent=mode==='story'?'Connected by plot language. Shared words and phrases explain each match.':'Connected by filmmakers, cast, genres and themes. The director carries extra weight.';
    const genre=$('genre').value;
    const rows=(currentRows?.[mode]||[]).filter(r=>!genre||movies[r[0]].genres.includes(genre));
    $('result-count').textContent=rows.length+' CONNECTION'+(rows.length===1?'':'S');
    $('recommendations').replaceChildren();$('empty').hidden=!currentRows||rows.length>0;
    rows.forEach(([index,score,terms],rank)=>{
      const m=movies[index],card=node('article','card');
      const art=artwork(m);art.append(node('span','card-number',String(rank+1).padStart(2,'0')));
      const content=node('div','card-content'),heading=node('h3');
      const button=node('button','film-button',m.title);button.onclick=()=>{choose(index);$('selected').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});};
      heading.append(button);content.append(node('p','card-meta',[m.year,m.genres[0]].filter(Boolean).join(' · ')),heading,node('p','card-overview',m.overview||'Plot unavailable.'));
      const why=node('div','why');why.append(node('span','why-heading',mode==='story'?'SHARED LANGUAGE':'THE CONNECTION'));
      const labels=explanations(movies[selected],m,mode,terms);
      const tags=node('div','tags');
      (labels.length?labels:['Related feature combinations']).forEach(label=>tags.append(node('span','tag',label)));
      why.append(tags);content.append(why);
      const bottom=node('div','card-bottom'),explore=node('button','explore','Explore this film ↗');
      explore.onclick=button.onclick;explore.setAttribute('aria-label','Explore '+m.title);
      bottom.append(node('span','similarity','Similarity '+score.toFixed(3)),explore);button.setAttribute('title','Find connections for '+m.title);content.append(bottom);
      card.append(art,content);$('recommendations').append(card);
    });
  }
  function closeSearch(){ $('search-results').hidden=true;$('search').setAttribute('aria-expanded','false'); }
  function renderSearch(){
    const q=$('search').value, indices=search(movies,q);
    const list=$('search-results');list.replaceChildren();
    if(!q.trim()){closeSearch();return;}
    list.hidden=false;$('search').setAttribute('aria-expanded','true');
    if(!indices.length)list.append(node('p','no-search','No films found in this historical catalog. Try an older title or a cast member.'));
    indices.forEach(i=>{const m=movies[i],b=node('button','search-option');b.append(node('strong','',m.title),node('span','',[m.year,m.director].filter(Boolean).join(' · ')));b.onclick=()=>choose(i);list.append(b);});
  }
  $('search').addEventListener('input',renderSearch);
  $('search').addEventListener('keydown',event=>{
    const buttons=[...$('search-results').querySelectorAll('button')];
    if(event.key==='Escape')closeSearch();
    else if(event.key==='ArrowDown'&&buttons.length){event.preventDefault();buttons[0].focus();}
    else if(event.key==='Enter'&&buttons.length){event.preventDefault();buttons[0].click();}
  });
  $('search-results').addEventListener('keydown',event=>{
    const buttons=[...$('search-results').querySelectorAll('button')],i=buttons.indexOf(document.activeElement);
    if(event.key==='ArrowDown'){event.preventDefault();buttons[(i+1)%buttons.length]?.focus();}
    if(event.key==='ArrowUp'){event.preventDefault();if(i<=0)$('search').focus();else buttons[i-1].focus();}
    if(event.key==='Escape'){closeSearch();$('search').focus();}
  });
  document.addEventListener('click',event=>{if(!event.target.closest('.search-block'))closeSearch();});
  document.addEventListener('keydown',event=>{if(event.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)&&!$('info').open){event.preventDefault();$('search').focus();}});
  $('surprise').onclick=()=>{const options=popular.filter(i=>i!==selected);choose(options[Math.floor(Math.random()*options.length)]);};
  $('retry').onclick=()=>choose(selected);
  $('story').onclick=()=>{mode='story';render();};$('creative').onclick=()=>{mode='creative';render();};$('genre').onchange=render;
  const genres=[...new Set(movies.flatMap(m=>m.genres))].sort();genres.forEach(g=>{const option=node('option','',g);option.value=g;$('genre').append(option);});
  $('about').onclick=$('method').onclick=()=>$('info').showModal();$('close-info').onclick=()=>$('info').close();
  $('catalog-count').textContent=movies.length.toLocaleString();
  const id=new URLSearchParams(location.search).get('film');
  const initial=id?movies.findIndex(m=>String(m.id)===id):-1;
  choose(initial>=0?initial:Math.max(0,movies.findIndex(m=>m.title==='Inception')),false);
}
