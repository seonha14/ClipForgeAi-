/* Apply saved language/theme before first paint (no flash of wrong language). */
(function(){
  var lang="en",theme="light";
  try{lang=localStorage.getItem("uploadin-lang")||"en";theme=localStorage.getItem("uploadin-theme")||"light";}catch(e){}
  document.documentElement.lang=(lang==="id"?"id":"en");
  document.documentElement.setAttribute("data-theme",theme==="dark"?"dark":"light");
  document.documentElement.classList.add("i18n-pending");
  /* Safety: never stay hidden if landing.js fails to load. */
  setTimeout(function(){document.documentElement.classList.remove("i18n-pending");},1500);
})();
