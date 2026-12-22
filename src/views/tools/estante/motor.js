// Motor 3D da estante — porte de app/ShelfEngine.ts da estante "complete-shelf"
// (mintdotgg/mint-playground, MIT), sem o acervo de modelos .obj da Stripe.
// Fundo, parede, chão e madeira vêm do tema do Hub (ver aplicarTema).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  bookFootprintsOverlap, browseMotionPose, browsePhaseDuration, createMotionLayout, focusedBookPose, presentedBookPose, shelvedBookPose,
} from './movimento.js';
import { capasDoLivro } from './capa.js';

const shelfTop = 0.34;
const browseCamera = new THREE.Vector3(0, 1.42, 6.65);
const browseTarget = new THREE.Vector3(0, 1.28, 0.15);
const pageColor = new THREE.Color('#e9dfca');
const clamp = THREE.MathUtils.clamp;
const focusInDuration = 0.46;
const focusOutDuration = 0.34;
const desktopDetailWidthRatio = 0.41;
const compactDetailWidthRatio = 0.48;
const desktopDetailMaxWidth = 620;
const compactDetailMaxWidth = 570;
const desktopFocusX = -0.58;
const desktopFocusZ = 1.66;
const desktopFocusScale = 1.08;
const mobileFocusZ = 1.4;
const mobileFocusScale = 0.92;
const inspectionIdleLift = 0.014;
const inspectionIdlePitch = THREE.MathUtils.degToRad(0.28);
const inspectionIdleYaw = THREE.MathUtils.degToRad(0.48);
const inspectionIdleRoll = THREE.MathUtils.degToRad(0.22);

const damp = (current, target, lambda, delta) => THREE.MathUtils.damp(current, target, lambda, delta);

function easeOutCubic(value) {
  const t = 1 - clamp(value, 0, 1);
  return 1 - t * t * t;
}

function toTexture(canvas, renderer, anisotropy = 8) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(anisotropy, renderer.capabilities.getMaxAnisotropy());
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}

export class MotorEstante {
  constructor(canvas, books, callbacks, cores) {
    this.canvas = canvas;
    this.booksData = books;
    this.callbacks = callbacks;
    this.cores = cores;
    this.scene = new THREE.Scene();
    this.shelfGroup = new THREE.Group();
    this.shelfFurniture = new THREE.Group();
    this.runtimeBooks = [];
    this.pickTargets = [];
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(10, 10);
    this.animationFrame = 0;
    this.mode = 'browse';
    this.selectedIndex = null;
    this.activeIndex = 0;
    this.presentedIndex = 0;
    this.pendingFocusIndex = null;
    this.browseMotionPhase = 'idle';
    this.browseMotionProgress = 0;
    this.motionBookIndex = null;
    this.motionLayout = createMotionLayout([]);
    this.scrollIndex = 0;
    this.targetScrollIndex = 0;
    this.focusProgress = 0;
    this.lastInputTime = 0;
    this.pointerDown = false;
    this.pointerId = null;
    this.pointerStartX = 0;
    this.pointerLastX = 0;
    this.pointerTravel = 0;
    this.focusCameraPosition = new THREE.Vector3();
    this.focusCameraTarget = new THREE.Vector3();
    this.responsiveBrowseCamera = browseCamera.clone();
    this.lastTimestamp = 0;
    this.isDisposed = false;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.03;
    this.renderer.setClearColor(0x000000, 0); // sem fundo próprio: aparece a cor do tema por trás
    this.renderer.shadowMap.enabled = window.innerWidth > 760;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.camera = new THREE.PerspectiveCamera(27, 1, 0.08, 80);
    this.camera.position.copy(browseCamera);
    this.camera.lookAt(browseTarget);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enabled = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.enableZoom = true;
    this.controls.minDistance = 2.7;
    this.controls.maxDistance = 7.2;
    this.controls.minPolarAngle = Math.PI * 0.22;
    this.controls.maxPolarAngle = Math.PI * 0.78;

    this.resizeObserver = new ResizeObserver(this.handleResize);
    this.setupScene();
    this.createBooks();
    this.bindEvents();
    this.resizeObserver.observe(canvas);
    this.handleResize();
    void this.preparar().catch(()=>this.callbacks.onError());
  }

  /** Compila os shaders (em paralelo, sem travar a tela) e sobe as texturas aos poucos; só então mostra a estante. */
  async preparar() {
    try {
      await this.renderer.compileAsync(this.scene, this.camera);
    } catch {
      // sem compilação antecipada: o primeiro quadro compila
    }
    const proximoQuadro = () => new Promise((resolve) => requestAnimationFrame(resolve));
    for (let i = 0; i < this.runtimeBooks.length && !this.isDisposed; i += 3) {
      this.runtimeBooks.slice(i, i + 3).forEach((livro) => {
        [livro.textures[0], livro.textures[2], livro.textures[3]].forEach((t) => this.renderer.initTexture(t));
      });
      await proximoQuadro();
    }
    if (this.isDisposed) return;
    // primeiro quadro ainda atrás da tela de carregamento (compila as sombras e sobe a geometria)
    this.renderer.render(this.scene, this.camera);
    
    this.callbacks.onReady();
    this.animate();
  }

  setupScene() {
    this.scene.background = null;

    this.scene.add(new THREE.HemisphereLight('#fff8ea', '#6e5848', 2.4));

    const key = new THREE.DirectionalLight('#fff6e7', 4.6);
    key.position.set(-4.2, 7.4, 5.5);
    key.castShadow = true;
    const sombra = window.innerWidth < 700 ? 512 : 1024;
    key.shadow.mapSize.set(sombra, sombra);
    key.shadow.camera.left = -8;
    key.shadow.camera.right = 8;
    key.shadow.camera.top = 6;
    key.shadow.camera.bottom = -2;
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 22;
    key.shadow.bias = -0.0005;
    this.scene.add(key);

    const rim = new THREE.DirectionalLight('#c8d5e5', 2.1);
    rim.position.set(5, 3, -4);
    this.scene.add(rim);

    const warmBounce = new THREE.PointLight('#d79b72', 1.2, 10, 2);
    warmBounce.position.set(-3, 0.4, 3.2);
    this.scene.add(warmBounce);

    this.wallMaterial = new THREE.ShadowMaterial({ opacity: 0.14 }); // parede invisível: só a sombra dos livros
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(34, 18), this.wallMaterial);
    wall.position.set(0, 5, -3.2);
    wall.receiveShadow = true;
    this.scene.add(wall);

    this.groundMaterial = new THREE.ShadowMaterial({ opacity: 0.2 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(36, 18), this.groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.24;
    ground.receiveShadow = true;
    ground.visible = false; // sem chão: o fundo é a cor do tema
    this.scene.add(ground);

    this.scene.add(this.shelfGroup);
    this.shelfGroup.add(this.shelfFurniture);
  }

  createBooks() {
    let cursor = 0;
    const gap = 0.045;

    this.booksData.forEach((book, index) => {
      cursor += book.thickness * 0.5;
      const runtime = this.createBook(book, index, cursor);
      this.runtimeBooks.push(runtime);
      this.shelfGroup.add(runtime.slot);
      cursor += book.thickness * 0.5 + gap;
    });

    this.motionLayout = createMotionLayout(this.runtimeBooks.map((book) => ({ width: book.width, thickness: book.data.thickness })));
    this.runtimeBooks.forEach((book, index) => {
      this.commitBookPose(book, index === 0 ? presentedBookPose(this.motionLayout) : shelvedBookPose(this.motionLayout), false);
    });

    const shelfWidth = cursor + 8;
    this.shelfMaterial = new THREE.MeshStandardMaterial({ color: this.cores.prateleira, roughness: 0.62, metalness: 0.03 });
    const shelf = new THREE.Mesh(new RoundedBoxGeometry(shelfWidth, 0.22, 1.72, 4, 0.045), this.shelfMaterial);
    shelf.name = 'prateleiraContinua';
    shelf.position.set(cursor * 0.5, shelfTop - 0.14, 0);
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    this.shelfFurniture.add(shelf);

    this.shelfEdgeMaterial = new THREE.MeshPhysicalMaterial({ color: this.cores.prateleiraBorda, roughness: 0.46, clearcoat: 0.14, clearcoatRoughness: 0.5 });
    const shelfEdge = new THREE.Mesh(new RoundedBoxGeometry(shelfWidth, 0.12, 0.16, 3, 0.025), this.shelfEdgeMaterial);
    shelfEdge.position.set(cursor * 0.5, shelfTop - 0.08, 0.85);
    shelfEdge.castShadow = true;
    this.shelfFurniture.add(shelfEdge);
  }

  createBook(book, index, x) {
    const width = 1.31 + ((index % 5) - 2) * 0.018;
    const depth = book.thickness;
    const slot = new THREE.Group();
    slot.name = `livro:${book.id}`;
    slot.position.set(x, shelfTop + book.height * 0.5, 0.04);

    const content = new THREE.Group();
    slot.add(content);
    const pose = shelvedBookPose(this.motionLayout);
    content.position.set(pose.x, 0, pose.z);
    content.rotation.y = pose.yaw;
    content.scale.setScalar(pose.scale);

    const inspectionIdle = new THREE.Group();
    content.add(inspectionIdle);

    const physical = new THREE.Group();
    inspectionIdle.add(physical);

    const boardMaterial = new THREE.MeshPhysicalMaterial({
      color: book.cover,
      roughness: 0.78,
      metalness: 0,
      sheen: 0.36,
      sheenColor: new THREE.Color(book.ink),
      sheenRoughness: 0.82,
      clearcoat: book.motif === 'gather' ? 0.12 : 0.03,
      clearcoatRoughness: 0.7,
    });
    const paperMaterial = new THREE.MeshStandardMaterial({ color: pageColor, roughness: 0.88, metalness: 0 });

    const pageBlock = new THREE.Mesh(
      new RoundedBoxGeometry(width - 0.075, book.height - 0.105, Math.max(0.08, depth - 0.052), 3, 0.018),
      paperMaterial,
    );
    pageBlock.castShadow = true;
    pageBlock.receiveShadow = true;
    physical.add(pageBlock);

    const boardGeometry = new RoundedBoxGeometry(width, book.height, 0.034, 4, 0.025);
    const frontBoard = new THREE.Mesh(boardGeometry, boardMaterial);
    frontBoard.position.z = depth * 0.5;
    frontBoard.castShadow = true;
    frontBoard.receiveShadow = true;
    physical.add(frontBoard);

    const backBoard = new THREE.Mesh(boardGeometry, boardMaterial);
    backBoard.position.z = -depth * 0.5;
    backBoard.castShadow = true;
    backBoard.receiveShadow = true;
    physical.add(backBoard);

    const spine = new THREE.Mesh(new RoundedBoxGeometry(0.055, book.height - 0.01, depth + 0.012, 3, 0.018), boardMaterial);
    spine.position.x = -width * 0.5 + 0.022;
    spine.castShadow = true;
    physical.add(spine);

    const headbandMaterial = new THREE.MeshPhysicalMaterial({ color: book.accent, roughness: 0.62, metalness: 0.2 });
    const headbandGeometry = new THREE.CylinderGeometry(0.017, 0.017, width - 0.1, 10);
    headbandGeometry.rotateZ(Math.PI / 2);
    const headbandTop = new THREE.Mesh(headbandGeometry, headbandMaterial);
    headbandTop.position.set(0, book.height * 0.5 - 0.045, 0);
    physical.add(headbandTop);
    const headbandBottom = headbandTop.clone();
    headbandBottom.position.y = -book.height * 0.5 + 0.045;
    physical.add(headbandBottom);

    const capas = capasDoLivro(book);
    const frontTexture = toTexture(capas.frente, this.renderer);
    const titleTexture = toTexture(capas.titulo, this.renderer);
    const spineTexture = toTexture(capas.lombada, this.renderer, 4);
    const backTexture = toTexture(capas.verso, this.renderer);
    const textures = [frontTexture, titleTexture, spineTexture, backTexture];

    const frontSurface = new THREE.Mesh(
      new THREE.PlaneGeometry(width - 0.065, book.height - 0.065),
      new THREE.MeshPhysicalMaterial({
        map: frontTexture,
        roughness: 0.66,
        metalness: 0.02,
        clearcoat: book.motif === 'gather' ? 0.18 : 0.05,
        clearcoatRoughness: 0.48,
      }),
    );
    frontSurface.position.z = depth * 0.5 + 0.019;
    physical.add(frontSurface);

    const titleDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(width - 0.065, book.height - 0.065),
      new THREE.MeshBasicMaterial({ map: titleTexture, transparent: true, alphaTest: 0.02, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    );
    titleDecal.position.z = depth * 0.5 + 0.026;
    titleDecal.visible = false;
    inspectionIdle.add(titleDecal);

    const backSurface = new THREE.Mesh(
      new THREE.PlaneGeometry(width - 0.065, book.height - 0.065),
      new THREE.MeshStandardMaterial({ map: backTexture, roughness: 0.72 }),
    );
    backSurface.position.z = -depth * 0.5 - 0.019;
    backSurface.rotation.y = Math.PI;
    physical.add(backSurface);

    const spineSurface = new THREE.Mesh(
      new THREE.PlaneGeometry(depth - 0.02, book.height - 0.04),
      new THREE.MeshPhysicalMaterial({ map: spineTexture, roughness: 0.68, metalness: 0.015 }),
    );
    spineSurface.rotation.y = -Math.PI / 2;
    spineSurface.position.x = -width * 0.5 - 0.019;
    physical.add(spineSurface);

    const pickProxy = new THREE.Mesh(
      new THREE.BoxGeometry(width, book.height, depth + 0.07),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    pickProxy.userData.bookIndex = index;
    inspectionIdle.add(pickProxy);
    this.pickTargets.push(pickProxy);

    return { data: book, index, slot, content, inspectionIdle, physical, frontSurface, titleDecal, pickProxy, x, width, pose, hover: 0, targetHover: 0, idleAmount: 0, textures };
  }

  /** Troca as cores do cenário quando o tema do Hub muda. */
  aplicarTema(cores) {
    this.cores = cores;
    this.shelfMaterial.color.set(cores.prateleira);
    this.shelfEdgeMaterial.color.set(cores.prateleiraBorda);
  }

  bindEvents() {
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerCancel);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('blur', this.handleWindowBlur);
  }

  handleWheel = (event) => {
    if (this.mode !== 'browse') return;
    event.preventDefault();
    this.pendingFocusIndex = null;
    const dominant = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    this.targetScrollIndex = clamp(this.targetScrollIndex + dominant * 0.0024, 0, this.runtimeBooks.length - 1);
    this.lastInputTime = performance.now();
  };

  handlePointerDown = (event) => {
    if (this.mode !== 'browse') return;
    this.pointerDown = true;
    this.pointerId = event.pointerId;
    this.pointerStartX = event.clientX;
    this.pointerLastX = event.clientX;
    this.pointerTravel = 0;
    this.canvas.setPointerCapture(event.pointerId);
  };

  handlePointerMove = (event) => {
    this.updatePointer(event);
    if (this.mode !== 'browse') return;

    if (this.pointerDown && event.pointerId === this.pointerId) {
      this.pendingFocusIndex = null;
      const delta = event.clientX - this.pointerLastX;
      this.pointerLastX = event.clientX;
      this.pointerTravel += Math.abs(delta);
      this.targetScrollIndex = clamp(this.targetScrollIndex - delta / Math.max(105, this.canvas.clientWidth * 0.11), 0, this.runtimeBooks.length - 1);
      this.lastInputTime = performance.now();
      this.canvas.classList.add('is-dragging');
      return;
    }

    this.updateHover();
  };

  handlePointerUp = (event) => {
    if (event.pointerId !== this.pointerId) return;
    const wasClick = this.pointerTravel < 7 && Math.abs(event.clientX - this.pointerStartX) < 7;
    this.pointerDown = false;
    this.pointerId = null;
    this.canvas.classList.remove('is-dragging');
    if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
    if (this.mode === 'browse' && wasClick) {
      this.updatePointer(event);
      const hit = this.raycastBook();
      if (hit !== null) this.focusBook(hit);
    }
  };

  handlePointerCancel = (event) => {
    if (event.pointerId !== this.pointerId) return;
    this.pointerDown = false;
    this.pointerId = null;
    this.canvas.classList.remove('is-dragging');
  };

  handlePointerLeave = () => {
    if (this.pointerDown) return;
    this.runtimeBooks.forEach((book) => {
      book.targetHover = 0;
    });
    this.canvas.style.cursor = 'grab';
  };

  handleWindowBlur = () => {
    this.pointerDown = false;
    this.pointerId = null;
    this.canvas.classList.remove('is-dragging');
  };

  handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      this.returnToShelf();
      return;
    }
    if ((event.key === 'r' || event.key === 'R') && this.mode === 'inspect') {
      this.resetFocusView();
      return;
    }
    if (this.mode !== 'browse') return;

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.browseBy(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.browseBy(-1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      this.browseTo(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      this.browseTo(this.runtimeBooks.length - 1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.focusBook(this.activeIndex);
    }
  };

  updatePointer(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  raycastBook() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster.intersectObjects(this.pickTargets, false)[0];
    return typeof hit?.object.userData.bookIndex === 'number' ? hit.object.userData.bookIndex : null;
  }

  updateHover() {
    const hit = this.raycastBook();
    this.runtimeBooks.forEach((book) => {
      book.targetHover = book.index === hit ? 1 : 0;
    });
    this.canvas.style.cursor = hit === null ? 'grab' : 'pointer';
  }

  xAtIndex(index) {
    const lower = Math.floor(index);
    const upper = Math.min(this.runtimeBooks.length - 1, Math.ceil(index));
    return THREE.MathUtils.lerp(this.runtimeBooks[lower]?.x ?? 0, this.runtimeBooks[upper]?.x ?? 0, index - lower);
  }

  footprintFor(book, pose = book.pose) {
    return {
      id: book.data.id,
      x: book.x + pose.x,
      z: book.slot.position.z + pose.z,
      yaw: pose.yaw,
      scale: pose.scale,
      width: book.width,
      thickness: book.data.thickness,
    };
  }

  collisionFor(book, pose) {
    const proposed = this.footprintFor(book, pose);
    return this.runtimeBooks.find((other) => other !== book && bookFootprintsOverlap(proposed, this.footprintFor(other), this.motionLayout.collisionMargin)) ?? null;
  }

  commitBookPose(book, pose, guardCollision = true) {
    if (guardCollision && this.collisionFor(book, pose)) return false;
    book.pose = { ...pose };
    book.content.position.x = pose.x;
    book.content.position.z = pose.z;
    book.content.rotation.y = pose.yaw;
    book.content.scale.setScalar(pose.scale);
    return true;
  }

  beginFocus(index) {
    if (this.mode !== 'browse' || this.browseMotionPhase !== 'idle' || this.presentedIndex !== index) return;
    this.pendingFocusIndex = null;
    this.selectedIndex = index;
    this.focusProgress = 0;
    this.mode = 'focusing';
    this.runtimeBooks.forEach((book) => {
      book.targetHover = 0;
    });
    this.callbacks.onMode(this.mode, index);
  }

  updateBrowseMotion(delta) {
    if (this.browseMotionPhase === 'idle') {
      if (this.presentedIndex === this.activeIndex) {
        if (this.pendingFocusIndex === this.activeIndex) this.beginFocus(this.activeIndex);
        return;
      }
      this.motionBookIndex = this.presentedIndex;
      this.browseMotionPhase = this.motionBookIndex === null ? 'extract-next' : 'retreat-current';
      if (this.motionBookIndex === null) this.motionBookIndex = this.activeIndex;
      this.browseMotionProgress = 0;
    }

    const phase = this.browseMotionPhase;
    const motionIndex = this.motionBookIndex;
    if (motionIndex === null) return;
    const duration = this.reducedMotion ? Math.max(0.055, browsePhaseDuration[phase] * 0.45) : browsePhaseDuration[phase];
    const nextProgress = clamp(this.browseMotionProgress + delta / duration, 0, 1);
    if (!this.commitBookPose(this.runtimeBooks[motionIndex], browseMotionPose(phase, nextProgress, this.motionLayout))) return;

    this.browseMotionProgress = nextProgress;
    if (nextProgress < 1) return;

    this.browseMotionProgress = 0;
    switch (phase) {
      case 'retreat-current':
        this.browseMotionPhase = 'turn-current';
        break;
      case 'turn-current':
        this.browseMotionPhase = 'shelve-current';
        break;
      case 'shelve-current':
        this.presentedIndex = null;
        this.motionBookIndex = this.activeIndex;
        this.browseMotionPhase = 'extract-next';
        break;
      case 'extract-next':
        this.browseMotionPhase = 'turn-next';
        break;
      case 'turn-next':
        this.browseMotionPhase = 'settle-next';
        break;
      default:
        this.presentedIndex = motionIndex;
        this.motionBookIndex = null;
        this.browseMotionPhase = 'idle';
        if (this.pendingFocusIndex === this.presentedIndex) this.beginFocus(this.presentedIndex);
        break;
    }
  }

  animate = () => {
    if (this.isDisposed) return;
    this.animationFrame = requestAnimationFrame(this.animate);
    if (document.hidden || document.querySelector("dialog[open]")) return;
    const timestamp = performance.now();
    if (timestamp-this.lastTimestamp < 30) return;
    const elapsed = timestamp / 1000;
    const delta = clamp((timestamp - this.lastTimestamp) / 1000 || 1 / 60, 0, 0.05);
    this.lastTimestamp = timestamp;

    this.updateState(delta, timestamp);
    this.updateBooks(delta, elapsed);

    if (this.controls.enabled) this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  updateState(delta, timestamp) {
    if (this.mode === 'browse') {
      if (!this.pointerDown && timestamp - this.lastInputTime > 150) {
        this.targetScrollIndex = damp(this.targetScrollIndex, Math.round(this.targetScrollIndex), this.reducedMotion ? 18 : 8.5, delta);
      }
      this.scrollIndex = damp(this.scrollIndex, this.targetScrollIndex, this.reducedMotion ? 20 : 10, delta);
      this.focusProgress = damp(this.focusProgress, 0, 10, delta);
      this.camera.position.lerp(this.responsiveBrowseCamera, 1 - Math.exp(-(this.reducedMotion ? 18 : 7) * delta));
      this.camera.lookAt(browseTarget);
    } else if (this.mode === 'focusing') {
      this.focusProgress = clamp(this.focusProgress + delta / (this.reducedMotion ? 0.08 : focusInDuration), 0, 1);
      this.updateFocusCamera(delta);
      if (this.focusProgress >= 1) {
        this.mode = 'inspect';
        this.controls.enabled = true;
        this.controls.target.copy(this.focusCameraTarget);
        this.callbacks.onMode(this.mode, this.selectedIndex);
      }
    } else if (this.mode === 'returning') {
      this.controls.enabled = false;
      this.focusProgress = clamp(this.focusProgress - delta / (this.reducedMotion ? 0.08 : focusOutDuration), 0, 1);
      this.applyFocusViewOffset(easeOutCubic(this.focusProgress));
      this.camera.position.lerp(this.responsiveBrowseCamera, 1 - Math.exp(-(this.reducedMotion ? 24 : 14) * delta));
      this.camera.lookAt(browseTarget);
      if (this.focusProgress <= 0) {
        if (this.selectedIndex !== null) {
          this.commitBookPose(this.runtimeBooks[this.selectedIndex], presentedBookPose(this.motionLayout));
          this.presentedIndex = this.selectedIndex;
        }
        this.selectedIndex = null;
        this.mode = 'browse';
        this.callbacks.onMode(this.mode, null);
        this.canvas.focus({ preventScroll: true });
      }
    }

    const nextActive = clamp(Math.round(this.scrollIndex), 0, this.runtimeBooks.length - 1);
    if (nextActive !== this.activeIndex) {
      this.activeIndex = nextActive;
      this.callbacks.onActiveIndex(this.activeIndex);
    }
    this.shelfGroup.position.x = -this.xAtIndex(this.scrollIndex);
    if (this.mode === 'browse') this.updateBrowseMotion(delta);
  }

  updateBooks(delta, elapsed) {
    const motionFocus = this.mode === 'returning' ? this.focusProgress : easeOutCubic(this.focusProgress);
    const isolated = this.selectedIndex !== null && motionFocus > 0.72;
    this.shelfFurniture.visible = !isolated;
    const estreito = window.innerWidth < 760;
    const focusX = estreito ? 0 : desktopFocusX;
    const focusZ = estreito ? mobileFocusZ : desktopFocusZ;
    const focusScale = estreito ? mobileFocusScale : desktopFocusScale;

    if (this.selectedIndex !== null) {
      this.commitBookPose(this.runtimeBooks[this.selectedIndex], focusedBookPose(motionFocus, this.motionLayout, focusX, focusZ, focusScale));
    }

    this.runtimeBooks.forEach((book) => {
      book.hover = damp(book.hover, book.targetHover, 12, delta);

      const isSelected = book.index === this.selectedIndex;
      book.content.visible = !isolated || isSelected;
      book.content.position.y = isSelected ? motionFocus * 0.04 : 0;

      const idleTarget = isSelected && this.mode === 'inspect' && !this.reducedMotion ? 1 : 0;
      book.idleAmount = damp(book.idleAmount, idleTarget, 5, delta);
      const idleStrength = isSelected ? book.idleAmount : 0;
      const idlePhase = elapsed * 0.78 + book.index * 0.37;
      book.inspectionIdle.position.y = Math.sin(idlePhase) * inspectionIdleLift * idleStrength;
      book.inspectionIdle.rotation.set(
        Math.sin(idlePhase * 0.73 + 0.8) * inspectionIdlePitch * idleStrength,
        Math.sin(idlePhase * 0.61) * inspectionIdleYaw * idleStrength,
        Math.sin(idlePhase * 0.89 + 1.7) * inspectionIdleRoll * idleStrength,
      );
    });
  }

  updateFocusCamera(delta) {
    if (this.selectedIndex === null) return;
    const worldPosition = new THREE.Vector3();
    this.runtimeBooks[this.selectedIndex].content.getWorldPosition(worldPosition);
    this.frameFocusedBook(worldPosition, easeOutCubic(this.focusProgress));
    this.camera.position.lerp(this.focusCameraPosition, 1 - Math.exp(-(this.reducedMotion ? 28 : 13) * delta));
    this.camera.lookAt(this.focusCameraTarget);
  }

  applyFocusViewOffset(progress) {
    const width = Math.max(1, this.canvas.clientWidth);
    const height = Math.max(1, this.canvas.clientHeight);
    const isMobile = width < 760;
    const detailWidth = width <= 1020 ? Math.min(compactDetailMaxWidth, width * compactDetailWidthRatio) : Math.min(desktopDetailMaxWidth, width * desktopDetailWidthRatio);
    const focusDistance = isMobile ? 5.8 : 5.4;
    const verticalHalfSpan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * focusDistance;
    const clampedProgress = clamp(progress, 0, 1);
    const horizontalOffset = isMobile ? 0 : detailWidth * 0.5 * clampedProgress;
    const verticalOffset = isMobile ? (0.28 / verticalHalfSpan) * height * 0.5 * clampedProgress : 0;

    if (clampedProgress <= 0.001) {
      this.camera.clearViewOffset();
      return;
    }

    // Desloca a composição por um frustum assimétrico: a câmera continua mirando
    // o centro exato do livro enquanto a página de detalhe ocupa a direita.
    this.camera.setViewOffset(width, height, horizontalOffset, verticalOffset, width, height);
  }

  frameFocusedBook(worldPosition, compositionProgress = 1) {
    const isMobile = this.canvas.clientWidth < 760;
    const focusDistance = isMobile ? 5.8 : 5.4;
    this.applyFocusViewOffset(compositionProgress);
    this.focusCameraTarget.copy(worldPosition);
    this.focusCameraPosition.set(worldPosition.x + (isMobile ? 0 : 0.58), worldPosition.y + 0.12, worldPosition.z + focusDistance);
  }

  handleResize = () => {
    const width = Math.max(1, this.canvas.clientWidth);
    const height = Math.max(1, this.canvas.clientHeight);
    const dprCap = width < 760 ? 1 : 1.25;
    this.responsiveBrowseCamera.set(0, width < 760 ? 1.5 : browseCamera.y, width < 760 ? 8.3 : browseCamera.z);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, dprCap));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.fov = width < 600 ? 33 : width < 920 ? 30 : 27;
    this.camera.updateProjectionMatrix();
    if (this.mode === 'browse' && this.focusProgress < 0.01) {
      this.camera.clearViewOffset();
      this.camera.position.copy(this.responsiveBrowseCamera);
      this.camera.lookAt(browseTarget);
    } else if (this.mode === 'inspect' && this.selectedIndex !== null) {
      const worldPosition = new THREE.Vector3();
      this.runtimeBooks[this.selectedIndex].content.getWorldPosition(worldPosition);
      this.frameFocusedBook(worldPosition);
    }
  };

  browseBy(direction) {
    if (this.mode !== 'browse') return;
    this.browseTo(Math.round(this.targetScrollIndex) + direction);
  }

  browseTo(index) {
    if (this.mode !== 'browse') return;
    this.pendingFocusIndex = null;
    this.targetScrollIndex = clamp(Math.round(index), 0, this.runtimeBooks.length - 1);
    this.lastInputTime = performance.now() - 1000;
  }

  focusBook(index = this.activeIndex) {
    if (this.mode !== 'browse') return;
    const next = clamp(Math.round(index), 0, this.runtimeBooks.length - 1);
    this.targetScrollIndex = next;
    this.scrollIndex = next;
    this.activeIndex = next;
    this.pendingFocusIndex = next;
    this.callbacks.onActiveIndex(next);
    if (this.browseMotionPhase === 'idle' && this.presentedIndex === next) this.beginFocus(next);
  }

  returnToShelf() {
    if (this.mode === 'browse' && this.pendingFocusIndex !== null) {
      this.pendingFocusIndex = null;
      return;
    }
    if (this.mode === 'browse' || this.mode === 'returning') return;
    this.controls.enabled = false;
    this.mode = 'returning';
    this.callbacks.onMode(this.mode, this.selectedIndex);
  }

  resetFocusView() {
    if (this.mode !== 'inspect' || this.selectedIndex === null) return;
    const worldPosition = new THREE.Vector3();
    this.runtimeBooks[this.selectedIndex].content.getWorldPosition(worldPosition);
    this.frameFocusedBook(worldPosition);
    this.controls.target.copy(this.focusCameraTarget);
    this.camera.position.copy(this.focusCameraPosition);
    this.controls.update();
  }

  dispose() {
    this.isDisposed = true;
    cancelAnimationFrame(this.animationFrame);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.canvas.removeEventListener('wheel', this.handleWheel);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerCancel);
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('blur', this.handleWindowBlur);

    this.scene.traverse((object) => {
      if (!object.isMesh) return;
      object.geometry?.dispose();
      (Array.isArray(object.material) ? object.material : [object.material]).forEach((material) => material?.dispose());
    });
    this.runtimeBooks.forEach((book) => book.textures.forEach((texture) => texture.dispose()));
    this.renderer.dispose();
  }
}
