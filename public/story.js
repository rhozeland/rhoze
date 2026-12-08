(function(){
var film=document.querySelector('.story-film-play');
if(film)film.addEventListener('click',function(){
 var src=film.getAttribute('data-embed');if(!src)return;
 var fr=document.createElement('iframe');fr.src=src;fr.title='The Rhozeland documentary';fr.setAttribute('allow','accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');fr.setAttribute('allowfullscreen','');
 film.replaceWith(fr);
});

var slugs=['true-north-transparency-true-north-transparency','2025-2026-development-toronto-palapa-tours','hacking-the-tower-indolestic','united-mma-sponsorship-bk-whiskey','welcome-to-toronto-academy-of-emc-toronto-emc','angry-mortgage-podcast-indolestic-marv','who-runs-the-world-runner-s-club','photoshoot-young-teelo-2','songwriting-camp-documentary-global-masterminds','privilege-jevy','sefra-cozal','saint-flair-west-ooak'];
var track=document.querySelector('.story-work-track');
if(track) fetch('/home-projects.json').then(function(r){if(!r.ok)throw Error();return r.json();}).then(function(entries){
 var set=document.createElement('div');set.className='story-work-set';
 slugs.forEach(function(slug){var p=entries.find(function(p){return p.href==='/project/'+slug;});if(!p||(window.rzIsHiddenPublic&&window.rzIsHiddenPublic(p)))return;var a=document.createElement('a');a.href=p.href;var img=document.createElement('img');img.src=p.image;img.alt=p.title+' — '+p.artist;img.loading='lazy';var span=document.createElement('span');span.textContent=p.title;var small=document.createElement('small');small.textContent=p.tag+' · '+p.artist;span.appendChild(small);a.append(img,span);set.appendChild(a);});
 track.replaceChildren(set);var clone=set.cloneNode(true);clone.setAttribute('aria-hidden','true');clone.querySelectorAll('a').forEach(function(a){a.tabIndex=-1;});track.appendChild(clone);
}).catch(function(){track.remove();});
})();
