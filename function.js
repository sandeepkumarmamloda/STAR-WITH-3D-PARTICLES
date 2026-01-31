import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const canvas = document.querySelector("canvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050515);
scene.fog = new THREE.Fog(0x050515, 10, 25);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth/window.innerHeight, 0.1, 100);
camera.position.z = 10;
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

// --- Star points ---
function makeStarPoints(radiusOuter=2, radiusInner=0.85, points=5) {
    const verts = [];
    const step = Math.PI / points;
    for(let i=0;i<points*2;i++){
        const r = i%2===0 ? radiusOuter : radiusInner;
        const a = i*step - Math.PI/2;
        verts.push([Math.cos(a)*r, Math.sin(a)*r]);
    }
    return verts;
}

function isPointInStar(x, y, verts){
    let inside = false;
    for(let i=0,j=verts.length-1;i<verts.length;j=i++){
        const xi = verts[i][0], yi = verts[i][1];
        const xj = verts[j][0], yj = verts[j][1];
        const intersect = (yi>y)!==(yj>y) && x < (xj-xi)*(y-yi)/(yj-yi)+xi;
        if(intersect) inside = !inside;
    }
    return inside;
}

// --- Particles ---
const PARTICLE_COUNT = 12000;
const positions = new Float32Array(PARTICLE_COUNT*3);
const colors = new Float32Array(PARTICLE_COUNT*3);
const spherePositions = [];
const starPositions = [];
const starVerts = makeStarPoints(2,0.85,5);

const color1 = new THREE.Color(0x8affff);
const color2 = new THREE.Color(0xff8aee);
const tempColor = new THREE.Color();

// Precompute particle positions
for(let i=0;i<PARTICLE_COUNT;i++){
    // Sphere
    const r = 5 * Math.cbrt(Math.random());
    const theta = Math.random()*Math.PI*2;
    const phi = Math.acos(Math.random()*2-1);
    const sx = r*Math.sin(phi)*Math.cos(theta);
    const sy = r*Math.sin(phi)*Math.sin(theta);
    const sz = r*Math.cos(phi);
    spherePositions.push([sx,sy,sz]);

    // Star: random point inside star
    let fx, fy;
    let attempts = 0;
    do{
        fx = (Math.random()-0.5)*4;
        fy = (Math.random()-0.5)*4;
        attempts++;
        if(attempts>50) break;
    }while(!isPointInStar(fx, fy, starVerts));
    const fz = (Math.random()-0.5)*0.2;
    starPositions.push([fx, fy, fz]);

    // Color based on Y
    if(fy>0) tempColor.copy(color1); else tempColor.copy(color2);
    colors[i*3] = tempColor.r;
    colors[i*3+1] = tempColor.g;
    colors[i*3+2] = tempColor.b;

    // Start at sphere
    positions[i*3]=sx;
    positions[i*3+1]=sy;
    positions[i*3+2]=sz;
}

// --- Buffer Geometry ---
const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions,3));
geometry.setAttribute('color', new THREE.BufferAttribute(colors,3));
const material = new THREE.PointsMaterial({ size:0.04, transparent:true, opacity:0.9, blending:THREE.AdditiveBlending, vertexColors:true });
const points = new THREE.Points(geometry, material);
scene.add(points);

// --- Wave offsets ---
const particleOffsets = [];
for(let i=0;i<PARTICLE_COUNT;i++){
    particleOffsets.push({
        ampX: 0.05 + Math.random()*0.05,
        ampY: 0.05 + Math.random()*0.05,
        ampZ: 0.05 + Math.random()*0.05,
        freq: 1 + Math.random()*2,
        phase: Math.random()*Math.PI*2
    });
}

// --- Animate ---
let progress = 0;
let direction = 1;
const speed = 0.004;
const holdFrames = 60;
let holdCounter = 0;

function animate(){
    requestAnimationFrame(animate);
    const pos = geometry.attributes.position.array;
    const time = performance.now()*0.001;

    // --- Star spike appear/disappear logic ---
    if(direction===1){ progress+=speed; if(progress>=1){ progress=1; direction=0; holdCounter=0; } }
    else if(direction===-1){ progress-=speed; if(progress<=0){ progress=0; direction=1; } }
    else if(direction===0){ holdCounter++; if(holdCounter>=holdFrames) direction=-1; }

    const smoothProgress = THREE.MathUtils.smoothstep(progress,0,1);

    for(let i=0;i<PARTICLE_COUNT;i++){
        const s = spherePositions[i];
        const f = starPositions[i];

        // Interpolation
        let x = THREE.MathUtils.lerp(s[0], f[0], smoothProgress);
        let y = THREE.MathUtils.lerp(s[1], f[1], smoothProgress);
        let z = THREE.MathUtils.lerp(s[2], f[2], smoothProgress);

        // Wave / flame motion
        const o = particleOffsets[i];
        const flame = 0.3 + 0.7*Math.sin(time*3 + i*0.01); // dynamic wave
        x += Math.sin(time*o.freq + o.phase)*o.ampX*flame;
        y += Math.cos(time*o.freq + o.phase)*o.ampY*flame;
        z += Math.sin(time*o.freq*0.5 + o.phase)*o.ampZ*flame;

        pos[i*3] = x;
        pos[i*3+1] = y;
        pos[i*3+2] = z;
    }

    geometry.attributes.position.needsUpdate = true;

    // Rotation for style
    // points.rotation.y += 0.002 + 0.003*smoothProgress;
    // points.rotation.x += 0.001*smoothProgress;

    controls.update();
    renderer.render(scene, camera);
}

animate();

window.addEventListener("resize",()=>{
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w,h);
    camera.aspect = w/h;
    camera.updateProjectionMatrix();
});
