import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const MODEL_MANIFEST = {
  james: './models/james.glb',
  tyler: './models/tyler_durkee.glb',
  fal: './models/npc_fal.glb',
  townNpc: './models/npc_town.glb',
  camry: './models/camry.glb',
  parkedCar: './models/parked_car.glb',
  wheel: './models/wheel.glb',
  golfDriver: './models/golf_driver.glb',
  golfIron: './models/golf_iron.glb',
  golfPutter: './models/golf_putter.glb',
  golfBall: './models/golf_ball.glb',
  golfBag: './models/golf_bag.glb',
  golfCart: './models/golf_cart.glb',
  treeOak: './models/tree_oak.glb',
  treePine: './models/tree_pine.glb',
  dog: './models/dog.glb',
};

class AssetRegistry {
  constructor() {
    this.loader = new GLTFLoader();
    this.models = {};
    this.textures = {};
    this.ready = false;
    this._promise = null;
  }

  async preloadAll(renderer) {
    if (this._promise) return this._promise;
    this._promise = (async () => {
      const maxAniso = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
      this.textures = buildSimulatorTextures(maxAniso);

      const entries = Object.entries(MODEL_MANIFEST);
      const results = await Promise.allSettled(
        entries.map(([key, url]) =>
          new Promise((resolve, reject) => {
            this.loader.load(
              url,
              (gltf) => {
                this._prepareModel(gltf.scene);
                this.models[key] = gltf.scene;
                resolve(key);
              },
              undefined,
              (err) => {
                console.warn(`[Assets] Failed to load ${key} (${url}):`, err);
                reject(err);
              }
            );
          })
        )
      );

      const okCount = results.filter((r) => r.status === 'fulfilled').length;
      console.info(`[Assets] Loaded ${okCount}/${entries.length} high-poly Blender GLB models.`);
      this.ready = true;
      return this.models;
    })();
    return this._promise;
  }

  _prepareModel(root) {
    const tex = this.textures || {};
    root.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const m of mats) {
            if ('envMapIntensity' in m) {
              m.envMapIntensity = 1.15;
            }
            // Apply subtle micro-surface normal/bump realism to characters, clothing, hair & fur!
            const mName = (m.name || '').toLowerCase();
            if ('bumpMap' in m && !m.bumpMap) {
              if (mName.includes('skin')) {
                if (tex.skinBump) {
                  m.bumpMap = tex.skinBump;
                  m.bumpScale = 0.0045;
                  m.roughness = Math.min(0.62, m.roughness || 0.56);
                }
              } else if (
                mName.includes('fabric') ||
                mName.includes('shirt') ||
                mName.includes('polo') ||
                mName.includes('pants') ||
                mName.includes('shorts') ||
                mName.includes('sweater') ||
                mName.includes('jeans') ||
                mName.includes('chino')
              ) {
                if (tex.fabricBump) {
                  m.bumpMap = tex.fabricBump;
                  m.bumpScale = 0.011;
                }
              } else if (
                mName.includes('hair') ||
                mName.includes('beard') ||
                mName.includes('dogcoat') ||
                mName.includes('dogear')
              ) {
                if (tex.hairBump) {
                  m.bumpMap = tex.hairBump;
                  m.bumpScale = 0.015;
                }
              }
            }
          }
        }
      }
    });
  }

  cloneModel(key, cloneMaterials = false) {
    const src = this.models[key];
    if (!src) return null;
    const cloned = src.clone(true);
    cloned.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (cloneMaterials && child.material) {
          child.material = Array.isArray(child.material)
            ? child.material.map((m) => m.clone())
            : child.material.clone();
        }
      }
    });
    return cloned;
  }
}

export const assets = new AssetRegistry();

// === Procedural High-Dynamic-Range Daylight Environment Map (IBL Reflections) ===
export function createDaylightEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  // Rich sky gradient dome with warm sun disc & green-brown ground bounce
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#1e40af');  // Deep zenith blue
  grad.addColorStop(0.28, '#38bdf8'); // Crisp sky blue
  grad.addColorStop(0.47, '#dbeafe'); // Bright horizon haze
  grad.addColorStop(0.51, '#fef9c3'); // Warm horizon glow
  grad.addColorStop(0.54, '#5a8f3d'); // Sunlit Virginia turf bounce
  grad.addColorStop(1.0, '#2d4a22');  // Deep ground bounce
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Bright sun specular highlight in upper-right sky
  const sunGrad = ctx.createRadialGradient(360, 68, 2, 360, 68, 48);
  sunGrad.addColorStop(0.0, 'rgba(255, 255, 245, 1.0)');
  sunGrad.addColorStop(0.25, 'rgba(255, 248, 210, 0.85)');
  sunGrad.addColorStop(1.0, 'rgba(255, 248, 210, 0.0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(300, 10, 120, 120);

  // Soft cloud bands for realistic reflections on car hood & glass
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  for (let i = 0; i < 14; i++) {
    const cx = (i * 41 + 25) % 512;
    const cy = 72 + Math.sin(i * 1.9) * 24;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 34 + (i % 3) * 14, 9 + (i % 2) * 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const equirect = new THREE.CanvasTexture(canvas);
  equirect.colorSpace = THREE.SRGBColorSpace;
  equirect.mapping = THREE.EquirectangularReflectionMapping;

  const skyGeo = new THREE.SphereGeometry(50, 32, 16);
  const skyMat = new THREE.MeshBasicMaterial({ map: equirect, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  const envRT = pmrem.fromScene(envScene, 0.02);
  equirect.dispose();
  skyGeo.dispose();
  skyMat.dispose();
  pmrem.dispose();

  return envRT.texture;
}

// === High-Resolution Procedural PBR Textures for Realistic Simulator Surfaces ===
function makeCanvasTex(size, drawFn, repeatX = 1, repeatY = 1, isColor = true, aniso = 4) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = aniso;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildSimulatorTextures(aniso = 4) {
  // 1. Lush Virginia Grass Albedo + Bump
  const grassMap = makeCanvasTex(
    512,
    (ctx, s) => {
      const rand = seededRand(101);
      ctx.fillStyle = '#4e8a38';
      ctx.fillRect(0, 0, s, s);
      // Organic sunlit turf mottling
      for (let i = 0; i < 320; i++) {
        const x = rand() * s;
        const y = rand() * s;
        const r = 12 + rand() * 34;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(110, 168, 66, 0.14)' : 'rgba(42, 88, 28, 0.14)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Fine grass blades
      for (let i = 0; i < 4200; i++) {
        const x = rand() * s;
        const y = rand() * s;
        const h = 4 + rand() * 8;
        const g = Math.floor(110 + rand() * 68);
        const rCol = Math.floor(55 + rand() * 44);
        const bCol = Math.floor(32 + rand() * 26);
        ctx.strokeStyle = `rgba(${rCol}, ${g}, ${bCol}, 0.52)`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rand() - 0.5) * 4, y - h);
        ctx.stroke();
      }
    },
    22,
    22,
    true,
    aniso
  );

  const grassBump = makeCanvasTex(
    256,
    (ctx, s) => {
      const rand = seededRand(102);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 3600; i++) {
        const v = Math.floor(85 + rand() * 90);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rand() * s, rand() * s, 2, 3);
      }
    },
    22,
    22,
    false,
    aniso
  );

  // 2. Golf Fairway Mowed Stripes (Authentic Championship Turf!)
  const fairwayMap = makeCanvasTex(
    512,
    (ctx, s) => {
      const rand = seededRand(202);
      const stripes = 8;
      const sw = s / stripes;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#4a9834' : '#3d852b';
        ctx.fillRect(i * sw, 0, sw + 1, s);
      }
      for (let i = 0; i < 5500; i++) {
        const x = rand() * s;
        const y = rand() * s;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(148, 212, 92, 0.16)' : 'rgba(26, 68, 18, 0.16)';
        ctx.fillRect(x, y, 2, 3);
      }
    },
    8,
    18,
    true,
    aniso
  );

  // 3. Putting Green Fine Bentgrass Velvet
  const greenMap = makeCanvasTex(
    512,
    (ctx, s) => {
      const rand = seededRand(303);
      const stripes = 12;
      const sw = s / stripes;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#3ea847' : '#35983e';
        ctx.fillRect(i * sw, 0, sw + 1, s);
      }
      for (let i = 0; i < 5000; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(180, 240, 140, 0.12)' : 'rgba(20, 75, 25, 0.12)';
        ctx.fillRect(rand() * s, rand() * s, 1.5, 1.5);
      }
    },
    4,
    4,
    true,
    aniso
  );

  // 4. Raked White Silica Bunker Sand
  const sandMap = makeCanvasTex(
    512,
    (ctx, s) => {
      const rand = seededRand(404);
      ctx.fillStyle = '#e7d9b8';
      ctx.fillRect(0, 0, s, s);
      // Subtle rake ridges
      for (let y = 0; y < s; y += 8) {
        ctx.fillStyle = 'rgba(184, 158, 114, 0.22)';
        ctx.fillRect(0, y, s, 3);
        ctx.fillStyle = 'rgba(255, 250, 238, 0.25)';
        ctx.fillRect(0, y + 3, s, 2);
      }
      for (let i = 0; i < 4500; i++) {
        const g = Math.floor(205 + rand() * 45);
        ctx.fillStyle = `rgba(${g}, ${g - 12}, ${g - 32}, 0.35)`;
        ctx.fillRect(rand() * s, rand() * s, 2, 2);
      }
    },
    4,
    4,
    true,
    aniso
  );

  // 5. Realistic Weathered Asphalt
  const asphaltMap = makeCanvasTex(
    512,
    (ctx, s) => {
      const rand = seededRand(505);
      ctx.fillStyle = '#2d3748';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 9000; i++) {
        const v = Math.floor(32 + rand() * 54);
        ctx.fillStyle = `rgba(${v},${v + 3},${v + 8},0.45)`;
        ctx.fillRect(rand() * s, rand() * s, 2, 2);
      }
      // Subtle aggregate flecks
      for (let i = 0; i < 900; i++) {
        const v = Math.floor(95 + rand() * 65);
        ctx.fillStyle = `rgba(${v},${v},${v + 5},0.22)`;
        ctx.fillRect(rand() * s, rand() * s, 1.5, 1.5);
      }
    },
    10,
    10,
    true,
    aniso
  );

  // 6. Concrete Sidewalk with Expansion Joints
  const concreteMap = makeCanvasTex(
    256,
    (ctx, s) => {
      const rand = seededRand(606);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 2400; i++) {
        const v = Math.floor(175 + rand() * 55);
        ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.28)`;
        ctx.fillRect(rand() * s, rand() * s, 2, 2);
      }
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.42)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, s - 2, s - 2);
      ctx.beginPath();
      ctx.moveTo(0, s / 2);
      ctx.lineTo(s, s / 2);
      ctx.moveTo(s / 2, 0);
      ctx.lineTo(s / 2, s);
      ctx.stroke();
    },
    12,
    12,
    true,
    aniso
  );

  // 7. Virginia Brick Facade (VA ABC)
  const brickMap = makeCanvasTex(
    256,
    (ctx, s) => {
      const rand = seededRand(707);
      ctx.fillStyle = '#cbbba8'; // mortar
      ctx.fillRect(0, 0, s, s);
      const rows = 12;
      const cols = 6;
      const rh = s / rows;
      const cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const shade = Math.floor(128 + rand() * 44);
          const g = Math.floor(42 + rand() * 24);
          const b = Math.floor(28 + rand() * 18);
          ctx.fillStyle = `rgb(${shade},${g},${b})`;
          ctx.fillRect(c * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
        }
      }
    },
    4,
    2,
    true,
    aniso
  );

  // 8. Suburban Clapboard Siding (Home Base & Golf Clubhouse)
  const sidingMap = makeCanvasTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#f5ecd7';
      ctx.fillRect(0, 0, s, s);
      const planks = 12;
      const ph = s / planks;
      for (let i = 0; i < planks; i++) {
        const y = i * ph;
        const g = ctx.createLinearGradient(0, y, 0, y + ph);
        g.addColorStop(0, '#fcf7ea');
        g.addColorStop(0.84, '#ebe0c6');
        g.addColorStop(1, '#c5b89e');
        ctx.fillStyle = g;
        ctx.fillRect(0, y, s, ph);
      }
    },
    3,
    2,
    true,
    aniso
  );

  // 9. Animated Water Normal/Bump Pattern
  const waterBump = makeCanvasTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x += 2) {
          const wave =
            Math.sin((x / s) * Math.PI * 10 + Math.cos((y / s) * Math.PI * 6)) * 0.5 +
            Math.cos((y / s) * Math.PI * 12) * 0.5;
          const v = Math.floor(128 + wave * 42);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(x, y, 2, 1);
        }
      }
    },
    6,
    6,
    false,
    aniso
  );

  // 10. Subtle Micro-Skin Pore Bump Map (eliminates plastic CG look on faces & arms!)
  const skinBump = makeCanvasTex(
    256,
    (ctx, s) => {
      const rand = seededRand(808);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 4800; i++) {
        const v = Math.floor(110 + rand() * 36);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rand() * s, rand() * s, 1.5, 1.5);
      }
    },
    6,
    6,
    false,
    aniso
  );

  // 11. Woven Cotton / Performance Fabric Micro-Weave Bump Map
  const fabricBump = makeCanvasTex(
    256,
    (ctx, s) => {
      const rand = seededRand(909);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 3) {
        for (let x = 0; x < s; x += 3) {
          const weave = ((x / 3 + y / 3) % 2 === 0 ? 156 : 102) + Math.floor((rand() - 0.5) * 14);
          ctx.fillStyle = `rgb(${weave},${weave},${weave})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }
    },
    10,
    10,
    false,
    aniso
  );

  // 12. Fine Hair / Beard / Fur Strand Directional Bump Map
  const hairBump = makeCanvasTex(
    256,
    (ctx, s) => {
      const rand = seededRand(1010);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 1600; i++) {
        const x = rand() * s;
        const v = Math.floor(85 + rand() * 88);
        ctx.strokeStyle = `rgb(${v},${v},${v})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + (rand() - 0.5) * 6, s);
        ctx.stroke();
      }
    },
    6,
    4,
    false,
    aniso
  );

  return {
    grassMap,
    grassBump,
    fairwayMap,
    greenMap,
    sandMap,
    asphaltMap,
    concreteMap,
    brickMap,
    sidingMap,
    waterBump,
    skinBump,
    fabricBump,
    hairBump,
  };
}
