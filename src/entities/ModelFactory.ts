import * as THREE from 'three';
import { CLOTHES_MAP, GEM_MAP, WEAPON_MAP } from '../data/equipment';
import { AnimalDef, MonsterDef, MorganAppearance } from '../data/types';

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const sphereGeo = new THREE.SphereGeometry(0.5, 16, 14);
const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
const coneGeo = new THREE.ConeGeometry(0.5, 1, 10);
const shadowGeo = new THREE.CircleGeometry(0.42, 18);
const shadowMat = new THREE.MeshBasicMaterial({
  color: 0x090d16,
  transparent: true,
  opacity: 0.32,
  depthWrite: false
});

function part(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  scale: [number, number, number],
  pos: [number, number, number]
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(scale[0], scale[1], scale[2]);
  m.position.set(pos[0], pos[1], pos[2]);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function addShadowDisc(parent: THREE.Group, radiusScale = 1): THREE.Mesh {
  const disc = new THREE.Mesh(shadowGeo, shadowMat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.02;
  disc.scale.setScalar(radiusScale);
  parent.add(disc);
  return disc;
}

export interface MorganRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  weaponPivot: THREE.Group;
  chargeLight?: THREE.Mesh;
  shadowDisc: THREE.Mesh;
}

export function buildMorganRig(
  app: MorganAppearance,
  weaponId: string,
  gemId?: string,
  ironFists = false,
  glowingWeapon = false
): MorganRig {
  const root = new THREE.Group();
  const shadowDisc = addShadowDisc(root, 1.05);
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const torsoW = app.body === 'broad' ? 0.52 : 0.44;
  const torsoD = app.body === 'broad' ? 0.34 : 0.29;

  const skinMat = new THREE.MeshStandardMaterial({ color: app.skinColor, roughness: 0.62 });
  const hairMat = new THREE.MeshStandardMaterial({ color: app.hairColor, roughness: 0.72 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: app.eyeColor, roughness: 0.2 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.75 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.7 });

  const topCloth = app.equippedClothes.top ? CLOTHES_MAP.get(app.equippedClothes.top) : undefined;
  const botCloth = app.equippedClothes.bottom ? CLOTHES_MAP.get(app.equippedClothes.bottom) : undefined;
  const shoeCloth = app.equippedClothes.shoes ? CLOTHES_MAP.get(app.equippedClothes.shoes) : undefined;
  const hatCloth = app.equippedClothes.hat ? CLOTHES_MAP.get(app.equippedClothes.hat) : undefined;
  const glassCloth = app.equippedClothes.glasses ? CLOTHES_MAP.get(app.equippedClothes.glasses) : undefined;
  const scarfCloth = app.equippedClothes.scarf ? CLOTHES_MAP.get(app.equippedClothes.scarf) : undefined;

  const topMat = new THREE.MeshStandardMaterial({
    color: topCloth ? topCloth.color : app.plainTopColor,
    roughness: 0.68
  });
  const botMat = new THREE.MeshStandardMaterial({
    color: botCloth ? botCloth.color : app.plainBottomColor,
    roughness: 0.74
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: shoeCloth ? shoeCloth.color : app.plainShoeColor,
    roughness: 0.58
  });

  // Legs & Rounded Storybook Boots
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.13, 0.38, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.13, 0.38, 0);

  for (const leg of [leftLeg, rightLeg]) {
    leg.add(part(cylGeo, botMat, [0.18, 0.28, 0.18], [0, -0.13, 0]));
    leg.add(part(sphereGeo, shoeMat, [0.22, 0.16, 0.3], [0, -0.31, 0.04]));
    bodyGroup.add(leg);
  }

  if (botCloth?.id === 'pink_skirt') {
    bodyGroup.add(part(coneGeo, botMat, [torsoW + 0.22, 0.32, torsoD + 0.22], [0, 0.44, 0]));
  }

  // Tunic Torso + Leather Belt + Brass Buckle + Adventurer Backpack
  bodyGroup.add(part(cylGeo, topMat, [torsoW, 0.46, torsoD], [0, 0.62, 0]));
  bodyGroup.add(part(cylGeo, beltMat, [torsoW + 0.03, 0.09, torsoD + 0.03], [0, 0.45, 0]));
  bodyGroup.add(part(boxGeo, goldMat, [0.11, 0.1, 0.05], [0, 0.45, torsoD * 0.5 + 0.02]));
  // Adventurer satchel on back
  bodyGroup.add(part(boxGeo, beltMat, [0.3, 0.32, 0.16], [0, 0.63, -(torsoD * 0.5 + 0.07)]));
  bodyGroup.add(part(boxGeo, goldMat, [0.08, 0.08, 0.04], [0, 0.63, -(torsoD * 0.5 + 0.16)]));

  if (topCloth?.accentColor) {
    const accMat = new THREE.MeshStandardMaterial({ color: topCloth.accentColor, roughness: 0.65 });
    bodyGroup.add(part(cylGeo, accMat, [torsoW + 0.02, 0.12, torsoD + 0.02], [0, 0.66, 0]));
  }

  if (scarfCloth) {
    const scMat = new THREE.MeshStandardMaterial({ color: scarfCloth.color, roughness: 0.7 });
    bodyGroup.add(
      part(
        cylGeo,
        scMat,
        [scarfCloth.id === 'red_bow_tie' ? 0.24 : torsoW + 0.08, 0.11, torsoD + 0.08],
        [0, 0.85, scarfCloth.id === 'red_bow_tie' ? 0.14 : 0]
      )
    );
  }

  // Rounded Toy-Diorama Head + Ears + Nose + Catchlight Eyes
  bodyGroup.add(part(sphereGeo, skinMat, [0.48, 0.46, 0.45], [0, 1.09, 0]));
  bodyGroup.add(part(sphereGeo, skinMat, [0.11, 0.12, 0.09], [-0.24, 1.08, 0]));
  bodyGroup.add(part(sphereGeo, skinMat, [0.11, 0.12, 0.09], [0.24, 1.08, 0]));
  bodyGroup.add(part(sphereGeo, skinMat, [0.08, 0.07, 0.09], [0, 1.05, 0.23]));

  for (const sx of [-0.1, 0.1]) {
    bodyGroup.add(part(sphereGeo, eyeMat, [0.08, 0.1, 0.05], [sx, 1.1, 0.21]));
    bodyGroup.add(part(sphereGeo, whiteMat, [0.03, 0.03, 0.03], [sx + 0.015, 1.12, 0.235]));
  }

  // Facial hair
  if (app.facialHair !== 'none') {
    if (app.facialHair === 'mustache') {
      bodyGroup.add(part(boxGeo, hairMat, [0.2, 0.05, 0.06], [0, 1.0, 0.22]));
    } else if (app.facialHair === 'goatee') {
      bodyGroup.add(part(coneGeo, hairMat, [0.15, 0.14, 0.1], [0, 0.92, 0.2]));
    } else if (app.facialHair === 'beard') {
      bodyGroup.add(part(sphereGeo, hairMat, [0.44, 0.24, 0.34], [0, 0.96, 0.09]));
    } else {
      bodyGroup.add(part(sphereGeo, hairMat, [0.42, 0.16, 0.3], [0, 0.96, 0.08]));
    }
  }

  // Sculpted Volumetric Hair
  if (hatCloth?.id !== 'space_helmet' && app.hairStyle !== 'shaved') {
    bodyGroup.add(part(sphereGeo, hairMat, [0.51, 0.32, 0.48], [0, 1.2, -0.02]));
    if (app.hairStyle === 'bob' || app.hairStyle === 'braids') {
      bodyGroup.add(part(sphereGeo, hairMat, [0.53, 0.34, 0.34], [0, 1.08, -0.06]));
    } else if (app.hairStyle === 'ponytail') {
      bodyGroup.add(part(sphereGeo, hairMat, [0.18, 0.3, 0.2], [0, 1.08, -0.28]));
    } else if (app.hairStyle === 'bun' || app.hairStyle === 'curly') {
      const sc = app.hairStyle === 'curly' ? 0.56 : 0.26;
      bodyGroup.add(part(sphereGeo, hairMat, [sc, 0.28, sc], [0, 1.35, app.hairStyle === 'bun' ? -0.12 : 0]));
    } else if (app.hairStyle === 'spiky') {
      for (const ox of [-0.12, 0, 0.12]) {
        bodyGroup.add(part(coneGeo, hairMat, [0.18, 0.26, 0.18], [ox, 1.38, 0]));
      }
    }
  }

  if (glassCloth) {
    const gMat = new THREE.MeshStandardMaterial({ color: glassCloth.color, metalness: 0.5, roughness: 0.2 });
    bodyGroup.add(part(boxGeo, gMat, [0.14, 0.1, 0.05], [-0.1, 1.1, 0.23]));
    bodyGroup.add(part(boxGeo, gMat, [0.14, 0.1, 0.05], [0.1, 1.1, 0.23]));
    bodyGroup.add(part(boxGeo, gMat, [0.08, 0.03, 0.04], [0, 1.11, 0.23]));
  }

  if (hatCloth) {
    const hMat = new THREE.MeshStandardMaterial({ color: hatCloth.color, roughness: 0.55 });
    if (hatCloth.id === 'space_helmet') {
      const helmMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.2 });
      bodyGroup.add(part(sphereGeo, helmMat, [0.6, 0.58, 0.6], [0, 1.1, 0]));
      const visorMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, metalness: 0.7 });
      bodyGroup.add(part(sphereGeo, visorMat, [0.44, 0.32, 0.24], [0, 1.1, 0.22]));
    } else if (hatCloth.id === 'top_hat') {
      bodyGroup.add(part(cylGeo, hMat, [0.62, 0.06, 0.62], [0, 1.28, 0]));
      bodyGroup.add(part(cylGeo, hMat, [0.42, 0.36, 0.42], [0, 1.47, 0]));
    } else if (hatCloth.id === 'cowboy_hat') {
      bodyGroup.add(part(cylGeo, hMat, [0.74, 0.06, 0.66], [0, 1.28, 0]));
      bodyGroup.add(part(sphereGeo, hMat, [0.44, 0.26, 0.44], [0, 1.38, 0]));
    } else {
      bodyGroup.add(part(sphereGeo, hMat, [0.52, 0.28, 0.52], [0, 1.28, 0]));
    }
  }

  // Articulated Arms & Hands
  const leftArm = new THREE.Group();
  leftArm.position.set(-(torsoW * 0.5 + 0.1), 0.78, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(torsoW * 0.5 + 0.1, 0.78, 0);

  for (const arm of [leftArm, rightArm]) {
    arm.add(part(cylGeo, topMat, [0.15, 0.22, 0.15], [0, -0.1, 0]));
    arm.add(part(sphereGeo, skinMat, [0.15, 0.15, 0.15], [0, -0.25, 0]));
    bodyGroup.add(arm);
  }

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.25, 0.08);
  rightArm.add(weaponPivot);

  let chargeLight: THREE.Mesh | undefined;
  const wDef = WEAPON_MAP.get(weaponId);
  if (wDef && !ironFists) {
    const hiltMat = new THREE.MeshStandardMaterial({ color: wDef.color, roughness: 0.45, metalness: 0.35 });
    if (wDef.isRanged) {
      // Sculpted Blaster / Cannon / Storm Staff
      weaponPivot.add(part(boxGeo, hiltMat, [0.14, 0.2, 0.36], [0, 0.02, 0.16]));
      weaponPivot.add(part(cylGeo, hiltMat, [0.18, 0.32, 0.18], [0, 0.05, 0.42]));
      weaponPivot.children[weaponPivot.children.length - 1].rotation.x = Math.PI / 2;
      const muzzle = new THREE.Mesh(
        sphereGeo,
        new THREE.MeshBasicMaterial({ color: wDef.bladeColor ?? '#38bdf8' })
      );
      muzzle.scale.set(0.18, 0.18, 0.18);
      muzzle.position.set(0, 0.05, 0.58);
      chargeLight = muzzle;
      weaponPivot.add(muzzle);
    } else {
      const bladeLen = Math.min(1.4, 0.52 + wDef.reach * 0.28);
      const bladeMat = glowingWeapon
        ? new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.9, roughness: 0.2 })
        : new THREE.MeshStandardMaterial({
            color: wDef.bladeColor ?? wDef.color,
            roughness: 0.25,
            metalness: 0.65
          });

      // Grip + Pommel + Crossguard
      weaponPivot.add(part(cylGeo, beltMat, [0.08, 0.24, 0.08], [0, 0, 0.06]));
      weaponPivot.children[weaponPivot.children.length - 1].rotation.x = Math.PI / 2;
      weaponPivot.add(part(sphereGeo, goldMat, [0.11, 0.11, 0.11], [0, 0, -0.06]));
      weaponPivot.add(part(boxGeo, goldMat, [0.26, 0.08, 0.08], [0, 0, 0.18]));

      if (wDef.isAxe || wDef.id === 'stone_hammer' || wDef.id === 'stop_sign') {
        const shaft = part(cylGeo, beltMat, [0.08, bladeLen * 0.85, 0.08], [0, 0, 0.18 + bladeLen * 0.4]);
        shaft.rotation.x = Math.PI / 2;
        weaponPivot.add(shaft);
        if (wDef.id === 'stop_sign') {
          const signHead = part(cylGeo, new THREE.MeshStandardMaterial({ color: 0xdc2626 }), [0.42, 0.06, 0.42], [0, 0.08, 0.2 + bladeLen * 0.78]);
          signHead.rotation.z = Math.PI / 2;
          weaponPivot.add(signHead);
        } else {
          weaponPivot.add(part(boxGeo, bladeMat, [0.1, 0.4, 0.32], [0, 0.1, 0.2 + bladeLen * 0.72]));
        }
      } else {
        weaponPivot.add(part(boxGeo, bladeMat, [0.11, 0.05, bladeLen], [0, 0, 0.2 + bladeLen * 0.5]));
      }
    }

    // Visible glowing socketed gem in weapon crossguard
    if (gemId) {
      const gDef = GEM_MAP.get(gemId);
      if (gDef) {
        const gemMesh = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.09, 0),
          new THREE.MeshStandardMaterial({
            color: gDef.color,
            emissive: gDef.color,
            emissiveIntensity: 0.9,
            roughness: 0.1
          })
        );
        gemMesh.position.set(0, 0.09, 0.19);
        weaponPivot.add(gemMesh);
      }
    }
  }

  return { root, bodyGroup, leftLeg, rightLeg, leftArm, rightArm, weaponPivot, chargeLight, shadowDisc };
}

export function buildMonsterMesh(def: MonsterDef): THREE.Group {
  const g = new THREE.Group();
  const s = def.scale ?? 1;
  addShadowDisc(g, 0.95);

  const mainMat = new THREE.MeshStandardMaterial({
    color: def.color,
    roughness: def.style === 'hopper' ? 0.16 : 0.58,
    metalness: def.id.includes('robot') || def.id === 'drone' ? 0.55 : 0.08,
    transparent: def.style === 'hopper',
    opacity: def.style === 'hopper' ? 0.88 : 1
  });
  const accMat = new THREE.MeshStandardMaterial({ color: def.accentColor, roughness: 0.48 });
  const eyeColor = def.isFire ? 0xfef08a : 0xef4444;
  const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  if (def.style === 'security_robot') {
    const trackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    g.add(part(boxGeo, trackMat, [0.24, 0.28, 0.98], [-0.34, 0.14, 0]));
    g.add(part(boxGeo, trackMat, [0.24, 0.28, 0.98], [0.34, 0.14, 0]));
    g.add(part(cylGeo, mainMat, [0.76, 0.62, 0.76], [0, 0.55, 0]));
    g.add(part(sphereGeo, accMat, [0.74, 0.56, 0.74], [0, 0.9, 0]));
    g.add(
      part(
        boxGeo,
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.95 }),
        [0.5, 0.13, 0.14],
        [0, 0.92, 0.34]
      )
    );
    g.add(
      part(
        sphereGeo,
        new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xf97316, emissiveIntensity: 0.9 }),
        [0.2, 0.2, 0.2],
        [0, 1.24, 0]
      )
    );
  } else if (def.style === 'hopper') {
    // Glossy translucent Slime dome + inner core + worried eyes
    g.add(part(sphereGeo, mainMat, [0.88, 0.72, 0.88], [0, 0.35, 0]));
    g.add(part(sphereGeo, accMat, [0.4, 0.34, 0.4], [0, 0.32, -0.04]));
    if (def.id === 'frost_slime') {
      for (const ox of [-0.18, 0, 0.18]) {
        g.add(part(coneGeo, accMat, [0.16, 0.34, 0.16], [ox, 0.78, 0]));
      }
    }
    for (const sx of [-0.15, 0.15]) {
      g.add(part(sphereGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), [0.14, 0.14, 0.08], [sx, 0.42, 0.4]));
      g.add(part(sphereGeo, pupilMat, [0.07, 0.07, 0.06], [sx, 0.42, 0.43]));
    }
  } else if (def.style === 'flier') {
    g.add(part(sphereGeo, mainMat, [0.54, 0.46, 0.68], [0, 0.88, 0]));
    if (def.id === 'wasp' || def.id === 'zap_fly') {
      g.add(part(cylGeo, accMat, [0.48, 0.14, 0.48], [0, 0.88, -0.08]));
      g.children[g.children.length - 1].rotation.x = Math.PI / 2;
    }
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.72,
      roughness: 0.2
    });
    g.add(part(boxGeo, wingMat, [0.58, 0.04, 0.28], [-0.44, 0.98, 0]));
    g.add(part(boxGeo, wingMat, [0.58, 0.04, 0.28], [0.44, 0.98, 0]));
    g.add(part(sphereGeo, eyeMat, [0.1, 0.1, 0.08], [-0.11, 0.9, 0.32]));
    g.add(part(sphereGeo, eyeMat, [0.1, 0.1, 0.08], [0.11, 0.9, 0.32]));
  } else if (def.style === 'charger' || def.id === 'great_boar') {
    // Domed carapace / body + legs + horn/tusks
    g.add(part(sphereGeo, mainMat, [0.84, 0.62, 1.02], [0, 0.4, 0]));
    for (const lx of [-0.42, 0.42]) {
      for (const lz of [-0.26, 0.24]) {
        g.add(part(cylGeo, accMat, [0.12, 0.26, 0.12], [lx, 0.14, lz]));
      }
    }
    const horn = part(coneGeo, accMat, [0.24, 0.52, 0.24], [0, 0.52, 0.56]);
    horn.rotation.x = Math.PI * 0.38;
    g.add(horn);
    g.add(part(sphereGeo, eyeMat, [0.11, 0.11, 0.08], [-0.2, 0.48, 0.46]));
    g.add(part(sphereGeo, eyeMat, [0.11, 0.11, 0.08], [0.2, 0.48, 0.46]));
  } else if (def.style === 'heavy' || def.style === 'tough_wild') {
    g.add(part(sphereGeo, mainMat, [0.94, 1.05, 0.84], [0, 0.66, 0]));
    g.add(part(coneGeo, accMat, [0.64, 0.42, 0.64], [0, 1.28, 0]));
    g.add(part(sphereGeo, accMat, [0.34, 0.36, 0.36], [-0.58, 0.58, 0.18]));
    g.add(part(sphereGeo, accMat, [0.34, 0.36, 0.36], [0.58, 0.58, 0.18]));
    g.add(part(sphereGeo, eyeMat, [0.13, 0.11, 0.08], [-0.18, 0.86, 0.38]));
    g.add(part(sphereGeo, eyeMat, [0.13, 0.11, 0.08], [0.18, 0.86, 0.38]));
  } else {
    // Lurker (Bramble / Conehead / Gnome / Cactling / Stapler)
    if (def.id === 'bramble') {
      g.add(part(sphereGeo, mainMat, [0.92, 0.78, 0.92], [0, 0.38, 0]));
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6;
        g.add(part(coneGeo, accMat, [0.16, 0.28, 0.16], [Math.cos(a) * 0.38, 0.62, Math.sin(a) * 0.38]));
      }
    } else {
      g.add(part(coneGeo, mainMat, [0.84, 0.92, 0.84], [0, 0.46, 0]));
      g.add(part(sphereGeo, accMat, [0.34, 0.34, 0.34], [0, 0.92, 0]));
    }
    g.add(part(sphereGeo, eyeMat, [0.11, 0.11, 0.08], [-0.14, 0.48, 0.36]));
    g.add(part(sphereGeo, eyeMat, [0.11, 0.11, 0.08], [0.14, 0.48, 0.36]));
  }

  g.scale.setScalar(s);
  return g;
}

export function buildKaiwanMesh(): { root: THREE.Group; ring: THREE.Mesh; chains: THREE.Group } {
  const root = new THREE.Group();
  addShadowDisc(root, 2.6);

  const robeMat = new THREE.MeshStandardMaterial({ color: 0x581c87, roughness: 0.65 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b0764, roughness: 0.55 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.78 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  root.add(part(coneGeo, robeMat, [1.9, 2.85, 1.7], [0, 1.42, 0]));
  root.add(part(cylGeo, trimMat, [1.3, 1.25, 0.95], [0, 2.42, 0]));
  root.add(part(sphereGeo, goldMat, [0.68, 0.52, 0.68], [-0.84, 2.88, 0]));
  root.add(part(sphereGeo, goldMat, [0.68, 0.52, 0.68], [0.84, 2.88, 0]));
  root.add(part(sphereGeo, trimMat, [0.76, 0.76, 0.74], [0, 3.38, 0]));
  root.add(part(sphereGeo, eyeMat, [0.16, 0.1, 0.08], [-0.16, 3.4, 0.35]));
  root.add(part(sphereGeo, eyeMat, [0.16, 0.1, 0.08], [0.16, 3.4, 0.35]));

  root.add(part(cylGeo, goldMat, [0.8, 0.3, 0.8], [0, 3.86, 0]));
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    root.add(part(coneGeo, goldMat, [0.18, 0.38, 0.18], [Math.cos(a) * 0.32, 4.14, Math.sin(a) * 0.32]));
  }

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.85, 0.09, 12, 36),
    new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xd97706, emissiveIntensity: 0.65, roughness: 0.2 })
  );
  ring.rotation.x = Math.PI * 0.42;
  ring.position.y = 2.1;

  const chains = new THREE.Group();
  const chainMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.7 });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const ch = part(cylGeo, chainMat, [0.12, 3.2, 0.12], [Math.cos(a) * 1.4, 1.2, Math.sin(a) * 1.4]);
    ch.rotation.z = Math.cos(a) * 0.55;
    ch.rotation.x = -Math.sin(a) * 0.55;
    chains.add(ch);
  }

  root.add(ring, chains);
  return { root, ring, chains };
}

export function buildAnimalMesh(def: AnimalDef): THREE.Group {
  const g = new THREE.Group();
  const s = def.scale ?? 0.88;
  addShadowDisc(g, 0.62);

  const mat = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.68 });
  const acc = new THREE.MeshStandardMaterial({ color: def.accentColor, roughness: 0.62 });
  const eye = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  if (def.behavior === 'fly' || def.behavior === 'float') {
    g.add(part(sphereGeo, mat, [0.42, 0.36, 0.5], [0, 0.68, 0]));
    g.add(part(boxGeo, acc, [0.42, 0.05, 0.24], [-0.3, 0.72, 0]));
    g.add(part(boxGeo, acc, [0.42, 0.05, 0.24], [0.3, 0.72, 0]));
  } else {
    g.add(part(sphereGeo, mat, [0.44, 0.36, 0.62], [0, 0.25, 0]));
    g.add(part(sphereGeo, mat, [0.34, 0.32, 0.34], [0, 0.42, 0.26]));
    const earH = def.id.includes('rabbit') || def.id.includes('hare') ? 0.32 : 0.16;
    g.add(part(sphereGeo, acc, [0.1, earH, 0.09], [-0.09, 0.58, 0.24]));
    g.add(part(sphereGeo, acc, [0.1, earH, 0.09], [0.09, 0.58, 0.24]));
    g.add(part(sphereGeo, acc, [0.18, 0.18, 0.18], [0, 0.3, -0.32]));
    g.add(part(sphereGeo, eye, [0.05, 0.05, 0.05], [-0.09, 0.44, 0.4]));
    g.add(part(sphereGeo, eye, [0.05, 0.05, 0.05], [0.09, 0.44, 0.4]));
  }

  g.scale.setScalar(s);
  return g;
}
