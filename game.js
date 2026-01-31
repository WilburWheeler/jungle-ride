let scene, camera, renderer, riderGroup, clock;
let currentPower = 0, currentCadence = 0;
let riderSpeed = 0, totalDistance = 0, startTime = null;

// World Generation State
let activeChunks = [];
const CHUNK_LENGTH = 50; // Meters per road segment
const VISIBLE_CHUNKS = 12; // How far we can see
let currentChunkIndex = 0;

window.addEventListener('load', () => {
    const btn = document.getElementById('enter-btn');
    if(btn) {
        btn.onclick = () => {
            document.getElementById('setup-screen').style.display = 'none';
            document.getElementById('hud-container').style.display = 'flex';
            startTime = Date.now();
        };
    }
});

init();
animate();

function init() {
    // 1. Scene Setup
    scene = new THREE.Scene();
    // Dark Jungle Fog
    scene.background = new THREE.Color(0x102010); 
    scene.fog = new THREE.FogExp2(0x102010, 0.015);
    
    clock = new THREE.Clock();
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.appendChild(renderer.domElement);

    camera = new THREE.PerspectiveCamera(60, window.innerWidth/window.innerHeight, 0.1, 1000);

    // 2. Realistic Lighting
    const ambient = new THREE.HemisphereLight(0x88ff88, 0x222222, 0.6); // Greenish skylight
    scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xfffaed, 1.2);
    sun.position.set(50, 80, -30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.far = 200;
    sun.shadow.camera.left = -50;
    sun.shadow.camera.right = 50;
    sun.shadow.camera.top = 50;
    sun.shadow.camera.bottom = -50;
    scene.add(sun);

    // 3. Build Rider (Dolan DF4 Style)
    riderGroup = new THREE.Group();
    const bikeMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3, metalness: 0.8 });
    
    // Frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 1.1), bikeMat);
    frame.position.y = 0.6;
    riderGroup.add(frame);
    
    // Wheels
    const wheelGeo = new THREE.TorusGeometry(0.35, 0.04, 16, 32);
    const fw = new THREE.Mesh(wheelGeo, bikeMat);
    fw.position.set(0, 0.35, 0.6); fw.rotation.y = Math.PI/2;
    riderGroup.add(fw);
    const rw = fw.clone(); rw.position.z = -0.6;
    riderGroup.add(rw);

    // Rider
    const bodyMat = new THREE.MeshStandardMaterial({color: 0x222222}); // Black Kit
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.1, 0.6), bodyMat);
    body.position.set(0, 1.0, -0.1); body.rotation.x = 0.5;
    riderGroup.add(body);

    riderGroup.castShadow = true;
    scene.add(riderGroup);

    // 4. Initial World Generation
    for(let i=0; i<VISIBLE_CHUNKS; i++) {
        spawnChunk(i * -CHUNK_LENGTH);
    }
}

function spawnChunk(zPosition) {
    const chunk = new THREE.Group();
    chunk.position.z = zPosition;
    
    // Determine Type: Every 10th chunk is a BRIDGE (10 * 50m = every 500m)
    // We use Math.abs to handle negative Z logic
    const chunkIndex = Math.abs(Math.round(zPosition / CHUNK_LENGTH));
    const isBridge = (chunkIndex % 20) >= 15; // 250m Bridge every 1km loop

    if (isBridge) {
        createBridge(chunk);
    } else {
        createJungle(chunk);
    }

    scene.add(chunk);
    activeChunks.push(chunk);
}

function createJungle(chunk) {
    // Road
    const road = new THREE.Mesh(
        new THREE.PlaneGeometry(8, CHUNK_LENGTH),
        new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.z = -CHUNK_LENGTH / 2;
    road.receiveShadow = true;
    chunk.add(road);

    // Ground (Dirt/Grass)
    const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(200, CHUNK_LENGTH),
        new THREE.MeshStandardMaterial({ color: 0x1a2610, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.z = -CHUNK_LENGTH / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    chunk.add(ground);

    // Trees (Procedural)
    for(let i=0; i<15; i++) { // 15 trees per chunk
        const x = (Math.random() > 0.5 ? 1 : -1) * (5 + Math.random() * 40);
        const z = -Math.random() * CHUNK_LENGTH;
        const scale = 0.8 + Math.random() * 1.5;

        const tree = new THREE.Group();
        // Trunk
        const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.4 * scale, 0.6 * scale, 4 * scale, 6),
            new THREE.MeshStandardMaterial({ color: 0x3d2817 })
        );
        trunk.position.y = 2 * scale;
        tree.add(trunk);
        // Leaves
        const leaves = new THREE.Mesh(
            new THREE.ConeGeometry(3 * scale, 8 * scale, 8),
            new THREE.MeshStandardMaterial({ color: 0x0f2e0f })
        );
        leaves.position.y = 6 * scale;
        tree.add(leaves);

        tree.position.set(x, 0, z);
        tree.castShadow = true;
        chunk.add(tree);
    }
}

function createBridge(chunk) {
    // Road Deck (Concrete)
    const deck = new THREE.Mesh(
        new THREE.BoxGeometry(8, 0.5, CHUNK_LENGTH),
        new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4 })
    );
    deck.position.z = -CHUNK_LENGTH / 2;
    deck.position.y = 0;
    deck.receiveShadow = true;
    chunk.add(deck);

    // Water Below
    const water = new THREE.Mesh(
        new THREE.PlaneGeometry(300, CHUNK_LENGTH),
        new THREE.MeshStandardMaterial({ color: 0x004466, metalness: 0.8, roughness: 0.1 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -10, -CHUNK_LENGTH / 2);
    chunk.add(water);

    // Railings
    for(let z=0; z<CHUNK_LENGTH; z+=5) {
        const postL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.5, 0.2), new THREE.MeshStandardMaterial({color: 0x555555}));
        postL.position.set(-4.2, 1, -z);
        chunk.add(postL);
        const postR = postL.clone();
        postR.position.x = 4.2;
        chunk.add(postR);
    }
    
    // Suspension Cables (Simplified)
    const cableGeo = new THREE.BoxGeometry(0.1, 0.1, CHUNK_LENGTH);
    const cableL = new THREE.Mesh(cableGeo, new THREE.MeshStandardMaterial({color: 0x333333}));
    cableL.position.set(-4.2, 2.0, -CHUNK_LENGTH/2);
    chunk.add(cableL);
    const cableR = cableL.clone();
    cableR.position.x = 4.2;
    chunk.add(cableR);
}

function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();

    if (startTime) {
        // Physics
        let targetSpeed = currentPower > 0 ? Math.pow(currentPower, 0.35) * 2.0 : 0;
        riderSpeed += (targetSpeed - riderSpeed) * (delta * 1.5);
        
        // Move Rider Forward (Negative Z)
        riderGroup.position.z -= riderSpeed * delta;
        totalDistance += riderSpeed * delta;

        // Infinite World Logic
        // If rider passes the start of the second chunk, recycle the first one
        const riderChunkZ = Math.floor(Math.abs(riderGroup.position.z) / CHUNK_LENGTH);
        
        if (riderChunkZ > currentChunkIndex) {
            // Remove old chunk
            const oldChunk = activeChunks.shift();
            scene.remove(oldChunk);
            
            // Add new chunk at the far end
            const newZ = (currentChunkIndex + VISIBLE_CHUNKS) * -CHUNK_LENGTH;
            spawnChunk(newZ);
            
            currentChunkIndex++;
        }

        // Camera Follow (Locked)
        const camOffset = new THREE.Vector3(0, 3.0, 7.0); // High chase cam
        camera.position.copy(riderGroup.position).add(camOffset);
        camera.lookAt(riderGroup.position.x, riderGroup.position.y + 1.5, riderGroup.position.z - 10);
        
        // Slight bike wobble for realism
        riderGroup.rotation.z = Math.sin(Date.now() * 0.005) * 0.02;

        updateHUD();
    }
    renderer.render(scene, camera);
}

function updateHUD() {
    document.getElementById('val-power').innerText = Math.round(currentPower);
    document.getElementById('val-cadence').innerText = Math.round(currentCadence);
    document.getElementById('val-speed').innerText = (riderSpeed * 3.6).toFixed(1);
    document.getElementById('val-dist').innerText = (totalDistance / 1000).toFixed(2);
    
    const elapsed = Math.floor((Date.now() - startTime) / 1000);
    const m = Math.floor(elapsed / 60).toString().padStart(2, '0');
    const s = (elapsed % 60).toString().padStart(2, '0');
    document.getElementById('val-time').innerText = `${m}:${s}`;
}

window.setBikeData = (p, c) => { currentPower = p; currentCadence = c; };