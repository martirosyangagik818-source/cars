import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

export const ATMOSPHERE_PRESETS = {
  sunrise: {
    label: 'Sunrise',
    elevation: 4.5,
    azimuth: 112,
    turbidity: 8.5,
    rayleigh: 2.6,
    mieCoefficient: 0.012,
    mieDirectionalG: 0.86,
    sunColor: 0xffb36b,
    sunIntensity: 2.4,
    hemiSky: 0xffcaa6,
    hemiGround: 0x1e293b,
    hemiIntensity: 1.05,
    fogColor: 0x2c2233,
    fogDensity: 0.0022,
    exposure: 1.12,
    isNight: false,
  },
  day: {
    label: 'Daylight',
    elevation: 42,
    azimuth: 145,
    turbidity: 2.4,
    rayleigh: 1.15,
    mieCoefficient: 0.004,
    mieDirectionalG: 0.82,
    sunColor: 0xfff8eb,
    sunIntensity: 3.1,
    hemiSky: 0xbae6fd,
    hemiGround: 0x1f2e24,
    hemiIntensity: 1.25,
    fogColor: 0x7aa4c9,
    fogDensity: 0.0014,
    exposure: 1.0,
    isNight: false,
  },
  sunset: {
    label: 'Sunset',
    elevation: 3.2,
    azimuth: 238,
    turbidity: 10.0,
    rayleigh: 3.1,
    mieCoefficient: 0.014,
    mieDirectionalG: 0.88,
    sunColor: 0xff934f,
    sunIntensity: 2.5,
    hemiSky: 0xfca5a5,
    hemiGround: 0x172030,
    hemiIntensity: 1.0,
    fogColor: 0x261d30,
    fogDensity: 0.0024,
    exposure: 1.15,
    isNight: false,
  },
  night: {
    label: 'Night',
    elevation: -4,
    azimuth: 205,
    turbidity: 2.0,
    rayleigh: 0.3,
    mieCoefficient: 0.003,
    mieDirectionalG: 0.75,
    sunColor: 0x93c5fd,
    sunIntensity: 0.55,
    hemiSky: 0x1e3a5f,
    hemiGround: 0x050811,
    hemiIntensity: 0.75,
    fogColor: 0x050812,
    fogDensity: 0.0028,
    exposure: 1.1,
    isNight: true,
  },
};

export const WEATHER_PRESETS = {
  clear: {
    label: 'Clear',
    cloudCoverage: 0.34,
    cloudDensity: 0.36,
    cloudSpeed: 0.00003,
    wetness: 0.0,
    rainIntensity: 0.0,
    fogBoost: 1.0,
    lightScale: 1.0,
  },
  overcast: {
    label: 'Cloudy',
    cloudCoverage: 0.68,
    cloudDensity: 0.64,
    cloudSpeed: 0.00005,
    wetness: 0.35,
    rainIntensity: 0.0,
    fogBoost: 1.4,
    lightScale: 0.72,
  },
  rain: {
    label: 'Rain',
    cloudCoverage: 0.84,
    cloudDensity: 0.82,
    cloudSpeed: 0.00008,
    wetness: 1.0,
    rainIntensity: 1.0,
    fogBoost: 2.1,
    lightScale: 0.58,
  },
};

/**
 * Custom GLSL shader for Reflector that masks real-time planar reflections onto organic
 * road puddles and animates concentric raindrop ripples across the water surface.
 */
function createPuddleReflectorShader(puddleMaskTex) {
  return {
    name: 'PuddleReflectorShader',
    uniforms: {
      color: { value: new THREE.Color(0x94a3b8) },
      tDiffuse: { value: null },
      textureMatrix: { value: new THREE.Matrix4() },
      tPuddleMask: { value: puddleMaskTex },
      uTime: { value: 0 },
      uWetness: { value: 0 },
      uRainIntensity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec2 vMaskUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = textureMatrix * vec4( position, 1.0 );
        vMaskUv = uv;
        vec4 wp = modelMatrix * vec4( position, 1.0 );
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform sampler2D tDiffuse;
      uniform sampler2D tPuddleMask;
      uniform float uTime;
      uniform float uWetness;
      uniform float uRainIntensity;
      varying vec4 vUv;
      varying vec2 vMaskUv;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        float mask = texture2D(tPuddleMask, vMaskUv).r;
        float puddleAlpha = smoothstep(0.18, 0.82, mask) * uWetness;
        if (puddleAlpha < 0.01) discard;

        // Animated raindrop ripple distortion in world space
        vec2 rippleOffset = vec2(0.0);
        if (uRainIntensity > 0.05) {
          vec2 cellUv = vWorldPos.xz * 0.45;
          vec2 cellId = floor(cellUv);
          vec2 cellLocal = fract(cellUv) - 0.5;
          float rnd = hash21(cellId);
          float phase = fract(uTime * 1.45 + rnd);
          vec2 dropPos = vec2(rnd - 0.5, fract(rnd * 17.3) - 0.5) * 0.45;
          float d = length(cellLocal - dropPos);
          float ring = sin((d - phase * 0.45) * 42.0) * exp(-d * 7.0) * (1.0 - phase);
          vec2 dir = normalize(cellLocal - dropPos + vec2(0.0001));
          rippleOffset = dir * ring * 0.16 * uRainIntensity;
        }

        vec4 projUv = vUv;
        projUv.xy += rippleOffset * projUv.w;
        vec4 refl = texture2DProj(tDiffuse, projUv);

        // Dark wet-water tint + Fresnel clarity
        vec3 waterColor = refl.rgb * color * 0.92;
        gl_FragColor = vec4(waterColor, puddleAlpha * 0.72);
      }
    `,
  };
}

function buildPineTree(x, z, scale, trunkMat, foliageMatDark, foliageMatLight) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28 * scale, 0.48 * scale, 2.8 * scale, 8),
    trunkMat
  );
  trunk.position.y = 1.4 * scale;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  for (let i = 0; i < 4; i++) {
    const r = (2.35 - i * 0.42) * scale;
    const h = (2.9 - i * 0.35) * scale;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(r, h, 8),
      i % 2 === 0 ? foliageMatDark : foliageMatLight
    );
    cone.position.y = (2.1 + i * 1.45) * scale;
    cone.rotation.y = i * 0.5;
    cone.castShadow = true;
    cone.receiveShadow = true;
    tree.add(cone);
  }
  tree.position.set(x, 0, z);
  return tree;
}

/**
 * Builds the entire next-gen 3D world: dynamic sky, stars, rolling terrain, 4K circuit,
 * puddle reflector, pavilion, grandstand, race control tower, guardrails, ramp, cones,
 * instanced grass, trees, and 3D rain particle system.
 */
export function buildEnvironment(scene, renderer, textures, options) {
  const { timeOfDay, weather, quality } = options;
  const atmos = ATMOSPHERE_PRESETS[timeOfDay] || ATMOSPHERE_PRESETS.sunset;
  const wPreset = WEATHER_PRESETS[weather] || WEATHER_PRESETS.clear;
  const isHighOrUltra = quality !== 'medium';

  // 1. Physically-based Sky Dome with Procedural Animated Clouds
  const sky = new Sky();
  sky.scale.setScalar(10000);
  scene.add(sky);

  const skyUniforms = sky.material.uniforms;
  const sunVec = new THREE.Vector3();
  const updateSkySun = (preset, wp) => {
    const phi = THREE.MathUtils.degToRad(90 - preset.elevation);
    const theta = THREE.MathUtils.degToRad(preset.azimuth);
    sunVec.setFromSphericalCoords(1, phi, theta);

    skyUniforms.turbidity.value = preset.turbidity;
    skyUniforms.rayleigh.value = preset.rayleigh;
    skyUniforms.mieCoefficient.value = preset.mieCoefficient;
    skyUniforms.mieDirectionalG.value = preset.mieDirectionalG;
    skyUniforms.sunPosition.value.copy(sunVec);
    skyUniforms.cloudScale.value = 0.00024;
    skyUniforms.cloudSpeed.value = wp.cloudSpeed;
    skyUniforms.cloudCoverage.value = wp.cloudCoverage;
    skyUniforms.cloudDensity.value = wp.cloudDensity;
    skyUniforms.cloudElevation.value = 0.48;
    skyUniforms.showSunDisc.value = preset.isNight ? 0 : 1;
  };
  updateSkySun(atmos, wPreset);

  // 2. Night Starfield Dome
  const starCount = 1200;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.15 + Math.random() * 0.85);
    const r = 680;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xe2e8f0,
    size: 1.9,
    transparent: true,
    opacity: atmos.isNight && weather === 'clear' ? 0.88 : 0.0,
    depthWrite: false,
  });
  const starField = new THREE.Points(starGeo, starMat);
  scene.add(starField);

  // 3. Global Illumination & Atmospheric Lighting
  scene.fog = new THREE.FogExp2(atmos.fogColor, atmos.fogDensity * wPreset.fogBoost);
  if (atmos.isNight) {
    scene.background = new THREE.Color(0x040711);
  } else {
    scene.background = null; // Let Sky dome render background
  }

  const hemiLight = new THREE.HemisphereLight(
    atmos.hemiSky,
    atmos.hemiGround,
    atmos.hemiIntensity * wPreset.lightScale
  );
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(
    atmos.sunColor,
    atmos.sunIntensity * wPreset.lightScale
  );
  sunLight.position.copy(sunVec).multiplyScalar(180);
  sunLight.castShadow = true;
  const shadowSize = quality === 'ultra' ? 4096 : quality === 'high' ? 2048 : 1024;
  sunLight.shadow.mapSize.set(shadowSize, shadowSize);
  sunLight.shadow.radius = quality === 'ultra' ? 3 : quality === 'high' ? 2 : 1;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 420;
  const shadowRadius = 78; // Tight shadow frustum around car for razor-sharp shadows
  sunLight.shadow.camera.left = -shadowRadius;
  sunLight.shadow.camera.right = shadowRadius;
  sunLight.shadow.camera.top = shadowRadius;
  sunLight.shadow.camera.bottom = -shadowRadius;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Generate PMREM Global Illumination Environment Map from Sky Scene
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  const envSky = new Sky();
  envSky.scale.setScalar(1000);
  Object.keys(skyUniforms).forEach((k) => {
    if (envSky.material.uniforms[k]) {
      envSky.material.uniforms[k].value =
        skyUniforms[k].value?.clone ? skyUniforms[k].value.clone() : skyUniforms[k].value;
    }
  });
  envSky.material.uniforms.showSunDisc.value = 0;
  envScene.add(envSky);
  const envAmbient = new THREE.HemisphereLight(atmos.hemiSky, atmos.hemiGround, atmos.isNight ? 0.8 : 1.5);
  envScene.add(envAmbient);
  const envRT = pmremGenerator.fromScene(envScene, 0.035);
  scene.environment = envRT.texture;
  pmremGenerator.dispose();

  // 4. Undulating Distant Hills Landscape (flat inside 215m circuit area!)
  const terrainGeo = new THREE.PlaneGeometry(1200, 1200, 88, 88);
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const edgeDist = Math.max(Math.abs(x) - 218, Math.abs(z) - 218, 0);
    if (edgeDist > 0) {
      const hillFactor = Math.min(1.0, edgeDist / 140);
      const smoothHill = hillFactor * hillFactor * (3 - 2 * hillFactor);
      const h =
        (Math.sin(x * 0.015) * Math.cos(z * 0.014) * 14 +
          Math.sin(x * 0.032 + 1.2) * Math.sin(z * 0.028) * 7 +
          16) *
        smoothHill;
      tPos.setY(i, Math.max(0, h));
    }
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    color: atmos.isNight ? 0x16241b : 0x3b5f42,
    map: textures.grassTextures.map,
    normalMap: textures.grassTextures.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.94,
    metalness: 0.02,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // 5. High-Res 4K Circuit Surface with Wet-Road Clearcoat Response
  const trackWidth = 420;
  const trackMat = new THREE.MeshPhysicalMaterial({
    map: textures.trackTextures.map,
    normalMap: textures.asphaltDetail.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: textures.trackTextures.roughnessMap,
    roughness: THREE.MathUtils.lerp(0.95, 0.24, wPreset.wetness),
    metalness: THREE.MathUtils.lerp(0.08, 0.22, wPreset.wetness),
    clearcoat: wPreset.wetness * 0.85,
    clearcoatRoughness: 0.12,
    envMapIntensity: THREE.MathUtils.lerp(0.75, 1.9, wPreset.wetness),
  });
  const trackGeo = new THREE.PlaneGeometry(trackWidth, trackWidth);
  trackGeo.rotateX(-Math.PI / 2);
  const trackMesh = new THREE.Mesh(trackGeo, trackMat);
  trackMesh.position.y = 0.03;
  trackMesh.receiveShadow = true;
  scene.add(trackMesh);

  // 6. Real-Time Planar Puddle Reflector Overlay (visible when wet/rain!)
  const puddleShader = createPuddleReflectorShader(textures.puddleMaskTex);
  const puddleRes = quality === 'ultra' ? 1024 : 512;
  const puddleGeo = new THREE.PlaneGeometry(trackWidth, trackWidth);
  const puddleReflector = new Reflector(puddleGeo, {
    color: 0xbcd4e6,
    textureWidth: puddleRes,
    textureHeight: puddleRes,
    clipBias: 0.003,
    shader: puddleShader,
    multisample: quality === 'ultra' ? 4 : 0,
  });
  puddleReflector.rotation.x = -Math.PI / 2;
  puddleReflector.position.y = 0.042;
  puddleReflector.material.transparent = true;
  puddleReflector.material.depthWrite = false;
  puddleReflector.material.uniforms.uWetness.value = wPreset.wetness;
  puddleReflector.material.uniforms.uRainIntensity.value = wPreset.rainIntensity;
  puddleReflector.visible = wPreset.wetness > 0.05 && isHighOrUltra;
  scene.add(puddleReflector);

  // 7. AutoVault Proving Grounds Pavilion, Pit Garages, Control Tower & Grandstands
  const archGroup = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.28 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82, metalness: 0.1 });
  const facadeMat = new THREE.MeshPhysicalMaterial({
    map: textures.facadeTex,
    emissive: 0x1e3a5f,
    emissiveMap: textures.facadeTex,
    emissiveIntensity: atmos.isNight ? 1.4 : 0.65,
    metalness: 0.25,
    roughness: 0.08,
    clearcoat: 1.0,
    envMapIntensity: 1.8,
  });

  // Main Pavilion Hangar (z = -135)
  const bldg = new THREE.Mesh(new THREE.BoxGeometry(62, 13, 24), steelMat);
  bldg.position.set(0, 6.5, -138);
  bldg.castShadow = true;
  bldg.receiveShadow = true;
  archGroup.add(bldg);

  const glassWall = new THREE.Mesh(new THREE.BoxGeometry(58, 10.5, 0.4), facadeMat);
  glassWall.position.set(0, 5.5, -125.9);
  archGroup.add(glassWall);

  // Cantilevered Steel Canopy & Support Columns
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(44, 0.6, 12), steelMat);
  canopy.position.set(0, 6.6, -120);
  canopy.castShadow = true;
  archGroup.add(canopy);

  [-18, -6, 6, 18].forEach((cx) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 6.6, 12), steelMat);
    col.position.set(cx, 3.3, -115.2);
    col.castShadow = true;
    archGroup.add(col);
  });

  // Glowing Neon Rooftop Branding
  const neonSign = new THREE.Mesh(
    new THREE.BoxGeometry(36, 2.2, 0.6),
    new THREE.MeshStandardMaterial({
      color: 0x6366f1,
      emissive: 0x4f46e5,
      emissiveIntensity: 2.2,
    })
  );
  neonSign.position.set(0, 14.3, -125.6);
  archGroup.add(neonSign);

  // Race Control Timing Tower (East side of pavilion)
  const towerCore = new THREE.Mesh(new THREE.BoxGeometry(10, 26, 10), concreteMat);
  towerCore.position.set(42, 13, -134);
  towerCore.castShadow = true;
  archGroup.add(towerCore);

  const towerPod = new THREE.Mesh(new THREE.BoxGeometry(14, 5, 13), facadeMat);
  towerPod.position.set(42, 22, -134);
  towerPod.castShadow = true;
  archGroup.add(towerPod);

  const towerRoof = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.7, 14.5), steelMat);
  towerRoof.position.set(42, 24.8, -134);
  archGroup.add(towerRoof);

  // Spectator Grandstands along South Finish Straight (outside track)
  const standBase = new THREE.Mesh(new THREE.BoxGeometry(68, 7, 14), concreteMat);
  standBase.position.set(0, 3.5, 206);
  standBase.castShadow = true;
  standBase.receiveShadow = true;
  archGroup.add(standBase);

  for (let tier = 0; tier < 5; tier++) {
    const seatRow = new THREE.Mesh(
      new THREE.BoxGeometry(66, 0.6, 2.2),
      new THREE.MeshStandardMaterial({ color: tier % 2 === 0 ? 0x1d4ed8 : 0x0f172a, roughness: 0.6 })
    );
    seatRow.position.set(0, 2.5 + tier * 1.1, 199.5 + tier * 2.3);
    archGroup.add(seatRow);
  }
  const standCanopy = new THREE.Mesh(new THREE.BoxGeometry(70, 0.5, 16), steelMat);
  standCanopy.position.set(0, 12.2, 205);
  standCanopy.rotation.x = 0.14;
  standCanopy.castShadow = true;
  archGroup.add(standCanopy);

  scene.add(archGroup);

  // 8. FIA Armco Guardrails & Corner Tire Barriers (outside 196m bound)
  const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 });
  const barrierLen = 398;
  [
    [0, 0.75, 201, barrierLen, 1.1, 0.35],
    [0, 0.75, -201, barrierLen, 1.1, 0.35],
    [201, 0.75, 0, 0.35, 1.1, barrierLen],
    [-201, 0.75, 0, 0.35, 1.1, barrierLen],
  ].forEach(([bx, by, bz, bw, bh, bd]) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), railMat);
    rail.position.set(bx, by, bz);
    rail.castShadow = true;
    rail.receiveShadow = true;
    scene.add(rail);
  });

  // 9. Trackside LED Floodlight Towers
  const lampFixtures = [];
  const lampPositions = [
    [-105, 19, -105], [105, 19, -105],
    [-105, 19, 105],  [105, 19, 105],
    [-148, 19, 0],    [148, 19, 0],
    [0, 19, -112],    [0, 19, 145],
  ];
  const lampIntensity = atmos.isNight ? 3.8 : wPreset.rainIntensity > 0 ? 1.8 : 0.9;
  lampPositions.forEach(([lx, ly, lz]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, ly, 10), steelMat);
    pole.position.set(lx, ly / 2, lz);
    pole.castShadow = true;
    scene.add(pole);

    const headMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: atmos.isNight ? 2.4 : 0.8,
    });
    const head = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 0.9), headMat);
    head.position.set(lx, ly, lz);
    scene.add(head);

    const pLight = new THREE.PointLight(0xe0f2fe, lampIntensity, 95, 1.5);
    pLight.position.set(lx, ly - 0.8, lz);
    scene.add(pLight);
    lampFixtures.push({ pLight, headMat });
  });

  // 10. Upgraded Stunt Ramp (exact gameplay box: center (65, 0.4, 0))
  const rampWidth = 14;
  const rampLength = 22;
  const rampMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    roughness: 0.35,
    metalness: 0.72,
  });
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(rampWidth, 3.4, rampLength), rampMat);
  ramp.position.set(65, 0.4, 0);
  ramp.rotation.x = 0.15;
  ramp.castShadow = true;
  ramp.receiveShadow = true;
  scene.add(ramp);

  // Ramp side rails & neon launch lip
  [-1, 1].forEach((side) => {
    const rRail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.65, rampLength), steelMat);
    rRail.position.set(65 + side * (rampWidth * 0.5 - 0.2), 2.1, 0);
    rRail.rotation.x = 0.15;
    scene.add(rRail);
  });
  const rampLip = new THREE.Mesh(
    new THREE.BoxGeometry(rampWidth, 0.22, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.0 })
  );
  rampLip.position.set(65, 2.35, 10.5);
  scene.add(rampLip);

  // 11. Upgraded Speed Trap Radar Gantry (z = -60, x: -11..11)
  const gantrySteel = steelMat;
  const amberEmitMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.8,
  });
  [-11.5, 11.5].forEach((gx) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 9.2, 12), gantrySteel);
    pillar.position.set(gx, 4.6, -60);
    pillar.castShadow = true;
    scene.add(pillar);
  });
  const gantryBridge = new THREE.Mesh(new THREE.BoxGeometry(24.5, 1.5, 1.4), gantrySteel);
  gantryBridge.position.set(0, 8.6, -60);
  gantryBridge.castShadow = true;
  scene.add(gantryBridge);

  const radarDisplay = new THREE.Mesh(new THREE.BoxGeometry(9.5, 1.0, 1.52), amberEmitMat);
  radarDisplay.position.set(0, 8.6, -60);
  scene.add(radarDisplay);

  // 12. Weighted Slalom Cones with Reflective White Collars (exact positions preserved!)
  const coneMeshes = [];
  const coneBodyGeo = new THREE.ConeGeometry(0.35, 0.9, 16);
  const coneBaseGeo = new THREE.BoxGeometry(0.82, 0.08, 0.82);
  const coneCollarGeo = new THREE.CylinderGeometry(0.18, 0.25, 0.24, 16, 1, true);
  const coneOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
  const coneCollarMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });
  const coneBaseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });

  for (let i = 0; i < 9; i++) {
    const coneGroup = new THREE.Group();
    const cBody = new THREE.Mesh(coneBodyGeo, coneOrangeMat);
    cBody.position.y = 0.45;
    cBody.castShadow = true;
    const cBase = new THREE.Mesh(coneBaseGeo, coneBaseMat);
    cBase.position.y = 0.04;
    cBase.castShadow = true;
    const cCollar = new THREE.Mesh(coneCollarGeo, coneCollarMat);
    cCollar.position.y = 0.52;
    coneGroup.add(cBody, cBase, cCollar);
    coneGroup.position.set(-60 + (i % 2 === 0 ? 3.5 : -3.5), 0, -45 + i * 11);
    scene.add(coneGroup);
    coneMeshes.push({ mesh: coneGroup, hit: false, originalPos: coneGroup.position.clone() });
  }

  // 13. Trees & Instanced Trackside Grass Tufts (1 draw call for thousands of tufts!)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.92 });
  const foliageDark = new THREE.MeshStandardMaterial({
    color: atmos.isNight ? 0x0b2919 : 0x14532d,
    roughness: 0.82,
    flatShading: true,
  });
  const foliageLight = new THREE.MeshStandardMaterial({
    color: atmos.isNight ? 0x113822 : 0x166534,
    roughness: 0.78,
    flatShading: true,
  });

  const treeCoords = [
    [-168, -168], [-128, -178], [-82, -172], [82, -172], [128, -178], [168, -168],
    [-168, 168], [-118, 182], [-66, 174], [66, 174], [118, 182], [168, 168],
    [-184, -95], [-188, -20], [-184, 75], [184, -95], [188, -20], [184, 75],
    [-75, -75], [-92, -58], [75, -75], [92, -58],
    [-75, 75], [-92, 58], [75, 75], [92, 58],
    [-235, -140], [-245, 30], [-235, 145], [235, -140], [245, 30], [235, 145],
  ];
  treeCoords.forEach(([tx, tz], idx) => {
    const scale = 0.85 + ((idx * 37) % 10) * 0.045;
    scene.add(buildPineTree(tx, tz, scale, trunkMat, foliageDark, foliageLight));
  });

  // Instanced Grass Clusters in infield islands & outer verges
  const grassCount = quality === 'ultra' ? 2400 : 1200;
  const bladeGeo = new THREE.ConeGeometry(0.14, 0.65, 4);
  bladeGeo.translate(0, 0.32, 0);
  const bladeMat = new THREE.MeshStandardMaterial({
    color: atmos.isNight ? 0x163824 : 0x22683a,
    roughness: 0.88,
  });
  const grassInstanced = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);
  grassInstanced.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let placed = 0;
  let attempts = 0;
  while (placed < grassCount && attempts < grassCount * 6) {
    attempts++;
    const gx = (Math.random() - 0.5) * 380;
    const gz = (Math.random() - 0.5) * 380;
    // Keep grass off the central testing plaza & off the asphalt circuit track
    const inPlaza = Math.abs(gx) < 88 && gz > -125 && gz < 125;
    const onOuterRoad = Math.abs(gx) > 138 || Math.abs(gz) > 138;
    if (!inPlaza && !onOuterRoad) {
      dummy.position.set(gx, 0.03, gz);
      dummy.rotation.set((Math.random() - 0.5) * 0.25, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.25);
      const s = 0.7 + Math.random() * 0.9;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      grassInstanced.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
  }
  grassInstanced.count = placed;
  grassInstanced.instanceMatrix.needsUpdate = true;
  scene.add(grassInstanced);

  // 14. 3D Falling Rain Streaks System (moves smoothly around the car!)
  const rainCount = 1500;
  const rainPositions = new Float32Array(rainCount * 6);
  for (let i = 0; i < rainCount; i++) {
    const rx = (Math.random() - 0.5) * 70;
    const ry = Math.random() * 28;
    const rz = (Math.random() - 0.5) * 70;
    rainPositions[i * 6] = rx;
    rainPositions[i * 6 + 1] = ry;
    rainPositions[i * 6 + 2] = rz;
    rainPositions[i * 6 + 3] = rx - 0.08;
    rainPositions[i * 6 + 4] = ry - 0.85;
    rainPositions[i * 6 + 5] = rz - 0.12;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xcbd5e1,
    transparent: true,
    opacity: wPreset.rainIntensity * 0.42,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.visible = wPreset.rainIntensity > 0.05;
  rainLines.frustumCulled = false;
  scene.add(rainLines);

  // 15. Tire Smoke / Wet Water-Spray Particle Pool
  const maxParticles = 60;
  const smokeParticles = [];
  const smokeGeo = new THREE.SphereGeometry(0.38, 8, 8);
  const smokeBaseMat = new THREE.MeshStandardMaterial({
    color: wPreset.wetness > 0.4 ? 0xcbd5e1 : 0xe2e8f0,
    roughness: 1.0,
    metalness: 0.0,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  for (let i = 0; i < maxParticles; i++) {
    const p = new THREE.Mesh(smokeGeo, smokeBaseMat.clone());
    p.visible = false;
    scene.add(p);
    smokeParticles.push({ mesh: p, life: 0, maxLife: 1.15 });
  }

  return {
    sky,
    skyUniforms,
    sunLight,
    puddleReflector,
    rainLines,
    rainMat,
    cones: coneMeshes,
    smokeParticles,
    envRT,
    exposure: atmos.exposure,
    update(dt, nowSec, carPos, rainStrength) {
      // Animate volumetric clouds
      skyUniforms.time.value = nowSec;

      // Move directional shadow frustum with car for razor-sharp shadows everywhere!
      sunLight.position.set(
        carPos.x + sunVec.x * 160,
        Math.max(25, sunVec.y * 160),
        carPos.z + sunVec.z * 160
      );
      sunLight.target.position.copy(carPos);
      sunLight.target.updateMatrixWorld();

      // Update puddle ripples
      if (puddleReflector.visible) {
        puddleReflector.material.uniforms.uTime.value = nowSec;
      }

      // Update 3D rain streaks around camera/car
      if (rainLines.visible && rainStrength > 0.05) {
        const attr = rainGeo.attributes.position;
        const arr = attr.array;
        const fallDist = 36 * dt;
        const windX = -3.2 * dt;
        const windZ = -4.0 * dt;
        for (let i = 0; i < rainCount; i++) {
          const idx = i * 6;
          arr[idx] += windX;
          arr[idx + 1] -= fallDist;
          arr[idx + 2] += windZ;

          if (arr[idx + 1] < 0) {
            arr[idx] = carPos.x + (Math.random() - 0.5) * 70;
            arr[idx + 1] = 24 + Math.random() * 6;
            arr[idx + 2] = carPos.z + (Math.random() - 0.5) * 70;
          }
          // Keep wrapped horizontally around car
          if (Math.abs(arr[idx] - carPos.x) > 36) arr[idx] = carPos.x + (Math.random() - 0.5) * 68;
          if (Math.abs(arr[idx + 2] - carPos.z) > 36) arr[idx + 2] = carPos.z + (Math.random() - 0.5) * 68;

          arr[idx + 3] = arr[idx] - 0.09;
          arr[idx + 4] = arr[idx + 1] - 0.9;
          arr[idx + 5] = arr[idx + 2] - 0.12;
        }
        attr.needsUpdate = true;
      }
    },
    dispose() {
      envRT.dispose();
      puddleReflector.dispose();
    },
  };
}
