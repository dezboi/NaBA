import * as THREE from 'three';
import { WorldKind } from '../data/types';

interface ParticleBurst {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  gravity: number;
}

interface SlashArc {
  mesh: THREE.Mesh;
  age: number;
  life: number;
}

interface FloatingLabel {
  sprite: THREE.Sprite;
  age: number;
  life: number;
}

export class VFXManager {
  readonly root = new THREE.Group();
  private particles: ParticleBurst[] = [];
  private slashes: SlashArc[] = [];
  private labels: FloatingLabel[] = [];
  private ambientPoints?: THREE.Points;
  private ambientKind?: WorldKind;

  private cubeGeo = new THREE.DodecahedronGeometry(0.08, 0);

  clear(): void {
    this.root.clear();
    this.particles = [];
    this.slashes = [];
    this.labels = [];
    this.ambientPoints = undefined;
    this.ambientKind = undefined;
  }

  setupAmbientParticles(kind: WorldKind): void {
    if (this.ambientPoints) {
      this.root.remove(this.ambientPoints);
      this.ambientPoints = undefined;
    }
    this.ambientKind = kind;
    const count = 90;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 26;
      pos[i * 3 + 1] = 0.5 + Math.random() * 8;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 26;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));

    const color =
      kind === 'mountains'
        ? 0xffffff
        : kind === 'volcanic'
        ? 0xff7b29
        : kind === 'desert'
        ? 0xfde68a
        : kind === 'moon' || kind === 'saturn'
        ? 0xe0f2fe
        : kind.startsWith('alien')
        ? 0x5eead4
        : 0xfef9c3;

    const mat = new THREE.PointsMaterial({
      color,
      size: kind === 'mountains' ? 0.18 : 0.13,
      transparent: true,
      opacity: 0.72
    });
    this.ambientPoints = new THREE.Points(geo, mat);
    this.root.add(this.ambientPoints);
  }

  spawnSlashArc(x: number, y: number, z: number, facingAngle: number, reach: number, color: string, fullSpin = false): void {
    const inner = Math.max(0.45, reach * 0.45);
    const outer = Math.max(0.95, reach * 0.98);
    const thetaLen = fullSpin ? Math.PI * 2 : Math.PI * 0.78;
    const geo = new THREE.RingGeometry(inner, outer, 22, 1, -thetaLen * 0.5, thetaLen);
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = facingAngle - Math.PI / 2;
    mesh.position.set(x, y + 0.58, z);
    this.root.add(mesh);
    this.slashes.push({ mesh, age: 0, life: 0.18 });
  }

  spawnBurst(x: number, y: number, z: number, color: number, count = 8, speed = 2.6, gravity = 9.5): void {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.65 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.cubeGeo, mat);
      m.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const sp = (0.4 + Math.random() * 0.8) * speed;
      this.root.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(a) * sp,
        vy: 1.8 + Math.random() * 2.4,
        vz: Math.sin(a) * sp,
        age: 0,
        life: 0.34 + Math.random() * 0.22,
        gravity
      });
    }
  }

  spawnFloatingNumber(x: number, y: number, z: number, text: string, color = '#fef08a'): void {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(15,23,42,0.92)';
      ctx.lineWidth = 6;
      ctx.strokeText(text, 64, 32);
      ctx.fillStyle = color;
      ctx.fillText(text, 64, 32);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.position.set(x + (Math.random() - 0.5) * 0.35, y + 1.2, z);
    sp.scale.set(1.1, 0.55, 1);
    this.root.add(sp);
    this.labels.push({ sprite: sp, age: 0, life: 0.7 });
  }

  update(dt: number, playerX: number, playerY: number, playerZ: number): void {
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.age += dt;
      const p = s.age / s.life;
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - p));
      s.mesh.scale.setScalar(1 + p * 0.22);
      if (s.age >= s.life) {
        this.root.remove(s.mesh);
        s.mesh.geometry.dispose();
        this.slashes.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.age += dt;
      pt.vy -= pt.gravity * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.rotation.x += dt * 6;
      pt.mesh.rotation.z += dt * 5;
      const sc = Math.max(0.05, 1 - pt.age / pt.life);
      pt.mesh.scale.setScalar(sc);
      if (pt.age >= pt.life) {
        this.root.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.labels.length - 1; i >= 0; i--) {
      const lb = this.labels[i];
      lb.age += dt;
      lb.sprite.position.y += dt * 1.35;
      (lb.sprite.material as THREE.SpriteMaterial).opacity = Math.max(0, 1 - lb.age / lb.life);
      if (lb.age >= lb.life) {
        this.root.remove(lb.sprite);
        this.labels.splice(i, 1);
      }
    }

    if (this.ambientPoints) {
      const attr = this.ambientPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const fallDir = this.ambientKind === 'mountains' ? -1.4 : this.ambientKind === 'volcanic' ? 1.2 : 0.28;
      for (let i = 0; i < attr.count; i++) {
        let px = attr.getX(i);
        let py = attr.getY(i) + fallDir * dt;
        let pz = attr.getZ(i) + Math.sin(py + i) * 0.3 * dt;
        if (py < 0.2) py = 8.2;
        if (py > 8.5) py = 0.3;
        if (px - playerX > 13) px -= 26;
        if (px - playerX < -13) px += 26;
        if (pz - playerZ > 13) pz -= 26;
        if (pz - playerZ < -13) pz += 26;
        attr.setXYZ(i, px, py, pz);
      }
      attr.needsUpdate = true;
      this.ambientPoints.position.y = playerY * 0.3;
    }
  }
}
