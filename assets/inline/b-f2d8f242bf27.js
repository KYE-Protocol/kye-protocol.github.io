(function(){
  var sect=document.getElementById('coverage');
  if(!sect)return;
  var chips=sect.querySelectorAll('[data-status-filter]');
  function apply(filter){
    var rows=sect.querySelectorAll('.rc-row');
    for(var i=0;i<rows.length;i++){
      rows[i].hidden=!(filter==='all'||rows[i].getAttribute('data-status')===filter);
    }
    var cards=sect.querySelectorAll('.rc-fw');
    for(var j=0;j<cards.length;j++){
      cards[j].hidden=cards[j].querySelectorAll('.rc-row:not([hidden])').length===0;
    }
    var cats=sect.querySelectorAll('.rc-cat');
    for(var k=0;k<cats.length;k++){
      cats[k].hidden=cats[k].querySelectorAll('.rc-fw:not([hidden])').length===0;
    }
  }
  for(var c=0;c<chips.length;c++){
    chips[c].addEventListener('click',function(ev){
      var f=ev.currentTarget.getAttribute('data-status-filter');
      for(var x=0;x<chips.length;x++){
        chips[x].setAttribute('aria-pressed',chips[x]===ev.currentTarget?'true':'false');
      }
      apply(f);
    });
  }
})();
