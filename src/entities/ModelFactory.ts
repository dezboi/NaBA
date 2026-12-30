import * as THREE from 'three';
import { CLOTHES_MAP, GEM_MAP, WEAPON_MAP } from '../data/equipment';
import { AnimalDef, MonsterDef, MorganAppearance } from '../data/types';

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const sphereGeo = new THREE.SphereGeometry(0.5, 10, 8);
const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
const coneGeo = new THREE.ConeGeometry(0.5, 1, 8);

export interface MorganRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  weaponPivot: THREE.Group;
  chargeLight?: THREE.Mesh;
}

export function buildMorganRig(
  app: MorganAppearance,
  weaponId: string,
  gemId?: string,
  ironFists = false,
  glowingWeapon = false
): MorganRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const torsoWidth = app.body === 'broad' ? 0.52 : 0.42;
  const torsoDepth = app.body === 'broad' ? 0.3 : 0.25;

  const skinMat = new THREE.MeshLambertMaterial({ color: app.skinColor });
  const hairMat = new THREE.MeshLambertMaterial({ color: app.hairColor });
  const eyeMat = new THREE.MeshBasicMaterial({ color: app.eyeColor });

  const topCloth = app.equippedClothes.top ? CLOTHES_MAP.get(app.equippedClothes.top) : undefined;
  const botCloth = app.equippedClothes.bottom ? CLOTHES_MAP.get(app.equippedClothes.bottom) : undefined;
  const shoeCloth = app.equippedClothes.shoes ? CLOTHES_MAP.get(app.equippedClothes.shoes) : undefined;
  const hatCloth = app.equippedClothes.hat ? CLOTHES_MAP.get(app.equippedClothes.hat) : undefined;
  const glassCloth = app.equippedClothes.glasses ? CLOTHES_MAP.get(app.equippedClothes.glasses) : undefined;
  const scarfCloth = app.equippedClothes.scarf ? CLOTHES_MAP.get(app.equippedClothes.scarf) : undefined;

  const topMat = new THREE.MeshLambertMaterial({ color: topCloth ? topCloth.color : app.plainTopColor });
  const botMat = new THREE.MeshLambertMaterial({ color: botCloth ? botCloth.color : app.plainBottomColor });
  const shoeMat = new THREE.MeshLambertMaterial({ color: shoeCloth ? shoeCloth.color : app.plainShoeColor });

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.12, 0.38, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.12, 0.38, 0);

  for (const leg of [leftLeg, rightLeg]) {
    const pant = new THREE.Mesh(boxGeo, botMat);
    pant.scale.set(0.17, 0.3, 0.18);
    pant.position.y = -0.14;
    const shoe = new THREE.Mesh(boxGeo, shoeMat);
    shoe.scale.set(0.19, 0.12, 0.24);
    shoe.position.set(0, -0.32, 0.03);
    leg.add(pant, shoe);
    bodyGroup.add(leg);
  }

  if (botCloth?.id === 'pink_skirt') {
    const skirt = new THREE.Mesh(coneGeo, botMat);
    skirt.scale.set(torsoWidth + 0.18, 0.3, torsoDepth + 0.18);
    skirt.position.y = 0.42;
    bodyGroup.add(skirt);
  }

  // Torso
  const torso = new THREE.Mesh(boxGeo, topMat);
  torso.scale.set(torsoWidth, 0.46, torsoDepth);
  torso.position.y = 0.62;
  bodyGroup.add(torso);

  if (topCloth?.accentColor) {
    const stripe = new THREE.Mesh(boxGeo, new THREE.MeshLambertMaterial({ color: topCloth.accentColor }));
    stripe.scale.set(torsoWidth + 0.02, 0.12, torsoDepth + 0.02);
    stripe.position.y = 0.64;
    bodyGroup.add(stripe);
  }

  // Scarf / tie
  if (scarfCloth) {
    const sc = new THREE.Mesh(boxGeo, new THREE.MeshLambertMaterial({ color: scarfCloth.color }));
    sc.scale.set(scarfCloth.id === 'red_bow_tie' ? 0.24 : torsoWidth + 0.06, 0.1, torsoDepth + 0.06);
    sc.position.set(0, 0.84, scarfCloth.id === 'red_bow_tie' ? 0.14 : 0);
    bodyGroup.add(sc);
  }

  // Head
  const head = new THREE.Mesh(boxGeo, skinMat);
  head.scale.set(0.38, 0.38, 0.36);
  head.position.y = 1.06;
  bodyGroup.add(head);

  // Eyes
  const eyeL = new THREE.Mesh(boxGeo, eyeMat);
  eyeL.scale.set(0.06, 0.07, 0.04);
  eyeL.position.set(-0.09, 1.07, 0.18);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.09;
  bodyGroup.add(eyeL, eyeR);

  // Facial hair
  if (app.facialHair !== 'none') {
    const fh = new THREE.Mesh(boxGeo, hairMat);
    if (app.facialHair === 'mustache') {
      fh.scale.set(0.2, 0.05, 0.05);
      fh.position.set(0, 0.98, 0.19);
    } else if (app.facialHair === 'goatee') {
      fh.scale.set(0.14, 0.12, 0.06);
      fh.position.set(0, 0.92, 0.19);
    } else if (app.facialHair === 'beard') {
      fh.scale.set(0.39, 0.18, 0.24);
      fh.position.set(0, 0.94, 0.1);
    } else {
      fh.scale.set(0.36, 0.11, 0.2);
      fh.position.set(0, 0.93, 0.1);
    }
    bodyGroup.add(fh);
  }

  // Hair (unless space helmet covers all)
  if (hatCloth?.id !== 'space_helmet' && app.hairStyle !== 'shaved') {
    const hairCap = new THREE.Mesh(boxGeo, hairMat);
    hairCap.scale.set(0.41, 0.14, 0.39);
    hairCap.position.set(0, 1.23, -0.01);
    bodyGroup.add(hairCap);

    if (app.hairStyle === 'bob' || app.hairStyle === 'braids') {
      const sides = new THREE.Mesh(boxGeo, hairMat);
      sides.scale.set(0.43, 0.28, 0.26);
      sides.position.set(0, 1.08, -0.06);
      bodyGroup.add(sides);
    } else if (app.hairStyle === 'ponytail') {
      const tail = new THREE.Mesh(boxGeo, hairMat);
      tail.scale.set(0.14, 0.26, 0.14);
      tail.position.set(0, 1.08, -0.24);
      bodyGroup.add(tail);
    } else if (app.hairStyle === 'bun' || app.hairStyle === 'curly') {
      const bun = new THREE.Mesh(sphereGeo, hairMat);
      bun.scale.set(app.hairStyle === 'curly' ? 0.52 : 0.26, 0.28, app.hairStyle === 'curly' ? 0.5 : 0.26);
      bun.position.set(0, 1.32, app.hairStyle === 'bun' ? -0.1 : 0);
      bodyGroup.add(bun);
    } else if (app.hairStyle === 'spiky') {
      const spike = new THREE.Mesh(coneGeo, hairMat);
      spike.scale.set(0.42, 0.25, 0.4);
      spike.position.set(0, 1.36, 0);
      bodyGroup.add(spike);
    }
  }

  // Glasses
  if (glassCloth) {
    const gMat = new THREE.MeshLambertMaterial({ color: glassCloth.color });
    const gMesh = new THREE.Mesh(boxGeo, gMat);
    gMesh.scale.set(0.34, 0.09, 0.06);
    gMesh.position.set(0, 1.08, 0.2);
    bodyGroup.add(gMesh);
  }

  // Hat / Space helmet
  if (hatCloth) {
    const hMat = new THREE.MeshLambertMaterial({ color: hatCloth.color });
    if (hatCloth.id === 'space_helmet') {
      const helm = new THREE.Mesh(sphereGeo, hMat);
      helm.scale.set(0.56, 0.56, 0.56);
      helm.position.set(0, 1.08, 0);
      const visor = new THREE.Mesh(boxGeo, new THREE.MeshLambertMaterial({ color: 0x38bdf8 }));
      visor.scale.set(0.36, 0.24, 0.14);
      visor.position.set(0, 1.08, 0.22);
      bodyGroup.add(helm, visor);
    } else if (hatCloth.id === 'top_hat') {
      const brim = new THREE.Mesh(cylGeo, hMat);
      brim.scale.set(0.56, 0.05, 0.56);
      brim.position.set(0, 1.26, 0);
      const top = new THREE.Mesh(cylGeo, hMat);
      top.scale.set(0.38, 0.34, 0.38);
      top.position.set(0, 1.44, 0);
      bodyGroup.add(brim, top);
    } else if (hatCloth.id === 'cowboy_hat') {
      const brim = new THREE.Mesh(cylGeo, hMat);
      brim.scale.set(0.68, 0.05, 0.62);
      brim.position.set(0, 1.26, 0);
      const crown = new THREE.Mesh(boxGeo, hMat);
      crown.scale.set(0.36, 0.2, 0.36);
      crown.position.set(0, 1.36, 0);
      bodyGroup.add(brim, crown);
    } else {
      const cap = new THREE.Mesh(sphereGeo, hMat);
      cap.scale.set(0.46, 0.26, 0.46);
      cap.position.set(0, 1.27, 0);
      bodyGroup.add(cap);
    }
  }

  // Arms & Weapon Pivot
  const leftArm = new THREE.Group();
  leftArm.position.set(-(torsoWidth * 0.5 + 0.09), 0.78, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(torsoWidth * 0.5 + 0.09, 0.78, 0);

  for (const arm of [leftArm, rightArm]) {
    const sleeve = new THREE.Mesh(boxGeo, topMat);
    sleeve.scale.set(0.14, 0.22, 0.14);
    sleeve.position.y = -0.1;
    const hand = new THREE.Mesh(boxGeo, skinMat);
    hand.scale.set(0.13, 0.13, 0.13);
    hand.position.y = -0.25;
    arm.add(sleeve, hand);
    bodyGroup.add(arm);
  }

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.26, 0.08);
  rightArm.add(weaponPivot);

  let chargeLight: THREE.Mesh | undefined;
  const wDef = WEAPON_MAP.get(weaponId);
  if (wDef && !ironFists) {
    const handle = new THREE.Mesh(boxGeo, new THREE.MeshLambertMaterial({ color: wDef.color }));
    if (wDef.isRanged) {
      handle.scale.set(0.14, 0.18, 0.52);
      handle.position.set(0, 0.02, 0.22);
      const muzzle = new THREE.Mesh(
        cylGeo,
        new THREE.MeshBasicMaterial({ color: wDef.bladeColor ?? '#38bdf8' })
      );
      muzzle.rotation.x = Math.PI / 2;
      muzzle.scale.set(0.16, 0.14, 0.16);
      muzzle.position.set(0, 0.04, 0.5);
      chargeLight = muzzle;
      weaponPivot.add(handle, muzzle);
    } else {
      handle.scale.set(0.08, 0.08, 0.26);
      handle.position.set(0, 0, 0.08);
      const bladeLen = Math.min(1.35, 0.45 + wDef.reach * 0.26);
      const bladeMat = glowingWeapon
        ? new THREE.MeshBasicMaterial({ color: 0xf97316 })
        : new THREE.MeshLambertMaterial({ color: wDef.bladeColor ?? wDef.color });
      const blade = new THREE.Mesh(boxGeo, bladeMat);
      if (wDef.isAxe || wDef.id === 'stone_hammer' || wDef.id === 'stop_sign') {
        blade.scale.set(0.08, 0.34, 0.34);
        blade.position.set(0, 0.08, 0.22 + bladeLen * 0.55);
        const shaft = new THREE.Mesh(boxGeo, new THREE.MeshLambertMaterial({ color: 0x78350f }));
        shaft.scale.set(0.07, 0.07, bladeLen * 0.7);
        shaft.position.set(0, 0, 0.15 + bladeLen * 0.3);
        weaponPivot.add(shaft);
      } else {
        blade.scale.set(0.09, 0.06, bladeLen);
        blade.position.set(0, 0, 0.18 + bladeLen * 0.5);
      }
      weaponPivot.add(handle, blade);
    }

    // Visible socketed weapon gem! ("A gem works in any weapon, and shows on the one in your hand.")
    if (gemId) {
      const gDef = GEM_MAP.get(gemId);
      if (gDef) {
        const gemMesh = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.09, 0),
          new THREE.MeshBasicMaterial({ color: gDef.color })
        );
        gemMesh.position.set(0, 0.11, 0.24);
        weaponPivot.add(gemMesh);
      }
    }
  }

  return { root, bodyGroup, leftLeg, rightLeg, leftArm, rightArm, weaponPivot, chargeLight };
}

export function buildMonsterMesh(def: MonsterDef): THREE.Group {
  const g = new THREE.Group();
  const s = def.scale ?? 1;
  const mainMat = new THREE.MeshLambertMaterial({ color: def.color });
  const accMat = new THREE.MeshLambertMaterial({ color: def.accentColor });
  const eyeMat = new THREE.MeshBasicMaterial({ color: def.isFire ? 0xfef08a : 0xef4444 });

  if (def.style === 'security_robot') {
    const tracks = new THREE.Mesh(boxGeo, new THREE.MeshLambertMaterial({ color: 0x334155 }));
    tracks.scale.set(0.85, 0.26, 0.95);
    tracks.position.y = 0.13;
    const chassis = new THREE.Mesh(cylGeo, mainMat);
    chassis.scale.set(0.75, 0.65, 0.75);
    chassis.position.y = 0.56;
    const dome = new THREE.Mesh(sphereGeo, accMat);
    dome.scale.set(0.72, 0.55, 0.72);
    dome.position.y = 0.92;
    const visor = new THREE.Mesh(boxGeo, new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    visor.scale.set(0.48, 0.12, 0.14);
    visor.position.set(0, 0.92, 0.34);
    const lamp = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    lamp.scale.set(0.22, 0.22, 0.22);
    lamp.position.set(0, 1.24, 0);
    g.add(tracks, chassis, dome, visor, lamp);
  } else if (def.style === 'hopper') {
    const blob = new THREE.Mesh(sphereGeo, mainMat);
    blob.scale.set(0.82, 0.68, 0.82);
    blob.position.y = 0.34;
    const crest = new THREE.Mesh(coneGeo, accMat);
    crest.scale.set(0.32, 0.35, 0.32);
    crest.position.y = 0.72;
    const e1 = new THREE.Mesh(boxGeo, eyeMat);
    e1.scale.set(0.09, 0.09, 0.06);
    e1.position.set(-0.14, 0.38, 0.38);
    const e2 = e1.clone();
    e2.position.x = 0.14;
    g.add(blob, crest, e1, e2);
  } else if (def.style === 'flier') {
    const body = new THREE.Mesh(sphereGeo, mainMat);
    body.scale.set(0.55, 0.45, 0.65);
    body.position.y = 0.85;
    const wingL = new THREE.Mesh(boxGeo, accMat);
    wingL.scale.set(0.52, 0.06, 0.28);
    wingL.position.set(-0.42, 0.92, 0);
    const wingR = wingL.clone();
    wingR.position.x = 0.42;
    const e1 = new THREE.Mesh(boxGeo, eyeMat);
    e1.scale.set(0.08, 0.08, 0.06);
    e1.position.set(-0.1, 0.88, 0.31);
    const e2 = e1.clone();
    e2.position.x = 0.1;
    g.add(body, wingL, wingR, e1, e2);
  } else if (def.style === 'charger' || def.id === 'great_boar') {
    const body = new THREE.Mesh(boxGeo, mainMat);
    body.scale.set(0.75, 0.52, 0.95);
    body.position.y = 0.38;
    const horn = new THREE.Mesh(coneGeo, accMat);
    horn.rotation.x = Math.PI / 2;
    horn.scale.set(0.32, 0.45, 0.32);
    horn.position.set(0, 0.48, 0.58);
    const e1 = new THREE.Mesh(boxGeo, eyeMat);
    e1.scale.set(0.1, 0.1, 0.06);
    e1.position.set(-0.2, 0.5, 0.47);
    const e2 = e1.clone();
    e2.position.x = 0.2;
    g.add(body, horn, e1, e2);
  } else if (def.style === 'heavy' || def.style === 'tough_wild') {
    const torso = new THREE.Mesh(boxGeo, mainMat);
    torso.scale.set(0.85, 0.95, 0.72);
    torso.position.y = 0.62;
    const crown = new THREE.Mesh(coneGeo, accMat);
    crown.scale.set(0.7, 0.42, 0.7);
    crown.position.y = 1.24;
    const fistL = new THREE.Mesh(boxGeo, accMat);
    fistL.scale.set(0.28, 0.34, 0.32);
    fistL.position.set(-0.56, 0.55, 0.18);
    const fistR = fistL.clone();
    fistR.position.x = 0.56;
    const e1 = new THREE.Mesh(boxGeo, eyeMat);
    e1.scale.set(0.12, 0.1, 0.08);
    e1.position.set(-0.18, 0.85, 0.36);
    const e2 = e1.clone();
    e2.position.x = 0.18;
    g.add(torso, crown, fistL, fistR, e1, e2);
  } else {
    // Lurker
    const base = new THREE.Mesh(coneGeo, mainMat);
    base.scale.set(0.85, 0.88, 0.85);
    base.position.y = 0.44;
    const top = new THREE.Mesh(sphereGeo, accMat);
    top.scale.set(0.38, 0.38, 0.38);
    top.position.y = 0.88;
    const e1 = new THREE.Mesh(boxGeo, eyeMat);
    e1.scale.set(0.09, 0.09, 0.06);
    e1.position.set(-0.13, 0.48, 0.32);
    const e2 = e1.clone();
    e2.position.x = 0.13;
    g.add(base, top, e1, e2);
  }

  g.scale.setScalar(s);
  return g;
}

export function buildKaiwanMesh(): { root: THREE.Group; ring: THREE.Mesh; chains: THREE.Group } {
  const root = new THREE.Group();
  const robeMat = new THREE.MeshLambertMaterial({ color: 0x6b21a8 });
  const goldMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  const robe = new THREE.Mesh(coneGeo, robeMat);
  robe.scale.set(1.8, 2.8, 1.6);
  robe.position.y = 1.4;

  const torso = new THREE.Mesh(boxGeo, new THREE.MeshLambertMaterial({ color: 0x581c87 }));
  torso.scale.set(1.3, 1.2, 0.9);
  torso.position.y = 2.4;

  const shL = new THREE.Mesh(sphereGeo, goldMat);
  shL.scale.set(0.65, 0.5, 0.65);
  shL.position.set(-0.82, 2.85, 0);
  const shR = shL.clone();
  shR.position.x = 0.82;

  const head = new THREE.Mesh(boxGeo, new THREE.MeshLambertMaterial({ color: 0x3b0764 }));
  head.scale.set(0.7, 0.72, 0.68);
  head.position.y = 3.35;

  const eL = new THREE.Mesh(boxGeo, eyeMat);
  eL.scale.set(0.16, 0.1, 0.08);
  eL.position.set(-0.16, 3.38, 0.35);
  const eR = eL.clone();
  eR.position.x = 0.16;

  // Spiked gold crown
  const crown = new THREE.Mesh(cylGeo, goldMat);
  crown.scale.set(0.78, 0.32, 0.78);
  crown.position.y = 3.85;
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.Mesh(coneGeo, goldMat);
    sp.scale.set(0.18, 0.36, 0.18);
    const a = (i * Math.PI * 2) / 5;
    sp.position.set(Math.cos(a) * 0.3, 4.12, Math.sin(a) * 0.3);
    root.add(sp);
  }

  // Orbiting Saturn ring around Kaiwan
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.75, 0.09, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xfde047 })
  );
  ring.rotation.x = Math.PI * 0.42;
  ring.position.y = 2.1;

  // Chains while dormant
  const chains = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const ch = new THREE.Mesh(cylGeo, new THREE.MeshLambertMaterial({ color: 0x94a3b8 }));
    ch.scale.set(0.12, 3.2, 0.12);
    ch.position.set(Math.cos(a) * 1.4, 1.2, Math.sin(a) * 1.4);
    ch.rotation.z = Math.cos(a) * 0.55;
    ch.rotation.x = -Math.sin(a) * 0.55;
    chains.add(ch);
  }

  root.add(robe, torso, shL, shR, head, eL, eR, crown, ring, chains);
  return { root, ring, chains };
}

export function buildAnimalMesh(def: AnimalDef): THREE.Group {
  const g = new THREE.Group();
  const s = def.scale ?? 0.85;
  const mat = new THREE.MeshLambertMaterial({ color: def.color });
  const acc = new THREE.MeshLambertMaterial({ color: def.accentColor });

  if (def.behavior === 'fly' || def.behavior === 'float') {
    const body = new THREE.Mesh(sphereGeo, mat);
    body.scale.set(0.42, 0.36, 0.48);
    body.position.y = 0.65;
    const wL = new THREE.Mesh(boxGeo, acc);
    wL.scale.set(0.38, 0.05, 0.24);
    wL.position.set(-0.28, 0.68, 0);
    const wR = wL.clone();
    wR.position.x = 0.28;
    g.add(body, wL, wR);
  } else {
    const body = new THREE.Mesh(boxGeo, mat);
    body.scale.set(0.42, 0.32, 0.58);
    body.position.y = 0.24;
    const head = new THREE.Mesh(boxGeo, mat);
    head.scale.set(0.3, 0.28, 0.28);
    head.position.set(0, 0.38, 0.26);
    const ear = new THREE.Mesh(boxGeo, acc);
    ear.scale.set(0.24, 0.16, 0.1);
    ear.position.set(0, 0.54, 0.24);
    const tail = new THREE.Mesh(sphereGeo, acc);
    tail.scale.set(0.18, 0.18, 0.18);
    tail.position.set(0, 0.28, -0.32);
    g.add(body, head, ear, tail);
  }

  g.scale.setScalar(s);
  return g;
}
