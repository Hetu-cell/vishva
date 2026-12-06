"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import gsap from "gsap";
import {
  buildHeartData,
  buildPortraitData,
  buildSphereData,
  buildTextData,
  type ParticleGeometryData,
  type ShapeMode,
} from "@/lib/particleShapes";
import { FireworksEngine } from "@/lib/fireworksEngine";
import { SoundEngine } from "@/lib/soundEngine";

const VERTEX_SHADER = `
  attribute float aSize;
  attribute float aAlpha;
  attribute float aSeed;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uViewportHeight;
  uniform float uPortraitMix;
  uniform float uCameraDistance;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = color;
    vAlpha = aAlpha;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float twinkle = mix(0.82 + 0.18 * sin(uTime * 2.8 + aSeed * 31.415), 0.94 + 0.06 * sin(uTime * 1.9 + aSeed * 19.0), uPortraitMix);
    float scaleBoost = mix(1.38, 2.05, uPortraitMix);
    float pointSize = aSize * scaleBoost * twinkle * uPixelRatio * (uViewportHeight / 860.0) * (uCameraDistance / max(24.0, -mvPosition.z));
    gl_PointSize = clamp(pointSize, 1.5, 24.0);
  }
`;

const FRAGMENT_SHADER = `
  uniform float uPortraitMix;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float dist = length(uv);
    if (dist > 0.5) discard;

    float starGlow = exp(-dist * dist * 13.5);
    float pixelDot = smoothstep(0.5, 0.14, dist);
    float shapeAlpha = mix(starGlow, pixelDot, uPortraitMix);

    vec3 finalColor = vColor + (1.0 - uPortraitMix) * vec3(0.22) * exp(-dist * dist * 22.0);
    gl_FragColor = vec4(finalColor, vAlpha * shapeAlpha);
  }
`;

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

const HALF_FOV_TAN = Math.tan((42 * Math.PI) / 360);

function computeCameraDistance(shape: ShapeMode, width: number, height: number): number {
  const aspect = Math.max(0.35, width / Math.max(1, height));
  const bounds: Record<ShapeMode, { w: number; h: number }> = {
    sphere: { w: 100, h: 108 },
    heart: { w: 82, h: 102 },
    name: { w: 92, h: 86 },
    portrait: { w: 60, h: width < height ? 124 : 100 },
  };
  const { w, h } = bounds[shape];
  const zForWidth = w / 2 / (HALF_FOV_TAN * aspect);
  const zForHeight = h / 2 / HALF_FOV_TAN;
  return Math.max(145, zForWidth, zForHeight);
}

interface ExperienceBridge {
  morphTo: (shape: ShapeMode) => void;
  launchFinale: () => void;
  toggleCrackersShow: (on: boolean) => void;
  setSound: (on: boolean) => void;
}

export default function ParticleExperience() {
  const mountRef = useRef<HTMLDivElement>(null);
  const fireworksCanvasRef = useRef<HTMLCanvasElement>(null);
  const bridgeRef = useRef<ExperienceBridge | null>(null);
  const shapeRef = useRef<ShapeMode>("sphere");
  const storyTimersRef = useRef<number[]>([]);

  const [shape, setShape] = useState<ShapeMode>("sphere");
  const [started, setStarted] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [crackersOn, setCrackersOn] = useState(false);
  const [storyPlaying, setStoryPlaying] = useState(false);
  const [messageVisible, setMessageVisible] = useState(false);

  const clearStoryTimers = () => {
    storyTimersRef.current.forEach((id) => window.clearTimeout(id));
    storyTimersRef.current = [];
  };

  useEffect(() => {
    const mount = mountRef.current;
    const fwCanvas = fireworksCanvasRef.current;
    if (!mount || !fwCanvas) return;

    const fwCtx = fwCanvas.getContext("2d");
    const count = window.innerWidth < 640 ? 28000 : 40000;

    const sound = new SoundEngine();
    const fireworks = new FireworksEngine({
      onLaunch: () => sound.playLaunch(),
      onExplode: (intensity, withCrackle) => sound.playExplosion(intensity, withCrackle),
    });

    const initialW = Math.max(1, mount.clientWidth);
    const initialH = Math.max(1, mount.clientHeight);
    const initialCamZ = computeCameraDistance("sphere", initialW, initialH);

    // Three.js scene setup
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, initialW / initialH, 0.1, 1000);
    camera.position.set(0, 0, initialCamZ);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.setClearColor(0x000000, 0);
    mount.appendChild(renderer.domElement);

    const resizeFireworks = () => {
      const rect = fwCanvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      fwCanvas.width = Math.max(1, Math.floor(rect.width * dpr));
      fwCanvas.height = Math.max(1, Math.floor(rect.height * dpr));
      if (fwCtx) {
        fwCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      fireworks.resize(rect.width, rect.height);
    };
    resizeFireworks();

    // Build initial shape & cache all shape buffers
    const sphereData = buildSphereData(count);
    const heartData = buildHeartData(count);
    const nameData = buildTextData("VISHVA", count);
    let portraitData: ParticleGeometryData | null = null;

    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) seeds[i] = Math.random();

    const geometry = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(sphereData.positions.slice(), 3).setUsage(
      THREE.DynamicDrawUsage
    );
    const colAttr = new THREE.BufferAttribute(sphereData.colors.slice(), 3).setUsage(
      THREE.DynamicDrawUsage
    );
    const sizeAttr = new THREE.BufferAttribute(sphereData.sizes.slice(), 1).setUsage(
      THREE.DynamicDrawUsage
    );
    const alphaAttr = new THREE.BufferAttribute(sphereData.alphas.slice(), 1).setUsage(
      THREE.DynamicDrawUsage
    );

    geometry.setAttribute("position", posAttr);
    geometry.setAttribute("color", colAttr);
    geometry.setAttribute("aSize", sizeAttr);
    geometry.setAttribute("aAlpha", alphaAttr);
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));

    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uViewportHeight: { value: initialH },
        uPortraitMix: { value: 0 },
        uCameraDistance: { value: initialCamZ },
      },
    });

    const cloud = new THREE.Points(geometry, material);
    scene.add(cloud);

    // Distant cosmic starfield backdrop
    const starCount = 1100;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    const starSizes = new Float32Array(starCount);
    const starAlphas = new Float32Array(starCount);
    const starSeeds = new Float32Array(starCount);
    const cStarA = new THREE.Color("#b48ae6");
    const cStarB = new THREE.Color("#ffd8f7");

    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = randomRange(-135, 135);
      starPos[i * 3 + 1] = randomRange(-110, 110);
      starPos[i * 3 + 2] = randomRange(-95, -20);
      const sc = i % 3 === 0 ? cStarB : cStarA;
      starCol[i * 3] = sc.r;
      starCol[i * 3 + 1] = sc.g;
      starCol[i * 3 + 2] = sc.b;
      starSizes[i] = randomRange(0.55, 1.35);
      starAlphas[i] = randomRange(0.25, 0.72);
      starSeeds[i] = Math.random();
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute("color", new THREE.BufferAttribute(starCol, 3));
    starGeo.setAttribute("aSize", new THREE.BufferAttribute(starSizes, 1));
    starGeo.setAttribute("aAlpha", new THREE.BufferAttribute(starAlphas, 1));
    starGeo.setAttribute("aSeed", new THREE.BufferAttribute(starSeeds, 1));

    const starMat = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uViewportHeight: { value: initialH },
        uPortraitMix: { value: 0 },
        uCameraDistance: { value: initialCamZ },
      },
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Morph state buffers
    let fromPos: Float32Array = sphereData.positions.slice();
    let toPos: Float32Array = sphereData.positions.slice();
    let fromCol: Float32Array = sphereData.colors.slice();
    let toCol: Float32Array = sphereData.colors.slice();
    let fromSize: Float32Array = sphereData.sizes.slice();
    let toSize: Float32Array = sphereData.sizes.slice();
    let fromAlpha: Float32Array = sphereData.alphas.slice();
    let toAlpha: Float32Array = sphereData.alphas.slice();
    const morphProgress = { value: 1 };
    let pendingPortrait = false;

    const applyShapeData = (
      targetShape: ShapeMode,
      data: ParticleGeometryData,
      isPortrait: boolean
    ) => {
      fromPos = (posAttr.array as Float32Array).slice();
      fromCol = (colAttr.array as Float32Array).slice();
      fromSize = (sizeAttr.array as Float32Array).slice();
      fromAlpha = (alphaAttr.array as Float32Array).slice();

      toPos = data.positions;
      toCol = data.colors;
      toSize = data.sizes;
      toAlpha = data.alphas;

      material.blending = isPortrait ? THREE.NormalBlending : THREE.AdditiveBlending;
      material.needsUpdate = true;

      const targetZ = computeCameraDistance(
        targetShape,
        Math.max(1, mount.clientWidth),
        Math.max(1, mount.clientHeight)
      );
      gsap.killTweensOf(camera.position);
      gsap.to(camera.position, {
        z: targetZ,
        duration: 1.85,
        ease: "power2.inOut",
      });
      gsap.killTweensOf(material.uniforms.uCameraDistance);
      gsap.to(material.uniforms.uCameraDistance, {
        value: targetZ,
        duration: 1.85,
        ease: "power2.inOut",
      });
      gsap.killTweensOf(starMat.uniforms.uCameraDistance);
      gsap.to(starMat.uniforms.uCameraDistance, {
        value: targetZ,
        duration: 1.85,
        ease: "power2.inOut",
      });

      gsap.killTweensOf(morphProgress);
      morphProgress.value = 0;
      gsap.to(morphProgress, {
        value: 1,
        duration: isPortrait ? 2.25 : 2.1,
        ease: "power3.inOut",
      });

      gsap.killTweensOf(material.uniforms.uPortraitMix);
      gsap.to(material.uniforms.uPortraitMix, {
        value: isPortrait ? 1 : 0,
        duration: 1.5,
        ease: "power2.out",
      });

      fireworks.setPortraitSafeZone(isPortrait);
      sound.playMorphChime();
    };

    const getShapeData = (targetShape: ShapeMode): ParticleGeometryData | null => {
      if (targetShape === "sphere") return sphereData;
      if (targetShape === "heart") return heartData;
      if (targetShape === "name") return nameData;
      return portraitData;
    };

    // Load portrait photo and precompute particle mosaic
    const portraitImage = new Image();
    portraitImage.src = "/vishva.png";
    portraitImage.onload = () => {
      portraitData = buildPortraitData(portraitImage, count);
      if (pendingPortrait && shapeRef.current === "portrait") {
        pendingPortrait = false;
        applyShapeData("portrait", portraitData, true);
      }
    };

    bridgeRef.current = {
      morphTo: (nextShape: ShapeMode) => {
        const data = getShapeData(nextShape);
        if (!data) {
          pendingPortrait = true;
          return;
        }
        pendingPortrait = false;
        applyShapeData(nextShape, data, nextShape === "portrait");
      },
      launchFinale: () => {
        fireworks.triggerGrandFinale(6.5);
      },
      toggleCrackersShow: (on: boolean) => {
        fireworks.setAutoShow(on);
        if (on) fireworks.triggerGrandFinale(5.0);
      },
      setSound: (on: boolean) => {
        sound.setEnabled(on);
      },
    };

    // Pointer tracking for 3D parallax, subtle particle ripple, & click-to-burst crackers
    const pointerNDC = new THREE.Vector2(999, 999);
    const pointerSmooth = new THREE.Vector2(0, 0);
    const raycaster = new THREE.Raycaster();
    const hitPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const pointerWorld = new THREE.Vector3(999, 999, 0);

    const onPointerMove = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNDC.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNDC, camera);
      raycaster.ray.intersectPlane(hitPlane, pointerWorld);

      fireworks.emitCursorTrail(event.clientX - rect.left, event.clientY - rect.top);
    };

    const onPointerLeave = () => {
      pointerNDC.set(999, 999);
      pointerWorld.set(999, 999, 0);
    };

    const onStageClick = (event: MouseEvent) => {
      const rect = fwCanvas.getBoundingClientRect();
      fireworks.burstAt(event.clientX - rect.left, event.clientY - rect.top);
    };

    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerleave", onPointerLeave);
    renderer.domElement.addEventListener("click", onStageClick);

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const elapsed = now * 0.001;

      material.uniforms.uTime.value = elapsed;
      starMat.uniforms.uTime.value = elapsed;

      const t = morphProgress.value;
      const swirlAmp = Math.sin(t * Math.PI);
      const isPortrait = shapeRef.current === "portrait";

      const pArr = posAttr.array as Float32Array;
      const cArr = colAttr.array as Float32Array;
      const sArr = sizeAttr.array as Float32Array;
      const aArr = alphaAttr.array as Float32Array;

      const hasPointer = pointerNDC.x < 900;
      const pushRadius = isPortrait ? 5.2 : 10.5;
      const pushForceScale = isPortrait ? 0.04 : 0.24;

      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        let px = fromPos[i3] + (toPos[i3] - fromPos[i3]) * t;
        let py = fromPos[i3 + 1] + (toPos[i3 + 1] - fromPos[i3 + 1]) * t;
        let pz = fromPos[i3 + 2] + (toPos[i3 + 2] - fromPos[i3 + 2]) * t;

        if (swirlAmp > 0.002) {
          const theta = swirlAmp * (1.25 + seeds[i] * 1.45);
          const cosA = Math.cos(theta);
          const sinA = Math.sin(theta);
          const rx = px * cosA - pz * sinA;
          const rz = px * sinA + pz * cosA;
          px = rx * (1 + swirlAmp * 0.22);
          pz = rz * (1 + swirlAmp * 0.22);
          py += Math.sin(seeds[i] * 6.283 + elapsed * 3.0) * swirlAmp * 2.2;
        }

        if (hasPointer) {
          const dx = px - pointerWorld.x;
          const dy = py - pointerWorld.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < pushRadius * pushRadius && distSq > 0.0004) {
            const dist = Math.sqrt(distSq);
            const force = (pushRadius - dist) * pushForceScale;
            px += (dx / dist) * force;
            py += (dy / dist) * force;
          }
        }

        pArr[i3] = px;
        pArr[i3 + 1] = py;
        pArr[i3 + 2] = pz;

        cArr[i3] = fromCol[i3] + (toCol[i3] - fromCol[i3]) * t;
        cArr[i3 + 1] = fromCol[i3 + 1] + (toCol[i3 + 1] - fromCol[i3 + 1]) * t;
        cArr[i3 + 2] = fromCol[i3 + 2] + (toCol[i3 + 2] - fromCol[i3 + 2]) * t;

        sArr[i] = fromSize[i] + (toSize[i] - fromSize[i]) * t;
        aArr[i] = fromAlpha[i] + (toAlpha[i] - fromAlpha[i]) * t;
      }

      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      sizeAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;

      // Smooth cursor parallax
      const targetPx = hasPointer ? pointerNDC.x : 0;
      const targetPy = hasPointer ? pointerNDC.y : 0;
      pointerSmooth.x += (targetPx - pointerSmooth.x) * 0.05;
      pointerSmooth.y += (targetPy - pointerSmooth.y) * 0.05;

      if (shapeRef.current === "sphere") {
        cloud.rotation.y += 0.0032;
        cloud.rotation.x = Math.sin(elapsed * 0.4) * 0.08 - pointerSmooth.y * 0.08;
        cloud.scale.setScalar(1);
      } else if (shapeRef.current === "heart") {
        cloud.rotation.y = Math.sin(elapsed * 0.75) * 0.28 + pointerSmooth.x * 0.14;
        cloud.rotation.x = -pointerSmooth.y * 0.08;
        const beat = 1 + 0.045 * Math.pow(Math.max(0, Math.sin(elapsed * 3.1)), 4);
        cloud.scale.setScalar(beat);
      } else if (shapeRef.current === "name") {
        cloud.rotation.y = Math.sin(elapsed * 0.65) * 0.14 + pointerSmooth.x * 0.12;
        cloud.rotation.x = -pointerSmooth.y * 0.07;
        cloud.scale.setScalar(1);
      } else {
        // Keep Vishva's portrait crisp and front-facing with subtle 2.5D parallax
        const targetRotY = Math.sin(elapsed * 0.5) * 0.03 + pointerSmooth.x * 0.09;
        const targetRotX = -pointerSmooth.y * 0.055;
        cloud.rotation.y += (targetRotY - cloud.rotation.y) * 0.08;
        cloud.rotation.x += (targetRotX - cloud.rotation.x) * 0.08;
        cloud.scale.setScalar(1);
      }

      stars.rotation.z += 0.00012;
      stars.rotation.y = pointerSmooth.x * 0.03;

      renderer.render(scene, camera);
      if (fwCtx) {
        fireworks.updateAndDraw(fwCtx, dt);
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    const onResize = () => {
      const width = Math.max(1, mount.clientWidth);
      const height = Math.max(1, mount.clientHeight);
      const nextZ = computeCameraDistance(shapeRef.current, width, height);
      camera.aspect = width / height;
      camera.position.z = nextZ;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      material.uniforms.uViewportHeight.value = height;
      material.uniforms.uCameraDistance.value = nextZ;
      starMat.uniforms.uViewportHeight.value = height;
      starMat.uniforms.uCameraDistance.value = nextZ;
      resizeFireworks();
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(rafId);
      clearStoryTimers();
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerleave", onPointerLeave);
      renderer.domElement.removeEventListener("click", onStageClick);
      bridgeRef.current = null;
      sound.dispose();
      geometry.dispose();
      material.dispose();
      starGeo.dispose();
      starMat.dispose();
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
    };
  }, []);

  const selectShape = (next: ShapeMode, keepStory = false) => {
    if (!keepStory) {
      clearStoryTimers();
      setStoryPlaying(false);
    }
    shapeRef.current = next;
    setShape(next);
    bridgeRef.current?.morphTo(next);
  };

  const revealUniverse = () => {
    setStarted(true);
    setSoundOn(true);
    setCrackersOn(true);
    bridgeRef.current?.setSound(true);
    bridgeRef.current?.toggleCrackersShow(true);
    selectShape("portrait", true);

    clearStoryTimers();
    const msgTimer = window.setTimeout(() => setMessageVisible(true), 2300);
    storyTimersRef.current = [msgTimer];
  };

  const playReelStory = () => {
    clearStoryTimers();
    setStarted(true);
    setStoryPlaying(true);
    setMessageVisible(false);

    if (!soundOn) {
      setSoundOn(true);
      bridgeRef.current?.setSound(true);
    }

    // Trending Instagram-reel sequence: Origin -> Heart -> Name -> Portrait + Grand Crackers Finale
    selectShape("sphere", true);

    const t1 = window.setTimeout(() => selectShape("heart", true), 1200);
    const t2 = window.setTimeout(() => selectShape("name", true), 4200);
    const t3 = window.setTimeout(() => {
      selectShape("portrait", true);
      setCrackersOn(true);
      bridgeRef.current?.toggleCrackersShow(true);
      bridgeRef.current?.launchFinale();
    }, 7000);
    const t4 = window.setTimeout(() => {
      setMessageVisible(true);
      setStoryPlaying(false);
    }, 9300);

    storyTimersRef.current = [t1, t2, t3, t4];
  };

  const toggleCrackers = () => {
    const next = !crackersOn;
    setCrackersOn(next);
    bridgeRef.current?.toggleCrackersShow(next);
  };

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    bridgeRef.current?.setSound(next);
  };

  return (
    <main className="experience">
      <div className="ambient ambientOne" />
      <div className="ambient ambientTwo" />
      <div className="ambient ambientThree" />

      <header className="topline">
        <span className="eyebrow">A DIGITAL UNIVERSE, MADE FOR</span>
        <span className="infinity">∞</span>
      </header>

      <section className="hero">
        <div className={`intro ${started ? "introRevealed" : ""}`}>
          <p className="kicker">A LITTLE UNIVERSE OF HER OWN</p>
          <h1>
            For <em>Vishva.</em>
          </h1>
          {!started && (
            <p className="sub">Some people make the universe feel a little more beautiful.</p>
          )}
        </div>

        <div
          className="particleStage"
          ref={mountRef}
          aria-label="Interactive glowing particle artwork"
        />
        <canvas ref={fireworksCanvasRef} className="fireworksLayer" aria-hidden="true" />
      </section>

      <div className="bottomDock">
        {!started && (
          <div className="ctaGroup">
            <button className="startButton" onClick={revealUniverse}>
              Reveal the universe <span>✦</span>
            </button>
            <button className="reelButton" onClick={playReelStory}>
              ▶ Play Story Reel
            </button>
          </div>
        )}

        {started && (
          <div className={`finalMessage ${messageVisible ? "finalMessageVisible" : ""}`}>
            <p>
              <span>✦</span> In a universe full of stars, <strong>you are my favourite.</strong>
            </p>
          </div>
        )}

        {started && (
          <div className="controls">
            <button
              onClick={() => selectShape("sphere")}
              className={shape === "sphere" ? "active" : ""}
            >
              ORIGIN
            </button>
            <button
              onClick={() => selectShape("portrait")}
              className={shape === "portrait" ? "active" : ""}
            >
              VISHVA
            </button>
            <button
              onClick={() => selectShape("heart")}
              className={shape === "heart" ? "active" : ""}
            >
              HEART
            </button>
            <button
              onClick={() => selectShape("name")}
              className={shape === "name" ? "active" : ""}
            >
              HER NAME
            </button>
            <button
              onClick={toggleCrackers}
              className={`crackerBtn ${crackersOn ? "activeCracker" : ""}`}
            >
              🎆 {crackersOn ? "CRACKERS ON" : "CRACKERS"}
            </button>
            <button
              onClick={playReelStory}
              className={storyPlaying ? "active" : ""}
            >
              {storyPlaying ? "PLAYING REEL…" : "▶ REEL"}
            </button>
          </div>
        )}

        <footer>
          <span className="footerDesktop">
            CLICK ANYWHERE FOR CRACKERS · MOVE CURSOR THROUGH THE STARS
          </span>
          <span className="footerMobile">TAP ANYWHERE FOR CRACKERS</span>
          <button onClick={toggleSound} aria-label="Toggle sound">
            {soundOn ? "SOUND ON" : "SOUND OFF"}
          </button>
        </footer>
      </div>

      <style jsx>{`
        .experience {
          position: relative;
          width: 100%;
          height: 100vh;
          height: 100dvh;
          min-height: 520px;
          overflow: hidden;
          background: radial-gradient(
            ellipse at 50% 52%,
            #1e0d2e 0%,
            #090512 45%,
            #030207 82%
          );
          isolation: isolate;
        }
        .ambient {
          position: absolute;
          border-radius: 50%;
          filter: blur(95px);
          pointer-events: none;
          opacity: 0.22;
          z-index: -1;
        }
        .ambientOne {
          width: 36vw;
          height: 36vw;
          background: #b92ca8;
          top: 24%;
          left: 14%;
        }
        .ambientTwo {
          width: 32vw;
          height: 32vw;
          background: #5b34b8;
          right: 10%;
          bottom: 8%;
        }
        .ambientThree {
          width: 24vw;
          height: 24vw;
          background: #e67e45;
          top: 10%;
          right: 22%;
          opacity: 0.1;
        }
        .topline {
          position: absolute;
          top: 22px;
          left: 4vw;
          right: 4vw;
          display: flex;
          justify-content: space-between;
          align-items: center;
          color: #b4a3c4;
          font-size: 12px;
          letter-spacing: 0.22em;
          z-index: 6;
          pointer-events: none;
        }
        .infinity {
          font-size: 26px;
          color: #eeabef;
        }
        .hero {
          position: relative;
          width: 100%;
          height: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
        }
        .intro {
          position: absolute;
          top: 10%;
          text-align: center;
          z-index: 4;
          pointer-events: none;
          transition: top 0.9s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.9s ease;
        }
        .introRevealed {
          top: 18px;
          opacity: 0.95;
        }
        .kicker {
          font-size: 13px;
          letter-spacing: 0.28em;
          color: #e3a2e6;
          margin: 0 0 8px;
          transition: font-size 0.9s cubic-bezier(0.22, 1, 0.36, 1), margin-bottom 0.9s ease;
        }
        .introRevealed .kicker {
          font-size: 12px;
          letter-spacing: 0.24em;
          margin-bottom: 4px;
        }
        h1 {
          font-family: "Playfair Display", serif;
          font-size: clamp(46px, 7vw, 78px);
          font-weight: 500;
          line-height: 1;
          margin: 0;
          letter-spacing: -0.04em;
          text-shadow: 0 6px 32px rgba(0, 0, 0, 0.75);
          transition: font-size 0.9s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .introRevealed h1 {
          font-size: clamp(32px, 4vw, 44px);
        }
        h1 em {
          font-weight: 500;
          color: #f4baf0;
        }
        .sub {
          font-size: 15px;
          color: #cbbcd2;
          letter-spacing: 0.03em;
          margin-top: 12px;
          text-shadow: 0 2px 16px rgba(0, 0, 0, 0.9);
        }
        .particleStage {
          position: absolute;
          inset: 0;
          z-index: 1;
          cursor: crosshair;
        }
        .particleStage canvas {
          display: block;
          width: 100%;
          height: 100%;
        }
        .fireworksLayer {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          z-index: 2;
          pointer-events: none;
        }
        .bottomDock {
          position: absolute;
          bottom: max(14px, env(safe-area-inset-bottom));
          left: 0;
          right: 0;
          z-index: 6;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 10px;
          padding-inline: 16px;
          pointer-events: none;
        }
        .ctaGroup {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
          justify-content: center;
          pointer-events: auto;
        }
        .startButton,
        .reelButton {
          border: 1px solid rgba(255, 195, 246, 0.52);
          background: rgba(34, 14, 44, 0.76);
          color: #fff;
          padding: 13px 24px;
          border-radius: 99px;
          font-size: 12px;
          letter-spacing: 0.09em;
          cursor: pointer;
          backdrop-filter: blur(14px);
          transition: 0.25s ease;
          box-shadow: 0 8px 30px rgba(0, 0, 0, 0.45);
        }
        .reelButton {
          border-color: rgba(255, 217, 160, 0.45);
          background: rgba(44, 24, 22, 0.68);
          color: #ffe7c2;
        }
        .startButton:hover {
          background: #7b2d7d;
          box-shadow: 0 0 36px rgba(209, 88, 212, 0.5);
          transform: translateY(-2px);
        }
        .reelButton:hover {
          background: #75462b;
          box-shadow: 0 0 30px rgba(255, 189, 108, 0.4);
          transform: translateY(-2px);
        }
        .startButton span {
          margin-left: 12px;
          color: #f6b3ee;
        }
        .finalMessage {
          text-align: center;
          pointer-events: none;
          padding: 8px 20px;
          border-radius: 99px;
          background: rgba(12, 6, 20, 0.72);
          border: 1px solid rgba(255, 205, 245, 0.22);
          backdrop-filter: blur(12px);
          max-width: min(92vw, 560px);
          opacity: 0;
          transform: translateY(10px);
          transition: opacity 0.9s ease, transform 0.9s ease;
        }
        .finalMessageVisible {
          opacity: 1;
          transform: translateY(0);
        }
        .finalMessage p {
          font-family: "Playfair Display", serif;
          font-style: italic;
          color: #f4dbf6;
          font-size: clamp(14px, 1.8vw, 19px);
          margin: 0;
          letter-spacing: 0.01em;
        }
        .finalMessage span {
          color: #ffd79a;
          margin-right: 6px;
        }
        .finalMessage strong {
          font-style: normal;
          font-weight: 600;
          color: #ffffff;
        }
        .controls {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          justify-content: center;
          pointer-events: auto;
        }
        .controls button,
        footer button {
          background: rgba(18, 10, 28, 0.72);
          border: 1px solid rgba(255, 255, 255, 0.18);
          color: #c2b2ca;
          padding: 10px 15px;
          border-radius: 99px;
          font-size: 10.5px;
          letter-spacing: 0.14em;
          cursor: pointer;
          backdrop-filter: blur(10px);
          transition: 0.2s ease;
        }
        .controls button:hover,
        footer button:hover {
          border-color: rgba(255, 200, 245, 0.5);
          color: #fff;
        }
        .controls button.active {
          border-color: #ef9eef;
          color: #fff;
          background: rgba(168, 56, 152, 0.38);
          box-shadow: 0 0 18px rgba(235, 130, 230, 0.35);
        }
        .controls button.activeCracker {
          border-color: #ffd280;
          color: #fff6df;
          background: rgba(196, 106, 36, 0.42);
          box-shadow: 0 0 22px rgba(255, 190, 92, 0.45);
        }
        footer {
          width: 100%;
          padding-inline: 2vw;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          color: #988aa6;
          font-size: 11px;
          letter-spacing: 0.16em;
          pointer-events: none;
        }
        .footerMobile {
          display: none;
        }
        footer button {
          pointer-events: auto;
          padding: 7px 12px;
          white-space: nowrap;
          flex-shrink: 0;
        }
        @media (max-width: 640px) {
          .topline {
            top: 14px;
            font-size: 9.5px;
          }
          .intro {
            top: 8%;
            padding-inline: 16px;
          }
          .introRevealed {
            top: 38px;
          }
          .kicker {
            font-size: 11px;
          }
          .introRevealed .kicker {
            font-size: 10px;
          }
          .introRevealed h1 {
            font-size: 30px;
          }
          .sub {
            max-width: 300px;
            margin-inline: auto;
            line-height: 1.5;
            font-size: 13.5px;
          }
          .bottomDock {
            gap: 8px;
            padding-inline: 12px;
          }
          .startButton,
          .reelButton {
            padding: 11px 18px;
            font-size: 11.5px;
          }
          .finalMessage {
            padding: 7px 14px;
          }
          .finalMessage p {
            font-size: 13px;
          }
          .controls {
            gap: 6px;
          }
          .controls button {
            padding: 8px 11px;
            font-size: 9px;
          }
          footer {
            padding-inline: 4px;
            font-size: 9px;
            letter-spacing: 0.11em;
          }
          .footerDesktop {
            display: none;
          }
          .footerMobile {
            display: inline;
          }
        }
      `}</style>
    </main>
  );
}
