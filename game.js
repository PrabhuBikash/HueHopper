//------------------------------------------------------------------------Constants------------------------------------------------------------------------//
const game = document.getElementById("game")
const player = document.getElementById("player")
const scoreText = document.getElementById("score")
const bestScoreText = document.getElementById("best")
const timerFill = document.getElementById("timerFill")
const musicBtn = document.getElementById("musicBtn")
const sfxBtn = document.getElementById("sfxBtn")
const instructions = document.getElementById("instructions")
const gameOverScreen = document.getElementById("gameOverScreen")
const finalScore = document.getElementById("finalScore")
const gameOverReason = document.getElementById("gameOverReason")
const rewardFill = document.getElementById("rewardFill")

let musicEnabled = sessionStorage.getItem("musicEnabled") !== "false"
let sfxEnabled = sessionStorage.getItem("sfxEnabled") !== "false"
let IsGameOver = false;

musicBtn.onclick = (e)=>{
  e.stopPropagation();
  musicEnabled = !musicEnabled
  musicBtn.classList.toggle("off", !musicEnabled)
  sessionStorage.setItem("musicEnabled", musicEnabled);
}

sfxBtn.onclick = (e)=>{
  e.stopPropagation();
  sfxEnabled = !sfxEnabled
  sfxBtn.classList.toggle("off", !sfxEnabled)
  sessionStorage.setItem("sfxEnabled", sfxEnabled);
}

let COLORS = ["red","blue","green"]
const POLE_STEP = 50 + 30 // POLE_WIDTH + POLE_GAP
const VISIBLE_POLES = Math.ceil(game.clientWidth / POLE_STEP)
const PLAYER_INDEX = Math.floor(VISIBLE_POLES / 6);  // also the BUFFER
const ANIMATION_TIME = 250;

let score = 0
let bestScore = Number(localStorage.getItem("bestScore") ?? 0)

const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;


//------------------------------------------------------------------------Helper Functions (Poles)------------------------------------------------------------------------//
const setColor = (el, clr) =>  {el.style.background = clr; el.dataset.color = clr}

const getColor = (el) => el?.dataset.color

function createPole(){
  const pole = document.createElement("div")
  pole.className = "pole"
  setColor(pole, decidePoleColor())
  game.appendChild(pole)
}

const AllPoles = () => [...game.children]

const addPoles = (n) => { for(let i=0;i<n;i++) createPole(); }

const replacePoles = (n) => { for(let i=0;i<n;i++) { game.firstChild.remove(); createPole()} }

const scrollPoles = (distance) => AllPoles().forEach(p=>{ p.style.transition = "transform .25s"; p.style.transform = `translateX(-${distance}px)` })

const ColorForPlayer = (step) => getColor(AllPoles()[PLAYER_INDEX + step])




//------------------------------------------------------------------------Decide PoleColor------------------------------------------------------------------------//
const randomExcept = (arr, excluded) => {
  const i = arr.indexOf(excluded);
  if (i === -1) return arr[Math.floor(Math.random() * arr.length)];
  const r = Math.floor(Math.random() * (arr.length - 1));
  return arr[r + (r >= i)];
};

const allSameColor = (poles) => {const colors = poles.map(getColor); return colors.every(col => col === colors[0]);}

let forcedMove = false
function decidePoleColor(){
  const poles = AllPoles();
  const lastClr = getColor(poles[poles.length-1])
  if (poles.length < PLAYER_INDEX+6) return randomExcept(COLORS,lastClr);// starting, thus avoid "X X" for ease of doing 
  
  if (allSameColor(poles.slice(-3))) forcedMove = true; //now you are forced to move in a certain way to a certain pole! : X 'X' X 'Y' Y 'Z'...
  else if ((!allSameColor(poles.slice(-3,-1))) && (!allSameColor(poles.slice(-2)))) forcedMove = false; // now you could take jump(1)+jump(1) instead of jump(2) i.e., free again
  
  return randomExcept(COLORS, forcedMove ? lastClr : null); //avoid pattern "XXX_forcedtoY_Y"
}




//------------------------------------------------------------------------JUMP------------------------------------------------------------------------//
let moving = false

function jump(step){
  if(moving) return
  moving = true
  stopTimer()

  const targetColor = ColorForPlayer(step)
  const playerColor = getColor(player)

  animateJump(step);
  ScrollWorld(step,()=>{
    setColor(player, targetColor)
    if(playerColor === targetColor) { GameOver("Color Matched"); return}

    updateScore(step)
    updateRewardBar()
    updateDifficulty()
    highlightNextPoles()

    moving = false
    startTimer()
    }
  )
}

function ScrollWorld(step, OnFinish){
  scrollPoles(step * POLE_STEP)

  setTimeout(()=>{
    replacePoles(step)
    AllPoles().forEach(p=>{ p.style.transition = "none"; p.style.transform = "translateX(0)" })
    
    OnFinish()
  }, step * ANIMATION_TIME)
}

function animateJump(step){
  player.style.setProperty("--step", step)
  player.classList.add("jump")
  setTimeout(()=>player.classList.remove("jump"),step * ANIMATION_TIME)
  jumpSound(step)
}






//------------------------------------------------------------------------Game Over/ Score------------------------------------------------------------------------//
function GameOver(reason){
  IsGameOver = true
  gameOverSound()
  player.classList.add("dead")
  document.body.style.animation = "shake .25s"
  updateScore(0)
  setTimeout(()=>{
    gameOverReason.innerText = reason
    finalScore.style.whiteSpace = "pre";
    finalScore.innerText = `Score: ${score}     Best: ${bestScore}`
    gameOverScreen.classList.add("show")
    document.addEventListener("keydown", ()=>location.reload())
  }, ANIMATION_TIME);
}

function updateScore(step){
  score += step;
  scoreText.innerText = score
  animateBump(scoreText)
  if(score > bestScore) {
    animateBump(bestScoreText)
    bestScore = score;
    bestScoreText.innerText = bestScore;
    localStorage.setItem("bestScore", score);
  }
}

function animateBump(el){
  el.classList.add("bump")
  setTimeout(()=>el.classList.remove("bump"), ANIMATION_TIME)
}

function highlightNextPoles(){
  const poles = AllPoles()
  poles.forEach(p=>{ p.classList.remove("next") })
  poles[PLAYER_INDEX+1]?.classList.add("next")
  poles[PLAYER_INDEX+2]?.classList.add("next")
}






//------------------------------------------------------------------------Time------------------------------------------------------------------------//
let timeToMakeMove = 10000;
let moveTimer = null
let timerLoopStarted = false

function startTimer(){
  timerStart = performance.now()
  moveTimer = setTimeout(() => GameOver("time over"), timeToMakeMove)
  timerFill.style.setProperty("--durationToChangeColor", 0)
  timerFill.style.background = "#6df"
  if(!timerLoopStarted){ updateTimerBar(); timerLoopStarted = true}
}

const stopTimer = () => clearTimeout(moveTimer);

const updateDifficulty = () => timeToMakeMove = Math.max(1000, 10000 - score * 80);

function updateTimerBar(){
  if(moveTimer && !IsGameOver) {
    const elapsed = performance.now() - timerStart
    timerFill.style.transform = `scaleX(${Math.max(0, 1 - elapsed / timeToMakeMove)})`
    timerFill.style.setProperty("--durationToChangeColor", timeToMakeMove)
    timerFill.style.background = "#ff4d4d"
  };
  requestAnimationFrame(updateTimerBar)
}




//------------------------------------------------------------------------Controls------------------------------------------------------------------------//
document.addEventListener("keydown", e => {
  if(["Space","ArrowUp"].includes(e.code)) jump(2)
  if(["ArrowRight","ArrowDown"].includes(e.code)) jump(1)
})

if(isTouch) document.addEventListener("touchstart", e => {
  if(e.touches.length > 1) return
  jump(e.touches[0].clientX < window.innerWidth/2 ? 1 : 2)
})
if(!isTouch) {
  document.addEventListener("click", () => jump(1))
  document.addEventListener("contextmenu", (e) => {e.preventDefault(); jump(2)})
}

  




//------------------------------------------------------------------------Audio------------------------------------------------------------------------//
const audioCtx = new (window.AudioContext || window.webkitAudioContext)()
function playNote(freq, start, duration, volume = 0.05, type = "square", freqEnd = null, detune = 0){
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = type;
  osc.detune.value = detune;

  osc.frequency.setValueAtTime(freq, start);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, start + duration);

  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start(start);
  osc.stop(start + duration);
}

const NOTES = {
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  G4: 392.00,
  A4: 440.00
}

function playMusic(delT = 0.2){
  if (!musicEnabled || IsGameOver) return;
  const t = audioCtx.currentTime

  playNote(NOTES.C4, t+0.0, delT)
  playNote(NOTES.E4, t+0.2, delT)
  playNote(NOTES.G4, t+0.4, delT)
  playNote(NOTES.A4, t+0.6, delT)

  playNote(NOTES.G4, t+0.8, delT)
  playNote(NOTES.E4, t+1.0, delT)
  playNote(NOTES.D4, t+1.2, delT)
  playNote(NOTES.C4, t+1.4, delT)
}

function jumpSound(step){
  if (!sfxEnabled) return;
  const t = audioCtx.currentTime;
  const delT = 0.08 + step * 0.07;
          //freq,           start, duration, volume,   type,       freqEnd
  playNote(500 + step * 200,  t,     delT,    delT,   "square", 150 + step * 50);
}

function gameOverSound(){
  if (!sfxEnabled) return;
  const t = audioCtx.currentTime;
          //freq, start, duration, volume,   type,   freqEnd
  playNote(400,     t,      0.8,    0.25, "sawtooth",  60);
}

function rewardSound(){
  if(!sfxEnabled) return;

  const t = audioCtx.currentTime;

  // bass impact
  playNote(110, t, 0.20, 0.10, "sine", 60);

  // ascending notes
  playNote(500, t + 0.02, 0.16, 0.12, "triangle");
  playNote(650, t + 0.08, 0.18, 0.13, "triangle");
  playNote(820, t + 0.14, 0.22, 0.14, "triangle");
  playNote(1100, t + 0.20, 0.28, 0.15, "triangle", 1500);

  // sparkle
  playNote(1600, t + 0.22, 0.20, 0.08, "square", 2100, -6);
  playNote(1600, t + 0.22, 0.20, 0.08, "square", 2100, 6);
}







//------------------------------------------------------------------------rewards------------------------------------------------------------------------//
const palettes = [
  ["#ff3b3b","#3b82ff","#22c55e"], // classic
  ["#ff0055","#00e5ff","#ffe600"], // neon arcade
  ["#ff2e63","#08d9d6","#f9f871"], // synthwave
  ["#ff3b3b","#3b82ff","#22c55e"], // cyberpunk
  ["#ff5400","#ffd500","#ff0054"], // lava
  ["#ff00ff","#00ffff","#ffff00"], // vapor
  ["#ff7ad9","#7affd8","#ffd86b"], // arcade candy
  ["#ff0040","#00ff9d","#4da3ff"], // sharp contrast
]

const backgrounds = [
  "#0f172a",
  "#1a1028",
  "#06281a",
  "#2a0f16",
  "#111",
]

const changePalette = (new_colors) =>  {
  AllPoles().forEach(p => setColor(p, new_colors[COLORS.indexOf(getColor(p))]))
  setColor(player, new_colors[COLORS.indexOf(getColor(player))])
  COLORS = new_colors
}

const Rewards = {
  25: () => player.style.boxShadow = "0 0 12px rgba(255, 255, 255, 0.4)",
  50: () => player.style.outline = "2px solid white",
  100: () => player.style.boxShadow = "0 0 0 2px rgba(255,255,255,0.3), 0 0 0 4px rgba(255,255,255,0.15)",
  other: [
  () => changePalette(randomExcept(palettes,COLORS)),
  () => setColor(document.body, randomExcept(backgrounds, getColor(document.body)))
  ]
}

const milestones = Object.keys(Rewards).map(Number).filter(num => !isNaN(num))
let nextMilestone = Math.floor(Math.max(...milestones) * 1.5);
let next = milestones[0];
function updateRewardBar(){
  if (score >= next){
    rewardSound()
    Rewards[next]?.() ?? Rewards.other[Math.random()*Rewards.other.length]
    next = milestones.find(m => score < m) ?? (score < nextMilestone ? nextMilestone : (nextMilestone += Math.floor(nextMilestone * 0.25)))
  };
  rewardFill.style.transform = `scaleX(${score / next})`;
}



//------------------------------------------------------------------------Background Animation/Particles------------------------------------------------------------------------//
const particles = [];
const numParticles = 60;

function createParticle(){
  const p = document.createElement('div');
  p.className = 'particle';
  document.body.appendChild(p);

  p.x = Math.random() * window.innerWidth;
  p.y = Math.random() * window.innerHeight;
  p.vx = (Math.random() - 0.5) * 0.3;
  p.vy = (Math.random() - 0.5) * 0.3;
  
  p.style.width = p.style.height = 2 + Math.random() * 6 + 'px';
  p.style.background = `rgba(255,255,255,${0.2 + Math.random() * 0.4})`;

  particles.push(p);
}

for (let i = 0; i < numParticles; i++) createParticle();

function animateParticles() {
  for (const p of particles) {
    p.x += p.vx;
    p.y += p.vy;
    // subtle oscillation
    p.vx += (Math.random() - 0.5) * 0.01;
    p.vy += (Math.random() - 0.5) * 0.01;

    if (p.x > window.innerWidth) p.x = 0;
    if (p.x < 0) p.x = window.innerWidth;
    if (p.y > window.innerHeight) p.y = 0;
    if (p.y < 0) p.y = window.innerHeight;

    p.style.left = p.x + 'px';
    p.style.top = p.y + 'px';
  }
  requestAnimationFrame(animateParticles);
}





//------------------------------------------------------------------------Game Setup------------------------------------------------------------------------//
addPoles(VISIBLE_POLES + PLAYER_INDEX * 2)
requestAnimationFrame(()=>{
  const pole = AllPoles()[PLAYER_INDEX]
  player.style.left = pole.offsetLeft + "px"
  setColor(player, getColor(pole))
})

scoreText.innerText = score
bestScoreText.innerText = bestScore
highlightNextPoles()

musicBtn.classList.toggle("off", !musicEnabled)
sfxBtn.classList.toggle("off", !sfxEnabled)


instructions.style.whiteSpace = "pre";
instructions.innerText = isTouch
? "Tap left : Short Jump   |   Tap right : Long Jump"
: "Left Click / → / ↓ : Short Jump   |   Right Click / Space / ↑ : Long Jump"

gameOverScreen.addEventListener("click", ()=>location.reload())

setInterval(() => playMusic(timeToMakeMove/50000),1600)

rewardFill.style.transform = `scaleX(0)`;

animateParticles();

window.addEventListener('resize', () => {
  addPoles(Math.ceil(game.clientWidth / POLE_STEP) + PLAYER_INDEX * 2 - AllPoles().length)
  for (const p of particles) {
    p.x = Math.random() * window.innerWidth;
    p.y = Math.random() * window.innerHeight;
  }
});