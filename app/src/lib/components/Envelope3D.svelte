<script lang="ts">
  // A red envelope in three.js: it floats and tilts toward the pointer. When `opened` turns
  // true it shakes, the flap folds back, the money card slides out of the top and flies to the
  // front of the screen while gold coins and red-and-gold confetti burst around it.
  // Falls back to a flat canvas drawing without WebGL or with reduced motion.
  import { onMount } from "svelte";
  import { drawCard, drawFront } from "./envelope-art";
  import { i18n } from "#lib/i18n.svelte.ts";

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
  let api: { setDesign(d: number, en: boolean): void; setCard(a: string, b: string, en: boolean): void; open(): void } | undefined;

  $effect(() => {
    const en = i18n.lang === "en";
    api?.setDesign(design, en);
    if (flat) drawFront(flat, design, en);
  });
  $effect(() => {
    // Read every argument before the optional call: `api?.` skips evaluating its arguments
    // while three.js is still loading, and then the effect would track nothing.
    const a = line1, b = line2, en = i18n.lang === "en";
    api?.setCard(a, b, en);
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
    // The gold horizon lights the envelope from below, as on the night sky behind it.
    const horizon = new THREE.PointLight(0xffb347, 10, 14, 1.6);
    horizon.position.set(0, -3.4, 2.6);
    scene.add(key, horizon);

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
    card.position.set(0, 0, -0.02);
    card.visible = false;
    root.add(card);
    // A soft shadow behind the card, so it reads as lifted off the envelope once pulled out.
    const shadowCanvas = document.createElement("canvas");
    shadowCanvas.width = shadowCanvas.height = 128;
    {
      const g = shadowCanvas.getContext("2d")!;
      const grad = g.createRadialGradient(64, 64, 10, 64, 64, 64);
      grad.addColorStop(0, "rgba(40,0,8,0.55)");
      grad.addColorStop(1, "rgba(40,0,8,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
    }
    const cardShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(W * 1.15, W * 1.15 * (600 / 460)),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }),
    );
    cardShadow.position.set(0.06, -0.14, -0.08);
    card.add(cardShadow);

    // coins
    const COINS = 36;
    const coinGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.035, 28);
    coinGeo.rotateX(Math.PI / 2);
    // No environment map in the scene, so a fully metallic coin renders brown: keep it
    // half metallic with a warm glow so it reads as gold.
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xffcf4a,
      metalness: 0.35,
      roughness: 0.3,
      emissive: 0x8a5a00,
      emissiveIntensity: 0.35,
    });
    const coins = new THREE.InstancedMesh(coinGeo, coinMat, COINS);
    coins.visible = false;
    scene.add(coins);
    const parts = Array.from({ length: COINS }, () => ({
      p: new THREE.Vector3(),
      v: new THREE.Vector3(),
      r: new THREE.Euler(),
      w: new THREE.Vector3(),
    }));
    const BITS = 90;
    const bitGeo = new THREE.PlaneGeometry(0.13, 0.07);
    const bitMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const bits = new THREE.InstancedMesh(bitGeo, bitMat, BITS);
    const palette = [0xe0102f, 0xf5c542, 0xffe08a, 0xb30d26, 0xffffff].map((c) => new THREE.Color(c));
    for (let i = 0; i < BITS; i++) bits.setColorAt(i, palette[i % palette.length]);
    bits.visible = false;
    scene.add(bits);
    const bitParts = Array.from({ length: BITS }, () => ({
      p: new THREE.Vector3(),
      v: new THREE.Vector3(),
      r: new THREE.Euler(),
      w: new THREE.Vector3(),
    }));
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);

    let current = -1;
    let drawnEn: boolean | null = null;
    function setDesign(d: number, en: boolean) {
      if (d === current && en === drawnEn) return;
      current = d;
      drawnEn = en;
      drawFront(frontCanvas, d, en);
      frontTex.needsUpdate = true;
      const ctx = frontCanvas.getContext("2d")!;
      const [r, g, b] = ctx.getImageData(480, 700, 1, 1).data;
      bodyMat.color.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
      flapMat.color.setRGB((r / 255) * 0.85, (g / 255) * 0.85, (b / 255) * 0.85, THREE.SRGBColorSpace);
    }
    function setCard(a: string, b: string, en: boolean) {
      drawCard(cardCanvas, current < 0 ? 0 : current, a, b, en);
      cardTex.needsUpdate = true;
    }
    let openAt = -1;
    let burst = false;
    function open() {
      if (openAt >= 0) return;
      openAt = performance.now();
      card.visible = true;
    }
    function fire() {
      burst = true;
      coins.visible = true;
      bits.visible = true;
      // Coins burst from behind the card and out to the sides, so they never cover the amount.
      for (const c of parts) {
        const side = Math.random() < 0.5 ? -1 : 1;
        c.p.set(side * (0.4 + Math.random() * 0.5), 0.2, 0.5);
        c.v.set(side * (1.2 + Math.random() * 2.6), 3.5 + Math.random() * 4, -0.6 + Math.random() * 0.8);
        c.w.set(Math.random() * 10, Math.random() * 10, Math.random() * 10);
      }
      for (const c of bitParts) {
        c.p.set((Math.random() - 0.5) * 0.6, 0.4, 0.7);
        const a = Math.random() * Math.PI * 2;
        const s = 1.5 + Math.random() * 3.5;
        c.v.set(Math.cos(a) * s, 2.5 + Math.random() * 5, Math.sin(a) * 1.5 + 1);
        c.w.set(Math.random() * 14, Math.random() * 14, Math.random() * 14);
      }
    }
    setDesign(design, i18n.lang === "en");
    setCard(line1, line2, i18n.lang === "en");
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

    let baseZ = 8;
    const resize = () => {
      const w = host.clientWidth, h = host.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      baseZ = w / h < 0.8 ? 9.5 : 8;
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

      // Opening: a short shake, the flap folds back, the card slides out of the top,
      // then flies to the front of the screen and the coins and confetti go off.
      const shake = openAt < 0 || k > 0.35 ? 0 : Math.sin(k * 45) * 0.07 * (1 - k / 0.35);
      const rise = ease((k - 0.55) / 0.7);
      const pop = ease((k - 1.3) / 0.6);
      if (openAt >= 0 && !burst && k > 1.35) fire();

      // Once open it keeps a slight three-quarter turn, so the card and the envelope read as objects.
      root.rotation.y += (tx * (1 - pop) + Math.sin(t * 0.8) * 0.08 * (1 - pop) + pop * -0.16 - root.rotation.y) * 0.08;
      root.rotation.x += (ty * 0.6 * (1 - pop) + Math.sin(t * 0.6) * 0.04 + pop * -0.08 - root.rotation.x) * 0.08;
      root.rotation.z = shake;
      root.position.y = Math.sin(t * 1.2) * 0.06 - rise * 1.3;
      const s0 = 1 + (openAt >= 0 && k < 0.35 ? Math.sin((k / 0.35) * Math.PI) * 0.05 : 0);
      root.scale.setScalar(s0);
      hinge.rotation.x = ease((k - 0.3) / 0.45) * Math.PI * 0.85;
      // In the root's frame: up out of the top, then forward and down to the middle of the view.
      card.position.y = rise * H * 0.85 * (1 - pop) + pop * 1.3;
      card.position.z = -0.02 + pop * 1.6;
      card.scale.setScalar(1 + pop * 0.12);
      // Step back and down as it opens, so the whole envelope and the card stay in view.
      camera.position.set(0, 0.2 - rise * 0.75, baseZ + rise * 1.4);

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
        if (k > 5) coins.visible = false;
      }
      if (bits.visible) {
        for (let i = 0; i < BITS; i++) {
          const c = bitParts[i];
          // Paper falls slowly and drifts.
          c.v.y -= 3.2 * dt;
          c.v.multiplyScalar(1 - 0.9 * dt);
          c.p.addScaledVector(c.v, dt);
          c.p.x += Math.sin(t * 3 + i) * 0.004;
          c.r.x += c.w.x * dt;
          c.r.y += c.w.y * dt;
          c.r.z += c.w.z * dt;
          q.setFromEuler(c.r);
          m4.compose(c.p, q, one);
          bits.setMatrixAt(i, m4);
        }
        bits.instanceMatrix.needsUpdate = true;
        if (k > 7) bits.visible = false;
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
    /* Coins and confetti fade out at the edges instead of being cut off by the frame. */
    -webkit-mask-image:
      linear-gradient(to bottom, transparent 0, #000 9%, #000 91%, transparent 100%),
      linear-gradient(to right, transparent 0, #000 8%, #000 92%, transparent 100%);
    -webkit-mask-composite: source-in;
    mask-image:
      linear-gradient(to bottom, transparent 0, #000 9%, #000 91%, transparent 100%),
      linear-gradient(to right, transparent 0, #000 8%, #000 92%, transparent 100%);
    mask-composite: intersect;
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
    /* Absolute, so 88% is of the stage's height and the drawing never grows past it. */
    position: absolute;
    inset: 6% 0;
    margin: auto;
    height: 88%;
    width: auto;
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
