(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const $ = id => document.getElementById(id);
  const overlay = $('overlay');
  let state = 'ready', score = 0, coins = 0, best = Number(localStorage.getItem('endelessRunnerBest') || 0);
  let speed = 330, elapsed = 0, spawnTimer = 0, coinTimer = 0, lastTime = 0, muted = false;
  let obstacles = [], pickups = [], particles = [], stars = [];
  let audioCtx = null;
  const groundY = 445;
  const player = {x:155,y:groundY-66,w:43,h:66,vy:0,grounded:true,slide:0,run:0};
  $('best').textContent = best;

  for(let i=0;i<75;i++) stars.push({x:Math.random()*W,y:Math.random()*300,r:Math.random()*1.8+.3,a:Math.random()*.6+.2});
  function beep(freq=500,duration=.08,type='sine'){
    if(muted)return;
    try{audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(.07,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration)}catch(e){}
  }
  function reset(){
    score=0;coins=0;speed=330;elapsed=0;spawnTimer=.8;coinTimer=1.5;obstacles=[];pickups=[];particles=[];
    Object.assign(player,{y:groundY-66,vy:0,grounded:true,slide:0,run:0});
    updateHud();
  }
  function start(){reset();state='playing';overlay.classList.add('hidden');lastTime=performance.now();requestAnimationFrame(loop)}
  function endGame(){
    state='over';beep(130,.35,'sawtooth');
    if(score>best){best=score;localStorage.setItem('endelessRunnerBest',best);$('best').textContent=best}
    $('eyebrow').textContent='ЗАБЕГ ОКОНЧЕН';
    $('panelTitle').innerHTML='ЭТО БЫЛО<br><span>МОЩНО!</span>';
    $('panelText').innerHTML=`Твой счёт: <b>${score.toString().padStart(5,'0')}</b> · Монеты: <b>${coins}</b><br>Рекорд: <b>${best}</b>. Попробуешь ещё раз?`;
    $('startBtn').innerHTML='ИГРАТЬ СНОВА <span>↻</span>';overlay.classList.remove('hidden');
  }
  function updateHud(){
    $('score').textContent=String(score).padStart(5,'0');$('coins').textContent=coins;$('speed').textContent=(speed/330).toFixed(1)+'x';
  }
  function jump(){
    if(state!=='playing')return;
    if(player.grounded && player.slide<=0){player.vy=-690;player.grounded=false;beep(420,.09)}
  }
  function slide(){
    if(state!=='playing'||!player.grounded)return;
    player.slide=.55;beep(260,.06);
  }
  function input(e){
    if(['Space','ArrowUp','KeyW','ArrowDown','KeyS'].includes(e.code))e.preventDefault();
    if(e.code==='Space'||e.code==='ArrowUp'||e.code==='KeyW')jump();
    if(e.code==='ArrowDown'||e.code==='KeyS')slide();
    if((e.code==='Enter'||e.code==='Space')&&state!=='playing')start();
  }
  window.addEventListener('keydown',input);
  $('startBtn').addEventListener('click',start);
  $('jumpBtn').addEventListener('pointerdown',e=>{e.preventDefault();jump()});
  $('slideBtn').addEventListener('pointerdown',e=>{e.preventDefault();slide()});
  $('soundBtn').addEventListener('click',()=>{muted=!muted;$('soundBtn').textContent=muted?'♫̸':'♫';$('soundBtn').setAttribute('aria-label',muted?'Звук выключен':'Звук включён')});

  function addObstacle(){
    const type=Math.random()<.55?'crate':'beam';
    obstacles.push(type==='crate'?{type,x:W+30,y:groundY-48,w:48,h:48}:{type,x:W+30,y:groundY-92,w:76,h:25});
  }
  function addCoins(){
    const count=4+Math.floor(Math.random()*3),startX=W+30,baseY=groundY-115-Math.random()*70;
    for(let i=0;i<count;i++)pickups.push({x:startX+i*34,y:baseY-Math.sin(i/(count-1)*Math.PI)*25,r:10,t:Math.random()*6});
  }
  function burst(x,y,color,n=10){
    for(let i=0;i<n;i++)particles.push({x,y,vx:(Math.random()-.5)*240,vy:(Math.random()-.7)*220,life:.5+Math.random()*.4,color});
  }
  function update(dt){
    elapsed+=dt;score=Math.floor(elapsed*10)+coins*25;speed=Math.min(660,330+elapsed*7);
    player.run+=dt*speed/35;player.slide=Math.max(0,player.slide-dt);
    player.vy+=1750*dt;player.y+=player.vy*dt;
    if(player.y+player.h>=groundY){player.y=groundY-player.h;player.vy=0;player.grounded=true}
    spawnTimer-=dt;if(spawnTimer<=0){addObstacle();spawnTimer=Math.max(.72,1.5-Math.random()*.35-elapsed*.006)}
    coinTimer-=dt;if(coinTimer<=0){addCoins();coinTimer=2.4+Math.random()*1.5}
    const ph=player.slide>0?35:player.h,py=player.slide>0?groundY-35:player.y;
    for(const o of obstacles)o.x-=speed*dt;
    for(const c of pickups)c.x-=speed*dt;
    obstacles=obstacles.filter(o=>o.x+o.w>0);pickups=pickups.filter(c=>c.x+c.r>0);
    for(const o of obstacles){
      const hit=player.x+player.w-8>o.x+5&&player.x+8<o.x+o.w-5&&py+ph-5>o.y+4&&py+5<o.y+o.h;
      if(hit){burst(player.x+20,player.y+30,'#ff4fa3',18);endGame();return}
    }
    pickups=pickups.filter(c=>{
      const dx=(player.x+player.w/2)-c.x,dy=(py+ph/2)-c.y;
      if(Math.hypot(dx,dy)<c.r+27){coins++;beep(780,.07,'triangle');burst(c.x,c.y,'#ffd65b',5);return false}return true;
    });
    particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=450*dt;p.life-=dt});
    particles=particles.filter(p=>p.life>0);
    updateHud();
  }
  function rounded(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
  function drawBackground(){
    const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#111a3a');sky.addColorStop(.65,'#1c2850');sky.addColorStop(1,'#10182e');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    stars.forEach(s=>{ctx.globalAlpha=s.a*(.7+.3*Math.sin(elapsed*2+s.x));ctx.fillStyle='#c9faff';ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);ctx.fill()});ctx.globalAlpha=1;
    // distant neon skyline
    for(let i=0;i<13;i++){const x=i*90-((elapsed*22)%90),h=65+(i*37%90);ctx.fillStyle='#182447';ctx.fillRect(x,groundY-h,64,h);ctx.fillStyle='#4de8f4';for(let wy=groundY-h+15;wy<groundY-10;wy+=19)for(let wx=x+12;wx<x+55;wx+=20){ctx.globalAlpha=.18;ctx.fillRect(wx,wy,5,7)}ctx.globalAlpha=1}
    ctx.fillStyle='#0b1228';ctx.fillRect(0,groundY,W,H-groundY);
    ctx.strokeStyle='#4de8f4';ctx.globalAlpha=.45;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,groundY);ctx.lineTo(W,groundY);ctx.stroke();ctx.globalAlpha=1;
    ctx.strokeStyle='#263a64';ctx.lineWidth=1;
    for(let i=0;i<18;i++){let x=(i*80-(elapsed*speed*.8)%80);ctx.beginPath();ctx.moveTo(x,groundY);ctx.lineTo(x-35,H);ctx.stroke()}
    for(let i=0;i<5;i++){let y=groundY+18+i*22;ctx.globalAlpha=.15;ctx.fillStyle='#4de8f4';ctx.fillRect(0,y,W,1)}ctx.globalAlpha=1;
  }
  function drawPlayer(){
    const sliding=player.slide>0,x=player.x,y=sliding?groundY-36:player.y;
    ctx.save();ctx.translate(x+player.w/2,y+player.h/2);if(sliding)ctx.rotate(-.12);
    // shadow
    ctx.globalAlpha=.25;ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(0,player.h/2+4,30,7,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
    // legs / running animation
    const swing=Math.sin(player.run)*10;
    ctx.strokeStyle='#18223f';ctx.lineWidth=10;ctx.lineCap='round';
    if(!sliding){ctx.beginPath();ctx.moveTo(-8,16);ctx.lineTo(-12+swing,31);ctx.moveTo(8,16);ctx.lineTo(10-swing,31);ctx.stroke();
      ctx.strokeStyle='#4de8f4';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-12+swing,31);ctx.lineTo(-19+swing,32);ctx.moveTo(10-swing,31);ctx.lineTo(17-swing,32);ctx.stroke();}
    // body
    rounded(-17,-10,34,34,11,'#4de8f4');rounded(-13,-7,26,28,8,'#2c9fc7');
    // head
    ctx.fillStyle='#ffd5bd';ctx.beginPath();ctx.arc(0,-23,16,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#17223f';ctx.beginPath();ctx.arc(0,-29,17,Math.PI,Math.PI*2);ctx.lineTo(15,-24);ctx.quadraticCurveTo(2,-33,-15,-20);ctx.fill();
    ctx.fillStyle='#10172e';ctx.beginPath();ctx.arc(6,-23,2.2,0,Math.PI*2);ctx.fill();
    // scarf
    ctx.strokeStyle='#ff4fa3';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(-8,-8);ctx.quadraticCurveTo(-23,-4,-28,4+Math.sin(player.run)*3);ctx.stroke();
    ctx.restore();
  }
  function drawObstacle(o){
    if(o.type==='crate'){rounded(o.x,o.y,o.w,o.h,7,'#ff4f91');rounded(o.x+6,o.y+6,o.w-12,o.h-12,4,'#b82f75');ctx.strokeStyle='#ffb3d4';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(o.x+12,o.y+12);ctx.lineTo(o.x+o.w-12,o.y+o.h-12);ctx.moveTo(o.x+o.w-12,o.y+12);ctx.lineTo(o.x+12,o.y+o.h-12);ctx.stroke()}
    else{rounded(o.x,o.y,o.w,o.h,7,'#ffcf5b');rounded(o.x+5,o.y+5,o.w-10,o.h-10,4,'#9d6b35');ctx.fillStyle='#fff0ad';ctx.fillRect(o.x+12,o.y+7,8,4);ctx.fillRect(o.x+o.w-20,o.y+7,8,4)}
  }
  function draw(){
    drawBackground();
    pickups.forEach(c=>{c.t+=.08;ctx.save();ctx.translate(c.x,c.y+Math.sin(c.t)*4);ctx.shadowColor='#ffd65b';ctx.shadowBlur=18;ctx.fillStyle='#ffd65b';ctx.beginPath();ctx.arc(0,0,c.r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#fff2ae';ctx.beginPath();ctx.arc(-3,-3,3,0,Math.PI*2);ctx.fill();ctx.restore()});
    obstacles.forEach(drawObstacle);drawPlayer();
    particles.forEach(p=>{ctx.globalAlpha=Math.max(0,p.life);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,4,4)});ctx.globalAlpha=1;
    if(state==='ready'){ctx.fillStyle='#ffffff08';ctx.fillRect(0,0,W,H)}
  }
  function loop(now){
    if(state!=='playing')return;const dt=Math.min((now-lastTime)/1000,.033);lastTime=now;update(dt);draw();if(state==='playing')requestAnimationFrame(loop);
  }
  function idle(){draw();requestAnimationFrame(idle)}
  draw();idle();
})();