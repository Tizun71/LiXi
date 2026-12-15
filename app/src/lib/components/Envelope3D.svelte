<script lang="ts">
  // A red envelope in three.js: it floats and tilts toward the pointer, and when `opened`
  // turns true the flap swings open, the card rises with the amount and gold coins burst out.
  // Falls back to a flat canvas drawing without WebGL or with reduced motion.
  import { onMount } from "svelte";
  import { drawCard, drawFront } from "./envelope-art";

  let {
    design = 0,
    opened = false,
    line1 = "",
    line2 = "",
    interactive = false,
    onopen,
    label = "",
  }: {
    design?: number;
    opened?: boolean;
    line1?: string;
    line2?: string;
    interactive?: boolean;
    onopen?: () => void;
    label?: string;
  } = $props();

  let host: HTMLDivElement;
  let fallback = $state(false);
  let flat: HTMLCanvasElement | undefined = $state();
  let api: { setDesign(d: number): void; setCard(a: string, b: string): void; open(): void } | undefined;

  $effect(() => {
    api?.setDesign(design);
    if (flat) drawFront(flat, design);
  });
  $effect(() => {
    api?.setCard(line1, line2);
  });
  $effect(() => {
    if (opened) api?.open();
  });

  onMount(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const probe = document.createElement("canvas");
    if (reduced || !(probe.getContext("webgl2") || probe.getContext("webgl"))) {
      fallback = true;
      return;
    }
    let stop = () => {};
    let cancelled = false;
    void document.fonts?.ready.then(async () => {
      if (cancelled) return;
      const THREE = await import("three");
      if (cancelled) return;
      stop = start(THREE);
    });
    return () => {
      cancelled = true;
      stop();
    };
  });

  function start(THREE: typeof import("three")) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);
    renderer.domElement.setAttribute("aria-hidden", "true");
    renderer.domElement.classList.add("gl");

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
    camera.position.set(0, 0.2, 8);
    scene.add(new THREE.AmbientLight(0xffffff, 1.6));
    const key = new THREE.DirectionalLight(0xfff1d0, 2.2);
    key.position.set(3, 4, 6);
    scene.add(key);

    const W = 2.4, H = 3.36, D = 0.08;
    const root = new THREE.Group();
    scene.add(root);

    // envelope body
    const frontCanvas = document.createElement("canvas");
    const frontTex = new THREE.CanvasTexture(frontCanvas);
    frontTex.colorSpace = THREE.SRGBColorSpace;
    frontTex.anisotropy = 4;
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.05 });
    const frontMat = new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.45, metalness: 0.15 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [bodyMat, bodyMat, bodyMat, bodyMat, frontMat, bodyMat]);
    root.add(body);

    // flap on the back, hinged at the top edge
    const flapShape = new THREE.Shape();
    flapShape.moveTo(-W / 2, 0);
    flapShape.lineTo(W / 2, 0);
    flapShape.lineTo(0, -H * 0.36);
    flapShape.closePath();
    const flapMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, side: THREE.DoubleSide });
    const flap = new THREE.Mesh(new THREE.ShapeGeometry(flapShape), flapMat);
    const hinge = new THREE.Group();
    hinge.position.set(0, H / 2, -D / 2 - 0.005);
    hinge.rotation.y = Math.PI;
    hinge.add(flap);
    root.add(hinge);

    // card inside, behind the front face
    const cardCanvas = document.createElement("canvas");
    const cardTex = new THREE.CanvasTexture(cardCanvas);
    cardTex.colorSpace = THREE.SRGBColorSpace;
    const card = new THREE.Mesh(
      new THREE.PlaneGeometry(W * 0.86, W * 0.86 * (600 / 460)),
      new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.8 }),
    );
    card.position.set(0, 0, -0.01);
    card.visible = false;
    root.add(card);

    // coins
    const COINS = 36;
    const coinGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.035, 28);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.85, roughness: 0.25 });
    const coins = new THREE.InstancedMesh(coinGeo, coinMat, COINS);
    coins.visible = false;
    scene.add(coins);
    const parts = Array.from({ length: COINS }, () => ({
      p: new THREE.Vector3(),
      v: new THREE.Vector3(),
      r: new THREE.Euler(),
      w: new THREE.Vector3(),
    }));
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);

    let current = -1;
    function setDesign(d: number) {
      if (d === current) return;
      current = d;
      drawFront(frontCanvas, d);
      frontTex.needsUpdate = true;
      const ctx = frontCanvas.getContext("2d")!;
      const [r, g, b] = ctx.getImageData(480, 700, 1, 1).data;
      bodyMat.color.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
      flapMat.color.setRGB((r / 255) * 0.85, (g / 255) * 0.85, (b / 255) * 0.85, THREE.SRGBColorSpace);
    }
    function setCard(a: string, b: string) {
      drawCard(cardCanvas, current < 0 ? 0 : current, a, b);
      cardTex.needsUpdate = true;
    }
    let openAt = -1;
    function open() {
      if (openAt >= 0) return;
      openAt = performance.now();
      card.visible = true;
      coins.visible = true;
      for (const c of parts) {
        c.p.set((Math.random() - 0.5) * 0.6, 0.6, 0.4);
        const a = Math.random() * Math.PI * 2;
        const s = 2.5 + Math.random() * 3.5;
        c.v.set(Math.cos(a) * s * 0.6, 5 + Math.random() * 4, Math.sin(a) * s * 0.4 + 1.5);
        c.w.set(Math.random() * 10, Math.random() * 10, Math.random() * 10);
      }
    }
    setDesign(design);
    setCard(line1, line2);
    api = { setDesign, setCard, open };
    if (opened) open();

    // pointer tilt
    let tx = 0, ty = 0;
    const onMove = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 0.6;
      ty = ((e.clientY - r.top) / r.height - 0.5) * 0.4;
    };
    window.addEventListener("pointermove", onMove);

    const resize = () => {
      const w = host.clientWidth, h = host.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.z = w / h < 0.8 ? 9.5 : 8;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    const ease = (x: number) => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3);
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const t = now / 1000;
      const k = openAt < 0 ? 0 : (now - openAt) / 1000;

      // when opening, turn to show the back, swing the flap, lift the card, then turn to face
      const turn = openAt < 0 ? 0 : ease(k / 0.5) * Math.PI - ease((k - 1.4) / 0.6) * Math.PI;
      root.rotation.y += (tx + Math.sin(t * 0.8) * 0.08 + turn - root.rotation.y) * 0.08;
      root.rotation.x += (ty * 0.6 + Math.sin(t * 0.6) * 0.04 - root.rotation.x) * 0.08;
      root.position.y = Math.sin(t * 1.2) * 0.06 - ease((k - 1.4) / 0.6) * 0.5;
      hinge.rotation.x = -ease((k - 0.4) / 0.6) * Math.PI * 0.95;
      card.position.y = ease((k - 0.8) / 0.8) * H * 0.62;
      card.position.z = k > 1.6 ? D / 2 + 0.02 : -0.01;
      card.rotation.y = k > 1.6 ? 0 : Math.PI;

      if (coins.visible) {
        for (let i = 0; i < COINS; i++) {
          const c = parts[i];
          c.v.y -= 9.8 * dt;
          c.p.addScaledVector(c.v, dt);
          c.r.x += c.w.x * dt;
          c.r.y += c.w.y * dt;
          q.setFromEuler(c.r);
          m4.compose(c.p, q, one);
          coins.setMatrixAt(i, m4);
        }
        coins.instanceMatrix.needsUpdate = true;
        if (k > 4) coins.visible = false;
      }
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      api = undefined;
      scene.traverse((o) => {
        const mesh = o as import("three").Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        for (const m of mats) m.dispose();
      });
      frontTex.dispose();
      cardTex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }
</script>

<div class="stage" class:interactive bind:this={host} role="img" aria-label={label}>
  {#if interactive}
    <button class="hit" onclick={() => onopen?.()} aria-label={label}></button>
  {/if}
  {#if fallback}
    <div class="flat" class:opened>
      <canvas bind:this={flat}></canvas>
      {#if opened}
        <div class="flat-card"><strong>{line1}</strong><span>{line2}</span></div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .stage {
    position: relative;
    width: 100%;
    height: 100%;
    min-height: 320px;
  }
  .stage :global(canvas.gl) {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .hit {
    position: absolute;
    inset: 10% 25%;
    z-index: 2;
    background: transparent;
    border: 0;
    cursor: pointer;
    border-radius: 16px;
  }
  .hit:focus-visible {
    outline: 3px solid var(--gold);
  }
  .flat {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
  }
  .flat canvas {
    height: 88%;
    max-width: 80%;
    object-fit: contain;
    border-radius: 12px;
    box-shadow: 0 18px 40px rgb(80 0 0 / 0.35);
  }
  .flat-card {
    position: absolute;
    display: grid;
    gap: 4px;
    text-align: center;
    background: #fff8e7;
    color: var(--red-deep);
    padding: 18px 26px;
    border-radius: 12px;
    border: 3px solid var(--gold);
  }
  .flat-card strong {
    font-family: var(--serif);
    font-size: 2rem;
  }
</style>
