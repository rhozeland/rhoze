(function(){
var film=document.querySelector('.story-film-play');
if(film)film.addEventListener('click',function(){
 var src=film.getAttribute('data-embed');if(!src)return;
 var fr=document.createElement('iframe');fr.src=src;fr.title='The Rhozeland documentary';fr.setAttribute('allow','accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');fr.setAttribute('allowfullscreen','');
 film.replaceWith(fr);
});

// Story proof tiles and the moving strip use flagship projects only (case-studies.json). Toronto EMC,
// Angry Mortgage and Young $teelo stay in the /work archive only.
var skip=/indol[eé]stic|toronto[- ]emc|academy of emc|angry[- ]mortgage|teelo|toronto[- ]wholesale/i;
var track=document.querySelector('.story-work-track'), tiles=document.querySelector('[data-flagship-tiles]');
function flagship(d){return ((d&&d.caseStudies)||[]).filter(function(c){
 // Palapa's photo is banned on this page. The text-only client chip stays.
 if(!c||!c.slug||!c.title||!c.cover)return false;
 if(/palapa/i.test([c.slug,c.title,c.client,c.cover].join(' ')))return false;
 return !skip.test([c.title,c.client,c.slug].join(' '))&&!(window.rzIsArchiveOnly&&window.rzIsArchiveOnly(c));
});}
function card(c,cls){var a=document.createElement('a');a.href='/project/'+encodeURIComponent(c.slug);a.setAttribute('data-rz-vt','');if(cls)a.className=cls;var img=document.createElement('img');img.src=c.cover;img.alt=c.title+' by '+c.client;img.loading='eager';img.decoding='sync';if(c.slug==='jsal-rising-phoenix')img.style.objectPosition='38% 15%';var span=document.createElement('span');span.textContent=c.title;var small=document.createElement('small');small.textContent=c.client+(c.released?' · '+c.released:'');span.appendChild(small);a.append(img,span);return a;}
if(track||tiles) fetch('/case-studies.json').then(function(r){if(!r.ok)throw Error();return r.json();}).then(function(d){
 var list=flagship(d);if(!list.length)throw Error();
 if(tiles){list.slice(0,4).forEach(function(c){tiles.appendChild(card(c,'story-tile'));});if(window.rzFxScan)window.rzFxScan();}
 if(track){var set=document.createElement('div');set.className='story-work-set';list.forEach(function(c){set.appendChild(card(c));});
  track.replaceChildren(set);var clone=set.cloneNode(true);clone.setAttribute('aria-hidden','true');clone.querySelectorAll('a').forEach(function(a){a.tabIndex=-1;});track.appendChild(clone);}
}).catch(function(){if(track)track.remove();if(tiles)tiles.remove();});

// Recent client work: names only, from the same list the home page uses.
var recent=document.querySelector('[data-recent-work]');
if(recent) fetch('/case-studies.json').then(function(r){if(!r.ok)throw Error();return r.json();}).then(function(d){
 var names=(d.recentClientWork||[]).map(function(t){return String(t).split(' (')[0];}).filter(function(t){return t&&!skip.test(t);});
 if(!names.length)throw Error();
 names.forEach(function(t){var li=document.createElement('li');li.textContent=t;recent.appendChild(li);});
}).catch(function(){var sec=recent.closest('section');if(sec)sec.remove();});
})();
