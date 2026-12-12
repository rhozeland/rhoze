(function(){
var film=document.querySelector('.story-film-play');
if(film)film.addEventListener('click',function(){
 var src=film.getAttribute('data-embed');if(!src)return;
 var fr=document.createElement('iframe');fr.src=src;fr.title='The Rhozeland documentary';fr.setAttribute('allow','accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');fr.setAttribute('allowfullscreen','');
 film.replaceWith(fr);
});

// Story strip: Indoléstic, Toronto EMC, Angry Mortgage and Young $teelo stay in the /work archive only.
var slugs=['true-north-transparency-true-north-transparency','2025-2026-development-toronto-palapa-tours','lucky-charm-carina','united-mma-sponsorship-bk-whiskey','just-call-me-ess-b','mansa-musa-monee-fingaz','who-runs-the-world-runner-s-club','holy-water-cozal','songwriting-camp-documentary-global-masterminds','privilege-jevy','sefra-cozal','saint-flair-west-ooak'];
var skip=/indol[eé]stic|toronto[- ]emc|academy of emc|angry[- ]mortgage|teelo/i;
var track=document.querySelector('.story-work-track');
if(track) fetch('/home-projects.json').then(function(r){if(!r.ok)throw Error();return r.json();}).then(function(entries){
 var set=document.createElement('div');set.className='story-work-set';
 slugs.forEach(function(slug){var p=entries.find(function(p){return p.href==='/project/'+slug;});if(!p||skip.test([p.title,p.artist,p.href].join(' '))||(window.rzIsArchiveOnly&&window.rzIsArchiveOnly(p)))return;var a=document.createElement('a');a.href=p.href;var img=document.createElement('img');img.src=p.image;img.alt=p.title+' — '+p.artist;img.loading='lazy';var span=document.createElement('span');span.textContent=p.title;var small=document.createElement('small');small.textContent=p.tag+' · '+p.artist;span.appendChild(small);a.append(img,span);set.appendChild(a);});
 track.replaceChildren(set);var clone=set.cloneNode(true);clone.setAttribute('aria-hidden','true');clone.querySelectorAll('a').forEach(function(a){a.tabIndex=-1;});track.appendChild(clone);
}).catch(function(){track.remove();});

// Recent client work: names only, from the same list the home page uses.
var recent=document.querySelector('[data-recent-work]');
if(recent) fetch('/case-studies.json').then(function(r){if(!r.ok)throw Error();return r.json();}).then(function(d){
 var names=(d.recentClientWork||[]).map(function(t){return String(t).split(' (')[0];}).filter(function(t){return t&&!skip.test(t);});
 if(!names.length)throw Error();
 names.forEach(function(t){var li=document.createElement('li');li.textContent=t;recent.appendChild(li);});
}).catch(function(){var sec=recent.closest('section');if(sec)sec.remove();});
})();
