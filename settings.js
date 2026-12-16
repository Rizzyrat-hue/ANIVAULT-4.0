const STORAGE_KEY="anime-vault-v3";
if(localStorage.getItem("anime-theme")==="light"){
 document.body.classList.add("light");
 updateThemeIcon();
}
document.getElementById("themeBtn").addEventListener("click",()=>{
 document.body.classList.toggle("light");
 localStorage.setItem("anime-theme",
  document.body.classList.contains("light")?"light":"dark");
 updateThemeIcon();
});
document.getElementById("exportBtn").addEventListener("click",()=>{
 const data=localStorage.getItem(STORAGE_KEY)||"[]";
 const url=URL.createObjectURL(new Blob([data],{type:"application/json"}));
 const a=document.createElement("a");
 a.href=url;a.download="anime-vault-backup.json";a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
});
document.getElementById("importFile").addEventListener("change",e=>{
 const file=e.target.files[0];
 if(!file)return;
 const reader=new FileReader();
 reader.onload=()=>{
  try{
   const d=JSON.parse(reader.result);
   if(!Array.isArray(d))throw new Error("bad");
   localStorage.setItem(STORAGE_KEY,JSON.stringify(d));
   showPopup("Backup imported.");
  }catch{showPopup("Invalid backup file.");}
 };
 reader.readAsText(file);
 e.target.value="";
});
document.getElementById("clearBtn").addEventListener("click",async()=>{
 if(await showConfirm("Delete every anime in your vault? This can't be undone.")){
  localStorage.setItem(STORAGE_KEY,"[]");
  showPopup("Vault cleared.");
 }
});
