import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Lightweight 3D architectural brass astrolabe & warm floating spice dust
 * rendered behind the hero centerpiece. Automatically pauses when scrolled
 * off-screen or when the browser tab is hidden, honors prefers-reduced-motion,
 * and avoids continuous raster loops on software WebGL renderers.
 */
export function ThreeSpiceAmbient({ className = '' }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'default',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setClearColor(0x000000, 0);

    const width = container.clientWidth || 500;
    const height = container.clientHeight || 500;
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(0, 0, 7.8);

    // Lightweight studio rig (no PMREM/RoomEnvironment cubemap generation)
    const keyLight = new THREE.DirectionalLight(0xffe7ba, 2.8);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xd2bc92, 1.4);
    fillLight.position.set(-5, -3, 4);
    scene.add(fillLight);

    const hemiLight = new THREE.HemisphereLight(0xf3ebdd, 0x541d27, 1.1);
    scene.add(hemiLight);

    const sculpture = new THREE.Group();
    scene.add(sculpture);

    const brassMaterial = new THREE.MeshStandardMaterial({
      color: 0xd2bc92,
      metalness: 0.78,
      roughness: 0.24,
    });

    const deepBrassMaterial = new THREE.MeshStandardMaterial({
      color: 0xa68955,
      metalness: 0.72,
      roughness: 0.34,
    });

    const burgundyLacquer = new THREE.MeshStandardMaterial({
      color: 0x6b2431,
      metalness: 0.3,
      roughness: 0.35,
    });

    const outerRingGeo = new THREE.TorusGeometry(2.62, 0.018, 10, 84);
    const outerRing = new THREE.Mesh(outerRingGeo, brassMaterial);
    outerRing.rotation.x = 0.28;
    sculpture.add(outerRing);

    const midRingGeo = new THREE.TorusGeometry(2.34, 0.012, 10, 72);
    const midRing = new THREE.Mesh(midRingGeo, deepBrassMaterial);
    midRing.rotation.y = 0.45;
    midRing.rotation.x = -0.22;
    sculpture.add(midRing);

    const innerRingGeo = new THREE.TorusGeometry(2.08, 0.009, 8, 64);
    const innerRing = new THREE.Mesh(innerRingGeo, burgundyLacquer);
    innerRing.rotation.x = 0.55;
    innerRing.rotation.z = 0.35;
    sculpture.add(innerRing);

    const nodeGeo = new THREE.OctahedronGeometry(0.038, 0);
    const nodeCount = 20;
    const nodes = new THREE.InstancedMesh(nodeGeo, brassMaterial, nodeCount);
    const _dummy = new THREE.Object3D();
    const _angles: Array<{
      radius: number;
      theta: number;
      speed: number;
      yAmp: number;
      phase: number;
      scale: number;
    }> = [];

    for (let i = 0; i < nodeCount; i++) {
      const radius = 2.18 + ((i * 7) % 10) * 0.085;
      const theta = (i / nodeCount) * Math.PI * 2;
      const speed = 0.08 + (i % 5) * 0.022;
      const yAmp = 0.3 + (i % 4) * 0.16;
      const phase = i * 0.9;
      const scale = 0.65 + (i % 4) * 0.22;
      _angles.push({ radius, theta, speed, yAmp, phase, scale });

      _dummy.position.set(
        Math.cos(theta) * radius,
        Math.sin(phase) * yAmp,
        Math.sin(theta) * radius * 0.35,
      );
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      nodes.setMatrixAt(i, _dummy.matrix);
    }
    nodes.instanceMatrix.needsUpdate = true;
    nodes.computeBoundingSphere();
    sculpture.add(nodes);

    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;
      pointerX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 0.35;
      pointerY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 0.35;
    };
    if (!prefersReduced && !isSoftwareGl) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
    }

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 500;
      const h = container.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (prefersReduced || isSoftwareGl) {
        renderer.render(scene, camera);
      }
    };
    window.addEventListener('resize', onResize, { passive: true });

    const clock = new THREE.Clock();
    let frameId = 0;
    let scrollResumeTimer = 0;
    let disposed = false;
    let isVisible = true;
    let isScrolling = false;
    let lastRender = 0;
    const FRAME_MS = 1000 / 30;

    const updateScene = (elapsed: number, delta: number) => {
      outerRing.rotation.z += delta * 0.08;
      midRing.rotation.z -= delta * 0.11;
      innerRing.rotation.y += delta * 0.09;

      sculpture.rotation.y = THREE.MathUtils.damp(sculpture.rotation.y, pointerX, 3.5, delta);
      sculpture.rotation.x = THREE.MathUtils.damp(sculpture.rotation.x, pointerY, 3.5, delta);

      for (let i = 0; i < nodeCount; i++) {
        const cfg = _angles[i];
        const a = cfg.theta + elapsed * cfg.speed;
        _dummy.position.set(
          Math.cos(a) * cfg.radius,
          Math.sin(elapsed * 0.45 + cfg.phase) * cfg.yAmp,
          Math.sin(a) * cfg.radius * 0.45,
        );
        _dummy.rotation.y = a;
        _dummy.scale.setScalar(cfg.scale);
        _dummy.updateMatrix();
        nodes.setMatrixAt(i, _dummy.matrix);
      }
      nodes.instanceMatrix.needsUpdate = true;
    };

    const stopLoop = () => {
      if (frameId) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      }
    };

    const startLoop = () => {
      if (
        disposed ||
        frameId ||
        prefersReduced ||
        isSoftwareGl ||
        !isVisible ||
        isScrolling ||
        document.hidden
      ) {
        return;
      }
      clock.getDelta();
      const tick = (now: number) => {
        if (disposed || !isVisible || isScrolling || document.hidden) {
          frameId = 0;
          return;
        }
        if (now - lastRender < FRAME_MS) {
          frameId = requestAnimationFrame(tick);
          return;
        }
        lastRender = now;
        const delta = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.getElapsedTime();
        updateScene(elapsed, delta);
        renderer.render(scene, camera);
        frameId = requestAnimationFrame(tick);
      };
      frameId = requestAnimationFrame(tick);
    };

    const onScroll = () => {
      if (!isVisible || prefersReduced || isSoftwareGl) return;
      if (!isScrolling) {
        isScrolling = true;
        stopLoop();
      }
      window.clearTimeout(scrollResumeTimer);
      scrollResumeTimer = window.setTimeout(() => {
        isScrolling = false;
        startLoop();
      }, 160);
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        isVisible = Boolean(entry?.isIntersecting);
        if (isVisible) {
          startLoop();
        } else {
          stopLoop();
        }
      },
      { threshold: 0.01 },
    );
    intersectionObserver.observe(container);

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else if (isVisible) {
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    // Initial render immediately
    renderer.render(scene, camera);
    if (!prefersReduced && !isSoftwareGl) {
      startLoop();
    }

    return () => {
      disposed = true;
      stopLoop();
      window.clearTimeout(scrollResumeTimer);
      window.removeEventListener('scroll', onScroll);
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      outerRingGeo.dispose();
      midRingGeo.dispose();
      innerRingGeo.dispose();
      nodeGeo.dispose();
      brassMaterial.dispose();
      deepBrassMaterial.dispose();
      burgundyLacquer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={containerRef} aria-hidden="true" className={className} />;
}
