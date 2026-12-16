/* Shared helpers: themed popups, HTML escaping, theme icon */
function escapeHTML(s){
 return String(s ?? "").replace(/[&<>"']/g,
  c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function showPopup(message, withCancel=false){
 return new Promise(resolve=>{
  const o=document.createElement("div");
  o.className="modal popup-overlay";
  o.innerHTML=`<div class="modal-content popup-box">
   <p>${escapeHTML(message).replace(/\n/g,"<br>")}</p>
   <div class="modal-actions">
    ${withCancel?'<button class="popup-cancel">Cancel</button>':''}
    <button class="popup-ok">OK</button>
   </div></div>`;
  const done=v=>{o.remove();resolve(v);};
  o.querySelector(".popup-ok").onclick=()=>done(true);
  o.querySelector(".popup-cancel")?.addEventListener("click",()=>done(false));
  o.addEventListener("click",e=>{if(e.target===o)done(false);});
  document.body.appendChild(o);
 });
}
const showConfirm=msg=>showPopup(msg,true);
function updateThemeIcon(){
 const b=document.getElementById("themeBtn");
 if(b) b.textContent=document.body.classList.contains("light")?"☀️":"🌙";
}
