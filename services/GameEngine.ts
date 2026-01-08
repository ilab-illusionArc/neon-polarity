
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass';
import { FilmPass } from 'three/examples/jsm/postprocessing/FilmPass';
import { COLORS, GAME_CONFIG, SHIP_STATS, ENTITY_CONFIG } from '../constants';
import { TUNNEL_VERTEX, TUNNEL_FRAGMENT, PARTICLE_VERTEX, PARTICLE_FRAGMENT } from './Shaders';
import { audioService } from './AudioService';
import { Polarity, InputState, GameOptions, DEFAULT_OPTIONS, GameMode, ShipType, EntityType } from '../types';

interface PooledObject {
  mesh: THREE.Mesh;
  active: boolean;
  type: EntityType;
  velocity: THREE.Vector3;
  health?: number;
  rotationSpeed?: THREE.Vector3;
  isDying?: boolean;
  deathTimer?: number;
  scoreValue?: number;
  target?: THREE.Vector3;
  fireTimer?: number;
}

export class GameEngine {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  
  private player: THREE.Group;
  private playerMesh: THREE.Mesh | null = null;
  private shieldBubble: THREE.Mesh | null = null;
  
  private tunnelMaterial: THREE.ShaderMaterial;
  private outerTunnel: THREE.Mesh | null = null;
  private starField: THREE.Points;
  
  // Object Pools
  private enemies: PooledObject[] = [];
  private orbs: PooledObject[] = [];
  private mines: PooledObject[] = [];
  private ammoDrops: PooledObject[] = [];
  
  // Projectiles
  private lasers: PooledObject[] = [];
  private laserIndex: number = 0;
  private enemyProjectiles: PooledObject[] = [];
  
  // Particles
  private particleCount = 2000;
  private particleCursor = 0;
  private particlePositions: Float32Array;
  private particleVelocities: Float32Array;
  private particleColors: Float32Array;
  private particleLife: Float32Array;
  private particleSizes: Float32Array;
  private particleGeometry: THREE.BufferGeometry;
  private particleMesh: THREE.Points;

  private disposed: boolean = false;
  private isActive: boolean = false; 
  private isMenuMode: boolean = true;
  private isPaused: boolean = false;
  private gameMode: GameMode = GameMode.STANDARD;
  private practiceTimer: number = 0;

  // Stats
  private score: number = 0;
  private energy: number = 100;
  private shield: number = 100;
  private shieldRegenTimer: number = 0;
  
  // Ammo System
  private ammoInClip: number = GAME_CONFIG.MAGAZINE_SIZE;
  private reloadTimer: number = 0;
  private isReloading: boolean = false;

  private combo: number = 1;
  private wave: number = 1;
  private bossTimer: number = GAME_CONFIG.BOSS_INTERVAL;
  private isBossActive: boolean = false;
  private boss: THREE.Group | null = null;
  private bossHealth: number = 100;
  private bossMaxHealth: number = 100;
  private bossHitTimer: number = 0;
  private bossPhase: number = 1;
  private bossAttackTimer: number = 0;
  private bossMoveTimer: number = 0;
  
  private fireCooldown: number = 0;
  private comboDecayTimer: number = 0;
  private difficultyMultiplier: number = 1.0;

  private shakeIntensity: number = 0;
  private shakeDecay: number = 4.0;

  private options: GameOptions = DEFAULT_OPTIONS;
  
  private inputState: InputState = {
    moveX: 0,
    moveY: 0,
    firePressed: false,
    pullHeld: false,
    pushHeld: false,
    reload: false,
    usingTouch: false
  };

  private playerVelocity = new THREE.Vector2(0, 0);
  private gameSpeed = GAME_CONFIG.GAME_SPEED_BASE;
  private lastTime = 0;
  private timeUniform: { value: number } = { value: 0 };

  private onStatsUpdate: (stats: any) => void;
  private onGameOver: (score: number) => void;

  constructor(container: HTMLElement, onStatsUpdate: (stats: any) => void, onGameOver: (score: number) => void) {
    this.container = container;
    this.onStatsUpdate = onStatsUpdate;
    this.onGameOver = onGameOver;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(COLORS.DARK_BG, 0.02);
    
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
    this.camera.position.set(0, 3, 10);
    
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    this.renderer.setSize(width, height, false); 
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(COLORS.DARK_BG, 1);
    
    container.appendChild(this.renderer.domElement);

    const renderScene = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height), 
        this.options.bloomStrength,
        this.options.bloomRadius,
        this.options.bloomThreshold
    );
    
    // Reduce Film Grain slightly for clarity
    const filmPass = new FilmPass(0.2, false);
    
    this.composer = new EffectComposer(this.renderer);
    this.composer.setSize(width, height);
    this.composer.addPass(renderScene);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(filmPass);

    this.createTunnel();
    this.createStars();
    this.player = this.createPlayerGroup();
    this.scene.add(this.player);

    this.initPools();
    this.initParticles();

    const ambientLight = new THREE.AmbientLight(0x404040, 3); // Brighter ambient for visibility
    this.scene.add(ambientLight);
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
    dirLight.position.set(0, 10, 5);
    this.scene.add(dirLight);

    window.addEventListener('resize', this.onWindowResize);
    window.addEventListener('orientationchange', this.onWindowResize);
    
    this.lastTime = performance.now();
    this.loop();
  }

  // --- INIT & SETUP ---

  private initParticles() {
    this.particlePositions = new Float32Array(this.particleCount * 3);
    this.particleVelocities = new Float32Array(this.particleCount * 3);
    this.particleColors = new Float32Array(this.particleCount * 3);
    this.particleLife = new Float32Array(this.particleCount).fill(-1);
    this.particleSizes = new Float32Array(this.particleCount);

    this.particleGeometry = new THREE.BufferGeometry();
    this.particleGeometry.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    this.particleGeometry.setAttribute('customColor', new THREE.BufferAttribute(this.particleColors, 3));
    this.particleGeometry.setAttribute('size', new THREE.BufferAttribute(this.particleSizes, 1));
    this.particleGeometry.setAttribute('life', new THREE.BufferAttribute(this.particleLife, 1));

    const particleMaterial = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX,
      fragmentShader: PARTICLE_FRAGMENT,
      transparent: true,
      uniforms: { time: this.timeUniform },
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.particleMesh = new THREE.Points(this.particleGeometry, particleMaterial);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
  }

  private initPools() {
    const createPool = (count: number, geometry: THREE.BufferGeometry, material: THREE.Material, type: EntityType) => {
        const pool: PooledObject[] = [];
        for (let i = 0; i < count; i++) {
            const mesh = new THREE.Mesh(geometry, material);
            mesh.visible = false;
            mesh.frustumCulled = false;
            
            // Add a subtle inner glow or wireframe child for visibility if needed
            if (type === EntityType.SEEKER || type === EntityType.HUNTER || type === EntityType.SNIPER) {
                 const wireGeo = new THREE.EdgesGeometry(geometry);
                 const wireMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 });
                 const wire = new THREE.LineSegments(wireGeo, wireMat);
                 mesh.add(wire);
            }
            
            this.scene.add(mesh);
            pool.push({ mesh, active: false, type, velocity: new THREE.Vector3() });
        }
        return pool;
    };

    // Enemy: Sharp Tetrahedron/Pyramid style for aggressive look
    const enemyGeo = new THREE.TetrahedronGeometry(0.8);
    const enemyMat = new THREE.MeshStandardMaterial({ 
        color: 0xffffff, 
        emissive: 0xffffff, 
        emissiveIntensity: 0.2, 
        roughness: 0.2,
        metalness: 0.8,
        flatShading: true 
    });
    this.enemies = createPool(40, enemyGeo, enemyMat, EntityType.SEEKER);

    // Orb: Smooth Sphere
    const orbGeo = new THREE.IcosahedronGeometry(0.5, 1);
    const orbMat = new THREE.MeshStandardMaterial({ 
        color: COLORS.NEON_GREEN, 
        emissive: COLORS.NEON_GREEN, 
        emissiveIntensity: 1.0, 
        wireframe: true 
    });
    this.orbs = createPool(15, orbGeo, orbMat, EntityType.ORB);

    // Mine: Blocky, heavy Dodecahedron
    const mineGeo = new THREE.DodecahedronGeometry(0.9);
    const mineMat = new THREE.MeshStandardMaterial({ 
        color: COLORS.NEON_YELLOW, 
        emissive: COLORS.NEON_RED, 
        emissiveIntensity: 0.5,
        roughness: 0.9
    });
    this.mines = createPool(15, mineGeo, mineMat, EntityType.MINE);

    // Ammo: Cube
    const ammoGeo = new THREE.BoxGeometry(0.6, 0.6, 0.6);
    const ammoMat = new THREE.MeshStandardMaterial({ 
        color: COLORS.NEON_CYAN, 
        emissive: COLORS.NEON_CYAN, 
        emissiveIntensity: 0.8 
    });
    this.ammoDrops = createPool(5, ammoGeo, ammoMat, EntityType.AMMO_PACK);

    // Lasers
    const laserGeo = new THREE.BoxGeometry(0.15, 0.15, 2.5);
    const laserMat = new THREE.MeshBasicMaterial({ color: COLORS.NEON_CYAN });
    this.lasers = createPool(50, laserGeo, laserMat, EntityType.PLAYER);

    // Enemy Projectiles (Sphere with glow)
    const projGeo = new THREE.SphereGeometry(0.35);
    const projMat = new THREE.MeshBasicMaterial({ color: COLORS.NEON_PURPLE });
    this.enemyProjectiles = createPool(40, projGeo, projMat, EntityType.ENEMY_PROJECTILE);

    // Boss Setup
    this.boss = new THREE.Group();
    // Core (Eye)
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(2.5, 2), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff0000, emissiveIntensity: 2 }));
    // Armor Plates
    const plateGeo = new THREE.BoxGeometry(1.5, 4, 1);
    for (let i = 0; i < 6; i++) {
        const plate = new THREE.Mesh(plateGeo, new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.9, roughness: 0.2 }));
        plate.position.set(Math.cos(i * Math.PI / 3) * 3.5, Math.sin(i * Math.PI / 3) * 3.5, 0);
        plate.rotation.z = i * Math.PI / 3;
        this.boss.add(plate);
    }
    // Rotating Rings
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(5, 0.2, 8, 40), new THREE.MeshBasicMaterial({ color: COLORS.NEON_RED }));
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(6, 0.2, 8, 40), new THREE.MeshBasicMaterial({ color: COLORS.NEON_ORANGE }));
    
    this.boss.add(core); // child 0 (Hit target)
    this.boss.add(ring1);
    this.boss.add(ring2);
    this.boss.visible = false;
    this.scene.add(this.boss);
  }

  private createTunnel() {
    const geometry = new THREE.CylinderGeometry(20, 20, 200, 32, 20, true);
    geometry.rotateX(-Math.PI / 2);
    
    this.tunnelMaterial = new THREE.ShaderMaterial({
      uniforms: {
        time: this.timeUniform,
        color1: { value: new THREE.Color(COLORS.NEON_PURPLE) },
        color2: { value: new THREE.Color(COLORS.NEON_BLUE) }
      },
      vertexShader: TUNNEL_VERTEX,
      fragmentShader: TUNNEL_FRAGMENT,
      side: THREE.BackSide,
      transparent: true,
      blending: THREE.AdditiveBlending
    });
    
    const tunnel = new THREE.Mesh(geometry, this.tunnelMaterial);
    this.scene.add(tunnel);

    // Outer cage for depth
    const outerGeo = new THREE.CylinderGeometry(24, 24, 200, 12, 4, true);
    outerGeo.rotateX(-Math.PI / 2);
    const outerMat = new THREE.MeshBasicMaterial({ 
        color: 0x110022, 
        wireframe: true, 
        transparent: true, 
        opacity: 0.1
    });
    this.outerTunnel = new THREE.Mesh(outerGeo, outerMat);
    this.scene.add(this.outerTunnel);
  }

  private createStars() {
    const geometry = new THREE.BufferGeometry();
    const count = 600;
    const positions = new Float32Array(count * 3);
    for(let i = 0; i < count; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 80; 
        positions[i * 3 + 1] = (Math.random() - 0.5) * 80;
        positions[i * 3 + 2] = -Math.random() * 200;
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({ color: 0xffffff, size: 0.15, transparent: true, opacity: 0.6 });
    this.starField = new THREE.Points(geometry, material);
    this.scene.add(this.starField);
  }

  private createPlayerGroup(): THREE.Group {
    const group = new THREE.Group();
    // Engine Light
    const engineLight = new THREE.PointLight(COLORS.NEON_CYAN, 2, 8);
    engineLight.position.set(0, 0, 2);
    group.add(engineLight);
    
    this.updatePlayerMesh(group, ShipType.ALPHA);
    return group;
  }

  private updatePlayerMesh(group: THREE.Group, type: ShipType) {
    if (this.playerMesh) {
        group.remove(this.playerMesh);
        if (this.shieldBubble) group.remove(this.shieldBubble);
        this.playerMesh.geometry.dispose();
    }

    const shipGroup = new THREE.Group();
    const color = type === ShipType.STORM ? COLORS.NEON_PINK : type === ShipType.TITAN ? COLORS.NEON_PURPLE : COLORS.NEON_CYAN;
    const mat = new THREE.MeshStandardMaterial({ 
        color: 0x111111, // Dark body
        roughness: 0.2, 
        metalness: 0.8,
        emissive: color,
        emissiveIntensity: 0.5
    });
    
    // Main Body - Sleek angular fighter
    const bodyGeo = new THREE.ConeGeometry(0.6, 3.0, 4);
    bodyGeo.scale(1, 1, 0.4);
    const body = new THREE.Mesh(bodyGeo, mat);
    body.rotation.x = -Math.PI / 2;
    body.rotation.z = Math.PI / 4; // Diamond profile
    shipGroup.add(body);

    // Neon Edges (Wireframe overlay for readability)
    const edges = new THREE.EdgesGeometry(bodyGeo);
    const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: color }));
    line.rotation.copy(body.rotation);
    shipGroup.add(line);

    // Wings
    const wingGeo = new THREE.BufferGeometry();
    const wingVertices = new Float32Array([
        0.5, 0, 0,  2.0, -0.5, 0.5,  0.5, 0, 1.0,
        -0.5, 0, 0, -2.0, -0.5, 0.5, -0.5, 0, 1.0
    ]);
    wingGeo.setAttribute('position', new THREE.BufferAttribute(wingVertices, 3));
    const wings = new THREE.Mesh(wingGeo, new THREE.MeshBasicMaterial({ color: color, side: THREE.DoubleSide, transparent: true, opacity: 0.6 }));
    shipGroup.add(wings);

    // Engines
    const engineGeo = new THREE.CylinderGeometry(0.15, 0.3, 0.8, 8);
    const engineMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); // Bright white thrust
    const engineL = new THREE.Mesh(engineGeo, engineMat);
    engineL.rotation.x = Math.PI / 2;
    engineL.position.set(-0.5, 0, 1.2);
    const engineR = engineL.clone();
    engineR.position.set(0.5, 0, 1.2);
    shipGroup.add(engineL);
    shipGroup.add(engineR);

    // Shield Bubble (Invisible until hit usually, but we keep it null or subtle)
    // We'll add a hit flash visual instead of a permanent bubble

    this.playerMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1,0.1,0.1), new THREE.MeshBasicMaterial({visible: false}));
    this.playerMesh.add(shipGroup);
    
    group.add(this.playerMesh);
  }

  // --- PUBLIC API ---

  public updateOptions(newOptions: GameOptions) {
      this.options = newOptions;
      if (this.bloomPass) {
          this.bloomPass.strength = newOptions.bloomStrength;
          this.bloomPass.radius = newOptions.bloomRadius;
          this.bloomPass.threshold = newOptions.bloomThreshold;
      }
      this.updatePlayerMesh(this.player, newOptions.shipType);
  }

  public setPaused(paused: boolean) {
      this.isPaused = paused;
  }

  public setMenuMode(isMenu: boolean) {
      this.isMenuMode = isMenu;
  }

  public syncInput(input: InputState) {
      this.inputState = { ...input };
  }

  public start(mode: GameMode) {
      this.gameMode = mode;
      this.isActive = true;
      this.isPaused = false;
      this.isMenuMode = false;
      
      this.score = 0;
      this.energy = 100;
      this.shield = 100;
      this.ammoInClip = GAME_CONFIG.MAGAZINE_SIZE;
      this.isReloading = false;
      this.reloadTimer = 0;
      this.combo = 1;
      this.wave = 1;
      this.bossTimer = GAME_CONFIG.BOSS_INTERVAL;
      this.isBossActive = false;
      this.bossHealth = 100;
      this.practiceTimer = mode === GameMode.PRACTICE ? 60 : 0;
      this.gameSpeed = GAME_CONFIG.GAME_SPEED_BASE;
      this.difficultyMultiplier = 1.0;
      this.shakeIntensity = 0;
      
      this.player.position.set(0, 0, 0);
      this.playerVelocity.set(0, 0);

      if (this.boss) this.boss.visible = false;
      
      [...this.enemies, ...this.orbs, ...this.mines, ...this.lasers, ...this.enemyProjectiles, ...this.ammoDrops].forEach(p => {
          p.active = false;
          p.mesh.visible = false;
      });

      audioService.startMusic();
  }

  public stop() {
      this.isActive = false;
      audioService.stopMusic();
  }

  public dispose() {
    this.disposed = true;
    this.stop(); 
    window.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('orientationchange', this.onWindowResize);
    this.renderer.dispose();
  }

  // --- GAME LOGIC ---

  private spawnEntity() {
      if (this.isBossActive) return;

      const spawnRate = 0.045 * this.difficultyMultiplier;
      
      // Enemies
      if (Math.random() < spawnRate) {
          const pool = this.enemies.find(e => !e.active);
          if (pool) {
              const r = Math.random();
              if (r > 0.85) this.activateEnemy(pool, EntityType.SNIPER);
              else if (r > 0.65) this.activateEnemy(pool, EntityType.HUNTER);
              else this.activateEnemy(pool, EntityType.SEEKER);
          }
      }

      // Orbs (Energy)
      if (Math.random() < 0.035) {
          const pool = this.orbs.find(e => !e.active);
          if (pool) this.activateEntity(pool, EntityType.ORB);
      }

      // Mines
      if (Math.random() < 0.02 * this.difficultyMultiplier) {
          const pool = this.mines.find(e => !e.active);
          if (pool) this.activateEntity(pool, EntityType.MINE);
      }

      // Ammo Drops (if not auto reloading, but we kept them for bonus or instant fill)
      if (Math.random() < 0.01 && this.ammoInClip < GAME_CONFIG.MAGAZINE_SIZE) {
          const pool = this.ammoDrops.find(e => !e.active);
          if (pool) this.activateEntity(pool, EntityType.AMMO_PACK);
      }
  }

  private activateEnemy(obj: PooledObject, type: EntityType) {
      obj.active = true;
      obj.mesh.visible = true;
      obj.type = type;
      
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * 14;
      obj.mesh.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, -120);

      obj.rotationSpeed = new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(0.05);
      obj.isDying = false;
      obj.target = new THREE.Vector3(); 
      obj.fireTimer = Math.random() * 2 + 1; // Initial delay

      const mat = (obj.mesh.material as THREE.MeshStandardMaterial);
      const config = ENTITY_CONFIG[type];

      obj.health = config.maxHealth * this.difficultyMultiplier;
      obj.scoreValue = config.score;
      mat.color.setHex(config.color);
      mat.emissive.setHex(config.color);
      
      const scale = config.radius;
      obj.mesh.scale.set(scale, scale, scale);

      if (type === EntityType.SNIPER) {
          obj.velocity.set(0, 0, this.gameSpeed * 0.4); 
      } else if (type === EntityType.HUNTER) {
          obj.velocity.set(0, 0, this.gameSpeed * 0.7); 
      } else {
          obj.velocity.set(0, 0, this.gameSpeed * 0.5);
      }
  }

  private activateEntity(obj: PooledObject, type: EntityType) {
      obj.active = true;
      obj.mesh.visible = true;
      obj.type = type;
      
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * 12;
      obj.mesh.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, -120);

      obj.velocity.set(0, 0, this.gameSpeed * 0.5);
      obj.rotationSpeed = new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(0.05);
      obj.health = 1;
      obj.isDying = false;
      obj.scoreValue = ENTITY_CONFIG[type].score;
  }

  private addShake(amount: number) {
      this.shakeIntensity = Math.min(this.shakeIntensity + amount, 2.0);
      if (this.options.vibrationStrength > 0 && typeof navigator !== 'undefined' && navigator.vibrate) {
          if (amount > 0.4) navigator.vibrate(Math.floor(amount * 200 * this.options.vibrationStrength));
      }
  }

  private emitParticles(pos: THREE.Vector3, color: number, count: number, speed: number) {
      const c = new THREE.Color(color);
      for (let i = 0; i < count; i++) {
          const idx = this.particleCursor;
          
          this.particlePositions[idx * 3] = pos.x;
          this.particlePositions[idx * 3 + 1] = pos.y;
          this.particlePositions[idx * 3 + 2] = pos.z;
          
          const angle = Math.random() * Math.PI * 2;
          const spd = Math.random() * speed;
          this.particleVelocities[idx * 3] = Math.cos(angle) * spd;
          this.particleVelocities[idx * 3 + 1] = Math.sin(angle) * spd;
          this.particleVelocities[idx * 3 + 2] = (Math.random() - 0.5) * spd;
          
          this.particleColors[idx * 3] = c.r;
          this.particleColors[idx * 3 + 1] = c.g;
          this.particleColors[idx * 3 + 2] = c.b;
          
          this.particleLife[idx] = 1.0;
          this.particleSizes[idx] = Math.random() * 0.5 + 0.1;

          this.particleCursor = (this.particleCursor + 1) % this.particleCount;
      }
      this.particleGeometry.attributes.position.needsUpdate = true;
      this.particleGeometry.attributes.customColor.needsUpdate = true;
      this.particleGeometry.attributes.life.needsUpdate = true;
  }

  private fireLaser() {
      if (this.isReloading) return;
      
      if (this.ammoInClip <= 0) {
          this.startReload();
          return;
      }
      
      const laser = this.lasers[this.laserIndex];
      this.laserIndex = (this.laserIndex + 1) % this.lasers.length;

      laser.active = true;
      laser.mesh.visible = true;
      laser.mesh.position.copy(this.player.position);
      const offset = (this.laserIndex % 2 === 0) ? 0.4 : -0.4;
      laser.mesh.position.x += offset;
      laser.mesh.position.z -= 0.5;
      laser.velocity.set(0, 0, -3.5); // Faster lasers
          
      this.ammoInClip--;
      this.fireCooldown = GAME_CONFIG.FIRE_RATE;
      audioService.playLaser();
      this.addShake(0.05);
      this.emitParticles(laser.mesh.position, COLORS.NEON_CYAN, 3, 0.5);

      if (this.ammoInClip <= 0) this.startReload();
  }

  private startReload() {
      if (this.isReloading) return;
      this.isReloading = true;
      this.reloadTimer = GAME_CONFIG.RELOAD_TIME;
  }

  private completeReload() {
      this.ammoInClip = GAME_CONFIG.MAGAZINE_SIZE;
      this.isReloading = false;
  }

  private spawnEnemyProjectile(origin: THREE.Vector3, target: THREE.Vector3, speed: number) {
      const p = this.enemyProjectiles.find(e => !e.active);
      if (!p) return;
      
      p.active = true;
      p.mesh.visible = true;
      p.mesh.position.copy(origin);
      
      // Calculate prediction or direct aim
      const dir = new THREE.Vector3().subVectors(target, origin).normalize();
      dir.x += (Math.random() - 0.5) * 0.05; // Less inaccuracy
      p.velocity.copy(dir).multiplyScalar(speed);
  }

  private updateParticles(dt: number) {
      for (let i = 0; i < this.particleCount; i++) {
          if (this.particleLife[i] > 0) {
              this.particlePositions[i * 3] += this.particleVelocities[i * 3] * 60 * dt;
              this.particlePositions[i * 3 + 1] += this.particleVelocities[i * 3 + 1] * 60 * dt;
              this.particlePositions[i * 3 + 2] += this.particleVelocities[i * 3 + 2] * 60 * dt + (this.gameSpeed * dt * 20); 
              
              this.particleLife[i] -= dt * 2.0;
          }
      }
      this.particleGeometry.attributes.position.needsUpdate = true;
      this.particleGeometry.attributes.life.needsUpdate = true;
  }

  private checkCollisions() {
      const playerRadius = 0.8;
      
      const checkHit = (p1: THREE.Vector3, p2: THREE.Vector3, r: number) => {
          const dx = p1.x - p2.x;
          const dy = p1.y - p2.y;
          const dz = p1.z - p2.z;
          return (dx*dx + dy*dy + dz*dz) < (r*r);
      };

      // 1. Lasers
      this.lasers.forEach(laser => {
          if (!laser.active) return;
          
          for (const enemy of this.enemies) {
              if (enemy.active && !enemy.isDying && checkHit(laser.mesh.position, enemy.mesh.position, 1.8)) {
                  enemy.health = (enemy.health || 1) - 1;
                  this.emitParticles(laser.mesh.position, COLORS.NEON_CYAN, 4, 0.4);
                  laser.active = false;
                  laser.mesh.visible = false;
                  if (enemy.health <= 0) this.destroyEnemy(enemy, true);
                  return;
              }
          }
          
          for (const mine of this.mines) {
              if (mine.active && !mine.isDying && checkHit(laser.mesh.position, mine.mesh.position, 1.8)) {
                  this.destroyEnemy(mine, true);
                  laser.active = false;
                  laser.mesh.visible = false;
                  return;
              }
          }

          if (this.isBossActive && this.boss && this.bossHealth > 0) {
              if (checkHit(laser.mesh.position, this.boss.position, 4.5)) {
                  this.bossHealth -= 1;
                  this.bossHitTimer = 0.1;
                  laser.active = false;
                  laser.mesh.visible = false;
                  this.emitParticles(laser.mesh.position, COLORS.NEON_RED, 8, 1.0);
                  if (this.bossHealth <= 0) this.destroyBoss();
                  return;
              }
          }
      });

      // 2. Player
      const checkPlayerCollision = (pool: PooledObject[], type: EntityType) => {
          for (const obj of pool) {
              if (obj.active && !obj.isDying && checkHit(this.player.position, obj.mesh.position, playerRadius + 1.0)) {
                  if (type === EntityType.ORB) {
                      this.energy = Math.min(100, this.energy + 15);
                      this.score += 100 * this.combo;
                      this.combo = Math.min(5.0, this.combo + 0.2);
                      this.comboDecayTimer = 3.0;
                      obj.active = false;
                      obj.mesh.visible = false;
                      audioService.playCollect();
                      this.emitParticles(obj.mesh.position, COLORS.NEON_GREEN, 10, 0.2);
                  } else if (type === EntityType.AMMO_PACK) {
                      this.ammoInClip = GAME_CONFIG.MAGAZINE_SIZE;
                      this.isReloading = false;
                      obj.active = false;
                      obj.mesh.visible = false;
                      audioService.playCollect();
                      this.emitParticles(obj.mesh.position, COLORS.NEON_CYAN, 15, 0.4);
                  } else {
                      // Crash
                      this.destroyEnemy(obj, false);
                      this.takeDamage(type === EntityType.MINE ? 25 : 15);
                      audioService.playExplosion();
                  }
              }
          }
      };

      checkPlayerCollision(this.enemies, EntityType.SEEKER);
      checkPlayerCollision(this.mines, EntityType.MINE);
      checkPlayerCollision(this.orbs, EntityType.ORB);
      checkPlayerCollision(this.ammoDrops, EntityType.AMMO_PACK);

      this.enemyProjectiles.forEach(p => {
          if (p.active && checkHit(this.player.position, p.mesh.position, playerRadius + 0.5)) {
              p.active = false;
              p.mesh.visible = false;
              this.takeDamage(12);
              this.emitParticles(p.mesh.position, COLORS.NEON_PURPLE, 10, 0.5);
          }
      });
  }

  private takeDamage(amount: number) {
      this.shield -= amount;
      this.shieldRegenTimer = GAME_CONFIG.SHIELD_REGEN_DELAY;
      this.combo = 1;
      this.addShake(0.6);
      if (this.shield <= 0) {
          this.triggerGameOver();
      }
  }

  private destroyEnemy(obj: PooledObject, byLaser: boolean) {
      obj.active = false;
      obj.mesh.visible = false;
      const conf = ENTITY_CONFIG[obj.type];
      this.emitParticles(obj.mesh.position, conf.color, 25, 0.8);
      
      if (byLaser) {
          this.score += (obj.scoreValue || 0) * this.combo;
          this.combo = Math.min(5.0, this.combo + 0.1);
          this.comboDecayTimer = 3.0;
          audioService.playExplosion();
          this.addShake(0.1);
      }
  }

  private destroyBoss() {
      this.isBossActive = false;
      this.bossTimer = GAME_CONFIG.BOSS_INTERVAL;
      this.score += 10000 * this.combo;
      this.wave++;
      this.difficultyMultiplier += 0.25;
      this.emitParticles(this.boss!.position, COLORS.NEON_RED, 200, 2.5);
      this.addShake(2.0);
      audioService.playExplosion();
      if (this.boss) this.boss.visible = false;
      this.enemyProjectiles.forEach(p => { p.active = false; p.mesh.visible = false; });
  }

  private triggerGameOver() {
      this.isActive = false;
      this.onGameOver(Math.floor(this.score));
      audioService.stopMusic();
      audioService.playExplosion();
      this.addShake(1.5);
  }

  private loop = () => {
    if (this.disposed) return;
    requestAnimationFrame(this.loop);

    if (this.isPaused || !this.isActive && !this.isMenuMode) return;

    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.1); 
    this.lastTime = now;
    
    const timeScale = this.isMenuMode ? 0.3 : (1.0 + (this.difficultyMultiplier - 1.0) * 0.5);
    this.timeUniform.value += dt * timeScale;

    // Smooth Game Speed transition
    const targetGameSpeed = GAME_CONFIG.GAME_SPEED_BASE * Math.min(1.8, this.difficultyMultiplier);
    this.gameSpeed += (targetGameSpeed - this.gameSpeed) * dt * 0.5;

    // Parallax
    if (this.outerTunnel) {
        this.outerTunnel.rotation.z += 0.05 * dt * timeScale;
        this.outerTunnel.position.x = -this.player.position.x * 0.2;
        this.outerTunnel.position.y = -this.player.position.y * 0.2;
    }

    if (this.isMenuMode) {
        this.camera.position.x = Math.sin(now * 0.0005) * 3;
        this.camera.position.y = Math.cos(now * 0.0005) * 3;
        this.camera.lookAt(0, 0, -50);
        this.renderer.render(this.scene, this.camera);
        return;
    }

    // --- COMBAT LOOP ---

    // 1. Reload
    if (this.inputState.reload) this.startReload();
    if (this.isReloading) {
        this.reloadTimer -= dt;
        if (this.reloadTimer <= 0) this.completeReload();
    }

    // 2. Shield
    if (this.shieldRegenTimer > 0) this.shieldRegenTimer -= dt;
    else if (this.shield < GAME_CONFIG.MAX_SHIELD) {
        this.shield = Math.min(GAME_CONFIG.MAX_SHIELD, this.shield + GAME_CONFIG.SHIELD_REGEN_RATE * dt);
    }

    // 3. Movement
    const shipStats = SHIP_STATS[this.options.shipType];
    this.playerVelocity.x += this.inputState.moveX * shipStats.acceleration * dt;
    this.playerVelocity.y += this.inputState.moveY * shipStats.acceleration * dt;
    this.playerVelocity.multiplyScalar(0.92);
    this.playerVelocity.clampLength(0, shipStats.maxVelocity);

    this.player.position.x += this.playerVelocity.x * dt;
    this.player.position.y += this.playerVelocity.y * dt;
    
    if (this.player.position.length() > GAME_CONFIG.PLAYABLE_RADIUS) {
        this.player.position.setLength(GAME_CONFIG.PLAYABLE_RADIUS);
        this.playerVelocity.setLength(this.playerVelocity.length() * 0.5); 
    }

    // Lean into turns
    this.player.rotation.z += (-this.playerVelocity.x * 0.06 - this.player.rotation.z) * 8 * dt;
    this.player.rotation.x += (this.playerVelocity.y * 0.04 - this.player.rotation.x) * 8 * dt;

    // Trail
    if (this.playerVelocity.length() > 5) {
        this.emitParticles(
            new THREE.Vector3(this.player.position.x, this.player.position.y, this.player.position.z + 1.2),
            COLORS.NEON_CYAN, 1, 0.2
        );
    }

    // Fire
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.inputState.firePressed && this.fireCooldown <= 0) this.fireLaser();

    // 4. Polarity
    const isPulling = this.inputState.pullHeld && this.energy > 0;
    const isPushing = this.inputState.pushHeld && this.energy > 0;
    
    if (isPulling || isPushing) {
        this.energy = Math.max(0, this.energy - dt * 12); // Drain rate
        audioService.setPolarity(isPulling ? 'pull' : 'push');
        
        const applyForce = (pool: PooledObject[]) => {
            pool.forEach(obj => {
                if (!obj.active) return;
                const dist = this.player.position.distanceTo(obj.mesh.position);
                if (dist < GAME_CONFIG.POLARITY_RANGE) {
                    const dir = new THREE.Vector3().subVectors(this.player.position, obj.mesh.position).normalize();
                    const config = ENTITY_CONFIG[obj.type];
                    // Weight formula: Force * (1 - dist/range) * objectWeight
                    const force = GAME_CONFIG.POLARITY_FORCE_BASE * (1.0 - dist / GAME_CONFIG.POLARITY_RANGE) * config.pullWeight * dt;
                    
                    if (isPulling) obj.mesh.position.add(dir.multiplyScalar(force)); 
                    else if (isPushing) obj.mesh.position.sub(dir.multiplyScalar(force));
                }
            });
        };
        
        applyForce(this.orbs);
        applyForce(this.ammoDrops);
        applyForce(this.enemies);
        applyForce(this.mines);
    } else {
        audioService.setPolarity(null);
        // Recharge
        if (this.energy < 100) this.energy += 5 * dt;
    }

    // 5. Entities Update
    this.spawnEntity();
    
    const updateEntity = (obj: PooledObject) => {
        if (!obj.active) return;
        
        // AI Logic
        if (obj.type === EntityType.HUNTER) {
            const dx = this.player.position.x - obj.mesh.position.x;
            const dy = this.player.position.y - obj.mesh.position.y;
            obj.mesh.position.x += dx * dt * 0.8; // Aggressive tracking
            obj.mesh.position.y += dy * dt * 0.8;
        } else if (obj.type === EntityType.SNIPER) {
            if (obj.fireTimer !== undefined) {
                obj.fireTimer -= dt;
                if (obj.fireTimer <= 0) {
                    this.spawnEnemyProjectile(obj.mesh.position, this.player.position, 18.0);
                    obj.fireTimer = 2.5 / this.difficultyMultiplier; 
                }
            }
        }

        obj.mesh.position.z += (this.gameSpeed * 25 + obj.velocity.z) * dt; // Objects move past faster
        if (obj.mesh.position.z > 8) { 
            obj.active = false;
            obj.mesh.visible = false;
        }
        
        obj.mesh.rotation.x += obj.rotationSpeed!.x;
        obj.mesh.rotation.y += obj.rotationSpeed!.y;
    };
    
    this.enemies.forEach(updateEntity);
    this.orbs.forEach(updateEntity);
    this.mines.forEach(updateEntity);
    this.ammoDrops.forEach(updateEntity);

    this.lasers.forEach(l => {
        if (!l.active) return;
        l.mesh.position.z += l.velocity.z; 
        if (l.mesh.position.z < -100) { l.active = false; l.mesh.visible = false; }
    });

    this.enemyProjectiles.forEach(p => {
        if (!p.active) return;
        p.mesh.position.add(p.velocity.clone().multiplyScalar(dt));
        if (p.mesh.position.z > 10 || p.mesh.position.z < -100) { p.active = false; p.mesh.visible = false; }
        this.emitParticles(p.mesh.position, COLORS.NEON_PURPLE, 1, 0.2);
    });

    // Boss Phase Logic
    if (this.isBossActive && this.boss) {
        this.boss.position.z = -35; 
        
        const hpPercent = this.bossHealth / this.bossMaxHealth;
        // Phases: 1 (100-70), 2 (70-30), 3 (30-0)
        this.bossPhase = hpPercent > 0.7 ? 1 : hpPercent > 0.3 ? 2 : 3;

        this.bossMoveTimer += dt * (1 + (this.bossPhase - 1) * 0.5);
        const targetX = Math.sin(this.bossMoveTimer * 0.6) * 10;
        const targetY = Math.cos(this.bossMoveTimer * 0.9) * 6;
        this.boss.position.x += (targetX - this.boss.position.x) * dt;
        this.boss.position.y += (targetY - this.boss.position.y) * dt;

        this.boss.rotation.z += dt * 0.5;
        this.boss.rotation.x = Math.sin(this.bossMoveTimer) * 0.2;

        this.bossAttackTimer -= dt;
        if (this.bossAttackTimer <= 0) {
            if (this.bossPhase === 1) {
                // Single shot
                this.spawnEnemyProjectile(this.boss.position, this.player.position, 15);
                this.bossAttackTimer = 1.2;
            } else if (this.bossPhase === 2) {
                // Triple shot spread
                const offsets = [0, -2, 2];
                offsets.forEach(off => {
                     const p = this.boss!.position.clone().add(new THREE.Vector3(off, 0, 0));
                     this.spawnEnemyProjectile(p, this.player.position, 18);
                });
                this.bossAttackTimer = 1.5;
            } else {
                // Rapid fire
                this.spawnEnemyProjectile(this.boss.position, this.player.position, 22);
                this.bossAttackTimer = 0.2; 
            }
        }

        if (this.bossHitTimer > 0) {
            this.bossHitTimer -= dt;
            (this.boss.children[0] as THREE.Mesh).material = new THREE.MeshBasicMaterial({ color: 0xffffff });
        } else {
             ((this.boss.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).color.setHex(0x000000);
             ((this.boss.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).emissive.setHex(0xff0000);
        }
    } else {
        if (this.gameMode === GameMode.STANDARD) {
             this.bossTimer -= dt;
             if (this.bossTimer <= 0) {
                 this.isBossActive = true;
                 this.boss!.visible = true;
                 this.bossMaxHealth = 100 * this.difficultyMultiplier;
                 this.bossHealth = this.bossMaxHealth;
                 this.bossPhase = 1;
                 this.enemyProjectiles.forEach(p => { p.active = false; p.mesh.visible = false; }); // Clear projectiles
                 audioService.playBossWarning();
             }
        }
    }

    if (this.gameMode === GameMode.PRACTICE) {
        this.practiceTimer -= dt;
        if (this.practiceTimer <= 0) this.triggerGameOver();
    }

    if (this.comboDecayTimer > 0) this.comboDecayTimer -= dt;
    else if (this.combo > 1) this.combo = Math.max(1, this.combo - dt * 0.5);

    this.checkCollisions();
    this.updateParticles(dt);
    
    if (this.isActive) {
        this.onStatsUpdate({
            score: Math.floor(this.score),
            energy: this.energy,
            shield: this.shield,
            ammoInClip: this.ammoInClip,
            maxAmmo: GAME_CONFIG.MAGAZINE_SIZE,
            isReloading: this.isReloading,
            reloadProgress: this.isReloading ? (1 - (this.reloadTimer / GAME_CONFIG.RELOAD_TIME)) : 1,
            combo: this.combo,
            bossTimer: Math.ceil(this.bossTimer),
            isBossActive: this.isBossActive,
            bossHealth: (this.bossHealth / this.bossMaxHealth) * 100,
            practiceTimer: this.gameMode === GameMode.PRACTICE ? Math.ceil(this.practiceTimer) : null
        });
    }

    // Camera Shake
    const targetCamX = this.player.position.x * 0.3;
    const targetCamY = this.player.position.y * 0.3 + 3;
    let shakeX = 0, shakeY = 0;
    if (this.shakeIntensity > 0) {
        const s = this.shakeIntensity * this.shakeIntensity;
        shakeX = (Math.random() - 0.5) * s;
        shakeY = (Math.random() - 0.5) * s;
        this.shakeIntensity = Math.max(0, this.shakeIntensity - this.shakeDecay * dt);
    }
    this.camera.position.x += (targetCamX - this.camera.position.x) * 5 * dt + shakeX;
    this.camera.position.y += (targetCamY - this.camera.position.y) * 5 * dt + shakeY;
    this.camera.rotation.z = (-this.player.position.x * 0.02);

    this.composer.render();
  };

  private onWindowResize = () => {
    if (!this.container) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.composer.setSize(width, height);
    if (this.bloomPass) this.bloomPass.resolution.set(width, height);
  };
}
