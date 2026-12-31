import * as THREE from 'three';
import { SurfaceType } from './WorldGenerator';
import { WorldKind } from '../data/types';

function createCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function toRepeatingTexture(canvas: HTMLCanvasElement, repeat = 1, isSRGB = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class MaterialLibrary {
  readonly cliffStrataMat: THREE.MeshStandardMaterial;
  readonly cliffSnowMat: THREE.MeshStandardMaterial;
  readonly cliffSandstoneMat: THREE.MeshStandardMaterial;
  readonly cliffBasaltMat: THREE.MeshStandardMaterial;
  readonly cliffMoonMat: THREE.MeshStandardMaterial;
  readonly cliffAlienMat: THREE.MeshStandardMaterial;
  readonly cliffBrickMat: THREE.MeshStandardMaterial;

  readonly turfCapMat: THREE.MeshStandardMaterial;
  readonly dirtCapMat: THREE.MeshStandardMaterial;
  readonly sandCapMat: THREE.MeshStandardMaterial;
  readonly snowCapMat: THREE.MeshStandardMaterial;
  readonly rockCapMat: THREE.MeshStandardMaterial;
  readonly ashCapMat: THREE.MeshStandardMaterial;
  readonly moonCapMat: THREE.MeshStandardMaterial;
  readonly alienCapMat: THREE.MeshStandardMaterial;
  readonly pavingCapMat: THREE.MeshStandardMaterial;
  readonly roadCapMat: THREE.MeshStandardMaterial;
  readonly woodFloorMat: THREE.MeshStandardMaterial;
  readonly metalFloorMat: THREE.MeshStandardMaterial;
  readonly carpetMat: THREE.MeshStandardMaterial;
  readonly gardenSoilMat: THREE.MeshStandardMaterial;
  readonly bridgeWoodMat: THREE.MeshStandardMaterial;

  readonly shallowWaterMat: THREE.MeshStandardMaterial;
  readonly deepWaterMat: THREE.MeshStandardMaterial;
  readonly lavaMat: THREE.MeshStandardMaterial;

  readonly barkOakMat: THREE.MeshStandardMaterial;
  readonly barkBirchMat: THREE.MeshStandardMaterial;
  readonly timberDarkMat: THREE.MeshStandardMaterial;
  readonly roofShingleMat: THREE.MeshStandardMaterial;
  readonly stuccoCreamMat: THREE.MeshStandardMaterial;
  readonly brickWallMat: THREE.MeshStandardMaterial;
  readonly glassGlowMat: THREE.MeshStandardMaterial;
  readonly goldMetalMat: THREE.MeshStandardMaterial;
  readonly ironDarkMat: THREE.MeshStandardMaterial;

  readonly waterTex: THREE.CanvasTexture;
  readonly lavaTex: THREE.CanvasTexture;
  readonly softGlowTex: THREE.CanvasTexture;

  constructor() {
    this.softGlowTex = this.buildGlowTexture();

    // Cliff / Earth Strata Materials (vertical sides of stepped terrain)
    this.cliffStrataMat = this.buildCliffStrata('#7b583b', '#63442b', '#936d4d');
    this.cliffSnowMat = this.buildCliffStrata('#687488', '#505b6d', '#8a99ad');
    this.cliffSandstoneMat = this.buildCliffStrata('#c88b4b', '#ab7138', '#dfa566');
    this.cliffBasaltMat = this.buildCliffStrata('#2c262b', '#1e191e', '#463b42');
    this.cliffMoonMat = this.buildCliffStrata('#8d96a8', '#70798c', '#aeb7c7');
    this.cliffAlienMat = this.buildCliffStrata('#492c6e', '#351d54', '#633f8f');
    this.cliffBrickMat = this.buildBrickMaterial('#8a5240', '#6d3e2f');

    // Top Beveled Cap Materials (uses vertex/instance color tinting on white-balanced rich textures)
    this.turfCapMat = this.buildGrassCapMaterial();
    this.dirtCapMat = this.buildSpeckledMaterial('#d8bfa8', '#bda087', '#efe0cf', 0.92);
    this.sandCapMat = this.buildSandMaterial();
    this.snowCapMat = this.buildSpeckledMaterial('#f7fbff', '#e1ecf7', '#ffffff', 0.65);
    this.rockCapMat = this.buildCobbleMaterial('#c4cad4', '#9aa3b0', 0.85);
    this.ashCapMat = this.buildSpeckledMaterial('#9a9298', '#7a7278', '#b5aeb3', 0.94);
    this.moonCapMat = this.buildMoonDustMaterial();
    this.alienCapMat = this.buildSpeckledMaterial('#d8c8f0', '#b59ee0', '#efe4ff', 0.72);
    this.pavingCapMat = this.buildCobbleMaterial('#dce1e8', '#b8c0cc', 0.72);
    this.roadCapMat = this.buildRoadMaterial();
    this.woodFloorMat = this.buildWoodPlankMaterial('#d8a673', '#b58250');
    this.metalFloorMat = this.buildMetalDeckMaterial();
    this.carpetMat = this.buildSpeckledMaterial('#d6c2cc', '#bfa8b4', '#eadce3', 0.95);
    this.gardenSoilMat = this.buildFurrowMaterial();
    this.bridgeWoodMat = this.buildWoodPlankMaterial('#9c6f44', '#75502e');

    // Animated Fluids
    const waterPair = this.buildWaterMaterial(false);
    this.shallowWaterMat = waterPair.mat;
    this.waterTex = waterPair.tex;
    this.deepWaterMat = this.buildWaterMaterial(true).mat;

    const lavaPair = this.buildLavaMaterial();
    this.lavaMat = lavaPair.mat;
    this.lavaTex = lavaPair.tex;

    // Architectural & Prop PBR Materials
    this.barkOakMat = this.buildWoodPlankMaterial('#7c5032', '#5e3a22', 0.92);
    this.barkBirchMat = this.buildBirchMaterial();
    this.timberDarkMat = new THREE.MeshStandardMaterial({ color: 0x4f331f, roughness: 0.85, metalness: 0.05 });
    this.roofShingleMat = this.buildCobbleMaterial('#a84632', '#7d3020', 0.78);
    this.stuccoCreamMat = this.buildSpeckledMaterial('#f3ead8', '#e3d6be', '#fffaf0', 0.88);
    this.brickWallMat = this.buildBrickMaterial('#b45d46', '#8c4230');
    this.glassGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: new THREE.Color(0xfbbf24),
      emissiveIntensity: 0.75,
      roughness: 0.2
    });
    this.goldMetalMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.32,
      metalness: 0.72
    });
    this.ironDarkMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.48,
      metalness: 0.65
    });
  }

  animateFluids(timeSec: number): void {
    this.waterTex.offset.set(Math.sin(timeSec * 0.35) * 0.08, (timeSec * 0.06) % 1);
    this.lavaTex.offset.set((timeSec * 0.03) % 1, Math.cos(timeSec * 0.25) * 0.05);
  }

  getCliffMaterial(kind: WorldKind): THREE.MeshStandardMaterial {
    switch (kind) {
      case 'mountains':
        return this.cliffSnowMat;
      case 'desert':
        return this.cliffSandstoneMat;
      case 'volcanic':
        return this.cliffBasaltMat;
      case 'moon':
      case 'moonbase':
        return this.cliffMoonMat;
      case 'alien_caps':
      case 'alien_spires':
      case 'alien_machines':
      case 'saturn':
        return this.cliffAlienMat;
      case 'city':
      case 'skyscraper':
        return this.cliffBrickMat;
      default:
        return this.cliffStrataMat;
    }
  }

  getCapMaterial(surface: SurfaceType): THREE.MeshStandardMaterial {
    switch (surface) {
      case 'grass':
        return this.turfCapMat;
      case 'dirt':
        return this.dirtCapMat;
      case 'sand':
        return this.sandCapMat;
      case 'snow':
        return this.snowCapMat;
      case 'rock':
        return this.rockCapMat;
      case 'ash':
        return this.ashCapMat;
      case 'moon_dust':
        return this.moonCapMat;
      case 'alien_ground':
        return this.alienCapMat;
      case 'paving':
        return this.pavingCapMat;
      case 'road':
        return this.roadCapMat;
      case 'wood_floor':
        return this.woodFloorMat;
      case 'metal_floor':
        return this.metalFloorMat;
      case 'carpet':
        return this.carpetMat;
      case 'garden_bed':
        return this.gardenSoilMat;
      case 'bridge':
        return this.bridgeWoodMat;
      case 'shallow_water':
        return this.shallowWaterMat;
      case 'deep_water':
        return this.deepWaterMat;
      case 'lava':
        return this.lavaMat;
      default:
        return this.turfCapMat;
    }
  }

  private buildGlowTexture(): THREE.CanvasTexture {
    const [c, ctx] = createCanvas(128);
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,245,200,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildGrassCapMaterial(): THREE.MeshStandardMaterial {
    // Neutral-light textured blades & clover so instance colors tint cleanly across worlds
    const [c, ctx] = createCanvas(256);
    const [bc, bctx] = createCanvas(256);
    ctx.fillStyle = '#d8ead2';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 256, 256);

    // Subtle soft tile bevel frame
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 250);

    for (let i = 0; i < 420; i++) {
      const x = (i * 73) % 256;
      const y = (i * 137) % 256;
      const bright = i % 3 === 0;
      ctx.fillStyle = bright ? 'rgba(255,255,255,0.28)' : 'rgba(60,110,50,0.16)';
      ctx.fillRect(x, y, 3, 7);
      bctx.fillStyle = bright ? '#a8a8a8' : '#646464';
      bctx.fillRect(x, y, 3, 7);
    }
    return new THREE.MeshStandardMaterial({
      map: toRepeatingTexture(c, 1),
      bumpMap: toRepeatingTexture(bc, 1, false),
      bumpScale: 0.03,
      roughness: 0.86,
      metalness: 0.02
    });
  }

  private buildCliffStrata(mid: string, dark: string, light: string): THREE.MeshStandardMaterial {
    const [c, ctx] = createCanvas(256);
    const [bc, bctx] = createCanvas(256);
    ctx.fillStyle = mid;
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 256, 256);

    // Horizontal sedimentary strata bands + carved stone blocks
    for (let y = 0; y < 256; y += 24) {
      ctx.fillStyle = (y / 24) % 2 === 0 ? dark : light;
      ctx.globalAlpha = 0.24;
      ctx.fillRect(0, y, 256, 10);
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, y, 256, 2);
      bctx.fillStyle = '#454545';
      bctx.fillRect(0, y, 256, 3);
    }
    for (let i = 0; i < 95; i++) {
      const x = (i * 97) % 240;
      const y = (i * 53) % 240;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.1)';
      ctx.beginPath();
      ctx.roundRect(x, y, 18, 12, 4);
      ctx.fill();
      bctx.fillStyle = i % 2 === 0 ? '#606060' : '#a4a4a4';
      bctx.fillRect(x, y, 16, 10);
    }
    return new THREE.MeshStandardMaterial({
      map: toRepeatingTexture(c, 1),
      bumpMap: toRepeatingTexture(bc, 1, false),
      bumpScale: 0.06,
      roughness: 0.92,
      metalness: 0.03
    });
  }

  private buildSandMaterial(): THREE.MeshStandardMaterial {
    const [c, ctx] = createCanvas(256);
    const [bc, bctx] = createCanvas(256);
    ctx.fillStyle = '#f2deb4';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 16) {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 16) {
        const wy = y + Math.sin((x / 256) * Math.PI * 2) * 4;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
      bctx.strokeStyle = '#a8a8a8';
      bctx.lineWidth = 4;
      bctx.stroke();
    }
    return new THREE.MeshStandardMaterial({
      map: toRepeatingTexture(c, 1),
      bumpMap: toRepeatingTexture(bc, 1, false),
      bumpScale: 0.035,
      roughness: 0.85,
      metalness: 0.02
    });
  }

  private buildMoonDustMaterial(): THREE.MeshStandardMaterial {
    const [c, ctx] = createCanvas(256);
    const [bc, bctx] = createCanvas(256);
    ctx.fillStyle = '#dde3ee';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 24; i++) {
      const x = 20 + ((i * 89) % 216);
      const y = 20 + ((i * 131) % 216);
      const r = 6 + (i % 4) * 4;
      ctx.strokeStyle = 'rgba(255,255,255,0.38)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(90,105,130,0.16)';
      ctx.fill();

      bctx.fillStyle = '#585858';
      bctx.beginPath();
      bctx.arc(x, y, r - 1, 0, Math.PI * 2);
      bctx.fill();
    }
    return new THREE.MeshStandardMaterial({
      map: toRepeatingTexture(c, 1),
      bumpMap: toRepeatingTexture(bc, 1, false),
      bumpScale: 0.045,
      roughness: 0.88
    });
  }

  private buildCobbleMaterial(light: string, mortar: string, roughness = 0.8): THREE.MeshStandardMaterial {
    const [c, ctx] = createCanvas(256);
    const [bc, bctx] = createCanvas(256);
    ctx.fillStyle = mortar;
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#505050';
    bctx.fillRect(0, 0, 256, 256);

    const step = 64;
    for (let row = 0; row < 4; row++) {
      const offset = (row % 2) * 32;
      for (let col = -1; col < 5; col++) {
        const x = col * step + offset + 3;
        const y = row * step + 3;
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.roundRect(x, y, step - 6, step - 6, 10);
        ctx.fill();
        bctx.fillStyle = '#a6a6a6';
        bctx.beginPath();
        bctx.roundRect(x, y, step - 6, step - 6, 10);
        bctx.fill();
      }
    }
    return new THREE.MeshStandardMaterial({
      map: toRepeatingTexture(c, 1),
      bumpMap: toRepeatingTexture(bc, 1, false),
      bumpScale: 0.035,
      roughness
    });
  }

  private buildBrickMaterial(brick: string, mortar: string): THREE.MeshStandardMaterial {
    const [c, ctx] = createCanvas(256);
    const [bc, bctx] = createCanvas(256);
    ctx.fillStyle = mortar;
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#484848';
    bctx.fillRect(0, 0, 256, 256);

    for (let row = 0; row < 8; row++) {
      const off = (row % 2) * 32;
      for (let col = -1; col < 5; col++) {
        ctx.fillStyle = brick;
        ctx.fillRect(col * 64 + off + 2, row * 32 + 2, 60, 28);
        bctx.fillStyle = '#a4a4a4';
        bctx.fillRect(col * 64 + off + 2, row * 32 + 2, 60, 28);
      }
    }
    return new THREE.MeshStandardMaterial({
      map: toRepeatingTexture(c, 1),
      bumpMap: toRepeatingTexture(bc, 1, false),
      bumpScale: 0.04,
      roughness: 0.86
    });
  }

  private buildRoadMaterial(): THREE.MeshStandardMaterial {
    const [c, ctx] = createCanvas(256);
    ctx.fillStyle = '#5a6475';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 380; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect((i * 67) % 256, (i * 113) % 256, 3, 3);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 252);
    return new THREE.MeshStandardMaterial({
      map: toRepeatingTexture(c, 1),
      roughness: 0.88
    });
  }

  private buildWoodPlankMaterial(base: string, grain: string, roughness = 0.76): THREE.MeshStandardMaterial {
    const [c, ctx] = createCanvas(256);
    const [bc, bctx] = createCanvas(256);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#969696';
    bctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 64) {
      ctx.fillStyle = grain;
      ctx.fillRect(0, y, 256, 4);
      bctx.fillStyle = '#404040';
      bctx.fillRect(0, y, 256, 4);
      for (let g = 12; g < 60; g += 14) {
        ctx.fillStyle = 'rgba(0,0,0,0.07)';
        ctx.fillRect(0, y + g, 256, 2);
      }
    }
    return new THREE.MeshStandardMaterial({
      map: toRepeatingTexture(c, 1),
      bumpMap: toRepeatingTexture(bc, 1, false),
      bumpScale: 0.03,
      roughness
    });
  }

  private buildBirchMaterial(): THREE.MeshStandardMaterial {
    const [c, ctx] = createCanvas(128);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#334155';
    for (let i = 0; i < 16; i++) {
      ctx.fillRect((i * 37) % 100, (i * 29) % 120, 22, 5);
    }
    return new THREE.MeshStandardMaterial({ map: toRepeatingTexture(c, 1), roughness: 0.8 });
  }

  private buildMetalDeckMaterial(): THREE.MeshStandardMaterial {
    const [c, ctx] = createCanvas(256);
    ctx.fillStyle = '#b6c2d1';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#738296';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 248);
    ctx.fillStyle = '#64748b';
    for (const [rx, ry] of [[18, 18], [238, 18], [18, 238], [238, 238]]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    return new THREE.MeshStandardMaterial({
      map: toRepeatingTexture(c, 1),
      roughness: 0.45,
      metalness: 0.45
    });
  }

  private buildFurrowMaterial(): THREE.MeshStandardMaterial {
    const [c, ctx] = createCanvas(256);
    const [bc, bctx] = createCanvas(256);
    ctx.fillStyle = '#9e7453';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, y, 256, 12);
      bctx.fillStyle = '#484848';
      bctx.fillRect(0, y, 256, 12);
    }
    return new THREE.MeshStandardMaterial({
      map: toRepeatingTexture(c, 1),
      bumpMap: toRepeatingTexture(bc, 1, false),
      bumpScale: 0.05,
      roughness: 0.95
    });
  }

  private buildSpeckledMaterial(base: string, dark: string, light: string, roughness: number): THREE.MeshStandardMaterial {
    const [c, ctx] = createCanvas(256);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 300; i++) {
      ctx.fillStyle = i % 2 === 0 ? dark : light;
      ctx.globalAlpha = 0.25;
      ctx.fillRect((i * 83) % 256, (i * 149) % 256, 5, 5);
    }
    ctx.globalAlpha = 1;
    return new THREE.MeshStandardMaterial({
      map: toRepeatingTexture(c, 1),
      roughness
    });
  }

  private buildWaterMaterial(deep: boolean): { mat: THREE.MeshStandardMaterial; tex: THREE.CanvasTexture } {
    const [c, ctx] = createCanvas(256);
    ctx.fillStyle = deep ? '#2374ab' : '#57bfe8';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 18; i++) {
      const x = (i * 53) % 210;
      const y = (i * 71) % 240;
      ctx.beginPath();
      ctx.arc(x + 20, y, 16, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
    const tex = toRepeatingTexture(c, 1);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.16,
      metalness: 0.12,
      transparent: true,
      opacity: deep ? 0.94 : 0.86
    });
    return { mat, tex };
  }

  private buildLavaMaterial(): { mat: THREE.MeshStandardMaterial; tex: THREE.CanvasTexture } {
    const [c, ctx] = createCanvas(256);
    ctx.fillStyle = '#3b1512';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#ff6b1a';
    ctx.lineWidth = 10;
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.moveTo((i * 47) % 256, 0);
      ctx.bezierCurveTo(((i * 93) % 256), 90, ((i * 151) % 256), 170, ((i * 67) % 256), 256);
      ctx.stroke();
    }
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 3;
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.moveTo((i * 47) % 256, 0);
      ctx.lineTo(((i * 67) % 256), 256);
      ctx.stroke();
    }
    const tex = toRepeatingTexture(c, 1);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xff6b1a),
      emissiveIntensity: 1.15,
      roughness: 0.55
    });
    return { mat, tex };
  }
}
