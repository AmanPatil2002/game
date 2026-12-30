# Vesper GT — Original Sports Coupe (Three.js / glTF)

A production-structured, **original** low/wide sports coupe built procedurally in code —
no logos, no badging, no trademarks. Real-world metre scale, named hierarchy with correct
hinge/hub pivots, seamless PBR texture sets, and an optimized binary glTF (`.glb`) whose
node names and pivots match the Three.js scene exactly.

![Vesper GT hero view](preview.jpg)

## Measured dimensions (from the GLB bounding box)

| | |
|---|---|
| Overall length | **4.614 m** (incl. exhaust tips) |
| Width | **1.92 m** body · 2.196 m incl. mirrors |
| Height | **1.175 m** |
| Wheelbase | 2.68 m (front axle z = −1.38, rear z = +1.30) |
| Track | 1.62 m front / 1.60 m rear |
| Tyres | 265/35 ZR20 front · 295/30 ZR20 rear (lathe-profile carcasses + separate tread band) |
| Ground clearance | ≈ 0.07 m at the undertray |

Coordinate system: **+X = car right, +Y = up, +Z = rearward** (nose faces −Z), ground plane `y = 0`.
All units are metres.

## Run the viewer

A live preview server should already be running in the Agent UI. To run it yourself:

```bash
cd sports-coupe
python3 -m http.server 8000 --bind 0.0.0.0   # then open http://localhost:8000
```

Requires internet access for the Three.js CDN (import map in `index.html`).
Append **`?lite=1`** on weak GPUs: loads the 1K mobile texture set and disables
PMREM environment lighting + shadow maps (geometry/pivots identical).

Viewer features: orbit/zoom/pan, camera presets (Hero / Front / Side / Rear / Top /
Wheel & brake / Interior), opening doors, opening hood, rolling wheels (with steering
demo), exploded-view slider, 6 paint colours, turntable, `.GLB` download (browser export
of the live scene), and PNG snapshot. ~303 draw calls, ~85k triangles.

## Deliverables

```
sports-coupe/
├── index.html                  Viewer (Three.js 0.164.1 via CDN import map)
├── src/
│   ├── car.js                  Procedural car builder (single source of truth for geometry,
│   │                           materials, names, pivots) — used by viewer AND GLB exporter
│   └── main.js                 Viewer: renderer, studio, UI, animation state machine
├── models/
│   └── sports-coupe.glb        Optimized GLB — 22.2 MB, 379 nodes, 303 meshes, 21 materials,
│                               40 embedded textures, vertex-welded, KHR_materials_clearcoat
├── textures/                   2K master set — 88 PNGs (11 materials × 8 maps), 2048×2048
├── textures-4k/                4K hero masters — paint + carbon sets, 4096×4096 (16 PNGs)
├── textures-mobile/            Mobile set — 1024px downscales incl. packed *_orm.png (99 files)
├── tools/
│   ├── generate-textures.py    Procedural seamless PBR texture forge (numpy/Pillow)
│   ├── postprocess-textures.py Mobile downscales + ORM packing + GLB texture prep
│   └── export-glb.mjs          GLB exporter (@gltf-transform: ORM, clearcoat ext., weld)
├── preview.jpg                 Reference render (lite-mode screenshot)
└── README.md                   This file
```

`node_modules/` is not required to *view* the car (CDN), only to regenerate the GLB
(`npm install` in this folder).

## Using the GLB in Three.js

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const gltf = await new GLTFLoader().loadAsync('models/sports-coupe.glb');
scene.add(gltf.scene);

const doorL = gltf.scene.getObjectByName('Door_L_Pivot');
const doorR = gltf.scene.getObjectByName('Door_R_Pivot');
const hood  = gltf.scene.getObjectByName('Hood_Pivot');
const spins = ['FL','FR','RL','RR'].map(t => gltf.scene.getObjectByName(`Wheel_${t}_Spin`));
```

### Named pivots (verified in the exported GLB)

| Node | Pivot position (m) | Opens with |
|---|---|---|
| `Hood_Pivot` | (0, 0.815, −0.920) — cowl hinge line | `rotation.x` −0.16 (closed, baked) → **+0.72** adds ≈41° lift |
| `Door_L_Pivot` | (−0.945, 0, −0.930) — A-pillar front edge | `rotation.y` → **−0.92** |
| `Door_R_Pivot` | (+0.945, 0, −0.930) | `rotation.y` → **+0.92** |
| `Wheel_FL/FR/RL/RR` | hub centres, e.g. FR (0.81, 0.347, −1.38) | child `*_Spin` rotates about axle X. Left parents carry `rotation.y = π`, so FL/RL spin with opposite sign to FR/RR |
| `SteeringWheel_Pivot` | (−0.38, 0.93, −0.50) on column axis | `rotation.z` (applied before the column tilt) |

Major groups: `Body` (`Body_Main`, `Roof_Panel`, `Grille_Front`, `Splitter_Front`,
`Taillight_Bar`, `Diffuser_Rear`, `Exhaust_L/R`, `WheelWell_*`, `RearHaunch_*`, vents),
`EngineBay`, `Headlight_L/R`, `Door_L/R_Pivot` (skin + frameless glass + mirror + door card),
`Interior` (`Dashboard`, `SteeringWheel_Pivot`, `CenterConsole`, `Seat_FL_Driver`,
`Seat_FR_Passenger`, `RearSeat`, pedals…), and the four `Wheel_*` assemblies
(tyre carcass, tread band, forged 5-spoke rim, drilled/slotted brake disc, static caliper).

Panel gaps are real geometry: hood and doors sit over black gap underlays with ~5–15 mm
perimeter gaps; the body silhouette has true wheel-arch cutouts with inboard wheel-well tubs.

## Materials & texture maps

Every textured material ships the full map set
`baseColor · normal · roughness · metallic · ao · clearcoat · clearcoatRoughness · emissive`.
In the standalone folders these are separate PNGs; in the GLB they follow the glTF
convention (metallicRoughness + occlusion share one packed **ORM** texture:
R = AO, G = roughness, B = metallic; clearcoat via `KHR_materials_clearcoat`).

**Colour spaces (Three.js viewer):**

| Map | Colour space |
|---|---|
| baseColor, emissive | sRGB (`SRGBColorSpace`) |
| normal, roughness, metallic, ao, clearcoat, clearcoatRoughness | Linear (`NoColorSpace`) |

All maps are seamless/tiling (periodic value-noise and periodic geometry), generated
procedurally — no baked lighting anywhere (AO maps are subtle surface/crevice detail only;
image-based lighting in the viewer comes from a RoomEnvironment PMREM, reflections only).

| Material (glTF name) | Highlights |
|---|---|
| `Paint_MetallicBlue_Clearcoat` | metallic-flake base × blue, orange-peel normal, clearcoat + clearcoat-roughness maps (4K master included) |
| `CarbonFiber_2x2Twill_Clearcoat` | 2×2 twill weave, per-tow fibre streaks, clearcoat (4K master included) |
| `BrushedAluminum` | long brushed streaks in base/roughness/normal |
| `Exhaust_PolishedTitanium` | brushed maps × low roughness factor |
| `Rubber_Sidewall` / `Rubber_Tread_Siped` | fine grain; tread has circumferential grooves + angled sipes (geometry band + normal) |
| `BrakeDisc_MachinedDrilledSlotted` | concentric machining grooves, drilled hole rings, slots; separate vent ring + hat |
| `Leather_Black_PebbleGrain` | pebble grain + crease network; physical stitching is instanced geometry on seats |
| `Grille_DiamondMesh` | diamond wire mesh pattern |
| `LED_Headlamp_Emissive` / `LED_TaillightBar_Emissive` | segmented emissive strips (DRL + full-width tail bar) |
| `Display_Emissive` | abstract instrument cluster / centre touchscreen graphics |
| `Glass_Tinted`, `Lens_SmokedPolycarbonate` | transparent tinted glazing (alpha 0.58 / 0.34), clearcoat |
| `DarkMetal_Trim`, `BlackTrim_Matte`, `BrakeCaliper_BluePaint`, `Carpet_Interior`, `Seatbelt_Webbing`, `Stitching_Thread`, `LED_Amber_Indicator` | untextured production trim |

GLB texture sizing (for the 22 MB budget): base/emissive maps are 2048px JPEG;
normal + ORM maps are 2048px PNG for paint/carbon and 1024px PNG for the rest.
The full 2K PNG masters and 1K mobile set are in the texture folders for closer work.

## Regenerating everything

```bash
cd sports-coupe
python3 tools/generate-textures.py --size 2048 --out textures            # 2K masters (~3 min)
python3 tools/generate-textures.py --size 4096 --out textures-4k --materials paint,carbon
python3 tools/postprocess-textures.py                                    # mobile + ORM + GLB prep
npm install                                                              # three + @gltf-transform
node tools/export-glb.mjs                                                # -> models/sports-coupe.glb
```

## Validation performed

- Viewer rendered headlessly from 7 angles (hero/front/side/rear/wheel/hood/interior) and
  inspected; defects found and fixed in the model (wheel-well tubs, dashboard/windshield
  clearance, cabin floor structure, roof form, vent/blade orientation, interior camera).
- GLB re-parsed after export: node/pivot names and translations verified
  (e.g. `Door_R_Pivot` at (0.945, 0, −0.93)), `KHR_materials_clearcoat` present,
  21 materials / 40 textures, bounding box 4.614 × 2.195 (incl. mirrors) × 1.175 m.
- Title/DUIs read ≈303 draw calls / ≈85k triangles in the live viewer.

## Notes & honest limitations

- The body is a precision procedural extrusion with bevelled shoulders — deliberately
  clean/stylised surfacing rather than a scanned or subdivision-sculpted show surface.
  Panel shut-lines, arches, aero parts, lights, wheels and brakes are modelled as
  separate named parts throughout.
- Interior lower structure sits on a real cabin floor pan in the body profile; the
  greenhouse is a tinted glass core with separate door glass, roof slab and pillars.
- No brand logos, badges, licence text or watermarks anywhere (tyre sidewalls and the
  number-plate recess are intentionally blank; dashboard graphics are abstract gauges).
