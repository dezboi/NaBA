import {
  ABILITIES,
  ABILITY_MAP,
  ALWAYS_ON_GEAR,
  CLOTHES,
  CLOTHES_MAP,
  DELIVERIES,
  DIG_TOOLS,
  EYE_PALETTE,
  FURNITURE_MAP,
  HAIR_PALETTE,
  HOME_FURNITURE,
  PLAIN_CLOTHES_PALETTE,
  POTIONS,
  SKIN_PALETTE,
  UPGRADE_MAP,
  UTILITY_GEAR,
  WEAPON_GEMS,
  WEAPON_MAP,
  WEAPON_UPGRADES,
  WEAPONS
} from '../data/equipment';
import { FOOD_MAP, FOODS, POWERUP_MAP, RESOURCE_MAP, RESOURCES, TREASURES } from '../data/items';
import {
  ClothingSlot,
  Ingredient,
  MorganAppearance,
  PowerUpId,
  RecipeWorldReq,
  SaveGameData
} from '../data/types';
import { sfx } from '../engine/AudioFX';
import { GameEngine } from '../game/GameEngine';
import {
  addToPack,
  awardPotionScroll,
  awardScrapOfPaper,
  canAffordIngredientsAtHome,
  createNewSave,
  exportSaveToFile,
  getAvailableAtHome,
  getCountInPack,
  getItemDisplayName,
  getRecipesUsingMaterial,
  hasVisitedReq,
  removeFromPack,
  saveGameToStorage,
  spendIngredientsAtHome
} from '../game/SaveManager';
import { WORLD_LABELS } from '../world/WorldRenderer';

export class UIManager {
  private engine: GameEngine;
  private modalBackdrop = document.getElementById('modal-backdrop')!;
  private modalCard = document.getElementById('modal-card')!;
  private toastStack = document.getElementById('toast-stack')!;
  private activeModal: string | null = null;
  private activeTab = 'pack';
  private selectedMaterialInfo = '';
  private selectedWeaponToImprove = '';
  private tryOnBackup?: Partial<Record<ClothingSlot, string>>;

  private keysDown = new Set<string>();

  constructor(engine: GameEngine) {
    this.engine = engine;
    this.bindInputs();
    this.refreshHud();
  }

  showToast(msg: string, color = '#f8fafc'): void {
    const el = document.createElement('div');
    el.className = 'toast-item';
    el.style.color = color;
    el.textContent = msg;
    this.toastStack.appendChild(el);
    while (this.toastStack.children.length > 4) {
      this.toastStack.firstElementChild?.remove();
    }
    setTimeout(() => el.remove(), 3100);
  }

  refreshHud(): void {
    const save = this.engine.save;

    // Hearts
    const heartsEl = document.getElementById('hud-hearts')!;
    let hHtml = '';
    for (let i = 1; i <= save.maxHearts; i++) {
      if (save.hearts >= i) {
        hHtml += `<span class="heart-cell">❤️</span>`;
      } else if (save.hearts > i - 1) {
        hHtml += `<span class="heart-cell heart-half">💔</span>`;
      } else {
        hHtml += `<span class="heart-cell heart-empty">🤍</span>`;
      }
    }
    heartsEl.innerHTML = `${hHtml} <span style="font-size:0.74rem;opacity:0.85;margin-left:3px">${save.hearts}/${save.maxHearts}</span>`;

    // Coins & Location
    document.getElementById('coin-count')!.textContent = String(save.coins);
    const wk = this.engine.getActiveWorldKind();
    let locName = WORLD_LABELS[wk];
    if (wk === 'skyscraper' && save.currentLocation === 'world') {
      locName += ` · Fl.${this.engine.worldGen.currentFloor}/40`;
    }
    document.getElementById('hud-location')!.textContent = locName;

    // Active buffs
    const buffsEl = document.getElementById('hud-buffs')!;
    const buffTags: string[] = [];
    for (const [k, rem] of Object.entries(this.engine.activeBuffs)) {
      if (rem && rem > 0) {
        const def = POWERUP_MAP.get(k as PowerUpId);
        buffTags.push(`<span class="buff-tag">${def?.icon ?? '✨'} ${def?.name ?? k} ${Math.ceil(rem)}s</span>`);
      }
    }
    if (this.engine.isRestingOnSeat) {
      buffTags.push(`<span class="buff-tag">🛋️ Resting (${this.engine.restingLabel})</span>`);
    }
    buffsEl.innerHTML = buffTags.join('');

    // Compass dial & yellow facing arrow
    const dial = document.getElementById('compass-dial')!;
    dial.style.transform = `rotate(${this.engine.viewQuarter * 90}deg)`;
    const arrow = document.getElementById('compass-arrow')!;
    // North (-Z) is facingAngle = PI -> 0deg up on screen when viewQuarter = 0
    const screenFacingDeg =
      ((Math.PI - this.engine.facingAngle) * 180) / Math.PI + this.engine.viewQuarter * 90;
    arrow.style.transform = `rotate(${screenFacingDeg}deg)`;

    // Quick buttons
    const tonics = getCountInPack(save, 'root_tonic') + getCountInPack(save, 'petal_tea');
    document.getElementById('tonic-badge')!.textContent = String(tonics);
    document.getElementById('pack-badge')!.textContent = `${save.pack.length}/60`;

    const wDef = WEAPON_MAP.get(save.equippedWeapon);
    document.getElementById('attack-lbl')!.textContent =
      save.equippedAbility === 'iron_fists' ? 'Fists' : (wDef?.name.split(' ')[0] ?? 'Attack');

    // Green contextual button
    const ctxBtn = document.getElementById('btn-context')!;
    const ctx = this.engine.currentContextAction;
    if (ctx) {
      ctxBtn.classList.remove('hidden');
      document.getElementById('context-ico')!.textContent = ctx.icon;
      document.getElementById('context-label')!.textContent = `${ctx.label} [C]`;
    } else {
      ctxBtn.classList.add('hidden');
    }

    // Kaiwan Boss Bar
    const bossWrap = document.getElementById('boss-bar-wrap')!;
    if (this.engine.kaiwan?.awake) {
      bossWrap.classList.remove('hidden');
      const hp = Math.ceil(this.engine.kaiwan.hp);
      document.getElementById('boss-hp-text')!.textContent = `${hp} / ${this.engine.kaiwan.maxHp}`;
      document.getElementById('boss-bar-fill')!.style.width = `${(100 * this.engine.kaiwan.hp) / this.engine.kaiwan.maxHp}%`;
    } else {
      bossWrap.classList.add('hidden');
    }
  }

  updateCompassLive(): void {
    const arrow = document.getElementById('compass-arrow');
    if (!arrow) return;
    const screenFacingDeg =
      ((Math.PI - this.engine.facingAngle) * 180) / Math.PI + this.engine.viewQuarter * 90;
    arrow.style.transform = `rotate(${screenFacingDeg}deg)`;
  }

  // ==================== INPUT BINDINGS (TOUCH + KEYBOARD + MOUSE) ====================

  private bindInputs(): void {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab') e.preventDefault();
      if (e.repeat) return;

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.activeModal) this.closeModal();
        else this.openModal('menu');
        return;
      }
      if (e.code === 'Tab' || e.code === 'KeyI' || e.code === 'KeyB') {
        if (this.activeModal === 'pack') this.closeModal();
        else if (!this.activeModal) this.openModal('pack');
        return;
      }
      if (this.activeModal) return;

      this.keysDown.add(e.code);
      this.syncKeyboardMove();

      if (e.code === 'KeyQ') this.engine.turnView(-1);
      else if (e.code === 'KeyE') this.engine.turnView(1);
      else if (e.code === 'Equal' || e.code === 'NumpadAdd') this.engine.setZoom(this.engine.save.zoom + 0.14);
      else if (e.code === 'Minus' || e.code === 'NumpadSubtract') this.engine.setZoom(this.engine.save.zoom - 0.14);
      else if (e.code === 'Space') this.engine.triggerJump();
      else if (e.code === 'KeyJ') {
        this.engine.holdingAttack = true;
        this.engine.triggerAttackTap();
      } else if (e.code === 'KeyF' || e.code === 'KeyK') {
        this.engine.holdingDig = true;
        this.engine.performDigStrike();
      } else if (e.code === 'KeyC') {
        this.engine.holdingAction = true;
        this.engine.triggerContextAction();
      } else if (e.code === 'KeyH') {
        this.engine.pressRemote();
      } else if (e.code === 'KeyR') {
        this.engine.drinkQuickTonic();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keysDown.delete(e.code);
      this.syncKeyboardMove();
      if (e.code === 'KeyJ') this.engine.holdingAttack = false;
      if (e.code === 'KeyF' || e.code === 'KeyK') this.engine.holdingDig = false;
      if (e.code === 'KeyC') this.engine.holdingAction = false;
    });

    // Mouse attacks/digs & wheel zoom on canvas
    const canvasWrap = document.getElementById('canvas-container')!;
    canvasWrap.addEventListener('contextmenu', (e) => e.preventDefault());
    canvasWrap.addEventListener('mousedown', (e) => {
      if (this.activeModal) return;
      if (e.button === 0) {
        this.engine.holdingAttack = true;
        this.engine.triggerAttackTap();
      } else if (e.button === 2) {
        this.engine.holdingDig = true;
        this.engine.performDigStrike();
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.engine.holdingAttack = false;
      if (e.button === 2) this.engine.holdingDig = false;
    });
    window.addEventListener(
      'wheel',
      (e) => {
        if (this.activeModal) return;
        this.engine.setZoom(this.engine.save.zoom + (e.deltaY < 0 ? 0.1 : -0.1));
      },
      { passive: true }
    );

    // Two-finger pinch zoom
    let pinchStartDist = 0;
    let pinchStartZoom = 1;
    window.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 2 && !this.activeModal) {
          pinchStartDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          pinchStartZoom = this.engine.save.zoom;
        }
      },
      { passive: true }
    );
    window.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length === 2 && pinchStartDist > 10 && !this.activeModal) {
          const cur = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          this.engine.setZoom(pinchStartZoom * (cur / pinchStartDist));
        }
      },
      { passive: true }
    );

    // Left thumb virtual joystick
    const leftZone = document.getElementById('touch-left-zone')!;
    const joyBase = document.getElementById('joystick-base')!;
    const joyKnob = document.getElementById('joystick-knob')!;
    let joyTouchId: number | null = null;
    let joyOrigin = { x: 0, y: 0 };

    leftZone.addEventListener('pointerdown', (e) => {
      if (this.activeModal || e.button === 2) return;
      joyTouchId = e.pointerId;
      leftZone.setPointerCapture(e.pointerId);
      const rect = leftZone.getBoundingClientRect();
      joyOrigin = { x: e.clientX, y: e.clientY };
      joyBase.style.left = `${e.clientX - rect.left}px`;
      joyBase.style.top = `${e.clientY - rect.top}px`;
      joyKnob.style.transform = `translate(0px, 0px)`;
      joyBase.classList.remove('hidden');
    });

    leftZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== joyTouchId) return;
      const dx = e.clientX - joyOrigin.x;
      const dy = e.clientY - joyOrigin.y;
      const maxR = 40;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(maxR, dist);
      const nx = dist > 2 ? dx / dist : 0;
      const ny = dist > 2 ? dy / dist : 0;
      joyKnob.style.transform = `translate(${nx * clamped}px, ${ny * clamped}px)`;
      this.engine.moveInput = { x: (nx * clamped) / maxR, y: (ny * clamped) / maxR };
    });

    const endJoy = (e: PointerEvent) => {
      if (e.pointerId !== joyTouchId) return;
      joyTouchId = null;
      joyBase.classList.add('hidden');
      this.syncKeyboardMove();
    };
    leftZone.addEventListener('pointerup', endJoy);
    leftZone.addEventListener('pointercancel', endJoy);

    // HUD buttons
    this.bindHoldBtn('btn-attack', () => {
      this.engine.holdingAttack = true;
      this.engine.triggerAttackTap();
    }, () => {
      this.engine.holdingAttack = false;
    });

    this.bindHoldBtn('btn-dig', () => {
      this.engine.holdingDig = true;
      this.engine.performDigStrike();
    }, () => {
      this.engine.holdingDig = false;
    });

    this.bindHoldBtn('btn-context', () => {
      this.engine.holdingAction = true;
      this.engine.triggerContextAction();
    }, () => {
      this.engine.holdingAction = false;
    });

    document.getElementById('btn-jump')!.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.triggerJump();
    });
    document.getElementById('btn-turn-left')!.addEventListener('click', () => this.engine.turnView(-1));
    document.getElementById('btn-turn-right')!.addEventListener('click', () => this.engine.turnView(1));
    document.getElementById('btn-remote')!.addEventListener('click', () => this.engine.pressRemote());
    document.getElementById('btn-tonic')!.addEventListener('click', () => this.engine.drinkQuickTonic());
    document.getElementById('btn-pack')!.addEventListener('click', () => {
      if (this.activeModal === 'pack') this.closeModal();
      else this.openModal('pack');
    });
    document.getElementById('btn-menu')!.addEventListener('click', () => {
      if (this.activeModal) this.closeModal();
      else this.openModal('menu');
    });

    // Save on unload / visibility hide
    window.addEventListener('pagehide', () => saveGameToStorage(this.engine.save));

    // File input for Load save
    const fileInput = document.getElementById('file-load-input') as HTMLInputElement;
    fileInput.addEventListener('change', () => {
      const f = fileInput.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result)) as SaveGameData;
          if (parsed && parsed.version === 1 && parsed.keptWorlds) {
            this.engine.save = parsed;
            saveGameToStorage(parsed);
            this.engine.rebuildMorganModel();
            this.engine.loadCurrentLocation();
            this.closeModal();
            this.showToast('Loaded save file!', '#4ade80');
          } else {
            this.showToast('Invalid save file.', '#ef4444');
          }
        } catch {
          this.showToast('Could not read save file.', '#ef4444');
        }
      };
      reader.readAsText(f);
      fileInput.value = '';
    });
  }

  private bindHoldBtn(id: string, onDown: () => void, onUp: () => void): void {
    const el = document.getElementById(id)!;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.classList.add('active-hold');
      onDown();
    });
    const release = () => {
      el.classList.remove('active-hold');
      onUp();
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
  }

  private syncKeyboardMove(): void {
    let x = 0;
    let y = 0;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) x -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) x += 1;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) y -= 1;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) y += 1;
    this.engine.moveInput = { x, y };
  }

  // ==================== MODAL SYSTEM ====================

  openModal(kind: string, payload?: unknown): void {
    this.activeModal = kind;
    this.engine.paused = true;
    this.engine.moveInput = { x: 0, y: 0 };
    this.engine.holdingAttack = false;
    this.engine.holdingDig = false;
    this.engine.holdingAction = false;
    this.modalBackdrop.classList.remove('hidden');

    if (kind === 'clothes_shop' || kind === 'skyscraper_store') {
      this.tryOnBackup = { ...this.engine.save.appearance.equippedClothes };
    }

    this.renderActiveModal(payload);
  }

  closeModal(): void {
    if (this.tryOnBackup) {
      // Revert any unbought tried-on clothes!
      for (const slot of ['hat', 'glasses', 'scarf', 'top', 'bottom', 'shoes'] as ClothingSlot[]) {
        const cid = this.engine.save.appearance.equippedClothes[slot];
        if (cid && !this.engine.save.ownedClothes.includes(cid)) {
          this.engine.save.appearance.equippedClothes[slot] = this.tryOnBackup[slot];
        }
      }
      this.tryOnBackup = undefined;
      this.engine.rebuildMorganModel();
    }
    this.activeModal = null;
    this.engine.paused = false;
    this.modalBackdrop.classList.add('hidden');
    saveGameToStorage(this.engine.save);
    this.refreshHud();
  }

  openConfirmNewWorld(loseWorldName: string, loseBag: boolean, onConfirm: () => void): void {
    this.activeModal = 'confirm_portal';
    this.engine.paused = true;
    this.modalBackdrop.classList.remove('hidden');
    this.modalCard.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">Step into a New World?</h2>
        <button class="close-btn" id="m-close">✕</button>
      </div>
      <div class="modal-body">
        <p class="muted-note">
          Only two worlds are kept at once. Going through this gold ring of stars will leave
          <strong>${loseWorldName}</strong> behind for good.
          ${loseBag ? '<br/><strong style="color:#dc2626">Warning: Your dropped resource bag in that world will be lost for good!</strong>' : ''}
        </p>
        <div class="btn-row">
          <button class="ui-btn amber" id="m-confirm-go">Travel to New World</button>
          <button class="ui-btn subtle" id="m-cancel">Stay Here</button>
        </div>
      </div>
    `;
    document.getElementById('m-close')!.onclick = () => this.closeModal();
    document.getElementById('m-cancel')!.onclick = () => this.closeModal();
    document.getElementById('m-confirm-go')!.onclick = () => {
      this.closeModal();
      onConfirm();
    };
  }

  openWinScreen(): void {
    this.activeModal = 'win_screen';
    this.engine.paused = true;
    this.modalBackdrop.classList.remove('hidden');
    const s = this.engine.save;
    const mins = Math.floor(s.playTimeSec / 60);
    const secs = Math.floor(s.playTimeSec % 60);
    this.modalCard.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">🏆 Kaiwan Is Defeated!</h2>
      </div>
      <div class="modal-body">
        <p class="muted-note">
          Among the rings of Saturn, Kaiwan falls back into silence. Your hearts are full, and every world remains open to explore.
        </p>
        <div class="item-grid">
          <div class="item-card"><div class="item-head">Time played</div><div>${mins}m ${secs}s</div></div>
          <div class="item-card"><div class="item-head">Steps walked</div><div>${Math.round(s.stepsWalked)} tiles</div></div>
          <div class="item-card"><div class="item-head">Monsters beaten</div><div>${s.monstersBeaten}</div></div>
          <div class="item-card"><div class="item-head">Treasures found</div><div>${s.treasuresFoundEver.length} / 64</div></div>
        </div>
        <div class="btn-row">
          <button class="ui-btn green" id="win-keep-playing">Keep Playing</button>
        </div>
      </div>
    `;
    document.getElementById('win-keep-playing')!.onclick = () => this.closeModal();
  }

  private renderActiveModal(payload?: unknown): void {
    switch (this.activeModal) {
      case 'character_creator':
        this.renderCharacterCreator((payload as { fromMirror?: boolean })?.fromMirror ?? false);
        break;
      case 'pack':
        this.renderPackModal();
        break;
      case 'workbench':
        this.renderWorkbenchModal();
        break;
      case 'alchemy':
        this.renderAlchemyModal();
        break;
      case 'storage_chest':
        this.renderStorageModal('storage');
        break;
      case 'pantry':
        this.renderStorageModal('pantry');
        break;
      case 'cook':
        this.renderCookModal();
        break;
      case 'mailbox':
        this.renderMailboxModal();
        break;
      case 'shop':
        this.renderShopModal(payload as { shopKind: string; title: string; propKey: string });
        break;
      case 'clothes_shop':
        this.renderClothesShopModal(payload as { shopKind: string; title: string });
        break;
      case 'wardrobe':
        this.renderWardrobeModal();
        break;
      case 'skyscraper_store':
        this.renderSkyscraperStoreModal();
        break;
      case 'secret_store':
        this.renderSecretStoreModal();
        break;
      case 'ability_teacher':
        this.renderAbilityTeacherModal(payload as { abilityId: string; title: string });
        break;
      case 'elevator':
        this.renderElevatorModal();
        break;
      case 'menu':
        this.renderPauseMenu();
        break;
    }
  }

  // ==================== CHARACTER CREATOR / MIRROR ====================

  private renderCharacterCreator(fromMirror: boolean): void {
    const app = this.engine.save.appearance;
    const hairStyles: MorganAppearance['hairStyle'][] = [
      'short',
      'bob',
      'curly',
      'ponytail',
      'spiky',
      'braids',
      'bun',
      'shaved'
    ];
    const facialStyles: MorganAppearance['facialHair'][] = ['none', 'stubble', 'mustache', 'beard', 'goatee'];

    const swatchHtml = (colors: string[], current: string, attr: string) =>
      colors
        .map(
          (c) =>
            `<button type="button" class="color-swatch ${current === c ? 'selected' : ''}" style="background:${c}" data-sw="${attr}" data-val="${c}"></button>`
        )
        .join('');

    this.modalCard.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">${fromMirror ? 'Mirror — Change How Morgan Looks' : 'Nowhere & Back Again — Choose How Morgan Looks'}</h2>
        ${fromMirror ? '<button class="close-btn" id="cc-close">✕</button>' : ''}
      </div>
      <div class="modal-body">
        <p class="muted-note">You play as Morgan. You can change how you look for free any time at the mirror upstairs at home.</p>

        <div>
          <div class="section-label">Body</div>
          <div class="btn-row">
            <button class="ui-btn ${app.body === 'slim' ? '' : 'subtle'}" data-body="slim">Body A (Slim)</button>
            <button class="ui-btn ${app.body === 'broad' ? '' : 'subtle'}" data-body="broad">Body B (Broad)</button>
          </div>
        </div>

        <div>
          <div class="section-label">Skin</div>
          <div class="swatch-row">${swatchHtml(SKIN_PALETTE, app.skinColor, 'skinColor')}</div>
        </div>

        <div>
          <div class="section-label">Hair style &amp; color</div>
          <div class="btn-row" style="margin-bottom:8px">
            ${hairStyles
              .map(
                (hs) =>
                  `<button class="ui-btn ${app.hairStyle === hs ? '' : 'subtle'}" data-hair="${hs}">${hs[0].toUpperCase() + hs.slice(1)}</button>`
              )
              .join('')}
          </div>
          <div class="swatch-row">${swatchHtml(HAIR_PALETTE, app.hairColor, 'hairColor')}</div>
        </div>

        <div>
          <div class="section-label">Eyes</div>
          <div class="swatch-row">${swatchHtml(EYE_PALETTE, app.eyeColor, 'eyeColor')}</div>
        </div>

        <div>
          <div class="section-label">Facial hair</div>
          <div class="btn-row">
            ${facialStyles
              .map(
                (fs) =>
                  `<button class="ui-btn ${app.facialHair === fs ? '' : 'subtle'}" data-face="${fs}">${fs[0].toUpperCase() + fs.slice(1)}</button>`
              )
              .join('')}
          </div>
        </div>

        <div>
          <div class="section-label">Plain starting clothes (12 colors)</div>
          <div class="swatch-row">${swatchHtml(PLAIN_CLOTHES_PALETTE, app.plainTopColor, 'plainTopColor')}</div>
        </div>

        <div class="btn-row" style="margin-top:6px">
          <button class="ui-btn green" id="cc-done">${fromMirror ? 'Done' : 'Begin Adventure on the Plain'}</button>
        </div>
      </div>
    `;

    this.modalCard.querySelectorAll<HTMLElement>('[data-body]').forEach((b) => {
      b.onclick = () => {
        app.body = b.dataset.body as 'slim' | 'broad';
        this.engine.rebuildMorganModel();
        this.renderCharacterCreator(fromMirror);
      };
    });
    this.modalCard.querySelectorAll<HTMLElement>('[data-hair]').forEach((b) => {
      b.onclick = () => {
        app.hairStyle = b.dataset.hair as MorganAppearance['hairStyle'];
        this.engine.rebuildMorganModel();
        this.renderCharacterCreator(fromMirror);
      };
    });
    this.modalCard.querySelectorAll<HTMLElement>('[data-face]').forEach((b) => {
      b.onclick = () => {
        app.facialHair = b.dataset.face as MorganAppearance['facialHair'];
        this.engine.rebuildMorganModel();
        this.renderCharacterCreator(fromMirror);
      };
    });
    this.modalCard.querySelectorAll<HTMLElement>('[data-sw]').forEach((b) => {
      b.onclick = () => {
        const attr = b.dataset.sw as 'skinColor' | 'hairColor' | 'eyeColor' | 'plainTopColor';
        app[attr] = b.dataset.val!;
        this.engine.rebuildMorganModel();
        this.renderCharacterCreator(fromMirror);
      };
    });

    const closeEl = document.getElementById('cc-close');
    if (closeEl) closeEl.onclick = () => this.closeModal();
    document.getElementById('cc-done')!.onclick = () => this.closeModal();
  }

  // ==================== PACK, MAKE & TREASURE ====================

  private renderPackModal(): void {
    const s = this.engine.save;
    const tabs = [
      { id: 'pack', label: `Pack (${s.pack.length}/60)` },
      { id: 'gear', label: 'Gear & Abilities' },
      { id: 'make', label: 'Make (Recipes)' },
      { id: 'treasure', label: `Treasure (${s.treasuresFoundEver.length}/64)` }
    ];
    if (!tabs.some((t) => t.id === this.activeTab)) this.activeTab = 'pack';

    let bodyHtml = '';

    if (this.activeTab === 'pack') {
      if (this.selectedMaterialInfo) {
        const uses = getRecipesUsingMaterial(this.selectedMaterialInfo);
        bodyHtml += `
          <div class="item-card" style="background:#fef3c7">
            <div class="item-head"><span>Used in recipes: ${getItemDisplayName(this.selectedMaterialInfo)}</span></div>
            <div class="item-desc">${uses.length > 0 ? uses.join(', ') : 'Sold or offered at landmarks.'}</div>
          </div>
        `;
      }

      if (s.hasLitCandle || s.hasStrangeCandle) {
        bodyHtml += `
          <div class="item-card equipped">
            <div class="item-head"><span>🕯️ ${s.hasLitCandle ? 'Lit candle' : 'Strange candle'}</span></div>
            <div class="item-desc">${s.hasLitCandle ? 'Takes you straight to the prison planet of Saturn and never burns down.' : 'Won’t light by itself. Combine with a Shard of Saturn’s ring at your workbench.'}</div>
            ${s.hasLitCandle ? '<div class="btn-row"><button class="ui-btn amber" id="btn-hold-candle">Hold up Lit Candle (Go to Saturn)</button></div>' : ''}
          </div>
        `;
      }

      // Unplaced Home furniture when at Home
      const furnEntries = Object.entries(s.ownedFurniture).filter(([, c]) => c > 0);
      if (furnEntries.length > 0) {
        bodyHtml += `<div class="section-label">Things for Your Home (${s.placedFurniture.length}/24 placed)</div><div class="item-grid">`;
        for (const [fid, cnt] of furnEntries) {
          const fDef = FURNITURE_MAP.get(fid);
          if (!fDef) continue;
          const canPlace = s.currentLocation === 'home' && s.placedFurniture.length < 24;
          bodyHtml += `
            <div class="item-card">
              <div class="item-head"><span>${fDef.name}</span><span>×${cnt}</span></div>
              <div class="item-desc">${fDef.description}</div>
              <div class="btn-row">
                <button class="ui-btn green" data-place-furn="${fid}" ${canPlace ? '' : 'disabled'}>${s.currentLocation === 'home' ? 'Put down' : 'Place at Home'}</button>
              </div>
            </div>
          `;
        }
        bodyHtml += `</div>`;
      }

      bodyHtml += `<div class="section-label">Pack Contents (${s.pack.length} / 60 spaces)</div>`;
      if (s.pack.length === 0) {
        bodyHtml += `<p class="muted-note">Your pack is empty. Dig ground, pick fruit, or open chests!</p>`;
      } else {
        bodyHtml += `<div class="item-grid">`;
        s.pack.forEach((slot, idx) => {
          const rDef = RESOURCE_MAP.get(slot.id);
          const fDef = FOOD_MAP.get(slot.id);
          const pDef = POTIONS.find((p) => p.id === slot.id);
          const icon = rDef?.icon ?? fDef?.icon ?? '🧪';
          const name = rDef?.name ?? fDef?.name ?? pDef?.name ?? slot.id;
          const sub =
            slot.kind === 'food'
              ? `Heals ${fDef?.hearts ?? 1} ♥`
              : slot.kind === 'potion'
              ? pDef?.description ?? ''
              : rDef?.source ?? 'Resource';
          bodyHtml += `
            <div class="item-card" data-mat-tap="${slot.kind === 'resource' ? slot.id : ''}">
              <div class="item-head"><span>${icon} ${name}</span><span>×${slot.count}</span></div>
              <div class="item-desc">${sub}</div>
              <div class="btn-row">
                ${slot.kind === 'food' ? `<button class="ui-btn green" data-eat-idx="${idx}">Eat (+${fDef?.hearts}♥)</button>` : ''}
                ${slot.kind === 'potion' ? `<button class="ui-btn amber" data-drink-id="${slot.id}">Use</button>` : ''}
                ${slot.kind === 'resource' ? `<button class="ui-btn subtle" data-uses-id="${slot.id}">Used in?</button>` : ''}
              </div>
            </div>
          `;
        });
        bodyHtml += `</div>`;
      }
    } else if (this.activeTab === 'gear') {
      // Weapons, Digging Tools, Abilities, Worn Gear & Clothes
      bodyHtml += `<div class="section-label">Weapons (Tap to equip)</div><div class="item-grid">`;
      for (const wid of s.ownedWeapons) {
        const w = WEAPON_MAP.get(wid);
        if (!w) continue;
        const eq = s.equippedWeapon === wid;
        const sock = s.weaponSockets[wid];
        bodyHtml += `
          <div class="item-card ${eq ? 'equipped' : ''}">
            <div class="item-head"><span>⚔️ ${w.name}</span><span>${w.damage} dmg</span></div>
            <div class="item-desc">Reach ${w.reach} · ${w.dps} DPS${sock?.gemId ? ` · 💎 ${getItemDisplayName(sock.gemId)}` : ''}${sock?.upgradeId ? ` · ⚙️ ${getItemDisplayName(sock.upgradeId)}` : ''}</div>
            <button class="ui-btn ${eq ? 'subtle' : ''}" data-eq-weapon="${wid}">${eq ? 'In Hand' : 'Equip'}</button>
          </div>
        `;
      }
      bodyHtml += `</div>`;

      bodyHtml += `<div class="section-label">Digging Tools</div><div class="item-grid">`;
      for (const did of s.ownedDigTools) {
        const d = DIG_TOOLS.find((x) => x.id === did);
        if (!d) continue;
        const eq = s.equippedDigTool === did;
        bodyHtml += `
          <div class="item-card ${eq ? 'equipped' : ''}">
            <div class="item-head"><span>⛏️ ${d.name}</span><span>${d.strikes} strike${d.strikes > 1 ? 's' : ''}</span></div>
            <div class="item-desc">Finds ${Math.round(d.findChance * 100)}%</div>
            <button class="ui-btn ${eq ? 'subtle' : ''}" data-eq-dig="${did}">${eq ? 'In Use' : 'Equip'}</button>
          </div>
        `;
      }
      bodyHtml += `</div>`;

      bodyHtml += `<div class="section-label">Abilities (One active at a time)</div><div class="item-grid">`;
      if (s.learnedAbilities.length === 0) {
        bodyHtml += `<p class="muted-note">Learn abilities from city bookstores, the suburban school, the moon-base hologram table, or a desert ruin scroll.</p>`;
      } else {
        for (const aid of s.learnedAbilities) {
          const ab = ABILITY_MAP.get(aid);
          if (!ab) continue;
          const eq = s.equippedAbility === aid;
          bodyHtml += `
            <div class="item-card ${eq ? 'equipped' : ''}">
              <div class="item-head"><span>📘 ${ab.name}</span></div>
              <div class="item-desc">${ab.description}</div>
              <button class="ui-btn ${eq ? 'subtle' : ''}" data-eq-ab="${aid}">${eq ? 'Active' : 'Use Ability'}</button>
            </div>
          `;
        }
      }
      bodyHtml += `</div>`;

      const wornNames = [
        ...s.ownedUtility.map((id) => getItemDisplayName(id)),
        ...s.ownedGear.map((id) => getItemDisplayName(id))
      ];
      bodyHtml += `
        <div class="section-label">Always-On Gear &amp; Tools (${wornNames.length})</div>
        <p class="muted-note">${wornNames.length > 0 ? wornNames.join(' · ') : 'Craft climbing gear, fishing tools, boots and armour at your Workbench at home.'}</p>
      `;

      if (s.ownedClothes.length > 0) {
        bodyHtml += `<div class="section-label">Owned Clothes</div><div class="btn-row"><button class="ui-btn subtle" id="open-wardrobe-from-pack">Change Outfit (${s.ownedClothes.length} owned)</button></div>`;
      }
    } else if (this.activeTab === 'make') {
      bodyHtml += `<p class="muted-note">Recipes appear once you visit their world (or find scraps/scrolls). Weapons, tools and gear are made at your <strong>Workbench</strong> at home, and potions at your <strong>Alchemy table</strong>.</p>`;
      bodyHtml += this.buildRecipeListHtml(false);
    } else if (this.activeTab === 'treasure') {
      bodyHtml += `<p class="muted-note">Trade treasure for old coins at your Mailbox at home or in most stores. Every treasure you ever find is remembered here.</p><div class="item-grid">`;
      for (const t of TREASURES) {
        const seen = s.treasuresFoundEver.includes(t.id) || (t.id === 'old_coin' && s.coins > 0);
        const held = t.id === 'old_coin' ? s.coins : s.treasuresOwned[t.id] ?? 0;
        bodyHtml += `
          <div class="item-card ${seen ? '' : 'subtle'}" style="${seen ? '' : 'opacity:0.48'}">
            <div class="item-head"><span>${seen ? `${t.icon} ${t.name}` : '❓ Unknown'}</span><span>🪙 ${t.worth}</span></div>
            <div class="item-desc">${t.world.toUpperCase()} · Held: ${held}</div>
          </div>
        `;
      }
      bodyHtml += `</div>`;
    }

    this.modalCard.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">Morgan’s Pack</h2>
        <button class="close-btn" id="m-close">✕</button>
      </div>
      <div class="modal-tabs">
        ${tabs.map((t) => `<button class="tab-btn ${this.activeTab === t.id ? 'active' : ''}" data-tab="${t.id}">${t.label}</button>`).join('')}
      </div>
      <div class="modal-body">${bodyHtml}</div>
    `;

    document.getElementById('m-close')!.onclick = () => this.closeModal();
    this.modalCard.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => {
      b.onclick = () => {
        this.activeTab = b.dataset.tab!;
        this.renderPackModal();
      };
    });

    const candleBtn = document.getElementById('btn-hold-candle');
    if (candleBtn) {
      candleBtn.onclick = () => {
        this.closeModal();
        this.engine.useLitCandle();
      };
    }

    this.modalCard.querySelectorAll<HTMLElement>('[data-place-furn]').forEach((b) => {
      b.onclick = () => {
        const fid = b.dataset.placeFurn!;
        if ((s.ownedFurniture[fid] ?? 0) <= 0 || s.placedFurniture.length >= 24) return;
        const fx = Math.round(this.engine.px + Math.sin(this.engine.facingAngle));
        const fz = Math.round(this.engine.pz + Math.cos(this.engine.facingAngle));
        const floor =
          this.engine.px >= 8 ? 'upstairs' : this.engine.px <= -8 ? 'basement' : Math.abs(fz) > 4 ? 'garden' : 'main';
        s.ownedFurniture[fid]--;
        s.placedFurniture.push({ uid: `pf_${Date.now()}`, defId: fid, x: fx, z: fz, rot: 0, floor });
        this.engine.worldRenderer.renderHomeFurniture(s.placedFurniture);
        this.closeModal();
        this.showToast(`Placed ${getItemDisplayName(fid)}!`, '#4ade80');
      };
    });

    this.modalCard.querySelectorAll<HTMLElement>('[data-eat-idx]').forEach((b) => {
      b.onclick = () => {
        const idx = Number(b.dataset.eatIdx);
        const slot = s.pack[idx];
        const fDef = slot ? FOOD_MAP.get(slot.id) : undefined;
        if (slot && fDef) {
          if (s.hearts >= s.maxHearts) {
            this.showToast('Your hearts are already full!', '#facc15');
            return;
          }
          removeFromPack(s, slot.id, 1);
          this.engine.healPlayer(fDef.hearts);
          sfx.heal();
          this.renderPackModal();
          this.refreshHud();
        }
      };
    });

    this.modalCard.querySelectorAll<HTMLElement>('[data-drink-id]').forEach((b) => {
      b.onclick = () => {
        this.engine.usePotionFromPack(b.dataset.drinkId!);
        this.renderPackModal();
      };
    });

    this.modalCard.querySelectorAll<HTMLElement>('[data-uses-id]').forEach((b) => {
      b.onclick = () => {
        this.selectedMaterialInfo = b.dataset.usesId!;
        this.renderPackModal();
      };
    });

    this.modalCard.querySelectorAll<HTMLElement>('[data-eq-weapon]').forEach((b) => {
      b.onclick = () => {
        s.equippedWeapon = b.dataset.eqWeapon!;
        this.engine.rebuildMorganModel();
        this.renderPackModal();
      };
    });

    this.modalCard.querySelectorAll<HTMLElement>('[data-eq-dig]').forEach((b) => {
      b.onclick = () => {
        s.equippedDigTool = b.dataset.eqDig!;
        this.renderPackModal();
      };
    });

    this.modalCard.querySelectorAll<HTMLElement>('[data-eq-ab]').forEach((b) => {
      b.onclick = () => {
        const aid = b.dataset.eqAb!;
        s.equippedAbility = s.equippedAbility === aid ? undefined : aid;
        this.engine.rebuildMorganModel();
        this.renderPackModal();
      };
    });

    const openWard = document.getElementById('open-wardrobe-from-pack');
    if (openWard) openWard.onclick = () => this.openModal('wardrobe');
  }

  // ==================== WORKBENCH & ALCHEMY TABLE ====================

  private formatIngList(s: SaveGameData, recipe: Ingredient[]): string {
    return recipe
      .map((ing) => {
        const have = getAvailableAtHome(s, ing.id);
        const ok = have >= ing.count;
        return `<span style="color:${ok ? '#15803d' : '#b91c1c'}">${ing.count} ${getItemDisplayName(ing.id)} (${have})</span>`;
      })
      .join(', ');
  }

  private buildRecipeListHtml(atWorkbench: boolean): string {
    const s = this.engine.save;
    let html = '';

    // Lit candle if strange candle owned
    if (s.hasStrangeCandle && !s.hasLitCandle) {
      const rec = [{ id: 'saturn_shard', count: 1 }];
      const can = atWorkbench && canAffordIngredientsAtHome(s, rec);
      html += `
        <div class="section-label">The Candle</div>
        <div class="item-card equipped">
          <div class="item-head"><span>🕯️ Lit candle</span><span>Saturn</span></div>
          <div class="item-desc">1 Strange candle (owned), ${this.formatIngList(s, rec)}</div>
          ${atWorkbench ? `<button class="ui-btn amber" data-craft-candle="1" ${can ? '' : 'disabled'}>Make Lit Candle</button>` : ''}
        </div>
      `;
    }

    // Weapons & Axes
    const knownWeapons = WEAPONS.filter((w) => {
      if (!w.recipe || s.ownedWeapons.includes(w.id)) return false;
      if (w.scrapsNeeded && (s.scrapsByWeapon[w.id] ?? 0) < w.scrapsNeeded) return false;
      return w.world.every((req) => hasVisitedReq(s, req));
    });
    if (knownWeapons.length > 0) {
      html += `<div class="section-label">Weapons &amp; Axes</div><div class="item-grid">`;
      for (const w of knownWeapons) {
        const can = atWorkbench && canAffordIngredientsAtHome(s, w.recipe!);
        html += `
          <div class="item-card">
            <div class="item-head"><span>${w.isAxe ? '🪓' : w.isRanged ? '🔫' : '⚔️'} ${w.name}</span><span>${w.damage} dmg</span></div>
            <div class="item-desc">${w.notes}<br/>${this.formatIngList(s, w.recipe!)}</div>
            ${atWorkbench ? `<button class="ui-btn green" data-craft-weapon="${w.id}" ${can ? '' : 'disabled'}>Make</button>` : ''}
          </div>
        `;
      }
      html += `</div>`;
    }

    // Digging Tools
    const knownDig = DIG_TOOLS.filter(
      (d) => d.recipe && !s.ownedDigTools.includes(d.id) && hasVisitedReq(s, d.world)
    );
    if (knownDig.length > 0) {
      html += `<div class="section-label">Digging Tools</div><div class="item-grid">`;
      for (const d of knownDig) {
        const can = atWorkbench && canAffordIngredientsAtHome(s, d.recipe!);
        html += `
          <div class="item-card">
            <div class="item-head"><span>⛏️ ${d.name}</span><span>${d.strikes} strike</span></div>
            <div class="item-desc">Finds ${Math.round(d.findChance * 100)}%<br/>${this.formatIngList(s, d.recipe!)}</div>
            ${atWorkbench ? `<button class="ui-btn green" data-craft-dig="${d.id}" ${can ? '' : 'disabled'}>Make</button>` : ''}
          </div>
        `;
      }
      html += `</div>`;
    }

    // Climbing & Fishing tools
    const knownUtil = UTILITY_GEAR.filter((u) => !s.ownedUtility.includes(u.id));
    if (knownUtil.length > 0) {
      html += `<div class="section-label">Climbing, Pickaxe &amp; Fishing</div><div class="item-grid">`;
      for (const u of knownUtil) {
        const can = atWorkbench && canAffordIngredientsAtHome(s, u.recipe);
        html += `
          <div class="item-card">
            <div class="item-head"><span>🧰 ${u.name}</span></div>
            <div class="item-desc">${u.description}<br/>${this.formatIngList(s, u.recipe)}</div>
            ${atWorkbench ? `<button class="ui-btn green" data-craft-util="${u.id}" ${can ? '' : 'disabled'}>Make</button>` : ''}
          </div>
        `;
      }
      html += `</div>`;
    }

    // Always-on Gear
    const knownGear = ALWAYS_ON_GEAR.filter(
      (g) => !s.ownedGear.includes(g.id) && hasVisitedReq(s, g.world)
    );
    if (knownGear.length > 0) {
      html += `<div class="section-label">Always-On Worn Gear</div><div class="item-grid">`;
      for (const g of knownGear) {
        const can = atWorkbench && canAffordIngredientsAtHome(s, g.recipe);
        html += `
          <div class="item-card">
            <div class="item-head"><span>🛡️ ${g.name}</span></div>
            <div class="item-desc">${g.description}<br/>${this.formatIngList(s, g.recipe)}</div>
            ${atWorkbench ? `<button class="ui-btn green" data-craft-gear="${g.id}" ${can ? '' : 'disabled'}>Make</button>` : ''}
          </div>
        `;
      }
      html += `</div>`;
    }

    // Weapon Upgrades
    const knownUpg = WEAPON_UPGRADES.filter((u) =>
      u.worlds.every((req) => hasVisitedReq(s, req as RecipeWorldReq))
    );
    if (knownUpg.length > 0) {
      html += `<div class="section-label">Weapon Upgrades</div><div class="item-grid">`;
      for (const u of knownUpg) {
        const can = atWorkbench && canAffordIngredientsAtHome(s, u.recipe);
        const spare = s.ownedUpgrades[u.id] ?? 0;
        html += `
          <div class="item-card">
            <div class="item-head"><span>⚙️ ${u.name}</span><span>Owned: ${spare}</span></div>
            <div class="item-desc">${u.description}<br/>${this.formatIngList(s, u.recipe)}</div>
            ${atWorkbench ? `<button class="ui-btn green" data-craft-upg="${u.id}" ${can ? '' : 'disabled'}>Make</button>` : ''}
          </div>
        `;
      }
      html += `</div>`;
    }

    if (!atWorkbench) {
      // Also list learned potions on Pack -> Make overview
      html += `<div class="section-label">Learned Potions (Mix at Alchemy Table)</div><div class="item-grid">`;
      for (const pid of s.learnedPotions) {
        const p = POTIONS.find((x) => x.id === pid);
        if (!p) continue;
        html += `
          <div class="item-card">
            <div class="item-head"><span>🧪 ${p.name}</span></div>
            <div class="item-desc">${p.description}<br/>${this.formatIngList(s, p.recipe)}</div>
          </div>
        `;
      }
      html += `</div>`;
    }

    return html || `<p class="muted-note">You have crafted every recipe you currently know! Explore more worlds to unlock new recipes.</p>`;
  }

  private renderWorkbenchModal(): void {
    const s = this.engine.save;
    if (this.activeTab !== 'wb_make' && this.activeTab !== 'wb_improve') this.activeTab = 'wb_make';
    if (!this.selectedWeaponToImprove || !s.ownedWeapons.includes(this.selectedWeaponToImprove)) {
      this.selectedWeaponToImprove = s.equippedWeapon;
    }

    let body = '';
    if (this.activeTab === 'wb_make') {
      body = `<p class="muted-note">Uses materials from both your Pack and your Basement Storage Chest.</p>${this.buildRecipeListHtml(true)}`;
    } else {
      const wDef = WEAPON_MAP.get(this.selectedWeaponToImprove)!;
      const sock = s.weaponSockets[wDef.id] ?? {};
      body += `
        <p class="muted-note">Each weapon holds one gem and one upgrade. They are never used up: swap or remove them anytime!</p>
        <div class="section-label">1. Choose Weapon</div>
        <div class="btn-row">
          ${s.ownedWeapons
            .map(
              (wid) =>
                `<button class="ui-btn ${wid === wDef.id ? '' : 'subtle'}" data-sel-w="${wid}">${getItemDisplayName(wid)}</button>`
            )
            .join('')}
        </div>

        <div class="section-label">2. Gem in ${wDef.name}: ${sock.gemId ? getItemDisplayName(sock.gemId) : 'None'}</div>
        <div class="item-grid">
          ${
            sock.gemId
              ? `<div class="item-card equipped"><div class="item-head">Current: ${getItemDisplayName(sock.gemId)}</div><button class="ui-btn subtle" id="remove-gem-btn">Take Out Gem</button></div>`
              : ''
          }
          ${WEAPON_GEMS.map((g) => {
            const avail = getAvailableAtHome(s, g.id);
            return `
              <div class="item-card">
                <div class="item-head"><span>💎 ${g.name}</span><span>Have: ${avail}</span></div>
                <div class="item-desc">${g.effect}</div>
                <button class="ui-btn amber" data-put-gem="${g.id}" ${avail > 0 ? '' : 'disabled'}>Put In</button>
              </div>
            `;
          }).join('')}
        </div>

        <div class="section-label">3. Upgrade in ${wDef.name}: ${sock.upgradeId ? getItemDisplayName(sock.upgradeId) : 'None'}</div>
        <div class="item-grid">
          ${
            sock.upgradeId
              ? `<div class="item-card equipped"><div class="item-head">Current: ${getItemDisplayName(sock.upgradeId)}</div><button class="ui-btn subtle" id="remove-upg-btn">Take Out Upgrade</button></div>`
              : ''
          }
          ${WEAPON_UPGRADES.filter((u) => Boolean(u.forRanged) === Boolean(wDef.isRanged))
            .map((u) => {
              const avail = s.ownedUpgrades[u.id] ?? 0;
              return `
                <div class="item-card">
                  <div class="item-head"><span>⚙️ ${u.name}</span><span>Have: ${avail}</span></div>
                  <div class="item-desc">${u.description}</div>
                  <button class="ui-btn green" data-put-upg="${u.id}" ${avail > 0 ? '' : 'disabled'}>Put In</button>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    }

    this.modalCard.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">🔨 Basement Workbench</h2>
        <button class="close-btn" id="m-close">✕</button>
      </div>
      <div class="modal-tabs">
        <button class="tab-btn ${this.activeTab === 'wb_make' ? 'active' : ''}" data-wbtab="wb_make">Make Gear &amp; Weapons</button>
        <button class="tab-btn ${this.activeTab === 'wb_improve' ? 'active' : ''}" data-wbtab="wb_improve">Improve a Weapon</button>
      </div>
      <div class="modal-body">${body}</div>
    `;

    document.getElementById('m-close')!.onclick = () => this.closeModal();
    this.modalCard.querySelectorAll<HTMLElement>('[data-wbtab]').forEach((b) => {
      b.onclick = () => {
        this.activeTab = b.dataset.wbtab!;
        this.renderWorkbenchModal();
      };
    });

    // Craft handlers
    const craftCandle = this.modalCard.querySelector<HTMLElement>('[data-craft-candle]');
    if (craftCandle) {
      craftCandle.onclick = () => {
        if (spendIngredientsAtHome(s, [{ id: 'saturn_shard', count: 1 }])) {
          s.hasLitCandle = true;
          sfx.chime();
          this.showToast('Crafted the Lit Candle! Hold it up from your pack to travel to Saturn!', '#fde047');
          this.renderWorkbenchModal();
        }
      };
    }

    this.modalCard.querySelectorAll<HTMLElement>('[data-craft-weapon]').forEach((b) => {
      b.onclick = () => {
        const w = WEAPON_MAP.get(b.dataset.craftWeapon!);
        if (w?.recipe && spendIngredientsAtHome(s, w.recipe)) {
          s.ownedWeapons.push(w.id);
          s.equippedWeapon = w.id;
          this.engine.rebuildMorganModel();
          sfx.chime();
          this.showToast(`Made and equipped ${w.name}!`, '#4ade80');
          this.renderWorkbenchModal();
        }
      };
    });

    this.modalCard.querySelectorAll<HTMLElement>('[data-craft-dig]').forEach((b) => {
      b.onclick = () => {
        const d = DIG_TOOLS.find((x) => x.id === b.dataset.craftDig);
        if (d?.recipe && spendIngredientsAtHome(s, d.recipe)) {
          s.ownedDigTools.push(d.id);
          s.equippedDigTool = d.id;
          sfx.chime();
          this.showToast(`Made and equipped ${d.name}!`, '#4ade80');
          this.renderWorkbenchModal();
        }
      };
    });

    this.modalCard.querySelectorAll<HTMLElement>('[data-craft-util]').forEach((b) => {
      b.onclick = () => {
        const u = UTILITY_GEAR.find((x) => x.id === b.dataset.craftUtil);
        if (u && spendIngredientsAtHome(s, u.recipe)) {
          s.ownedUtility.push(u.id);
          sfx.chime();
          this.showToast(`Made ${u.name}!`, '#4ade80');
          this.renderWorkbenchModal();
        }
      };
    });

    this.modalCard.querySelectorAll<HTMLElement>('[data-craft-gear]').forEach((b) => {
      b.onclick = () => {
        const g = ALWAYS_ON_GEAR.find((x) => x.id === b.dataset.craftGear);
        if (g && spendIngredientsAtHome(s, g.recipe)) {
          s.ownedGear.push(g.id);
          sfx.chime();
          this.showToast(`Made ${g.name} (always active)!`, '#4ade80');
          this.renderWorkbenchModal();
        }
      };
    });

    this.modalCard.querySelectorAll<HTMLElement>('[data-craft-upg]').forEach((b) => {
      b.onclick = () => {
        const u = UPGRADE_MAP.get(b.dataset.craftUpg!);
        if (u && spendIngredientsAtHome(s, u.recipe)) {
          s.ownedUpgrades[u.id] = (s.ownedUpgrades[u.id] ?? 0) + 1;
          sfx.chime();
          this.showToast(`Made ${u.name}! Socket it under Improve a Weapon.`, '#4ade80');
          this.renderWorkbenchModal();
        }
      };
    });

    // Improve weapon handlers
    this.modalCard.querySelectorAll<HTMLElement>('[data-sel-w]').forEach((b) => {
      b.onclick = () => {
        this.selectedWeaponToImprove = b.dataset.selW!;
        this.renderWorkbenchModal();
      };
    });

    const remGem = document.getElementById('remove-gem-btn');
    if (remGem) {
      remGem.onclick = () => {
        const sock = s.weaponSockets[this.selectedWeaponToImprove];
        if (sock?.gemId) {
          const added = addToPack(s, sock.gemId, 'resource', 1);
          if (added === 0) s.storageChest[sock.gemId] = (s.storageChest[sock.gemId] ?? 0) + 1;
          sock.gemId = undefined;
          this.engine.rebuildMorganModel();
          this.renderWorkbenchModal();
        }
      };
    }

    this.modalCard.querySelectorAll<HTMLElement>('[data-put-gem]').forEach((b) => {
      b.onclick = () => {
        const gid = b.dataset.putGem!;
        if (!spendIngredientsAtHome(s, [{ id: gid, count: 1 }])) return;
        const sock = (s.weaponSockets[this.selectedWeaponToImprove] =
          s.weaponSockets[this.selectedWeaponToImprove] ?? {});
        if (sock.gemId) {
          const added = addToPack(s, sock.gemId, 'resource', 1);
          if (added === 0) s.storageChest[sock.gemId] = (s.storageChest[sock.gemId] ?? 0) + 1;
        }
        sock.gemId = gid;
        sfx.chime();
        this.engine.rebuildMorganModel();
        this.renderWorkbenchModal();
      };
    });

    const remUpg = document.getElementById('remove-upg-btn');
    if (remUpg) {
      remUpg.onclick = () => {
        const sock = s.weaponSockets[this.selectedWeaponToImprove];
        if (sock?.upgradeId) {
          s.ownedUpgrades[sock.upgradeId] = (s.ownedUpgrades[sock.upgradeId] ?? 0) + 1;
          sock.upgradeId = undefined;
          this.renderWorkbenchModal();
        }
      };
    }

    this.modalCard.querySelectorAll<HTMLElement>('[data-put-upg]').forEach((b) => {
      b.onclick = () => {
        const uid = b.dataset.putUpg!;
        if ((s.ownedUpgrades[uid] ?? 0) <= 0) return;
        s.ownedUpgrades[uid]--;
        const sock = (s.weaponSockets[this.selectedWeaponToImprove] =
          s.weaponSockets[this.selectedWeaponToImprove] ?? {});
        if (sock.upgradeId) {
          s.ownedUpgrades[sock.upgradeId] = (s.ownedUpgrades[sock.upgradeId] ?? 0) + 1;
        }
        sock.upgradeId = uid;
        sfx.chime();
        this.renderWorkbenchModal();
      };
    });
  }

  private renderAlchemyModal(): void {
    const s = this.engine.save;
    const rows = s.learnedPotions
      .map((pid) => POTIONS.find((x) => x.id === pid))
      .filter(Boolean)
      .map((p) => {
        const can = canAffordIngredientsAtHome(s, p!.recipe);
        const have = getCountInPack(s, p!.id) + (s.storageChest[p!.id] ?? 0);
        return `
          <div class="item-card">
            <div class="item-head"><span>🧪 ${p!.name}</span><span>Have: ${have}</span></div>
            <div class="item-desc">${p!.description}<br/>${this.formatIngList(s, p!.recipe)}</div>
            <button class="ui-btn green" data-mix-pot="${p!.id}" ${can ? '' : 'disabled'}>Mix Potion</button>
          </div>
        `;
      })
      .join('');

    this.modalCard.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">⚗️ Basement Alchemy Table</h2>
        <button class="close-btn" id="m-close">✕</button>
      </div>
      <div class="modal-body">
        <p class="muted-note">Mix potions using ingredients from your Pack, Pantry and Storage Chest.</p>
        <div class="item-grid">${rows}</div>
      </div>
    `;
    document.getElementById('m-close')!.onclick = () => this.closeModal();
    this.modalCard.querySelectorAll<HTMLElement>('[data-mix-pot]').forEach((b) => {
      b.onclick = () => {
        const p = POTIONS.find((x) => x.id === b.dataset.mixPot);
        if (p && spendIngredientsAtHome(s, p.recipe)) {
          const added = addToPack(s, p.id, 'potion', 1);
          if (added === 0) s.storageChest[p.id] = (s.storageChest[p.id] ?? 0) + 1;
          sfx.chime();
          this.showToast(`Mixed ${p.name}!`, '#4ade80');
          this.renderAlchemyModal();
        }
      };
    });
  }

  // ==================== STORAGE CHEST & PANTRY & COOKING ====================

  private renderStorageModal(mode: 'storage' | 'pantry'): void {
    const s = this.engine.save;
    const store = mode === 'pantry' ? s.pantry : s.storageChest;
    const allowedKinds = mode === 'pantry' ? ['food'] : ['resource', 'potion'];

    const packItems = s.pack.filter((sl) => allowedKinds.includes(sl.kind));
    const storedEntries = Object.entries(store).filter(([, c]) => c > 0);

    this.modalCard.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">${mode === 'pantry' ? '🥖 Kitchen Pantry' : '📦 Basement Storage Chest'}</h2>
        <button class="close-btn" id="m-close">✕</button>
      </div>
      <div class="modal-body">
        <div class="btn-row">
          <button class="ui-btn amber" id="store-all-btn">Store All Matching from Pack</button>
        </div>
        <div class="section-label">In Your Pack</div>
        <div class="item-grid">
          ${
            packItems.length === 0
              ? '<p class="muted-note">Nothing matching in your pack.</p>'
              : packItems
                  .map(
                    (sl) => `
                <div class="item-card">
                  <div class="item-head"><span>${getItemDisplayName(sl.id)}</span><span>×${sl.count}</span></div>
                  <div class="btn-row">
                    <button class="ui-btn subtle" data-dep-id="${sl.id}" data-dep-cnt="1">Store 1</button>
                    <button class="ui-btn" data-dep-id="${sl.id}" data-dep-cnt="${sl.count}">All</button>
                  </div>
                </div>`
                  )
                  .join('')
          }
        </div>
        <div class="section-label">Stored Here (Unlimited)</div>
        <div class="item-grid">
          ${
            storedEntries.length === 0
              ? '<p class="muted-note">Nothing stored yet.</p>'
              : storedEntries
                  .map(
                    ([id, cnt]) => `
                <div class="item-card">
                  <div class="item-head"><span>${getItemDisplayName(id)}</span><span>×${cnt}</span></div>
                  <div class="btn-row">
                    <button class="ui-btn green" data-wd-id="${id}" data-wd-cnt="1">Take 1</button>
                    <button class="ui-btn subtle" data-wd-id="${id}" data-wd-cnt="${Math.min(99, cnt)}">Take Stack</button>
                  </div>
                </div>`
                  )
                  .join('')
          }
        </div>
      </div>
    `;

    document.getElementById('m-close')!.onclick = () => this.closeModal();
    document.getElementById('store-all-btn')!.onclick = () => {
      for (let i = s.pack.length - 1; i >= 0; i--) {
        const sl = s.pack[i];
        if (allowedKinds.includes(sl.kind)) {
          store[sl.id] = (store[sl.id] ?? 0) + sl.count;
          s.pack.splice(i, 1);
        }
      }
      this.renderStorageModal(mode);
    };

    this.modalCard.querySelectorAll<HTMLElement>('[data-dep-id]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.depId!;
        const cnt = Number(b.dataset.depCnt);
        if (removeFromPack(s, id, cnt)) {
          store[id] = (store[id] ?? 0) + cnt;
          this.renderStorageModal(mode);
        }
      };
    });

    this.modalCard.querySelectorAll<HTMLElement>('[data-wd-id]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.wdId!;
        const cnt = Math.min(store[id] ?? 0, Number(b.dataset.wdCnt));
        const kind: 'food' | 'potion' | 'resource' =
          mode === 'pantry' ? 'food' : POTIONS.some((p) => p.id === id) ? 'potion' : 'resource';
        const added = addToPack(s, id, kind, cnt);
        if (added > 0) {
          store[id] -= added;
          if (store[id] <= 0) delete store[id];
          this.renderStorageModal(mode);
        } else {
          this.showToast('Pack is full (60/60)!', '#f97316');
        }
      };
    });
  }

  private renderCookModal(): void {
    const s = this.engine.save;
    const cookables: { rawId: string; need: number; outId: string }[] = [];

    for (const slot of s.pack) {
      if (slot.kind !== 'food') continue;
      const f = FOOD_MAP.get(slot.id);
      if (!f) continue;
      if (f.cooksInto && slot.count >= 1 && !cookables.some((c) => c.rawId === f.id)) {
        cookables.push({ rawId: f.id, need: 1, outId: f.cooksInto });
      } else if (f.cooksPairInto && getCountInPack(s, f.id) >= 2 && !cookables.some((c) => c.rawId === f.id)) {
        cookables.push({ rawId: f.id, need: 2, outId: f.cooksPairInto });
      }
    }

    this.modalCard.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">🍳 Cook Food</h2>
        <button class="close-btn" id="m-close">✕</button>
      </div>
      <div class="modal-body">
        <p class="muted-note">Cooked food gives back more hearts! Two of the same fruit or vegetable make a skewer.</p>
        <div class="item-grid">
          ${
            cookables.length === 0
              ? '<p class="muted-note">Carry pairs of fruit/vegetables, fish, fresh loaf, hot dog, big sandwich, or moon melon to cook.</p>'
              : cookables
                  .map((c) => {
                    const outF = FOOD_MAP.get(c.outId)!;
                    const have = getCountInPack(s, c.rawId);
                    return `
                  <div class="item-card">
                    <div class="item-head"><span>${outF.icon} ${outF.name}</span><span>${outF.hearts} ♥</span></div>
                    <div class="item-desc">Uses ${c.need} ${getItemDisplayName(c.rawId)} (have ${have})</div>
                    <button class="ui-btn amber" data-cook-raw="${c.rawId}" data-cook-need="${c.need}" data-cook-out="${c.outId}">Cook</button>
                  </div>`;
                  })
                  .join('')
          }
        </div>
      </div>
    `;

    document.getElementById('m-close')!.onclick = () => this.closeModal();
    this.modalCard.querySelectorAll<HTMLElement>('[data-cook-raw]').forEach((b) => {
      b.onclick = () => {
        const raw = b.dataset.cookRaw!;
        const need = Number(b.dataset.cookNeed);
        const out = b.dataset.cookOut!;
        if (removeFromPack(s, raw, need)) {
          addToPack(s, out, 'food', 1);
          sfx.chime();
          this.showToast(`Cooked ${getItemDisplayName(out)}!`, '#fb923c');
          this.renderCookModal();
        }
      };
    });
  }

  // ==================== MAILBOX, DELIVERIES, TREASURE TRADING & SELLING SPARE MATERIALS ====================

  private buildTreasureTradeHtml(): string {
    const s = this.engine.save;
    const entries = Object.entries(s.treasuresOwned).filter(([, c]) => c > 0);
    if (entries.length === 0) return `<p class="muted-note">No untraded treasures in hand right now.</p>`;
    return `<div class="item-grid">${entries
      .map(([tid, cnt]) => {
        const t = TREASURES.find((x) => x.id === tid);
        if (!t) return '';
        return `
          <div class="item-card">
            <div class="item-head"><span>${t.icon} ${t.name}</span><span>×${cnt}</span></div>
            <div class="item-desc">Worth ${t.worth} coins each</div>
            <div class="btn-row">
              <button class="ui-btn amber" data-trade-t="${tid}" data-trade-c="1">Trade 1 (+${t.worth})</button>
              ${cnt > 1 ? `<button class="ui-btn green" data-trade-t="${tid}" data-trade-c="${cnt}">All (+${t.worth * cnt})</button>` : ''}
            </div>
          </div>
        `;
      })
      .join('')}</div>`;
  }

  private bindTreasureTradeButtons(rerender: () => void): void {
    const s = this.engine.save;
    this.modalCard.querySelectorAll<HTMLElement>('[data-trade-t]').forEach((b) => {
      b.onclick = () => {
        const tid = b.dataset.tradeT!;
        const cnt = Math.min(s.treasuresOwned[tid] ?? 0, Number(b.dataset.tradeC));
        const t = TREASURES.find((x) => x.id === tid);
        if (cnt > 0 && t) {
          s.treasuresOwned[tid] -= cnt;
          if (s.treasuresOwned[tid] <= 0) delete s.treasuresOwned[tid];
          s.coins += cnt * t.worth;
          sfx.coin();
          rerender();
        }
      };
    });
  }

  private buildSellSpareMaterialsHtml(includeStorage: boolean): string {
    const s = this.engine.save;
    const rows: string[] = [];
    for (const r of RESOURCES) {
      if (r.unsellable) continue;
      const avail = getCountInPack(s, r.id) + (includeStorage ? s.storageChest[r.id] ?? 0 : 0);
      if (avail <= 0) continue;
      if (r.sellPriceEach) {
        rows.push(`
          <div class="item-card">
            <div class="item-head"><span>${r.icon} ${r.name}</span><span>Have: ${avail}</span></div>
            <div class="item-desc">Sells for ${r.sellPriceEach} coins each</div>
            <div class="btn-row">
              <button class="ui-btn amber" data-sell-mat="${r.id}" data-sell-batches="1" data-sell-unit="1" data-sell-price="${r.sellPriceEach}">Sell 1 (+${r.sellPriceEach})</button>
              ${avail > 1 ? `<button class="ui-btn green" data-sell-mat="${r.id}" data-sell-batches="${avail}" data-sell-unit="1" data-sell-price="${r.sellPriceEach}">All (+${avail * r.sellPriceEach})</button>` : ''}
            </div>
          </div>
        `);
      } else if (avail >= 5) {
        const batches = Math.floor(avail / 5);
        rows.push(`
          <div class="item-card">
            <div class="item-head"><span>${r.icon} ${r.name}</span><span>Have: ${avail}</span></div>
            <div class="item-desc">Sells in fives for 1 coin</div>
            <div class="btn-row">
              <button class="ui-btn amber" data-sell-mat="${r.id}" data-sell-batches="1" data-sell-unit="5" data-sell-price="1">Sell 5 (+1)</button>
              ${batches > 1 ? `<button class="ui-btn green" data-sell-mat="${r.id}" data-sell-batches="${batches}" data-sell-unit="5" data-sell-price="1">Sell ${batches * 5} (+${batches})</button>` : ''}
            </div>
          </div>
        `);
      }
    }
    return rows.length > 0
      ? `<div class="item-grid">${rows.join('')}</div>`
      : `<p class="muted-note">Most materials sell in fives for 1 coin (gems, heart quartz and golden scales sell for 3 coins each).</p>`;
  }

  private bindSellMaterialsButtons(includeStorage: boolean, rerender: () => void): void {
    const s = this.engine.save;
    this.modalCard.querySelectorAll<HTMLElement>('[data-sell-mat]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.sellMat!;
        const batches = Number(b.dataset.sellBatches);
        const unit = Number(b.dataset.sellUnit);
        const price = Number(b.dataset.sellPrice);
        const totalNeed = batches * unit;
        const ok = includeStorage
          ? spendIngredientsAtHome(s, [{ id, count: totalNeed }])
          : removeFromPack(s, id, totalNeed);
        if (ok) {
          s.coins += batches * price;
          sfx.coin();
          rerender();
        }
      };
    });
  }

  private renderMailboxModal(): void {
    const s = this.engine.save;
    if (!['mb_del', 'mb_treasure', 'mb_spare'].includes(this.activeTab)) this.activeTab = 'mb_del';

    let body = '';
    if (this.activeTab === 'mb_del') {
      const avail = DELIVERIES.filter((d) => hasVisitedReq(s, d.worldReq));
      body = `
        <p class="muted-note">Coins: <strong>🪙 ${s.coins}</strong> · Your parcel waits by the front door after you go out and come home again. (${s.pendingDeliveries.length} ordered)</p>
        <div class="item-grid">
          ${avail
            .map(
              (d) => `
            <div class="item-card">
              <div class="item-head"><span>📦 ${d.name} ×${d.count}</span><span>🪙 ${d.cost}</span></div>
              <button class="ui-btn green" data-order-del="${d.id}" ${s.coins >= d.cost ? '' : 'disabled'}>Order</button>
            </div>`
            )
            .join('')}
        </div>
      `;
    } else if (this.activeTab === 'mb_treasure') {
      body = this.buildTreasureTradeHtml();
    } else {
      body = this.buildSellSpareMaterialsHtml(true);
    }

    this.modalCard.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">📬 Home Mailbox (🪙 ${s.coins})</h2>
        <button class="close-btn" id="m-close">✕</button>
      </div>
      <div class="modal-tabs">
        <button class="tab-btn ${this.activeTab === 'mb_del' ? 'active' : ''}" data-mbtab="mb_del">Deliveries</button>
        <button class="tab-btn ${this.activeTab === 'mb_treasure' ? 'active' : ''}" data-mbtab="mb_treasure">Trade Treasure</button>
        <button class="tab-btn ${this.activeTab === 'mb_spare' ? 'active' : ''}" data-mbtab="mb_spare">Sell Spare Materials</button>
      </div>
      <div class="modal-body">${body}</div>
    `;

    document.getElementById('m-close')!.onclick = () => this.closeModal();
    this.modalCard.querySelectorAll<HTMLElement>('[data-mbtab]').forEach((b) => {
      b.onclick = () => {
        this.activeTab = b.dataset.mbtab!;
        this.renderMailboxModal();
      };
    });
    this.modalCard.querySelectorAll<HTMLElement>('[data-order-del]').forEach((b) => {
      b.onclick = () => {
        const d = DELIVERIES.find((x) => x.id === b.dataset.orderDel);
        if (d && s.coins >= d.cost) {
          s.coins -= d.cost;
          s.pendingDeliveries.push({ itemId: d.itemId, itemKind: d.itemKind, count: d.count });
          sfx.coin();
          this.showToast(`Ordered ${d.count} ${d.name}! Visit a world and return home for delivery.`, '#4ade80');
          this.renderMailboxModal();
        }
      };
    });
    this.bindTreasureTradeButtons(() => this.renderMailboxModal());
    this.bindSellMaterialsButtons(true, () => this.renderMailboxModal());
  }

  // ==================== STORES, CLOTHES, WARDROBE, ELEVATOR & SECRET STORE ====================

  private renderShopModal(info: { shopKind: string; title: string; propKey: string }): void {
    const s = this.engine.save;
    const diff = this.engine.getActiveDiff();
    const scrapsBought = diff.usedProps[`scrap_${info.propKey}`] ?? 0;

    type Offer = { kind: 'food' | 'resource' | 'ability' | 'scrap' | 'scroll'; id: string; count: number; cost: number; maxScrap?: number };
    const offers: Offer[] = [];

    switch (info.shopKind) {
      case 'books':
        for (const ab of ABILITIES.filter((a) => a.source === 'city_book')) {
          offers.push({ kind: 'ability', id: ab.id, count: 1, cost: ab.price });
        }
        offers.push({ kind: 'scrap', id: 'scrap', count: 1, cost: 10, maxScrap: 1 });
        break;
      case 'newsstand':
        for (const ab of ABILITIES.filter((a) => a.source === 'city_book').slice(0, 2)) {
          offers.push({ kind: 'ability', id: ab.id, count: 1, cost: ab.price });
        }
        offers.push({ kind: 'scrap', id: 'scrap', count: 1, cost: 10, maxScrap: 1 });
        break;
      case 'tools':
        offers.push(
          { kind: 'resource', id: 'wood', count: 5, cost: 2 },
          { kind: 'resource', id: 'flint', count: 5, cost: 2 },
          { kind: 'resource', id: 'copper_nugget', count: 4, cost: 4 },
          { kind: 'resource', id: 'nuts_and_bolts', count: 4, cost: 4 },
          { kind: 'resource', id: 'city_steel', count: 4, cost: 6 },
          { kind: 'scrap', id: 'scrap', count: 1, cost: 10, maxScrap: 1 }
        );
        break;
      case 'pizza':
        offers.push({ kind: 'food', id: 'slice_of_pizza', count: 1, cost: 2 });
        break;
      case 'hot_dog_cart':
        offers.push({ kind: 'food', id: 'hot_dog', count: 1, cost: 2 }, { kind: 'food', id: 'soft_pretzel', count: 1, cost: 1 });
        break;
      case 'bakery':
        offers.push({ kind: 'food', id: 'croissant', count: 1, cost: 1 }, { kind: 'food', id: 'fresh_loaf', count: 1, cost: 2 });
        break;
      case 'cafe':
        offers.push(
          { kind: 'food', id: 'croissant', count: 1, cost: 1 },
          { kind: 'food', id: 'big_sandwich', count: 1, cost: 3 },
          { kind: 'food', id: 'cup_of_cocoa', count: 1, cost: 1 }
        );
        break;
      case 'candy':
        offers.push({ kind: 'food', id: 'swirly_lollipop', count: 2, cost: 1 }, { kind: 'food', id: 'bag_of_gumdrops', count: 1, cost: 1 });
        break;
      case 'ice_cream':
      case 'ice_cream_cart':
        offers.push(
          { kind: 'food', id: 'ice_cream_cone', count: 1, cost: 1 },
          { kind: 'food', id: 'swirly_lollipop', count: 2, cost: 1 },
          ...(info.shopKind === 'ice_cream' ? [{ kind: 'food' as const, id: 'ice_cream_sundae', count: 1, cost: 3 }] : [])
        );
        break;
      case 'diner':
        offers.push(
          { kind: 'food', id: 'cheeseburger', count: 1, cost: 3 },
          { kind: 'food', id: 'stack_of_pancakes', count: 1, cost: 2 },
          { kind: 'food', id: 'milkshake', count: 1, cost: 1 }
        );
        break;
      case 'corner_shop':
      case 'grocer':
        offers.push(
          { kind: 'food', id: 'apple', count: 2, cost: 1 },
          { kind: 'food', id: 'tomatoes', count: 2, cost: 1 },
          { kind: 'food', id: 'carrots', count: 2, cost: 1 },
          ...(info.shopKind === 'corner_shop' ? [{ kind: 'scrap' as const, id: 'scrap', count: 1, cost: 10, maxScrap: 1 }] : [])
        );
        break;
      case 'fire_station':
        offers.push({ kind: 'scrap', id: 'scrap', count: 1, cost: 10, maxScrap: 2 });
        break;
      case 'vending':
        offers.push(
          { kind: 'food', id: 'candy_bar', count: 1, cost: 1 },
          { kind: 'food', id: 'bag_of_chips', count: 1, cost: 1 },
          { kind: 'food', id: 'can_of_soda', count: 1, cost: 1 },
          { kind: 'food', id: 'salted_peanuts', count: 1, cost: 1 },
          { kind: 'food', id: 'cupcake', count: 1, cost: 2 }
        );
        break;
      case 'moonbase_food':
        offers.push(
          { kind: 'food', id: 'tube_of_soup', count: 1, cost: 1 },
          { kind: 'food', id: 'astronaut_ice_cream', count: 1, cost: 1 },
          { kind: 'food', id: 'pouch_of_fizz', count: 2, cost: 1 },
          { kind: 'food', id: 'moon_cheese', count: 1, cost: 2 },
          { kind: 'food', id: 'cup_of_star_noodles', count: 1, cost: 2 }
        );
        break;
      case 'trader':
        offers.push(
          { kind: 'food', id: 'fresh_loaf', count: 1, cost: 2 },
          { kind: 'food', id: 'wheel_of_cheese', count: 1, cost: 2 },
          { kind: 'food', id: 'hearty_stew', count: 1, cost: 4 },
          { kind: 'scrap', id: 'scrap', count: 1, cost: 10, maxScrap: 1 },
          { kind: 'scroll', id: 'scroll', count: 1, cost: 20, maxScrap: 1 }
        );
        break;
      default:
        offers.push({ kind: 'food', id: 'croissant', count: 1, cost: 1 });
        break;
    }

    this.modalCard.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">🏪 ${info.title} (🪙 ${s.coins})</h2>
        <button class="close-btn" id="m-close">✕</button>
      </div>
      <div class="modal-body">
        <div class="section-label">For Sale</div>
        <div class="item-grid">
          ${offers
            .map((o, idx) => {
              const ownedAb = o.kind === 'ability' && s.learnedAbilities.includes(o.id);
              const soldOut = (o.kind === 'scrap' || o.kind === 'scroll') && scrapsBought >= (o.maxScrap ?? 1);
              const title =
                o.kind === 'ability'
                  ? `📘 ${ABILITY_MAP.get(o.id)?.name}`
                  : o.kind === 'scrap'
                  ? '📜 Scrap of paper'
                  : o.kind === 'scroll'
                  ? '📜 Potion scroll'
                  : `${getItemDisplayName(o.id)} ×${o.count}`;
              const desc =
                o.kind === 'ability'
                  ? ABILITY_MAP.get(o.id)?.description ?? ''
                  : o.kind === 'food'
                  ? `Heals ${FOOD_MAP.get(o.id)?.hearts ?? 1} ♥`
                  : '';
              return `
                <div class="item-card">
                  <div class="item-head"><span>${title}</span><span>🪙 ${o.cost}</span></div>
                  <div class="item-desc">${desc}</div>
                  <button class="ui-btn green" data-buy-idx="${idx}" ${ownedAb || soldOut || s.coins < o.cost ? 'disabled' : ''}>
                    ${ownedAb ? 'Learned' : soldOut ? 'Sold Out' : 'Buy'}
                  </button>
                </div>
              `;
            })
            .join('')}
        </div>
        <div class="section-label">Trade Treasure for Coins</div>
        ${this.buildTreasureTradeHtml()}
      </div>
    `;

    document.getElementById('m-close')!.onclick = () => this.closeModal();
    this.modalCard.querySelectorAll<HTMLElement>('[data-buy-idx]').forEach((b) => {
      b.onclick = () => {
        const o = offers[Number(b.dataset.buyIdx)];
        if (!o || s.coins < o.cost) return;
        s.coins -= o.cost;
        sfx.coin();
        if (o.kind === 'food' || o.kind === 'resource') {
          addToPack(s, o.id, o.kind, o.count);
          this.showToast(`Bought ${o.count} ${getItemDisplayName(o.id)}!`, '#4ade80');
        } else if (o.kind === 'ability') {
          s.learnedAbilities.push(o.id);
          if (!s.equippedAbility) s.equippedAbility = o.id;
          this.showToast(`Learned ${ABILITY_MAP.get(o.id)?.name}!`, '#38bdf8');
        } else if (o.kind === 'scrap') {
          diff.usedProps[`scrap_${info.propKey}`] = scrapsBought + 1;
          const msg = awardScrapOfPaper(s, this.engine.getActiveWorldKind());
          if (msg) this.showToast(msg, '#38bdf8');
        } else if (o.kind === 'scroll') {
          diff.usedProps[`scrap_${info.propKey}`] = scrapsBought + 1;
          this.showToast(awardPotionScroll(s), '#c084fc');
        }
        this.renderShopModal(info);
      };
    });
    this.bindTreasureTradeButtons(() => this.renderShopModal(info));
  }

  private renderClothesShopModal(info: { shopKind: string; title: string }): void {
    const s = this.engine.save;
    const items = CLOTHES.filter((c) => {
      if (info.shopKind === 'space_suit') return Boolean(c.spaceSuit);
      if (c.spaceSuit) return false;
      if (info.shopKind === 'hats') return c.slot === 'hat' || c.slot === 'glasses' || c.slot === 'scarf';
      if (info.shopKind === 'shoes') return c.slot === 'shoes' || c.slot === 'bottom' || c.slot === 'top';
      return true;
    });

    this.modalCard.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">👗 ${info.title} (🪙 ${s.coins})</h2>
        <button class="close-btn" id="m-close">✕</button>
      </div>
      <div class="modal-body">
        <p class="muted-note">Try on as many things together as you like for free! Anything you bought can also be returned here for all your coins back.</p>
        <div class="item-grid">
          ${items
            .map((c) => {
              const owned = s.ownedClothes.includes(c.id);
              const wearing = s.appearance.equippedClothes[c.slot] === c.id;
              return `
                <div class="item-card ${wearing ? 'equipped' : ''}">
                  <div class="item-head"><span>${c.name}</span><span>🪙 ${c.cost}</span></div>
                  <div class="item-desc">Slot: ${c.slot}</div>
                  <div class="btn-row">
                    <button class="ui-btn subtle" data-try-cloth="${c.id}">${wearing ? 'Take Off' : 'Try On'}</button>
                    ${
                      owned
                        ? `<button class="ui-btn amber" data-refund-cloth="${c.id}">Return (+${c.cost})</button>`
                        : `<button class="ui-btn green" data-buy-cloth="${c.id}" ${s.coins >= c.cost ? '' : 'disabled'}>Buy</button>`
                    }
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
        <div class="section-label">Trade Treasure</div>
        ${this.buildTreasureTradeHtml()}
      </div>
    `;

    document.getElementById('m-close')!.onclick = () => this.closeModal();
    this.bindClothingButtons(items, () => this.renderClothesShopModal(info));
    this.bindTreasureTradeButtons(() => this.renderClothesShopModal(info));
  }

  private bindClothingButtons(items: typeof CLOTHES, rerender: () => void): void {
    const s = this.engine.save;
    this.modalCard.querySelectorAll<HTMLElement>('[data-try-cloth]').forEach((b) => {
      b.onclick = () => {
        const c = CLOTHES_MAP.get(b.dataset.tryCloth!);
        if (!c) return;
        if (s.appearance.equippedClothes[c.slot] === c.id) {
          delete s.appearance.equippedClothes[c.slot];
        } else {
          s.appearance.equippedClothes[c.slot] = c.id;
        }
        this.engine.rebuildMorganModel();
        rerender();
      };
    });

    this.modalCard.querySelectorAll<HTMLElement>('[data-buy-cloth]').forEach((b) => {
      b.onclick = () => {
        const c = CLOTHES_MAP.get(b.dataset.buyCloth!);
        if (!c || s.coins < c.cost) return;
        s.coins -= c.cost;
        s.ownedClothes.push(c.id);
        s.appearance.equippedClothes[c.slot] = c.id;
        if (this.tryOnBackup) this.tryOnBackup[c.slot] = c.id;
        sfx.coin();
        this.engine.rebuildMorganModel();
        rerender();
      };
    });

    this.modalCard.querySelectorAll<HTMLElement>('[data-refund-cloth]').forEach((b) => {
      b.onclick = () => {
        const c = CLOTHES_MAP.get(b.dataset.refundCloth!);
        if (!c) return;
        const idx = s.ownedClothes.indexOf(c.id);
        if (idx >= 0) {
          s.ownedClothes.splice(idx, 1);
          s.coins += c.cost;
          if (s.appearance.equippedClothes[c.slot] === c.id) delete s.appearance.equippedClothes[c.slot];
          if (this.tryOnBackup && this.tryOnBackup[c.slot] === c.id) delete this.tryOnBackup[c.slot];
          sfx.coin();
          this.engine.rebuildMorganModel();
          rerender();
        }
      };
    });
  }

  private renderWardrobeModal(): void {
    const s = this.engine.save;
    const owned = CLOTHES.filter((c) => s.ownedClothes.includes(c.id));
    this.modalCard.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">🚪 Wardrobe</h2>
        <button class="close-btn" id="m-close">✕</button>
      </div>
      <div class="modal-body">
        <div class="btn-row"><button class="ui-btn subtle" id="strip-plain-btn">Wear Plain Starting Outfit</button></div>
        <div class="item-grid">
          ${
            owned.length === 0
              ? '<p class="muted-note">Buy clothes in the city, suburbs, skyscraper, or moon-base racks!</p>'
              : owned
                  .map((c) => {
                    const wearing = s.appearance.equippedClothes[c.slot] === c.id;
                    return `
                    <div class="item-card ${wearing ? 'equipped' : ''}">
                      <div class="item-head"><span>${c.name}</span><span>${c.slot}</span></div>
                      <button class="ui-btn ${wearing ? 'subtle' : 'green'}" data-wear-id="${c.id}">${wearing ? 'Take Off' : 'Wear'}</button>
                    </div>`;
                  })
                  .join('')
          }
        </div>
      </div>
    `;
    document.getElementById('m-close')!.onclick = () => this.closeModal();
    document.getElementById('strip-plain-btn')!.onclick = () => {
      s.appearance.equippedClothes = {};
      this.engine.rebuildMorganModel();
      this.renderWardrobeModal();
    };
    this.modalCard.querySelectorAll<HTMLElement>('[data-wear-id]').forEach((b) => {
      b.onclick = () => {
        const c = CLOTHES_MAP.get(b.dataset.wearId!);
        if (!c) return;
        if (s.appearance.equippedClothes[c.slot] === c.id) delete s.appearance.equippedClothes[c.slot];
        else s.appearance.equippedClothes[c.slot] = c.id;
        this.engine.rebuildMorganModel();
        this.renderWardrobeModal();
      };
    });
  }

  private renderSkyscraperStoreModal(): void {
    const s = this.engine.save;
    const regularClothes = CLOTHES.filter((c) => !c.spaceSuit);
    this.modalCard.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">🏢 Skyscraper Boutique &amp; Home Store (🪙 ${s.coins})</h2>
        <button class="close-btn" id="m-close">✕</button>
      </div>
      <div class="modal-body">
        <div class="section-label">Things for Your Home</div>
        <div class="item-grid">
          ${HOME_FURNITURE.map(
            (f) => `
            <div class="item-card">
              <div class="item-head"><span>${f.name}</span><span>🪙 ${f.cost}</span></div>
              <div class="item-desc">${f.description} (Owned: ${s.ownedFurniture[f.id] ?? 0})</div>
              <button class="ui-btn green" data-buy-furn="${f.id}" ${s.coins >= f.cost ? '' : 'disabled'}>Buy</button>
            </div>`
          ).join('')}
        </div>
        <div class="section-label">Clothes (Try on free, or return for full refund)</div>
        <div class="item-grid">
          ${regularClothes
            .map((c) => {
              const owned = s.ownedClothes.includes(c.id);
              const wearing = s.appearance.equippedClothes[c.slot] === c.id;
              return `
                <div class="item-card ${wearing ? 'equipped' : ''}">
                  <div class="item-head"><span>${c.name}</span><span>🪙 ${c.cost}</span></div>
                  <div class="btn-row">
                    <button class="ui-btn subtle" data-try-cloth="${c.id}">${wearing ? 'Off' : 'Try'}</button>
                    ${
                      owned
                        ? `<button class="ui-btn amber" data-refund-cloth="${c.id}">Return</button>`
                        : `<button class="ui-btn green" data-buy-cloth="${c.id}" ${s.coins >= c.cost ? '' : 'disabled'}>Buy</button>`
                    }
                  </div>
                </div>`;
            })
            .join('')}
        </div>
        <div class="section-label">Trade Treasure</div>
        ${this.buildTreasureTradeHtml()}
      </div>
    `;

    document.getElementById('m-close')!.onclick = () => this.closeModal();
    this.modalCard.querySelectorAll<HTMLElement>('[data-buy-furn]').forEach((b) => {
      b.onclick = () => {
        const f = FURNITURE_MAP.get(b.dataset.buyFurn!);
        if (f && s.coins >= f.cost) {
          s.coins -= f.cost;
          s.ownedFurniture[f.id] = (s.ownedFurniture[f.id] ?? 0) + 1;
          sfx.coin();
          this.showToast(`Bought ${f.name}! Place it from your Pack when at Home.`, '#4ade80');
          this.renderSkyscraperStoreModal();
        }
      };
    });
    this.bindClothingButtons(regularClothes, () => this.renderSkyscraperStoreModal());
    this.bindTreasureTradeButtons(() => this.renderSkyscraperStoreModal());
  }

  private renderSecretStoreModal(): void {
    const s = this.engine.save;
    const otherGems = [
      'ice_crystal',
      'turquoise',
      'fire_gem',
      'ruby',
      'cats_eye_marble',
      'earthlight_opal',
      'sunset_topaz',
      'starstone',
      'void_gem'
    ];

    this.modalCard.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">🕯️ The Secret Store (🪙 ${s.coins})</h2>
        <button class="close-btn" id="m-close">✕</button>
      </div>
      <div class="modal-body">
        <p class="muted-note">Above the 40th floor, a quiet keeper tends rare curiosities.</p>
        <div class="item-grid">
          <div class="item-card ${s.hasStrangeCandle ? 'equipped' : ''}">
            <div class="item-head"><span>🕯️ Strange candle</span><span>🪙 500</span></div>
            <div class="item-desc">Won’t light by itself; owning it unlocks the Lit Candle recipe at your workbench.</div>
            <button class="ui-btn amber" id="buy-strange-candle" ${s.hasStrangeCandle || s.coins < 500 ? 'disabled' : ''}>${s.hasStrangeCandle ? 'Owned' : 'Buy (500)'}</button>
          </div>
          <div class="item-card">
            <div class="item-head"><span>❤️ Heart potion</span><span>🪙 80</span></div>
            <div class="item-desc">One more heart for good, up to ten in all (${s.maxHearts}/10).</div>
            <button class="ui-btn green" id="buy-secret-heart" ${s.maxHearts >= 10 || s.coins < 80 ? 'disabled' : ''}>Buy (80)</button>
          </div>
          ${otherGems
            .map(
              (gid) => `
            <div class="item-card">
              <div class="item-head"><span>💎 ${getItemDisplayName(gid)}</span><span>🪙 25</span></div>
              <button class="ui-btn green" data-buy-gem="${gid}" ${s.coins >= 25 ? '' : 'disabled'}>Buy (25)</button>
            </div>`
            )
            .join('')}
        </div>
        <div class="section-label">Trade Treasure</div>
        ${this.buildTreasureTradeHtml()}
        <div class="section-label">Sell Spare Materials</div>
        ${this.buildSellSpareMaterialsHtml(false)}
      </div>
    `;

    document.getElementById('m-close')!.onclick = () => this.closeModal();
    document.getElementById('buy-strange-candle')!.onclick = () => {
      if (!s.hasStrangeCandle && s.coins >= 500) {
        s.coins -= 500;
        s.hasStrangeCandle = true;
        sfx.chime();
        this.showToast('Bought the Strange candle! The Lit candle recipe is now unlocked at your Workbench.', '#fde047');
        this.renderSecretStoreModal();
      }
    };
    document.getElementById('buy-secret-heart')!.onclick = () => {
      if (s.maxHearts < 10 && s.coins >= 80) {
        s.coins -= 80;
        addToPack(s, 'heart_potion', 'potion', 1);
        sfx.chime();
        this.showToast('Bought a Heart potion!', '#ef4444');
        this.renderSecretStoreModal();
      }
    };
    this.modalCard.querySelectorAll<HTMLElement>('[data-buy-gem]').forEach((b) => {
      b.onclick = () => {
        const gid = b.dataset.buyGem!;
        if (s.coins >= 25) {
          s.coins -= 25;
          addToPack(s, gid, 'resource', 1);
          sfx.coin();
          this.renderSecretStoreModal();
        }
      };
    });
    this.bindTreasureTradeButtons(() => this.renderSecretStoreModal());
    this.bindSellMaterialsButtons(false, () => this.renderSecretStoreModal());
  }

  private renderAbilityTeacherModal(info: { abilityId: string; title: string }): void {
    const s = this.engine.save;
    const ab = ABILITY_MAP.get(info.abilityId)!;
    const known = s.learnedAbilities.includes(ab.id);
    this.modalCard.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">🎓 ${info.title} (🪙 ${s.coins})</h2>
        <button class="close-btn" id="m-close">✕</button>
      </div>
      <div class="modal-body">
        <div class="item-card">
          <div class="item-head"><span>📘 ${ab.name}</span><span>🪙 ${ab.price}</span></div>
          <div class="item-desc">${ab.description}</div>
          <button class="ui-btn green" id="learn-ab-btn" ${known || s.coins < ab.price ? 'disabled' : ''}>${known ? 'Already Learned' : `Learn (${ab.price} coins)`}</button>
        </div>
      </div>
    `;
    document.getElementById('m-close')!.onclick = () => this.closeModal();
    document.getElementById('learn-ab-btn')!.onclick = () => {
      if (!known && s.coins >= ab.price) {
        s.coins -= ab.price;
        s.learnedAbilities.push(ab.id);
        s.equippedAbility = ab.id;
        sfx.chime();
        this.showToast(`Learned and equipped ${ab.name}!`, '#4ade80');
        this.renderAbilityTeacherModal(info);
      }
    };
  }

  private renderElevatorModal(): void {
    const cur = this.engine.worldGen.currentFloor;
    let btns = '';
    for (let f = 1; f <= 40; f++) {
      btns += `<button class="ui-btn ${f === cur ? 'amber' : 'subtle'}" data-go-floor="${f}">${f}</button>`;
    }
    this.modalCard.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">🛗 Skyscraper Elevator — Select Floor (1–40)</h2>
        <button class="close-btn" id="m-close">✕</button>
      </div>
      <div class="modal-body">
        <p class="muted-note">Floor 1 is the Lobby. Floor 40 is the Roof Garden &amp; Library.</p>
        <div class="elevator-grid">${btns}</div>
      </div>
    `;
    document.getElementById('m-close')!.onclick = () => this.closeModal();
    this.modalCard.querySelectorAll<HTMLElement>('[data-go-floor]').forEach((b) => {
      b.onclick = () => {
        const f = Number(b.dataset.goFloor);
        this.closeModal();
        this.engine.changeSkyscraperFloor(f);
      };
    });
  }

  // ==================== PAUSE / SAVE / EXPORT / LOAD MENU ====================

  private renderPauseMenu(): void {
    const s = this.engine.save;
    const mins = Math.floor(s.playTimeSec / 60);
    this.modalCard.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">⏸️ Paused — Nowhere &amp; Back Again</h2>
        <button class="close-btn" id="m-close">✕</button>
      </div>
      <div class="modal-body">
        <p class="muted-note">Auto-saves every 5 seconds in this browser. Play time: ${mins}m · Monsters beaten: ${s.monstersBeaten} · Kaiwan beaten: ${s.kaiwanBeatenCount}</p>
        <div class="btn-row">
          <button class="ui-btn green" id="menu-resume">Resume</button>
          <button class="ui-btn" id="menu-save-now">Save Now</button>
          <button class="ui-btn amber" id="menu-export">Export Save</button>
          <button class="ui-btn subtle" id="menu-load">Load Save</button>
          <button class="ui-btn subtle" id="menu-mute">${sfx.muted ? '🔇 Sound Off' : '🔊 Sound On'}</button>
          <button class="ui-btn subtle" id="menu-new-game">Start New Game</button>
        </div>
        <div class="section-label">Controls</div>
        <div class="item-desc" style="line-height:1.6">
          <strong>Walk:</strong> Left thumb / W A S D / Arrows · <strong>Turn View 90°:</strong> ⟲ ⟳ / Q &amp; E · <strong>Zoom:</strong> Pinch / Wheel / + -<br/>
          <strong>Jump:</strong> ↑ / Space · <strong>Attack (hold):</strong> ⚔️ / J / Left Click · <strong>Dig (hold):</strong> ⛏️ / F, K / Right Click<br/>
          <strong>Use / Pick / Climb / Chop / Fish:</strong> Green button / C · <strong>Home Remote:</strong> 📡 / H · <strong>Root Tonic:</strong> 🧪 / R · <strong>Pack:</strong> 🎒 / Tab, I, B
        </div>
      </div>
    `;

    document.getElementById('m-close')!.onclick = () => this.closeModal();
    document.getElementById('menu-resume')!.onclick = () => this.closeModal();
    document.getElementById('menu-save-now')!.onclick = () => {
      saveGameToStorage(s);
      this.showToast('Game saved!', '#4ade80');
    };
    document.getElementById('menu-export')!.onclick = () => exportSaveToFile(s);
    document.getElementById('menu-load')!.onclick = () => {
      (document.getElementById('file-load-input') as HTMLInputElement).click();
    };
    document.getElementById('menu-mute')!.onclick = () => {
      sfx.muted = !sfx.muted;
      this.renderPauseMenu();
    };
    document.getElementById('menu-new-game')!.onclick = () => {
      if (window.confirm('Start a brand-new game? (Export your current save first if you want to keep it!)')) {
        const fresh = createNewSave();
        this.engine.save = fresh;
        saveGameToStorage(fresh);
        this.engine.rebuildMorganModel();
        this.engine.loadCurrentLocation();
        this.openModal('character_creator', { fromMirror: false });
      }
    };
  }
}
