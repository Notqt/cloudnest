import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { MascotState } from '../types';

export type DogCharacter = 'penggay' | 'cloud';

interface Mascot3DProps {
  character: DogCharacter;
  status?: MascotState;
  isPickedUp?: boolean;
  walkDirection?: 1 | -1;
  size?: number;
  className?: string;
  interactive?: boolean;
  onClick?: () => void;
}

interface HeartParticle {
  mesh: THREE.Mesh;
  active: boolean;
  age: number;
  maxAge: number;
  vx: number;
  vy: number;
  vz: number;
  rotSpeed: number;
}

interface DogRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftEar: THREE.Group;
  rightEar: THREE.Group;
  tail: THREE.Group;
  leftEye: THREE.Group;
  rightEye: THREE.Group;
  legs: THREE.Group[];
  leftBlush: THREE.Mesh;
  rightBlush: THREE.Mesh;
  ponytail?: THREE.Group;
}

function createHeartGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.08);
  shape.bezierCurveTo(0.08, 0.16, 0.22, 0.14, 0.22, 0.01);
  shape.bezierCurveTo(0.22, -0.1, 0.08, -0.19, 0, -0.25);
  shape.bezierCurveTo(-0.08, -0.19, -0.22, -0.1, -0.22, 0.01);
  shape.bezierCurveTo(-0.22, 0.14, -0.08, 0.16, 0, 0.08);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function makeDappleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1D1A1B';
  ctx.fillRect(0, 0, 256, 256);

  // Silver-slate dapple merle mottling faithful to Photo 1 (Penggay)
  const spots: Array<[number, number, number, string]> = [
    [42, 60, 26, '#7C8288'],
    [95, 42, 19, '#5A5F66'],
    [160, 88, 30, '#868C93'],
    [210, 50, 22, '#646A71'],
    [70, 140, 24, '#7A8087'],
    [138, 165, 28, '#555A60'],
    [205, 148, 22, '#858B92'],
    [48, 212, 20, '#696E75'],
    [182, 215, 24, '#737980'],
  ];
  for (const [x, y, r, color] of spots) {
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(29, 26, 27, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildPenggayRig(): DogRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const dappleTex = makeDappleTexture();
  const dappleMat = new THREE.MeshStandardMaterial({
    map: dappleTex,
    roughness: 0.45,
    metalness: 0.06,
  });
  const tanMat = new THREE.MeshStandardMaterial({ color: '#B46934', roughness: 0.52 });
  const darkTanMat = new THREE.MeshStandardMaterial({ color: '#8C4D22', roughness: 0.55 });
  const pinkEarInnerMat = new THREE.MeshStandardMaterial({ color: '#F0B8C2', roughness: 0.65 });
  const noseMat = new THREE.MeshStandardMaterial({ color: '#141213', roughness: 0.22 });
  const collarMat = new THREE.MeshStandardMaterial({ color: '#6B1D2F', roughness: 0.35 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#D5A756',
    roughness: 0.25,
    metalness: 0.55,
  });

  // Elongated dachshund sausage torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.78, 12, 24), dappleMat);
  torso.rotation.z = Math.PI / 2;
  torso.position.set(0, -0.05, 0);
  body.add(torso);

  // Warm tan chest bib
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 16), tanMat);
  chest.scale.set(0.75, 0.9, 0.85);
  chest.position.set(0.42, -0.1, 0);
  body.add(chest);

  // Burgundy collar + brass tag
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.055, 10, 24), collarMat);
  collar.rotation.y = Math.PI / 2;
  collar.rotation.x = 0.28;
  collar.position.set(0.48, 0.1, 0);
  body.add(collar);

  const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.025, 16), goldMat);
  tag.rotation.z = Math.PI / 2;
  tag.position.set(0.78, -0.05, 0);
  body.add(tag);

  // 4 short cute dachshund legs with tan paws
  const legPositions: Array<[number, number, number]> = [
    [0.34, -0.45, 0.22],
    [0.34, -0.45, -0.22],
    [-0.36, -0.45, 0.22],
    [-0.36, -0.45, -0.22],
  ];
  const legs: THREE.Group[] = [];
  for (const [lx, ly, lz] of legPositions) {
    const legGroup = new THREE.Group();
    legGroup.position.set(lx, ly + 0.16, lz);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.24, 12), tanMat);
    upper.position.y = -0.1;
    legGroup.add(upper);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), darkTanMat);
    paw.scale.set(1.25, 0.68, 1);
    paw.position.set(0.03, -0.22, 0);
    legGroup.add(paw);
    body.add(legGroup);
    legs.push(legGroup);
  }

  // Long slender curved tail
  const tail = new THREE.Group();
  tail.position.set(-0.74, 0.06, 0);
  const tailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.45, 8, 12), dappleMat);
  tailMesh.rotation.z = 0.85;
  tailMesh.position.set(-0.2, 0.18, 0);
  tail.add(tailMesh);
  body.add(tail);

  // Head angled toward viewer (slightly turned for expressive 3/4 view)
  const head = new THREE.Group();
  head.position.set(0.58, 0.32, 0);
  body.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.42, 22, 18), dappleMat);
  skull.scale.set(1.06, 0.96, 0.94);
  head.add(skull);

  // Tapered dachshund snout in warm tan
  const snout = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.26, 10, 16), tanMat);
  snout.rotation.z = Math.PI / 2;
  snout.position.set(0.35, -0.09, 0);
  head.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), noseMat);
  nose.scale.set(0.95, 0.8, 1.05);
  nose.position.set(0.55, -0.05, 0);
  head.add(nose);

  // Tan eyebrow pips (classic dachshund signature!)
  for (const zDir of [1, -1]) {
    const pip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), tanMat);
    pip.scale.set(0.9, 0.65, 1.2);
    pip.position.set(0.3, 0.2, zDir * 0.16);
    head.add(pip);
  }

  // Heterochromia Eyes: Right eye (z > 0, viewer left when angled) = icy blue; Left eye = warm dark brown
  const createEye = (irisHex: string, zSide: number) => {
    const g = new THREE.Group();
    g.position.set(0.32, 0.07, zSide * 0.21);
    const sclera = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 14, 12),
      new THREE.MeshStandardMaterial({ color: irisHex, roughness: 0.16 })
    );
    g.add(sclera);
    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.058, 12, 10),
      new THREE.MeshStandardMaterial({ color: '#110C0D', roughness: 0.08 })
    );
    pupil.position.set(0.055, 0, zSide * 0.015);
    g.add(pupil);
    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#FFFFFF' })
    );
    glint.position.set(0.085, 0.03, zSide * 0.03);
    g.add(glint);
    head.add(g);
    return g;
  };
  const leftEye = createEye('#7EC8E8', 1); // signature icy blue eye from Penggay's photo!
  const rightEye = createEye('#3A2116', -1); // warm dark brown eye!

  // Soft blush cheeks
  const blushMat = new THREE.MeshBasicMaterial({
    color: '#D86A80',
    transparent: true,
    opacity: 0.3,
  });
  const leftBlush = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), blushMat);
  leftBlush.position.set(0.28, -0.05, 0.34);
  head.add(leftBlush);
  const rightBlush = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), blushMat);
  rightBlush.position.set(0.28, -0.05, -0.34);
  head.add(rightBlush);

  // Long floppy dachshund ears (one slightly flipped back with pink inner ear just like Photo 1!)
  const leftEar = new THREE.Group();
  leftEar.position.set(-0.04, 0.22, 0.38);
  const leftEarLobe = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.34, 8, 12), dappleMat);
  leftEarLobe.scale.set(0.95, 1, 0.45);
  leftEarLobe.position.set(-0.04, -0.22, 0.05);
  leftEarLobe.rotation.x = 0.24;
  leftEar.add(leftEarLobe);
  const pinkFlip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), pinkEarInnerMat);
  pinkFlip.scale.set(0.9, 1.3, 0.3);
  pinkFlip.position.set(0.02, -0.18, 0.08);
  leftEar.add(pinkFlip);
  head.add(leftEar);

  const rightEar = new THREE.Group();
  rightEar.position.set(-0.04, 0.22, -0.38);
  const rightEarLobe = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.36, 8, 12), dappleMat);
  rightEarLobe.scale.set(0.95, 1, 0.45);
  rightEarLobe.position.set(-0.04, -0.24, -0.04);
  rightEarLobe.rotation.x = -0.15;
  rightEar.add(rightEarLobe);
  head.add(rightEar);

  // Rotate slightly so viewer sees cute 3/4 face + long body
  root.rotation.y = -0.78;
  return { root, body, head, leftEar, rightEar, tail, leftEye, rightEye, legs, leftBlush, rightBlush };
}

function buildCloudRig(): DogRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Fluffy white + silver-grey Shih Tzu materials faithful to Photo 2 (Cloud)
  const whiteFurMat = new THREE.MeshStandardMaterial({ color: '#FAF6F0', roughness: 0.85 });
  const creamFurMat = new THREE.MeshStandardMaterial({ color: '#EFE8DE', roughness: 0.88 });
  const silverGreyMat = new THREE.MeshStandardMaterial({ color: '#8A8785', roughness: 0.8 });
  const darkGreyMat = new THREE.MeshStandardMaterial({ color: '#585554', roughness: 0.78 });
  const pinkTieMat = new THREE.MeshStandardMaterial({ color: '#F07088', roughness: 0.38 });
  const noseMat = new THREE.MeshStandardMaterial({ color: '#141213', roughness: 0.18 });
  const collarMat = new THREE.MeshStandardMaterial({ color: '#8E2A40', roughness: 0.4 });

  // Cloud-puff fluffy body
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.46, 20, 16), whiteFurMat);
  torso.scale.set(1.22, 0.92, 0.96);
  torso.position.set(0, -0.08, 0);
  body.add(torso);

  const chestFluff = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), creamFurMat);
  chestFluff.position.set(0.32, -0.08, 0);
  body.add(chestFluff);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 10, 22), collarMat);
  collar.rotation.y = Math.PI / 2;
  collar.rotation.x = 0.2;
  collar.position.set(0.34, 0.14, 0);
  body.add(collar);

  // 4 fluffy white legs
  const legPos: Array<[number, number, number]> = [
    [0.24, -0.44, 0.22],
    [0.24, -0.44, -0.22],
    [-0.28, -0.44, 0.22],
    [-0.28, -0.44, -0.22],
  ];
  const legs: THREE.Group[] = [];
  for (const [lx, ly, lz] of legPos) {
    const lg = new THREE.Group();
    lg.position.set(lx, ly + 0.14, lz);
    const fluff = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.18, 8, 12), whiteFurMat);
    fluff.position.y = -0.1;
    lg.add(fluff);
    body.add(lg);
    legs.push(lg);
  }

  // Curly fluffy Shih Tzu tail arched over back
  const tail = new THREE.Group();
  tail.position.set(-0.52, 0.08, 0);
  const plume1 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), whiteFurMat);
  plume1.position.set(-0.1, 0.18, 0);
  tail.add(plume1);
  const plume2 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), silverGreyMat);
  plume2.position.set(-0.02, 0.34, 0);
  tail.add(plume2);
  body.add(tail);

  // Round fluffy Shih Tzu head + silver-grey eye shading
  const head = new THREE.Group();
  head.position.set(0.38, 0.36, 0);
  body.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.45, 22, 18), whiteFurMat);
  skull.scale.set(1.02, 0.96, 1.08);
  head.add(skull);

  // Fluffy beard/whiskers puff under nose
  for (const zDir of [1, -1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), whiteFurMat);
    cheek.position.set(0.28, -0.14, zDir * 0.2);
    head.add(cheek);

    const eyeMask = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), silverGreyMat);
    eyeMask.scale.set(0.75, 0.95, 1.05);
    eyeMask.position.set(0.26, 0.09, zDir * 0.2);
    head.add(eyeMask);
  }

  // Shiny black button nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), noseMat);
  nose.scale.set(0.85, 0.82, 1.15);
  nose.position.set(0.47, -0.05, 0);
  head.add(nose);

  // Expressive warm dark Shih Tzu eyes
  const makeEye = (zSide: number) => {
    const g = new THREE.Group();
    g.position.set(0.36, 0.08, zSide * 0.19);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.088, 14, 12),
      new THREE.MeshStandardMaterial({ color: '#1B1312', roughness: 0.12 })
    );
    g.add(orb);
    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(0.025, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#FFFFFF' })
    );
    glint.position.set(0.065, 0.03, zSide * 0.02);
    g.add(glint);
    head.add(g);
    return g;
  };
  const leftEye = makeEye(1);
  const rightEye = makeEye(-1);

  const blushMat = new THREE.MeshBasicMaterial({
    color: '#F293A3',
    transparent: true,
    opacity: 0.32,
  });
  const leftBlush = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), blushMat);
  leftBlush.position.set(0.33, -0.07, 0.34);
  head.add(leftBlush);
  const rightBlush = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), blushMat);
  rightBlush.position.set(0.33, -0.07, -0.34);
  head.add(rightBlush);

  // Fluffy grey-tipped Shih Tzu ears
  const leftEar = new THREE.Group();
  leftEar.position.set(0.02, 0.16, 0.44);
  const leTop = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.22, 8, 12), silverGreyMat);
  leTop.position.set(0, -0.18, 0.04);
  leftEar.add(leTop);
  const leTip = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), darkGreyMat);
  leTip.position.set(0, -0.32, 0.04);
  leftEar.add(leTip);
  head.add(leftEar);

  const rightEar = new THREE.Group();
  rightEar.position.set(0.02, 0.16, -0.44);
  const reTop = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.22, 8, 12), silverGreyMat);
  reTop.position.set(0, -0.18, -0.04);
  rightEar.add(reTop);
  const reTip = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), darkGreyMat);
  reTip.position.set(0, -0.32, -0.04);
  rightEar.add(reTip);
  head.add(rightEar);

  // Signature coral-pink hair tie + fluffy side topknot from Photo 2!
  const ponytail = new THREE.Group();
  ponytail.position.set(0.06, 0.44, 0.22);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.032, 10, 18), pinkTieMat);
  band.rotation.x = Math.PI / 2 - 0.3;
  ponytail.add(band);
  const tuft1 = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.24, 12), whiteFurMat);
  tuft1.position.set(-0.04, 0.13, 0.05);
  tuft1.rotation.z = 0.25;
  ponytail.add(tuft1);
  const tuft2 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), creamFurMat);
  tuft2.position.set(-0.08, 0.19, 0.08);
  ponytail.add(tuft2);
  head.add(ponytail);

  root.rotation.y = -0.68;
  return {
    root,
    body,
    head,
    leftEar,
    rightEar,
    tail,
    leftEye,
    rightEye,
    legs,
    leftBlush,
    rightBlush,
    ponytail,
  };
}

export const Mascot3D: React.FC<Mascot3DProps> = ({
  character,
  status = 'isIdle',
  isPickedUp = false,
  walkDirection = 1,
  size = 104,
  className = '',
  interactive = true,
  onClick,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef(status);
  const pickedRef = useRef(isPickedUp);
  const walkDirRef = useRef(walkDirection);
  const loveTimerRef = useRef(0);
  const spinRef = useRef(0);
  const spawnBurstRef = useRef<(() => void) | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  statusRef.current = status;
  pickedRef.current = isPickedUp;
  walkDirRef.current = walkDirection;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      queueMicrotask(() => setWebglFailed(true));
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(size, size);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    camera.position.set(0, 0.18, 4.75);

    const ambient = new THREE.AmbientLight(0xfff6ed, 1.45);
    scene.add(ambient);

    const key = new THREE.DirectionalLight(0xffffff, 1.65);
    key.position.set(2.4, 3.2, 4.0);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xf6d5dc, 0.85);
    rim.position.set(-2.5, 1.8, -2.5);
    scene.add(rim);

    const rig = character === 'penggay' ? buildPenggayRig() : buildCloudRig();
    const baseYaw = rig.root.rotation.y;
    scene.add(rig.root);

    // Floating 3D Burgundy Heart Particles
    const heartGeo = createHeartGeometry();
    const heartMat = new THREE.MeshStandardMaterial({
      color: '#9C2743',
      emissive: '#4D0E1D',
      emissiveIntensity: 0.35,
      roughness: 0.25,
    });
    const hearts: HeartParticle[] = Array.from({ length: 7 }, () => {
      const mesh = new THREE.Mesh(heartGeo, heartMat.clone());
      mesh.visible = false;
      scene.add(mesh);
      return {
        mesh,
        active: false,
        age: 0,
        maxAge: 1,
        vx: 0,
        vy: 0,
        vz: 0,
        rotSpeed: 0,
      };
    });

    spawnBurstRef.current = () => {
      let n = 0;
      for (const h of hearts) {
        if (n >= 5) break;
        h.active = true;
        h.age = 0;
        h.maxAge = 0.85 + Math.random() * 0.45;
        h.mesh.visible = true;
        h.mesh.position.set((Math.random() - 0.5) * 0.45, 0.45 + Math.random() * 0.25, 0.25);
        h.mesh.scale.setScalar(0.55 + Math.random() * 0.4);
        h.vx = (Math.random() - 0.5) * 0.9;
        h.vy = 1.05 + Math.random() * 0.7;
        h.vz = (Math.random() - 0.5) * 0.4;
        h.rotSpeed = (Math.random() - 0.5) * 4;
        n += 1;
      }
    };

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let blinkTimer = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      elapsed += dt;
      blinkTimer += dt;

      const st = statusRef.current;
      const picked = pickedRef.current;
      const dir = walkDirRef.current;

      if (loveTimerRef.current > 0) loveTimerRef.current = Math.max(0, loveTimerRef.current - dt);
      if (spinRef.current > 0) spinRef.current = Math.max(0, spinRef.current - dt * 6.5);

      const targetYaw = dir < 0 ? -baseYaw : baseYaw;
      rig.root.rotation.y += (targetYaw - rig.root.rotation.y) * 0.14;
      rig.body.rotation.y = spinRef.current;

      // Tail wag
      const wagSpeed = st === 'isHappy' || loveTimerRef.current > 0 ? 15 : st === 'isWalking' ? 11 : 6;
      rig.tail.rotation.z = Math.sin(elapsed * wagSpeed) * 0.34;
      rig.tail.rotation.y = Math.cos(elapsed * wagSpeed * 0.8) * 0.18;

      // Body bounce / leg trot
      if (st === 'isWalking') {
        rig.body.position.y = Math.abs(Math.sin(elapsed * 10)) * 0.07;
        rig.legs.forEach((leg, i) => {
          const phase = i % 2 === 0 ? 0 : Math.PI;
          leg.rotation.z = Math.sin(elapsed * 10 + phase) * 0.38;
        });
      } else if (st === 'isNapping') {
        rig.body.position.y = -0.1 + Math.sin(elapsed * 2) * 0.02;
        rig.head.rotation.z = -0.22;
        rig.legs.forEach((l) => {
          l.rotation.z = 0;
        });
      } else {
        const bounce = picked ? Math.sin(elapsed * 12) * 0.06 : Math.sin(elapsed * 2.6) * 0.035;
        rig.body.position.y = bounce;
        rig.legs.forEach((l) => {
          l.rotation.z *= 0.85;
        });
      }

      // Head expressiveness
      if (st === 'isSpeaking') {
        rig.head.rotation.z = Math.sin(elapsed * 11) * 0.1;
        rig.head.rotation.x = Math.sin(elapsed * 7) * 0.06;
      } else if (st === 'isThinking') {
        rig.head.rotation.z = 0.18;
        rig.head.rotation.y = Math.sin(elapsed * 2.2) * 0.18;
      } else if (st !== 'isNapping') {
        rig.head.rotation.z = Math.sin(elapsed * 1.9) * 0.05;
        rig.head.rotation.y *= 0.9;
      }

      // Ears & Cloud ponytail bounce
      rig.leftEar.rotation.z = Math.sin(elapsed * 3.1) * 0.06;
      rig.rightEar.rotation.z = -Math.sin(elapsed * 3.1 + 0.5) * 0.06;
      if (rig.ponytail) {
        rig.ponytail.rotation.z = Math.sin(elapsed * 4.5) * 0.08;
      }

      // Blinking
      const isBlinking = st === 'isNapping' || (blinkTimer % 4.2 > 4.02);
      const eyeScaleY = isBlinking ? 0.12 : 1;
      rig.leftEye.scale.y += (eyeScaleY - rig.leftEye.scale.y) * 0.35;
      rig.rightEye.scale.y += (eyeScaleY - rig.rightEye.scale.y) * 0.35;

      // Update floating hearts
      for (const h of hearts) {
        if (!h.active) continue;
        h.age += dt;
        if (h.age >= h.maxAge) {
          h.active = false;
          h.mesh.visible = false;
          continue;
        }
        h.mesh.position.x += h.vx * dt;
        h.mesh.position.y += h.vy * dt;
        h.mesh.position.z += h.vz * dt;
        h.mesh.rotation.y += h.rotSpeed * dt;
        const fade = 1 - h.age / h.maxAge;
        h.mesh.scale.setScalar(0.65 * fade);
      }

      renderer!.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      renderer?.dispose();
      container.innerHTML = '';
    };
  }, [character, size]);

  const handleTap = () => {
    loveTimerRef.current = 1.6;
    spinRef.current = Math.PI * 2;
    spawnBurstRef.current?.();
    onClick?.();
  };

  if (webglFailed) {
    return (
      <button
        type="button"
        onClick={handleTap}
        aria-label={character === 'penggay' ? 'Penggay companion' : 'Cloud pet'}
        style={{ width: size, height: size }}
        className={`flex items-center justify-center rounded-full border-2 border-[#6B1D2F]/20 bg-[#FAF4EC] shadow-md ${className}`}
      >
        <img
          src="./branding/cloud-icon.png"
          alt={character}
          className="h-full w-full rounded-full object-cover"
        />
      </button>
    );
  }

  return (
    <div
      ref={mountRef}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? (character === 'penggay' ? 'Penggay' : 'Cloud') : undefined}
      onClick={interactive ? handleTap : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleTap();
              }
            }
          : undefined
      }
      style={{
        width: size,
        height: size,
        filter: 'drop-shadow(0 6px 10px rgba(42, 18, 23, 0.24))',
      }}
      className={`select-none touch-none ${interactive ? 'cursor-pointer' : ''} ${className}`}
    />
  );
};
