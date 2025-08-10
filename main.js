// Ben 10 Web Prototype - three.js
(() => {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x08101a, 0.02);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  document.getElementById('container').appendChild(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.set(6, 6, 10);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enablePan = false; controls.enableZoom = false; controls.maxPolarAngle = Math.PI / 2.2;
  controls.target.set(0,1,0);

  // LIGHTS
  const hemi = new THREE.HemisphereLight(0xbfe6ff, 0x080820, 0.6);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 0.9);
  dir.position.set(10, 20, 10); dir.castShadow = true;
  dir.shadow.mapSize.set(1024,1024);
  scene.add(dir);

  // GROUND
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(200,200),
    new THREE.MeshStandardMaterial({ color: 0x223322 })
  );
  ground.rotation.x = -Math.PI/2; ground.receiveShadow = true; scene.add(ground);

  // SIMPLE GRID OBJECTS (buildings / props)
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x334455 });
  for(let i=0;i<30;i++){
    const b = new THREE.Mesh(new THREE.BoxGeometry(1+Math.random()*2,1+Math.random()*4,1+Math.random()*2), boxMat);
    b.position.set((Math.random()-0.5)*60, b.geometry.parameters.height/2, (Math.random()-0.5)*60);
    b.castShadow = true; b.receiveShadow = true; scene.add(b);
  }

  // ALIENS DATA
  const ALIENS = [
    { id:'heatblast', name:'Heatblast', color:0xff8a00, speed:6, attack:25 },
    { id:'fourarms', name:'Four Arms', color:0xff2e6d, speed:4, attack:40 },
    { id:'xlr8', name:'XLR8', color:0x00ccff, speed:10, attack:15 },
    { id:'diamondhead', name:'Diamondhead', color:0x66d6a6, speed:3, attack:45 }
  ];

  // UI elements
  const alienButtons = document.getElementById('alienButtons');
  const currentAlienEl = document.getElementById('currentAlien');
  const messageEl = document.getElementById('message');
  const hpFill = document.getElementById('hpFill');

  let unlocked = [ALIENS[0].id]; // start with Heatblast unlocked
  let currentAlien = ALIENS[0];

  // create buttons
  ALIENS.forEach(a => {
    const b = document.createElement('button');
    b.className = 'button ' + (unlocked.includes(a.id) ? '' : 'locked');
    b.innerText = a.name;
    b.onclick = () => {
      if (!unlocked.includes(a.id)) {
        setMessage(a.name + ' is locked.');
        return;
      }
      currentAlien = a; currentAlienEl.innerText = a.name; setMessage('Switched to ' + a.name);
    };
    alienButtons.appendChild(b);
    a._btn = b;
  });

  function updateButtons() {
    ALIENS.forEach(a => {
      if (a._btn) a._btn.className = 'button ' + (unlocked.includes(a.id) ? '' : 'locked');
    });
  }

  function setMessage(t){ messageEl.innerText = t; }

  // PLAYER (simple capsule)
  const player = new THREE.Mesh(new THREE.CylinderGeometry(0.6,0.6,1.6,16), new THREE.MeshStandardMaterial({color:currentAlien.color}));
  player.castShadow = true; player.receiveShadow = true; player.position.set(0,0.8,0); scene.add(player);

  // Add a small marker for direction
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.35,16,16), new THREE.MeshStandardMaterial({color:0xffffcc}));
  head.position.set(0,0.8+0.75,0); scene.add(head);

  // Albedo boss (box)
  const boss = new THREE.Mesh(new THREE.BoxGeometry(2,3,1.2), new THREE.MeshStandardMaterial({color:0xaaffff}));
  boss.castShadow = true; boss.receiveShadow = true; boss.position.set(10,1.5,-10); scene.add(boss);
  boss.userData.maxHP = 200; boss.userData.hp = 200;

  // Simple HUD HP update
  function updateHP() {
    const v = Math.max(0, boss.userData.hp) / boss.userData.maxHP * 100;
    hpFill.style.width = v + '%';
  }
  updateHP();

  // Controls & movement variables
  const keys = {};
  window.addEventListener('keydown', (e)=> keys[e.key.toLowerCase()] = true);
  window.addEventListener('keyup', (e)=> keys[e.key.toLowerCase()] = false);

  let velocityY = 0;
  const GRAV = -9.8;
  const jumpImpulse = 6.0;
  const clock = new THREE.Clock();

  function movePlayer(delta) {
    // direction based on camera forward
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir); dir.y = 0; dir.normalize();
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0), dir).normalize();

    let forward = 0, rightInput = 0;
    if (keys['w']) forward = 1; if (keys['s']) forward = -1;
    if (keys['a']) rightInput = -1; if (keys['d']) rightInput = 1;

    const speed = currentAlien.speed;
    const moveVec = new THREE.Vector3();
    moveVec.addScaledVector(dir, forward * speed * delta);
    moveVec.addScaledVector(right, rightInput * speed * delta);

    player.position.add(moveVec);
    head.position.x = player.position.x; head.position.z = player.position.z;

    // gravity
    velocityY += GRAV * delta;
    player.position.y += velocityY * delta;
    if (player.position.y < 0.8) { player.position.y = 0.8; velocityY = 0; }
    head.position.y = player.position.y + 0.75;

    // face movement
    if (moveVec.length() > 0.001) {
      const look = moveVec.clone().normalize();
      player.lookAt(player.position.clone().add(look));
    }
  }

  // attack logic (J key)
  function attack() {
    const damage = currentAlien.attack;
    // simple distance check to boss
    const d = player.position.distanceTo(boss.position);
    if (d <= 3.5) {
      boss.userData.hp = Math.max(0, boss.userData.hp - damage);
      setMessage(`You hit Albedo for ${damage} damage!`);
      updateHP();
      if (boss.userData.hp <= 0) {
        const pick = unlockRandomAlien();
        if (pick) setMessage(`Albedo defeated! ${pick.name} unlocked.`);
        else setMessage('Albedo defeated! All aliens unlocked.');
        // reset boss after delay
        setTimeout(()=>{ boss.userData.hp = boss.userData.maxHP; updateHP(); boss.position.set(10,1.5,-10); }, 1500);
      }
    } else {
      setMessage('Attack missed. Get closer to Albedo.');
    }
  }

  function unlockRandomAlien() {
    const locked = ALIENS.filter(a=> !unlocked.includes(a.id));
    if (locked.length === 0) return null;
    const pick = locked[Math.floor(Math.random()*locked.length)];
    unlocked.push(pick.id);
    updateButtons();
    return pick;
  }

  // allow switching color of player when switching alien
  function applyCurrentAlienVisuals() {
    player.material.color.setHex(currentAlien.color);
  }

  // Camera follow
  function cameraFollow() {
    const target = new THREE.Vector3(player.position.x + 6, player.position.y + 6, player.position.z + 8);
    camera.position.lerp(target, 0.08);
    camera.lookAt(player.position);
  }

  // boss AI simple: patrol back and forth and occasionally move toward player
  let bossTimer = 0;
  function updateBoss(delta) {
    bossTimer += delta;
    boss.position.x = 10 + Math.sin(Date.now()/1000) * 6;
    // if close to player, move slightly toward player
    const d = boss.position.distanceTo(player.position);
    if (d < 12) {
      const dirToPlayer = player.position.clone().sub(boss.position).normalize();
      boss.position.add(dirToPlayer.multiplyScalar(Math.min(2*delta, 0.5)));
    }
  }

  // main loop
  function animate() {
    const delta = Math.min(0.05, clock.getDelta());
    movePlayer(delta);
    cameraFollow();
    updateBoss(delta);
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  animate();

  // input events for jump and attack
  window.addEventListener('keydown', (e)=>{
    if (e.code === 'Space') {
      if (Math.abs(player.position.y - 0.8) < 0.02) velocityY = jumpImpulse;
    }
    if (e.key.toLowerCase() === 'j') attack();
  });

  // resize handling
  window.addEventListener('resize', ()=>{
    camera.aspect = window.innerWidth/window.innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // initial visuals
  applyCurrentAlienVisuals();

  // expose some debug functions to console for testing
  window.__ben10 = { unlockRandomAlien, attack, getBoss: ()=>boss };

})();