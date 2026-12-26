const scene = new THREE.Scene();
scene.background = new THREE.Color(0x282e38);
scene.fog = new THREE.Fog(0x282e38, 12, 32);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(3.8, 1.65, 4.4);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
document.body.appendChild(renderer.domElement);

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI / 2 - 0.02;
controls.minDistance = 1.5;
controls.maxDistance = 12.0;
controls.target.set(0, 0.75, 0);

const hemiLight = new THREE.HemisphereLight(0xdbe8ff, 0x242830, 1.5);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xffffff, 2.8);
keyLight.position.set(5, 8, 6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 25;
const d = 4.5;
keyLight.shadow.camera.left = -d;
keyLight.shadow.camera.right = d;
keyLight.shadow.camera.top = d;
keyLight.shadow.camera.bottom = -d;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x9ec5ff, 1.8);
rimLight.position.set(-6, 5, -6);
scene.add(rimLight);

const floorGeo = new THREE.CircleGeometry(18, 64);
const floorMat = new THREE.MeshStandardMaterial({ color: 0x323945, roughness: 0.45, metalness: 0.15 });
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const grid = new THREE.GridHelper(16, 32, 0x586375, 0x414a59);
grid.position.y = 0.002;
scene.add(grid);

let carModel = null;
let wheelsGroup = null;
let baseCarY = 0;
let autoRotate = false;
let isNightMode = false;

const suspensionAnim = {
    targetY: 0,
    currentY: 0,
    velY: 0,
    pitch: 0,
    roll: 0
};

const lightState = {
    mode: 'parking',
    fogOn: false
};

const angelEyeUniforms = {
    uAngelIntensity: { value: 1.0 },
    uFrontZ: { value: 2.28 },
    uCarYOffset: { value: 0.0 }
};

const glassTintUniforms = {
    uTintColor: { value: new THREE.Color(0x8fb8c4) },
    uTintOpacity: { value: 0.34 },
    uTintStrength: { value: 0.0 },
    uTintMode: { value: 0.0 },
    uCarYOffset: { value: 0.0 }
};

const emblemPaintUniforms = {
    uHoodEmblem: { value: new THREE.Vector3(0.0, 0.927, 2.112) },
    uTrunkEmblem: { value: new THREE.Vector3(0.0, 1.1548, -2.145) },
    uFrontAxle: { value: new THREE.Vector2(0.355, 1.40) },
    uRearAxle: { value: new THREE.Vector2(0.355, -1.40) },
    uCarYOffset: { value: -0.020 }
};

const parkingObjects = [];
const lowBeamObjects = [];
const fogLightObjects = [];

const BMW_E83_LCI_COLORS = [
    { code: '475', name: 'Black Sapphire Metallic (475)', short: 'Sapphire', hex: '#050506', swatch: '#0c0d10', metalness: 0.45, roughness: 0.16 },
    { code: '300', name: 'Alpinweiß III (300)', short: 'Alpine', hex: '#d8dde3', swatch: '#f2f5f8', metalness: 0.06, roughness: 0.14 },
    { code: 'A35', name: 'Monacoblau Metallic (A35)', short: 'Monaco', hex: '#040812', swatch: '#0b162b', metalness: 0.42, roughness: 0.15 },
    { code: 'A51', name: 'Montegoblau Metallic (A51)', short: 'Montego', hex: '#071e46', swatch: '#11428f', metalness: 0.48, roughness: 0.15 },
    { code: 'A52', name: 'Spacegrau Metallic (A52)', short: 'Space Grey', hex: '#2f3134', swatch: '#5e6268', metalness: 0.50, roughness: 0.15 },
    { code: 'A53', name: 'Platinbronze Metallic (A53)', short: 'Platinbronze', hex: '#857862', swatch: '#b5a890', metalness: 0.56, roughness: 0.16 },
    { code: 'A22', name: 'Sparkling Graphite Metallic (A22)', short: 'Graphite', hex: '#17161a', swatch: '#333138', metalness: 0.56, roughness: 0.14 },
    { code: 'A82', name: 'Vermilionrot Metallic (A82)', short: 'Vermilion', hex: '#8f0e14', swatch: '#c91820', metalness: 0.44, roughness: 0.15 },
    { code: 'A43', name: 'Tiefgrün Metallic (A43)', short: 'Tiefgrün', hex: '#09120e', swatch: '#162920', metalness: 0.54, roughness: 0.15 },
    { code: '416', name: 'Carbonschwarz Metallic (416)', short: 'Carbon M', hex: '#03060d', swatch: '#091326', metalness: 0.44, roughness: 0.14 }
];

const WHEEL_FINISHES = {
    silver: { hex: '#b8c0cc', metalness: 0.72, roughness: 0.24, clearcoat: 0.6 },
    graphite: { hex: '#3e424b', metalness: 0.68, roughness: 0.26, clearcoat: 0.6 },
    black: { hex: '#090a0d', metalness: 0.45, roughness: 0.15, clearcoat: 1.0 }
};

const wheelRimMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(WHEEL_FINISHES.silver.hex),
    metalness: WHEEL_FINISHES.silver.metalness,
    roughness: WHEEL_FINISHES.silver.roughness,
    clearcoat: WHEEL_FINISHES.silver.clearcoat,
    clearcoatRoughness: 0.12,
    side: THREE.DoubleSide
});

const windowGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x8fb8c4,
    metalness: 0.06,
    roughness: 0.04,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    side: THREE.FrontSide
});

windowGlassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTintColor = glassTintUniforms.uTintColor;
    shader.uniforms.uTintOpacity = glassTintUniforms.uTintOpacity;
    shader.uniforms.uTintStrength = glassTintUniforms.uTintStrength;
    shader.uniforms.uTintMode = glassTintUniforms.uTintMode;
    shader.uniforms.uCarYOffset = glassTintUniforms.uCarYOffset;

    shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
        varying vec3 vGlassWorldPos;`
    );
    shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vGlassWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uTintColor;
        uniform float uTintOpacity;
        uniform float uTintStrength;
        uniform float uTintMode;
        uniform float uCarYOffset;
        varying vec3 vGlassWorldPos;`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 gPos = vec3(vGlassWorldPos.x, vGlassWorldPos.y - uCarYOffset, vGlassWorldPos.z);
        bool isFrontLamp = (gPos.z > 1.48);
        bool isRearLamp = (gPos.z < -1.80 && gPos.y < 1.15);
        bool isSideRepeater = (gPos.y < 1.00 && gPos.z > 0.55 && gPos.z < 1.35);

        if (isFrontLamp || isRearLamp || isSideRepeater) {
            gl_FragColor = vec4(vec3(0.95, 0.98, 1.0), 0.14);
        } else {
            float bPillarZ = -0.25 - (gPos.y - 0.90) * 0.14;
            bool isFrontCabinGlass = (gPos.z > bPillarZ);
            if (uTintMode < 0.5 && isFrontCabinGlass) {
                vec3 stockBase = mix(gl_FragColor.rgb, vec3(0.56, 0.72, 0.77), 0.85);
                gl_FragColor = vec4(stockBase, 0.34);
            } else {
                vec3 tintedBase = mix(gl_FragColor.rgb, uTintColor, 0.85 + uTintStrength * 0.15);
                tintedBase *= (1.0 - uTintStrength * 0.96);
                gl_FragColor = vec4(tintedBase, uTintOpacity);
            }
        }
        #include <dithering_fragment>`
    );
};
windowGlassMat.customProgramCacheKey = () => 'bmw-e83-window-tint-zone-v10';

const carPaint = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(BMW_E83_LCI_COLORS[0].hex),
    metalness: BMW_E83_LCI_COLORS[0].metalness,
    roughness: BMW_E83_LCI_COLORS[0].roughness,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    side: THREE.DoubleSide
});

carPaint.onBeforeCompile = (shader) => {
    shader.uniforms.uHoodEmblem = emblemPaintUniforms.uHoodEmblem;
    shader.uniforms.uTrunkEmblem = emblemPaintUniforms.uTrunkEmblem;
    shader.uniforms.uFrontAxle = emblemPaintUniforms.uFrontAxle;
    shader.uniforms.uRearAxle = emblemPaintUniforms.uRearAxle;
    shader.uniforms.uCarYOffset = emblemPaintUniforms.uCarYOffset;

    shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
        varying vec3 vPaintWorldPos;
        varying vec3 vPaintWorldNorm;`
    );
    shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vPaintWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vPaintWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uHoodEmblem;
        uniform vec3 uTrunkEmblem;
        uniform vec2 uFrontAxle;
        uniform vec2 uRearAxle;
        uniform float uCarYOffset;
        varying vec3 vPaintWorldPos;
        varying vec3 vPaintWorldNorm;`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 pBody = vec3(vPaintWorldPos.x, vPaintWorldPos.y - uCarYOffset, vPaintWorldPos.z);
        bool inHoodEmblem = length(pBody - uHoodEmblem) < 0.0375;
        vec2 dTrunk = vec2((pBody.x - uTrunkEmblem.x) * 0.93, (pBody.y - uTrunkEmblem.y) * 1.02);
        bool inTrunkEmblem = (length(dTrunk) < 0.0355) &&
            (abs(pBody.z - uTrunkEmblem.z) < 0.035);
        bool inWheelCap = (abs(vPaintWorldPos.x) > 0.78) &&
            (length(vPaintWorldPos.yz - uFrontAxle) < 0.038 || length(vPaintWorldPos.yz - uRearAxle) < 0.038);

        if (inHoodEmblem || inTrunkEmblem || inWheelCap) {
            float lightAmt = clamp(dot(normalize(vPaintWorldNorm), normalize(vec3(0.4, 0.85, 0.5))) * 0.35 + 0.78, 0.65, 1.08);
            gl_FragColor.rgb = vec3(0.95, 0.96, 0.98) * lightAmt;
        }
        #include <dithering_fragment>`
    );
};
carPaint.customProgramCacheKey = () => 'bmw-e83-car-paint-emblem-guard-v10';

function buildLciColorPaletteUI() {
    const firstColorBtn = document.querySelector('.color-btn');
    if (!firstColorBtn || !firstColorBtn.parentElement) return;

    const container = firstColorBtn.parentElement;
    container.style.display = 'grid';
    container.style.gridTemplateColumns = 'repeat(5, minmax(0, 1fr))';
    container.style.gap = '4px';

    container.innerHTML = BMW_E83_LCI_COLORS.map((c, idx) => `
        <button class="wheel-btn lci-color-btn ${idx === 0 ? 'active' : ''}" data-idx="${idx}"
            style="display:flex; flex-direction:column; align-items:center; justify-content:center; padding:5px 2px; gap:3px; overflow:hidden;">
            <span style="width:15px; height:15px; border-radius:50%; background:${c.swatch}; border:1.5px solid rgba(255,255,255,0.45); box-shadow: 0 2px 5px rgba(0,0,0,0.4);"></span>
            <span style="font-size:8.5px; line-height:1.1; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%;">${c.short}</span>
            <small style="font-size:7.5px; opacity:0.65;">${c.code}</small>
        </button>
    `).join('');

    container.querySelectorAll('.lci-color-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            container.querySelectorAll('.lci-color-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const cfg = BMW_E83_LCI_COLORS[parseInt(btn.dataset.idx, 10)];
            carPaint.color.set(cfg.hex);
            carPaint.metalness = cfg.metalness;
            carPaint.roughness = cfg.roughness;
            carPaint.needsUpdate = true;
            const lbl = document.getElementById('color-label');
            if (lbl) lbl.textContent = cfg.name;
        });
    });
}

buildLciColorPaletteUI();

function createCustomPlateTexture() {
    const c = document.createElement('canvas');
    c.width = 1040;
    c.height = 224;
    const g = c.getContext('2d');

    g.fillStyle = '#14171c';
    g.fillRect(0, 0, c.width, c.height);

    const bg = g.createLinearGradient(0, 12, 0, c.height - 12);
    bg.addColorStop(0, '#f7f9fc');
    bg.addColorStop(1, '#e6ebf2');
    g.fillStyle = bg;
    g.fillRect(14, 14, c.width - 28, c.height - 28);

    g.strokeStyle = '#111419';
    g.lineWidth = 8;
    g.strokeRect(20, 20, c.width - 40, c.height - 40);

    [46, c.width - 46].forEach(hx => {
        g.beginPath();
        g.arc(hx, c.height / 2, 10, 0, Math.PI * 2);
        g.fillStyle = '#5c6470';
        g.fill();
    });

    g.fillStyle = '#111419';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.save();
    g.scale(0.86, 1.15);
    g.font = 'bold 86px Arial, sans-serif';
    g.fillText('BUSINESSMENOVICH', (c.width / 2) / 0.86, (c.height / 2 + 4) / 1.15);
    g.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    return tex;
}

const customPlateMat = new THREE.MeshStandardMaterial({
    map: createCustomPlateTexture(),
    color: 0xffffff,
    metalness: 0.08,
    roughness: 0.25,
    side: THREE.DoubleSide
});

function createGlowSpriteTexture(colorHex) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, colorHex);
    grad.addColorStop(0.35, colorHex + 'aa');
    grad.addColorStop(0.7, colorHex + '33');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
}

function createXenonFlareTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    const cx = 128, cy = 128;

    const core = g.createRadialGradient(cx, cy, 2, cx, cy, 110);
    core.addColorStop(0, 'rgba(255, 255, 255, 1)');
    core.addColorStop(0.18, 'rgba(220, 242, 255, 0.9)');
    core.addColorStop(0.45, 'rgba(170, 218, 255, 0.35)');
    core.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = core;
    g.fillRect(0, 0, 256, 256);

    const hFlare = g.createLinearGradient(0, cy, 256, cy);
    hFlare.addColorStop(0, 'rgba(200, 235, 255, 0)');
    hFlare.addColorStop(0.5, 'rgba(235, 248, 255, 0.85)');
    hFlare.addColorStop(1, 'rgba(200, 235, 255, 0)');
    g.fillStyle = hFlare;
    g.fillRect(0, cy - 3, 256, 6);

    g.save();
    g.translate(cx, cy);
    [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2].forEach(ang => {
        g.save();
        g.rotate(ang);
        const ray = g.createLinearGradient(-105, 0, 105, 0);
        ray.addColorStop(0, 'rgba(255,255,255,0)');
        ray.addColorStop(0.5, 'rgba(240,250,255,0.55)');
        ray.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = ray;
        g.fillRect(-105, -1.5, 210, 3);
        g.restore();
    });
    g.restore();

    return new THREE.CanvasTexture(c);
}

function applySmoothAngelEyesShader(mat) {
    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uAngelIntensity = angelEyeUniforms.uAngelIntensity;
        shader.uniforms.uFrontZ = angelEyeUniforms.uFrontZ;
        shader.uniforms.uCarYOffset = angelEyeUniforms.uCarYOffset;

        shader.vertexShader = shader.vertexShader.replace(
            '#include <common>',
            `#include <common>
            varying vec3 vWorldPos;`
        );
        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );

        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <common>',
            `#include <common>
            uniform float uAngelIntensity;
            uniform float uFrontZ;
            uniform float uCarYOffset;
            varying vec3 vWorldPos;

            float calcSmoothRing(vec2 p, vec2 center, float rInner, float rOuter, float zVal, float zTarget, float zTol) {
                vec2 d = p - center;
                float dist = length(d);
                float radialMask = smoothstep(rInner - 0.0016, rInner + 0.0010, dist) *
                                   (1.0 - smoothstep(rOuter - 0.0010, rOuter + 0.0016, dist));
                float topCut = smoothstep(rInner * 0.78, rInner * 0.90, d.y) *
                               (1.0 - smoothstep(rInner * 0.24, rInner * 0.40, abs(d.x)));
                float depthMask = 1.0 - smoothstep(zTol * 0.65, zTol, abs(zVal - zTarget));
                return radialMask * (1.0 - topCut) * depthMask;
            }`
        );

        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <dithering_fragment>',
            `
            vec3 pCar = vec3(vWorldPos.x, vWorldPos.y - uCarYOffset, vWorldPos.z);
            if (uAngelIntensity > 0.01 && pCar.z > uFrontZ - 0.32 && pCar.y > 0.74 && pCar.y < 0.91) {
                float r1 = calcSmoothRing(pCar.xy, vec2(-0.442, 0.825), 0.0365, 0.0475, pCar.z, uFrontZ - 0.168, 0.042);
                float r2 = calcSmoothRing(pCar.xy, vec2( 0.442, 0.825), 0.0365, 0.0475, pCar.z, uFrontZ - 0.168, 0.042);
                float r3 = calcSmoothRing(pCar.xy, vec2(-0.588, 0.828), 0.0435, 0.0545, pCar.z, uFrontZ - 0.218, 0.042);
                float r4 = calcSmoothRing(pCar.xy, vec2( 0.588, 0.828), 0.0435, 0.0545, pCar.z, uFrontZ - 0.218, 0.042);
                float mask = clamp(r1 + r2 + r3 + r4, 0.0, 1.0);
                if (mask > 0.001) {
                    float ribShade = clamp(dot(gl_FragColor.rgb, vec3(0.333)) * 1.8 + 0.55, 0.65, 1.35);
                    vec3 amberGlow = vec3(1.0, 0.46, 0.02) * 2.5 * ribShade + vec3(1.0, 0.76, 0.20) * 0.65;
                    gl_FragColor.rgb = mix(gl_FragColor.rgb, amberGlow, mask * uAngelIntensity);
                }
            }
            #include <dithering_fragment>`
        );
    };
    mat.customProgramCacheKey = () => 'bmw-e83-smooth-angel-eyes-world-v2';
    mat.needsUpdate = true;
}

function buildE83OpticsSystem(car, carBox) {
    const frontZ = carBox.max.z;
    const backZ = carBox.min.z;

    const xenonFlareTex = createXenonFlareTexture();
    const fogHaloTex = createGlowSpriteTexture('#ffd466');
    const redHaloTex = createGlowSpriteTexture('#ff1e00');

    [-1, 1].forEach(side => {
        const lx = side * 0.588;
        const ly = 0.808;
        const lz = frontZ - 0.194;

        const xenonLens = new THREE.Mesh(
            new THREE.SphereGeometry(0.032, 20, 20),
            new THREE.MeshBasicMaterial({ color: 0xf4faff })
        );
        xenonLens.scale.set(1, 1, 0.55);
        xenonLens.position.set(lx, ly, lz);
        scene.add(xenonLens);
        car.attach(xenonLens);
        lowBeamObjects.push(xenonLens);

        const reflectorGlow = new THREE.PointLight(0xdceeff, 2.8, 0.55);
        reflectorGlow.position.set(lx, ly, lz + 0.03);
        scene.add(reflectorGlow);
        car.attach(reflectorGlow);
        lowBeamObjects.push(reflectorGlow);

        const flareSprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: xenonFlareTex,
            color: 0xe6f5ff,
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        }));
        flareSprite.position.set(lx + side * 0.006, ly, lz + 0.025);
        flareSprite.scale.set(0.42, 0.42, 1);
        scene.add(flareSprite);
        car.attach(flareSprite);
        lowBeamObjects.push(flareSprite);

        const spot = new THREE.SpotLight(0xeef6ff, 3.6, 22, Math.PI * 0.26, 0.75, 1.0);
        spot.position.set(lx, ly, frontZ - 0.04);
        const targetObj = new THREE.Object3D();
        targetObj.position.set(side * 0.70, 0.22, frontZ + 9.5);
        scene.add(spot);
        scene.add(targetObj);
        spot.target = targetObj;
        car.attach(spot);
        car.attach(targetObj);
        lowBeamObjects.push(spot);

        const fogX = side * 0.676;
        const fogY = 0.592;
        const fogZ = frontZ - 0.165;

        const fogBulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.022, 16, 16),
            new THREE.MeshBasicMaterial({ color: 0xffdf85 })
        );
        fogBulb.position.set(fogX, fogY, fogZ);
        scene.add(fogBulb);
        car.attach(fogBulb);
        fogLightObjects.push(fogBulb);

        const fogReflectorGlow = new THREE.PointLight(0xffcb57, 2.1, 0.38);
        fogReflectorGlow.position.set(fogX, fogY, fogZ + 0.025);
        scene.add(fogReflectorGlow);
        car.attach(fogReflectorGlow);
        fogLightObjects.push(fogReflectorGlow);

        const fogSprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: fogHaloTex,
            color: 0xffcc4d,
            transparent: true,
            opacity: 0.90,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        }));
        fogSprite.position.set(fogX + side * 0.005, fogY, fogZ + 0.018);
        fogSprite.scale.set(0.20, 0.20, 1);
        scene.add(fogSprite);
        car.attach(fogSprite);
        fogLightObjects.push(fogSprite);

        const fogSpot = new THREE.SpotLight(0xffd670, 2.6, 13, Math.PI * 0.34, 0.8, 1.1);
        fogSpot.position.set(fogX, fogY, fogZ + 0.04);
        const fogTarget = new THREE.Object3D();
        fogTarget.position.set(side * 1.10, 0.1, frontZ + 5.5);
        scene.add(fogSpot);
        scene.add(fogTarget);
        fogSpot.target = fogTarget;
        car.attach(fogSpot);
        car.attach(fogTarget);
        fogLightObjects.push(fogSpot);
    });
    const ledCoreMat = new THREE.MeshBasicMaterial({ color: 0xff7854 });
    const ledAuraMat = new THREE.MeshBasicMaterial({ color: 0xff1a00, transparent: true, opacity: 0.50 });

    [-1, 1].forEach(side => {
        [0.948, 0.972, 0.996].forEach(yPos => {
            const curveOut = new THREE.CatmullRomCurve3([
                new THREE.Vector3(side * 0.650, yPos, backZ + 0.195),
                new THREE.Vector3(side * 0.715, yPos + 0.001, backZ + 0.242),
                new THREE.Vector3(side * 0.768, yPos + 0.003, backZ + 0.332)
            ]);
            const coreOut = new THREE.Mesh(new THREE.TubeGeometry(curveOut, 18, 0.0032, 8, false), ledCoreMat);
            const auraOut = new THREE.Mesh(new THREE.TubeGeometry(curveOut, 18, 0.0064, 8, false), ledAuraMat);
            scene.add(coreOut, auraOut);
            car.attach(coreOut);
            car.attach(auraOut);
            parkingObjects.push(coreOut, auraOut);
        });

        const innerLines = [
            { y: 0.948, xInner: 0.500 },
            { y: 0.972, xInner: 0.476 },
            { y: 0.996, xInner: 0.452 }
        ];
        innerLines.forEach(cfg => {
            const curveIn = new THREE.CatmullRomCurve3([
                new THREE.Vector3(side * cfg.xInner, cfg.y, backZ + 0.141),
                new THREE.Vector3(side * 0.562, cfg.y, backZ + 0.160),
                new THREE.Vector3(side * 0.623, cfg.y, backZ + 0.181)
            ]);
            const coreIn = new THREE.Mesh(new THREE.TubeGeometry(curveIn, 12, 0.0030, 8, false), ledCoreMat);
            const auraIn = new THREE.Mesh(new THREE.TubeGeometry(curveIn, 12, 0.0062, 8, false), ledAuraMat);
            scene.add(coreIn, auraIn);
            car.attach(coreIn);
            car.attach(auraIn);
            parkingObjects.push(coreIn, auraIn);
        });

        const rearSprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: redHaloTex,
            color: 0xff2200,
            transparent: true,
            opacity: 0.50,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        }));
        rearSprite.position.set(side * 0.62, 0.972, backZ + 0.15);
        rearSprite.scale.set(0.36, 0.14, 1);
        scene.add(rearSprite);
        car.attach(rearSprite);
        parkingObjects.push(rearSprite);
    });

    const plateLight = new THREE.PointLight(0xdbeeff, 1.2, 0.85);
    plateLight.position.set(0, 0.865, backZ + 0.045);
    scene.add(plateLight);
    car.attach(plateLight);
    parkingObjects.push(plateLight);

    applyLightSwitchState();
}

function applyLightSwitchState() {
    const isParkingOrMore = lightState.mode === 'parking' || lightState.mode === 'lowbeam';
    const isLowBeam = lightState.mode === 'lowbeam';

    angelEyeUniforms.uAngelIntensity.value = isParkingOrMore ? 1.0 : 0.0;

    parkingObjects.forEach(obj => { obj.visible = isParkingOrMore; });
    lowBeamObjects.forEach(obj => { obj.visible = isLowBeam; });
    fogLightObjects.forEach(obj => { obj.visible = lightState.fogOn; });

    document.querySelectorAll('.bmw-light-mode').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === lightState.mode);
    });
    const fogBtn = document.getElementById('btn-fog');
    if (fogBtn) {
        fogBtn.classList.toggle('active', lightState.fogOn);
        document.getElementById('fog-status').textContent = lightState.fogOn ? 'ВКЛ' : 'ВЫКЛ';
    }
}

function buildBmwCustomControls() {
    const panel = document.querySelector('.ui-panel');
    if (panel && !panel.querySelector('.author-badge')) {
        const titleEl = panel.querySelector('h1, h2');
        const badge = document.createElement('div');
        badge.className = 'author-badge';
        badge.textContent = 'by BUSINESSMENOVICH';
        if (titleEl) {
            titleEl.after(badge);
        } else {
            panel.prepend(badge);
        }
    }

    const oldBtn = document.getElementById('btn-lights');
    if (oldBtn && oldBtn.parentElement) {
        oldBtn.parentElement.innerHTML = `
            <label>Блок света BMW (0 / Габариты / Ближний)</label>
            <div class="btn-grid" style="margin-bottom: 8px;">
                <button class="wheel-btn bmw-light-mode" data-mode="off">0<br><small>Выкл</small></button>
                <button class="wheel-btn bmw-light-mode active" data-mode="parking">Габариты<br><small>Глазки</small></button>
                <button class="wheel-btn bmw-light-mode" data-mode="lowbeam">Ближний<br><small>Ксенон</small></button>
            </div>
            <button id="btn-fog" class="toggle-btn">
                <span>Противотуманные фары (ПТФ)</span>
                <span id="fog-status">ВЫКЛ</span>
            </button>
        `;

        document.querySelectorAll('.bmw-light-mode').forEach(btn => {
            btn.addEventListener('click', () => {
                lightState.mode = btn.dataset.mode;
                applyLightSwitchState();
            });
        });

        document.getElementById('btn-fog').addEventListener('click', () => {
            lightState.fogOn = !lightState.fogOn;
            applyLightSwitchState();
        });
    }

    if (!panel) return;

    const spinBtn = document.getElementById('btn-spin');
    const anchorGroup = spinBtn ? spinBtn.closest('.control-group') : null;

    if (!document.getElementById('tint-slider')) {
        const styleGroup = document.createElement('div');
        styleGroup.className = 'control-group';
        styleGroup.innerHTML = `
            <label>Цвет колёсных дисков</label>
            <div class="btn-grid" style="margin-bottom: 14px;">
                <button class="wheel-btn wheel-finish-btn active" data-finish="silver">Серебро<br><small>Сток</small></button>
                <button class="wheel-btn wheel-finish-btn" data-finish="graphite">Графит<br><small>Ferric</small></button>
                <button class="wheel-btn wheel-finish-btn" data-finish="black">Чёрный<br><small>Глянец</small></button>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                <label style="margin:0;">Тонировка стёкол</label>
                <span id="tint-val" style="font-size:12px; font-weight:600; color:#4da3ff;">Сток</span>
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:8px;">
                <button class="wheel-btn tint-zone-btn active" data-zone="hemi">Полусфера<br><small>Задняя часть</small></button>
                <button class="wheel-btn tint-zone-btn" data-zone="full">В круг<br><small>Все стёкла</small></button>
            </div>
            <input id="tint-slider" type="range" min="0" max="100" value="0" style="width:100%; cursor:pointer;">
        `;

        if (anchorGroup) {
            panel.insertBefore(styleGroup, anchorGroup);
        } else {
            panel.appendChild(styleGroup);
        }

        styleGroup.querySelectorAll('.wheel-finish-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                styleGroup.querySelectorAll('.wheel-finish-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                const f = WHEEL_FINISHES[btn.dataset.finish];
                wheelRimMat.color.set(f.hex);
                wheelRimMat.metalness = f.metalness;
                wheelRimMat.roughness = f.roughness;
                wheelRimMat.clearcoat = f.clearcoat;
                wheelRimMat.needsUpdate = true;
            });
        });

        styleGroup.querySelectorAll('.tint-zone-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                styleGroup.querySelectorAll('.tint-zone-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                glassTintUniforms.uTintMode.value = btn.dataset.zone === 'full' ? 1.0 : 0.0;
            });
        });

        const tintSlider = document.getElementById('tint-slider');
        const tintVal = document.getElementById('tint-val');
        const stockColor = new THREE.Color(0x8fb8c4);
        const darkColor = new THREE.Color(0x010102);

        tintSlider.addEventListener('input', (e) => {
            const pct = parseInt(e.target.value, 10);
            const t = pct / 100;
            const filmCurve = Math.pow(t, 0.55);

            glassTintUniforms.uTintColor.value.copy(stockColor).lerp(darkColor, filmCurve);
            glassTintUniforms.uTintOpacity.value = 0.34 + filmCurve * 0.66;
            glassTintUniforms.uTintStrength.value = filmCurve;
            windowGlassMat.depthWrite = pct >= 85;

            if (pct === 0) {
                tintVal.textContent = 'Сток';
            } else if (pct >= 95) {
                tintVal.textContent = '5% (Бункер)';
            } else {
                const vlt = Math.round(70 - t * 65);
                tintVal.textContent = `${vlt}%`;
            }
        });
    }

    if (!document.getElementById('btn-night')) {
        const group = document.createElement('div');
        group.className = 'control-group';
        group.style.marginTop = '14px';
        group.style.marginBottom = '0';
        group.innerHTML = `
            <label>Освещение локации</label>
            <button id="btn-night" class="toggle-btn">
                <span>Ночной режим (Лес / Темнота)</span>
                <span id="night-status">ВЫКЛ</span>
            </button>
        `;
        panel.appendChild(group);

        const btnNight = document.getElementById('btn-night');
        const nightStatus = document.getElementById('night-status');

        btnNight.addEventListener('click', () => {
            isNightMode = !isNightMode;
            btnNight.classList.toggle('active', isNightMode);
            nightStatus.textContent = isNightMode ? 'ВКЛ' : 'ВЫКЛ';

            if (isNightMode) {
                scene.background.setHex(0x06080c);
                scene.fog.color.setHex(0x06080c);
                hemiLight.intensity = 0.12;
                keyLight.intensity = 0.15;
                rimLight.intensity = 0.22;
                floorMat.color.setHex(0x0c0f14);
                grid.visible = false;
                renderer.toneMappingExposure = 1.45;
            } else {
                scene.background.setHex(0x282e38);
                scene.fog.color.setHex(0x282e38);
                hemiLight.intensity = 1.5;
                keyLight.intensity = 2.8;
                rimLight.intensity = 1.8;
                floorMat.color.setHex(0x323945);
                grid.visible = true;
                renderer.toneMappingExposure = 1.25;
            }
        });
    }
}

buildBmwCustomControls();

const loaderEl = document.getElementById('loader');
const loaderText = document.getElementById('loader-text');
const loaderBar = document.getElementById('loader-bar');
const loaderBarWrap = document.getElementById('loader-bar-wrap');
const filePickerBtn = document.getElementById('file-picker-btn');
const glbInput = document.getElementById('glb-input');

function splitInnerWheelHardwareFromBody(mesh, targetWheelsGroup, axles) {
    const srcGeo = mesh.geometry;
    if (!srcGeo || !srcGeo.attributes.position) return;

    const nonIdxGeo = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
    const pos = nonIdxGeo.attributes.position;
    const norm = nonIdxGeo.attributes.normal;
    const uv = nonIdxGeo.attributes.uv;
    const triCount = Math.floor(pos.count / 3);
    if (triCount === 0) return;

    const vA = new THREE.Vector3();
    const vB = new THREE.Vector3();
    const vC = new THREE.Vector3();

    const bodyTris = [];
    const wheelTris = [];

    const innerHubRadiusSq = 0.255 * 0.255;

    for (let t = 0; t < triCount; t++) {
        const i0 = t * 3;
        vA.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld);
        vB.fromBufferAttribute(pos, i0 + 1).applyMatrix4(mesh.matrixWorld);
        vC.fromBufferAttribute(pos, i0 + 2).applyMatrix4(mesh.matrixWorld);

        const cx = (vA.x + vB.x + vC.x) / 3;
        const cy = (vA.y + vB.y + vC.y) / 3;
        const cz = (vA.z + vB.z + vC.z) / 3;

        const dyF = cy - axles.frontY;
        const dzF = cz - axles.frontZ;
        const dyR = cy - axles.rearY;
        const dzR = cz - axles.rearZ;

        const inFrontHub = (dyF * dyF + dzF * dzF) < innerHubRadiusSq;
        const inRearHub = (dyR * dyR + dzR * dzR) < innerHubRadiusSq;

        if (Math.abs(cx) > 0.56 && (inFrontHub || inRearHub)) {
            wheelTris.push(i0);
        } else {
            bodyTris.push(i0);
        }
    }

    if (wheelTris.length === 0) return;

    function buildSubGeometry(triStarts) {
        const vCount = triStarts.length * 3;
        const newPos = new Float32Array(vCount * 3);
        const newNorm = norm ? new Float32Array(vCount * 3) : null;
        const newUv = uv ? new Float32Array(vCount * 2) : null;

        for (let k = 0; k < triStarts.length; k++) {
            const s = triStarts[k];
            for (let j = 0; j < 3; j++) {
                const dst = k * 3 + j;
                const src = s + j;
                newPos[dst * 3] = pos.getX(src);
                newPos[dst * 3 + 1] = pos.getY(src);
                newPos[dst * 3 + 2] = pos.getZ(src);
                if (newNorm) {
                    newNorm[dst * 3] = norm.getX(src);
                    newNorm[dst * 3 + 1] = norm.getY(src);
                    newNorm[dst * 3 + 2] = norm.getZ(src);
                }
                if (newUv) {
                    newUv[dst * 2] = uv.getX(src);
                    newUv[dst * 2 + 1] = uv.getY(src);
                }
            }
        }

        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(newPos, 3));
        if (newNorm) g.setAttribute('normal', new THREE.BufferAttribute(newNorm, 3));
        if (newUv) g.setAttribute('uv', new THREE.BufferAttribute(newUv, 2));
        return g;
    }

    const wheelMesh = new THREE.Mesh(buildSubGeometry(wheelTris), mesh.material);
    wheelMesh.castShadow = true;
    wheelMesh.receiveShadow = true;
    wheelMesh.frustumCulled = false;
    wheelMesh.matrixAutoUpdate = false;
    wheelMesh.matrix.copy(mesh.matrixWorld);
    wheelMesh.matrixWorld.copy(mesh.matrixWorld);
    targetWheelsGroup.add(wheelMesh);

    if (bodyTris.length === 0) {
        mesh.visible = false;
    } else {
        mesh.geometry = buildSubGeometry(bodyTris);
    }
}

function setupLoadedModel(gltf) {
    carModel = gltf.scene;
    if (wheelsGroup) scene.remove(wheelsGroup);
    wheelsGroup = new THREE.Group();
    scene.add(wheelsGroup);

    const box = new THREE.Box3().setFromObject(carModel);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = 4.56 / maxDim;
    carModel.scale.setScalar(scale);

    const scaledBox = new THREE.Box3().setFromObject(carModel);
    const center = scaledBox.getCenter(new THREE.Vector3());
    carModel.position.x = -center.x;
    carModel.position.z = -center.z;
    carModel.position.y = -scaledBox.min.y - 0.020;
    baseCarY = carModel.position.y;

    carModel.updateMatrixWorld(true);
    const frontZ = scaledBox.max.z;
    const backZ = scaledBox.min.z;
    angelEyeUniforms.uFrontZ.value = frontZ;
    angelEyeUniforms.uCarYOffset.value = -0.020;
    glassTintUniforms.uCarYOffset.value = -0.020;
    emblemPaintUniforms.uCarYOffset.value = -0.020;
    emblemPaintUniforms.uHoodEmblem.value.set(0.0, 0.927, frontZ - 0.168);
    emblemPaintUniforms.uTrunkEmblem.value.set(0.0, 1.1548, backZ + 0.135);

    const axles = { frontY: 0.355, frontZ: 1.40, rearY: 0.355, rearZ: -1.40 };
    let fMinY = 99, fMaxY = -99, fMinZ = 99, fMaxZ = -99;
    let rMinY = 99, rMaxY = -99, rMinZ = 99, rMaxZ = -99;

    const meshesToProcess = [];
    carModel.traverse((child) => {
        if (!child.isMesh) return;
        meshesToProcess.push(child);

        const wBox = new THREE.Box3().setFromObject(child);
        const wSz = wBox.getSize(new THREE.Vector3());
        const wCtr = wBox.getCenter(new THREE.Vector3());
        const mName = (((child.material && child.material.name) || '') + ' ' + (child.name || '')).toLowerCase();
        const isTireMesh = mName.includes('tire') || mName.includes('tyre') || mName.includes('rubber') ||
            (wBox.max.y < 0.84 && wCtr.y < 0.62 && wSz.y > 0.55 && wSz.y < 0.80);

        if (isTireMesh && child.geometry && child.geometry.attributes.position) {
            const p = child.geometry.attributes.position;
            const v = new THREE.Vector3();
            for (let i = 0; i < p.count; i++) {
                v.fromBufferAttribute(p, i).applyMatrix4(child.matrixWorld);
                if (v.z > 0.5) {
                    if (v.y < fMinY) fMinY = v.y;
                    if (v.y > fMaxY) fMaxY = v.y;
                    if (v.z < fMinZ) fMinZ = v.z;
                    if (v.z > fMaxZ) fMaxZ = v.z;
                } else if (v.z < -0.5) {
                    if (v.y < rMinY) rMinY = v.y;
                    if (v.y > rMaxY) rMaxY = v.y;
                    if (v.z < rMinZ) rMinZ = v.z;
                    if (v.z > rMaxZ) rMaxZ = v.z;
                }
            }
        }
    });

    if (fMaxY > fMinY) {
        axles.frontY = (fMinY + fMaxY) * 0.5;
        axles.frontZ = (fMinZ + fMaxZ) * 0.5;
    }
    if (rMaxY > rMinY) {
        axles.rearY = (rMinY + rMaxY) * 0.5;
        axles.rearZ = (rMinZ + rMaxZ) * 0.5;
    }

    emblemPaintUniforms.uFrontAxle.value.set(axles.frontY, axles.frontZ);
    emblemPaintUniforms.uRearAxle.value.set(axles.rearY, axles.rearZ);

    const wholeWheelMeshesToDetach = [];

    meshesToProcess.forEach((child) => {
        child.castShadow = true;
        child.receiveShadow = true;
        child.frustumCulled = false;

        const worldBox = new THREE.Box3().setFromObject(child);
        const wSize = worldBox.getSize(new THREE.Vector3());
        const wCenter = worldBox.getCenter(new THREE.Vector3());
        const maxPartDim = Math.max(wSize.x, wSize.y, wSize.z);

        const origMat = child.material;
        if (!origMat) return;
        const name = ((origMat.name || '') + ' ' + (child.name || '')).toLowerCase();

        const isMergedPlates = Math.abs(wCenter.x) < 0.08 && wSize.x > 0.42 && wSize.x < 0.62 && wSize.z > 3.8 && wCenter.y > 0.43 && wCenter.y < 0.85;
        const isSinglePlate = Math.abs(wCenter.x) < 0.15 && Math.abs(wCenter.z) > 1.95 && wSize.x > 0.42 && wSize.x < 0.62 && wSize.y < 0.18 && wSize.z < 0.25;
        const isPlateByName = name.includes('plate') || name.includes('number') || name.includes('license');

        if (isMergedPlates || isSinglePlate || isPlateByName) {
            const geo = child.geometry.clone();
            const pos = geo.attributes.position;
            const uvs = new Float32Array(pos.count * 2);
            const vWorld = new THREE.Vector3();
            const invMat = child.matrixWorld.clone().invert();

            let frontMinY = 99, frontMaxY = -99, backMinY = 99, backMaxY = -99;
            for (let i = 0; i < pos.count; i++) {
                vWorld.fromBufferAttribute(pos, i).applyMatrix4(child.matrixWorld);
                if (vWorld.z >= 0) {
                    if (vWorld.y < frontMinY) frontMinY = vWorld.y;
                    if (vWorld.y > frontMaxY) frontMaxY = vWorld.y;
                } else {
                    if (vWorld.y < backMinY) backMinY = vWorld.y;
                    if (vWorld.y > backMaxY) backMaxY = vWorld.y;
                }
            }

            for (let i = 0; i < pos.count; i++) {
                vWorld.fromBufferAttribute(pos, i).applyMatrix4(child.matrixWorld);
                let u, v;
                if (vWorld.z >= 0) {
                    u = (vWorld.x - worldBox.min.x) / (wSize.x || 1);
                    v = (vWorld.y - frontMinY) / ((frontMaxY - frontMinY) || 1);
                } else {
                    vWorld.z -= 0.004;
                    u = (worldBox.max.x - vWorld.x) / (wSize.x || 1);
                    v = (vWorld.y - backMinY) / ((backMaxY - backMinY) || 1);
                    vWorld.applyMatrix4(invMat);
                    pos.setXYZ(i, vWorld.x, vWorld.y, vWorld.z);
                }
                uvs[i * 2] = Math.max(0, Math.min(1, u));
                uvs[i * 2 + 1] = Math.max(0, Math.min(1, v));
            }

            pos.needsUpdate = true;
            geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
            child.geometry = geo;
            child.material = customPlateMat;
            return;
        }

        const mat = origMat.clone();
        mat.side = THREE.DoubleSide;
        child.material = mat;

        const isTire = name.includes('tire') || name.includes('tyre') || name.includes('rubber') ||
            (worldBox.max.y < 0.84 && wCenter.y < 0.62 && wSize.y > 0.55 && wSize.y < 0.80);

        if (isTire) {
            mat.side = THREE.FrontSide;
            mat.transparent = false;
            mat.alphaTest = 0;
            mat.depthWrite = true;
            mat.color.setHex(0x0b0c0e);
            mat.roughness = 0.58;
            mat.metalness = 0.08;
            mat.envMapIntensity = 0.4;
            mat.needsUpdate = true;
            wholeWheelMeshesToDetach.push(child);
            return;
        }

        const isEmblem = name.includes('logo') || name.includes('badge') || name.includes('emblem') || maxPartDim < 0.22;
        if (isEmblem || mat.map) {
            mat.color.setHex(0xffffff);
            mat.transparent = Boolean(mat.map);
            mat.alphaTest = mat.map ? 0.05 : 0;
            mat.needsUpdate = true;
            splitInnerWheelHardwareFromBody(child, wheelsGroup, axles);
            return;
        }

        const isAnyGlass = name.includes('glass') || name.includes('window') || name.includes('windshield') ||
            name.includes('tail') || name.includes('headlight') || name.includes('fog') || name.includes('lens');

        if (isAnyGlass) {
            const isRearRedLight = wCenter.z < -1.80 && wCenter.y < 0.88;
            if (isRearRedLight) {
                child.material = new THREE.MeshPhysicalMaterial({
                    color: 0xcc0a14,
                    metalness: 0.1,
                    roughness: 0.08,
                    transparent: true,
                    opacity: 0.80,
                    depthWrite: false,
                    clearcoat: 1.0,
                    side: THREE.FrontSide
                });
            } else {
                child.material = windowGlassMat;
            }
            return;
        }

        const isBrakePart = name.includes('brake') || name.includes('disc') || name.includes('rotor') || name.includes('caliper') || name.includes('pad');
        const isChrome = name.includes('chrome') || name.includes('silver') || name.includes('grill') || name.includes('exhaust');
        const isWheelZone = !isChrome && worldBox.max.y < 0.84 && wCenter.y < 0.62 && wSize.y > 0.22 && wSize.y < 0.80;

        if (isBrakePart) {
            child.material = new THREE.MeshStandardMaterial({
                color: 0x9aa3b0,
                metalness: 0.82,
                roughness: 0.30,
                side: THREE.DoubleSide
            });
            wholeWheelMeshesToDetach.push(child);
            return;
        }

        if (isWheelZone && origMat.color && origMat.color.r > 0.42) {
            child.material = wheelRimMat;
            wholeWheelMeshesToDetach.push(child);
            return;
        }

        const isLightColor = origMat.color && (origMat.color.r > 0.72 && origMat.color.g > 0.72 && origMat.color.b > 0.72);
        const isWhiteBodyPanel = !isChrome && maxPartDim > 0.30 && isLightColor;

        if (isWhiteBodyPanel) {
            child.material = carPaint;
        } else {
            mat.transparent = false;
            mat.opacity = 1.0;
            mat.depthWrite = true;
            if (mat.alphaTest) mat.alphaTest = 0;

            if (worldBox.max.z > frontZ - 0.32 && worldBox.max.y > 0.72 && worldBox.min.y < 0.91) {
                applySmoothAngelEyesShader(mat);
            }

            mat.needsUpdate = true;
        }

        splitInnerWheelHardwareFromBody(child, wheelsGroup, axles);
    });

    scene.add(carModel);
    carModel.updateMatrixWorld(true);

    wholeWheelMeshesToDetach.forEach(mesh => {
        wheelsGroup.attach(mesh);
    });

    const finalBox = new THREE.Box3().setFromObject(carModel);
    buildE83OpticsSystem(carModel, finalBox);

    loaderEl.style.display = 'none';
}

const loader = new THREE.GLTFLoader();

glbInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    filePickerBtn.style.display = 'none';
    loaderText.textContent = 'Обработка 3D-модели BMW X3 E83 (подожди 3–5 секунд)...';
    const reader = new FileReader();
    reader.onload = (ev) => {
        loader.parse(ev.target.result, '', setupLoadedModel, (err) => {
            console.error(err);
            loaderText.textContent = 'Ошибка чтения файла bmw_x3.glb';
        });
    };
    reader.readAsArrayBuffer(file);
});

if (window.location.protocol === 'file:') {
    loaderBarWrap.style.display = 'none';
    loaderText.innerHTML = 'Нажми кнопку ниже и выбери файл <b>bmw_x3.glb</b> из папки <b>e83</b>:';
    filePickerBtn.style.display = 'inline-block';
} else {
    loader.load(
        './bmw_x3.glb',
        setupLoadedModel,
        (xhr) => {
            if (xhr.total > 0) {
                const pct = Math.min(100, Math.round((xhr.loaded / xhr.total) * 100));
                loaderBar.style.width = pct + '%';
                loaderText.textContent = `Загрузка 3D-модели BMW X3 E83: ${pct}%`;
            }
        },
        () => {
            loaderBarWrap.style.display = 'none';
            loaderText.innerHTML = 'Нажми кнопку ниже и выбери файл <b>bmw_x3.glb</b> из папки <b>e83</b>:';
            filePickerBtn.style.display = 'inline-block';
        }
    );
}

const heightSlider = document.getElementById('height-slider');
const heightVal = document.getElementById('height-val');
heightSlider.addEventListener('input', (e) => {
    const mm = parseInt(e.target.value, 10);
    heightVal.textContent = mm === 0 ? 'Сток' : `${mm > 0 ? '+' : ''}${mm} мм`;
    suspensionAnim.targetY = mm * 0.001;
});

const btnSpin = document.getElementById('btn-spin');
const spinStatus = document.getElementById('spin-status');
btnSpin.addEventListener('click', () => {
    autoRotate = !autoRotate;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.8;
    btnSpin.classList.toggle('active', autoRotate);
    spinStatus.textContent = autoRotate ? 'ВКЛ' : 'ВЫКЛ';
});

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

function updateSuspensionPhysics() {
    if (!carModel) return;

    const diffY = suspensionAnim.targetY - suspensionAnim.currentY;
    const forceY = diffY * 0.032;
    suspensionAnim.velY = (suspensionAnim.velY + forceY) * 0.80;
    suspensionAnim.currentY += suspensionAnim.velY;

    const targetPitch = THREE.MathUtils.clamp(-suspensionAnim.velY * 3.8, -0.022, 0.022);
    const targetRoll = THREE.MathUtils.clamp(suspensionAnim.velY * 2.1, -0.012, 0.012);
    suspensionAnim.pitch += (targetPitch - suspensionAnim.pitch) * 0.08;
    suspensionAnim.roll += (targetRoll - suspensionAnim.roll) * 0.08;

    const dy = suspensionAnim.currentY;
    carModel.position.y = baseCarY + dy;
    carModel.rotation.x = suspensionAnim.pitch;
    carModel.rotation.z = suspensionAnim.roll;

    angelEyeUniforms.uCarYOffset.value = -0.020 + dy;
    glassTintUniforms.uCarYOffset.value = -0.020 + dy;
    emblemPaintUniforms.uCarYOffset.value = -0.020 + dy;
}

function animate() {
    requestAnimationFrame(animate);
    updateSuspensionPhysics();
    controls.update();
    renderer.render(scene, camera);
}

animate();

(function initMobileLandscapeUI() {
    const panel = document.querySelector('.ui-panel');
    if (!panel || document.getElementById('rotate-overlay')) return;

    const overlay = document.createElement('div');
    overlay.id = 'rotate-overlay';
    overlay.innerHTML = `
        <div class="m-stripe"></div>
        <div class="phone-icon"></div>
        <h3>Поверните телефон горизонтально</h3>
        <p>Для полного 3D-обзора BMW X3 E83 и удобного стайлинга используйте альбомный режим</p>
    `;
    document.body.appendChild(overlay);

    const btn = document.createElement('button');
    btn.id = 'mobile-ui-toggle';
    btn.type = 'button';
    btn.textContent = 'Стайлинг';
    document.body.appendChild(btn);

    panel.classList.add('mobile-collapsed');

    btn.addEventListener('click', () => {
        const isCollapsed = panel.classList.toggle('mobile-collapsed');
        btn.textContent = isCollapsed ? 'Стайлинг' : 'Скрыть';
    });

    const camPresets = [
        { id: 'overview', label: 'Обзор', pos: [4.0, 1.65, 4.6], target: [0, 0.72, 0] },
        { id: 'front', label: 'Фары', pos: [1.45, 0.90, 3.25], target: [0, 0.78, 1.85] },
        { id: 'rear', label: 'Корма', pos: [-1.45, 1.12, -3.35], target: [0, 0.92, -1.85] },
        { id: 'wheel', label: 'Диск', pos: [2.05, 0.56, 1.40], target: [0.85, 0.38, 1.40] },
        { id: 'side', label: 'Профиль', pos: [5.10, 1.05, 0.0], target: [0, 0.72, 0] }
    ];

    function setCameraView(preset) {
        camera.position.set(...preset.pos);
        controls.target.set(...preset.target);
        controls.update();
    }

    const camBar = document.createElement('div');
    camBar.id = 'mobile-cam-bar';
    camBar.innerHTML = camPresets.map((p, idx) =>
        `<button type="button" class="cam-preset-btn ${idx === 0 ? 'active' : ''}" data-idx="${idx}">${p.label}</button>`
    ).join('');
    document.body.appendChild(camBar);

    camBar.querySelectorAll('.cam-preset-btn').forEach(cBtn => {
        cBtn.addEventListener('click', () => {
            camBar.querySelectorAll('.cam-preset-btn').forEach(b => b.classList.remove('active'));
            cBtn.classList.add('active');
            setCameraView(camPresets[parseInt(cBtn.dataset.idx, 10)]);
        });
    });

    function checkMobileLandscape() {
        const isMobileLandscape = window.innerHeight <= 540 && window.innerWidth > window.innerHeight;
        if (isMobileLandscape) {
            setCameraView(camPresets[0]);
        }
    }

    window.addEventListener('orientationchange', () => setTimeout(checkMobileLandscape, 150));
    checkMobileLandscape();
})();
// === ТРЕКЕР ПОСЕЩЕНИЙ (GOOGLE SHEETS + ГЕО + СЕССИЯ) ===
(function trackVisit() {
    const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbxT_UeCKbr85fUI45H4Mvcyslo9kHxTohX8QmblYATT40uK0Yezs0uSbw6Cc--6RL8m/exec";

    const sessionId = "s_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
    const startTime = Date.now();

    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    const deviceInfo = `${isMobile ? "Mobile" : "Desktop"} (${window.innerWidth}x${window.innerHeight})`;
    const ref = document.referrer ? document.referrer : "Прямой заход";

    // Мгновенное определение страны и города по часовому поясу браузера
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const tzMap = {
        "Europe/Moscow": "Россия, Москва",
        "Europe/Samara": "Россия, Самара",
        "Asia/Yekaterinburg": "Россия, Екатеринбург",
        "Asia/Omsk": "Россия, Омск",
        "Asia/Novosibirsk": "Россия, Новосибирск",
        "Asia/Krasnoyarsk": "Россия, Красноярск",
        "Asia/Irkutsk": "Россия, Иркутск",
        "Asia/Vladivostok": "Россия, Владивосток",
        "Europe/Kaliningrad": "Россия, Калининград",
        "Europe/Minsk": "Беларусь, Минск",
        "Asia/Almaty": "Казахстан, Алматы",
        "Asia/Qyzylorda": "Казахстан",
        "Europe/Kiev": "Украина",
        "Europe/Kyiv": "Украина",
        "Europe/Oslo": "Норвегия, Осло",
        "Europe/Berlin": "Германия, Берлин",
        "Europe/Warsaw": "Польша, Варшава",
        "Europe/Riga": "Латвия, Рига",
        "Europe/Tallinn": "Эстония, Таллин",
        "Europe/Vilnius": "Литва, Вильнюс",
        "Asia/Tashkent": "Узбекистан, Ташкент",
        "Asia/Tbilisi": "Грузия, Тбилиси",
        "Asia/Yerevan": "Армения, Ереван"
    };
    const locationInfo = tzMap[tz] || (tz ? tz : "Не определено");

    // 1. Записываем каждый новый вход
    fetch(WEB_APP_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
            action: "new_visit",
            sessionId: sessionId,
            device: deviceInfo,
            referrer: ref,
            location: locationInfo
        })
    }).catch(() => {});

    // 2. Обновляем общее время сессии при сворачивании или закрытии вкладки
    function sendDuration() {
        const seconds = Math.round((Date.now() - startTime) / 1000);
        if (seconds < 2) return;

        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        const formattedTime = mins > 0 ? `${mins} мин ${secs} сек` : `${secs} сек`;

        const payload = JSON.stringify({
            action: "update_duration",
            sessionId: sessionId,
            duration: formattedTime
        });

        if (navigator.sendBeacon) {
            navigator.sendBeacon(WEB_APP_URL, payload);
        } else {
            fetch(WEB_APP_URL, { method: "POST", mode: "no-cors", body: payload, keepalive: true }).catch(() => {});
        }
    }

    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") sendDuration();
    });
    window.addEventListener("pagehide", sendDuration);
})();


