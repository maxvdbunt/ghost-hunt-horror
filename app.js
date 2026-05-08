// Global state and constants
const lights = [...Array(5)].map((_, i) => document.getElementById(`light${i + 1}`));
const powerBtn = document.getElementById('powerBtn');
const powerBtnText = document.getElementById('powerBtnText');
const device = document.getElementById('device');
const emfReadout = document.getElementById('emfReadout');
const modeButtons = [...document.querySelectorAll('.mode-btn')];
const deviceViews = [...document.querySelectorAll('.device-view'), ...document.querySelectorAll('.phone-view')];
const laserParticles = document.getElementById('laserParticles');
const backBtn = document.getElementById('backBtn');
const spiritScreen = document.getElementById('spiritScreen');
const spiritStatus = document.getElementById('spiritStatus');
const spiritCircle = document.getElementById('spiritCircle');
const sanityFill = document.getElementById('sanityFill');
const sanityText = document.getElementById('sanityText');
const welcomeMenu = document.getElementById('welcomeMenu');
const welcomeOkBtn = document.getElementById('welcomeOkBtn');
const langToggle = document.getElementById('langToggle');
const ghostHuntOverlay = document.getElementById('ghostHuntOverlay');
const ghPlayer = document.getElementById('ghPlayer');
const ghGhost = document.getElementById('ghGhost');
const ghCloset = document.getElementById('ghCloset');
const ghHint = document.getElementById('ghHint');
const jumpscareOverlay = document.getElementById('jumpscareOverlay');
const jumpscareImg = document.getElementById('jumpscareImg');
const evidenceBtn = document.getElementById('evidenceBtn');
const evidenceMenu = document.getElementById('evidenceMenu');

const cameraView = document.getElementById('cameraView');
const bookView = document.getElementById('bookView');
const bookPage = document.getElementById('bookPage');

let sanity = 100;
let poweredOn = false, currentEmfLevel = 1, lastEmfChange = 0, intervalId = null;
let audioCtx = null, audioCompressor = null, toneOsc = null, toneGain = null, toneLevel = null;
let currentMode = localStorage.getItem('ghostMode') || 'emf';
let laserPermission = true;
let ghostMoveTimer = null, activeGhostIndex = -1, laserParticlesState = [], circlePositions = [];
const allEvidenceTypes = ['emf', 'laser', 'spirit', 'wither', 'freezing', 'writing'];
let correctEvidence = [], witherDead = false, currentTemp = 20, tempTimer = null;
let ghActive = false, ghDead = false, isNL = false, targetX = null, targetY = null;
let ghPlayerX, ghPlayerY, ghGhostX, ghGhostY;
let spiritCooldown = false, spiritActive = false;
let bookPlacedRoom = null, ghostRoom = null;
let laserLocalActive = false;
let laserGhost = { x: 0, y: 0, vx: 0, vy: 0, active: false, manifested: false, manifestTimer: null, sanityTriggered: false };

const ghostResponses = {
  'Are you near?': ['CLOSE', 'FAR', 'BEHIND YOU'],
  'Is a ghost in the room with me?': ['YES', 'I AM LOOKING FOR YOU'],
  'Do you want us to leave?': ['NO STAY', 'LETS GO PLAY'],
  'When did you cross over?': ['ELDER', 'YOUNG'],
  'Where are you?': ['BEHIND YOU', 'CLOSE', 'FAR'],
  'When did you die?': ['ELDER', 'YOUNG'],
  'Give a sign': ['-HUMMING-', 'I ALWAYS COME BACK', 'I AM ALIVE']
};

// Core Functions
function unlockAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    audioCompressor = audioCtx.createDynamicsCompressor();
    audioCompressor.connect(audioCtx.destination);
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

function updateSanity() {
  sanity = Math.max(0, sanity);
  const displaySanity = Math.ceil(sanity);
  sanityFill.style.height = sanity + '%';
  sanityText.textContent = displaySanity + '%';
  
  if (sanity < 30 && Math.random() < 0.1) {
    sanityFill.style.opacity = '0.7';
    setTimeout(() => sanityFill.style.opacity = '1', 100);
  }

  sanityFill.classList.remove('low', 'medium');
  if (sanity > 60) { 
    sanityFill.style.background = 'linear-gradient(to top, #00ff00, #00aa00)'; 
    sanityFill.style.boxShadow = '0 0 15px rgba(0, 255, 0, 0.3)'; 
  }
  else if (sanity > 30) { 
    sanityFill.classList.add('medium');
    sanityFill.style.boxShadow = 'none'; 
    sanityFill.style.background = 'linear-gradient(to top, #ffff00, #aaaa00)';
  }
  else { 
    sanityFill.classList.add('low');
    sanityFill.style.background = 'linear-gradient(to top, #ff0000, #aa0000)';
  }
  
  if (sanity <= 0 && !ghActive && !ghDead) {
    sanity = 0;
    if (!poweredOn) togglePower();
  }
}

function togglePower() {
  unlockAudio(); poweredOn = !poweredOn;
  powerBtn.classList.toggle('active', poweredOn);
  powerBtnText.textContent = poweredOn ? (isNL ? 'AAN' : 'ON') : (isNL ? 'UIT' : 'OFF');
  if (intervalId) { clearInterval(intervalId); intervalId = null; }
  if (poweredOn) { 
    lastEmfChange = 0; 
    updateLights(true); 
    intervalId = setInterval(updateLights, 2500); 
    if (currentMode === 'laser' && laserLocalActive) startGhostMovement();
  } else { 
    updateLights(); 
    stopGhostMovement();
    resetLaserParticles();
  }
}

function updateLights(initial = false) {
  if (!poweredOn) {
    lights.forEach(l => l.classList.remove('on'));
    emfReadout.classList.remove('show');
    stopTone();
    return;
  }

  if (initial) {
    currentEmfLevel = 1;
  } else {
    currentEmfLevel = chooseLevel();
  }

  lights.forEach((l, i) => {
    l.classList.toggle('on', i < currentEmfLevel);
  });

  emfReadout.textContent = `EMF ${currentEmfLevel}`;
  emfReadout.classList.add('show');
  updateTone(currentEmfLevel);
}

function chooseLevel() {
  const hasEmf5 = correctEvidence.includes('emf');
  const r = Math.random();
  if (hasEmf5) {
    if (r < 0.25) return 5;
    if (r < 0.5) return 4;
    return Math.floor(Math.random() * 3) + 1;
  } else {
    if (r < 0.5) return 2;
    if (r < 0.8) return 3;
    if (r < 0.98) return 4;
    return 1;
  }
}

function updateTone(level) {
  if (!audioCtx) return;
  try {
      if (!toneOsc) {
        toneOsc = audioCtx.createOscillator();
        toneGain = audioCtx.createGain();
        toneOsc.type = 'sine';
        toneOsc.connect(toneGain);
        toneGain.connect(audioCompressor || audioCtx.destination);
        toneOsc.start();
      }
      
      const freqMap = { 1: 150, 2: 250, 3: 450, 4: 700, 5: 1100 };
      const gainMap = { 1: 0.02, 2: 0.04, 3: 0.08, 4: 0.15, 5: 0.3 };
      
      toneOsc.frequency.setTargetAtTime(freqMap[level] || 150, audioCtx.currentTime, 0.1);
      toneGain.gain.setTargetAtTime(gainMap[level] || 0.02, audioCtx.currentTime, 0.1);
  } catch (e) { console.error("Audio error:", e); }
}

function stopTone() {
  if (toneOsc) {
    try {
        toneOsc.stop();
        toneOsc.disconnect();
    } catch (e) {}
    toneOsc = null;
    toneGain = null;
  }
}

function setMode(mode) {
  currentMode = mode; localStorage.setItem('ghostMode', mode);
  modeButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.mode === mode));
  backBtn.classList.toggle('visible', mode !== 'emf');
  device.classList.toggle('hidden', mode !== 'emf');
  
  deviceViews.forEach(v => v.classList.remove('active'));
  const activeView = document.getElementById(`${mode}View`);
  if (activeView) activeView.classList.add('active');

  if (mode === 'laser') {
    const perm = document.getElementById('laserPermissionScreen');
    const main = document.getElementById('laserMainScreen');
    if (!laserPermission) {
      perm.style.display = 'flex';
      main.style.display = 'none';
    } else {
      perm.style.display = 'none';
      main.style.display = 'flex';
      spawnLaserParticles();
      if (poweredOn && laserLocalActive) startGhostMovement();
    }
  } else {
    stopGhostMovement();
  }
  
  if (mode === 'spirit' && !spiritActive) setSpiritMode(true);
  if (mode === 'wither') { if (witherDead) witherNow(); }
  
  cameraView.classList.remove('active');
  bookView.classList.remove('active');
}

// Laser Functions
function spawnLaserParticles() {
  if (laserParticles.childElementCount) return;
  circlePositions = []; // Ensure fresh start
  const rings = [30, 60, 90, 120, 150, 180, 210], perRing = [8, 12, 16, 20, 24, 28, 32];
  let total = 0;
  rings.forEach((r, ri) => {
    for (let i = 0; i < perRing[ri]; i++) {
      const a = (i / perRing[ri]) * Math.PI * 2;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      const p = document.createElement('div'); p.className = 'laser-particle';
      p.style.cssText = `position:absolute; width:10px; height:10px; background:#0f0; border-radius:50%; left:calc(50% + ${x}px); top:calc(50% + ${y}px);`;
      laserParticles.appendChild(p);
      circlePositions.push({ x, y, el: p });
      laserParticlesState.push({ el: p, index: total }); total++;
    }
  });
}

function resetLaserParticles() {
    circlePositions.forEach(pos => {
        pos.el.style.background = '#0f0';
        pos.el.style.boxShadow = 'none';
    });
    activeGhostIndex = -1;
}

function toggleLaserLocal() {
    laserLocalActive = !laserLocalActive;
    const btn = document.getElementById('laserLocalToggle');
    const status = document.getElementById('laserStatusText');
    const particles = document.getElementById('laserParticles');
    
    if (btn) btn.classList.toggle('active', laserLocalActive);
    if (status) {
        status.textContent = laserLocalActive ? 'LASER ON' : 'LASER OFF';
        status.style.color = laserLocalActive ? '#0f0' : '#666';
    }
    if (particles) particles.classList.toggle('active', laserLocalActive);

    if (laserLocalActive && poweredOn && currentMode === 'laser') {
        startGhostMovement();
    } else {
        stopGhostMovement();
        resetLaserParticles();
    }
}

function startGhostMovement() { 
    if (!ghostMoveTimer) {
        laserGhost.active = correctEvidence.includes('laser');
        laserGhost.x = (Math.random() - 0.5) * 100;
        laserGhost.y = (Math.random() - 0.5) * 100;
        laserGhost.vx = (Math.random() - 0.5) * 2.5;
        laserGhost.vy = (Math.random() - 0.5) * 2.5;
        laserGhost.sanityTriggered = false;
        laserGhost.manifested = false;
        ghostMoveTimer = setInterval(moveGhost, 50); 
        
        // Initial manifestation after 3 seconds
        function planManifestation(initial = false) {
            if (!ghostMoveTimer) return;
            const waitTime = initial ? 3000 : (3000 + Math.random() * 4000);
            laserGhost.manifestTimer = setTimeout(() => {
                if (!ghostMoveTimer) return;
                laserGhost.manifested = true;
                laserGhost.sanityTriggered = false; // Reset for this manifestation
                // Start manifestation near the center
                laserGhost.x = (Math.random() - 0.5) * 100;
                laserGhost.y = (Math.random() - 0.5) * 100;
                
                setTimeout(() => {
                    laserGhost.manifested = false;
                    planManifestation(false);
                }, 5000 + Math.random() * 3000);
            }, waitTime);
        }
        planManifestation(true);
    }
}

function stopGhostMovement() { 
    clearInterval(ghostMoveTimer); 
    ghostMoveTimer = null; 
    clearTimeout(laserGhost.manifestTimer);
    laserGhost.manifestTimer = null;
    laserGhost.manifested = false;
}

function moveGhost() {
  if (!poweredOn || !laserLocalActive || !circlePositions.length) return;
  
  if (laserGhost.active) {
      laserGhost.x += laserGhost.vx;
      laserGhost.y += laserGhost.vy;

      if (Math.abs(laserGhost.x) > 190) laserGhost.vx *= -1;
      if (Math.abs(laserGhost.y) > 190) laserGhost.vy *= -1;

      laserGhost.vx += (Math.random() - 0.5) * 0.4;
      laserGhost.vy += (Math.random() - 0.5) * 0.4;
      const speed = Math.sqrt(laserGhost.vx**2 + laserGhost.vy**2);
      if (speed > 4) { laserGhost.vx *= 0.8; laserGhost.vy *= 0.8; }
  }

  let anyRed = false;
  circlePositions.forEach(pos => {
      const dx = pos.x - laserGhost.x;
      const dy = pos.y - laserGhost.y;
      const dist = Math.sqrt(dx*dx + dy*dy);
      
      // Increased detection radius and brighter effect
      if (laserGhost.active && laserGhost.manifested && dist < 45) {
          pos.el.style.background = '#f00';
          pos.el.style.boxShadow = '0 0 25px 5px #f00';
          anyRed = true;
      } else {
          pos.el.style.background = '#0f0';
          pos.el.style.boxShadow = 'none';
      }
  });

  if (anyRed && !laserGhost.sanityTriggered) {
      sanity -= 10; // Take exactly 10% sanity when seen
      updateSanity();
      laserGhost.sanityTriggered = true; // Only trigger once per manifestation
  }
}

// Spirit Box Functions
function setSpiritMode(active) {
  spiritActive = active; if (active) { addMessage('Spirit Box ready', 'no-answer'); }
}
function addMessage(text, type = 'user') {
  const div = document.createElement('div'); div.className = 'spirit-msg ' + type;
  div.textContent = text; spiritScreen.appendChild(div); spiritScreen.scrollTop = spiritScreen.scrollHeight;
}
function triggerSpiritResponse(q) {
  if (spiritCooldown) return; spiritCooldown = true;
  spiritStatus.textContent = 'Scanning...';
  spiritCircle.className = 'spirit-circle asking';
  
  // 5 sanity per question
  sanity -= 5;
  updateSanity();

  setTimeout(() => {
    if (correctEvidence.includes('spirit') && Math.random() > 0.3) {
      const res = ghostResponses[q] || ['...']; 
      addMessage(res[Math.floor(Math.random() * res.length)], 'ghost');
      spiritCircle.className = 'spirit-circle answered';
      // 10 sanity if ghost answers
      sanity -= 10;
      updateSanity();
    } else { 
      addMessage('(no response)', 'no-answer'); 
      spiritCircle.className = 'spirit-circle';
    }
    spiritStatus.textContent = 'Spirit Box ready';
    spiritCooldown = false;
    setTimeout(() => { if (!spiritCooldown) spiritCircle.className = 'spirit-circle'; }, 1000);
  }, 1500);
}

// Environment Functions
function witherNow() { 
  witherDead = true; document.getElementById('witherPlant').classList.add('dead'); 
  document.getElementById('witherStatus').textContent = 'The plant has withered!'; 
  document.getElementById('witherStatus').style.color = '#f00';
}

function startTempMonitor() {
  if (tempTimer) return;
  tempTimer = setInterval(() => {
    // ONLY update temperature if we are actively looking at the thermometer
    if (currentMode !== 'freezing') return;

    const isFreezing = correctEvidence.includes('freezing');
    const jitter = (Math.random() - 0.5) * 0.05; // Tiny realistic fluctuation

    if (isFreezing) { 
        // Freezing ghost: drop below 10, down to -3
        if (currentTemp > 10) currentTemp -= 0.8;
        else currentTemp -= 1.2; // Faster drop speed towards -3
        currentTemp = Math.max(-3, currentTemp); 
    }
    else { 
        // Not a freezing ghost: approach 20C and stay at or above 10
        if (currentTemp < 20) {
            currentTemp = Math.min(20, currentTemp + 0.5);
        } else if (currentTemp > 20) {
            currentTemp = Math.max(20, currentTemp - 0.5);
        }
        // Never go below 10 if not a freezing ghost
        if (currentTemp < 10) currentTemp = 10;
    }
    
    // Update display with jitter
    const el = document.getElementById('thermoDisplay'); 
    if (el) { 
        const displayVal = currentTemp + jitter;
        el.textContent = displayVal.toFixed(2) + '°C'; 
        // Visual indicator (red text) if it qualifies as freezing (< 10)
        el.classList.toggle('freezing', currentTemp < 10); 
    }
  }, 1000);
}

// Secret Keybinds
let keyHistory = "";
window.onkeydown = (e) => {
    keyHistory += e.key;
    if (keyHistory.length > 3) keyHistory = keyHistory.slice(-3);
    
    if (keyHistory === "000") {
        const list = document.getElementById('adminEvidenceList');
        list.innerHTML = `ROOM: ${ghostRoom.toUpperCase()}<br><br>` + correctEvidence.map(e => `• ${e}`).join('<br>');
        document.getElementById('adminMenu').classList.add('open');
        keyHistory = "";
    }
    if (keyHistory === "222") {
        document.getElementById('witherTestMenu').classList.add('open');
        keyHistory = "";
    }
    if (keyHistory === "333") {
        document.getElementById('testMenu').classList.add('open');
        keyHistory = "";
    }
    if (keyHistory === "666") {
        startGhostHunt();
        keyHistory = "";
    }
};

// Hunt and Jumpscare
function startGhostHunt() {
  if (ghDead || ghActive) return; ghActive = true; 
  ghostHuntOverlay.classList.add('active');
  
  // Clear old obstacles
  document.querySelectorAll('.gh-obstacle').forEach(o => o.remove());
  ghObstacles = [];

  // Random closet position
  const closetX = 50 + Math.random() * (window.innerWidth - 184);
  const closetY = 50 + Math.random() * (window.innerHeight - 220);
  ghCloset.style.left = closetX + 'px';
  ghCloset.style.top = closetY + 'px';

  // Create obstacles (tables/chairs)
  for (let i = 0; i < 6; i++) {
    const obs = document.createElement('div');
    obs.className = 'gh-obstacle';
    const w = 40 + Math.random() * 60;
    const h = 40 + Math.random() * 60;
    const x = Math.random() * (window.innerWidth - w);
    const y = Math.random() * (window.innerHeight - h);
    
    // Don't spawn on player or closet
    const distToCenter = Math.sqrt((x-window.innerWidth/2)**2 + (y-window.innerHeight/2)**2);
    const distToCloset = Math.sqrt((x-closetX)**2 + (y-closetY)**2);
    if (distToCenter < 100 || distToCloset < 120) { i--; continue; }

    obs.style.width = w + 'px';
    obs.style.height = h + 'px';
    obs.style.left = x + 'px';
    obs.style.top = y + 'px';
    ghostHuntOverlay.appendChild(obs);
    ghObstacles.push({ x, y, w, h });
  }

  // Spawn player in center
  ghPlayerX = window.innerWidth / 2; 
  ghPlayerY = window.innerHeight / 2;
  
  // Spawn ghost at a random edge
  if (Math.random() < 0.5) {
      ghGhostX = Math.random() < 0.5 ? 0 : window.innerWidth;
      ghGhostY = Math.random() * window.innerHeight;
  } else {
      ghGhostX = Math.random() * window.innerWidth;
      ghGhostY = Math.random() < 0.5 ? 0 : window.innerHeight;
  }
  
  ghGhostSpeed = 2.5;
  requestAnimationFrame(updateGhostHunt);
}

let ghGhostSpeed = 2.5;
function updateGhostHunt() {
  if (!ghActive) return;

  // Check if player is in closet
  const cRect = ghCloset.getBoundingClientRect();
  const isHidden = (
      ghPlayerX > cRect.left + 10 && 
      ghPlayerX < cRect.right - 10 && 
      ghPlayerY > cRect.top + 10 && 
      ghPlayerY < cRect.bottom - 10
  );

  if (isHidden) {
      ghActive = false;
      ghostHuntOverlay.classList.remove('active');
      showNotification(isNL ? "Ontsnapt!" : "Escaped!");
      return;
  }

  if (targetX !== null) {
    const dx = targetX - ghPlayerX, dy = targetY - ghPlayerY, dist = Math.sqrt(dx*dx + dy*dy);
    if (dist > 1) { 
        let nextX = ghPlayerX + (dx/dist) * 3.8; 
        let nextY = ghPlayerY + (dy/dist) * 3.8; 

        // Collision with obstacles
        let collision = false;
        for (let obs of ghObstacles) {
            if (nextX > obs.x && nextX < obs.x + obs.w && nextY > obs.y && nextY < obs.y + obs.h) {
                collision = true; break;
            }
        }
        if (!collision) {
            ghPlayerX = nextX; ghPlayerY = nextY;
        }
    }
  }

  // Ghost logic
  const gdx = ghPlayerX - ghGhostX, gdy = ghPlayerY - ghGhostY, gdist = Math.sqrt(gdx*gdx + gdy*gdy);
  if (gdist > 1) { 
      ghGhostX += (gdx/gdist) * ghGhostSpeed; 
      ghGhostY += (gdy/gdist) * ghGhostSpeed; 
  }
  
  ghGhostSpeed += 0.001;

  if (gdist < 22) { 
      ghActive = false; ghDead = true; showJumpscare(); evidenceMenu.classList.add('open'); return; 
  }
  
  ghPlayer.style.left = ghPlayerX + 'px'; ghPlayer.style.top = ghPlayerY + 'px';
  ghGhost.style.left = ghGhostX + 'px'; ghGhost.style.top = ghGhostY + 'px';

  requestAnimationFrame(updateGhostHunt);
}

function showJumpscare() {
  ghostHuntOverlay.classList.remove('active');
  jumpscareOverlay.classList.add('active');
  unlockAudio();
  if (audioCtx) {
      // Scream Effect
      const osc1 = audioCtx.createOscillator();
      const osc2 = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(400, audioCtx.currentTime);
      osc1.frequency.exponentialRampToValueAtTime(50, audioCtx.currentTime + 1.5);
      
      osc2.type = 'square';
      osc2.frequency.setValueAtTime(410, audioCtx.currentTime);
      osc2.frequency.exponentialRampToValueAtTime(60, audioCtx.currentTime + 1.5);
      
      gain.gain.setValueAtTime(0.8, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 1.5);
      
      osc1.connect(gain).connect(audioCtx.destination);
      osc2.connect(gain).connect(audioCtx.destination);
      
      osc1.start(); osc2.start();
      osc1.stop(audioCtx.currentTime + 1.5);
      osc2.stop(audioCtx.currentTime + 1.5);
  }
  setTimeout(() => { jumpscareOverlay.classList.remove('active'); location.reload(); }, 2000);
}

function showNotification(text) {
    const notify = document.createElement('div');
    notify.style.cssText = `position:fixed; top:20px; left:50%; transform:translateX(-50%); background:rgba(0,0,0,0.8); color:#fff; padding:10px 20px; border:1px solid #444; border-radius:5px; z-index:1000000; font-family:monospace;`;
    notify.textContent = text;
    document.body.appendChild(notify);
    setTimeout(() => notify.remove(), 2000);
}

function shuffleArray(arr) { return arr.sort(() => Math.random() - 0.5); }

// Event Listeners
welcomeOkBtn.onclick = () => { welcomeMenu.style.display = 'none'; unlockAudio(); };
powerBtn.onpointerup = togglePower;
modeButtons.forEach(btn => btn.onclick = () => setMode(btn.dataset.mode));

document.getElementById('laserJaBtn').onclick = () => { laserPermission = true; localStorage.setItem('laserPermission', 'yes'); setMode('laser'); };
document.getElementById('laserLocalToggle').onclick = toggleLaserLocal;

document.getElementById('witherCloseBtn').onclick = () => document.getElementById('witherTestMenu').classList.remove('open');
document.getElementById('witherKillBtn').onclick = () => { witherNow(); document.getElementById('witherTestMenu').classList.remove('open'); };

document.querySelectorAll('.room-btn').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.room-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('dropZone').textContent = 'Book placed in ' + btn.dataset.room.toUpperCase();
    bookPlacedRoom = btn.dataset.room;
  };
});

document.querySelector('.spirit-input').onclick = e => { 
  if (spiritCooldown) return; 
  const btn = e.target.closest('[data-q]'); 
  if (btn) { 
    addMessage(btn.dataset.q, 'user'); 
    triggerSpiritResponse(btn.dataset.q); 
  } 
};
evidenceBtn.onclick = () => evidenceMenu.classList.toggle('open');
document.getElementById('closeEvidenceBtn').onclick = () => evidenceMenu.classList.remove('open');
document.querySelectorAll('.evidence-option').forEach(opt => opt.onclick = () => opt.classList.toggle('selected'));
document.getElementById('checkBtn').onclick = () => {
  const sel = [...document.querySelectorAll('.evidence-option.selected')].map(o => o.dataset.evidence);
  if (sel.length !== 3) return alert('Select 3!');
  if (sel.filter(s => correctEvidence.includes(s)).length === 3) alert('Win!'); else alert('Loss!');
  location.reload();
};

ghostHuntOverlay.onpointermove = e => { targetX = e.clientX; targetY = e.clientY; };

// Writing Logic
document.getElementById('cameraBtn').onclick = () => {
    cameraView.classList.add('active');
    // Show orb only if writing is evidence
    const orbs = document.querySelectorAll('.ghost-orb');
    orbs.forEach(orb => orb.style.opacity = '0');
    
    const labels = document.querySelectorAll('.cam-label');
    labels.forEach(label => {
        label.style.left = Math.random() * 60 + 5 + '%';
        label.style.top = Math.random() * 60 + 5 + '%';
    });

    if (correctEvidence.includes('writing')) {
        const roomOrb = cameraView.querySelector(`[data-room="${ghostRoom}"] .ghost-orb`);
        if (roomOrb) {
            roomOrb.style.opacity = '0.8';
            roomOrb.style.left = Math.random() * 70 + 15 + '%';
            roomOrb.style.top = Math.random() * 70 + 15 + '%';
        }
    }
};

cameraView.onclick = () => cameraView.classList.remove('active');

document.getElementById('placeBookBtn').onclick = () => {
    if (!bookPlacedRoom) return showNotification('Select a room first!');
    showNotification('Book placed in ' + bookPlacedRoom.toUpperCase());
};

document.getElementById('viewBookBtn').onclick = () => {
    bookView.classList.add('active');
    if (bookPlacedRoom === ghostRoom && correctEvidence.includes('writing')) {
        bookPage.textContent = 'HEELP... I AM HERE...';
    } else {
        bookPage.textContent = '(empty)';
    }
};

bookView.onclick = () => bookView.classList.remove('active');

document.getElementById('adminClose').onclick = () => document.getElementById('adminMenu').classList.remove('open');

// Sanity Menu Listeners
document.querySelectorAll('[data-sanity]').forEach(btn => {
  btn.onclick = () => {
    sanity = parseInt(btn.dataset.sanity);
    updateSanity();
    document.getElementById('sanityMenu').classList.remove('open');
  };
});
document.getElementById('sanityClose').onclick = () => document.getElementById('sanityMenu').classList.remove('open');

let sanityTaps = 0;
document.querySelector('.sanity-label').onclick = () => {
  sanityTaps++;
  if (sanityTaps >= 5) {
    document.getElementById('sanityMenu').classList.add('open');
    sanityTaps = 0;
  }
};

// Passive sanity drain
setInterval(() => {
  if (!ghActive && !ghDead && poweredOn) {
    let drain = 0.2; // Base drain
    
    // EMF Level dependent drain
    if (currentMode === 'emf') {
      const emfDrainMap = { 1: 0, 2: 1, 3: 3, 4: 6, 5: 10 };
      drain = emfDrainMap[currentEmfLevel] || 0;
    } else if (currentMode === 'freezing') {
      drain = 1; // Temps takes 1 sanity per second
    } else if (currentMode === 'writing' && cameraView.classList.contains('active')) {
      drain = 2; // Camera takes 2 sanity per second
    } else {
      // Base drain for other tools (Laser, Spirit, Wither)
      drain = 0.5; 
    }
    
    sanity -= drain;
    updateSanity();

    if (sanity < 50 && Math.random() < (50 - sanity) * 0.003) {
      triggerHallucination();
    }
  }

  // Wither Logic: If wither is evidence, have a chance to trigger every second
  if (correctEvidence.includes('wither') && !witherDead && !ghDead) {
      // 3% chance per second (average 33 seconds to wither)
      if (Math.random() < 0.03) {
          witherNow();
      }
  }
}, 1000);

// Ghost Hunt Trigger
setInterval(() => { 
  if (!ghActive && !ghDead) {
    const huntChance = (100 - sanity) * 0.0004;
    const forceHunt = sanity === 0 ? 0.1 : 0; 
    if (Math.random() < huntChance || Math.random() < forceHunt) {
      startGhostHunt(); 
    }
  }
}, 3000);

function triggerHallucination() {
  const container = document.getElementById('hallucinationContainer');
  if (!container) return;
  const hall = document.createElement('div');
  const type = Math.random();
  
  if (type < 0.4) {
    const rf = document.getElementById('redFlash');
    if (rf) {
      rf.classList.add('active');
      setTimeout(() => rf.classList.remove('active'), 150);
    }
  } else if (type < 0.7) {
    hall.style.cssText = `position:absolute; width:150px; height:250px; background:rgba(0,0,0,0.7); filter:blur(30px); left:${Math.random()*80}%; top:${Math.random()*80}%; opacity:0; transition:opacity 0.8s; pointer-events:none; z-index:500;`;
    container.appendChild(hall);
    setTimeout(() => hall.style.opacity = '0.5', 10);
    setTimeout(() => hall.style.opacity = '0', 1200);
    setTimeout(() => hall.remove(), 2500);
  } else {
    const texts = ['KIJK ACHTER JE', 'GA WEG', 'IK ZIE JE', 'HELP'];
    hall.style.cssText = `position:absolute; color:rgba(255,0,0,0.3); font-size:32px; left:${Math.random()*80}%; top:${Math.random()*80}%; pointer-events:none; font-family:serif; text-shadow:0 0 10px rgba(0,0,0,0.5); z-index:500;`;
    hall.textContent = texts[Math.floor(Math.random()*texts.length)];
    container.appendChild(hall);
    setTimeout(() => hall.remove(), 2000);
  }
}

backBtn.onclick = () => setMode('emf');

const translations = {
  en: {
    title: "WELCOME<br>TO THE HUNT",
    welcome: "The ghost hunting game!",
    goal: "🎯 GOAL: Find 3 of 6 Evidence proofs!",
    howToPlayTitle: "📱 HOW TO PLAY:",
    howToPlay: `<p><strong style="color:#00bfff;">🔴 EMF 5:</strong> Check for red light 5 on the device.</p>
                <p><strong style="color:#00ff00;">🟢 LASER:</strong> Look for a RED dot in the green grid.</p>
                <p><strong style="color:#ff3333;">🔵 SPIRIT:</strong> Ask questions, listen for a ghostly reply.</p>
                <p><strong style="color:#8b5a2b;">🟤 WITHER:</strong> Watch if the plant turns dark and dies.</p>
                <p><strong style="color:#00ffff;">❄️ FREEZING:</strong> Check if temperature drops below 0°C.</p>
                <p><strong style="color:#cccccc;">📝 WRITING:</strong> Check the book for ghostly messages.</p>`,
    evidenceTitle: "📂 EVIDENCE BUTTON:",
    evidenceText: "Mark found evidence in the menu. Select <strong>3 correct</strong> proofs to win the game!",
    ghostHuntTitle: "💀 GHOST HUNT:",
    ghostHuntText: `<p>⚠️ <strong>Danger:</strong> Low sanity = Ghost Attacks!</p>
                    <p>🚪 <strong>Survival:</strong> Find the dark CLOSET to hide from the ghost!</p>`,
    startBtn: "START GAME",
    powerOff: "OFF",
    back: "BACK",
    evidence: "Evidence",
    check: "Check",
    laserYes: "Yes",
    laserStatus: "LASER OFF",
    tempStatus: "TEMP SCAN",
    ghHint: "RUN. Hide in the closet.",
    spiritBtns: { near: "Near?", room: "Room?", leave: "Leave?", cross: "Cross?", where: "Where?", died: "Died?", sign: "Give a sign" }
  },
  nl: {
    title: "WELKOM<br>BIJ DE JACHT",
    welcome: "Het ghost hunting spel!",
    goal: "🎯 DOEL: Vind 3 van de 6 bewijzen!",
    howToPlayTitle: "📱 HOE TE SPELEN:",
    howToPlay: `<p><strong style="color:#00bfff;">🔴 EMF 5:</strong> Check voor rood licht 5 op het apparaat.</p>
                <p><strong style="color:#00ff00;">🟢 LASER:</strong> Zoek naar een RODE stip in het groene grid.</p>
                <p><strong style="color:#ff3333;">🔵 SPIRIT:</strong> Stel vragen, luister naar een antwoord.</p>
                <p><strong style="color:#8b5a2b;">🟤 WITHER:</strong> Kijk of de plant donker wordt en dood gaat.</p>
                <p><strong style="color:#00ffff;">❄️ FREEZING:</strong> Check of de temperatuur onder 0°C zakt.</p>
                <p><strong style="color:#cccccc;">📝 WRITING:</strong> Check het boek voor berichten van de geest.</p>`,
    evidenceTitle: "📂 BEWIJS KNOP:",
    evidenceText: "Markeer gevonden bewijs in het menu. Selecteer <strong>3 juiste</strong> bewijzen om te winnen!",
    ghostHuntTitle: "💀 GHOST HUNT:",
    ghostHuntText: `<p>⚠️ <strong>Gevaar:</strong> Lage sanity = Geest valt aan!</p>
                    <p>🚪 <strong>Overleven:</strong> Zoek de donkere KAST om je te verstoppen!</p>`,
    startBtn: "START SPEL",
    powerOff: "UIT",
    back: "TERUG",
    evidence: "Bewijs",
    check: "Controleer",
    laserYes: "Ja",
    laserStatus: "LASER UIT",
    tempStatus: "TEMP SCAN",
    ghHint: "RENNEN. Verstop je in de kast.",
    spiritBtns: { near: "Dichtbij?", room: "Kamer?", leave: "Weggaan?", cross: "Oversteek?", where: "Waar?", died: "Dood?", sign: "Geef een teken" }
  }
};

function updateLanguage() {
  const t = isNL ? translations.nl : translations.en;
  document.getElementById('titleText').innerHTML = t.title;
  document.getElementById('welcomeText').textContent = t.welcome;
  document.getElementById('goalText').textContent = t.goal;
  document.getElementById('howToPlayTitle').textContent = t.howToPlayTitle;
  document.getElementById('howToPlayText').innerHTML = t.howToPlay;
  document.getElementById('evidenceTitle').textContent = t.evidenceTitle;
  document.getElementById('evidenceText').textContent = t.evidenceText;
  document.getElementById('ghostHuntTitle').textContent = t.ghostHuntTitle;
  document.getElementById('ghostHuntText').innerHTML = t.ghostHuntText;
  welcomeOkBtn.textContent = t.startBtn;
  powerBtnText.textContent = poweredOn ? (isNL ? 'AAN' : 'ON') : (isNL ? 'UIT' : 'OFF');
  backBtn.textContent = t.back;
  evidenceBtn.textContent = t.evidence;
  document.getElementById('checkBtn').textContent = t.check;
  document.getElementById('laserJaBtn').textContent = t.laserYes;
  document.getElementById('laserStatusText').textContent = laserLocalActive ? (isNL ? 'LASER AAN' : 'LASER ON') : (isNL ? 'LASER UIT' : 'LASER OFF');
  document.getElementById('tempStatus').textContent = t.tempStatus;
  ghHint.textContent = t.ghHint;
  langToggle.textContent = isNL ? 'EN' : 'NL';

  const sBtns = document.querySelectorAll('.spirit-btn');
  if (sBtns.length >= 7) {
      sBtns[0].textContent = t.spiritBtns.near;
      sBtns[1].textContent = t.spiritBtns.room;
      sBtns[2].textContent = t.spiritBtns.leave;
      sBtns[3].textContent = t.spiritBtns.cross;
      sBtns[4].textContent = t.spiritBtns.where;
      sBtns[5].textContent = t.spiritBtns.died;
      sBtns[6].textContent = t.spiritBtns.sign;
  }
}

langToggle.onclick = () => { isNL = !isNL; updateLanguage(); };

// EMF Test Menu Listeners
document.querySelectorAll('#testMenu [data-level]').forEach(btn => {
  btn.onclick = () => {
    currentEmfLevel = parseInt(btn.dataset.level);
    lights.forEach((l, i) => l.classList.toggle('on', i < currentEmfLevel));
    emfReadout.textContent = `EMF ${currentEmfLevel}`;
    updateTone(currentEmfLevel);
  };
});
document.getElementById('testClose').onclick = () => document.getElementById('testMenu').classList.remove('open');
document.getElementById('soundTest').onclick = () => {
    unlockAudio();
    updateTone(currentEmfLevel);
    setTimeout(stopTone, 1000);
};

// Init
correctEvidence = shuffleArray(allEvidenceTypes).slice(0, 3);
ghostRoom = ['bathroom', 'bedroom', 'living', 'kitchen'][Math.floor(Math.random() * 4)];
setMode(currentMode);
updateLanguage();
updateSanity();
startTempMonitor();
