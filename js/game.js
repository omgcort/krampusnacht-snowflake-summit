(() => {
'use strict';
if(typeof Phaser==='undefined'){const b=document.getElementById('start');if(b){b.textContent='GAME ENGINE DID NOT LOAD';b.disabled=true;}const c=document.querySelector('.copy');if(c)c.textContent='The game engine could not be downloaded. Check your internet connection and reload this page.';throw new Error('Phaser 3.90 could not be loaded from the CDN.');}
const W=1280,H=720,WORLD=9200,GROUND_Y=584;
const MAX_HEARTS=9; // Nine visible hearts; each registered hit removes one heart.
const gameState={started:false,score:0,lives:MAX_HEARTS,coins:0,gifts:0,totalGifts:24,bombs:3,upgrade:null,upgradeUntil:0,character:'CORT',bossDefeated:false,combo:0,bestCombo:0,comboUntil:0,hitsTaken:0,finalBonusesAwarded:false,retriesUsed:0};
const ROSTER=[
 {name:'FIONA',portrait:'hero-fiona.jpg',tint:0xffffff,speed:270,weapon:'UK-themed Royal Teapot Blaster',role:'Quick & Agile',detail:'Fast, light shots with a brisk burst'},
 {name:'CORT',portrait:'hero-cort.jpg',tint:0xffffff,speed:255,weapon:'Candy Cane Launcher',role:'All-rounder',detail:'Rapid snowballs with steady range'},
 {name:'DANIEL',portrait:'hero-daniel.jpg',tint:0xffffff,speed:238,weapon:'Drumfire Snow Cannon',role:'Heavy Hitter',detail:'Slower, powerful snow volleys'},
 {name:'KATE',portrait:'hero-kate.jpg',tint:0xffffff,speed:260,weapon:'Frostbow',role:'Horned Wild Card',detail:'Precision snow arrows with piercing range'},
 {name:'RACHAEL',portrait:'hero-rachael.jpg',tint:0xffffff,speed:252,weapon:'Canadian Maple Leaf Winter Wand',role:'Rapid Fire',detail:'Quick, continuous maple-magic snow streams'},
 {name:'JENNIFER',portrait:'hero-jennifer.jpg',tint:0xffffff,speed:248,weapon:'Winter Lantern Focus Beam',role:'Precision Shot',detail:'Tight, accurate shots with a chill effect'}
];
// Cort is the default because this QA candidate currently contains Cort's complete playable rig. Fiona remains first in the approved roster artwork.
let selectedHero=ROSTER[0]; // Fiona is first and initially highlighted in the approved menu artwork.
const config={type:Phaser.AUTO,parent:'game',width:W,height:H,backgroundColor:'#10182d',pixelArt:true,roundPixels:true,physics:{default:'arcade',arcade:{gravity:{y:1250},debug:false}},scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},scene:{preload,create,update}};
const game=new Phaser.Game(config);
let sceneRef;
const DEBUG_MODE=new URLSearchParams(location.search).has('debug');
let debugPanel=null,debugFrame=0,lastInput='none',snowballsFired=0,enemyHits=0;
let audioContext=null,soundEnabled=true,musicTimer=null,musicMode='menu',musicStep=0,audioLast={};
function unlockAudio(){
 if(!soundEnabled)return;
 const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;
 if(!audioContext)audioContext=new Ctx();
 if(audioContext.state==='suspended')audioContext.resume();
 if(!musicTimer){
  // The menu gets a brighter, bouncy holiday motif. The existing warm, slower
  // melody is retained for gameplay and the victory screen.
  // Hero-select theme: upbeat winter carousel with a bouncy melody, warm bass
  // pulse and occasional bell accents. The slower original victory theme below
  // is intentionally left unchanged.
  const menuNotes=[659.25,783.99,987.77,783.99,739.99,880,1108.73,880,659.25,783.99,987.77,1174.66,1318.51,1174.66,987.77,880];
  const menuBass=[110,110,130.81,130.81,98,98,110,130.81];
  const mainNotes=[523.25,659.25,783.99,659.25,587.33,698.46,880,698.46,523.25,659.25,783.99,1046.5];
  musicTimer=setInterval(()=>{
   if(!soundEnabled||!audioContext||audioContext.state!=='running')return;
   const now=audioContext.currentTime;
   if(musicMode==='menu'){
    const step=musicStep++%menuNotes.length,f=menuNotes[step];
    tone(f,.135,'sawtooth',.018,now,.004,.075);
    if(step%2===0)tone(f*2,.075,'square',.006,now,.003,.045);
    tone(menuBass[(step>>1)%menuBass.length],.145,'triangle',.026,now,.004,.09);
    if(step%4===0)tone(65.41,.075,'sine',.018,now,.002,.055);
    if(step%8===7)tone(f*1.5,.11,'sine',.009,now,.006,.07);
   }else{
    const f=mainNotes[musicStep++%mainNotes.length];
    tone(f,.34,'sine',.018,now,0,.22);
    if(musicStep%4===0)tone(f/2,.52,'triangle',.010,now,.02,.34);
   }
  },musicMode==='menu'?160:520);
 }
}
function setMusicMode(mode){musicMode=mode;musicStep=0;if(musicTimer){clearInterval(musicTimer);musicTimer=null;}unlockAudio();}
function tone(freq,duration,wave='sine',volume=.04,when=null,attack=.008,release=.12){
 if(!soundEnabled)return;try{unlockAudio();if(!audioContext)return;const t=when??audioContext.currentTime,o=audioContext.createOscillator(),g=audioContext.createGain();o.type=wave;o.frequency.setValueAtTime(Math.max(35,freq),t);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+duration+release);o.connect(g);g.connect(audioContext.destination);o.start(t);o.stop(t+duration+release+.03);}catch(e){}
}
function noiseBurst(duration=.12,volume=.025,filterFreq=1800){
 if(!soundEnabled)return;try{unlockAudio();if(!audioContext)return;const n=Math.max(1,Math.floor(audioContext.sampleRate*duration)),buf=audioContext.createBuffer(1,n,audioContext.sampleRate),data=buf.getChannelData(0);for(let i=0;i<n;i++)data[i]=(Math.random()*2-1)*(1-i/n);const src=audioContext.createBufferSource(),filter=audioContext.createBiquadFilter(),g=audioContext.createGain();src.buffer=buf;filter.type='lowpass';filter.frequency.value=filterFreq;g.gain.setValueAtTime(volume,audioContext.currentTime);g.gain.exponentialRampToValueAtTime(.0001,audioContext.currentTime+duration);src.connect(filter);filter.connect(g);g.connect(audioContext.destination);src.start();src.stop(audioContext.currentTime+duration);}catch(e){}
}
function playSfx(name){
 if(!soundEnabled)return;const now=performance.now(),gaps={fire:155,hit:105,enemyDown:145},gap=gaps[name]||0;if(gap&&now-(audioLast[name]||0)<gap)return;audioLast[name]=now;
 const seq={start:[[523,.12,'triangle',.045],[659,.14,'triangle',.045],[784,.22,'sine',.05]],jump:[[420,.09,'square',.025],[620,.13,'triangle',.028]],fire:[[620,.055,'triangle',.010],[420,.075,'sine',.007]],hit:[[180,.08,'sawtooth',.03],[110,.1,'triangle',.022]],enemyDown:[[260,.075,'triangle',.017],[390,.095,'sine',.016]],gift:[[660,.10,'sine',.035],[880,.13,'sine',.035],[1175,.2,'sine',.03]],bomb:[[130,.2,'sawtooth',.05],[85,.28,'triangle',.035]],damage:[[145,.18,'sawtooth',.045],[95,.22,'triangle',.035]],pickup:[[740,.12,'sine',.035],[990,.18,'sine',.03]],bossIntro:[[98,.35,'sawtooth',.04],[73,.5,'triangle',.045],[147,.45,'sawtooth',.03]],bossHit:[[115,.1,'sawtooth',.045],[220,.08,'square',.025]],bossDefeat:[[392,.2,'triangle',.04],[523,.2,'triangle',.045],[659,.22,'triangle',.05],[784,.42,'sine',.055]],skyElf:[[880,.08,'sine',.022],[660,.12,'triangle',.018]],victory:[[523,.22,'sine',.04],[659,.22,'sine',.04],[784,.22,'sine',.045],[1046,.5,'sine',.05]]};
 const parts=seq[name]||[];if(!parts.length)return;let t=audioContext?.currentTime||0;parts.forEach((p,i)=>tone(p[0],p[1],p[2],p[3],t+i*.105));if(['bomb','damage','bossIntro','bossHit'].includes(name))noiseBurst(name==='bossIntro'?.42:.12,name==='bossIntro'?.025:.018,name==='bossIntro'?520:1900);
}
window.krampusToggleSound=function(){soundEnabled=!soundEnabled;if(soundEnabled){unlockAudio();playSfx('pickup');}return soundEnabled;};
function preload(){
 this.load.spritesheet('cort','assets/cort-run.png',{frameWidth:320,frameHeight:320});
 this.load.spritesheet('cortCrouch','assets/cort-crouch.png',{frameWidth:443,frameHeight:443});
 this.load.spritesheet('fiona','assets/fiona-sprite.png',{frameWidth:320,frameHeight:320});
 ['daniel','kate','rachael','jennifer'].forEach(name=>{this.load.spritesheet(name,'assets/'+name+'-atlas.png',{frameWidth:384,frameHeight:320});});
 for(let i=1;i<=6;i++)this.load.spritesheet('townfolk'+i,'assets/townfolk-'+i+'.png',{frameWidth:160,frameHeight:200});
 this.load.spritesheet('elf','assets/elf-atlas.png',{frameWidth:440,frameHeight:440});
 this.load.image('backdrop','assets/snowflake-backdrop.jpg');
 this.load.image('stageBackdrop','assets/stage-village.jpg');
 this.load.image('stageBackdropSeamless','assets/stage-village-seamless.jpg');
 this.load.image('christmasVictoryVillage','assets/christmas-victory-village.png');
 this.load.image('snowCrateArt','assets/snow-crate-detailed.png');
 this.load.image('krampusBoss','assets/krampus-boss-art.png');
 this.load.image('krampusDefeated','assets/krampus-defeated-cutout.png');
 ['victory-cort','victory-fiona','victory-daniel','victory-kate','victory-rachael','victory-jennifer'].forEach(key=>this.load.image(key,'assets/'+key+'.png'));
 this.load.image('presentPickupArt','assets/present-pickup-detailed.png');
 this.load.image('stoneGround','assets/ground-stone.png');
}
function create(){
 const startButton=document.getElementById('start');
 startButton.disabled=true;
 startButton.textContent='';
 try{
  // Establish physics, then invoke the standalone setup functions with this
  // scene as their context. These helpers are not Phaser Scene methods.
  this.physics.world.setBounds(0,0,WORLD,H);
  this.cameras.main.setBounds(0,0,WORLD,H);
  this.physics.world.gravity.y=1250;
  makeTextures.call(this);
  buildPlayer.call(this);
  buildBackdrop.call(this);
  buildLevel.call(this);
  buildEnemies.call(this);
  buildBoss.call(this);
  buildPickups.call(this);
  buildHud.call(this);
  buildInput.call(this);
  buildCollisions.call(this);
  this.cameras.main.startFollow(this.player,true,.085,.08);
  this.cameras.main.setDeadzone(420,180);
  this.cameras.main.setZoom(1);
  this.snow=this.add.particles(0,0,'flake',{x:{min:0,max:W},y:-20,lifespan:9000,speedY:{min:40,max:110},speedX:{min:-20,max:20},quantity:1,frequency:75,scale:{start:.7,end:.25},alpha:{start:.8,end:.1}}).setScrollFactor(0).setDepth(90);
  this.events.on('resume',()=>{});
  // Keep Arcade bodies registered in the physics world throughout the menu.
  // Phaser removes disabled bodies from its simulation lists; toggling body.enable
  // back to true alone does not reliably re-register them. Freeze actors with zero
  // velocity instead, then start their movement when the player launches the level.
  if(this.player && this.player.body){this.player.setVelocity(0,0);this.player.body.reset(this.player.x,this.player.y);}
  if(this.enemies) this.enemies.children.iterate(e=>{if(e && e.body){e.setVelocity(0,0);e.setVelocityY(0);}});
  // Publish the scene reference and enable Start only after all required
  // gameplay objects have been successfully created and validated.
  if(!this.player || !this.player.body || !this.playerVisual || !this.centerMsg || !this.cursors || !this.keys){
   throw new Error('Game setup incomplete: player, physics body, HUD, or controls are missing.');
  }
  sceneRef=this;
  if(DEBUG_MODE){
   debugPanel=document.createElement('pre');
   debugPanel.id='krampus-debug';
   debugPanel.style.cssText='position:absolute;z-index:9999;left:10px;bottom:10px;max-width:48%;margin:0;padding:9px 12px;background:rgba(0,0,0,.88);border:1px solid #9fdfff;color:#dff7ff;font:12px/1.45 ui-monospace,monospace;white-space:pre-wrap;pointer-events:none';
   document.getElementById('frame').appendChild(debugPanel);
   debugPanel.textContent='DIAGNOSTICS INITIALIZED\nWaiting for gameplay…';
   window.addEventListener('error',ev=>{debugPanel.textContent+='\nRUNTIME ERROR: '+(ev.message||'unknown');});
   window.addEventListener('unhandledrejection',ev=>{debugPanel.textContent+='\nPROMISE ERROR: '+String(ev.reason||'unknown');});
  }
  // Cort is selected by default, so the approved START GAME artwork must be live on first landing.
  startButton.disabled=false;
  startButton.setAttribute('aria-label','Start game as '+selectedHero.name);
  const status=document.getElementById('menuStatus');
  startButton.textContent='';
  if(status)status.textContent='All six heroes are selectable in this build.';
 }catch(err){
  console.error('Krampusnacht scene initialization failed:',err);
  sceneRef=null;
  startButton.disabled=true;
  startButton.textContent='';
  const status=document.getElementById('menuStatus');
  if(status)status.textContent='GAME SETUP FAILED: '+(err&&err.message?err.message:String(err));
  const copy=document.querySelector('.copy');
  if(copy)copy.textContent='The game could not finish preparing the playable scene: '+(err&&err.message?err.message:String(err))+'. Please send this message to the developer.';
 }
}
function makeTextures(){
 const g=this.make.graphics({x:0,y:0,add:false});
 // Small VFX and pickup sprites only. Environmental art comes from the approved
 // painted village and stone-ground assets; no geometric obstacle placeholders.
 g.fillStyle(0xe9f8ff);g.fillCircle(12,12,10);g.lineStyle(2,0x9fd9f3);g.strokeCircle(12,12,10);g.fillStyle(0xffffff);g.fillCircle(8,8,3);g.generateTexture('snowball',24,24);g.clear();
 // Character-specific weapon projectiles. All remain in the shared shot group
 // so the established enemy and boss damage pipeline is retained.
 g.fillStyle(0xb9e8ff);g.fillCircle(22,22,19);g.lineStyle(4,0x547ba8);g.strokeCircle(22,22,18);g.fillStyle(0xffffff);g.fillCircle(15,14,6);g.generateTexture('drumShot',44,44);g.clear();
 g.fillStyle(0xd9f4ff);g.fillRoundedRect(5,17,34,6,3);g.fillTriangle(52,20,35,5,35,35);g.fillTriangle(5,17,13,20,5,23);g.lineStyle(3,0x6aa6d8);g.strokeTriangle(52,20,35,5,35,35);g.generateTexture('frostArrow',56,40);g.clear();
 g.fillStyle(0x8ce9d7);g.fillCircle(22,22,18);g.lineStyle(3,0x2b9e83);g.strokeCircle(22,22,18);g.fillStyle(0xf4fff0);g.fillCircle(22,22,7);g.fillStyle(0xd94358);g.fillTriangle(22,3,29,16,15,16);g.generateTexture('mapleOrb',44,44);g.clear();
 g.fillStyle(0xffe6a1);g.fillRoundedRect(3,13,56,18,8);g.fillStyle(0xffffff);g.fillRoundedRect(8,17,46,10,5);g.lineStyle(3,0x9ad9ff);g.strokeRoundedRect(3,13,56,18,8);g.generateTexture('lanternBeam',62,44);g.clear();
 g.fillStyle(0xb82d48);g.fillRect(2,7,34,27);g.fillStyle(0xf2d26b);g.fillRect(15,7,7,27);g.fillRect(2,17,34,6);g.lineStyle(4,0xf2d26b);g.strokeCircle(13,5,6);g.strokeCircle(24,5,6);g.generateTexture('gift',38,38);g.clear();
 g.fillStyle(0x1d2f4f);g.fillCircle(20,20,19);g.lineStyle(3,0xffd36a);g.strokeCircle(20,20,17);g.fillStyle(0xe9f8ff);g.fillCircle(20,20,9);g.fillStyle(0x86d7ff);g.fillCircle(16,16,4);g.generateTexture('upgrade',40,40);g.clear();
 g.fillStyle(0xf4fbff);g.fillCircle(4,4,3);g.generateTexture('flake',8,8);g.clear();
 // Fiona's Royal Teapot Blaster projectile: a warm golden tea burst with curling steam.
 g.fillStyle(0x17345d);g.fillRoundedRect(5,13,27,13,5);g.fillStyle(0xd9a94f);g.fillRoundedRect(8,14,20,10,4);g.fillStyle(0xf9e5a0);g.fillEllipse(18,14,22,7);g.lineStyle(3,0xd9a94f);g.strokeCircle(30,18,6);g.lineStyle(2,0xeaf7ff);g.lineBetween(12,9,10,4);g.lineBetween(19,9,20,2);g.lineBetween(25,9,28,4);g.generateTexture('teaBurst',38,32);g.clear();
 // Snow-topped wooden platform/crate tile, built from crisp pixel-like blocks.
 g.fillStyle(0x5b3026);g.fillRect(0,12,160,76);g.fillStyle(0x8a4b31);g.fillRect(7,18,146,62);g.lineStyle(7,0x3a211f);g.strokeRect(4,15,152,70);g.lineStyle(9,0xc28a4b);g.lineBetween(14,23,146,75);g.lineBetween(146,23,14,75);g.fillStyle(0xeaf5ff);g.fillRect(0,0,160,18);g.fillStyle(0xb8d8f2);g.fillRect(0,12,160,6);g.generateTexture('snowCrate',160,90);g.clear();
 // Distinct rescue collectible: a small red-and-gold wrapped present, not the throwable bomb.
 g.fillStyle(0x9f2039);g.fillRoundedRect(2,9,42,34,4);g.fillStyle(0xf2cf68);g.fillRect(19,9,8,34);g.fillRect(2,23,42,7);g.lineStyle(5,0xf2cf68);g.strokeEllipse(16,7,17,12);g.strokeEllipse(30,7,17,12);g.fillStyle(0xffe8a2);g.fillCircle(23,27,3);g.generateTexture('presentPickup',46,46);g.clear();
 // North Star: a distinct pre-boss full-health pickup.
 g.fillStyle(0x1d3154);g.fillCircle(32,32,29);g.lineStyle(4,0xffd66e);g.strokeCircle(32,32,27);
 g.fillStyle(0xffe89a);g.beginPath();g.moveTo(32,3);g.lineTo(39,23);g.lineTo(60,32);g.lineTo(39,40);g.lineTo(32,61);g.lineTo(24,40);g.lineTo(4,32);g.lineTo(24,23);g.closePath();g.fillPath();
 g.fillStyle(0xffffff);g.fillCircle(32,32,5);g.generateTexture('northStar',64,64);g.clear();
 // Krampus uses the dedicated high-detail pixel-art asset loaded in preload.
}
function buildBackdrop(){
 // A mirrored panorama makes the repeat boundary visually continuous.
 // The doubled source is wider than the full parallax travel, so the camera
 // never exposes the outer repeat seam during this level.
 this.bg=this.add.tileSprite(0,0,W,H,'stageBackdropSeamless').setOrigin(0,0).setScrollFactor(0).setDepth(-30);
 this.bg.setTileScale(H/941,H/941);
}
function buildLevel(){
 this.platforms=this.physics.add.staticGroup();
 this.groundVisuals=[];
 // A single continuous stone-and-ice floor prevents fall-through and snagging.
 const vis=this.add.tileSprite(0,GROUND_Y,WORLD+900,136,'stoneGround')
   .setOrigin(0,0).setTileScale(.5,.72).setDepth(5);
 this.groundVisuals.push(vis);
 const body=this.add.rectangle((WORLD+900)/2,GROUND_Y+68,WORLD+900,136,0x000000,0);
 this.platforms.add(body);
 body.body.setSize(WORLD+900,136);
 body.body.updateFromGameObject();
 // Raised snow-covered crate platforms create a real jump-and-land route.
 // Each is a solid Arcade body with a matching retro wooden visual.
 this.platformCourse=[];
 const ledges=[
  [720,GROUND_Y-112,190],[1320,GROUND_Y-158,170],[2020,GROUND_Y-108,210],
  [2780,GROUND_Y-170,180],[3520,GROUND_Y-118,220],[4310,GROUND_Y-180,180],
  [5120,GROUND_Y-112,190],[5900,GROUND_Y-165,190],[6700,GROUND_Y-112,210],
  [7480,GROUND_Y-172,190],[8120,GROUND_Y-118,210]
 ];
 ledges.forEach(([x,top,w])=>{
   const visual=this.add.image(x,top+45,'snowCrateArt').setDisplaySize(w,90).setDepth(9).setFlipX((this.platformCourse.length%2)===1);
   const platform=this.add.rectangle(x,top+45,w,90,0x000000,0);
   this.platforms.add(platform);platform.body.setSize(w,90);platform.body.updateFromGameObject();
   this.platformCourse.push({visual,platform});
 });
 // Low crate barriers add ground-level traversal decisions between platforms.
 // Ground-level crates are environmental scenery, not hard blockers.
 // Their art remains, but no invisible Arcade body can trap the player against them.
 [[1840,2],[3180,2],[4740,2],[6320,2],[7850,2]].forEach(([x])=>{
   const visual=this.add.image(x,GROUND_Y-37,'snowCrateArt').setDisplaySize(150,88).setDepth(9).setFlipX((this.platformCourse.length%2)===0);
   this.platformCourse.push({visual,platform:null,decorative:true});
 });
 this.physics.world.setBounds(0,0,WORLD,H);
}
function buildPlayer(){
 this.anims.create({key:'cort-run',frames:this.anims.generateFrameNumbers('cort',{start:0,end:7}),frameRate:16,repeat:-1});
 this.anims.create({key:'cort-crawl',frames:[{key:'cortCrouch',frame:2},{key:'cortCrouch',frame:3},{key:'cortCrouch',frame:4},{key:'cortCrouch',frame:5}],frameRate:13,repeat:-1});
 this.anims.create({key:'cort-crouch-fire',frames:[{key:'cortCrouch',frame:1},{key:'cortCrouch',frame:6}],frameRate:7,repeat:-1});
 this.anims.create({key:'fiona-run',frames:this.anims.generateFrameNumbers('fiona',{start:0,end:7}),frameRate:16,repeat:-1});
 this.anims.create({key:'fiona-crawl',frames:this.anims.generateFrameNumbers('fiona',{start:8,end:11}),frameRate:13,repeat:-1});
 this.anims.create({key:'fiona-crouch-fire',frames:[{key:'fiona',frame:8},{key:'fiona',frame:11}],frameRate:7,repeat:-1});
 for(let i=1;i<=6;i++){this.anims.create({key:'townfolk'+i+'-cheer',frames:[{key:'townfolk'+i,frame:0},{key:'townfolk'+i,frame:1},{key:'townfolk'+i,frame:2},{key:'townfolk'+i,frame:3}],frameRate:6,repeat:-1});}
 ['daniel','kate','rachael','jennifer'].forEach(name=>{
  // Shared single-atlas rig, matching Fiona's frame/state architecture.
  // Frames 0-7 are upright/run/attack; frames 8-11 are crouch/crawl.
  this.anims.create({key:name+'-run',frames:this.anims.generateFrameNumbers(name,{start:0,end:7}),frameRate:16,repeat:-1});
  this.anims.create({key:name+'-crawl',frames:[{key:name,frame:8},{key:name,frame:10}],frameRate:13,repeat:-1});
  this.anims.create({key:name+'-fire',frames:[{key:name,frame:4}],frameRate:8,repeat:-1});
  this.anims.create({key:name+'-crouch-fire',frames:[{key:name,frame:8},{key:name,frame:10}],frameRate:7,repeat:-1});
 });
 // Physics and artwork are now independent. The invisible Arcade body never
 // changes texture or animation, preventing animation playback from being reset
 // by collision-body resizing. The visible sprite follows the body each frame.
 this.player=this.physics.add.sprite(180,GROUND_Y-6,'cort',1).setOrigin(.5,1).setDepth(19).setVisible(false);
 this.player.setDisplaySize(214,214);
 this.player.body.setSize(150,220,false);this.player.body.setOffset(85,100);
 this.player.setCollideWorldBounds(true);this.player.setMaxVelocity(340,900);
 this.player.hp=MAX_HEARTS;this.player.groundedUntil=0;this.player.animState='idle';this.player.jumpCount=0;this.player.facing=1;this.player.isCrouched=false;this.player.invulnerable=0;this.player.fireAt=0;this.player.bombAt=0;
 this.playerVisual=this.add.sprite(180,GROUND_Y-6,'cort',1).setOrigin(.5,1).setDisplaySize(214,214).setDepth(20);
 this.playerVisual.anims.stop();this.playerVisual.setFrame(1);
}
function buildEnemies(){
 this.anims.create({key:'elf-idle',frames:[{key:'elf',frame:0}],frameRate:1,repeat:0});
 this.anims.create({key:'elf-walk',frames:[{key:'elf',frame:1},{key:'elf',frame:2}],frameRate:8,repeat:-1});
 this.anims.create({key:'elf-charge',frames:[{key:'elf',frame:3}],frameRate:1,repeat:0});
 this.anims.create({key:'elf-throw',frames:[{key:'elf',frame:4}],frameRate:1,repeat:0});
 this.anims.create({key:'elf-hit',frames:[{key:'elf',frame:5}],frameRate:1,repeat:0});
 this.anims.create({key:'elf-knockback',frames:[{key:'elf',frame:6}],frameRate:1,repeat:0});
 this.anims.create({key:'elf-stunned',frames:[{key:'elf',frame:7}],frameRate:1,repeat:0});
 this.enemies=this.physics.add.group({allowGravity:true});
 const baseSpots=[650,900,1150,1320,1550,1800,2050,2300,2550,2780,3000,3250,3520,3750,4000,4260,4500,4750,5000,5250,5500,5740,6000,6250,6480,6750,7000,7220,7450,7700,7960,8200,8460,8640,8850,9000];
 // Three times the original enemy count: each original lane plus two interleaved elves.
 const spots=[300];
 baseSpots.forEach((x,i)=>{
   spots.push(x);
   if(i<baseSpots.length-1){const next=baseSpots[i+1];spots.push(Math.round(x+(next-x)/3),Math.round(x+2*(next-x)/3));}
 });
 spots.push(9200);
 spots.forEach((x,i)=>{
   const e=this.enemies.create(x,GROUND_Y-6,'elf',0).setOrigin(.5,1).setDepth(18);
   e.setDisplaySize(142,142);
   // Cover the visible elf, not just a narrow lower-body strip.
   e.body.setSize(260,410,false);e.body.setOffset(90,20);
   e.setCollideWorldBounds(true);e.hp=i%4===0?4:3;e.maxHp=e.hp;
   e.direction=i%2?-1:1;e.patrolLeft=x-62;e.patrolRight=x+62;
   e.nextShot=Phaser.Math.Between(1500,2500);e.lastShot=0;e.attackUntil=0;
   e.setVelocityX(e.direction*Phaser.Math.Between(34,52));e.setBounce(0);e.alive=true;
   e.play('elf-walk');
 });
 this.nextSkyElfAt=this.time.now+Phaser.Math.Between(6500,9500);
}
function buildBoss(){
 // Krampus is a display-only world object. Damage is handled with explicit
 // world-space hit tests in update(), never with a toggled Arcade body.
 this.boss=this.add.image(WORLD-720,GROUND_Y-8,'krampusBoss').setOrigin(.5,1).setDisplaySize(430,573).setDepth(50).setVisible(false).setAlpha(1);
 this.boss.hp=126;this.boss.maxHp=126;this.boss.activeFight=false;this.boss.nextAttack=0;this.boss.defeated=false;
 this.bossName=this.add.text(W/2,92,'KRAMPUS · THE GIFT THIEF',{fontFamily:'monospace',fontSize:'20px',fontStyle:'bold',color:'#ffdf82',stroke:'#1a1020',strokeThickness:5}).setOrigin(.5).setScrollFactor(0).setDepth(120).setVisible(false);
 this.bossBar=this.add.rectangle(W/2,122,360,13,0x5b1725).setScrollFactor(0).setDepth(120).setVisible(false);
 this.bossBarFill=this.add.rectangle(W/2-178,122,356,9,0xe64a55).setOrigin(0,.5).setScrollFactor(0).setDepth(121).setVisible(false);
}
function buildPickups(){
 this.shots=this.physics.add.group({defaultKey:'snowball',maxSize:120});this.enemyShots=this.physics.add.group({defaultKey:'snowball',maxSize:60});this.bombsGroup=this.physics.add.group({defaultKey:'gift',maxSize:10});this.drops=this.physics.add.group({defaultKey:'upgrade',maxSize:30});this.coinsGroup=this.physics.add.group({defaultKey:'upgrade',maxSize:30});
 this.giftPickups=this.physics.add.group({allowGravity:false,immovable:true});
 const positions=[430,1050,1550,2250,2500,3000,3400,3900,4100,4550,4950,5500,5700,6150,6500,7000,7300,8000,8400,8700,8900,9000,9150,9200-120];
 positions.forEach((x,i)=>{const gift=this.giftPickups.create(x,GROUND_Y-68-(i%3)*34,'presentPickupArt');gift.setDepth(22).setDisplaySize(72,72);gift.body.setAllowGravity(false);gift.setData('collected',false);this.tweens.add({targets:gift,y:gift.y-8,duration:650+(i%3)*100,yoyo:true,repeat:-1,ease:'Sine.InOut'});});
 // The North Star sits in a clear lane immediately before the boss arena.
 // It is intentionally separate from the gift route and restores all hearts.
 this.northStar=this.physics.add.image(7700,GROUND_Y-78,'northStar').setDepth(20).setScale(1.08);
 this.northStar.body.setAllowGravity(false);this.northStar.body.setImmovable(true);
 this.tweens.add({targets:this.northStar, y:this.northStar.y-14, angle:360, duration:1250, yoyo:true, repeat:-1, ease:'Sine.InOut'});
 this.northStarLabel=this.add.text(7700,GROUND_Y-142,'NORTH STAR',{fontFamily:'monospace',fontSize:'17px',fontStyle:'bold',color:'#ffe89a',stroke:'#17203a',strokeThickness:5}).setOrigin(.5).setDepth(21);
 this.tweens.add({targets:this.northStarLabel,y:this.northStarLabel.y-14,duration:1250,yoyo:true,repeat:-1,ease:'Sine.InOut'});
}
function buildHud(){
 const style={fontFamily:'monospace',fontSize:'17px',fontStyle:'bold',color:'#fff5df',stroke:'#10182d',strokeThickness:4};
 this.hud=this.add.container(18,16).setScrollFactor(0).setDepth(100);
 this.hudPanel=this.add.rectangle(0,0,430,104,0x0a1429,.92).setOrigin(0).setStrokeStyle(2,0x8da6cc);this.hud.add(this.hudPanel);
 this.hudName=this.add.text(18,12,'CORT',style);this.hudScore=this.add.text(165,12,'SCORE 000000',style);this.hudHearts=this.add.text(18,45,'♥ '.repeat(MAX_HEARTS).trim(), {...style,fontSize:'18px',color:'#ff7887'});this.hudCoins=this.add.text(270,47,'GIFTS 00/24', {...style,fontSize:'14px'});this.hudUpgrade=this.add.text(18,75,'WEAPON: CANDY CANE', {...style,fontSize:'13px',color:'#ffd36a'});this.hud.add([this.hudName,this.hudScore,this.hudHearts,this.hudCoins,this.hudUpgrade]);
 this.stageText=this.add.text(W-20,20,'SNOWFLAKE SUMMIT  ·  1-1',{...style,fontSize:'16px'}).setOrigin(1,0).setScrollFactor(0).setDepth(100);
 this.helpText=this.add.text(W/2,H-24,'← / → MOVE   ↑ / SPACE JUMP   ↓ CROUCH   J FIRE   K PRESENT',{...style,fontSize:'12px',color:'#e1eafa'}).setOrigin(.5,1).setScrollFactor(0).setDepth(100);
 this.centerMsg=this.add.text(W/2,H*.35,'',{fontFamily:'monospace',fontSize:'30px',fontStyle:'bold',color:'#ffdf82',stroke:'#15203a',strokeThickness:7}).setOrigin(.5).setScrollFactor(0).setDepth(110);
}
function buildInput(){
 this.cursors=this.input.keyboard.createCursorKeys();this.keys=this.input.keyboard.addKeys('A,D,W,S,J,Z,K,X,SPACE');this.input.keyboard.addCapture(['LEFT','RIGHT','UP','DOWN','SPACE']);
 // DOM menu buttons can retain browser focus after Start is clicked. Mirror gameplay
 // keys at window level as a reliable fallback; Phaser's own key objects remain active too.
 this.manualKeys={left:false,right:false,down:false,jump:false,fire:false,bomb:false};
 const map={'ArrowLeft':'left','KeyA':'left','ArrowRight':'right','KeyD':'right','ArrowDown':'down','KeyS':'down','ArrowUp':'jump','KeyW':'jump','Space':'jump','KeyJ':'fire','KeyZ':'fire','KeyK':'bomb','KeyX':'bomb'};
 this._manualKeyDown=e=>{lastInput=e.code+' '+(gameState.started?'game':'menu');if(!gameState.started)return;const k=map[e.code];if(!k)return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code))e.preventDefault();if(k==='jump'){if(!this.manualKeys.jump)this.manualKeys.jumpPressed=true;this.manualKeys.jump=true;}else if(k==='bomb'){if(!this.manualKeys.bomb)this.manualKeys.bombPressed=true;this.manualKeys.bomb=true;}else this.manualKeys[k]=true;};
 this._manualKeyUp=e=>{const k=map[e.code];if(!k)return;if(k==='jump')this.manualKeys.jump=false;else if(k==='bomb')this.manualKeys.bomb=false;else this.manualKeys[k]=false;};
 document.addEventListener('keydown',this._manualKeyDown,{passive:false,capture:true});document.addEventListener('keyup',this._manualKeyUp,true);window.addEventListener('blur',()=>{Object.keys(this.manualKeys).forEach(k=>{this.manualKeys[k]=false;});});

 document.querySelectorAll('#touch button').forEach(btn=>{const action=btn.dataset.key;const set=v=>{this.touch=this.touch||{};if(action==='jump'&&v)this.touch.jumpPressed=true;else if(action==='bomb'&&v)this.touch.bombPressed=true;else this.touch[action]=v;};btn.addEventListener('pointerdown',e=>{e.preventDefault();set(true)});['pointerup','pointercancel','pointerleave'].forEach(ev=>btn.addEventListener(ev,()=>set(false)));});
}
function buildCollisions(){
 this.physics.add.collider(this.player,this.platforms,(player,platform)=>{
   if(player.body.blocked.down||player.body.touching.down){player.groundedUntil=this.time.now+180;}
 },(player,platform)=>{
   // One-way platforms: collide only while descending onto the top surface.
   // Passing the side or underside can never pin the player in place.
   const previousBottom=player.body.prev.y+player.body.height;
   return player.body.velocity.y>=0 && previousBottom<=platform.body.top+16;
 },this);
 this.physics.add.collider(this.enemies,this.platforms);
 this.physics.add.collider(this.drops,this.platforms);
 this.physics.add.collider(this.coinsGroup,this.platforms);
 this.physics.add.overlap(this.shots,this.enemies,hitEnemy,null,this);
 this.physics.add.overlap(this.player,this.drops,collectDrop,null,this);
 this.physics.add.overlap(this.player,this.coinsGroup,collectCoin,null,this);
 this.physics.add.overlap(this.player,this.giftPickups,collectPresent,null,this);
 this.physics.add.overlap(this.player,this.northStar,collectNorthStar,null,this);
 this.physics.add.overlap(this.player,this.enemyShots,hitPlayer,null,this);
 this.physics.add.overlap(this.player,this.enemies,enemyContact,null,this);
 this.physics.add.collider(this.bombsGroup,this.platforms,explodeBomb,null,this);
 this.physics.add.overlap(this.bombsGroup,this.enemies,explodeBomb,null,this);
}
function update(time,delta){
 debugFrame++;
 const p=this.player;
 if(!gameState.started){if(DEBUG_MODE&&debugPanel&&debugFrame%8===0)debugPanel.textContent='UPDATE LOOP: '+debugFrame+'\\nSTATE: MENU\\nPHYSICS PAUSED: '+this.physics.world.isPaused+'\\nCROUCHED: '+!!p?.isCrouched+' BODY BOTTOM: '+(p?.body?.bottom??0).toFixed(1)+'\\nSHOTS: '+snowballsFired+' ENEMY HITS: '+enemyHits+'\\nLAST KEY: '+lastInput;return;}
 if(this.physics.world&&this.physics.world.isPaused)this.physics.world.resume();if(!p||!p.active)return;const dt=Math.min(delta,34);const m=this.manualKeys||{};const left=this.cursors.left.isDown||this.keys.A.isDown||m.left||this.touch?.left;const right=this.cursors.right.isDown||this.keys.D.isDown||m.right||this.touch?.right;const down=this.cursors.down.isDown||this.keys.S.isDown||m.down||this.touch?.down;const jump=Phaser.Input.Keyboard.JustDown(this.cursors.up)||Phaser.Input.Keyboard.JustDown(this.keys.W)||Phaser.Input.Keyboard.JustDown(this.keys.SPACE)||!!m.jumpPressed||!!this.touch?.jumpPressed;if(m)m.jumpPressed=false;if(this.touch)this.touch.jumpPressed=false;
 // Combine Arcade's contact flags with a narrow floor-proximity check. The
 // latter prevents a one-frame contact-flag dropout from toggling a held crouch
 // on/off and swapping the standing/crouch atlases repeatedly.
 const floorProximity=p.body.bottom>=GROUND_Y-10&&p.body.bottom<=GROUND_Y+3&&p.body.velocity.y>=0;
 const grounded=p.body.blocked.down||p.body.touching.down||p.body.onFloor()||floorProximity||time<(p.groundedUntil||0);
 if(grounded && p.body.velocity.y>=0){p.jumpCount=0;p.lastSafeX=p.x;}
 // Crouch is a visual/gameplay stance only. Keep the physics body unchanged
 // at all times: resizing Arcade bodies during collision resolution was causing
 // intermittent ground-contact loss, stance flicker, and movement lockups.
 const nextCrouch=!!down;
 if(nextCrouch!==p.isCrouched){
   p.isCrouched=nextCrouch;
   if(!p.isCrouched && p.body.velocity.y>=0 && grounded){
     p.jumpCount=0;
   }
 }
 const targetSpeed=p.isCrouched?175:selectedHero.speed;
 const horizontal=(right?1:0)-(left?1:0);
 const accel=horizontal===0?2700:(p.isCrouched?1900:2300);
 p.setAccelerationX(0);
 p.setMaxVelocity(targetSpeed,900);
 const maxStep=accel*(dt/1000);
 const velocityDelta=horizontal*targetSpeed-p.body.velocity.x;
 p.setVelocityX(p.body.velocity.x+Math.max(-maxStep,Math.min(maxStep,velocityDelta)));
 if(horizontal<0)p.facing=-1;else if(horizontal>0)p.facing=1;
 if(jump&&!p.isCrouched&&p.jumpCount<2){
   playSfx('jump');p.jumpCount+=1;
   p.setVelocityY(p.jumpCount===1?-590:-520);
 }
 const v=this.playerVisual;
 v.setPosition(p.x,p.y).setFlipX(p.facing<0);
 const firingNow=this.keys.J.isDown||this.keys.Z.isDown||m.fire||this.fireHeld||this.touch?.fire;
 // Choose animation from the intended movement state, not instantaneous velocity.
 // This keeps feet cycling while the player is pushing against an obstacle and
 // prevents brief collision/velocity dips from freezing the run or crawl frames.
 const isFiona=selectedHero.name==='FIONA';
 const isCort=selectedHero.name==='CORT';
 const isNewHero=['DANIEL','KATE','RACHAEL','JENNIFER'].includes(selectedHero.name);
 const heroKey=selectedHero.name.toLowerCase();
 // Every hero uses the same feet-anchored position as Cort and Fiona.
 v.setPosition(p.x,p.y);
 let desiredState='idle', desiredAnim=null;
 let desiredTexture=isNewHero?heroKey:(isFiona?'fiona':'cort');
 if(!grounded){desiredState='air';}
 else if(p.isCrouched){
  if(isNewHero){
   if(firingNow){desiredState='crouch-fire';desiredAnim=heroKey+'-crouch-fire';}
   else if(horizontal!==0){desiredState='crawl';desiredAnim=heroKey+'-crawl';}
   else {desiredState='crouch-idle';}
  }else {desiredTexture=isFiona?'fiona':'cortCrouch';if(firingNow){desiredState='crouch-fire';desiredAnim=isFiona?'fiona-crouch-fire':'cort-crouch-fire';}else if(horizontal!==0){desiredState='crawl';desiredAnim=isFiona?'fiona-crawl':'cort-crawl';}else desiredState='crouch-idle';}
 }else if(firingNow&&horizontal===0){desiredState='fire-idle';if(isNewHero)desiredAnim=heroKey+'-fire';}
 else if(horizontal!==0){desiredState='run';desiredAnim=isNewHero?heroKey+'-run':(isFiona?'fiona-run':'cort-run');}
 if(v.texture.key!==desiredTexture){
  v.anims.stop();v.setTexture(desiredTexture).setOrigin(.5,1).setDisplaySize(isNewHero?256:214,214);
  if(isNewHero)v.setFrame(0);else v.setFrame(isFiona?(desiredState==='crouch-idle'?8:0):(desiredTexture==='cortCrouch'?0:1));
 }
 if(desiredState==='air'){
  if(v.anims.isPlaying)v.anims.stop();
  v.setFrame(isNewHero?3:(isFiona?5:(p.body.velocity.y<0?2:6)));
 }else if(desiredAnim){
  if(p.animState!==desiredState||v.anims.currentAnim?.key!==desiredAnim)v.play(desiredAnim,true);
 }else{
  if(v.anims.isPlaying)v.anims.stop();
  if(isNewHero)v.setFrame(desiredState==='crouch-idle'?8:desiredState==='fire-idle'?4:0);
  else v.setFrame(isFiona?(desiredState==='crouch-idle'?8:0):(desiredState==='crouch-idle'?0:1));
 }
 p.animState=desiredState;
 if(firingNow&&time>p.fireAt){if(isFiona)fireTeaBurst.call(this,time);else if(isCort)fireSnowball.call(this,time);else fireHeroWeapon.call(this,time);}
 if((Phaser.Input.Keyboard.JustDown(this.keys.K)||Phaser.Input.Keyboard.JustDown(this.keys.X)||!!m.bombPressed||!!this.touch?.bombPressed)&&time>p.bombAt){throwGift.call(this,time);if(m)m.bombPressed=false;if(this.touch)this.touch.bombPressed=false;}
 // Periodic aerial reinforcements: elves drop in from above or swoop across the lane.
 // They are occasional pressure events, not a blanket increase to the ground roster.
 if(time>this.nextSkyElfAt && p.x<WORLD-260){
   this.nextSkyElfAt=time+Phaser.Math.Between(7200,10800);
   const fromRight=Math.random()<.5;
   const spawnX=Phaser.Math.Clamp(p.x+(fromRight?520:-520),180,WORLD-180);
   playSfx('skyElf');const skyElf=this.enemies.create(spawnX,-95,'elf',0).setOrigin(.5,1).setDepth(22);
   if(skyElf){
     skyElf.setDisplaySize(142,142);
     skyElf.body.setSize(260,410,false);skyElf.body.setOffset(90,20);
     skyElf.setCollideWorldBounds(true);skyElf.hp=4;skyElf.maxHp=4;skyElf.alive=true;
     skyElf.setData('role','sky');skyElf.direction=fromRight?-1:1;
     skyElf.patrolLeft=spawnX-180;skyElf.patrolRight=spawnX+180;
     skyElf.nextShot=Phaser.Math.Between(1200,1900);skyElf.lastShot=0;skyElf.attackUntil=0;
     skyElf.setVelocity(skyElf.direction*Phaser.Math.Between(95,145),Phaser.Math.Between(115,165));
     skyElf.setGravityY(260);skyElf.play('elf-charge');
   }
 }
 // Patrol and attack behavior.
 this.enemies.children.iterate(e=>{
   if(!e||!e.active||!e.alive)return;
   if(e.getData('role')==='sky'){
     e.setVelocityX(e.direction*125);
     e.setFlipX(e.direction<0);
     if(e.y>=GROUND_Y-8){
       e.setData('role','ground');e.setGravityY(0);
       e.patrolLeft=e.x-90;e.patrolRight=e.x+90;
       e.setVelocity(e.direction*72,0);e.play('elf-charge',true);
     }
     return;
   }
   if(e.x<e.patrolLeft)e.direction=1;if(e.x>e.patrolRight)e.direction=-1;
   const inRange=Math.abs(e.x-p.x)<650;
   const ranged=(e.getData('role')==='ranged'||Math.abs(e.x-p.x)<430);
   if(ranged&&time-e.lastShot>e.nextShot&&inRange){
     e.lastShot=time;e.nextShot=Phaser.Math.Between(1900,3000);e.attackUntil=time+420;
     e.play('elf-throw',true).once('animationcomplete',()=>{if(e.active&&e.alive)e.play('elf-walk',true);});
     const b=this.enemyShots.create(e.x-e.direction*34,e.y-62,'snowball');
     if(b){b.setScale(1.05);b.body.setAllowGravity(false);const a=Phaser.Math.Angle.Between(b.x,b.y,p.x,p.y-(p.isCrouched?38:85));b.setVelocity(Math.cos(a)*235,Math.sin(a)*235);b.setTint(0x9fdfff);b.setData('born',time);}
   }
   if(time>e.attackUntil){
     if(inRange&&Math.abs(e.x-p.x)>100){e.setVelocityX(e.direction*68);if(e.anims.currentAnim?.key!=='elf-charge')e.play('elf-charge',true);}
     else{e.setVelocityX(e.direction*36);if(e.anims.currentAnim?.key!=='elf-walk')e.play('elf-walk',true);}
   }else e.setVelocityX(0);
   e.setFlipX(e.direction<0);
 });
 // Persistent Krampus encounter. The boss is a display-only object; all
 // projectile collisions are resolved manually below, avoiding Arcade body
 // registration bugs and oversized collision boxes.
 if(this.boss&&this.boss.activeFight&&!this.boss.defeated){
   this.boss.setVisible(true).setAlpha(1);
   // Krampus dynamically stalks Cort while maintaining a readable combat gap.
   // He advances when Cort retreats and is knocked backward when shots land.
   const recoil=this.boss.recoil||0;
   const desiredBossX=p.x+300+recoil;
   const followStep=Math.max(1,dt*0.62);
   this.boss.x+=Phaser.Math.Clamp(desiredBossX-this.boss.x,-followStep,followStep);
   this.boss.recoil=Math.max(0,recoil-dt*0.10);
   // Keep the camera centered enough to show Cort and the full Krampus artwork.
   this.cameras.main.setDeadzone(220,180);
   this.shots.children.iterate(b=>{
     if(b&&b.active&&bossContainsPoint(this.boss,b.x,b.y))hitBoss.call(this,b,this.boss);
   });
   this.bombsGroup.children.iterate(b=>{
     if(!b||!b.active)return;
     const cx=Phaser.Math.Clamp(b.x,this.boss.x-165,this.boss.x+165);
     const cy=Phaser.Math.Clamp(b.y,this.boss.y-545,this.boss.y-8);
     if(Phaser.Math.Distance.Between(b.x,b.y,cx,cy)<175)hitBossWithBomb.call(this,b,this.boss);
   });
   if(time>this.boss.nextAttack){
     this.boss.nextAttack=time+1650;
     let activeShots=0;
     this.enemyShots.children.iterate(b=>{if(b&&b.active)activeShots++;});
     if(activeShots<12){
       [-2,-1,0,1,2].forEach((offset)=>{
         const b=this.enemyShots.create(this.boss.x-185,this.boss.y-245,'snowball');
         if(b){b.setScale(1.55).setTint(0xff6b76);b.body.setAllowGravity(false);b.setVelocity(-340,offset*155);b.setData('born',time);}
       });
       if(Math.floor(time/1650)%2===0){
         [-1,0,1].forEach((offset)=>{
           const b=this.enemyShots.create(this.boss.x-80+offset*72,this.boss.y-480,'snowball');
           if(b){b.setScale(1.2).setTint(0xb9eaff);b.body.setAllowGravity(false);b.setVelocity(-90+offset*70,285);b.setData('born',time);}
         });
       }
     }
   }
 }
 this.enemyShots.children.iterate(b=>{if(b&&b.active&&time-b.getData('born')>5000)b.destroy()});this.shots.children.iterate(b=>{if(b&&b.active&&time-b.getData('born')>2200){const trail=b.getData('trail');if(trail&&trail.active)trail.destroy();b.destroy();}});
 this.drops.children.iterate(d=>{if(d&&d.active){d.rotation+=.025;d.y+=Math.sin(time*.004+d.x)*.18;}});
 this.bombsGroup.children.iterate(b=>{if(b&&b.active&&b.y>H+200)b.destroy()});
 this.playerVisual.setPosition(p.x,p.y);
 if(p.invulnerable>0)p.invulnerable-=dt;
 // Hard recovery boundary: even if a future level edit introduces a bad collider,
 // the player is returned to the last safe ground checkpoint instead of falling forever.
 if(p.y>GROUND_Y+90){
   const checkpoint=Number.isFinite(p.lastSafeX)?p.lastSafeX:Math.max(180,p.x);
   p.isCrouched=false;p.jumpCount=0;
   this.playerVisual.setTexture(heroTextureKey()).setOrigin(.5,1).setDisplaySize(['DANIEL','KATE','RACHAEL','JENNIFER'].includes(selectedHero.name)?256:214,214).setPosition(checkpoint,GROUND_Y).anims.stop();if(selectedHero.name==='DANIEL'||selectedHero.name==='KATE'||selectedHero.name==='RACHAEL'||selectedHero.name==='JENNIFER')this.playerVisual.setFrame(0);else this.playerVisual.setFrame(selectedHero.name==='FIONA'?0:1);
   p.setPosition(checkpoint,GROUND_Y);p.setVelocity(0,0);
   p.body.setSize(150,220,false);p.body.setOffset(85,100);
   p.body.reset(p.x,p.y);p.body.updateFromGameObject();p.lastSafeX=checkpoint;
 }
 if(gameState.upgrade&&time>gameState.upgradeUntil){gameState.upgrade=null;this.centerMsg.setText('WEAPON POWER NORMAL').setAlpha(1);this.time.delayedCall(1300,()=>this.centerMsg.setText(''));}
 this.bg.tilePositionX=this.cameras.main.scrollX*.12;
 this.hudScore.setText('SCORE '+String(gameState.score).padStart(6,'0'));this.hudHearts.setText('♥ '.repeat(gameState.lives).trim());this.hudCoins.setText('GIFTS '+String(gameState.gifts).padStart(2,'0')+'/'+gameState.totalGifts);this.hudUpgrade.setText(gameState.upgrade?`UPGRADE: ${gameState.upgrade.toUpperCase()} · ${Math.max(0,Math.ceil((gameState.upgradeUntil-time)/1000))}s`:'WEAPON: '+selectedHero.weapon.toUpperCase());
 if(this.boss&&this.boss.defeated&&gameState.gifts>=gameState.totalGifts&&!this.victoryShown){
   setMusicMode('victory');playSfx('victory');this.victoryShown=true;gameState.started=false;this.physics.pause();
   if(!gameState.finalBonusesAwarded){
     const flawlessBonus=gameState.hitsTaken===0?5000:0;
     const survivalBonus=gameState.lives*500;
     const comboBonus=gameState.bestCombo*150;
     gameState.score+=flawlessBonus+survivalBonus+comboBonus;
     gameState.finalBonusesAwarded=true;
     this.finalBonusLabel=this.add.text(W/2,584,
       'SURVIVAL +'+survivalBonus+'   BEST COMBO x'+gameState.bestCombo+' +'+comboBonus+
       (flawlessBonus?'   FLAWLESS RUN +'+flawlessBonus:''),
       {fontFamily:'monospace',fontSize:'13px',fontStyle:'bold',color:'#d8f4ff',
        stroke:'#17203a',strokeThickness:4,backgroundColor:'#101c36cc',padding:{x:12,y:7}})
       .setOrigin(.5).setScrollFactor(0).setDepth(302).setAlpha(0);
   }
   // Fade from the moonlit Krampus level into the same village, now restored for Christmas.
   const finale=this.add.image(W/2,H/2,'christmasVictoryVillage').setScrollFactor(0).setDepth(300).setDisplaySize(W,H).setAlpha(0);
   const shade=this.add.rectangle(W/2,H/2,W,H,0x07152b,.20).setScrollFactor(0).setDepth(301).setAlpha(0);
   const title=this.add.text(W/2,78,'CHRISTMAS IS SAVED!',{fontFamily:'monospace',fontSize:'38px',fontStyle:'bold',color:'#ffe58a',stroke:'#17203a',strokeThickness:8,shadow:{offsetX:3,offsetY:4,color:'#10172b',blur:3,fill:true}}).setOrigin(.5).setScrollFactor(0).setDepth(302).setAlpha(0);
   const tally=this.add.text(W/2,625,'GIFTS RESCUED  '+gameState.gifts+'/'+gameState.totalGifts+'     SCORE  '+String(gameState.score).padStart(6,'0'),{fontFamily:'monospace',fontSize:'18px',fontStyle:'bold',color:'#ffe58a',stroke:'#17203a',strokeThickness:5,backgroundColor:'#101c36cc',padding:{x:18,y:10}}).setOrigin(.5).setScrollFactor(0).setDepth(302).setAlpha(0);
   const prompt=this.add.text(W/2,682,'PRESS ENTER TO PLAY AGAIN',{fontFamily:'monospace',fontSize:'13px',fontStyle:'bold',color:'#ffffff',stroke:'#17203a',strokeThickness:4}).setOrigin(.5).setScrollFactor(0).setDepth(302).setAlpha(0);
   this.tweens.add({targets:finale,alpha:1,duration:1900,ease:'Sine.InOut'});
   this.tweens.add({targets:shade,alpha:.20,duration:1900,ease:'Sine.InOut'});
   [title,tally,prompt,this.finalBonusLabel].filter(Boolean).forEach((obj,i)=>this.tweens.add({targets:obj,alpha:1,delay:1350+i*220,duration:750,ease:'Sine.Out'}));
   // Submit only the completed, bonus-adjusted run to the optional online leaderboard.
   this.time.delayedCall(2600,()=>window.KrampusLeaderboard?.show({score:gameState.score,character:gameState.character}));
   const celebratorySnow=this.add.particles(0,0,'flake',{x:{min:0,max:W},y:-20,lifespan:8500,speedY:{min:28,max:82},speedX:{min:-16,max:16},quantity:1,frequency:85,scale:{start:1.2,end:.35},alpha:{start:.9,end:.15},tint:[0xffffff,0xffe9a8,0xbdeaff]}).setScrollFactor(0).setDepth(303);
    // Full village celebration: reuse the approved six townfolk sprite atlases.
    // Every villager plays the same four-frame cheer cycle and bounces in place.
    const townsfolk=[];
    const townfolkXs=[28,112,196,280,364,448,532];
    townfolkXs.forEach((x,i)=>{
     const n=(i%6)+1,key='townfolk'+n;
     const sprite=this.add.sprite(x,584,key,0).setOrigin(.5,1).setDisplaySize(76,95).setScrollFactor(0).setDepth(304);
     sprite.play(key+'-cheer');
     this.tweens.add({targets:sprite,y:548,duration:430+(i%4)*55,yoyo:true,repeat:-1,ease:'Sine.InOut',delay:i*75});
     townsfolk.push(sprite);
    });

    // The six heroes face the audience, smiling and waving. These are victory-only
    // illustrations; the proven gameplay animation atlases and controller stay locked.
    const victoryHeroes=[
     {key:'victory-cort',x:430,size:150},
     {key:'victory-fiona',x:510,size:150},
     {key:'victory-daniel',x:590,size:150},
     {key:'victory-kate',x:670,size:150},
     {key:'victory-rachael',x:750,size:150},
     {key:'victory-jennifer',x:830,size:150}
    ];
    const heroSprites=[];
    victoryHeroes.forEach((h,i)=>{
     // The snow-covered walking deck is at y=247 in the 1280x720 victory scene.
     // Anchor visible boot pixels directly to that surface; bob only 3px.
     const hero=this.add.image(h.x,247,h.key).setOrigin(.5,1).setDisplaySize(h.size,h.size).setScrollFactor(0).setDepth(305);
     this.tweens.add({targets:hero,y:244,duration:900+(i%3)*75,yoyo:true,repeat:-1,ease:'Sine.InOut',delay:i*65});
     heroSprites.push(hero);
    });

    // A celebratory mountain of rescued gifts replaces the villagers behind Krampus.
    // It is layered behind him so the presents read as a large village gift display.
    const giftStage=[];
    const giftRows=[
      {y:650,xs:[1010,1070,1130,1190,1250],size:66},
      {y:592,xs:[1040,1100,1160,1220],size:70},
      {y:534,xs:[1070,1130,1190],size:74},
      {y:476,xs:[1130],size:78}
    ];
    giftRows.forEach((row,r)=>row.xs.forEach((x,i)=>{
      const gift=this.add.image(x,row.y,'presentPickupArt')
       .setOrigin(.5,1).setDisplaySize(row.size,row.size)
       .setScrollFactor(0).setDepth(300.5+r*.01)
       .setRotation(((i+r)%2?1:-1)*.035);
      giftStage.push(gift);
    }));
    // Krampus is grounded in front of the gift display, with no white matte.
    const defeatedKrampus=this.add.image(930,716,'krampusDefeated')
     .setOrigin(.5,1).setDisplaySize(714,268).setScrollFactor(0).setDepth(301.5);
    defeatedKrampus.setAlpha(.98);

   this.input.keyboard.once('keydown-ENTER',()=>{celebratorySnow.destroy();townsfolk.forEach(h=>h.destroy());heroSprites.forEach(h=>h.destroy());giftStage.forEach(h=>h.destroy());defeatedKrampus.destroy();location.reload();});
 }
}
function awardEnemyKill(basePoints){
 const now=this.time.now;
 gameState.combo=now<gameState.comboUntil?gameState.combo+1:1;
 gameState.comboUntil=now+2600;
 gameState.bestCombo=Math.max(gameState.bestCombo,gameState.combo);
 const multiplier=gameState.combo>=8?3:gameState.combo>=4?2:1;
 const earned=basePoints*multiplier;
 gameState.score+=earned;
 if(gameState.combo>=2){
   const label=this.add.text(this.player.x,this.player.y-145,
     gameState.combo+' HIT COMBO  +'+earned,
     {fontFamily:'monospace',fontSize:'16px',fontStyle:'bold',color:'#ffe58a',
      stroke:'#17203a',strokeThickness:5}).setOrigin(.5).setDepth(120);
   this.tweens.add({targets:label,y:label.y-34,alpha:0,duration:850,
     ease:'Cubic.Out',onComplete:()=>label.destroy()});
 }
}
function heroTextureKey(){return ['DANIEL','KATE','RACHAEL','JENNIFER'].includes(selectedHero.name)?selectedHero.name.toLowerCase():(selectedHero.name==='FIONA'?'fiona':'cort');}
function fireHeroWeapon(time){
 const p=this.player,level=gameState.upgrade;
 const configs={
  DANIEL:{texture:'drumShot',speed:470,cooldown:560,damage:3,pierce:1,scale:1.22,muzzleX:84,muzzleY:-101,crouchX:84,crouchY:-69},
  KATE:{texture:'frostArrow',speed:920,cooldown:330,damage:2,pierce:5,scale:1.12,muzzleX:54,muzzleY:-86,crouchX:53,crouchY:-75},
  RACHAEL:{texture:'mapleOrb',speed:720,cooldown:220,damage:1,pierce:1,scale:.9,muzzleX:78,muzzleY:-103,crouchX:78,crouchY:-86},
  JENNIFER:{texture:'lanternBeam',speed:1120,cooldown:390,damage:2,pierce:2,scale:1.05,muzzleX:76,muzzleY:-89,crouchX:76,crouchY:-73}
 };
 const c=configs[selectedHero.name];if(!c)return;
 // Origins are measured from the visible weapon muzzle/hand in each hero's
 // approved right-facing frame, then mirrored with the character facing.
 const x=p.x+p.facing*(p.isCrouched?c.crouchX:c.muzzleX);
 const baseY=p.y+(p.isCrouched?c.crouchY:c.muzzleY);
 const shots=level==='triple'?[-9,0,9]:level==='burst'?[-15,-7,0,7,15]:[0];
 shots.forEach(offset=>{
  const b=this.shots.create(x,baseY+offset,c.texture);if(!b)return;
  b.setScale(c.scale).setDepth(24);
  // Projectiles render in front of the hero, not behind the body where they
  // appear to emerge from a shoulder. Frostbow art points right by default.
  b.setRotation(0).setFlipX(p.facing<0);b.body.setAllowGravity(false);
  b.setVelocity(c.speed*p.facing,level==='triple'?offset*3:0);
  b.setData('born',time);b.setData('damage',level==='mega'?c.damage*2:c.damage);
  b.setData('pierce',level==='pierce'?Math.max(c.pierce,7):c.pierce);
  if(selectedHero.name==='JENNIFER'){
   const glow=this.add.particles(0,0,'flake',{speed:{min:4,max:18},angle:{min:155,max:205},lifespan:180,frequency:35,quantity:1,scale:{start:.8,end:0},alpha:{start:.8,end:0},tint:[0xffefb7,0xa8e8ff]}).setDepth(34);
   glow.startFollow(b);b.setData('trail',glow);
  }
 });
 p.fireAt=time+(level==='rapid'?Math.max(60,c.cooldown*.55):level==='triple'?c.cooldown*.9:c.cooldown);
}
function fireTeaBurst(time){
 playSfx('fire');const p=this.player;snowballsFired++;const level=gameState.upgrade;
 const speed=700*(p.facing);const baseY=p.y-(p.isCrouched?48:112);
 const specs=level==='triple'?[[-8,-70],[0,0],[8,70]]:level==='burst'?[[-16,-135],[-8,-65],[0,0],[8,65],[16,135]]:[[0,0]];
 specs.forEach(([dy,angle])=>{
   const b=this.shots.create(p.x+p.facing*(p.isCrouched?66:55),baseY+dy,'teaBurst');if(!b)return;
   b.setScale(level==='mega'?1.35:1);b.body.setAllowGravity(false);
   const a=Phaser.Math.DegToRad(angle);b.setVelocity(Math.cos(a)*speed,Math.sin(a)*speed);
   b.setData('born',time);b.setData('damage',level==='mega'?3:1);b.setData('pierce',level==='pierce'?3:1);
   const steam=this.add.particles(0,0,'flake',{speed:{min:8,max:32},angle:{min:150,max:210},lifespan:260,frequency:45,quantity:1,scale:{start:.8,end:0},alpha:{start:.65,end:0},tint:[0xffe7a0,0xffffff]}).setDepth(34);
   steam.startFollow(b);b.setData('trail',steam);
 });
 p.fireAt=time+(level==='rapid'?82:level==='triple'?155:level==='burst'?230:185);
}
function fireSnowball(time){playSfx('fire');const p=this.player;snowballsFired++;const level=gameState.upgrade;const speed=620*(p.facing);const baseY=p.y-(p.isCrouched?48:112);const specs=level==='triple'?[[-8,-70],[0,0],[8,70]]:level==='burst'?[[-16,-135],[-8,-65],[0,0],[8,65],[16,135]]:[[0,0]];specs.forEach(([dy,angle])=>{const b=this.shots.create(p.x+p.facing*(p.isCrouched?66:55),baseY+dy,'snowball');if(!b)return;b.setScale(level==='mega'?1.55:1);b.body.setAllowGravity(false);const a=Phaser.Math.DegToRad(angle);b.setVelocity(Math.cos(a)*speed,Math.sin(a)*speed);b.setTint(level==='mega'?0x9deaff:0xffffff);b.setData('born',time);b.setData('damage',level==='mega'?3:1);b.setData('pierce',level==='pierce'?3:1);});p.fireAt=time+(level==='rapid'?95:level==='triple'?170:level==='burst'?250:220);}
function throwGift(time){
 playSfx('bomb');const p=this.player;if(gameState.bombs<=0)return;
 gameState.bombs--;p.bombAt=time+650;
 const b=this.bombsGroup.create(p.x+p.facing*34,p.y-(p.isCrouched?58:90),'gift');if(!b)return;
 b.setScale(.9);b.setVelocity(p.facing*1050,-590);b.setBounce(.08);b.setData('born',time);
 // A short sparkling snow trail makes the present read clearly as a special arcade projectile.
 const trail=this.add.particles(0,0,'flake',{speed:{min:12,max:65},angle:{min:150,max:210},lifespan:320,frequency:28,quantity:2,scale:{start:1.2,end:0},alpha:{start:.9,end:0},tint:[0xffffff,0xbdeaff]}).setDepth(35);
 trail.startFollow(b);b.setData('trail',trail);
 this.time.delayedCall(1800,()=>{if(b.active)explodeBomb.call(this,b,null)});
}
function hitEnemy(projectile,enemy){if(!projectile.active||!enemy.active||!enemy.alive)return;const shotTrail=projectile.getData('trail');if(shotTrail&&shotTrail.active)shotTrail.destroy();enemyHits++;const damage=projectile.getData('damage')||1;enemy.hp-=damage;const pierce=projectile.getData('pierce')||1;if(pierce>1){projectile.setData('pierce',pierce-1);projectile.x+=this.player.facing*30;}else projectile.destroy();enemy.clearTint();enemy.play('elf-hit',true);enemy.setVelocityX((this.player?.facing||1)*115);this.time.delayedCall(170,()=>{if(enemy.active&&enemy.alive){enemy.play('elf-knockback',true);enemy.setVelocityX(0);this.time.delayedCall(180,()=>{if(enemy.active&&enemy.alive)enemy.play('elf-walk',true);});}});if(enemy.hp<=0){playSfx('enemyDown');enemy.alive=false;awardEnemyKill.call(this,100);const x=enemy.x,y=enemy.y;const burst=this.add.particles(x,y,'snowball',{speed:{min:40,max:180},angle:{min:0,max:360},lifespan:350,quantity:12,scale:{start:.7,end:0},tint:0xc8efff});this.time.delayedCall(380,()=>burst.destroy());if(Math.random()<.68){const kinds=['rapid','triple','mega','pierce','burst'];const kind=Phaser.Utils.Array.GetRandom(kinds);const d=this.drops.create(x,y-15,'upgrade');if(d){d.setData('kind',kind);d.setVelocity(Phaser.Math.Between(-50,50),-210);d.setBounce(.35);d.setTint(kind==='rapid'?0xffd36a:kind==='triple'?0x8ce4ff:kind==='mega'?0x8cb9ff:kind==='pierce'?0xb5f4e0:0xff9cbd);d.setDepth(22);}}this.tweens.add({targets:enemy,angle:enemy.x<this.player.x?-95:95,alpha:0,scaleX:.65,scaleY:.65,duration:280,onComplete:()=>{if(enemy.active)enemy.destroy();}});}else{playSfx('hit');}}
function collectDrop(player,drop){if(!drop.active)return;playSfx('pickup');const kind=drop.getData('kind');gameState.upgrade=kind;gameState.upgradeUntil=this.time.now+22000;drop.destroy();const names={rapid:'RAPID BLIZZARD',triple:'TRIPLE SNOWBALL',mega:'MEGA SNOWBALL',pierce:'FROST PIERCER',burst:'BLIZZARD BURST'};this.centerMsg.setText(names[kind]+'!').setAlpha(1);this.time.delayedCall(1300,()=>this.centerMsg.setText(''));}
function collectCoin(player,coin){if(!coin.active)return;coin.destroy();gameState.coins++;gameState.score+=25;}
function collectPresent(player,gift){playSfx('gift');if(!gift.active||gift.getData('collected'))return;gift.setData('collected',true);gift.destroy();gameState.gifts=Math.min(gameState.totalGifts,gameState.gifts+1);gameState.score+=250;const msg=this.add.text(gift.x,gift.y-28,'PRESENT RESCUED +250',{fontFamily:'monospace',fontSize:'15px',fontStyle:'bold',color:'#ffe39a',stroke:'#17203a',strokeThickness:4}).setOrigin(.5).setDepth(130);this.tweens.add({targets:msg,y:msg.y-42,alpha:0,duration:850,onComplete:()=>msg.destroy()});}
function collectNorthStar(player,star){
 playSfx('pickup');if(!star||!star.active||star.getData('collected'))return;
 star.setData('collected',true);
 const x=star.x,y=star.y;
 star.destroy();
 if(this.northStarLabel&&this.northStarLabel.active)this.northStarLabel.destroy();
 gameState.lives=MAX_HEARTS;
 const msg=this.add.text(x,y-48,'NORTH STAR! HEALTH RESTORED',{fontFamily:'monospace',fontSize:'19px',fontStyle:'bold',color:'#fff0a8',stroke:'#17203a',strokeThickness:5}).setOrigin(.5).setDepth(135);
 this.tweens.add({targets:msg,y:msg.y-55,alpha:0,duration:1500,onComplete:()=>msg.destroy()});
 this.centerMsg.setText('NORTH STAR · HEALTH RESTORED').setAlpha(1);
 this.time.delayedCall(1600,()=>this.centerMsg.setText(''));

 // The North Star is the only boss handoff. Do not activate Krampus from
 // camera movement while the player is still navigating the approach.
 const boss=this.boss;
 if(boss&&!boss.activeFight&&!boss.defeated){
   boss.activeFight=true;
   // Open the extended boss runway so both characters can reposition freely.
   this.physics.world.setBounds(0,0,WORLD+900,H);
   this.cameras.main.setBounds(0,0,WORLD+900,H);
   this.cameras.main.setDeadzone(220,180);
   const revealX=player.x+300;
   // Keep a clear 500px lane between Cort and Krampus; no crate/platform
   // collision body can pin Cort against the boss on entrance.
   boss.setPosition(revealX,GROUND_Y-8).setVisible(true).setAlpha(1).setDepth(50).clearTint();
   this.bossName.setVisible(true).setText('KRAMPUS · THE GIFT THIEF');
   this.bossBar.setVisible(true);
   this.bossBarFill.setVisible(true);
   playSfx('bossIntro');boss.nextAttack=this.time.now+2200;
   this.centerMsg.setText('KRAMPUS · THE GIFT THIEF');
   this.time.delayedCall(1900,()=>this.centerMsg.setText(''));
   boss.setVisible(true).setAlpha(1);
   this.tweens.add({targets:boss,y:boss.y-8,duration:1200,yoyo:true,repeat:-1,ease:'Sine.InOut'});
 }
}
function burstBossGifts(scene,boss,final=false){
 // Reuse the approved detailed present artwork for magical boss-hit feedback.
 const count=final?34:3;
 for(let i=0;i<count;i++){
   const a=final?(Math.PI*2*i/count+Phaser.Math.FloatBetween(-.12,.12)):Phaser.Math.FloatBetween(0,Math.PI*2);
   const speed=final?Phaser.Math.Between(190,430):Phaser.Math.Between(105,245);
   const gift=scene.add.image(boss.x+Phaser.Math.Between(-42,42),boss.y-Phaser.Math.Between(180,430),'presentPickupArt')
     .setDisplaySize(final?Phaser.Math.Between(30,52):Phaser.Math.Between(28,42),final?Phaser.Math.Between(30,52):Phaser.Math.Between(28,42))
     .setDepth(145).setRotation(Phaser.Math.FloatBetween(-.5,.5)).setAlpha(1);
   const duration=final?Phaser.Math.Between(1250,2100):Phaser.Math.Between(650,1050);
   const tx=gift.x+Math.cos(a)*speed*(final?2.0:1.25);
   const ty=gift.y+Math.sin(a)*speed*(final?1.25:.85)-(final?Phaser.Math.Between(70,210):Phaser.Math.Between(15,80));
   scene.tweens.add({targets:gift,x:tx,y:ty,rotation:gift.rotation+Phaser.Math.FloatBetween(-5,5),scale:final?Phaser.Math.FloatBetween(.75,1.5):1.15,alpha:0,duration,ease:final?'Cubic.Out':'Quad.Out',onComplete:()=>gift.destroy()});
 }
 if(final){
   const halo=scene.add.circle(boss.x,boss.y-260,45,0xffd86b,.24).setDepth(140);
   scene.tweens.add({targets:halo,scale:8,alpha:0,duration:1150,ease:'Cubic.Out',onComplete:()=>halo.destroy()});
   const halo2=scene.add.circle(boss.x,boss.y-260,28,0xb889ff,.28).setDepth(141);
   scene.tweens.add({targets:halo2,scale:6,alpha:0,duration:1450,ease:'Cubic.Out',onComplete:()=>halo2.destroy()});
 }
}
function damageBoss(boss,amount){
 playSfx('bossHit');if(!boss||boss.defeated)return;
 boss.hp=Math.max(0,boss.hp-amount);
 boss.recoil=Math.min(300,(boss.recoil||0)+72);
 this.bossBarFill.setSize(Math.max(0,356*(boss.hp/boss.maxHp)),9);
 burstBossGifts(this,boss,false);
 boss.setTint(0xffa2a8);
 this.time.delayedCall(110,()=>{if(boss.active&&!boss.defeated)boss.clearTint();});
 if(boss.hp<=0){
   playSfx('bossDefeat');boss.defeated=true;
   burstBossGifts(this,boss,true);
   boss.setTint(0x8fcfff);
   this.tweens.add({targets:boss,alpha:0,scaleX:0.2,scaleY:0.2,angle:18,duration:900,onComplete:()=>boss.destroy()});
   this.bossName.setText('KRAMPUS DEFEATED');
   this.bossBarFill.setVisible(false);
   this.centerMsg.setText('THE PRESENTS ARE SAFE!');
   this.time.delayedCall(1800,()=>this.centerMsg.setText(''));
   gameState.score+=5000;gameState.bossDefeated=true;
 }
}
function bossContainsPoint(boss,x,y){
 const left=boss.x-165,right=boss.x+165,top=boss.y-545,bottom=boss.y-8;
 return x>=left&&x<=right&&y>=top&&y<=bottom;
}
function hitBoss(projectile,boss){if(!projectile||!projectile.active||!boss||boss.defeated)return;const damage=projectile.getData('damage')||1;const shotTrail=projectile.getData('trail');if(shotTrail&&shotTrail.active)shotTrail.destroy();projectile.destroy();damageBoss.call(this,boss,damage);}
function hitBossWithBomb(bomb,boss){
 if(!bomb||!bomb.active||!boss||boss.defeated)return;
 const x=bomb.x,y=bomb.y;
 const closestX=Phaser.Math.Clamp(x,boss.x-165,boss.x+165);
 const closestY=Phaser.Math.Clamp(y,boss.y-545,boss.y-8);
 const hit=Phaser.Math.Distance.Between(x,y,closestX,closestY)<190;
 explodeBomb.call(this,bomb,null);
 if(hit)damageBoss.call(this,boss,5);
}
function explodeBomb(b,enemy){
 if(!b||!b.active)return;
 const x=b.x,y=b.y;const trail=b.getData('trail');if(trail){trail.stop();this.time.delayedCall(380,()=>trail.destroy());}
 b.destroy();
 // Snowburst, icy shock ring and soft flash replace the old flat orange circle.
 const burst=this.add.particles(x,y,'flake',{
   speed:{min:95,max:360},angle:{min:0,max:360},lifespan:680,quantity:54,
   scale:{start:2.1,end:0},alpha:{start:1,end:0},tint:[0xffffff,0xdaf4ff,0x91d9ff]
 }).setDepth(45);
 this.time.delayedCall(760,()=>burst.destroy());
 const ring=this.add.circle(x,y,24,0xffffff,0).setStrokeStyle(8,0xc8efff,.95).setDepth(44);
 this.tweens.add({targets:ring,radius:155,alpha:0,duration:440,ease:'Cubic.Out',onComplete:()=>ring.destroy()});
 const flash=this.add.circle(x,y,52,0xe7f8ff,.72).setDepth(43);
 this.tweens.add({targets:flash,alpha:0,scale:2.4,duration:260,onComplete:()=>flash.destroy()});
 this.enemies.children.iterate(e=>{
   if(e&&e.active&&Phaser.Math.Distance.Between(x,y,e.x,e.y)<165){
     e.hp-=3;
     if(e.hp<=0){e.alive=false;awardEnemyKill.call(this,150);e.destroy();}
   }
 });
}
function hitPlayer(player,shot){if(!shot.active)return;shot.destroy();damagePlayer.call(this,this.time.now,1);}
function enemyContact(player,enemy){if(!enemy.active||!enemy.alive)return;damagePlayer.call(this,this.time.now,1);}
function damagePlayer(time,amount){
 playSfx('damage');const p=this.player;if(p.invulnerable>0)return;
 // One received hit removes exactly one heart. Nine hearts are available per run.
 gameState.lives=Math.max(0,gameState.lives-1);
 gameState.hitsTaken++;gameState.combo=0;gameState.comboUntil=0;
 p.invulnerable=1350;this.playerVisual.setTint(0xff7a86);
 this.time.delayedCall(260,()=>{if(p.active)this.playerVisual.clearTint();});
 p.setVelocityY(-220);
 if(gameState.lives<=0){
   gameState.started=false;
   if(gameState.retriesUsed<1){
     this.centerMsg.setText('ONE RETRY REMAINING · PRESS ENTER');
     this.input.keyboard.once('keydown-ENTER',()=>{
       gameState.retriesUsed=1;
       gameState.lives=MAX_HEARTS;gameState.score=0;gameState.coins=0;gameState.bombs=3;gameState.upgrade=null;
       p.isCrouched=false;p.jumpCount=0;this.playerVisual.setPosition(180,GROUND_Y).setTexture(heroTextureKey()).setOrigin(.5,1).setDisplaySize(['DANIEL','KATE','RACHAEL','JENNIFER'].includes(selectedHero.name)?256:214,214).clearTint();if(selectedHero.name==='DANIEL'||selectedHero.name==='KATE'||selectedHero.name==='RACHAEL'||selectedHero.name==='JENNIFER')this.playerVisual.setFrame(0);else this.playerVisual.setFrame(selectedHero.name==='FIONA'?0:1);p.setPosition(180,GROUND_Y);p.body.setSize(150,220,false);p.body.setOffset(85,100);p.body.updateFromGameObject();p.lastSafeX=p.x;p.setVelocity(0,0);p.invulnerable=1500;
       if(this.physics.world&&this.physics.world.isPaused)this.physics.world.resume();gameState.started=true;this.centerMsg.setText('YOUR ONE RETRY · BACK IN THE FIGHT!');
       this.time.delayedCall(1400,()=>this.centerMsg.setText(''));
     });
   }else{
     this.centerMsg.setText('GAME OVER · NO RETRIES LEFT');
   }
 }
}
function showStoryScreen(){
 const menu=document.getElementById('menu');if(menu)menu.classList.add('hidden');
 const story=document.getElementById('story');if(story){story.classList.remove('hidden');story.setAttribute('tabindex','-1');story.focus({preventScroll:true});}
}
function startGame(){
 if(!ROSTER.some(hero=>hero.name===selectedHero.name))throw new Error('Select a playable hero before starting.');
 if(!sceneRef||!sceneRef.player||!sceneRef.player.body||!sceneRef.centerMsg||!sceneRef.physics)throw new Error('The playable scene is not ready. Reload the page and check the initialization message.');
 showStoryScreen();
}
function launchLevel(){
 unlockAudio();playSfx('start');gameState.started=false;gameState.score=0;gameState.lives=MAX_HEARTS;gameState.coins=0;gameState.gifts=0;gameState.bombs=3;gameState.upgrade=null;gameState.bossDefeated=false;gameState.character=selectedHero.name;gameState.combo=0;gameState.bestCombo=0;gameState.comboUntil=0;gameState.hitsTaken=0;gameState.finalBonusesAwarded=false;gameState.retriesUsed=0;
 sceneRef.player.setActive(true);sceneRef.player.setVisible(false);
 if(sceneRef.physics.world&&sceneRef.physics.world.isPaused)sceneRef.physics.world.resume();
 // Re-enable the existing elf actors only after Start; preserve their approved art
 // and patrol lanes, and initialize deterministic patrol velocity for the first frame.
 sceneRef.enemies.children.iterate(e=>{if(e&&e.active&&e.alive){e.setVelocityX(e.direction*42);e.setVelocityY(0);}});
 gameState.started=true;document.getElementById('menu').classList.add('hidden');const story=document.getElementById('story');if(story)story.classList.add('hidden');
 sceneRef.player.setVelocity(0,0);sceneRef.player.jumpCount=0;sceneRef.player.setAccelerationX(0);sceneRef.player.setPosition(180,GROUND_Y);
 sceneRef.player.isCrouched=false;sceneRef.playerVisual.setActive(true).setVisible(true).setPosition(sceneRef.player.x,sceneRef.player.y).setTexture(heroTextureKey()).setOrigin(.5,1).setDisplaySize(['DANIEL','KATE','RACHAEL','JENNIFER'].includes(selectedHero.name)?256:214,214).anims.stop().clearTint();if(['DANIEL','KATE','RACHAEL','JENNIFER'].includes(selectedHero.name))sceneRef.playerVisual.setFrame(0);else sceneRef.playerVisual.setFrame(selectedHero.name==='FIONA'?0:1);sceneRef.player.body.setSize(150,220,false);sceneRef.player.body.setOffset(85,100);sceneRef.player.body.reset(sceneRef.player.x,sceneRef.player.y);sceneRef.player.body.updateFromGameObject();sceneRef.player.lastSafeX=sceneRef.player.x;
 sceneRef.hudName.setText(selectedHero.name);sceneRef.centerMsg.setText('SNOWFLAKE SUMMIT · 1-1');sceneRef.time.delayedCall(1300,()=>sceneRef.centerMsg.setText(''));
 const canvas=sceneRef.game&&sceneRef.game.canvas;if(canvas){canvas.setAttribute('tabindex','0');canvas.focus({preventScroll:true});}
}

// The approved six-hero render is the actual menu artwork. Transparent hit areas
// preserve its exact composition while keeping the six cards selectable.
const menuArt=document.getElementById('approvedMenuArt');
const rosterEl=document.getElementById('roster');
const menuStatus=document.getElementById('menuStatus');
const menuPositions=[
 ['FIONA',3.95,24.10,16.55,57.70],['CORT',20.2,25.0,15.0,56.5],['DANIEL',35.7,25.0,14.6,56.5],
 ['KATE',50.6,25.0,15.2,56.5],['RACHAEL',66.0,25.0,14.6,56.5],['JENNIFER',80.8,25.0,14.9,56.5]
];
const menuCards=new Map();
function selectHero(hero,focus=false){
 selectedHero=hero;
 // Fiona's corrected inactive appearance is baked into a dedicated full-menu plate.
 // Swap plates by selection state so the card is never double-dimmed or misaligned.
 const fionaInactive=hero.name!=='FIONA';
 menuArt.src=fionaInactive?'assets/approved-hero-menu-fiona-inactive.png?v=0.9.78':'assets/approved-hero-menu-fiona-selected.png?v=0.9.78';
 rosterEl.classList.toggle('fiona-pre-dimmed',fionaInactive);
 menuCards.forEach((card,name)=>{
   const active=name===hero.name;
   card.classList.toggle('selected',active);card.setAttribute('aria-pressed',active?'true':'false');
   if(active&&focus)card.focus();
 });
 const startBtn=document.getElementById('start');
 const playable=!!sceneRef&&!!sceneRef.player&&!!sceneRef.player.body;
 startBtn.disabled=!playable;
 if(menuStatus)menuStatus.textContent=playable?hero.name+' selected · '+hero.weapon:'Gameplay is still initializing. Reload if this message persists.';
 startBtn.setAttribute('aria-label','Start game as '+hero.name);
}
if(rosterEl){
 ROSTER.forEach(hero=>{
  const pos=menuPositions.find(p=>p[0]===hero.name);if(!pos)return;
  const card=document.createElement('button');card.type='button';card.className='menu-hotspot';card.dataset.hero=hero.name;card.setAttribute('aria-label','Select '+hero.name);
  card.style.left=pos[1]+'%';card.style.top=pos[2]+'%';card.style.width=pos[3]+'%';card.style.height=pos[4]+'%';
  card.addEventListener('click',()=>{unlockAudio();setMusicMode('menu');selectHero(hero);});
  menuCards.set(hero.name,card);rosterEl.appendChild(card);
 });
 selectHero(selectedHero);
 const startBtn=document.getElementById('start');
 if(startBtn){startBtn.disabled=!sceneRef;startBtn.setAttribute('aria-label','Start game as '+selectedHero.name);}
 if(menuStatus)menuStatus.textContent='All six heroes are ready to play. Select your hero and start your adventure.';
}
// Start the hero-select music on the first pointer gesture anywhere in the menu.
const menuRoot=document.getElementById('menu');
if(menuRoot){
 menuRoot.addEventListener('pointerdown',()=>{unlockAudio();setMusicMode('menu');},{once:true});
}
// Keyboard selection works before gameplay starts. Arrow keys cycle all six cards;
// Enter starts only when Cort (the currently complete gameplay rig) is selected.
window.addEventListener('keydown',event=>{
 const story=document.getElementById('story');
 if(story&&!story.classList.contains('hidden')){
   const continueButton=document.getElementById('continueStory');
   if(event.key==='ArrowDown'){event.preventDefault();continueButton?.focus();return;}
   if(event.key==='ArrowUp'&&document.activeElement===continueButton){event.preventDefault();story.focus({preventScroll:true});return;}
   return;
 }
 const menu=document.getElementById('menu');
 if(!menu||menu.classList.contains('hidden'))return;
 if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){
   event.preventDefault();
   unlockAudio();
   const current=ROSTER.findIndex(hero=>hero.name===selectedHero.name);
   const step=(event.key==='ArrowLeft'||event.key==='ArrowUp')?-1:1;
   const next=(current+step+ROSTER.length)%ROSTER.length;
   selectHero(ROSTER[next],true);
 }else if(event.key==='Enter'){
   const btn=document.getElementById('start');
   if(btn&&!btn.disabled){event.preventDefault();btn.click();}
 }
});
document.getElementById('continueStory').addEventListener('click',()=>{try{setMusicMode('game');launchLevel();}catch(err){console.error('Krampusnacht launch failure:',err);const status=document.getElementById('storyStatus');if(status)status.textContent='LAUNCH FAILED: '+(err.message||String(err));}});
document.getElementById('start').addEventListener('click',()=>{
 try{setMusicMode('game');startGame();}
 catch(err){console.error('Krampusnacht start failure:',err);const menu=document.getElementById('menu');menu.classList.remove('hidden');const btn=document.getElementById('start');btn.disabled=false;btn.textContent='';const status=document.getElementById('menuStatus');if(status)status.textContent='START FAILED: '+(err&&err.message?err.message:String(err));}
});
if(new URLSearchParams(location.search).has('autostart'))window.addEventListener('load',()=>setTimeout(startGame,900));
})();
