import { useEffect, useRef, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import * as THREE from 'three';
import {
  Car as CarIcon, Zap, Volume2, VolumeX, RotateCcw,
  Camera, ArrowLeft, Trophy, ChevronRight, Sun, Moon,
  Sunrise, Sunset, CloudRain, Cloud, Sparkles,
  Eye, Flame, Activity, Monitor
} from 'lucide-react';
import { carListings } from '../data/cars';
import { resolveImageUrl, DEFAULT_CAR_IMAGE } from '../utils/imageUrl';
import {
  createAsphaltDetailTextures,
  createTrackLayoutTextures,
  createPuddleMaskTexture,
  createGrassTextures,
  createCarbonFiberTextures,
  createBrakeRotorTexture,
  createTireTreadTexture,
  createBuildingFacadeTexture,
  createContactShadowTexture,
  createCarPaintMicroDetailTexture,
} from '../game/textures';
import { buildDetailedCarModel } from '../game/carBuilder';
import {
  buildEnvironment,
  ATMOSPHERE_PRESETS,
  WEATHER_PRESETS,
} from '../game/environmentBuilder';
import { createPostProcessingPipeline } from '../game/postProcessing';

// Helper to convert color names to hex codes for Three.js
function parseCarColor(colorName, category) {
  const map = {
    'Frozen Black': 0x141416,
    'Polar White': 0xf8fafc,
    'Daytona Gray': 0x475569,
    'Tanzanite Blue': 0x1e3a8a,
    'San Marino Blue': 0x2563eb,
    'Rosso Corsa': 0xdc2626,
    'Torino Red': 0xb91c1c,
    'Chalk': 0xe2e8f0,
    'Python Green': 0x16a34a,
    'Rapid Blue': 0x0284c7,
    'Ultra White': 0xffffff,
    'Black': 0x18181b,
    'White': 0xf8fafc,
    'Red': 0xef4444,
    'Blue': 0x3b82f6,
    'Silver': 0x94a3b8,
    'Gray': 0x64748b,
    'Green': 0x15803d,
    'Orange': 0xf97316,
    'Yellow': 0xeab308,
  };
  for (const [key, val] of Object.entries(map)) {
    if (colorName && colorName.toLowerCase().includes(key.toLowerCase())) {
      return val;
    }
  }
  if (category === 'Sports') return 0xdc2626;
  if (category === 'Electric') return 0x0284c7;
  if (category === 'Truck') return 0x334155;
  if (category === 'SUV') return 0x1e293b;
  return 0x2563eb;
}

const paintOptions = [
  { name: 'Rosso', value: '#dc2626' },
  { name: 'Arancio', value: '#f97316' },
  { name: 'Giallo', value: '#eab308' },
  { name: 'Verde', value: '#16a34a' },
  { name: 'Blu', value: '#2563eb' },
  { name: 'Cyan', value: '#06b6d4' },
  { name: 'Viola', value: '#7c3aed' },
  { name: 'Bianco', value: '#f8fafc' },
  { name: 'Argento', value: '#94a3b8' },
  { name: 'Nero', value: '#18181b' },
];

const TIME_ORDER = ['sunrise', 'day', 'sunset', 'night'];
const WEATHER_ORDER = ['clear', 'overcast', 'rain'];
const QUALITY_ORDER = ['ultra', 'high', 'medium'];

function paintHexToThree(hex) {
  return parseInt(hex.replace('#', ''), 16);
}

export default function TestDrivePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const containerRef = useRef(null);

  // Selected car state
  const initialCarId = parseInt(searchParams.get('carId')) || 1;
  const initialCar = carListings.find(c => c.id === initialCarId) || carListings[0];
  const [selectedCar, setSelectedCar] = useState(initialCar);
  const [isCarSelectorOpen, setIsCarSelectorOpen] = useState(false);
  const [selectorCategory, setSelectorCategory] = useState('All');

  // HUD & Game telemetry state
  const [speedMph, setSpeedMph] = useState(0);
  const [rpm, setRpm] = useState(800);
  const [gear, setGear] = useState('P');
  const [driftScore, setDriftScore] = useState(0);
  const [speedTrapRecord, setSpeedTrapRecord] = useState(0);
  const [speedTrapAlert, setSpeedTrapAlert] = useState(null);
  const [cameraMode, setCameraMode] = useState(0); // 0: Chase, 1: Cockpit/Hood, 2: Drone
  const [isMuted, setIsMuted] = useState(false);
  const [headlightsOn, setHeadlightsOn] = useState(true);
  const [timeOfDay, setTimeOfDay] = useState('sunset'); // sunrise | day | sunset | night
  const [weather, setWeather] = useState('clear'); // clear | overcast | rain
  const [quality, setQuality] = useState('ultra'); // ultra | high | medium
  const [fpsDisplay, setFpsDisplay] = useState(60);
  const [paintColor, setPaintColor] = useState(
    `#${parseCarColor(initialCar.color, initialCar.category).toString(16).padStart(6, '0')}`
  );

  // Live refs so camera, mute, headlights, and paint change instantaneously without scene rebuild
  const cameraModeRef = useRef(cameraMode);
  const isMutedRef = useRef(isMuted);
  const headlightsOnRef = useRef(headlightsOn);
  const timeOfDayRef = useRef(timeOfDay);
  const weatherRef = useRef(weather);

  useEffect(() => { cameraModeRef.current = cameraMode; }, [cameraMode]);
  useEffect(() => { isMutedRef.current = isMuted; }, [isMuted]);
  useEffect(() => { headlightsOnRef.current = headlightsOn; }, [headlightsOn]);
  useEffect(() => { timeOfDayRef.current = timeOfDay; }, [timeOfDay]);
  useEffect(() => { weatherRef.current = weather; }, [weather]);

  // Input state refs (for 60-120fps render loop)
  const inputRef = useRef({
    forward: false,
    backward: false,
    left: false,
    right: false,
    handbrake: false,
  });

  // Sound generator refs
  const audioCtxRef = useRef(null);
  const engineGainRef = useRef(null);
  const engineOscRef = useRef(null);
  const screechGainRef = useRef(null);

  // Three.js instances ref
  const gameRef = useRef({
    scene: null,
    camera: null,
    renderer: null,
    carGroup: null,
    chassisGroup: null,
    steeringWheelMesh: null,
    bodyMat: null,
    glassMat: null,
    rimMat: null,
    shadowBlob: null,
    wheels: [],
    headlights: [],
    headLightCones: [],
    tlMat: null,
    reverseMat: null,
    cones: [],
    smokeParticles: [],
    // Realistic Physics State
    velocity: 0,
    heading: 0,
    steeringAngle: 0,
    pitch: 0,
    roll: 0,
    verticalVelocity: 0,
    position: new THREE.Vector3(0, 0, 0),
    isGrounded: true,
    lastTrapTime: 0,
  });

  // Sound initialization
  useEffect(() => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;

        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        osc1.type = 'sawtooth';
        osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(52, ctx.currentTime);
        osc2.frequency.setValueAtTime(104, ctx.currentTime);
        gain.gain.setValueAtTime(0.035, ctx.currentTime);
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);
        osc1.start();
        osc2.start();
        engineOscRef.current = { osc1, osc2 };
        engineGainRef.current = gain;

        const bufferSize = ctx.sampleRate * 2;
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          output[i] = Math.random() * 2 - 1;
        }
        const whiteNoise = ctx.createBufferSource();
        whiteNoise.buffer = noiseBuffer;
        whiteNoise.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1600, ctx.currentTime);
        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(0, ctx.currentTime);
        whiteNoise.connect(filter);
        filter.connect(sGain);
        sGain.connect(ctx.destination);
        whiteNoise.start();
        screechGainRef.current = sGain;
      }
    } catch {
      // Audio context might require user interaction
    }

    return () => {
      if (audioCtxRef.current) {
        try { audioCtxRef.current.close(); } catch {}
      }
    };
  }, []);

  // Update sound when muted
  useEffect(() => {
    if (engineGainRef.current && audioCtxRef.current) {
      engineGainRef.current.gain.setValueAtTime(
        isMuted ? 0 : 0.035,
        audioCtxRef.current.currentTime
      );
    }
  }, [isMuted]);

  // Instant paint color update without rebuilding scene!
  useEffect(() => {
    if (gameRef.current.bodyMat) {
      gameRef.current.bodyMat.color.setHex(paintHexToThree(paintColor));
    }
  }, [paintColor]);

  // Instant headlight toggle
  useEffect(() => {
    const isDarkOrRain = timeOfDay === 'night' || weather === 'rain';
    const intensity = headlightsOn ? (isDarkOrRain ? 24 : 12) : 0;
    if (gameRef.current.headlights) {
      gameRef.current.headlights.forEach(h => {
        h.intensity = intensity;
      });
    }
    if (gameRef.current.headLightCones) {
      gameRef.current.headLightCones.forEach(c => {
        c.visible = headlightsOn && isDarkOrRain;
      });
    }
  }, [headlightsOn, timeOfDay, weather]);

  const honkHorn = () => {
    if (isMutedRef.current || !audioCtxRef.current) return;
    try {
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume();
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(410, ctx.currentTime);
      osc2.frequency.setValueAtTime(480, ctx.currentTime);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc1.start();
      osc2.start();
      osc1.stop(ctx.currentTime + 0.45);
      osc2.stop(ctx.currentTime + 0.45);
    } catch {}
  };

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e) => {
      const code = e.code;
      const key = e.key ? e.key.toLowerCase() : '';
      if (code === 'KeyW' || code === 'ArrowUp' || key === 'w' || key === 'arrowup') inputRef.current.forward = true;
      if (code === 'KeyS' || code === 'ArrowDown' || key === 's' || key === 'arrowdown') inputRef.current.backward = true;
      if (code === 'KeyA' || code === 'ArrowLeft' || key === 'a' || key === 'arrowleft') inputRef.current.left = true;
      if (code === 'KeyD' || code === 'ArrowRight' || key === 'd' || key === 'arrowright') inputRef.current.right = true;
      if (code === 'Space' || key === ' ') {
        inputRef.current.handbrake = true;
        e.preventDefault();
      }
      if (code === 'KeyR' || key === 'r') resetCarPosition();
      if (code === 'KeyC' || key === 'c') setCameraMode(prev => (prev + 1) % 3);
      if (code === 'KeyH' || key === 'h') honkHorn();
      if (code === 'KeyL' || key === 'l') setHeadlightsOn(prev => !prev);
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }
    };

    const handleKeyUp = (e) => {
      const code = e.code;
      const key = e.key ? e.key.toLowerCase() : '';
      if (code === 'KeyW' || code === 'ArrowUp' || key === 'w' || key === 'arrowup') inputRef.current.forward = false;
      if (code === 'KeyS' || code === 'ArrowDown' || key === 's' || key === 'arrowdown') inputRef.current.backward = false;
      if (code === 'KeyA' || code === 'ArrowLeft' || key === 'a' || key === 'arrowleft') inputRef.current.left = false;
      if (code === 'KeyD' || code === 'ArrowRight' || key === 'd' || key === 'arrowright') inputRef.current.right = false;
      if (code === 'Space' || key === ' ') inputRef.current.handbrake = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const resetCarPosition = () => {
    const g = gameRef.current;
    g.position.set(0, 0, 0);
    g.velocity = 0;
    g.heading = 0;
    g.steeringAngle = 0;
    g.pitch = 0;
    g.roll = 0;
    g.verticalVelocity = 0;
    g.isGrounded = true;
    if (g.carGroup) {
      g.carGroup.position.set(0, 0, 0);
      g.carGroup.rotation.set(0, 0, 0);
    }
    if (g.chassisGroup) {
      g.chassisGroup.rotation.set(0, 0, 0);
    }
  };

  // Main Three.js AAA Scene, Post-Processing, Live Reflections & 60-120 FPS Physics Loop
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initialWidth = container.clientWidth || window.innerWidth || 1280;
    const initialHeight = container.clientHeight || window.innerHeight || 720;

    // 1. Maximum Supported Resolution & Tone-Mapped WebGL Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    const maxDpr = Math.min(
      window.devicePixelRatio || 1,
      quality === 'ultra' ? 2.5 : quality === 'high' ? 1.75 : 1.0
    );
    let renderDpr = maxDpr;
    renderer.setPixelRatio(renderDpr);
    renderer.setSize(initialWidth, initialHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.VSMShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 4);

    // 2. Scene & Dynamic Perspective Camera
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(54, initialWidth / initialHeight, 0.12, 1200);
    camera.position.set(0, 4.2, -11.5);

    // 3. Build Ultra-HD Procedural PBR Textures
    const textures = {
      asphaltDetail: createAsphaltDetailTextures(maxAniso),
      trackTextures: createTrackLayoutTextures(maxAniso, quality !== 'medium'),
      puddleMaskTex: createPuddleMaskTexture(maxAniso),
      grassTextures: createGrassTextures(maxAniso),
      carbonTextures: createCarbonFiberTextures(maxAniso),
      rotorTex: createBrakeRotorTexture(maxAniso),
      tireTreadTex: createTireTreadTexture(maxAniso),
      facadeTex: createBuildingFacadeTexture(maxAniso),
      contactShadowTex: createContactShadowTexture(),
      paintMicroTex: createCarPaintMicroDetailTexture(maxAniso),
    };

    // 4. Build Environment (Dynamic Sky, Volumetric Clouds, Terrain, Puddles, Buildings, Rain)
    const env = buildEnvironment(scene, renderer, textures, {
      timeOfDay,
      weather,
      quality,
    });
    renderer.toneMappingExposure = env.exposure;

    // 5. Build Detailed Vehicle Model
    const carData = buildDetailedCarModel(
      selectedCar,
      paintHexToThree(paintColor),
      textures
    );
    scene.add(carData.carGroup);

    // Sync current headlight toggle immediately
    const isDarkOrRain = timeOfDay === 'night' || weather === 'rain';
    carData.headlights.forEach(h => {
      h.intensity = headlightsOnRef.current ? (isDarkOrRain ? 24 : 12) : 0;
    });
    carData.headLightCones.forEach(c => {
      c.visible = headlightsOnRef.current && isDarkOrRain;
    });

    // 6. Real-Time CubeCamera Reflection Probe for Live Body & Window Reflections
    let cubeRenderTarget = null;
    let cubeCamera = null;
    if (quality !== 'medium') {
      const cubeRes = quality === 'ultra' ? 512 : 256;
      cubeRenderTarget = new THREE.WebGLCubeRenderTarget(cubeRes, {
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        type: THREE.HalfFloatType,
      });
      cubeCamera = new THREE.CubeCamera(0.4, 700, cubeRenderTarget);
      scene.add(cubeCamera);
      carData.bodyMat.envMap = cubeRenderTarget.texture;
      carData.glassMat.envMap = cubeRenderTarget.texture;
      carData.rimMat.envMap = cubeRenderTarget.texture;
      carData.bodyMat.needsUpdate = true;
      carData.glassMat.needsUpdate = true;
      carData.rimMat.needsUpdate = true;
    }

    // 7. Cinematic Post-Processing Pipeline (MSAA + Bloom + Radial Motion Blur + DOF + SMAA + ACES)
    const postPipeline = createPostProcessingPipeline(
      renderer,
      scene,
      camera,
      initialWidth,
      initialHeight,
      quality
    );

    // Save state into gameRef (preserve current car position/velocity when changing weather/time/quality!)
    const prevPos = gameRef.current.position.clone();
    const prevHeading = gameRef.current.heading;
    const prevVel = gameRef.current.velocity;
    carData.carGroup.position.copy(prevPos);
    carData.carGroup.rotation.y = prevHeading;

    gameRef.current = {
      ...gameRef.current,
      scene,
      camera,
      renderer,
      carGroup: carData.carGroup,
      chassisGroup: carData.chassisGroup,
      steeringWheelMesh: carData.steeringWheelMesh,
      bodyMat: carData.bodyMat,
      glassMat: carData.glassMat,
      rimMat: carData.rimMat,
      shadowBlob: carData.shadowBlob,
      wheels: carData.wheels,
      headlights: carData.headlights,
      headLightCones: carData.headLightCones,
      tailLightBar: carData.tailLightBar,
      tlMat: carData.tlMat,
      reverseMat: carData.reverseMat,
      cones: env.cones,
      smokeParticles: env.smokeParticles,
      speedTrapZ: -60,
      bodyLength: carData.bodyLength,
      velocity: prevVel,
      heading: prevHeading,
      position: prevPos,
    };

    // Resize listener
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth || 1280;
      const h = container.clientHeight || window.innerHeight || 720;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      postPipeline.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // 8. 60-120 FPS Simulation, Adaptive Performance & Render Loop
    let animId;
    let lastTime = performance.now();
    let currentDriftTotal = 0;
    let smokeIndex = 0;
    let frameCounter = 0;
    let fpsAccum = 0;
    let fpsFrames = 0;
    let lowFpsStreak = 0;
    let highFpsStreak = 0;
    let adaptiveCubeStride = quality === 'ultra' ? 4 : 6;
    let lastUiUpdate = 0;

    const hp = selectedCar.horsepower || 350;
    const isElectric = selectedCar.category === 'Electric';
    const isTruck = selectedCar.category === 'Truck';
    const isSports = selectedCar.category === 'Sports';

    const vehicleMass = isTruck ? 2300 : isSports ? 1480 : 1850;
    const engineForceMax = hp * 19.5;
    const brakeDecel = 16.0;
    const dragCoeff = 0.42;
    const rollingCoeff = 9.8 * 0.018;
    const wPreset = WEATHER_PRESETS[weather] || WEATHER_PRESETS.clear;

    const animate = (now) => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      frameCounter++;

      // Adaptive FPS monitoring
      fpsAccum += dt;
      fpsFrames++;
      if (fpsAccum >= 0.6) {
        const measuredFps = Math.round(fpsFrames / fpsAccum);
        setFpsDisplay(measuredFps);
        if (measuredFps < 48) {
          lowFpsStreak++;
          highFpsStreak = 0;
          if (lowFpsStreak >= 2) {
            adaptiveCubeStride = Math.min(10, adaptiveCubeStride + 2);
            const minDpr = Math.min(maxDpr, 0.75);
            if (renderDpr > minDpr) {
              renderDpr = Math.max(minDpr, renderDpr - 0.25);
              renderer.setPixelRatio(renderDpr);
              handleResize();
            }
            lowFpsStreak = 0;
          }
        } else if (measuredFps > 58) {
          lowFpsStreak = 0;
          highFpsStreak++;
          if (highFpsStreak >= 4) {
            adaptiveCubeStride = Math.max(quality === 'ultra' ? 4 : 6, adaptiveCubeStride - 2);
            if (renderDpr < maxDpr) {
              renderDpr = Math.min(maxDpr, renderDpr + 0.125);
              renderer.setPixelRatio(renderDpr);
              handleResize();
            }
            highFpsStreak = 0;
          }
        } else {
          lowFpsStreak = 0;
          highFpsStreak = 0;
        }
        fpsAccum = 0;
        fpsFrames = 0;
      }

      const g = gameRef.current;
      const inp = inputRef.current;
      let v = g.velocity;

      // Wet roads subtly alter traction/drag feel without breaking controls
      const gripFactor = 1.0 - wPreset.wetness * 0.14;

      // Throttle / Engine Drive Force
      let driveForce = 0;
      if (inp.forward) {
        const torqueCurve = isElectric ? 1.0 : Math.max(0.4, 1.0 - (Math.abs(v) / 75) * 0.5);
        driveForce = (engineForceMax / vehicleMass) * torqueCurve * gripFactor;
      }

      // Braking / Reverse
      let brakeForce = 0;
      if (inp.backward) {
        if (v > 0.5) {
          brakeForce = brakeDecel * gripFactor;
        } else {
          driveForce = -(engineForceMax / vehicleMass) * 0.35;
        }
      }

      if (inp.handbrake) {
        brakeForce += brakeDecel * 1.45 * gripFactor;
      }

      const dragForce = (dragCoeff * v * Math.abs(v)) / (vehicleMass * 0.05);
      const rollingForce = Math.sign(v) * rollingCoeff;

      const accel = driveForce - Math.sign(v) * brakeForce - dragForce - (Math.abs(v) > 0.1 ? rollingForce : 0);
      v += accel * dt;
      if (!inp.forward && !inp.backward && Math.abs(v) < 0.15) {
        v = 0;
      }
      g.velocity = v;

      // Speed-Sensitive Ackermann Steering
      const speedRatio = Math.min(1.0, Math.abs(v) / 45);
      const maxSteerRad = 0.55 - speedRatio * 0.28;
      let targetSteer = 0;
      if (inp.left) targetSteer = -maxSteerRad;
      if (inp.right) targetSteer = maxSteerRad;

      g.steeringAngle = THREE.MathUtils.lerp(g.steeringAngle, targetSteer, 8 * dt);

      const wheelbase = 2.8;
      if (Math.abs(v) > 0.1) {
        const turnRate = (v / wheelbase) * Math.tan(g.steeringAngle);
        g.heading += turnRate * dt;
      }

      // Suspension Pitch & Roll
      const targetPitch = THREE.MathUtils.clamp((accel / 15) * 0.045, -0.06, 0.06);
      g.pitch = THREE.MathUtils.lerp(g.pitch, targetPitch, 6 * dt);

      const lateralG = (v * v * Math.tan(g.steeringAngle)) / wheelbase;
      const targetRoll = THREE.MathUtils.clamp((-lateralG / 25) * 0.055, -0.08, 0.08);
      g.roll = THREE.MathUtils.lerp(g.roll, targetRoll, 6 * dt);

      if (g.chassisGroup) {
        g.chassisGroup.rotation.x = -g.pitch;
        g.chassisGroup.rotation.z = g.roll;
      }

      // Animate cabin steering wheel
      if (g.steeringWheelMesh) {
        g.steeringWheelMesh.rotation.z = -g.steeringAngle * 2.2;
      }

      // Visual Wheel Steering & Spin
      if (g.wheels) {
        g.wheels.forEach(w => {
          if (w.isFront) {
            w.holder.rotation.y = g.steeringAngle;
          }
          const wheelRadius = w.basePos.y;
          w.tireMesh.rotation.x += (v / wheelRadius) * dt;
        });
      }

      // Drift Detection, Tire Smoke & Wet Road Water Spray
      const isDrifting = inp.handbrake && Math.abs(v) > 5 && (inp.left || inp.right);
      const isWetSpray = wPreset.wetness > 0.35 && Math.abs(v) > 8 && g.isGrounded;

      if (isDrifting) {
        currentDriftTotal += Math.round(Math.abs(v) * 8 * dt);
        setDriftScore(currentDriftTotal);
        if (screechGainRef.current && audioCtxRef.current && !isMutedRef.current) {
          screechGainRef.current.gain.setValueAtTime(0.08, audioCtxRef.current.currentTime);
        }
      } else if (screechGainRef.current && audioCtxRef.current) {
        screechGainRef.current.gain.setValueAtTime(0, audioCtxRef.current.currentTime);
      }

      if (isDrifting || (isWetSpray && frameCounter % 2 === 0)) {
        const smoke = g.smokeParticles[smokeIndex % g.smokeParticles.length];
        smokeIndex++;
        smoke.mesh.visible = true;
        smoke.life = 0;
        smoke.mesh.scale.setScalar(isDrifting ? 0.45 : 0.28);
        smoke.mesh.material.opacity = isDrifting ? 0.58 : 0.32;
        smoke.mesh.position.set(
          g.position.x - Math.sin(g.heading) * 2.05 + (Math.random() - 0.5) * 1.3,
          0.26,
          g.position.z - Math.cos(g.heading) * 2.05 + (Math.random() - 0.5) * 1.3
        );
      }

      g.smokeParticles.forEach(p => {
        if (p.mesh.visible) {
          p.life += dt;
          p.mesh.position.y += (isWetSpray ? 0.45 : 0.85) * dt;
          p.mesh.scale.addScalar(1.35 * dt);
          p.mesh.material.opacity = Math.max(0, 0.52 * (1 - p.life / p.maxLife));
          if (p.life >= p.maxLife) {
            p.mesh.visible = false;
          }
        }
      });

      // Position integration
      g.position.x += Math.sin(g.heading) * v * dt;
      g.position.z += Math.cos(g.heading) * v * dt;

      // Stunt Ramp Jumping Physics
      const inRampArea = Math.abs(g.position.x - 65) < 7.5 && Math.abs(g.position.z) < 11.5;
      if (inRampArea && v > 5 && g.isGrounded) {
        g.verticalVelocity = v * 0.22 + 2.0;
        g.isGrounded = false;
      }
      if (!g.isGrounded) {
        g.position.y += g.verticalVelocity * dt;
        g.verticalVelocity -= 14.0 * dt;
        if (g.position.y <= 0) {
          g.position.y = 0;
          g.verticalVelocity = 0;
          g.isGrounded = true;
        }
      }

      // Outer Perimeter Boundary
      const trackBound = 195;
      if (Math.abs(g.position.x) > trackBound) {
        g.position.x = Math.sign(g.position.x) * trackBound;
        g.velocity *= -0.25;
      }
      if (Math.abs(g.position.z) > trackBound) {
        g.position.z = Math.sign(g.position.z) * trackBound;
        g.velocity *= -0.25;
      }

      // Slalom Cones Collision Check
      g.cones.forEach(c => {
        if (!c.hit) {
          const dist = g.position.distanceTo(c.mesh.position);
          if (dist < 2.0) {
            c.hit = true;
            c.mesh.rotation.z = Math.PI / 2;
            c.mesh.position.y = 0.2;
            c.mesh.position.x += (Math.random() - 0.5) * 1.5;
          }
        }
      });

      // Speed Trap Radar Flash
      const currentMph = Math.round(Math.abs(v) * 2.23694);
      if (
        Math.abs(g.position.z - g.speedTrapZ) < 3.2 &&
        Math.abs(g.position.x) < 10 &&
        now - g.lastTrapTime > 3500 &&
        currentMph > 20
      ) {
        g.lastTrapTime = now;
        setSpeedTrapRecord(prev => Math.max(prev, currentMph));
        setSpeedTrapAlert(`⚡ SPEED TRAP RECORD: ${currentMph} MPH!`);
        setTimeout(() => setSpeedTrapAlert(null), 3500);
      }

      // Update Car Transform + Ground Contact Shadow Height Scale
      if (g.carGroup) {
        g.carGroup.position.copy(g.position);
        g.carGroup.rotation.y = g.heading;
        g.carGroup.rotation.x = !g.isGrounded ? -g.verticalVelocity * 0.05 : 0;
      }
      if (g.shadowBlob) {
        const heightFade = Math.max(0.15, 1.0 - g.position.y * 0.16);
        g.shadowBlob.position.y = -g.position.y + 0.048;
        g.shadowBlob.material.opacity = 0.85 * heightFade;
      }

      // Dynamic Brake & Reverse Lights
      if (g.tlMat) {
        const isBraking = (inp.backward && v > 0.5) || inp.handbrake;
        g.tlMat.emissiveIntensity = isBraking ? 5.2 : 1.5;
      }
      if (g.reverseMat) {
        g.reverseMat.emissiveIntensity = v < -0.25 ? 4.0 : 0.05;
      }

      // Engine Audio Frequency Modulation
      if (engineOscRef.current && audioCtxRef.current && !isMutedRef.current) {
        const baseHz = isElectric ? 90 : 50;
        const speedFactor = (Math.abs(v) / 60) * 160;
        engineOscRef.current.osc1.frequency.setValueAtTime(
          baseHz + speedFactor,
          audioCtxRef.current.currentTime
        );
      }

      // Cinematic Camera Following Modes + Speed-Adaptive FOV
      const activeCamMode = cameraModeRef.current;
      const targetFov = activeCamMode === 2 ? 52 : 53 + Math.min(18, (currentMph / 135) * 18);
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 4 * dt);
        camera.updateProjectionMatrix();
      }

      if (activeCamMode === 0) {
        // Cinematic Chase Cam with subtle corner look-ahead
        const lookHeading = g.heading + g.steeringAngle * 0.16;
        const camDistance = 10.6;
        const camHeight = 3.75;
        const idealCamPos = new THREE.Vector3(
          g.position.x - Math.sin(lookHeading) * camDistance,
          g.position.y + camHeight,
          g.position.z - Math.cos(lookHeading) * camDistance
        );
        camera.position.lerp(idealCamPos, Math.min(1, 9.5 * dt));
        const lookTarget = new THREE.Vector3(
          g.position.x + Math.sin(g.heading) * 2.2,
          g.position.y + 1.15,
          g.position.z + Math.cos(g.heading) * 2.2
        );
        camera.lookAt(lookTarget);
      } else if (activeCamMode === 1) {
        // Sculpted Hood / Cockpit Camera
        const hoodPos = new THREE.Vector3(
          g.position.x + Math.sin(g.heading) * 0.65,
          g.position.y + 1.28,
          g.position.z + Math.cos(g.heading) * 0.65
        );
        camera.position.copy(hoodPos);
        const forwardLook = hoodPos.clone().add(
          new THREE.Vector3(Math.sin(g.heading) * 28, -0.35, Math.cos(g.heading) * 28)
        );
        camera.lookAt(forwardLook);
      } else {
        // Sweeping Trackside Drone Cam
        const idealDrone = new THREE.Vector3(g.position.x - 14, 28, g.position.z - 22);
        camera.position.lerp(idealDrone, Math.min(1, 6 * dt));
        camera.lookAt(g.position);
      }

      // Update Dynamic Environment (Clouds, Tracking Sun Shadows, Puddle Ripples, Rain)
      env.update(dt, now * 0.001, g.position, wPreset.rainIntensity);

      // Update Live CubeCamera Reflections around the car
      if (cubeCamera && frameCounter % adaptiveCubeStride === 0) {
        const wasPuddleVisible = env.puddleReflector.visible;
        carData.carGroup.visible = false;
        env.puddleReflector.visible = false;
        cubeCamera.position.set(g.position.x, g.position.y + 1.2, g.position.z);
        cubeCamera.update(renderer, scene);
        carData.carGroup.visible = true;
        env.puddleReflector.visible = wasPuddleVisible;
      }

      // Update Post-Processing Shader Uniforms & Render Frame
      postPipeline.updateUniforms({
        speedMph: currentMph,
        rainAmount: wPreset.rainIntensity,
        timeSec: now * 0.001,
        cameraMode: activeCamMode,
      });
      postPipeline.composer.render();

      // Throttle React HUD state updates slightly (~20Hz) to keep UI responsive without React re-render overhead
      if (now - lastUiUpdate > 45) {
        lastUiUpdate = now;
        setSpeedMph(currentMph);
        setRpm(Math.round(800 + (Math.abs(v) / 65) * 5800));
        if (v > 0.2) {
          const gearCalc = Math.min(6, Math.max(1, Math.ceil((currentMph / 140) * 6)));
          setGear(isElectric ? 'D' : `${gearCalc}`);
        } else if (v < -0.2) {
          setGear('R');
        } else {
          setGear('P');
        }
      }
    };

    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      if (cubeRenderTarget) cubeRenderTarget.dispose();
      postPipeline.dispose();
      env.dispose();
      // Dispose generated textures
      Object.values(textures).forEach((entry) => {
        if (!entry) return;
        if (entry.isTexture) entry.dispose();
        else {
          Object.values(entry).forEach((sub) => {
            if (sub && sub.isTexture) sub.dispose();
          });
        }
      });
      if (container && renderer.domElement && renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [selectedCar, timeOfDay, weather, quality]);

  const resetCones = () => {
    if (gameRef.current.cones) {
      gameRef.current.cones.forEach(c => {
        c.hit = false;
        c.mesh.position.copy(c.originalPos);
        c.mesh.rotation.set(0, 0, 0);
      });
    }
  };

  const handleSelectCar = (car) => {
    setSelectedCar(car);
    setPaintColor(
      `#${parseCarColor(car.color, car.category).toString(16).padStart(6, '0')}`
    );
    setSearchParams({ carId: car.id });
    setIsCarSelectorOpen(false);
    resetCarPosition();
  };

  const cycleTimeOfDay = () => {
    const idx = TIME_ORDER.indexOf(timeOfDay);
    setTimeOfDay(TIME_ORDER[(idx + 1) % TIME_ORDER.length]);
  };

  const cycleWeather = () => {
    const idx = WEATHER_ORDER.indexOf(weather);
    setWeather(WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length]);
  };

  const cycleQuality = () => {
    const idx = QUALITY_ORDER.indexOf(quality);
    setQuality(QUALITY_ORDER[(idx + 1) % QUALITY_ORDER.length]);
  };

  const selectorCars = carListings.filter(c =>
    selectorCategory === 'All' ? true : c.category === selectorCategory
  );

  const TimeIcon =
    timeOfDay === 'sunrise'
      ? Sunrise
      : timeOfDay === 'day'
        ? Sun
        : timeOfDay === 'sunset'
          ? Sunset
          : Moon;

  const WeatherIcon =
    weather === 'rain' ? CloudRain : weather === 'overcast' ? Cloud : Sparkles;

  return (
    <div className="relative w-full h-screen bg-surface-950 overflow-hidden select-none">
      {/* 3D Canvas Container */}
      <div
        ref={containerRef}
        className="w-full h-full cursor-grab active:cursor-grabbing absolute inset-0"
        style={{ width: '100%', height: '100%' }}
      />

      {/* TOP BAR / NAVIGATION OVERLAY */}
      <div className="absolute top-4 left-4 right-4 z-30 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {/* Left: Back button & Car Name badge */}
        <div className="flex items-center gap-2 sm:gap-3 pointer-events-auto">
          <Link
            to="/browse"
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold text-white glass hover:bg-white/10 transition-all border border-white/10 shadow-lg"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Showroom</span>
          </Link>

          <button
            onClick={() => setIsCarSelectorOpen(true)}
            className="flex items-center gap-2.5 px-4 py-2 rounded-xl glass-light border border-primary-500/40 hover:border-primary-400 text-white shadow-xl hover:bg-primary-600/20 transition-all cursor-pointer group"
          >
            <CarIcon className="w-4 h-4 text-primary-400 group-hover:scale-110 transition-transform" />
            <div className="text-left">
              <p className="text-xs font-extrabold tracking-tight leading-tight">{selectedCar.title}</p>
              <p className="text-[10px] text-surface-200/60 leading-none">{selectedCar.horsepower} HP · {selectedCar.category}</p>
            </div>
            <ChevronRight className="w-4 h-4 text-primary-400 ml-1 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>

        {/* Speed Trap Flash Banner */}
        {speedTrapAlert && (
          <div className="pointer-events-auto px-5 py-2 rounded-2xl bg-amber-500 text-black font-display font-extrabold text-sm sm:text-base animate-bounce shadow-2xl flex items-center gap-2 border-2 border-white">
            <Zap className="w-4 h-4 fill-current" />
            <span>{speedTrapAlert}</span>
          </div>
        )}

        {/* Right: Paint, Time, Weather, Graphics Quality, Camera, Sound, Lighting */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pointer-events-auto">
          {/* Paint configurator */}
          <div
            className="hidden lg:flex items-center gap-1.5 px-2 py-1.5 rounded-xl glass border border-white/10"
            title="Change vehicle paint"
          >
            {paintOptions.map((paint) => (
              <button
                key={paint.value}
                onClick={() => setPaintColor(paint.value)}
                aria-label={`Paint car ${paint.name}`}
                title={paint.name}
                className={`w-4 h-4 rounded-full border transition-all cursor-pointer ${
                  paintColor === paint.value
                    ? 'scale-125 border-white ring-2 ring-primary-400/70'
                    : 'border-white/30 hover:scale-110 hover:border-white'
                }`}
                style={{ backgroundColor: paint.value }}
              />
            ))}
          </div>

          {/* Time of Day Cycle (Sunrise / Daylight / Sunset / Night) */}
          <button
            onClick={cycleTimeOfDay}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl glass border border-white/10 hover:border-primary-400 text-xs font-semibold text-white transition-all cursor-pointer"
            title="Cycle Time of Day (Sunrise / Day / Sunset / Night)"
          >
            <TimeIcon className={`w-4 h-4 ${timeOfDay === 'night' ? 'text-cyan-400' : 'text-amber-400'}`} />
            <span className="hidden md:inline">{ATMOSPHERE_PRESETS[timeOfDay].label}</span>
          </button>

          {/* Weather Cycle (Clear / Cloudy / Rain + Wet Reflections) */}
          <button
            onClick={cycleWeather}
            className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl glass border transition-all text-xs font-semibold cursor-pointer ${
              weather === 'rain'
                ? 'border-cyan-400/50 text-cyan-300 bg-cyan-500/10'
                : 'border-white/10 text-white hover:border-primary-400'
            }`}
            title="Cycle Weather (Clear / Cloudy / Rain & Puddles)"
          >
            <WeatherIcon className="w-4 h-4 text-sky-400" />
            <span className="hidden md:inline">{WEATHER_PRESETS[weather].label}</span>
          </button>

          {/* Adaptive Graphics Quality + Live FPS */}
          <button
            onClick={cycleQuality}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl glass border border-white/10 hover:border-emerald-400/60 text-xs font-semibold text-white transition-all cursor-pointer"
            title="Cycle Graphics Quality (Ultra 4K / High / Balanced)"
          >
            <Monitor className="w-4 h-4 text-emerald-400" />
            <span className="hidden sm:inline uppercase">{quality}</span>
            <span className="text-[10px] text-emerald-400 font-mono">{fpsDisplay}fps</span>
          </button>

          {/* Sound Toggle */}
          <button
            onClick={() => setIsMuted(prev => !prev)}
            className={`p-2 rounded-xl glass border transition-all cursor-pointer ${
              isMuted ? 'text-surface-400 border-white/5' : 'text-white border-primary-500/40'
            }`}
            title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-primary-400" />}
          </button>

          {/* Camera View Toggle */}
          <button
            onClick={() => setCameraMode(prev => (prev + 1) % 3)}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-white glass border border-white/10 hover:border-primary-500/40 transition-all cursor-pointer"
            title="Switch Camera View (Press C)"
          >
            <Camera className="w-4 h-4 text-accent-400" />
            <span className="hidden sm:inline">
              {cameraMode === 0 ? 'Chase' : cameraMode === 1 ? 'Hood' : 'Drone'}
            </span>
          </button>

          {/* Headlights Toggle */}
          <button
            onClick={() => setHeadlightsOn(prev => !prev)}
            className={`p-2 rounded-xl glass border transition-all cursor-pointer ${
              headlightsOn ? 'text-yellow-300 border-yellow-400/40 bg-yellow-400/10' : 'text-white/40 border-white/5'
            }`}
            title="Toggle Headlights (Press L)"
          >
            <Eye className="w-4 h-4" />
          </button>

          {/* Horn */}
          <button
            onClick={honkHorn}
            className="p-2 rounded-xl glass border border-white/10 hover:border-primary-400 text-white transition-all active:scale-95 cursor-pointer"
            title="Honk Horn (Press H)"
          >
            📢
          </button>

          {/* Reset Position */}
          <button
            onClick={resetCarPosition}
            className="p-2 rounded-xl glass border border-white/10 hover:border-red-400 text-surface-200 hover:text-red-400 transition-all cursor-pointer"
            title="Reset Vehicle (Press R)"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* BOTTOM HUD / TELEMETRY DASHBOARD */}
      <div className="absolute bottom-4 left-4 right-4 z-30 pointer-events-none flex flex-col sm:flex-row items-end justify-between gap-4">
        {/* Left: Controls & Drift / Stunt Score */}
        <div className="pointer-events-auto glass-light rounded-2xl p-3 sm:p-4 border border-white/10 max-w-xs shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] uppercase font-bold tracking-wider text-surface-200/60 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-primary-400" />
              Ultra HD Physics · {quality.toUpperCase()}
            </span>
            {driftScore > 0 && (
              <span className="text-xs font-bold text-amber-400 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 fill-current text-orange-500" />
                {driftScore.toLocaleString()} pts
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-surface-200/80">
            <div><kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[10px] text-white">W / ↑</kbd> Throttle</div>
            <div><kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[10px] text-white">S / ↓</kbd> Brake / Rev</div>
            <div><kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[10px] text-white">A / D</kbd> Steer</div>
            <div><kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[10px] text-white">Space</kbd> Handbrake</div>
          </div>
          <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between text-[10px]">
            <button onClick={resetCones} className="text-primary-400 hover:underline cursor-pointer">
              Reset Cones
            </button>
            <Link to={`/car/${selectedCar.id}`} className="text-accent-400 hover:underline cursor-pointer">
              View Car Details →
            </Link>
          </div>
        </div>

        {/* Center: Mobile Touch Controller */}
        <div className="sm:hidden pointer-events-auto flex items-center gap-3 self-center">
          <div className="flex gap-2">
            <button
              onTouchStart={() => { inputRef.current.left = true; }}
              onTouchEnd={() => { inputRef.current.left = false; }}
              className="w-13 h-13 rounded-2xl glass border border-white/20 active:bg-primary-600/40 text-white font-bold text-lg flex items-center justify-center shadow-xl"
            >
              ◀
            </button>
            <button
              onTouchStart={() => { inputRef.current.right = true; }}
              onTouchEnd={() => { inputRef.current.right = false; }}
              className="w-13 h-13 rounded-2xl glass border border-white/20 active:bg-primary-600/40 text-white font-bold text-lg flex items-center justify-center shadow-xl"
            >
              ▶
            </button>
          </div>
          <div className="flex gap-2">
            <button
              onTouchStart={() => { inputRef.current.backward = true; }}
              onTouchEnd={() => { inputRef.current.backward = false; }}
              className="w-13 h-13 rounded-2xl glass border border-red-500/40 active:bg-red-600/40 text-red-400 font-bold text-xs flex items-center justify-center shadow-xl"
            >
              BRAKE
            </button>
            <button
              onTouchStart={() => { inputRef.current.forward = true; }}
              onTouchEnd={() => { inputRef.current.forward = false; }}
              className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-primary-600 to-accent-500 active:scale-95 text-white font-bold text-sm flex items-center justify-center shadow-2xl"
            >
              GAS
            </button>
          </div>
        </div>

        {/* Right: Realistic Gauge Cluster */}
        <div className="pointer-events-auto glass-light rounded-3xl p-4 sm:p-5 border border-white/10 shadow-2xl backdrop-blur-xl flex items-center gap-5">
          <div className="flex flex-col items-center">
            <span className="text-[10px] font-bold text-surface-200/50 uppercase tracking-widest">Gear</span>
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-display font-black text-2xl border ${
              gear === 'R'
                ? 'bg-red-500/20 text-red-400 border-red-500/40'
                : gear === 'P'
                  ? 'bg-white/5 text-white/40 border-white/10'
                  : 'bg-primary-500/20 text-primary-300 border-primary-500/40'
            }`}>
              {gear}
            </div>
          </div>

          <div className="flex flex-col items-center min-w-[110px]">
            <div className="flex items-baseline gap-1">
              <span className="font-display font-black text-5xl sm:text-6xl text-white tracking-tight leading-none drop-shadow-md">
                {speedMph}
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-primary-400">MPH</span>
            </div>
            <div className="w-full mt-2">
              <div className="flex justify-between text-[9px] text-surface-200/40 mb-0.5">
                <span>0</span>
                <span>RPM {rpm}</span>
                <span>7K</span>
              </div>
              <div className="w-full h-1.5 bg-black/40 rounded-full overflow-hidden border border-white/10">
                <div
                  className={`h-full transition-all duration-75 ${
                    rpm > 5500 ? 'bg-red-500' : 'bg-gradient-to-r from-primary-500 to-accent-400'
                  }`}
                  style={{ width: `${Math.min(100, (rpm / 7000) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {speedTrapRecord > 0 && (
            <div className="hidden sm:flex flex-col items-center pl-3 border-l border-white/10">
              <Trophy className="w-4 h-4 text-amber-400 mb-0.5" />
              <span className="text-[9px] text-surface-200/50 uppercase font-semibold">Trap Best</span>
              <span className="font-display font-bold text-amber-400 text-sm">{speedTrapRecord} mph</span>
            </div>
          )}
        </div>
      </div>

      {/* CAR SELECTOR MODAL */}
      {isCarSelectorOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass rounded-3xl max-w-4xl w-full max-h-[85vh] flex flex-col border border-white/10 shadow-2xl overflow-hidden animate-fade-in-up">
            <div className="p-5 sm:p-6 border-b border-white/10 flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                  <CarIcon className="w-6 h-6 text-primary-400" />
                  Select Vehicle for Test Drive
                </h2>
                <p className="text-xs text-surface-200/60 mt-0.5">
                  Pick any vehicle from the showroom to experience its unique horsepower, mass, and cornering feel.
                </p>
              </div>
              <button
                onClick={() => setIsCarSelectorOpen(false)}
                className="w-9 h-9 rounded-xl glass border border-white/10 hover:bg-white/10 text-white flex items-center justify-center transition-all cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="px-6 py-3 border-b border-white/5 flex gap-2 overflow-x-auto">
              {['All', 'Sports', 'SUV', 'Sedan', 'Electric', 'Truck'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectorCategory(cat)}
                  className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    selectorCategory === cat
                      ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/25'
                      : 'text-surface-200/70 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 flex-1">
              {selectorCars.map((car) => {
                const isCurrent = car.id === selectedCar.id;
                return (
                  <div
                    key={car.id}
                    onClick={() => handleSelectCar(car)}
                    className={`rounded-2xl p-3 border transition-all cursor-pointer group flex flex-col justify-between ${
                      isCurrent
                        ? 'bg-primary-600/20 border-primary-500 ring-2 ring-primary-500/50'
                        : 'glass-light border-white/10 hover:border-primary-500/40 hover:bg-white/5'
                    }`}
                  >
                    <div>
                      <div className="relative h-28 rounded-xl overflow-hidden mb-2.5">
                        <img
                          src={resolveImageUrl(car.image)}
                          alt={car.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          onError={(e) => { e.currentTarget.src = DEFAULT_CAR_IMAGE; }}
                        />
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider text-white glass">
                          {car.category}
                        </span>
                        {isCurrent && (
                          <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-primary-500 text-white">
                            Current
                          </span>
                        )}
                      </div>
                      <h3 className="font-display font-bold text-sm text-white group-hover:text-primary-300 transition-colors leading-snug">
                        {car.title}
                      </h3>
                      <p className="text-[11px] text-surface-200/50 mt-0.5">{car.year} · {car.drivetrain}</p>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between">
                      <div className="text-xs">
                        <span className="text-primary-400 font-bold">{car.horsepower} HP</span>
                        <span className="text-surface-200/40 text-[10px] ml-1.5">${(car.price / 1000).toFixed(0)}k</span>
                      </div>
                      <span className="text-xs font-bold text-white group-hover:text-primary-400 flex items-center gap-1">
                        Drive <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
