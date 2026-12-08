import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const CinematicDriveShader = {
  name: 'CinematicDriveShader',
  uniforms: {
    tDiffuse: { value: null },
    uSpeedBlur: { value: 0.0 },
    uDofAmount: { value: 0.25 },
    uRainAmount: { value: 0.0 },
    uTime: { value: 0.0 },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uSpeedBlur;
    uniform float uDofAmount;
    uniform float uRainAmount;
    uniform float uTime;
    uniform vec2 uResolution;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      // Focus center slightly below vertical midpoint (where the car sits in chase cam)
      vec2 focusCenter = vec2(0.5, 0.43);
      vec2 toEdge = vUv - focusCenter;
      float distFromCenter = length(toEdge);

      // Keep the car & immediate road razor-sharp, ramp blur cleanly toward edges
      float edgeMask = smoothstep(0.2, 0.78, distFromCenter);

      vec3 accum = vec3(0.0);
      float totalWeight = 0.0;

      // 1. Radial High-Speed Motion Blur + Subtle Peripheral Depth-of-Field
      float radialStrength = uSpeedBlur * edgeMask * 0.024;
      float dofRadius = uDofAmount * smoothstep(0.32, 0.85, distFromCenter) * 0.0032;

      if (radialStrength > 0.0005 || dofRadius > 0.0002) {
        const int SAMPLES = 7;
        vec2 texel = 1.0 / max(uResolution, vec2(1.0));
        for (int i = 0; i < SAMPLES; i++) {
          float t = float(i) / float(SAMPLES - 1);
          float angle = t * 6.2831853 + uTime * 0.2;
          vec2 bokehJitter = vec2(cos(angle), sin(angle)) * dofRadius;
          vec2 speedOffset = -toEdge * radialStrength * t;
          vec2 sampleUv = clamp(vUv + speedOffset + bokehJitter + texel * 0.1, 0.001, 0.999);

          float w = 1.0 - t * 0.42;
          // Subtle chromatic dispersion on outermost high-speed taps
          if (uSpeedBlur > 0.2 && i == SAMPLES - 1) {
            float ca = uSpeedBlur * edgeMask * 0.0025;
            vec3 caCol;
            caCol.r = texture2D(tDiffuse, clamp(sampleUv + toEdge * ca, 0.001, 0.999)).r;
            caCol.g = texture2D(tDiffuse, sampleUv).g;
            caCol.b = texture2D(tDiffuse, clamp(sampleUv - toEdge * ca, 0.001, 0.999)).b;
            accum += caCol * w;
          } else {
            accum += texture2D(tDiffuse, sampleUv).rgb * w;
          }
          totalWeight += w;
        }
        accum /= totalWeight;
      } else {
        accum = texture2D(tDiffuse, vUv).rgb;
      }

      // 2. Subtle rain lens mist & vignette
      if (uRainAmount > 0.05) {
        float mist = edgeMask * uRainAmount * 0.05;
        accum = mix(accum, vec3(0.14, 0.18, 0.24), mist);
      }

      // 3. Filmic subtle edge vignette
      float vig = 1.0 - smoothstep(0.48, 1.02, distFromCenter) * (0.24 + uSpeedBlur * 0.12);
      accum *= vig;

      gl_FragColor = vec4(max(accum, vec3(0.0)), 1.0);
    }
  `,
};

/**
 * Builds an HDR MSAA EffectComposer pipeline with Bloom, Radial Motion Blur,
 * Peripheral Depth-of-Field, SMAA Anti-Aliasing, and ACES Filmic OutputPass.
 */
export function createPostProcessingPipeline(renderer, scene, camera, width, height, quality) {
  const isWebGL2 = renderer.capabilities.isWebGL2;
  const samples = isWebGL2 && quality === 'ultra' ? 4 : isWebGL2 && quality === 'high' ? 2 : 0;

  const renderTarget = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples,
  });

  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.34, // crisp HDR bloom strength
    0.42, // radius
    0.92  // threshold so only lights/emissives/sun glints glow
  );
  composer.addPass(bloomPass);

  const cinematicPass = new ShaderPass(CinematicDriveShader);
  cinematicPass.uniforms.uResolution.value.set(width, height);
  composer.addPass(cinematicPass);

  let smaaPass = null;
  if (quality !== 'medium') {
    smaaPass = new SMAAPass();
    composer.addPass(smaaPass);
  }

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  return {
    composer,
    bloomPass,
    cinematicPass,
    smaaPass,
    setSize(w, h) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(w, h);
      cinematicPass.uniforms.uResolution.value.set(w, h);
    },
    updateUniforms({ speedMph, rainAmount, timeSec, cameraMode }) {
      const blur = THREE.MathUtils.clamp((speedMph - 42) / 95, 0, 1);
      cinematicPass.uniforms.uSpeedBlur.value = blur;
      // Slightly deeper DOF in chase/cockpit view, less in overhead drone
      cinematicPass.uniforms.uDofAmount.value = cameraMode === 2 ? 0.08 : 0.28;
      cinematicPass.uniforms.uRainAmount.value = rainAmount;
      cinematicPass.uniforms.uTime.value = timeSec;
    },
    dispose() {
      renderTarget.dispose();
      bloomPass.dispose();
      if (smaaPass && smaaPass.dispose) smaaPass.dispose();
      composer.dispose();
    },
  };
}
