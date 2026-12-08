import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * Generates a smooth, multi-station lofted body mesh with rounded corner chamfers
 * so vehicle silhouettes look fluid and sculpted rather than boxy.
 */
function createSmoothLoftGeometry(rings, bottomY) {
  const positions = [];
  const uvs = [];
  const indices = [];
  // 8 vertices per ring: bottom-left, bottom-right, mid-right, top-right-bevel, top-right, top-left, top-left-bevel, mid-left
  const vertsPerRing = 8;

  rings.forEach((ring, rIdx) => {
    const w = ring.width;
    const h = ring.height;
    const y0 = bottomY + (ring.bottomOffset || 0);
    const bevelX = ring.bevelX ?? w * 0.14;
    const bevelY = ring.bevelY ?? h * 0.16;
    const midOut = ring.midFlare ?? w * 0.04;
    const vCoord = rIdx / (rings.length - 1);

    const pts = [
      [-w * 0.9, y0],
      [w * 0.9, y0],
      [w + midOut, y0 + h * 0.45],
      [w, y0 + h - bevelY],
      [w - bevelX, y0 + h],
      [-w + bevelX, y0 + h],
      [-w, y0 + h - bevelY],
      [-w - midOut, y0 + h * 0.45],
    ];

    pts.forEach(([px, py], pIdx) => {
      positions.push(px, py, ring.z);
      uvs.push(pIdx / vertsPerRing, vCoord);
    });
  });

  for (let i = 0; i < rings.length - 1; i++) {
    const a = i * vertsPerRing;
    const b = (i + 1) * vertsPerRing;
    for (let s = 0; s < vertsPerRing; s++) {
      const next = (s + 1) % vertsPerRing;
      indices.push(a + s, b + s, b + next, a + s, b + next, a + next);
    }
  }

  // Cap front and back
  const capRing = (offset, flip) => {
    for (let s = 1; s < vertsPerRing - 1; s++) {
      if (flip) {
        indices.push(offset, offset + s + 1, offset + s);
      } else {
        indices.push(offset, offset + s, offset + s + 1);
      }
    }
  };
  capRing(0, true);
  capRing((rings.length - 1) * vertsPerRing, false);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Generates a realistic rounded-shoulder automotive tire profile via LatheGeometry.
 */
function createTireProfileGeometry(outerRadius, width) {
  const innerRadius = outerRadius * 0.67;
  const halfW = width * 0.5;
  const pts = [
    new THREE.Vector2(innerRadius, -halfW * 0.88),
    new THREE.Vector2(outerRadius * 0.84, -halfW),
    new THREE.Vector2(outerRadius * 0.97, -halfW * 0.9),
    new THREE.Vector2(outerRadius, -halfW * 0.62),
    new THREE.Vector2(outerRadius, halfW * 0.62),
    new THREE.Vector2(outerRadius * 0.97, halfW * 0.9),
    new THREE.Vector2(outerRadius * 0.84, halfW),
    new THREE.Vector2(innerRadius, halfW * 0.88),
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.rotateZ(Math.PI / 2);
  return geo;
}

function createLicensePlateTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 28, 64);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AUTOVAULT', 142, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds an ultra-detailed AAA 3D vehicle assembly tailored to the car's category,
 * horsepower, paint color, and shared PBR textures.
 */
export function buildDetailedCarModel(car, paintColorHex, textures) {
  const carGroup = new THREE.Group();
  const chassisGroup = new THREE.Group();
  carGroup.add(chassisGroup);

  const {
    carbonTextures,
    rotorTex,
    tireTreadTex,
    contactShadowTex,
    paintMicroTex,
  } = textures;

  // 1. Physical Clearcoat Metallic Paint
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: paintColorHex,
    metalness: 0.82,
    roughness: 0.16,
    roughnessMap: paintMicroTex || null,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 1.0,
    envMapIntensity: 1.65,
  });

  // Subtle lower-rocker weathered/road-dust trim finish
  const roadWearMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e24,
    metalness: 0.25,
    roughness: 0.78,
    envMapIntensity: 0.6,
  });

  // 2x2 Twill Carbon Fiber Trim
  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: carbonTextures?.map || null,
    bumpMap: carbonTextures?.bumpMap || null,
    bumpScale: 0.012,
    metalness: 0.35,
    roughness: 0.28,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.3,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.98,
    roughness: 0.07,
    envMapIntensity: 1.8,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x111419,
    metalness: 0.4,
    roughness: 0.55,
  });

  // Reflective Automotive Tinted Glass
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1526,
    metalness: 0.1,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.64,
    reflectivity: 1.0,
    envMapIntensity: 2.2,
  });

  const interiorLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x18191f,
    roughness: 0.65,
    metalness: 0.1,
  });

  const screenMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  // Wheel & Brake Materials
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x171b20,
    roughness: 0.84,
    metalness: 0.05,
    bumpMap: tireTreadTex || null,
    bumpScale: 0.02,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee9,
    metalness: 0.94,
    roughness: 0.14,
    envMapIntensity: 1.7,
  });
  const brakeDiscMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: rotorTex || null,
    metalness: 0.9,
    roughness: 0.25,
    envMapIntensity: 1.2,
  });

  const isSupercar = car.category === 'Sports' && car.horsepower >= 600;
  const caliperColor = isSupercar ? 0xf59e0b : car.category === 'Electric' ? 0x0ea5e9 : 0xe11d48;
  const caliperMat = new THREE.MeshPhysicalMaterial({
    color: caliperColor,
    metalness: 0.5,
    roughness: 0.25,
    clearcoat: 0.9,
  });

  let bodyLength = 4.52;
  let bodyWidth = 1.98;
  let bodyHeight = 0.72;
  let cabinHeight = 0.56;
  let wheelRadius = 0.37;
  let tireWidth = 0.27;
  let groundOffset = 0.34;

  if (car.category === 'Truck') {
    bodyLength = 5.25;
    bodyWidth = 2.18;
    bodyHeight = 0.98;
    cabinHeight = 0.74;
    wheelRadius = 0.47;
    tireWidth = 0.32;
    groundOffset = 0.5;
  } else if (car.category === 'SUV') {
    bodyLength = 4.78;
    bodyWidth = 2.08;
    bodyHeight = 0.9;
    cabinHeight = 0.76;
    wheelRadius = 0.43;
    tireWidth = 0.29;
    groundOffset = 0.44;
  } else if (car.category === 'Sports') {
    bodyLength = 4.42;
    bodyWidth = 2.02;
    bodyHeight = 0.62;
    cabinHeight = 0.46;
    wheelRadius = 0.36;
    tireWidth = 0.3;
    groundOffset = 0.29;
  }

  if (isSupercar) {
    bodyLength = 4.58;
    bodyWidth = 2.14;
    bodyHeight = 0.54;
    cabinHeight = 0.4;
    wheelRadius = 0.39;
    tireWidth = 0.33;
    groundOffset = 0.26;
  }

  // 2. Sculpted Multi-Ring Fuselage Body
  let bodyProfile;
  if (car.category === 'Truck') {
    bodyProfile = [
      { z: -bodyLength * 0.5, width: bodyWidth * 0.45, height: bodyHeight * 0.85, bottomOffset: 0.08 },
      { z: -bodyLength * 0.32, width: bodyWidth * 0.49, height: bodyHeight * 0.98 },
      { z: -bodyLength * 0.04, width: bodyWidth * 0.5, height: bodyHeight * 1.0, midFlare: 0.06 },
      { z: bodyLength * 0.26, width: bodyWidth * 0.49, height: bodyHeight * 0.96, midFlare: 0.06 },
      { z: bodyLength * 0.44, width: bodyWidth * 0.46, height: bodyHeight * 0.84 },
      { z: bodyLength * 0.51, width: bodyWidth * 0.39, height: bodyHeight * 0.64, bottomOffset: 0.08 },
    ];
  } else if (isSupercar) {
    bodyProfile = [
      { z: -bodyLength * 0.5, width: bodyWidth * 0.41, height: bodyHeight * 0.68, bottomOffset: 0.08 },
      { z: -bodyLength * 0.34, width: bodyWidth * 0.49, height: bodyHeight * 0.96, midFlare: 0.09 },
      { z: -bodyLength * 0.1, width: bodyWidth * 0.51, height: bodyHeight * 1.02, midFlare: 0.07 },
      { z: bodyLength * 0.14, width: bodyWidth * 0.49, height: bodyHeight * 0.95, midFlare: 0.06 },
      { z: bodyLength * 0.36, width: bodyWidth * 0.46, height: bodyHeight * 0.78, midFlare: 0.05 },
      { z: bodyLength * 0.51, width: bodyWidth * 0.34, height: bodyHeight * 0.42, bottomOffset: 0.04 },
    ];
  } else if (car.category === 'Sports') {
    bodyProfile = [
      { z: -bodyLength * 0.5, width: bodyWidth * 0.42, height: bodyHeight * 0.72, bottomOffset: 0.06 },
      { z: -bodyLength * 0.32, width: bodyWidth * 0.49, height: bodyHeight * 0.96, midFlare: 0.07 },
      { z: -bodyLength * 0.05, width: bodyWidth * 0.5, height: bodyHeight * 1.0, midFlare: 0.05 },
      { z: bodyLength * 0.22, width: bodyWidth * 0.48, height: bodyHeight * 0.9, midFlare: 0.06 },
      { z: bodyLength * 0.41, width: bodyWidth * 0.44, height: bodyHeight * 0.72 },
      { z: bodyLength * 0.51, width: bodyWidth * 0.36, height: bodyHeight * 0.48, bottomOffset: 0.04 },
    ];
  } else if (car.category === 'SUV') {
    bodyProfile = [
      { z: -bodyLength * 0.5, width: bodyWidth * 0.44, height: bodyHeight * 0.85, bottomOffset: 0.07 },
      { z: -bodyLength * 0.3, width: bodyWidth * 0.49, height: bodyHeight * 0.98, midFlare: 0.05 },
      { z: bodyLength * 0.05, width: bodyWidth * 0.5, height: bodyHeight * 1.0, midFlare: 0.05 },
      { z: bodyLength * 0.32, width: bodyWidth * 0.48, height: bodyHeight * 0.94, midFlare: 0.05 },
      { z: bodyLength * 0.46, width: bodyWidth * 0.44, height: bodyHeight * 0.8 },
      { z: bodyLength * 0.51, width: bodyWidth * 0.38, height: bodyHeight * 0.64, bottomOffset: 0.06 },
    ];
  } else {
    bodyProfile = [
      { z: -bodyLength * 0.5, width: bodyWidth * 0.43, height: bodyHeight * 0.74, bottomOffset: 0.06 },
      { z: -bodyLength * 0.3, width: bodyWidth * 0.49, height: bodyHeight * 0.96, midFlare: 0.06 },
      { z: bodyLength * 0.02, width: bodyWidth * 0.5, height: bodyHeight * 1.0, midFlare: 0.05 },
      { z: bodyLength * 0.28, width: bodyWidth * 0.48, height: bodyHeight * 0.88, midFlare: 0.05 },
      { z: bodyLength * 0.44, width: bodyWidth * 0.43, height: bodyHeight * 0.7 },
      { z: bodyLength * 0.51, width: bodyWidth * 0.36, height: bodyHeight * 0.52, bottomOffset: 0.04 },
    ];
  }

  const lowerBodyGeo = createSmoothLoftGeometry(bodyProfile, groundOffset);
  const lowerBody = new THREE.Mesh(lowerBodyGeo, bodyMat);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  chassisGroup.add(lowerBody);

  // Sculpted Hood Power Bulge & Carbon Heat Extractors
  const hoodGeo = new RoundedBoxGeometry(
    bodyWidth * 0.72,
    0.07,
    bodyLength * 0.26,
    4,
    0.03
  );
  const hood = new THREE.Mesh(hoodGeo, bodyMat);
  hood.position.set(0, groundOffset + bodyHeight * 0.96, bodyLength * 0.28);
  hood.rotation.x = car.category === 'Sports' ? -0.06 : -0.03;
  hood.castShadow = true;
  chassisGroup.add(hood);

  if (car.category === 'Sports' || car.horsepower >= 450) {
    [-1, 1].forEach((side) => {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.36), carbonMat);
      vent.position.set(side * (bodyWidth * 0.22), groundOffset + bodyHeight * 1.0, bodyLength * 0.25);
      vent.rotation.x = -0.05;
      chassisGroup.add(vent);
    });
  }

  // 3. Wheel-Well Dark Liners + Sculpted Fender Flares
  const wheelZFront = bodyLength * 0.31;
  const wheelZRear = -bodyLength * 0.31;
  const wheelPositions = [
    { x: -bodyWidth / 2 - 0.03, y: wheelRadius, z: wheelZFront, isFront: true },
    { x: bodyWidth / 2 + 0.03,  y: wheelRadius, z: wheelZFront, isFront: true },
    { x: -bodyWidth / 2 - 0.03, y: wheelRadius, z: wheelZRear, isFront: false },
    { x: bodyWidth / 2 + 0.03,  y: wheelRadius, z: wheelZRear, isFront: false },
  ];

  wheelPositions.forEach((pos) => {
    const side = Math.sign(pos.x);
    // Dark inner wheel well shadow cylinder
    const wellGeo = new THREE.CylinderGeometry(wheelRadius * 1.15, wheelRadius * 1.15, 0.38, 20, 1, false, 0, Math.PI);
    wellGeo.rotateZ(Math.PI / 2);
    wellGeo.rotateY(Math.PI / 2);
    const well = new THREE.Mesh(wellGeo, darkTrimMat);
    well.position.set(pos.x - side * 0.14, pos.y, pos.z);
    chassisGroup.add(well);

    // Sculpted Fender Arch Flare
    const flareGeo = new THREE.TorusGeometry(wheelRadius * 1.14, 0.055, 10, 24, Math.PI);
    flareGeo.rotateY(Math.PI / 2);
    const flare = new THREE.Mesh(flareGeo, car.category === 'SUV' || car.category === 'Truck' ? roadWearMat : bodyMat);
    flare.position.set(pos.x + side * 0.01, pos.y - 0.02, pos.z);
    flare.castShadow = true;
    chassisGroup.add(flare);
  });

  // 4. Carbon Splitter, Side Rocker Skirts, Road-Dirt Lower Trim, & Rear Diffuser
  const frontSplitter = new THREE.Mesh(
    new RoundedBoxGeometry(bodyWidth * 1.03, 0.055, 0.45, 2, 0.02),
    carbonMat
  );
  frontSplitter.position.set(0, groundOffset + 0.03, bodyLength * 0.47);
  frontSplitter.castShadow = true;
  chassisGroup.add(frontSplitter);

  [-1, 1].forEach((side) => {
    // Carbon side aero skirt
    const skirt = new THREE.Mesh(
      new RoundedBoxGeometry(0.11, 0.085, bodyLength * 0.42, 2, 0.02),
      carbonMat
    );
    skirt.position.set(side * (bodyWidth * 0.5 + 0.02), groundOffset + 0.05, 0);
    skirt.castShadow = true;
    chassisGroup.add(skirt);

    // Subtle realistic lower road-splash/wear panel along rocker
    const wearStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.09, bodyLength * 0.4),
      roadWearMat
    );
    wearStrip.position.set(side * (bodyWidth * 0.5 + 0.05), groundOffset + 0.06, 0);
    chassisGroup.add(wearStrip);

    // Flush Door Handle
    const handle = new THREE.Mesh(
      new RoundedBoxGeometry(0.035, 0.035, 0.2, 2, 0.01),
      chromeMat
    );
    handle.position.set(side * (bodyWidth * 0.515), groundOffset + bodyHeight * 0.78, -0.05);
    chassisGroup.add(handle);

    // Sculpted Side Mirror + Amber Turn Strip
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.06), darkTrimMat);
    stalk.position.set(side * (bodyWidth * 0.49), groundOffset + bodyHeight + 0.05, bodyLength * 0.16);
    chassisGroup.add(stalk);

    const mirrorCap = new THREE.Mesh(
      new RoundedBoxGeometry(0.22, 0.11, 0.14, 3, 0.03),
      isSupercar ? carbonMat : bodyMat
    );
    mirrorCap.position.set(side * (bodyWidth * 0.56), groundOffset + bodyHeight + 0.09, bodyLength * 0.15);
    mirrorCap.castShadow = true;
    chassisGroup.add(mirrorCap);

    const turnStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.02, 0.02),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b })
    );
    turnStrip.position.set(side * (bodyWidth * 0.56), groundOffset + bodyHeight + 0.09, bodyLength * 0.215);
    chassisGroup.add(turnStrip);
  });

  // Rear Carbon Diffuser + Vertical Aero Fins
  const diffuser = new THREE.Mesh(
    new RoundedBoxGeometry(bodyWidth * 0.86, 0.14, 0.34, 2, 0.02),
    carbonMat
  );
  diffuser.position.set(0, groundOffset + 0.09, -bodyLength * 0.48);
  chassisGroup.add(diffuser);

  for (let f = -2; f <= 2; f++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.12, 0.32), carbonMat);
    fin.position.set(f * (bodyWidth * 0.13), groundOffset + 0.08, -bodyLength * 0.49);
    chassisGroup.add(fin);
  }

  // Rear License Plate
  const plateMat = new THREE.MeshStandardMaterial({
    map: createLicensePlateTexture(),
    roughness: 0.35,
    metalness: 0.15,
  });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.13, 0.02), plateMat);
  plate.position.set(0, groundOffset + bodyHeight * 0.42, -bodyLength * 0.505);
  chassisGroup.add(plate);

  // Front Grille Housing & Horizontal Mesh Slats
  const grilleHousing = new THREE.Mesh(
    new RoundedBoxGeometry(bodyWidth * 0.64, bodyHeight * 0.38, 0.1, 2, 0.02),
    darkTrimMat
  );
  grilleHousing.position.set(0, groundOffset + bodyHeight * 0.36, bodyLength * 0.495);
  chassisGroup.add(grilleHousing);

  for (let slat = -1; slat <= 1; slat++) {
    const slatMesh = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.58, 0.018, 0.12),
      chromeMat
    );
    slatMesh.position.set(0, groundOffset + bodyHeight * 0.36 + slat * 0.06, bodyLength * 0.5);
    chassisGroup.add(slatMesh);
  }

  // AutoVault Chrome Front Emblem
  const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.025, 20), chromeMat);
  emblem.rotation.x = Math.PI / 2;
  emblem.position.set(0, groundOffset + bodyHeight * 0.66, bodyLength * 0.502);
  chassisGroup.add(emblem);

  // 5. Cabin, Panoramic Glass, Interior Details & Steering Wheel
  let steeringWheelMesh = null;

  if (car.category === 'Truck') {
    const truckCabProfile = [
      { z: bodyLength * 0.02, width: bodyWidth * 0.45, height: cabinHeight * 0.85 },
      { z: bodyLength * 0.18, width: bodyWidth * 0.45, height: cabinHeight * 0.98 },
      { z: bodyLength * 0.34, width: bodyWidth * 0.42, height: cabinHeight * 0.82 },
      { z: bodyLength * 0.42, width: bodyWidth * 0.36, height: cabinHeight * 0.18 },
    ];
    const cab = new THREE.Mesh(
      createSmoothLoftGeometry(truckCabProfile, groundOffset + bodyHeight - 0.04),
      bodyMat
    );
    cab.castShadow = true;
    chassisGroup.add(cab);

    const win = new THREE.Mesh(
      new RoundedBoxGeometry(bodyWidth * 0.82, cabinHeight * 0.68, 0.08, 2, 0.02),
      glassMat
    );
    win.position.set(0, groundOffset + bodyHeight + cabinHeight * 0.46, bodyLength * 0.39);
    win.rotation.x = -0.35;
    chassisGroup.add(win);

    // Bed tonneau & rails
    const railGeo = new THREE.BoxGeometry(0.09, 0.24, bodyLength * 0.45);
    [-1, 1].forEach((side) => {
      const rail = new THREE.Mesh(railGeo, carbonMat);
      rail.position.set(side * (bodyWidth * 0.47), groundOffset + bodyHeight + 0.12, -bodyLength * 0.24);
      chassisGroup.add(rail);
    });
  } else {
    const cabinBase = groundOffset + bodyHeight - 0.05;
    let cabinProfile;
    if (isSupercar) {
      cabinProfile = [
        { z: -bodyLength * 0.28, width: bodyWidth * 0.36, height: cabinHeight * 0.22 },
        { z: -bodyLength * 0.16, width: bodyWidth * 0.42, height: cabinHeight * 0.88 },
        { z: bodyLength * 0.04, width: bodyWidth * 0.4, height: cabinHeight * 1.0 },
        { z: bodyLength * 0.24, width: bodyWidth * 0.33, height: cabinHeight * 0.68 },
        { z: bodyLength * 0.34, width: bodyWidth * 0.2, height: cabinHeight * 0.14 },
      ];
    } else if (car.category === 'SUV') {
      cabinProfile = [
        { z: -bodyLength * 0.41, width: bodyWidth * 0.42, height: cabinHeight * 0.72 },
        { z: -bodyLength * 0.25, width: bodyWidth * 0.44, height: cabinHeight * 1.0 },
        { z: bodyLength * 0.12, width: bodyWidth * 0.43, height: cabinHeight * 1.0 },
        { z: bodyLength * 0.28, width: bodyWidth * 0.38, height: cabinHeight * 0.64 },
        { z: bodyLength * 0.36, width: bodyWidth * 0.26, height: cabinHeight * 0.14 },
      ];
    } else {
      cabinProfile = [
        { z: -bodyLength * 0.33, width: bodyWidth * 0.39, height: cabinHeight * 0.24 },
        { z: -bodyLength * 0.2, width: bodyWidth * 0.43, height: cabinHeight * 0.92 },
        { z: bodyLength * 0.06, width: bodyWidth * 0.42, height: cabinHeight * 1.0 },
        { z: bodyLength * 0.25, width: bodyWidth * 0.35, height: cabinHeight * 0.64 },
        { z: bodyLength * 0.34, width: bodyWidth * 0.22, height: cabinHeight * 0.14 },
      ];
    }

    const cabinGlass = new THREE.Mesh(createSmoothLoftGeometry(cabinProfile, cabinBase), glassMat);
    cabinGlass.castShadow = true;
    chassisGroup.add(cabinGlass);

    // Painted Roof Cap & Panoramic Glass Insert + Shark-fin Antenna
    const roofLength = car.category === 'SUV' ? bodyLength * 0.44 : bodyLength * 0.28;
    const roofCap = new THREE.Mesh(
      new RoundedBoxGeometry(bodyWidth * 0.74, 0.055, roofLength, 3, 0.025),
      isSupercar ? carbonMat : bodyMat
    );
    roofCap.position.set(0, cabinBase + cabinHeight - 0.01, -0.06);
    roofCap.castShadow = true;
    chassisGroup.add(roofCap);

    const panoRoof = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.56, 0.062, roofLength * 0.72),
      glassMat
    );
    panoRoof.position.set(0, cabinBase + cabinHeight - 0.008, -0.04);
    chassisGroup.add(panoRoof);

    const sharkFin = new THREE.Mesh(
      new THREE.ConeGeometry(0.04, 0.14, 4),
      carbonMat
    );
    sharkFin.rotation.x = -0.35;
    sharkFin.position.set(0, cabinBase + cabinHeight + 0.06, -roofLength * 0.42);
    chassisGroup.add(sharkFin);

    // Detailed Cabin Interior (Visible through glass & cockpit view)
    const dash = new THREE.Mesh(
      new RoundedBoxGeometry(bodyWidth * 0.72, 0.22, 0.34, 2, 0.03),
      interiorLeatherMat
    );
    dash.position.set(0, cabinBase + 0.12, bodyLength * 0.16);
    chassisGroup.add(dash);

    // Glowing Digital Gauge Cluster & Infotainment Screen
    const clusterScreen = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.03), screenMat);
    clusterScreen.position.set(-0.34, cabinBase + 0.2, bodyLength * 0.14);
    chassisGroup.add(clusterScreen);

    const centerScreen = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.03), screenMat);
    centerScreen.position.set(0, cabinBase + 0.23, bodyLength * 0.12);
    centerScreen.rotation.y = -0.15;
    chassisGroup.add(centerScreen);

    // Two Sport Bucket Seats
    [-0.35, 0.35].forEach((seatX) => {
      const seatBack = new THREE.Mesh(
        new RoundedBoxGeometry(0.36, 0.46, 0.12, 2, 0.04),
        interiorLeatherMat
      );
      seatBack.position.set(seatX, cabinBase + 0.22, -0.26);
      seatBack.rotation.x = -0.18;
      chassisGroup.add(seatBack);

      const headrest = new THREE.Mesh(
        new RoundedBoxGeometry(0.18, 0.14, 0.09, 2, 0.03),
        interiorLeatherMat
      );
      headrest.position.set(seatX, cabinBase + 0.48, -0.31);
      chassisGroup.add(headrest);
    });

    // Animated Steering Wheel Group (rotates with steeringAngle!)
    steeringWheelMesh = new THREE.Group();
    steeringWheelMesh.position.set(-0.35, cabinBase + 0.22, bodyLength * 0.07);
    steeringWheelMesh.rotation.x = 0.36;
    const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.022, 10, 24), carbonMat);
    const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 12), chromeMat);
    swHub.rotation.x = Math.PI / 2;
    const swSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.032, 0.02), chromeMat);
    steeringWheelMesh.add(swRim, swHub, swSpoke);
    chassisGroup.add(steeringWheelMesh);

    // Active Rear GT Wing / Lip Spoiler
    if (car.category === 'Sports' || car.horsepower >= 420) {
      const wingWidth = isSupercar ? bodyWidth * 0.98 : bodyWidth * 0.88;
      const wing = new THREE.Mesh(
        new RoundedBoxGeometry(wingWidth, 0.045, 0.3, 2, 0.015),
        carbonMat
      );
      wing.position.set(0, groundOffset + bodyHeight + 0.34, -bodyLength * 0.46);
      wing.rotation.x = 0.08;
      wing.castShadow = true;
      chassisGroup.add(wing);

      [-1, 1].forEach((side) => {
        const endPlate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.34), carbonMat);
        endPlate.position.set(side * (wingWidth * 0.5), groundOffset + bodyHeight + 0.34, -bodyLength * 0.46);
        chassisGroup.add(endPlate);

        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.12), carbonMat);
        pylon.position.set(side * (bodyWidth * 0.26), groundOffset + bodyHeight + 0.19, -bodyLength * 0.45);
        chassisGroup.add(pylon);
      });
    }
  }

  // 6. Quad Chrome Exhausts with Inner Dark Cores
  const exhaustOffsets = car.category === 'Electric' ? [] : [-0.34, -0.23, 0.23, 0.34];
  exhaustOffsets.forEach((exFrac) => {
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.22, 16), chromeMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(exFrac * bodyWidth, groundOffset + 0.11, -bodyLength * 0.5 - 0.04);
    chassisGroup.add(tip);

    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.24, 14), darkTrimMat);
    bore.rotation.x = Math.PI / 2;
    bore.position.copy(tip.position);
    chassisGroup.add(bore);
  });

  // 7. Ultra-Detailed Wheels, Cross-Drilled Rotors & Stationary Brembo Calipers
  const wheelMeshes = [];
  const tireProfileGeo = createTireProfileGeometry(wheelRadius, tireWidth);

  wheelPositions.forEach((pos) => {
    const side = Math.sign(pos.x);
    const wheelHolder = new THREE.Group();
    wheelHolder.position.set(pos.x, pos.y, pos.z);

    // Spinning assembly (tire + rim + spokes + rotor + lug nuts)
    const spinGroup = new THREE.Group();
    wheelHolder.add(spinGroup);

    const tire = new THREE.Mesh(tireProfileGeo, tireMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    spinGroup.add(tire);

    // Outer metallic rim lip
    const rimLipGeo = new THREE.TorusGeometry(wheelRadius * 0.66, 0.025, 10, 30);
    rimLipGeo.rotateY(Math.PI / 2);
    const rimLip = new THREE.Mesh(rimLipGeo, chromeMat);
    rimLip.position.x = side * (tireWidth * 0.44);
    spinGroup.add(rimLip);

    // Deep alloy barrel
    const barrelGeo = new THREE.CylinderGeometry(wheelRadius * 0.66, wheelRadius * 0.66, tireWidth * 0.88, 28, 1, true);
    barrelGeo.rotateZ(Math.PI / 2);
    const barrel = new THREE.Mesh(barrelGeo, darkTrimMat);
    spinGroup.add(barrel);

    // Cross-drilled brake rotor spinning with wheel
    const rotorGeo = new THREE.CylinderGeometry(wheelRadius * 0.5, wheelRadius * 0.5, 0.028, 28);
    rotorGeo.rotateZ(Math.PI / 2);
    const rotor = new THREE.Mesh(rotorGeo, brakeDiscMat);
    rotor.position.x = side * 0.02;
    spinGroup.add(rotor);

    // 10 Y-Spoke Machined Forged Alloy Spokes
    const spokeGeo = new THREE.BoxGeometry(0.03, wheelRadius * 0.58, 0.026);
    for (let s = 0; s < 10; s++) {
      const a = (s / 10) * Math.PI * 2;
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.position.set(
        side * (tireWidth * 0.34),
        Math.cos(a) * wheelRadius * 0.34,
        Math.sin(a) * wheelRadius * 0.34
      );
      spoke.rotation.x = a + (s % 2 === 0 ? 0.14 : -0.14);
      spinGroup.add(spoke);
    }

    // Center cap + 5 Chrome Lug Nuts
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, tireWidth * 0.85, 16), darkTrimMat);
    hub.rotation.z = Math.PI / 2;
    spinGroup.add(hub);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, tireWidth * 0.88, 16), chromeMat);
    cap.rotation.z = Math.PI / 2;
    spinGroup.add(cap);

    // Stationary Brake Caliper (attached to wheelHolder, does NOT spin with tire!)
    const caliper = new THREE.Mesh(
      new RoundedBoxGeometry(0.075, wheelRadius * 0.36, 0.14, 2, 0.015),
      caliperMat
    );
    caliper.position.set(side * 0.03, wheelRadius * 0.28, pos.isFront ? -0.12 : 0.12);
    wheelHolder.add(caliper);

    carGroup.add(wheelHolder);
    wheelMeshes.push({ holder: wheelHolder, tireMesh: spinGroup, isFront: pos.isFront, basePos: pos });
  });

  // 8. Realistic Matrix LED Headlights, DRL Signature & Volumetric Cones
  const drlMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  const headlightHousingMat = darkTrimMat;
  const headLightCones = [];
  const spotlights = [];

  const coneGeo = new THREE.ConeGeometry(2.6, 16, 20, 1, true);
  coneGeo.translate(0, -8, 0);
  coneGeo.rotateX(Math.PI / 2);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.055,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  [-1, 1].forEach((side) => {
    const hlX = side * (bodyWidth * 0.36);
    const hlY = groundOffset + bodyHeight * 0.56;
    const hlZ = bodyLength * 0.495;

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.08), headlightHousingMat);
    housing.position.set(hlX, hlY, hlZ);
    chassisGroup.add(housing);

    // Dual LED Projector Lenses
    [-0.08, 0.08].forEach((px) => {
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), drlMat);
      lens.position.set(hlX + px, hlY + 0.01, hlZ + 0.035);
      chassisGroup.add(lens);
    });

    // Angular LED DRL Strip
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.022, 0.03), drlMat);
    drl.position.set(hlX, hlY - 0.038, hlZ + 0.035);
    chassisGroup.add(drl);

    // Dynamic SpotLight Beam
    const spot = new THREE.SpotLight(0xfff7ed, 18, 85, Math.PI / 5.8, 0.45, 1.3);
    spot.position.set(hlX, hlY, hlZ + 0.25);
    const target = new THREE.Object3D();
    target.position.set(hlX * 0.9, 0, bodyLength * 0.5 + 38);
    carGroup.add(spot, target);
    spot.target = target;
    spotlights.push(spot);

    // Subtle Volumetric Fog Light Cone
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(hlX, hlY, hlZ + 0.2);
    carGroup.add(cone);
    headLightCones.push(cone);
  });

  // 9. Smoked Full-Width LED Taillight Bar + Brake Emitters + Reverse Lamps
  const tlMat = new THREE.MeshStandardMaterial({
    color: 0xff1a1a,
    emissive: 0xff0000,
    emissiveIntensity: 1.6,
    roughness: 0.15,
  });
  const reverseMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.05,
    roughness: 0.2,
  });

  const tailHousing = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth * 0.9, 0.11, 0.06),
    darkTrimMat
  );
  tailHousing.position.set(0, groundOffset + bodyHeight * 0.72, -bodyLength * 0.495);
  chassisGroup.add(tailHousing);

  const tailLightBar = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth * 0.86, 0.048, 0.075),
    tlMat
  );
  tailLightBar.position.set(0, groundOffset + bodyHeight * 0.72, -bodyLength * 0.498);
  chassisGroup.add(tailLightBar);

  [-1, 1].forEach((side) => {
    const revLamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 0.078), reverseMat);
    revLamp.position.set(side * (bodyWidth * 0.24), groundOffset + bodyHeight * 0.67, -bodyLength * 0.498);
    chassisGroup.add(revLamp);
  });

  // 10. Ground Contact Ambient Occlusion Shadow Decal
  const shadowBlobMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const shadowBlob = new THREE.Mesh(
    new THREE.PlaneGeometry(bodyWidth * 1.45, bodyLength * 1.24),
    shadowBlobMat
  );
  shadowBlob.rotation.x = -Math.PI / 2;
  shadowBlob.position.y = 0.048;
  carGroup.add(shadowBlob);

  return {
    carGroup,
    chassisGroup,
    steeringWheelMesh,
    wheels: wheelMeshes,
    headlights: spotlights,
    headLightCones,
    tailLightBar,
    tlMat,
    reverseMat,
    bodyMat,
    glassMat,
    rimMat,
    shadowBlob,
    bodyWidth,
    bodyLength,
  };
}
