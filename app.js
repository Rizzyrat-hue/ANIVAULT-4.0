/* ANIME VAULT 3.0 - full rewrite (needs common.js loaded first) */
const STORAGE_KEY="anime-vault-v3",ANILIST_URL="https://graphql.anilist.co";
let anime=JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]");
let activeFilter="all",draggedId=null,currentModalAnime=null;
const $=id=>document.getElementById(id);

/* ---------- CORE ---------- */
function save(){localStorage.setItem(STORAGE_KEY,JSON.stringify(anime));updateStats();renderAchievements();}
function createId(){return crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);}

/* ---------- THEME ---------- */
function initializeTheme(){
 if(localStorage.getItem("anime-theme")==="light")document.body.classList.add("light");
 updateThemeIcon();
}
function toggleTheme(){
 document.body.classList.toggle("light");
 localStorage.setItem("anime-theme",document.body.classList.contains("light")?"light":"dark");
 updateThemeIcon();
}

/* ---------- STATS + ACHIEVEMENTS ---------- */
function updateStats(){
 $("totalAnime").textContent=anime.length;
 $("avgRating").textContent=anime.length?(anime.reduce((s,a)=>s+(a.rating||0),0)/anime.length).toFixed(1):"0";
 $("favoriteCount").textContent=anime.filter(a=>a.favorite).length;
 $("episodeCount").textContent=anime.reduce((s,a)=>s+(a.totalEpisodes||0),0);
}
function getAchievements(){
 const out=[],favs=anime.filter(a=>a.favorite).length;
 if(anime.length>=1)out.push("🎉 First Anime");
 if(anime.length>=10)out.push("🔥 10 Anime");
 if(anime.length>=50)out.push("⚔️ 50 Anime");
 if(favs>=10)out.push("❤️ Collector");
 if(anime.filter(a=>a.tier==="S").length>=5)out.push("🏆 Tier Master");
 return out;
}
function renderAchievements(){
 const c=$("achievements");if(!c)return;
 c.innerHTML="";
 getAchievements().forEach(t=>{const d=document.createElement("div");d.className="achievement";d.textContent=t;c.appendChild(d);});
}

/* ---------- RANDOM ---------- */
function pickRandomAnime(){
 const plan=anime.filter(a=>a.status==="plan");
 if(!plan.length){showPopup("No anime in Planning.");return;}
 showPopup(`Try watching:\n\n${plan[Math.floor(Math.random()*plan.length)].title}`);
}

/* ---------- FILTERING ---------- */
function getFilteredAnime(){
 const q=$("search").value.toLowerCase(),st=$("filterStatus").value;
 return anime.filter(i=>{
  if(!i.title.toLowerCase().includes(q))return false;
  if(st!=="all"&&i.status!==st)return false;
  if(activeFilter==="all")return true;
  if(activeFilter==="favorites")return i.favorite;
  return i.status===activeFilter;
 });
}

/* ---------- CARDS + RENDER ---------- */
function createCard(item){
 const card=document.createElement("div");
 card.className="card";card.draggable=true;card.dataset.id=item.id;
 const progress=item.totalEpisodes?Math.min(100,(item.episodesWatched/item.totalEpisodes)*100):0;
 card.innerHTML=`
  <img class="cover" alt="" src="${escapeHTML(item.image||"https://placehold.co/300x450?text=Anime")}">
  <div class="card-content">
   <div class="anime-title">${item.favorite?"❤️ ":""}${escapeHTML(item.title)}</div>
   <div>⭐ ${item.rating||0}</div>
   <div>${(item.genres||[]).map(g=>`<span class="genre">${escapeHTML(g)}</span>`).join("")}</div>
   <div class="progress"><div class="progress-fill" style="width:${progress}%"></div></div>
  </div>`;
 card.addEventListener("dragstart",()=>{draggedId=item.id;});
 card.addEventListener("click",()=>openAnimeModal(item.id));
 return card;
}
function clearContainers(){
 ["favorites","plan","watched","unfinished","S","A","B","C","D"].forEach(id=>{const e=$(id);if(e)e.innerHTML="";});
}
function render(){
 clearContainers();
 getFilteredAnime().forEach(item=>{
  $(item.status)?.appendChild(createCard(item));
  $(item.tier)?.appendChild(createCard(item));
  if(item.favorite)$("favorites")?.appendChild(createCard(item));
 });
 updateStats();renderAnalytics();renderSeasonBadge();
}

/* ---------- ANILIST ---------- */
async function searchAniList(text){
 const query=`query($search:String){Media(search:$search,type:ANIME){
  id title{romaji english native} description episodes status seasonYear genres averageScore bannerImage
  coverImage{large extraLarge} studios{nodes{name}}}}`;
 try{
  const r=await fetch(ANILIST_URL,{method:"POST",
   headers:{"Content-Type":"application/json",Accept:"application/json"},
   body:JSON.stringify({query,variables:{search:text}})});
  const data=await r.json();
  return data.data?.Media||null;
 }catch(e){console.error(e);showPopup("AniList search failed.");return null;}
}
function cleanDescription(html){
 if(!html)return "";
 const t=document.createElement("div");t.innerHTML=html;
 return t.textContent||t.innerText||"";
}
function getPreferredTitle(m){return m.title.english||m.title.romaji||m.title.native||"Unknown Anime";}
function getStudio(m){return m.studios?.nodes?.[0]?.name||"Unknown";}

function renderSearchResult(media){
 const c=$("searchResults");if(!c)return;
 c.innerHTML="";
 const r=document.createElement("div");r.className="search-result";
 r.innerHTML=`
  <img alt="" src="${escapeHTML(media.coverImage.large)}">
  <div class="search-content">
   <h3>${escapeHTML(getPreferredTitle(media))}</h3>
   <p>⭐ ${media.averageScore||"N/A"}</p>
   <p>📺 ${media.episodes||"Unknown"} Episodes</p>
   <p>🏢 ${escapeHTML(getStudio(media))}</p>
   <div>${(media.genres||[]).map(g=>`<span class="genre">${escapeHTML(g)}</span>`).join("")}</div>
   <p>${escapeHTML(cleanDescription(media.description).slice(0,300))}</p>
   <button class="add-btn">➕ Add To Vault</button>
  </div>`;
 r.querySelector(".add-btn").addEventListener("click",()=>addAniListAnime(media));
 c.appendChild(r);
}
function addAniListAnime(media){
 if(anime.some(a=>a.anilistId===media.id)){showPopup("Already in your vault.");return;}
 const a={
  id:createId(),title:getPreferredTitle(media),image:media.coverImage.large,
  bannerImage:media.bannerImage,description:cleanDescription(media.description),
  genres:media.genres||[],episodesWatched:0,totalEpisodes:media.episodes||0,
  rating:media.averageScore?Math.round(media.averageScore/10):8,
  rewatches:0,notes:"",favorite:false,tier:"A",status:"plan",
  anilistId:media.id,studio:getStudio(media),seasonYear:media.seasonYear
 };
 anime.push(a);save();render();
 showPopup(`${a.title}\nadded to your vault`);
}
async function handleAniListSearch(){
 const text=$("animeSearch").value.trim();
 if(!text)return;
 $("searchResults").innerHTML=`<div class="loading">Searching AniList...</div>`;
 const media=await searchAniList(text);
 if(!media){$("searchResults").innerHTML=`<div class="loading">No results found</div>`;return;}
 renderSearchResult(media);
}

/* ---------- MODAL ---------- */
function openModal(){$("animeModal").classList.remove("hidden");document.body.style.overflow="hidden";}
function closeModal(){$("animeModal").classList.add("hidden");document.body.style.overflow="auto";}
const findAnime=id=>anime.find(a=>a.id===id);

function toggleFavorite(id){const i=findAnime(id);if(!i)return;i.favorite=!i.favorite;save();render();openAnimeModal(id);}
async function deleteAnime(id){
 const i=findAnime(id);if(!i)return;
 if(!await showConfirm(`Delete "${i.title}"?`))return;
 anime=anime.filter(a=>a.id!==id);
 closeModal();save();render();
}
function saveNotes(id){
 const i=findAnime(id);if(!i)return;
 i.notes=$("modalNotes").value.trim();save();showPopup("Notes saved.");
}
function updateRating(id){
 const i=findAnime(id),v=parseInt($("modalRating").value);
 if(!i||isNaN(v))return;
 i.rating=Math.max(1,Math.min(10,v));save();render();showPopup("Rating saved.");
}
function updateProgress(id){
 const i=findAnime(id),v=parseInt($("modalProgress").value);
 if(!i||isNaN(v))return;
 i.episodesWatched=Math.max(0,Math.min(i.totalEpisodes||Infinity,v));save();render();showPopup("Progress saved.");
}
function updateStatus(id,status){const i=findAnime(id);if(!i)return;i.status=status;save();render();openAnimeModal(id);}
function updateTier(id,tier){const i=findAnime(id);if(!i)return;i.tier=tier;save();render();openAnimeModal(id);}

function openAnimeModal(id){
 const item=findAnime(id);if(!item)return;
 currentModalAnime=id;
 const progress=item.totalEpisodes?Math.round(item.episodesWatched/item.totalEpisodes*100):0;
 const btn=(fn,label)=>`<button onclick="${fn}">${label}</button>`;
 $("modalBody").innerHTML=`
  <div>
   ${item.bannerImage?`<img class="modal-banner" alt="" src="${escapeHTML(item.bannerImage)}">`:""}
   <img class="modal-cover" alt="" src="${escapeHTML(item.image||"")}">
   <h2>${escapeHTML(item.title)}</h2>
   <div>⭐ Personal: ${item.rating}/10</div>
   <div>🎬 Studio: ${escapeHTML(item.studio||"Unknown")}</div>
   <div>📺 Episodes: ${item.totalEpisodes||"Unknown"}</div>
   <div>📈 Progress: ${progress}%</div>
   <div>${(item.genres||[]).map(g=>`<span class="genre">${escapeHTML(g)}</span>`).join("")}</div>
   <p class="modal-description">${escapeHTML(item.description)||"No description."}</p>
   <hr>
   <h3>Personal Rating</h3>
   <input id="modalRating" type="number" min="1" max="10" value="${item.rating}">
   ${btn(`updateRating('${item.id}')`,"Save Rating")}
   <h3>Episode Progress</h3>
   <input id="modalProgress" type="number" min="0" ${item.totalEpisodes?`max="${item.totalEpisodes}"`:""} value="${item.episodesWatched}">
   ${btn(`updateProgress('${item.id}')`,"Save Progress")}
   <h3>Status</h3>
   <div class="modal-actions">
    ${btn(`updateStatus('${item.id}','plan')`,"📺 Plan")}
    ${btn(`updateStatus('${item.id}','watched')`,"✅ Watched")}
    ${btn(`updateStatus('${item.id}','unfinished')`,"⏸️ Unfinished")}
   </div>
   <h3>Tier</h3>
   <div class="modal-actions">${["S","A","B","C","D"].map(t=>btn(`updateTier('${item.id}','${t}')`,t)).join("")}</div>
   <h3>Notes</h3>
   <textarea id="modalNotes" rows="5">${escapeHTML(item.notes)}</textarea>
   ${btn(`saveNotes('${item.id}')`,"Save Notes")}
   <hr>
   <div class="modal-actions">
    ${btn(`toggleFavorite('${item.id}')`,item.favorite?"💔 Remove Favorite":"❤️ Favorite")}
    ${btn(`deleteAnime('${item.id}')`,"🗑 Delete")}
   </div>
  </div>`;
 openModal();
}

/* ---------- EXPORT / IMPORT ---------- */
function exportVault(){
 const url=URL.createObjectURL(new Blob([JSON.stringify(anime,null,2)],{type:"application/json"}));
 const a=document.createElement("a");a.href=url;a.download="anime-vault-backup.json";a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function importVault(file){
 const reader=new FileReader();
 reader.onload=e=>{
  try{
   const d=JSON.parse(e.target.result);
   if(!Array.isArray(d))throw new Error("bad");
   anime=d.filter(x=>x&&x.title).map(x=>({...x,id:x.id||createId(),status:x.status||"plan",tier:x.tier||"A"}));
   save();render();showPopup("Backup imported.");
  }catch{showPopup("Invalid backup file.");}
 };
 reader.readAsText(file);
}

/* ---------- DRAG AND DROP (desktop) ---------- */
function setupDragAndDrop(){
 const zones=[["plan","status"],["watched","status"],["unfinished","status"],
  ["S","tier"],["A","tier"],["B","tier"],["C","tier"],["D","tier"]];
 zones.forEach(([id,field])=>{
  const z=$(id);if(!z)return;
  z.addEventListener("dragover",e=>{e.preventDefault();z.classList.add("drop-hover");});
  z.addEventListener("dragleave",()=>z.classList.remove("drop-hover"));
  z.addEventListener("drop",e=>{
   e.preventDefault();z.classList.remove("drop-hover");
   const item=findAnime(draggedId);if(!item)return;
   item[field]=id;save();render();
  });
 });
 document.addEventListener("dragstart",e=>e.target.closest?.(".card")?.classList.add("dragging"));
 document.addEventListener("dragend",e=>e.target.closest?.(".card")?.classList.remove("dragging"));
}

/* ---------- NAV + FAB ---------- */
function initializeMobileNav(){
 const go=sel=>document.querySelector(sel)?.scrollIntoView({behavior:"smooth"});
 document.querySelectorAll(".mobile-nav button").forEach(b=>b.addEventListener("click",()=>{
  switch(b.dataset.tab){
   case "home":window.scrollTo({top:0,behavior:"smooth"});break;
   case "favorites":go("#favorites");break;
   case "tiers":go(".tier-container");break;
   case "stats":go(".stats");break;
   case "settings":window.location.href="settings.html";break;
  }
 }));
}
function initializeFab(){
 $("fabButton")?.addEventListener("click",()=>{
  const box=$("animeSearch");
  box.scrollIntoView({behavior:"smooth",block:"center"});
  box.focus({preventScroll:true});
 });
}

/* ---------- ANALYTICS ---------- */
function calculateHoursWatched(){
 return Math.round(anime.reduce((m,i)=>m+(i.episodesWatched||i.totalEpisodes||0)*24,0)/60);
}
function getCompletionRate(){
 return anime.length?Math.round(anime.filter(a=>a.status==="watched").length/anime.length*100):0;
}
function topGenre(list){
 const c={};
 list.forEach(i=>(i.genres||[]).forEach(g=>c[g]=(c[g]||0)+1));
 return Object.entries(c).sort((a,b)=>b[1]-a[1])[0]?.[0]||"None";
}
const getTopGenre=()=>topGenre(anime);
const getFavoriteGenre=()=>topGenre(anime.filter(a=>a.favorite));
function getGenreAverages(){
 const d={};
 anime.forEach(i=>(i.genres||[]).forEach(g=>{d[g]=d[g]||{t:0,n:0};d[g].t+=i.rating||0;d[g].n++;}));
 return Object.entries(d).map(([genre,o])=>({genre,average:(o.t/o.n).toFixed(1)})).sort((a,b)=>b.average-a.average);
}
function getBestAnime(){
 return anime.length?anime.slice().sort((a,b)=>(b.rating||0)-(a.rating||0))[0]:null;
}
function renderAnalytics(){
 let p=$("analyticsPanel");
 if(!p){p=document.createElement("section");p.id="analyticsPanel";p.className="panel";document.body.appendChild(p);}
 const best=getBestAnime(),box=(h,v)=>`<div class="achievement"><h3>${h}</h3><div>${v}</div></div>`;
 p.innerHTML=`
  <h2>📊 Vault Insights</h2>
  <div class="analytics-grid">
   ${box("⏱ Hours Watched",calculateHoursWatched()+" hrs")}
   ${box("✅ Completion",getCompletionRate()+"%")}
   ${box("🎬 Top Genre",escapeHTML(getTopGenre()))}
   ${box("❤️ Favorite Genre",escapeHTML(getFavoriteGenre()))}
   ${box("🏆 Best Anime",best?escapeHTML(best.title):"None")}
  </div>
  <h3>Genre Ratings</h3>
  <div>${getGenreAverages().map(g=>`<div>${escapeHTML(g.genre)} ⭐ ${g.average}</div>`).join("")}</div>`;
}
function getCurrentSeason(){
 const m=new Date().getMonth();
 return m<=2?"Winter":m<=5?"Spring":m<=8?"Summer":"Fall";
}
function renderSeasonBadge(){
 let b=$("seasonBadge");
 if(!b){b=document.createElement("div");b.id="seasonBadge";b.className="panel";document.querySelector(".hero")?.after(b);}
 b.innerHTML=`🌸 Current Anime Season: <strong>${getCurrentSeason()}</strong>`;
}

/* ---------- STARTUP ---------- */
$("themeBtn")?.addEventListener("click",toggleTheme);
$("randomAnimeBtn")?.addEventListener("click",pickRandomAnime);
$("searchAniListBtn")?.addEventListener("click",handleAniListSearch);
$("animeSearch")?.addEventListener("keydown",e=>{if(e.key==="Enter")handleAniListSearch();});
$("search")?.addEventListener("input",render);
$("filterStatus")?.addEventListener("change",render);
$("exportBtn")?.addEventListener("click",exportVault);
$("importFile")?.addEventListener("change",e=>{
 const f=e.target.files[0];if(!f)return;
 importVault(f);e.target.value="";
});
$("closeModalBtn")?.addEventListener("click",closeModal);
$("animeModal")?.addEventListener("click",e=>{if(e.target===$("animeModal"))closeModal();});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal();});
document.querySelectorAll(".filter-pill").forEach(b=>b.addEventListener("click",()=>{
 document.querySelectorAll(".filter-pill").forEach(x=>x.classList.remove("active"));
 b.classList.add("active");activeFilter=b.dataset.filter;render();
}));

initializeTheme();
setupDragAndDrop();
initializeMobileNav();
initializeFab();
renderAchievements();
render();
