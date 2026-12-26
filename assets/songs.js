(function(){
"use strict";
var notes=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
var flats=["C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"];
var pitchIndex={C:0,"C#":1,Db:1,D:2,"D#":3,Eb:3,E:4,F:5,"F#":6,Gb:6,G:7,"G#":8,Ab:8,A:9,"A#":10,Bb:10,B:11};
function transposeChord(chord,steps){
  var preferFlats=/(^|\/)\w*b/.test(chord);
  return chord.replace(/(^|\/)([A-G])([#b]?)/g,function(match,prefix,letter,accidental){
    var index=pitchIndex[letter+accidental];
    if(typeof index!=="number")return match;
    var next=((index+steps)%12+12)%12;
    return prefix+(preferFlats?flats:notes)[next];
  });
}
function getSong(button){
  var content=button.closest(".post-content");
  return content&&content.querySelector(".song");
}
document.addEventListener("click",function(event){
  var button=event.target.closest(".song-tools button");
  if(!button)return;
  var tools=button.closest(".song-tools");
  var song=getSong(button);
  if(!song)return;
  if(button.hasAttribute("data-font")){
    var current=Number(song.dataset.fontSize||16);
    var next=Math.max(12,Math.min(30,current+(Number(button.getAttribute("data-font"))||0)*2));
    song.dataset.fontSize=String(next);
    song.style.setProperty("--song-font-size",next+"px");
    return;
  }
  if(button.hasAttribute("data-transpose")){
    var offset=Number(song.dataset.transpose||0)+(Number(button.getAttribute("data-transpose"))||0);
    song.dataset.transpose=String(offset);
    song.querySelectorAll(".pair b").forEach(function(node){
      if(!node.hasAttribute("data-original-chord"))node.setAttribute("data-original-chord",node.textContent.trim());
      var original=node.getAttribute("data-original-chord");
      node.textContent=original?transposeChord(original,offset):" ";
    });
    var output=tools.querySelector(".song-key");
    if(output)output.textContent=offset===0?"Original":(offset>0?"+":"")+offset+" semitom"+(Math.abs(offset)===1?"":"s");
    return;
  }
  if(button.classList.contains("lyrics-toggle")){
    var active=song.classList.toggle("lyrics-only");
    button.setAttribute("aria-pressed",String(active));
    button.textContent=active?"Mostrar cifras":"Somente letra";
  }
});
})();