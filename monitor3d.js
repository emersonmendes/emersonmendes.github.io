/**
 * 3D CRT monitor (three.js), a progressive enhancement over the CSS monitor.
 *
 * The terminal is NOT redrawn: the real `.crt-screen` element (and the power /
 * language buttons) are moved into a CSS3DRenderer layer that follows the WebGL
 * camera, so index.js keeps working on the same DOM. The WebGL canvas sits on
 * top of that layer with `pointer-events: none`; the screen mesh writes alpha 0
 * (plus a little glare) so the DOM shows through the glass, and the rest of the
 * monitor hides it when it is turned away.
 *
 * Only on desktop viewports with WebGL; otherwise (mobile, no WebGL, CDN down)
 * the CSS monitor in index.html / index.css stays.
 *
 * Model units are the CSS pixels of the screen, with the screen centre at the
 * origin, x to the right, y up and z towards the viewer.
 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS3DRenderer, CSS3DObject } from "three/addons/renderers/CSS3DRenderer.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

// ---------------------------------------------------------------- dimensions

var SCREEN_W = 800;
var SCREEN_H = 600;
var SCREEN_R = 16;
var LIP = 30;            // sloped frame between the bezel front and the glass
var RECESS = 38;         // how deep the glass sits behind the bezel front
var BORDER_X = 72;
var BORDER_TOP = 70;
var CHIN = 150;          // bottom strip with the buttons

var OPEN_HW = SCREEN_W / 2 + LIP;
var OPEN_HH = SCREEN_H / 2 + LIP;
var BEZEL_HW = OPEN_HW + BORDER_X;
var BEZEL_TOP = OPEN_HH + BORDER_TOP;
var BEZEL_BOTTOM = -(OPEN_HH + CHIN);
var BEZEL_H = BEZEL_TOP - BEZEL_BOTTOM;
var FRONT_Z = RECESS;
var FRAME_DEPTH = 100;
var GROUND_Y = BEZEL_BOTTOM - 92; // the desk top: monitor and tower stand on it
var CHIN_Y = -(OPEN_HH + CHIN / 2);
var BODY_Z = -200;       // depth the camera orbits around

// PC tower, to the right of the monitor with its front roughly level with the bezel
var TOWER_W = 500;
var TOWER_H = 1180;
var TOWER_D = 1050;
var TOWER_X = BEZEL_HW + 140 + TOWER_W / 2;
var TOWER_Z = 0;
var TOWER_PANEL_Z = 22;                 // how far the raised centre of its front sticks out
var TOWER_BUTTONS_Y = 336;              // height of the power button, reset and LED above the desk
var TOWER_RESET_DX = 70;                // reset sits right of the power button, the LED left of it

// Office desk under both (about 110 × 64 cm at the monitor's scale) and the floor below it
var DESK_X0 = -1250;
var DESK_X1 = 1850;
var DESK_Z0 = -1160;
var DESK_Z1 = 620;
var DESK_H = 2060;
var DESK_TOP = 70;
var FLOOR_Y = GROUND_Y - DESK_H;

// Picture frame on the desk, right of the tower and turned towards whoever sits at it.
// Further back (or closer to the tower) and the tower hides it in the three-quarter view
var FRAME_X = 1440;
var FRAME_Z = 0;
var FRAME_TURN = -0.6;                  // towards the middle of the desk
var FRAME_LEAN = 0.2;                   // leaning back on its stand
var FRAME_PHOTO = "portrait.jpg";
var FRAME_PHOTO_W = 300;                // the photo's height follows the picture's own proportions
var FRAME_PHOTO_RATIO = 600 / 793;      // until the picture has loaded
var FRAME_MAT = 58;                     // white mat around the photo
var FRAME_BORDER = 34;                  // black moulding around the mat

// Keyboard on the desk in front of the monitor. Which keys it has, and where on the
// board, comes from Keyboard in index.js (in px = these units)
var KB_X = 0;
var KB_Z = 350;                         // centre of the keys
var KB_TILT = 0.12;                     // the back stands higher than the front
var KB_MARGIN = { side: 34, front: 30, back: 50 }; // case around the keys
var KB_FRONT_H = 30;                    // height of the bottom shell at the front edge
var KB_FRAME_H = 15;                    // top shell: the keys stand in wells this deep
var KB_KEY_H = 30;                      // keycap, from the bottom of its well
var KB_TRAVEL = 9;                      // how far a key goes down
var KB_CABLE_X = 300;                   // where the cable leaves the back of the case
var KEY_GAP = 1.5;                      // half the gap between two keys
var KEY_TOP = { side: 8.5, back: 6.5, front: 10.5 }; // flat top of a cap, measured from the edges of its place
var KEY_LIGHT = "#e3e0d7";              // keys that type
var KEY_DARK = "#b1aea4";               // the others
var KEY_INK = "#5d5a53";
var KEY_FONT = "px Helvetica, Arial, sans-serif";
/** Wells of the case, one per block of keys: corner points in key widths, y from the top row down. */
var KB_WELLS = (function () {
    var box = function (x, y, w, h) {
        return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    };
    return [
        box(0, 0, 1, 1), box(2, 0, 4, 1), box(6.5, 0, 4, 1), box(11, 0, 4, 1), box(15.5, 0, 3, 1),
        // main block: the bottom row has a blank on either side, between Ctrl and Alt
        [[0, 1.5], [15, 1.5], [15, 6.5], [13.5, 6.5], [13.5, 5.5], [12.5, 5.5], [12.5, 6.5], [2.5, 6.5], [2.5, 5.5], [1.5, 5.5], [1.5, 6.5], [0, 6.5]],
        box(15.5, 1.5, 3, 2),
        // arrows: an inverted T
        [[16.5, 4.5], [17.5, 4.5], [17.5, 5.5], [18.5, 5.5], [18.5, 6.5], [15.5, 6.5], [15.5, 5.5], [16.5, 5.5]],
        box(19, 1.5, 4, 5)
    ];
})();

var LANG_X = { en: 70, pt: 150, es: 230 };
var POWER_X = 420;
var POWER_LED_X = 366;
var POWER_SIZE = 46;

var COLOR_BEZEL = 0xcbc8bf;
var COLOR_BODY = 0xa6a69e;
var COLOR_BUTTON = 0xc4c1b8;
var COLOR_INK = "#7d7a72";
var LED_GREEN = 0x1cff3e;
var LED_AMBER = 0xffa000;
var LED_OFF = 0x6f726a;

var FOV = 35;
var MIN_DISTANCE = 700;  // closest the camera gets to the monitor's centre
var ZOOM_CLEAR = 240;    // closest the wheel brings it to what is under the pointer
// The orbit centre (dragged with the right button, moved by zooming at the pointer)
// stays in this ball around the desk and what stands on it: the scene cannot get lost
var ROAM_CENTRE = [(DESK_X0 + DESK_X1) / 2, (FLOOR_Y + GROUND_Y + TOWER_H) / 2, (DESK_Z0 + DESK_Z1) / 2];
var ROAM_RADIUS = 2200;
/** Double-click on a model → the view that zooms in on it. */
var PART_VIEW = { monitor: "front", keyboard: "keyboard", tower: "tower", frame: "frame" };
var CORNER_SEGMENTS = 8;

// ------------------------------------------------------------------ geometry

function roundedRect(path, x0, y0, x1, y1, r) {
    path.moveTo(x0 + r, y0);
    path.lineTo(x1 - r, y0);
    path.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
    path.lineTo(x1, y1 - r);
    path.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
    path.lineTo(x0 + r, y1);
    path.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
    path.lineTo(x0, y0 + r);
    path.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
    return path;
}

/** Points of a rounded rectangle at depth z, counter-clockwise seen from the front. */
function ring(halfW, top, bottom, r, z) {
    var corners = [
        [halfW - r, bottom + r, -Math.PI / 2],
        [halfW - r, top - r, 0],
        [-halfW + r, top - r, Math.PI / 2],
        [-halfW + r, bottom + r, Math.PI]
    ];
    var pts = [];
    corners.forEach(function (c) {
        for (var i = 0; i <= CORNER_SEGMENTS; i++) {
            var a = c[2] + (i / CORNER_SEGMENTS) * (Math.PI / 2);
            pts.push(new THREE.Vector3(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, z));
        }
    });
    return pts;
}

/**
 * Skin over a list of rings (front to back), smooth shaded. `inward` flips the
 * faces (for the lip around the screen); `capped` closes the first ring.
 */
function loft(rings, inward, capped) {
    var n = rings[0].length;
    var pos = [];
    var idx = [];
    rings.forEach(function (pts) {
        pts.forEach(function (p) {
            pos.push(p.x, p.y, p.z);
        });
    });
    for (var r = 0; r < rings.length - 1; r++) {
        for (var j = 0; j < n; j++) {
            var a = r * n + j, b = r * n + (j + 1) % n, c = a + n, d = b + n;
            if (inward) idx.push(a, b, c, b, d, c);
            else idx.push(a, c, b, b, c, d);
        }
    }
    if (capped) { // a fan around the middle of the first ring
        var middle = new THREE.Vector3();
        rings[0].forEach(function (p) {
            middle.add(p);
        });
        middle.divideScalar(n);
        pos.push(middle.x, middle.y, middle.z);
        for (var k = 0; k < n; k++) idx.push(rings.length * n, k, (k + 1) % n);
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
}

/** Canvas texture drawn in a w×h coordinate space (scale = pixels per unit). */
function canvasTexture(w, h, scale, draw) {
    var canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    var ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    draw(ctx);
    var tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
}

/** Something printed on the case: a flat, see-through plane just above the surface. */
function decal(w, h, draw) {
    var mat = new THREE.MeshStandardMaterial({
        map: canvasTexture(w, h, 4, draw),
        transparent: true,
        depthWrite: false,
        roughness: 0.7,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
    });
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

function label(text, w, h, font) {
    return decal(w, h, function (ctx) {
        ctx.fillStyle = COLOR_INK;
        ctx.font = font;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, w / 2, h / 2 + 1);
    });
}

// --------------------------------------------------------------------- model

var haloTexture = null;

/**
 * A LED on a front-facing surface at depth z, added to `parent`. Drawn unlit (no
 * tone mapping) so it stays saturated, with a soft halo (mesh.userData.halo) when lit;
 * Monitor3D.setLed() switches it.
 */
function buildLed(parent, x, y, z, radius) {
    haloTexture = haloTexture || canvasTexture(64, 64, 1, function (ctx) {
        var g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, "rgba(255, 255, 255, 0.9)");
        g.addColorStop(0.25, "rgba(255, 255, 255, 0.35)");
        g.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 64, 64);
    });
    var mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, 3, 20),
        new THREE.MeshBasicMaterial({ color: LED_OFF, toneMapped: false })
    );
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, y, z + 0.5);
    var halo = new THREE.Mesh(
        new THREE.PlaneGeometry(radius * 9, radius * 9),
        new THREE.MeshBasicMaterial({ map: haloTexture, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })
    );
    halo.position.set(x, y, z + 2.2);
    halo.raycast = function () {}; // light, not a thing: rays (Monitor3D.keyAt) go through
    mesh.userData.halo = halo;
    parent.add(mesh, halo);
    return mesh;
}

/**
 * Housing cross-sections, front to back: z, then how far the section is inset
 * from the bezel on the sides / top / bottom, and its corner radius. It tapers
 * towards the back while the underside stays flatter, like a CRT tube cover.
 */
var HOUSING = [
    [-50, 22, 22, 22, 46],
    [-132, 24, 24, 24, 52],
    [-187, 44, 48, 30, 70],
    [-312, 112, 122, 46, 90],
    [-442, 188, 200, 70, 100],
    [-532, 232, 250, 94, 100],
    [-582, 252, 272, 112, 92],
    [-590, 268, 288, 128, 80]
];
var BACK_Z = HOUSING[HOUSING.length - 1][0];

/** Housing section at any depth: { halfW, top, bottom, r } (flat sides between the radii). */
function housingAt(z) {
    for (var i = 0; i < HOUSING.length - 1; i++) {
        var a = HOUSING[i], b = HOUSING[i + 1];
        if (z <= a[0] && z >= b[0]) {
            var t = (a[0] - z) / (a[0] - b[0]);
            var mix = function (k) {
                return a[k] + (b[k] - a[k]) * t;
            };
            return { halfW: BEZEL_HW - mix(1), top: BEZEL_TOP - mix(2), bottom: BEZEL_BOTTOM + mix(3), r: mix(4) };
        }
    }
    return null;
}

/** Vent slots: dark strips lying on the top and on both sides of the housing. */
function buildVents() {
    var pos = [];
    var quad = function (a, b, c, d) {
        pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    };
    var SLOT = 8, PITCH = 19, LIFT = 0.6;
    for (var z = -215; z > -520; z -= PITCH) {
        var z2 = z - SLOT;
        // keep each slot within one segment of the housing, where the surface is flat
        var crossesSection = HOUSING.some(function (s) {
            return s[0] < z && s[0] > z2;
        });
        if (crossesSection) continue;
        var f = housingAt(z), g = housingAt(z2);
        var fw = (f.halfW - f.r) * 0.82, gw = (g.halfW - g.r) * 0.82;
        quad([-fw, f.top + LIFT, z], [fw, f.top + LIFT, z], [gw, g.top + LIFT, z2], [-gw, g.top + LIFT, z2]);
        if (z < -430) continue; // the sides are not vented all the way back
        var span = function (h) {
            var lo = h.bottom + h.r, hi = h.top - h.r;
            return [lo + (hi - lo) * 0.2, lo + (hi - lo) * 0.85];
        };
        var fy = span(f), gy = span(g);
        [1, -1].forEach(function (side) {
            var fx = side * (f.halfW + LIFT), gx = side * (g.halfW + LIFT);
            var q = [[fx, fy[0], z], [gx, gy[0], z2], [gx, gy[1], z2], [fx, fy[1], z]];
            if (side < 0) q.reverse(); // keep the face pointing outwards
            quad(q[0], q[1], q[2], q[3]);
        });
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        color: 0x23231f,
        roughness: 0.9,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
    }));
}

function backSticker() {
    var w = 230, h = 130;
    var mesh = decal(w, h, function (ctx) {
        ctx.fillStyle = "#e9e7e0";
        ctx.beginPath();
        ctx.roundRect(0, 0, w, h, 5);
        ctx.fill();
        ctx.fillStyle = "#333";
        ctx.font = "bold 15px Helvetica, Arial, sans-serif";
        ctx.fillText("emersonmendes", 12, 24);
        ctx.font = "9px Helvetica, Arial, sans-serif";
        ctx.fillText("COLOR MONITOR  ·  MODEL EM-800", 12, 42);
        ctx.fillText("AC 100-240V ~ 50/60Hz 1.5A", 12, 56);
        ctx.fillText("S/N 19900101-0001", 12, 70);
        for (var x = 12, i = 0; x < w - 14; i++) { // barcode
            var bar = 1 + ((i * 7) % 3);
            ctx.fillRect(x, 84, bar, 32);
            x += bar + 1 + ((i * 5) % 3);
        }
    });
    mesh.rotation.y = Math.PI;
    return mesh;
}

function buildMonitor(leds, buttons) {
    var group = new THREE.Group();
    var bezelMat = new THREE.MeshStandardMaterial({ color: COLOR_BEZEL, roughness: 0.6 });
    var bodyMat = new THREE.MeshStandardMaterial({ color: COLOR_BODY, roughness: 0.68 });
    var buttonMat = new THREE.MeshStandardMaterial({ color: COLOR_BUTTON, roughness: 0.32 });
    var gapMat = new THREE.MeshStandardMaterial({ color: 0x55534e, roughness: 0.9 });

    var add = function (mesh, cast) {
        mesh.castShadow = !!cast;
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
    };

    // Front frame: rounded slab with the screen opening cut out
    var bevel = 10;
    var shape = roundedRect(new THREE.Shape(), -BEZEL_HW + bevel, BEZEL_BOTTOM + bevel, BEZEL_HW - bevel, BEZEL_TOP - bevel, 30);
    shape.holes.push(roundedRect(new THREE.Path(), -OPEN_HW, -OPEN_HH, OPEN_HW, OPEN_HH, 34));
    var frame = add(new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {
        depth: FRAME_DEPTH - 2 * bevel,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 5,
        curveSegments: 16
    }), bezelMat), true);
    frame.position.z = FRONT_Z - FRAME_DEPTH + bevel;

    // Lip: slopes from the opening down to the glass
    add(new THREE.Mesh(loft([
        ring(OPEN_HW, OPEN_HH, -OPEN_HH, 34, FRONT_Z),
        ring(OPEN_HW - 8, OPEN_HH - 8, -OPEN_HH + 8, 28, FRONT_Z - 6),
        ring(SCREEN_W / 2 - 1, SCREEN_H / 2 - 1, -SCREEN_H / 2 + 1, SCREEN_R - 1, 1)
    ], true), bezelMat), false);

    // Housing behind the frame, closed by a flat cap at the back
    add(new THREE.Mesh(loft(HOUSING.map(function (s) {
        var h = housingAt(s[0]);
        return ring(h.halfW, h.top, h.bottom, h.r, s[0]);
    }), false), bodyMat), true);
    add(buildVents(), false);

    var back = housingAt(BACK_Z);
    var capHW = back.halfW, capTop = back.top, capBottom = back.bottom;
    var cap = add(new THREE.Mesh(
        new THREE.ShapeGeometry(roundedRect(new THREE.Shape(), -capHW, capBottom, capHW, capTop, back.r), 16),
        bodyMat
    ), false);
    cap.rotation.y = Math.PI;
    cap.position.z = BACK_Z;

    var sticker = backSticker();
    sticker.position.set(0, (capTop + capBottom) / 2 + 30, BACK_Z - 0.5);
    add(sticker, false);

    // Stand: round foot rising into a neck under the housing
    var profile = [
        [0, 0], [246, 0], [258, 5], [262, 13], [257, 21], [228, 28], [176, 37],
        [140, 50], [124, 70], [120, 100], [120, 150]
    ].map(function (p) {
        return new THREE.Vector2(p[0], p[1]);
    });
    var stand = add(new THREE.Mesh(new THREE.LatheGeometry(profile, 72), bodyMat), true);
    stand.position.set(0, GROUND_Y, BODY_Z + 10);
    stand.scale.z = 0.92;

    // Power button (square, like the reference) with its LED
    var gap = add(new THREE.Mesh(
        new THREE.ShapeGeometry(roundedRect(new THREE.Shape(), -27, -27, 27, 27, 9), 8),
        gapMat
    ), false);
    gap.position.set(POWER_X, CHIN_Y, FRONT_Z + 0.2);

    var half = POWER_SIZE / 2 - 2;
    buttons.power = add(new THREE.Mesh(new THREE.ExtrudeGeometry(
        roundedRect(new THREE.Shape(), -half, -half, half, half, 6),
        { depth: 4, bevelEnabled: true, bevelThickness: 2, bevelSize: 2, bevelSegments: 3, curveSegments: 8 }
    ), buttonMat), false);
    buttons.power.position.set(POWER_X, CHIN_Y, FRONT_Z);

    var icon = decal(30, 30, function (ctx) {
        ctx.strokeStyle = COLOR_INK;
        ctx.lineWidth = 2.6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(15, 6);
        ctx.lineTo(15, 14);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(15, 16, 8, -Math.PI / 2 + 0.7, -Math.PI / 2 - 0.7 + Math.PI * 2);
        ctx.stroke();
    });
    icon.position.set(0, 0, 6.3);
    buttons.power.add(icon);

    var led = function (x, y, radius) {
        return buildLed(group, x, y, FRONT_Z, radius);
    };
    leds.power = led(POWER_LED_X, CHIN_Y, 5);

    // Language keys: glossy ovals with a label and a small LED each
    var oval = new THREE.SphereGeometry(1, 32, 16);
    var ovalGap = new THREE.CircleGeometry(1, 40);
    Object.keys(LANG_X).forEach(function (code) {
        var x = LANG_X[code];
        var hole = add(new THREE.Mesh(ovalGap, gapMat), false);
        hole.scale.set(30, 15.5, 1);
        hole.position.set(x, CHIN_Y, FRONT_Z + 0.2);

        var keyMesh = add(new THREE.Mesh(oval, buttonMat), false);
        keyMesh.scale.set(27, 12.5, 7);
        keyMesh.position.set(x, CHIN_Y, FRONT_Z);
        buttons[code] = keyMesh;

        var text = label(code.toUpperCase(), 44, 18, "bold 14px Helvetica, Arial, sans-serif");
        text.position.set(x, CHIN_Y - 30, FRONT_Z + 0.3);
        add(text, false);

        leds[code] = led(x, CHIN_Y + 28, 3.4);
    });

    var brand = label("emersonmendes", 190, 26, "bold 19px Helvetica, Arial, sans-serif");
    brand.position.set(-BEZEL_HW + 150, CHIN_Y, FRONT_Z + 0.3);
    add(brand, false);

    return group;
}

/**
 * The screen: an opaque pass that *replaces* the canvas pixels with (glare, alpha),
 * premultiplied. Alpha 0 lets the terminal DOM underneath show through; the edges
 * are darkened and reflections are added on top, as if the glass were convex.
 */
function buildScreen() {
    var mat = new THREE.ShaderMaterial({
        blending: THREE.NoBlending,
        uniforms: {
            uHalf: { value: new THREE.Vector2(SCREEN_W / 2, SCREEN_H / 2) },
            uMap: { value: null },    // picture of the terminal (see ScreenTexture)…
            uUseMap: { value: 0 }     // …drawn instead of letting the DOM show through
        },
        vertexShader: [
            "varying vec3 vWorld;",
            "varying vec2 vXY;",
            "void main() {",
            "    vXY = position.xy;",
            "    vec4 world = modelMatrix * vec4(position, 1.0);",
            "    vWorld = world.xyz;",
            "    gl_Position = projectionMatrix * viewMatrix * world;",
            "}"
        ].join("\n"),
        fragmentShader: [
            "uniform vec2 uHalf;",
            "uniform sampler2D uMap;",
            "uniform float uUseMap;",
            "varying vec3 vWorld;",
            "varying vec2 vXY;",
            "float blob(vec2 p, vec2 center, vec2 size) {",
            "    vec2 d = (p - center) / size;",
            "    return exp(-dot(d, d));",
            "}",
            "void main() {",
            "    vec2 q = vXY / uHalf;",
            "    vec3 N = normalize(vec3(q * 0.11, 1.0));", // the tube bulges a little
            "    vec3 V = normalize(cameraPosition - vWorld);",
            "    vec3 R = reflect(-V, N);",
            "    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);",
            "    vec2 p = R.xy / max(R.z, 0.05);",
            "    float lights = 0.07 * blob(p, vec2(0.58, 0.42), vec2(0.24, 0.32))",
            "                 + 0.035 * blob(p, vec2(-0.7, 0.45), vec2(0.2, 0.28));",
            "    float glare = lights * step(0.0, R.z) + 0.55 * fresnel + 0.01;",
            "    float edge = pow(pow(abs(q.x), 5.0) + pow(abs(q.y), 5.0), 0.2);",
            "    float shade = 0.4 * smoothstep(0.7, 1.02, edge);",
            "    vec4 glass = vec4(vec3(0.82, 0.9, 1.0) * glare, clamp(shade + glare * 0.6, 0.0, 1.0));",
            "    if (uUseMap > 0.5) {",
            "        vec3 picture = texture2D(uMap, q * 0.5 + 0.5).rgb;",
            "        gl_FragColor = vec4(picture * (1.0 - glass.a) + glass.rgb, 1.0);", // same compositing the browser does
            "    } else {",
            "        gl_FragColor = glass;",
            "    }",
            "}"
        ].join("\n")
    });
    return new THREE.Mesh(
        new THREE.ShapeGeometry(roundedRect(new THREE.Shape(), -SCREEN_W / 2, -SCREEN_H / 2, SCREEN_W / 2, SCREEN_H / 2, SCREEN_R), 12),
        mat
    );
}

/**
 * Fallback for GPUs whose driver draws 3D-transformed HTML wrong (see
 * Monitor3D.brokenPerspective): a picture of the terminal, kept up to date, that the
 * screen mesh shows in place of the real one. The picture is the real
 * .crt-screen markup with index.css, rendered by the browser as an SVG <foreignObject>
 * image and copied to a canvas texture.
 */
var ScreenTexture = {
    SCALE: 2,
    DELAY_MS: 60,
    canvas: null,
    texture: null,
    css: null,
    /** Number of pictures taken so far. */
    version: 0,
    busy: false,
    dirty: false,
    timer: null,

    init: function () {
        var canvas = document.createElement("canvas");
        canvas.width = SCREEN_W * ScreenTexture.SCALE;
        canvas.height = SCREEN_H * ScreenTexture.SCALE;
        var ctx = canvas.getContext("2d");
        ctx.fillStyle = "#050505";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        var texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.NoColorSpace; // the shader writes the pixels as they are
        texture.anisotropy = 8;
        ScreenTexture.canvas = canvas;
        ScreenTexture.texture = texture;
    },

    /** Starts keeping the picture in sync with the terminal (once). */
    watch: function (screen) {
        if (ScreenTexture.screen) return;
        ScreenTexture.screen = screen;
        new MutationObserver(ScreenTexture.request).observe(screen, {
            childList: true, subtree: true, characterData: true, attributes: true
        });
        document.getElementById("crt-content").addEventListener("scroll", ScreenTexture.request);
        fetch("index.css").then(function (res) {
            return res.text();
        }).then(function (css) {
            ScreenTexture.css = css;
            ScreenTexture.request();
        });
    },

    request: function () {
        if (ScreenTexture.timer) return;
        ScreenTexture.timer = setTimeout(function () {
            ScreenTexture.timer = null;
            ScreenTexture.take();
        }, ScreenTexture.DELAY_MS);
    },

    /**
     * The screen as a standalone SVG document, in a data: URL. The page's stylesheet
     * goes along (an image cannot load it), with the page-level rules neutralised.
     */
    url: function () {
        if (!ScreenTexture.head) {
            var css = ScreenTexture.css.replace(/]]>/g, "") +
                "*, *::before, *::after { animation: none !important; transition: none !important; }" +
                "body { display: block !important; position: static !important; width: 800px; height: 600px;" +
                " min-height: 0 !important; margin: 0 !important; padding: 0 !important; overflow: hidden; background: none !important; }" +
                ".crt-content { overflow: hidden !important; }";
            ScreenTexture.head = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
                "<svg xmlns='http://www.w3.org/2000/svg' width='" + SCREEN_W * ScreenTexture.SCALE + "' height='" + SCREEN_H * ScreenTexture.SCALE +
                "' viewBox='0 0 " + SCREEN_W + " " + SCREEN_H + "'><foreignObject width='" + SCREEN_W + "' height='" + SCREEN_H + "'>" +
                "<body xmlns='http://www.w3.org/1999/xhtml' class='is-3d'><style><![CDATA[" + css + "]]></style>"
            );
        }
        var clone = ScreenTexture.screen.cloneNode(true);
        clone.removeAttribute("style"); // its place in the 3D scene
        // a clone forgets how far it was scrolled
        var scrolled = document.getElementById("crt-content").scrollTop;
        var consoleEl = clone.querySelector("#console");
        if (consoleEl && scrolled) consoleEl.style.transform = "translateY(" + -scrolled + "px)";
        return ScreenTexture.head + encodeURIComponent(new XMLSerializer().serializeToString(clone) + "</body></foreignObject></svg>");
    },

    take: function () {
        if (!ScreenTexture.css || !Monitor3D.enabled) return;
        if (ScreenTexture.busy) {
            ScreenTexture.dirty = true; // take another one when this is done
            return;
        }
        ScreenTexture.busy = true;
        var done = function () {
            ScreenTexture.busy = false;
            if (ScreenTexture.dirty) {
                ScreenTexture.dirty = false;
                ScreenTexture.request();
            }
        };
        var img = new Image();
        img.onload = function () {
            var canvas = ScreenTexture.canvas;
            var ctx = canvas.getContext("2d");
            ctx.fillStyle = "#050505";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            ScreenTexture.texture.needsUpdate = true;
            ScreenTexture.version++;
            Monitor3D.requestRender();
            done();
        };
        img.onerror = done;
        img.src = ScreenTexture.url();
    }
};

// --------------------------------------------------------------------- tower

/** Front of the tower, drawn flat: drive bays, floppy drive, power button plate and USB ports. */
function towerFascia(w, h) {
    return canvasTexture(w, h, 3, function (ctx) {
        var LINE = "rgba(70, 70, 64, 0.55)";
        ctx.fillStyle = "#d9d9d5";
        ctx.fillRect(0, 0, w, h);
        // gap between two panels: a dark line with a lit edge under it
        var seam = function (x0, y, x1) {
            ctx.fillStyle = LINE;
            ctx.fillRect(x0, y - 1, x1 - x0, 2);
            ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
            ctx.fillRect(x0, y + 1, x1 - x0, 1.2);
        };
        var frame = function (x, y, fw, fh, r) {
            ctx.strokeStyle = LINE;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.roundRect(x, y, fw, fh, r);
            ctx.stroke();
        };
        var blob = function (x, y, rx, ry, color) {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
            ctx.fill();
        };

        // CD-ROM drive: tray, two holes and the eject button
        frame(12, 14, w - 24, 100, 3);
        frame(18, 20, w - 36, 52, 2);
        blob(148, 92, 2.6, 2.6, "#4a4a45");
        blob(216, 92, 2.6, 2.6, "#4a4a45");
        frame(336, 84, 50, 16, 2);
        // three blank 5.25" covers
        [124, 242, 360, 478].forEach(function (y) {
            seam(0, y, w);
        });
        // 3.5" bay cover and the floppy drive
        frame(30, 498, w - 60, 78, 2);
        frame(30, 582, w - 60, 112, 2);
        ctx.fillStyle = "#c3c3be";
        ctx.beginPath();
        ctx.ellipse(w / 2, 610, 38, 28, 0, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = "#262624";
        ctx.beginPath();
        ctx.roundRect(56, 598, w - 112, 12, 3);
        ctx.fill();
        blob(132, 646, 9, 4, "#44604a");
        blob(296, 646, 20, 6, "#2d2f36");
        // lower door: the power button sits on a dark plate across its top edge
        seam(30, 764, w - 30);
        ctx.fillStyle = "#1f2128";
        ctx.beginPath();
        ctx.roundRect(w / 2 - 100, 734, 200, 60, 30);
        ctx.fill();
        // USB ports
        ctx.fillStyle = "#c6c6c1";
        ctx.fillRect(w / 2 - 25, 930, 50, 50);
        frame(w / 2 - 25, 930, 50, 50, 2);
        ctx.fillStyle = "#3a3a38";
        ctx.fillRect(w / 2 - 15, 941, 30, 9);
        ctx.fillRect(w / 2 - 15, 960, 30, 9);
    });
}

/** Back of the tower: power supply with its fan, the I/O plate and the expansion slots. */
function towerBack(w, h) {
    return canvasTexture(w, h, 2, function (ctx) {
        ctx.fillStyle = "#b9bbb8";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "rgba(60, 62, 60, 0.6)";
        ctx.lineWidth = 2;
        ctx.strokeRect(30, 40, w - 60, 250); // power supply
        for (var r = 90; r > 10; r -= 16) {
            ctx.beginPath();
            ctx.arc(w / 2 - 60, 165, r, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.fillStyle = "#2c2d2c";
        ctx.fillRect(w - 130, 110, 70, 55);  // power socket
        ctx.fillRect(w - 120, 200, 50, 30);  // switch
        ctx.fillStyle = "#8f9290";
        ctx.fillRect(40, 340, 120, 330);     // I/O plate
        ctx.fillStyle = "#2c2d2c";
        [370, 420, 480, 540, 600].forEach(function (y) {
            ctx.fillRect(60, y, 80, 28);
        });
        for (var y = 720; y < 1020; y += 44) { // expansion slot covers
            ctx.strokeRect(40, y, w - 80, 34);
        }
    });
}

/**
 * Beige-box PC tower. Its power button, reset button and LED work (see Computer in
 * index.js); the rest is decoration. Built around its own origin: x centred,
 * y up from the base, z = 0 at the front of the case (the fascia sticks out a little).
 */
function buildTower(leds, buttons) {
    var group = new THREE.Group();
    group.name = "tower";
    var plastic = new THREE.MeshStandardMaterial({ color: 0xd9d9d5, roughness: 0.6 });
    var metal = new THREE.MeshStandardMaterial({ color: 0xcdcdc8, roughness: 0.5, metalness: 0.15 });
    var add = function (mesh, x, y, z) {
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
    };
    var BEZEL = 50;                    // depth of the plastic front
    var PANEL_W = 420, PANEL_H = 1040; // the raised centre of the front
    var PANEL_Y = 60;                  // its bottom edge
    var PANEL_Z = TOWER_PANEL_Z;

    add(new THREE.Mesh(new THREE.BoxGeometry(TOWER_W - 20, TOWER_H - 30, TOWER_D - BEZEL), metal),
        0, (TOWER_H - 30) / 2, -BEZEL - (TOWER_D - BEZEL) / 2);
    add(new THREE.Mesh(new THREE.BoxGeometry(TOWER_W, TOWER_H - 50, BEZEL), plastic), 0, (TOWER_H - 50) / 2, -BEZEL / 2);

    // ribbed strips down both sides of the front
    var rib = new THREE.BoxGeometry(4, TOWER_H - 70, 6);
    [-1, 1].forEach(function (side) {
        for (var i = 0; i < 5; i++) {
            add(new THREE.Mesh(rib, plastic), side * (TOWER_W / 2 - 6 - i * 8), (TOWER_H - 50) / 2, 3);
        }
    });

    add(new THREE.Mesh(new THREE.BoxGeometry(PANEL_W, PANEL_H, PANEL_Z), plastic), 0, PANEL_Y + PANEL_H / 2, PANEL_Z / 2);
    var fascia = add(new THREE.Mesh(
        new THREE.PlaneGeometry(PANEL_W, PANEL_H),
        new THREE.MeshStandardMaterial({ map: towerFascia(PANEL_W, PANEL_H), roughness: 0.6 })
    ), 0, PANEL_Y + PANEL_H / 2, PANEL_Z + 0.4);
    fascia.castShadow = false;

    // arched cap over the front, running back along the top
    var cap = new THREE.Shape();
    cap.moveTo(-230, 0);
    cap.lineTo(230, 0);
    cap.lineTo(230, 34);
    cap.quadraticCurveTo(0, 116, -230, 34);
    cap.closePath();
    add(new THREE.Mesh(new THREE.ExtrudeGeometry(cap, {
        depth: TOWER_D + PANEL_Z + 2, bevelEnabled: true, bevelThickness: 3, bevelSize: 3, bevelSegments: 2, curveSegments: 20
    }), plastic), 0, PANEL_Y + PANEL_H - 4, -TOWER_D);

    // rounded skirt under the front
    var skirt = new THREE.Shape();
    skirt.moveTo(-PANEL_W / 2, 0);
    skirt.lineTo(PANEL_W / 2, 0);
    skirt.lineTo(PANEL_W / 2, -18);
    skirt.quadraticCurveTo(0, -62, -PANEL_W / 2, -18);
    skirt.closePath();
    add(new THREE.Mesh(new THREE.ExtrudeGeometry(skirt, { depth: PANEL_Z, bevelEnabled: false, curveSegments: 20 }), plastic),
        0, PANEL_Y + 2, 0);

    // on the dark plate drawn on the fascia: round power button, small reset button, power LED
    var glossy = new THREE.MeshStandardMaterial({ color: 0xe4e4df, roughness: 0.3 });
    var dome = new THREE.SphereGeometry(1, 32, 16);
    buttons.pcPower = add(new THREE.Mesh(dome, glossy), 0, TOWER_BUTTONS_Y, PANEL_Z);
    buttons.pcPower.scale.set(44, 44, 20);
    buttons.pcReset = add(new THREE.Mesh(dome, glossy), TOWER_RESET_DX, TOWER_BUTTONS_Y, PANEL_Z);
    buttons.pcReset.scale.set(13, 13, 8);
    leds.pc = buildLed(group, -TOWER_RESET_DX, TOWER_BUTTONS_Y, PANEL_Z + 0.4, 6);

    var back = add(new THREE.Mesh(
        new THREE.PlaneGeometry(TOWER_W - 40, TOWER_H - 60),
        new THREE.MeshStandardMaterial({ map: towerBack(TOWER_W - 40, TOWER_H - 60), roughness: 0.5, metalness: 0.2 })
    ), 0, (TOWER_H - 30) / 2, -TOWER_D - 0.5);
    back.rotation.y = Math.PI;
    back.castShadow = false;

    group.position.set(TOWER_X, GROUND_Y, TOWER_Z);
    return group;
}

// ---------------------------------------------------------------------- desk

/** Office desk: laminate top on two metal legs, a modesty panel and a two-drawer unit. */
function buildDesk() {
    var group = new THREE.Group();
    group.name = "desk";
    var laminate = new THREE.MeshStandardMaterial({ color: 0xc3c7cd, roughness: 0.5 });
    var steel = new THREE.MeshStandardMaterial({ color: 0x8d9197, roughness: 0.45, metalness: 0.35 });
    var pale = new THREE.MeshStandardMaterial({ color: 0xdfe2e6, roughness: 0.45 });
    var chrome = new THREE.MeshStandardMaterial({ color: 0xd0d2d4, roughness: 0.2, metalness: 0.9 });
    var add = function (mesh, x, y, z) {
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
    };
    var box = function (w, h, d) {
        return new THREE.BoxGeometry(w, h, d);
    };
    var w = DESK_X1 - DESK_X0, d = DESK_Z1 - DESK_Z0;
    var cx = (DESK_X0 + DESK_X1) / 2, cz = (DESK_Z0 + DESK_Z1) / 2;
    var under = GROUND_Y - DESK_TOP; // underside of the top

    // top: a slab with softened edges, laid flat
    var top = add(new THREE.Mesh(new THREE.ExtrudeGeometry(
        roundedRect(new THREE.Shape(), -w / 2 + 4, -d / 2 + 4, w / 2 - 4, d / 2 - 4, 14),
        { depth: DESK_TOP - 8, bevelEnabled: true, bevelThickness: 4, bevelSize: 4, bevelSegments: 3, curveSegments: 8 }
    ), laminate), cx, under + 4, cz);
    top.rotation.x = -Math.PI / 2;

    // legs: a flat column on a long foot, with a rail under the top
    var FOOT_H = 80;
    var legH = under - FLOOR_Y - FOOT_H;
    var legXs = [DESK_X0 + 240, DESK_X1 - 240];
    legXs.forEach(function (x) {
        add(new THREE.Mesh(box(110, legH, 560), steel), x, FLOOR_Y + FOOT_H + legH / 2, cz - 80);
        add(new THREE.Mesh(box(110, 50, d - 320), steel), x, under - 25, cz);
        add(new THREE.Mesh(box(150, FOOT_H, d - 260), steel), x, FLOOR_Y + FOOT_H / 2, cz);
        [-1, 1].forEach(function (end) { // plastic tips
            add(new THREE.Mesh(box(158, FOOT_H + 6, 130), pale), x, FLOOR_Y + FOOT_H / 2 + 3, cz + end * (d - 260) / 2);
        });
    });
    add(new THREE.Mesh(box(legXs[1] - legXs[0] - 110, 430, 22), steel), cx, under - 215, cz - 300);

    // drawer unit hanging under the right side
    var DW = 880, DH = 520, DD = 1250;
    var dx = legXs[1] - 75 - DW / 2;
    var dFront = cz + 120 + DD / 2;
    add(new THREE.Mesh(box(DW, DH, DD), steel), dx, under - DH / 2, dFront - DD / 2);
    [0, 1].forEach(function (i) {
        var y = under - 10 - 120 - i * 250;
        add(new THREE.Mesh(box(DW - 24, 240, 24), pale), dx, y, dFront + 12);
        // handle: a bar with a bow hanging under it
        var bar = add(new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 300, 12), pale), dx + 60, y + 30, dFront + 52);
        bar.rotation.z = Math.PI / 2;
        var bow = add(new THREE.Mesh(new THREE.TorusGeometry(150, 13, 10, 32, Math.PI), pale), dx + 60, y + 30, dFront + 52);
        bow.rotation.z = Math.PI;
        bow.scale.y = 0.42;
        [-1, 1].forEach(function (side) {
            add(new THREE.Mesh(box(26, 26, 30), pale), dx + 60 + side * 150, y + 30, dFront + 38);
        });
    });
    var lock = add(new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 12, 20), chrome), dx - 250, under - 110, dFront + 28);
    lock.rotation.x = Math.PI / 2;

    return group;
}

// --------------------------------------------------------------- picture frame

/**
 * Picture frame like the ones sold for 10 × 15 cm photos: black moulding, white
 * mat, the photo (FRAME_PHOTO) behind it and a cardboard easel at the back.
 * It leans back on the easel. group.userData.photo is the mesh showing the photo.
 */
function buildFrame() {
    var group = new THREE.Group();
    group.name = "frame";
    var DEPTH = 30;                    // moulding, front to back
    var BACK = 6;                      // thickness of the backing board
    var EASEL_Y = 0.62;                // where the easel is hinged, as a share of the height
    var EASEL_SPREAD = 150;            // how far behind the frame its foot stands
    var black = new THREE.MeshStandardMaterial({ color: 0x17171a, roughness: 0.35 });
    var card = new THREE.MeshStandardMaterial({ color: 0xb08a5a, roughness: 0.9 });
    var paper = new THREE.MeshStandardMaterial({ color: 0xf4f3ef, roughness: 0.85 });
    var body = new THREE.Group();      // everything that leans; origin on the bottom back edge
    var add = function (parent, mesh, x, y, z) {
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    };
    var rect = function (path, hw, hh) {
        path.moveTo(-hw, -hh);
        path.lineTo(hw, -hh);
        path.lineTo(hw, hh);
        path.lineTo(-hw, hh);
        path.closePath();
        return path;
    };
    /** Sizes that depend on the photo's proportions; called again once the picture is known. */
    var layout = function (ratio) {
        var photoH = FRAME_PHOTO_W / ratio;
        var matHW = FRAME_PHOTO_W / 2 + FRAME_MAT, matHH = photoH / 2 + FRAME_MAT;
        var hw = matHW + FRAME_BORDER, hh = matHH + FRAME_BORDER;
        var tall = hh * 2;
        while (body.children.length) body.remove(body.children[0]);
        while (group.children.length) group.remove(group.children[0]);

        // (the bevel adds 3 on every side, so the shape is drawn that much smaller)
        var moulding = rect(new THREE.Shape(), hw - 3, hh - 3);
        moulding.holes.push(rect(new THREE.Path(), matHW + 3, matHH + 3));
        add(body, new THREE.Mesh(new THREE.ExtrudeGeometry(moulding, {
            depth: DEPTH - 6, bevelEnabled: true, bevelThickness: 3, bevelSize: 3, bevelSegments: 2
        }), black), 0, hh, 3);
        // inside it, back to front: backing board, mat with the photo in its window, glass
        add(body, new THREE.Mesh(new THREE.BoxGeometry(matHW * 2, matHH * 2, BACK), card), 0, hh, 3 + BACK / 2);
        var mat = rect(new THREE.Shape(), matHW, matHH);
        mat.holes.push(rect(new THREE.Path(), FRAME_PHOTO_W / 2, photoH / 2));
        var matMesh = add(body, new THREE.Mesh(new THREE.ExtrudeGeometry(mat, { depth: 3, bevelEnabled: false }), paper), 0, hh, 12);
        matMesh.castShadow = false; // too thin for the shadow map: it would speckle the photo's edge
        var photo = add(body, new THREE.Mesh(new THREE.PlaneGeometry(FRAME_PHOTO_W + 4, photoH + 4), photoMaterial), 0, hh, 12.5);
        photo.castShadow = false;
        var glass = add(body, new THREE.Mesh(new THREE.PlaneGeometry(matHW * 2, matHH * 2), glassMaterial), 0, hh, 17);
        glass.castShadow = glass.receiveShadow = false;

        // easel: a strip of card from its hinge on the back down to the desk
        var hinge = new THREE.Vector3(0, tall * EASEL_Y * Math.cos(FRAME_LEAN), -tall * EASEL_Y * Math.sin(FRAME_LEAN));
        var foot = new THREE.Vector3(0, 2, hinge.z - EASEL_SPREAD);
        var easel = add(group, new THREE.Mesh(new THREE.BoxGeometry(120, hinge.distanceTo(foot), 4), card),
            0, (hinge.y + foot.y) / 2, (hinge.z + foot.z) / 2);
        easel.rotation.x = Math.atan2(hinge.z - foot.z, hinge.y - foot.y);

        group.add(body);
        group.userData.photo = photo;
        group.userData.size = { w: hw * 2, h: tall };
    };

    var photoMaterial = new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.6 });
    var glassMaterial = new THREE.MeshStandardMaterial({
        color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.07, depthWrite: false
    });
    body.rotation.x = -FRAME_LEAN;
    layout(FRAME_PHOTO_RATIO);

    new THREE.TextureLoader().load(FRAME_PHOTO, function (tex) {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        photoMaterial.map = tex;
        photoMaterial.color.setHex(0xffffff);
        photoMaterial.needsUpdate = true;
        var ratio = tex.image.width / tex.image.height;
        if (Math.abs(ratio - FRAME_PHOTO_RATIO) > 0.001) layout(ratio);
        group.userData.loaded = true;
        Monitor3D.requestRender();
    });

    group.position.set(FRAME_X, GROUND_Y, FRAME_Z);
    group.rotation.y = FRAME_TURN;
    return group;
}

// ------------------------------------------------------------------ keyboard

/** An arrow ("←", "↑", "→" or "↓") drawn around (x, y): fonts disagree about these. */
function drawArrow(ctx, arrow, x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate({ "→": 0, "↓": 0.5, "←": 1, "↑": 1.5 }[arrow] * Math.PI);
    ctx.lineWidth = size * 0.16;
    ctx.beginPath();
    ctx.moveTo(-size / 2, 0);
    ctx.lineTo(size * 0.2, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size * 0.08, -size * 0.3);
    ctx.lineTo(size * 0.08, size * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

/**
 * What is printed on the keys, drawn flat in the layout's own coordinates: one
 * texture for the whole board, and each cap shows the piece under it (see keycap).
 */
function keyLegends(keys, w, h) {
    var byCode = window.Keyboard.byCode;
    return canvasTexture(w, h, 3, function (ctx) {
        ctx.fillStyle = KEY_LIGHT;
        ctx.fillRect(0, 0, w, h);
        keys.forEach(function (key) {
            ctx.fillStyle = key.dark ? KEY_DARK : KEY_LIGHT;
            ctx.fillRect(key.x, key.y, key.w, key.h);
        });
        ctx.fillStyle = ctx.strokeStyle = KEY_INK;
        var write = function (text, x, y, size, baseline) {
            if (/^[←↑→↓]$/.test(text)) {
                drawArrow(ctx, text, x + size * 0.6, baseline === "top" ? y + size * 0.6 : y - size * 0.5, size * 1.1);
                return;
            }
            ctx.font = "bold " + size + KEY_FONT;
            ctx.textBaseline = baseline;
            ctx.fillText(text, x, y);
        };
        keys.forEach(function (key) {
            // the flat top of the cap
            var x0 = key.x + KEY_TOP.side + 3, x1 = key.x + key.w - KEY_TOP.side - 3;
            var y0 = key.y + KEY_TOP.back + 3, y1 = key.y + key.h - KEY_TOP.front - 2;
            if (!key.chars) {
                if (/^[←↑→↓]$/.test(key.legend)) drawArrow(ctx, key.legend, (x0 + x1) / 2, (y0 + y1) / 2, 17);
                else write(key.legend, x0, y0, 8.5, "top");
                return;
            }
            var lower = key.chars.charAt(0), upper = key.chars.charAt(1);
            if (key.nav !== undefined) {
                // numeric pad: the digit, and under it the key it is without Num Lock
                write(lower, x0, y0, 13, "top");
                if (key.nav) write(byCode[key.nav].legend, x0, y1, 7.5, "bottom");
            } else if (lower.toUpperCase() === upper) {
                // a letter, or a key with one character only (the pad's operators; the space bar is blank)
                if (upper.trim()) write(upper, x0, y0, 14, "top");
            } else {
                write(upper, x0, y0 - 1, 12, "top");
                write(lower, x0, y1 + 1, 12, "bottom");
            }
            // the bumps that tell the index fingers where home is
            if (key.code === "KeyF" || key.code === "KeyJ") ctx.fillRect(key.x + key.w / 2 - 3.5, y1, 7, 1.4);
        });
    });
}

/**
 * Cap of a key around its own centre, standing on z = 0: tapered sides, rounded
 * edges and a flat top set back from the front edge. Its UVs are its place on the
 * board (boardW × boardH), so the legends' texture falls on top and the plain
 * colour around each legend goes down the sides.
 */
function keycap(key, boardW, boardH) {
    var hw = key.w / 2, hh = key.h / 2;
    var T = KEY_TOP, H = KB_KEY_H;
    var geo = loft([
        ring(hw - T.side - 2, hh - T.back - 2, -hh + T.front + 2, 3, H),
        ring(hw - T.side, hh - T.back, -hh + T.front, 5, H),
        ring(hw - T.side + 2, hh - T.back + 2, -hh + T.front - 2.5, 6, H - 3),
        ring(hw - KEY_GAP, hh - KEY_GAP, -hh + KEY_GAP, 3, 0)
    ], false, true);
    var p = geo.attributes.position;
    var uv = [];
    for (var i = 0; i < p.count; i++) {
        uv.push((key.x + hw + p.getX(i)) / boardW, 1 - (key.y + hh - p.getY(i)) / boardH);
    }
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    return geo;
}

/**
 * Keyboard in the monitor's beige: a wedge of a case with the keys standing in
 * wells, three lock LEDs and a cable to the tower. What the keys are and whether
 * they are down comes from Keyboard in index.js; `keys` gets each key's mesh by
 * code. The board is built lying in its own xy plane (x along the rows, y towards
 * the back, z out of the keys, origin in the middle of the keys at the bottom of
 * the wells) and then laid on the desk, tilted.
 */
function buildKeyboard(leds, keys) {
    var K = window.Keyboard, U = K.UNIT;
    var W = K.COLS * U, H = K.ROWS * U;
    var group = new THREE.Group();
    group.name = "keyboard";
    var deck = new THREE.Group();
    var caseMat = new THREE.MeshStandardMaterial({ color: COLOR_BEZEL, roughness: 0.6 });
    var baseMat = new THREE.MeshStandardMaterial({ color: COLOR_BODY, roughness: 0.68 });
    var wellMat = new THREE.MeshStandardMaterial({ color: 0x55534e, roughness: 0.9 });
    var keyMat = new THREE.MeshStandardMaterial({ map: keyLegends(K.keys, W, H), roughness: 0.5 });
    var add = function (mesh, cast) {
        mesh.castShadow = !!cast;
        mesh.receiveShadow = true;
        deck.add(mesh);
        return mesh;
    };
    var x0 = -W / 2 - KB_MARGIN.side, x1 = W / 2 + KB_MARGIN.side;
    var y0 = -H / 2 - KB_MARGIN.front, y1 = H / 2 + KB_MARGIN.back;

    /** Outline of a well on the deck, `grow` units wider than its keys all round. */
    var wellPath = function (corners, path, grow) {
        var pts = corners.map(function (c) {
            return new THREE.Vector2(c[0] * U - W / 2, H / 2 - c[1] * U);
        });
        pts.forEach(function (pt, i) {
            // (square corners, listed clockwise: each one moves out along both of its sides)
            var prev = pts[(i + pts.length - 1) % pts.length], next = pts[(i + 1) % pts.length];
            var a = pt.clone().sub(prev).normalize(), b = next.clone().sub(pt).normalize();
            var x = pt.x + (-a.y - b.y) * grow, y = pt.y + (a.x + b.x) * grow;
            if (i) path.lineTo(x, y);
            else path.moveTo(x, y);
        });
        path.closePath();
        return path;
    };

    // top shell: a slab with a well cut out for each block of keys
    var bevel = 2;
    var top = roundedRect(new THREE.Shape(), x0 + bevel, y0 + bevel, x1 - bevel, y1 - bevel, 16);
    KB_WELLS.forEach(function (corners) {
        top.holes.push(wellPath(corners, new THREE.Path(), 3));
        var floor = add(new THREE.Mesh(new THREE.ShapeGeometry(wellPath(corners, new THREE.Shape(), 3)), wellMat), false);
        floor.position.z = 0.5;
    });
    var shell = add(new THREE.Mesh(new THREE.ExtrudeGeometry(top, {
        depth: KB_FRAME_H - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 6
    }), caseMat), true);
    shell.position.z = bevel;

    // bottom shell: its underside drops towards the back, so that it lies flat on
    // the desk once the deck is tilted
    var tub = new THREE.ExtrudeGeometry(roundedRect(new THREE.Shape(), x0, y0, x1, y1, 18), {
        depth: KB_FRONT_H, bevelEnabled: false, curveSegments: 6
    });
    var p = tub.attributes.position;
    for (var i = 0; i < p.count; i++) {
        var under = p.getZ(i) < KB_FRONT_H / 2;
        p.setZ(i, under ? -KB_FRONT_H - (p.getY(i) - y0) * Math.tan(KB_TILT) : 0);
    }
    tub.computeVertexNormals();
    add(new THREE.Mesh(tub, baseMat), true);

    K.keys.forEach(function (key) {
        var cap = add(new THREE.Mesh(keycap(key, W, H), keyMat), false);
        cap.position.set(key.x + key.w / 2 - W / 2, H / 2 - key.y - key.h / 2, 0);
        cap.userData.code = key.code;
        keys[key.code] = cap;
    });

    // lock LEDs, in the corner over the numeric pad
    ["NumLock", "CapsLock", "ScrollLock"].forEach(function (code, i) {
        var x = (19.75 + i * 1.25) * U - W / 2;
        leds[code] = buildLed(deck, x, H / 2 - 0.34 * U, KB_FRAME_H, 3.2);
        var text = add(label(code.replace("Lock", " Lock"), 60, 12, "bold 8" + KEY_FONT), false);
        text.position.set(x, H / 2 - 0.72 * U, KB_FRAME_H + 0.3);
    });
    var brand = add(label("emersonmendes", 150, 20, "bold 14" + KEY_FONT), false);
    brand.position.set(-W / 2 + 72, H / 2 + KB_MARGIN.back / 2 + 2, KB_FRAME_H + 0.3);

    deck.rotation.x = -Math.PI / 2 + KB_TILT;
    deck.position.y = -y0 * Math.sin(KB_TILT) + KB_FRONT_H * Math.cos(KB_TILT);
    deck.updateMatrix();
    group.add(deck);
    group.userData.deck = deck; // the board itself, without the cable
    group.position.set(KB_X, GROUND_Y, KB_Z);

    // cable: out of the back of the case, along the desk between monitor and tower,
    // round the tower and up to a socket of its back plate
    var backWall = -(KB_FRONT_H + (y1 - y0) * Math.tan(KB_TILT)) / 2;
    var onDesk = function (x, y, z) {
        return new THREE.Vector3(x - KB_X, y, z - KB_Z);
    };
    var gap = (BEZEL_HW + TOWER_X - TOWER_W / 2) / 2;
    var socket = onDesk(TOWER_X + 130, 521, TOWER_Z - TOWER_D - 2);
    var backZ = KB_Z - y1;
    var route = new THREE.CatmullRomCurve3([
        new THREE.Vector3(KB_CABLE_X, y1 - 6, backWall).applyMatrix4(deck.matrix),
        new THREE.Vector3(KB_CABLE_X, y1 + 30, backWall).applyMatrix4(deck.matrix),
        onDesk(KB_CABLE_X + 60, 7, backZ - 90),
        onDesk(gap, 7, -90),
        onDesk(gap + 4, 7, TOWER_Z - TOWER_D * 0.6),
        onDesk(gap + 24, 7, TOWER_Z - TOWER_D - 30),
        onDesk(TOWER_X - TOWER_W / 2 + 50, 7, TOWER_Z - TOWER_D - 68),
        onDesk(TOWER_X + 80, 7, TOWER_Z - TOWER_D - 70),
        onDesk(TOWER_X + 130, 70, TOWER_Z - TOWER_D - 62),
        onDesk(TOWER_X + 130, 440, TOWER_Z - TOWER_D - 34),
        socket.clone().setZ(socket.z - 22),
        socket
    ]);
    // (a curve through so few points swings below the desk where it lands on it)
    var CABLE_R = 6;
    var path = new THREE.CatmullRomCurve3(route.getPoints(160).map(function (pt) {
        return pt.setY(Math.max(pt.y, CABLE_R + 0.5));
    }));
    var cableMat = new THREE.MeshStandardMaterial({ color: 0x8e8c85, roughness: 0.7 });
    var cable = new THREE.Mesh(new THREE.TubeGeometry(path, 240, CABLE_R, 8), cableMat);
    var plug = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 30, 20), cableMat);
    plug.rotation.x = Math.PI / 2;
    plug.position.copy(socket).setZ(socket.z - 15);
    [cable, plug].forEach(function (mesh) {
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
    });
    return group;
}

// --------------------------------------------------------------------- floor

/** A pool of light on the floor plus the desk's shadow (the page background shows around it). */
function buildFloor() {
    var group = new THREE.Group();
    var glow = canvasTexture(256, 256, 1, function (ctx) {
        var g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
        g.addColorStop(0, "rgba(150, 160, 178, 0.5)");
        g.addColorStop(0.45, "rgba(120, 130, 148, 0.2)");
        g.addColorStop(1, "rgba(100, 110, 128, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 256);
    });
    var pool = new THREE.Mesh(
        new THREE.PlaneGeometry(14000, 14000),
        new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false })
    );
    var shadow = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000), new THREE.ShadowMaterial({ opacity: 0.42 }));
    shadow.receiveShadow = true;
    shadow.renderOrder = 1;
    group.add(pool, shadow);
    group.rotation.x = -Math.PI / 2;
    group.position.set((DESK_X0 + DESK_X1) / 2, FLOOR_Y, (DESK_Z0 + DESK_Z1) / 2);
    return group;
}

// ---------------------------------------------------------------------- api

var Monitor3D = {
    /** True once the first attempt to start has finished (3D on, or fallen back to CSS). */
    ready: false,
    supported: true,
    enabled: false,
    /** Animate camera moves; off with prefers-reduced-motion (and in the tests). */
    animate: !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches),
    /**
     * "front" (the monitor alone, centred and straight: how the page starts), "free" (the
     * three-quarter view of the whole desk), one of the other items up close ("keyboard",
     * "tower", "frame"), or "custom" once the user moved the camera.
     */
    view: "front",
    MOVE_MS: 800,
    ZOOM_CLEAR: ZOOM_CLEAR,
    ROAM_RADIUS: ROAM_RADIUS,
    roamCentre: new THREE.Vector3().fromArray(ROAM_CENTRE),
    THREE: THREE,
    camera: null,
    controls: null,
    leds: {},
    buttons: {},
    /** Keycaps of the keyboard, by the key's code ("KeyA", "Enter"...). */
    keys: {},
    /** The models, by name: monitor, tower, desk, frame (the picture frame), keyboard. */
    parts: {},
    /**
     * True on GPUs whose driver cannot be trusted with the terminal's 3D-transformed
     * HTML (nouveau: Chrome draws only pieces of the layer, even seen straight on).
     * There the screen mesh draws ScreenTexture's picture of the terminal instead,
     * and the real element stays in place, invisible, for the mouse.
     */
    brokenPerspective: false,
    screenTexture: ScreenTexture,

    stage: function () {
        return document.getElementById("stage3d");
    },

    shouldEnable: function () {
        return Monitor3D.supported && !!Monitor3D.stage() && !window.MobileTerm.useMobileCapture();
    },

    /** Distance at which a w×h rectangle facing the camera fills the viewport. */
    fitDistance: function (w, h) {
        var t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
        return Math.max(h / 2 / t, w / 2 / (t * Monitor3D.camera.aspect));
    },

    /** How far a model reaches from a point: the distance to the furthest corner of its bounding box. */
    reach: function (object, from) {
        Monitor3D.scene.updateMatrixWorld();
        var b = new THREE.Box3().setFromObject(object);
        var far = new THREE.Vector3(
            Math.max(from.x - b.min.x, b.max.x - from.x),
            Math.max(from.y - b.min.y, b.max.y - from.y),
            Math.max(from.z - b.min.z, b.max.z - from.z)
        );
        return far.length();
    },

    /**
     * Camera poses: orbit centre plus spherical coordinates around it (theta 0 = straight
     * ahead), and `min`, how close the wheel may then bring the camera to that centre.
     * The views of an item orbit the item itself, so zooming and turning stay on it;
     * `min` keeps the camera out of it, whichever side it is on.
     */
    poseOf: function (view) {
        var parts = Monitor3D.parts;
        var target;
        var CLEAR = 30; // between the camera and the item, at the closest
        if (view === "front") {
            var centerY = (BEZEL_TOP + BEZEL_BOTTOM) / 2;
            return {
                target: new THREE.Vector3(0, centerY, BODY_Z),
                theta: 0,
                phi: Math.PI / 2,
                radius: Monitor3D.fitDistance(BEZEL_HW * 2 * 1.04, BEZEL_H * 1.04) + FRONT_Z - BODY_Z,
                min: MIN_DISTANCE
            };
        }
        if (view === "keyboard") {
            // from the typist's side and above, so that the legends read
            var K = window.Keyboard;
            var kw = K.COLS * K.UNIT + 2 * KB_MARGIN.side;
            var kd = K.ROWS * K.UNIT + KB_MARGIN.front + KB_MARGIN.back;
            var deck = parts.keyboard.userData.deck; // (the keyboard without its cable)
            target = deck.getWorldPosition(new THREE.Vector3());
            return {
                target: target,
                theta: 0,
                phi: 0.72,
                radius: Monitor3D.fitDistance(kw * 1.18, kd * 1.4),
                min: Monitor3D.reach(deck, target) + CLEAR
            };
        }
        if (view === "tower") {
            // its front, a little from the monitor's side and from above
            target = new THREE.Vector3(TOWER_X, GROUND_Y + TOWER_H / 2, TOWER_Z - TOWER_D / 2);
            return {
                target: target,
                theta: -0.2,
                phi: 1.45,
                radius: Monitor3D.fitDistance(TOWER_W * 1.6, TOWER_H * 1.22) + TOWER_D / 2,
                min: Monitor3D.reach(parts.tower, target) + CLEAR
            };
        }
        if (view === "frame") {
            // straight at the photo: the frame is turned and leans back
            var size = parts.frame.userData.size;
            target = parts.frame.userData.photo.getWorldPosition(new THREE.Vector3());
            return {
                target: target,
                theta: FRAME_TURN,
                phi: Math.PI / 2 - FRAME_LEAN,
                radius: Monitor3D.fitDistance(size.w * 1.2, size.h * 1.2),
                min: Monitor3D.reach(parts.frame, target) + CLEAR
            };
        }
        // three-quarter view, a little from above, of the monitor with the keyboard in
        // front of it, the tower next to it and the picture frame beyond; close enough
        // that the monitor dominates (the top of the tower may run off the window, the
        // photo and the keyboard may not)
        return {
            target: new THREE.Vector3(420, -330, BODY_Z + 50),
            theta: -0.44,
            phi: 1.28,
            radius: Monitor3D.fitDistance(2600, 1850) * 0.91,
            min: MIN_DISTANCE
        };
    },

    pose: function () {
        var s = new THREE.Spherical().setFromVector3(Monitor3D.camera.position.clone().sub(Monitor3D.controls.target));
        return { target: Monitor3D.controls.target.clone(), theta: s.theta, phi: s.phi, radius: s.radius };
    },

    applyPose: function (p) {
        if (p.min) Monitor3D.controls.minDistance = p.min;
        Monitor3D.controls.target.copy(p.target);
        Monitor3D.camera.position.setFromSphericalCoords(p.radius, p.phi, p.theta).add(p.target);
        Monitor3D.camera.lookAt(p.target);
    },

    markView: function (view) {
        Monitor3D.view = view;
        var btns = document.querySelectorAll("#view-menu .view-btn");
        for (var i = 0; i < btns.length; i++) {
            var active = btns[i].getAttribute("data-view") === view;
            btns[i].classList.toggle("is-active", active);
            btns[i].setAttribute("aria-pressed", active ? "true" : "false");
        }
    },

    /** Moves the camera to a named view (see poseOf); animated unless told otherwise. */
    setView: function (view, animated) {
        if (!Monitor3D.enabled) return;
        var c = Monitor3D.controls;
        // Let any leftover drag inertia land now, so it doesn't push the camera afterwards
        c.enableDamping = false;
        c.update();
        c.enableDamping = true;

        var to = Monitor3D.poseOf(view);
        Monitor3D.markView(view);
        if (animated === undefined) animated = Monitor3D.animate;
        if (!animated) {
            Monitor3D.tween = null;
            Monitor3D.applyPose(to);
            Monitor3D.render();
            return;
        }
        var from = Monitor3D.pose();
        // (on the way, the stricter of the two limits could hold the camera back)
        c.minDistance = Math.min(c.minDistance, to.min);
        // go round the short way
        to.theta = from.theta + (((to.theta - from.theta + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
        Monitor3D.tween = { from: from, to: to, start: performance.now() };
        Monitor3D.requestRender();
    },

    stepTween: function (now) {
        var tw = Monitor3D.tween;
        var t = Math.min((now - tw.start) / Monitor3D.MOVE_MS, 1);
        var k = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        Monitor3D.applyPose({
            target: tw.from.target.clone().lerp(tw.to.target, k),
            theta: tw.from.theta + (tw.to.theta - tw.from.theta) * k,
            phi: tw.from.phi + (tw.to.phi - tw.from.phi) * k,
            radius: tw.from.radius + (tw.to.radius - tw.from.radius) * k,
            min: t >= 1 ? tw.to.min : null
        });
        if (t >= 1) Monitor3D.tween = null;
        Monitor3D.needsRender = true;
    },

    /** Page position ({x, y} in client pixels) of a point of the model or of one of its objects. */
    toScreen: function (point) {
        var v = point.isObject3D ? point.getWorldPosition(new THREE.Vector3()) : point.clone();
        Monitor3D.camera.updateMatrixWorld();
        v.project(Monitor3D.camera);
        var r = Monitor3D.stage().getBoundingClientRect();
        return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
    },

    /**
     * Where to put the orbit centre: the point straight ahead of a camera (at `from`,
     * looking along `forward`) at `depth`, or the nearest one to it that is still in
     * the ball the centre may roam and within the zoom range. Null if there is none:
     * the camera would be looking past the scene.
     */
    anchor: function (from, forward, depth) {
        var c = Monitor3D.controls;
        var o = from.clone().sub(Monitor3D.roamCentre);
        var b = o.dot(forward);
        var disc = b * b - (o.lengthSq() - ROAM_RADIUS * ROAM_RADIUS);
        if (disc < 0) return null;
        var lo = Math.max(-b - Math.sqrt(disc), 1);
        var hi = Math.min(-b + Math.sqrt(disc), c.maxDistance);
        if (lo > hi) return null;
        return from.clone().addScaledVector(forward, Math.min(Math.max(depth, lo), hi));
    },

    /**
     * Zooms by `scale` (below 1 = closer) at a point of the page: whatever the scene
     * shows there stays there, as the camera goes to it or away from it, down to
     * ZOOM_CLEAR from it. The orbit centre follows, straight ahead of the camera at
     * the depth of that spot, so that turning and dragging afterwards go by what was
     * zoomed on. Returns whether the camera moved.
     */
    zoomAt: function (clientX, clientY, scale) {
        if (!Monitor3D.enabled) return false;
        var c = Monitor3D.controls, cam = Monitor3D.camera;
        var forward = c.target.clone().sub(cam.position).normalize();
        var hit = Monitor3D.cast(clientX, clientY, true);
        var ray = Monitor3D.raycaster.ray;
        var depth = hit && hit.point.clone().sub(cam.position).dot(forward);
        // over the background (or the floor in the distance): the spot of the ray that is
        // as deep as the orbit centre
        var spot = hit && depth <= c.maxDistance ? hit.point.clone() :
            ray.at(cam.position.distanceTo(c.target) / ray.direction.dot(forward), new THREE.Vector3());
        depth = spot.clone().sub(cam.position).dot(forward);
        var away = spot.distanceTo(cam.position);
        var k = scale < 1 ? Math.min(1, Math.max(scale, ZOOM_CLEAR / away)) : Math.max(1, Math.min(scale, c.maxDistance / depth));
        if (k === 1) return false;
        var position = cam.position.clone().sub(spot).multiplyScalar(k).add(spot);
        var target = Monitor3D.anchor(position, forward, depth * k);
        if (!target) return false;

        Monitor3D.tween = null;
        cam.position.copy(position);
        c.target.copy(target);
        // (the orbit centre may now be nearer than the view's own limit: let it)
        c.minDistance = Math.min(c.minDistance, position.distanceTo(target));
        Monitor3D.markView("custom");
        Monitor3D.requestRender();
        return true;
    },

    /** Whether the wheel over an element scrolls the terminal (which then keeps it) instead of zooming. */
    wheelScrolls: function (el) {
        var content = document.getElementById("crt-content");
        return content.contains(el) && content.scrollHeight > content.clientHeight + 1 && getComputedStyle(content).overflowY !== "hidden";
    },

    /**
     * Casts a ray from the camera through a point of the page: the first of the models
     * it meets (three.js' intersection: object, point, distance), or undefined. With
     * `floor`, the floor counts too. Monitor3D.raycaster.ray is left holding the ray.
     */
    cast: function (clientX, clientY, floor) {
        var r = Monitor3D.stage().getBoundingClientRect();
        var point = new THREE.Vector2((clientX - r.left) / r.width * 2 - 1, 1 - (clientY - r.top) / r.height * 2);
        Monitor3D.scene.updateMatrixWorld();
        Monitor3D.camera.updateMatrixWorld();
        Monitor3D.raycaster.setFromCamera(point, Monitor3D.camera);
        var solids = [Monitor3D.screenMesh];
        for (var name in Monitor3D.parts) solids.push(Monitor3D.parts[name]);
        if (floor) solids.push(Monitor3D.floor);
        return Monitor3D.raycaster.intersectObjects(solids, true)[0];
    },

    /**
     * What the scene draws at a point of the page: { part, code } with the name of the
     * model in front there ("monitor", "keyboard"...) and, on a key of the keyboard,
     * the key's code. Null where there is none (the floor, the background).
     */
    hitAt: function (clientX, clientY) {
        if (!Monitor3D.enabled) return null;
        var hit = Monitor3D.cast(clientX, clientY);
        if (!hit) return null;
        var top = hit.object;
        while (top.parent && top.parent !== Monitor3D.scene) top = top.parent;
        return { part: top === Monitor3D.screenMesh ? "monitor" : top.name, code: hit.object.userData.code || null };
    },

    /**
     * Code of the key of the keyboard that is drawn at a point of the page, or null:
     * also where something else of the scene stands in front of it.
     */
    keyAt: function (clientX, clientY) {
        var hit = Monitor3D.hitAt(clientX, clientY);
        return hit ? hit.code : null;
    },

    /** The keys and lock LEDs of the keyboard follow Keyboard (index.js). */
    syncKeys: function () {
        var K = window.Keyboard;
        for (var code in Monitor3D.keys) {
            Monitor3D.keys[code].position.z = K.isDown(code) ? -KB_TRAVEL : 0;
        }
        for (var lock in K.locks) {
            Monitor3D.setLed(Monitor3D.leds[lock], K.led(lock) ? LED_GREEN : null);
        }
        Monitor3D.requestRender();
    },

    // ------------------------------------------------------------- lifecycle

    build: function () {
        var stage = Monitor3D.stage();
        var webgl = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        webgl.setClearColor(0x000000, 0);
        webgl.outputColorSpace = THREE.SRGBColorSpace;
        webgl.toneMapping = THREE.ACESFilmicToneMapping;
        webgl.toneMappingExposure = 1;
        webgl.shadowMap.enabled = true;
        webgl.shadowMap.type = THREE.VSMShadowMap;
        webgl.domElement.className = "stage3d-canvas";
        webgl.domElement.setAttribute("aria-hidden", "true");

        var css = new CSS3DRenderer();
        css.domElement.className = "stage3d-dom";
        stage.appendChild(css.domElement);
        stage.appendChild(webgl.domElement); // on top; pointer-events: none in the CSS

        var scene = new THREE.Scene();
        var pmrem = new THREE.PMREMGenerator(webgl);
        scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environmentIntensity = 0.5;
        pmrem.dispose();

        // Key light from the upper right, like the reference picture
        var key = new THREE.DirectionalLight(0xfff4e6, 1.7);
        // (the shadow has to reach from the top of the tower down to the floor under the desk)
        key.target.position.set(300, -900, BODY_Z - 100);
        key.position.copy(key.target.position).add(new THREE.Vector3(700, 1900, 1200).setLength(5200));
        key.castShadow = true;
        key.shadow.mapSize.set(2048, 2048);
        key.shadow.camera.left = -2900;
        key.shadow.camera.right = 2900;
        key.shadow.camera.top = 2900;
        key.shadow.camera.bottom = -2900;
        key.shadow.camera.near = 500;
        key.shadow.camera.far = 10500;
        key.shadow.bias = -0.0006;
        key.shadow.normalBias = 4;
        key.shadow.radius = 9;
        key.shadow.blurSamples = 16;
        var fill = new THREE.DirectionalLight(0xc8d8ff, 0.5);
        fill.position.set(-900, 300, 700);
        scene.add(key, key.target, fill);

        var parts = Monitor3D.parts;
        parts.monitor = buildMonitor(Monitor3D.leds, Monitor3D.buttons);
        parts.monitor.name = "monitor";
        parts.tower = buildTower(Monitor3D.leds, Monitor3D.buttons);
        parts.desk = buildDesk();
        parts.frame = buildFrame();
        parts.keyboard = buildKeyboard(Monitor3D.leds, Monitor3D.keys);
        Monitor3D.raycaster = new THREE.Raycaster();
        window.Keyboard.onChange = Monitor3D.syncKeys;
        ScreenTexture.init();
        Monitor3D.screenMesh = buildScreen();
        Monitor3D.screenMesh.material.uniforms.uMap.value = ScreenTexture.texture;
        Monitor3D.floor = buildFloor();
        scene.add(parts.monitor, parts.tower, parts.desk, parts.frame, parts.keyboard, Monitor3D.screenMesh, Monitor3D.floor);

        var gl = webgl.getContext();
        var info = gl.getExtension("WEBGL_debug_renderer_info");
        Monitor3D.gpu = info ? gl.getParameter(info.UNMASKED_VENDOR_WEBGL) + " " + gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "";
        Monitor3D.brokenPerspective = Monitor3D.hasBrokenPerspective(Monitor3D.gpu);

        var camera = new THREE.PerspectiveCamera(FOV, 1, 20, 20000);
        var controls = new OrbitControls(camera, stage);
        // left button turns, right button drags the scene across the window (any direction);
        // the wheel is ours (zoomAt), pinching is left to the controls
        controls.enablePan = true;
        controls.screenSpacePanning = true;
        controls.cursor.copy(Monitor3D.roamCentre);
        controls.maxTargetRadius = ROAM_RADIUS;
        controls.enableDamping = true;
        controls.dampingFactor = 0.09;
        controls.rotateSpeed = 0.75;
        controls.minDistance = MIN_DISTANCE; // each view sets its own (poseOf)
        controls.maxDistance = 7000; // far enough to take in the whole desk
        controls.minPolarAngle = 0.3;
        controls.maxPolarAngle = 1.62; // just below eye level, never under the floor

        controls.addEventListener("start", function () {
            Monitor3D.interacting = true;
            Monitor3D.tween = null;
            stage.classList.add("is-dragging");
            var hint = document.getElementById("view-hint");
            if (hint) hint.classList.add("is-hidden");
        });
        controls.addEventListener("end", function () {
            Monitor3D.interacting = false;
            stage.classList.remove("is-dragging");
        });
        controls.addEventListener("change", function () {
            if (Monitor3D.interacting) Monitor3D.markView("custom");
            Monitor3D.needsRender = true;
        });

        webgl.domElement.addEventListener("webglcontextlost", function () {
            Monitor3D.supported = false;
            Monitor3D.sync();
        });

        Monitor3D.webgl = webgl;
        Monitor3D.css = css;
        Monitor3D.scene = scene;
        Monitor3D.camera = camera;
        Monitor3D.controls = controls;
        Monitor3D.bindDom();
    },

    /** One-time wiring of the terminal DOM that gets placed on the model. */
    bindDom: function () {
        var screen = document.querySelector(".crt-screen");
        var powerBtn = document.getElementById("power-btn");
        var langSwitch = document.getElementById("lang-switch");
        var slot = document.createElement("div");
        slot.className = "power-slot";
        var pcPower = document.getElementById("pc-power");
        var pcReset = document.getElementById("pc-reset");
        Monitor3D.dom = {
            screen: screen, powerBtn: powerBtn, powerLed: document.querySelector(".power-led"), langSwitch: langSwitch,
            powerSlot: slot, pcPower: pcPower, pcReset: pcReset
        };

        // The screen and the buttons keep the mouse for themselves (text selection,
        // scrollbar, clicks): only drags that start elsewhere rotate the monitor
        var keep = function (e) {
            e.stopPropagation();
        };
        [screen, slot, langSwitch, pcPower, pcReset].forEach(function (el) {
            el.addEventListener("pointerdown", keep);
            el.addEventListener("contextmenu", keep);
        });
        // The wheel scrolls the terminal when it has something to scroll, and zooms otherwise:
        // at the pointer (zoomAt), in the capture phase, so that the camera controls, which
        // would zoom at the orbit centre, never get it
        screen.addEventListener("wheel", function (e) {
            if (Monitor3D.wheelScrolls(e.target)) e.stopPropagation();
        });
        Monitor3D.stage().addEventListener("wheel", function (e) {
            if (Monitor3D.wheelScrolls(e.target)) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            if (Monitor3D.interacting) return; // mid-drag
            // (like the controls: lines and pages in pixels, a pinch on a touchpad counts more)
            var delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1) * (e.ctrlKey ? 10 : 1);
            if (!delta) return;
            var scale = Math.pow(0.95, Math.abs(delta) * 0.01);
            Monitor3D.zoomAt(e.clientX, e.clientY, delta < 0 ? scale : 1 / scale);
            var hint = document.getElementById("view-hint");
            if (hint) hint.classList.add("is-hidden");
        }, { capture: true, passive: false });

        // The keyboard has no DOM: a key is pressed where WebGL draws it (keyAt), before
        // the camera controls or whatever lies under the pointer get the event
        var stage = Monitor3D.stage();
        var held = {}; // pointer id → code of the key it is holding down
        var lift = function (e) {
            var code = held[e.pointerId];
            if (!code) return;
            delete held[e.pointerId];
            window.Keyboard.release(code);
        };
        stage.addEventListener("pointerdown", function (e) {
            var code = e.button === 0 ? Monitor3D.keyAt(e.clientX, e.clientY) : null;
            if (!code) return;
            e.stopPropagation();
            e.preventDefault(); // no text selection, and the focus stays where it is
            if (window.Keyboard.press(code)) held[e.pointerId] = code;
        }, true);
        stage.addEventListener("pointermove", function (e) {
            var code = Monitor3D.interacting ? null : Monitor3D.keyAt(e.clientX, e.clientY);
            if (held[e.pointerId] && held[e.pointerId] !== code) lift(e); // slid off the key
            stage.classList.toggle("is-over-key", !!code);
        });
        window.addEventListener("pointerup", lift, true);
        window.addEventListener("pointercancel", lift, true);

        // A double click on one of the models zooms in on it. Not on the terminal (it
        // selects a word there), on a button or on a key: those were two clicks
        stage.addEventListener("dblclick", function (e) {
            if (e.target.closest(".crt-screen, button")) return;
            var hit = Monitor3D.hitAt(e.clientX, e.clientY);
            var view = hit && !hit.code && PART_VIEW[hit.part];
            if (view) Monitor3D.setView(view);
        });

        // Push the 3D button in while its (invisible) DOM button is held down
        var press = function (el, name, travel) {
            var set = function (down) {
                var mesh = Monitor3D.buttons[name];
                if (mesh.userData.restZ === undefined) mesh.userData.restZ = mesh.position.z;
                mesh.position.z = mesh.userData.restZ - (down ? travel || 3 : 0);
                Monitor3D.requestRender();
            };
            el.addEventListener("pointerdown", function () { set(true); });
            ["pointerup", "pointerleave", "pointercancel"].forEach(function (type) {
                el.addEventListener(type, function () { set(false); });
            });
        };
        press(powerBtn, "power");
        press(pcPower, "pcPower", 7);
        press(pcReset, "pcReset", 4);
        var langBtns = langSwitch.querySelectorAll(".lang-btn");
        var watched = [powerBtn, pcPower];
        for (var i = 0; i < langBtns.length; i++) {
            press(langBtns[i], langBtns[i].getAttribute("data-lang"));
            watched.push(langBtns[i]);
        }

        // LEDs mirror the state index.js keeps in the buttons' classes
        var observer = new MutationObserver(function () {
            Monitor3D.syncLeds();
            Monitor3D.requestRender();
        });
        watched.forEach(function (el) {
            observer.observe(el, { attributes: true, attributeFilter: ["class"] });
        });
    },

    /** Lights a LED in the given colour, or turns it off with null. */
    setLed: function (mesh, color) {
        mesh.material.color.setHex(color === null ? LED_OFF : color);
        mesh.userData.halo.visible = color !== null;
        if (color !== null) mesh.userData.halo.material.color.setHex(color);
    },

    syncLeds: function () {
        var d = Monitor3D.dom;
        var setLed = Monitor3D.setLed;
        // tower: lit while the computer is on
        setLed(Monitor3D.leds.pc, d.pcPower.classList.contains("is-on") ? LED_GREEN : null);
        // monitor: green = on, amber = standby, like the CSS monitor's LED
        setLed(Monitor3D.leds.power, d.powerBtn.classList.contains("is-on") ? LED_GREEN : LED_AMBER);
        var langBtns = d.langSwitch.querySelectorAll(".lang-btn");
        for (var i = 0; i < langBtns.length; i++) {
            var lit = langBtns[i].classList.contains("is-active");
            setLed(Monitor3D.leds[langBtns[i].getAttribute("data-lang")], lit ? LED_GREEN : null);
        }
    },

    /** Puts an element on the model (CSS3DRenderer moves it into its layer on the next render). */
    place: function (el, x, y, z) {
        var obj = new CSS3DObject(el);
        obj.position.set(x, y, z);
        Monitor3D.scene.add(obj);
        Monitor3D.placed.push(obj);
    },

    enable: function () {
        if (Monitor3D.enabled) return;
        if (!Monitor3D.webgl) Monitor3D.build();
        var d = Monitor3D.dom;
        var content = document.getElementById("crt-content");
        var atBottom = content.scrollTop + content.clientHeight >= content.scrollHeight - 2;

        // Remember where everything lives in the CSS monitor, to put it back in disable()
        Monitor3D.homes = [d.screen, d.powerBtn, d.powerLed, d.langSwitch, d.pcPower, d.pcReset].map(function (el) {
            return { el: el, parent: el.parentNode, next: el.nextSibling };
        });
        Monitor3D.placed = [];
        d.powerSlot.appendChild(d.powerBtn);
        d.powerSlot.appendChild(d.powerLed); // stays right after the button: `.power-btn.is-on + .power-led`
        Monitor3D.place(d.screen, 0, 0, 0);
        Monitor3D.place(d.powerSlot, POWER_X, CHIN_Y, FRONT_Z + 6);
        Monitor3D.place(d.langSwitch, LANG_X.pt, CHIN_Y, FRONT_Z + 7);
        var pcY = GROUND_Y + TOWER_BUTTONS_Y, pcZ = TOWER_Z + TOWER_PANEL_Z;
        Monitor3D.place(d.pcPower, TOWER_X, pcY, pcZ + 18);
        Monitor3D.place(d.pcReset, TOWER_X + TOWER_RESET_DX, pcY, pcZ + 7);

        document.body.classList.add("is-3d");
        Monitor3D.enabled = true;
        Monitor3D.syncLeds();
        Monitor3D.syncKeys();
        Monitor3D.resize();
        if (Monitor3D.view === "custom") Monitor3D.render();
        else Monitor3D.setView(Monitor3D.view, false);

        if (atBottom) content.scrollTop = content.scrollHeight;
        window.CrtScroll.update();
        Monitor3D.loop();
    },

    /** Back to the CSS monitor: every element returns to where it was. */
    disable: function () {
        if (!Monitor3D.enabled) return;
        Monitor3D.enabled = false;
        Monitor3D.tween = null;
        cancelAnimationFrame(Monitor3D.raf);
        Monitor3D.placed.forEach(function (obj) {
            Monitor3D.scene.remove(obj); // also detaches its element
        });
        Monitor3D.homes.reverse().forEach(function (h) {
            var s = h.el.style;
            s.position = s.pointerEvents = s.userSelect = s.transform = s.display = "";
            h.el.removeAttribute("draggable");
            h.parent.insertBefore(h.el, h.next && h.next.parentNode === h.parent ? h.next : null);
        });
        document.body.classList.remove("is-3d");
        var content = document.getElementById("crt-content");
        content.scrollTop = content.scrollHeight;
        window.CrtScroll.update();
        // the CSS monitor has no tower to switch the computer back on with
        if (!window.Computer.isOn) window.Computer.turnOn();
    },

    /** Turns 3D on or off to match the viewport, and keeps its size up to date. */
    sync: function () {
        if (Monitor3D.shouldEnable()) {
            try {
                if (Monitor3D.enabled) {
                    Monitor3D.resize();
                    // a named view is framed to the window, so frame it again
                    if (Monitor3D.view === "custom") Monitor3D.render();
                    else Monitor3D.setView(Monitor3D.view, false);
                } else {
                    Monitor3D.enable();
                }
            } catch (err) {
                if (window.console) console.warn("3D monitor unavailable, using the CSS one:", err);
                Monitor3D.supported = false;
                Monitor3D.disable();
            }
        } else {
            Monitor3D.disable();
        }
        Monitor3D.ready = true;
        document.documentElement.classList.remove("m3d-pending");
    },

    resize: function () {
        var stage = Monitor3D.stage();
        var w = stage.clientWidth || window.innerWidth;
        var h = stage.clientHeight || window.innerHeight;
        Monitor3D.webgl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        Monitor3D.webgl.setSize(w, h);
        Monitor3D.css.setSize(w, h);
        Monitor3D.camera.aspect = w / h;
        Monitor3D.camera.updateProjectionMatrix();
        Monitor3D.needsRender = true;
    },

    requestRender: function () {
        Monitor3D.needsRender = true;
    },

    /** Draws a frame now (the loop calls it only when something changed). */
    /**
     * Whether a GPU (WebGL's unmasked vendor + renderer) is known to draw
     * perspective-transformed HTML wrong: the open-source nouveau driver for NVIDIA
     * cards, which names itself Mesa "NVxx"/"NVxxx", e.g. "ANGLE (Mesa, NV174, OpenGL 4.3)".
     */
    hasBrokenPerspective: function (gpu) {
        return /nouveau/i.test(gpu) || (/mesa/i.test(gpu) && /\bNV[0-9A-F]{2,3}\b/.test(gpu));
    },

    /** Picks how the terminal reaches the screen: live through the glass, or as ScreenTexture's picture. */
    syncScreenMode: function () {
        var picture = Monitor3D.brokenPerspective;
        if (picture) ScreenTexture.watch(Monitor3D.dom.screen);
        Monitor3D.screenMesh.material.uniforms.uUseMap.value = picture ? 1 : 0;
        Monitor3D.stage().classList.toggle("is-picture", picture);
    },

    render: function () {
        if (!Monitor3D.enabled) return;
        Monitor3D.needsRender = false;
        Monitor3D.controls.update();
        Monitor3D.syncScreenMode();
        Monitor3D.webgl.render(Monitor3D.scene, Monitor3D.camera);
        Monitor3D.css.render(Monitor3D.scene, Monitor3D.camera);
    },

    loop: function () {
        cancelAnimationFrame(Monitor3D.raf);
        var frame = function (now) {
            if (!Monitor3D.enabled) return;
            Monitor3D.raf = requestAnimationFrame(frame);
            if (Monitor3D.tween) Monitor3D.stepTween(now);
            else Monitor3D.controls.update(); // drag inertia; fires "change" while it moves
            if (Monitor3D.needsRender) Monitor3D.render();
        };
        Monitor3D.raf = requestAnimationFrame(frame);
    }
};

window.Monitor3D = Monitor3D;

(function () {
    var btns = document.querySelectorAll("#view-menu .view-btn");
    for (var i = 0; i < btns.length; i++) {
        btns[i].addEventListener("click", function () {
            this.blur(); // like the monitor's own buttons: keep Enter going to the terminal
            Monitor3D.setView(this.getAttribute("data-view"));
        });
    }
    // jQuery's bind, so a triggered "resize" (as index.js and the tests do) gets here too
    window.$(window).bind("resize.monitor3d", function () {
        Monitor3D.sync();
    });
    Monitor3D.sync();
})();
