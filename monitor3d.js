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

// PC tower, to the left of the monitor with its front roughly level with the bezel
var TOWER_W = 500;
var TOWER_H = 1180;
var TOWER_D = 1050;
var TOWER_X = -(BEZEL_HW + 140 + TOWER_W / 2);
var TOWER_Z = 0;
var TOWER_PANEL_Z = 22;                 // how far the raised centre of its front sticks out
var TOWER_BUTTONS_Y = 336;              // height of the power button, reset and LED above the desk
var TOWER_RESET_DX = 70;                // reset sits right of the power button, the LED left of it
var TOWER_PANEL = { w: 420, h: 1040, y: 60 }; // the raised centre of its front: its size, and its bottom edge above the desk
/**
 * The tower's CD-ROM drive, in the top bay of that panel (x from the panel's middle,
 * y above the desk): the tray's door, the tray behind it (how wide, how long, how
 * thick, and how far its top is under the door's middle), how far it comes out, the
 * disc in it (a CD: 12 cm, with a 15 mm hole; 1.2 mm thick), the button and the light.
 */
var CD_DOOR = { w: 384, h: 52, y: 1054, d: 10, proud: 3 };
var CD_TRAY = { w: 364, l: 430, h: 14, top: -4, well: 6, lip: 14 }; // well: how deep the disc lies in it; lip: from the door to the well
var CD_TRAVEL = 372;
var CD_R = 168;
var CD_HOLE = 21;
var CD_THICK = 3.4;
var CD_TURN = 0.3;                      // how the disc happens to lie in the tray (rad)
var CD_BUTTON = { x: 151, y: 1008, w: 50, h: 16 };
var CD_LED = { x: 96, y: 1008 };

// Office desk under both (about 110 × 64 cm at the monitor's scale) and the floor below it
var DESK_X0 = -1250;
var DESK_X1 = 1850;
var DESK_Z0 = -1160;
var DESK_Z1 = 620;
var DESK_H = 2060;
var DESK_TOP = 70;
var FLOOR_Y = GROUND_Y - DESK_H;
// Its two drawers: how far one comes out of the desk, and how many px the pointer may
// go with its button down on one before that is pulling it instead of a click
var DRAWER_TRAVEL = 800;
var DRAWER_SLACK = 5;

// Picture frame on the desk, at its right end, beyond the mouse pad and a little behind
// the monitor's front, turned towards whoever sits at the desk
var FRAME_X = 1440;
var FRAME_Z = -140;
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
var KB_CABLE_X = -300;                  // where the cable leaves the back of the case: on the tower's side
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

// Mouse on its pad, right of the keyboard. Where on the pad it is comes from Mouse in
// index.js: it is dragged about with the pointer, and never leaves the pad
var MOUSE_W = 160;
var MOUSE_L = 270;
var MOUSE_H = 92;
var MOUSE_BASE = 7;                     // its darker bottom shell
// how far its centre goes, across and along: in the screen's proportions, so that the
// arrow on the screen moves as far one way as the other for the same push
var MOUSE_TRAVEL = { x: 384, z: 288 };
var PAD_MARGIN = 14;                    // pad left around the mouse at the ends of its travel
var PAD_W = MOUSE_TRAVEL.x + MOUSE_W + 2 * PAD_MARGIN;
var PAD_D = MOUSE_TRAVEL.z + MOUSE_L + 2 * PAD_MARGIN;
var PAD_H = 8;                          // its thickness
var PAD_X = 955;                        // its centre
var PAD_Z = 305;
var MOUSE_CABLE_R = 4.5;

// How thick the cords are: the monitor's to the computer, and the two power cords
var VIDEO_R = 8;
var POWER_R = 13;
var CORD_COLOR = 0xd3d1c9;

var CM = 28;                            // model units to the centimetre (the desk is about 110 cm wide)

// Mug of hot coffee on the desk, right of the monitor, behind the far left corner of the
// mouse pad (the mouse's cable goes round it). The mug itself is in centimetres
var MUG_X = 805;
var MUG_Z = -210;
var MUG_TURN = -0.4;                    // its print is turned to whoever sits at the desk (rad); the handle points at the monitor's back
var MUG_R = 4;                          // radius and height (cm),
var MUG_H = 9.5;
var MUG_COFFEE = MUG_H - 1.3;           // and how high the coffee stands in it
var MUG_WHITE = 0xf3f2ed;
// its view: from which side (further left, the monitor would hide the handle), and how much is taken in (cm)
var MUG_VIEW = { theta: -0.15, phi: 1.2, w: 22, h: 32 };
// The steam over it: wisps of puffs that come off the coffee `spread` cm from its middle,
// each puff going up `rise` cm in `life` seconds while it grows (`size`: across, newborn
// and at the top) and the wisp it belongs to sways ever wider (`sway`, cm)
var STEAM = { wisps: 3, puffs: 22, spread: 1.3, rise: 13, life: 5.5, size: [1.5, 4.2], sway: 1.9, alpha: 0.17 };
var STEAM_COLOR = 0xf1f1f4;
var STEAM_MS = 29;                      // no more than some 30 pictures of it a second: it is slow
var STEAM_STILL = 1.7;                  // the moment it stays at where nothing should move by itself (s)

// The room around the desk, which stands against its back wall: about 4 × 3.6 m, 2.6 m high
var ROOM_X0 = -5400;                    // left wall
var ROOM_X1 = 5800;                     // right wall, the one with the window
var ROOM_Z0 = DESK_Z0 - 140;            // back wall
var ROOM_Z1 = ROOM_Z0 + 360 * CM;       // front wall
var CEILING_Y = FLOOR_Y + 260 * CM;
// The double outlet on the back wall under the desk: its middle. The cords in it, and how
// high over the floor it is, are Plugs' in index.js (in cm from that middle)
var OUTLET_X = -60;
var OUTLET_PLATE = { w: 11.4, h: 7.4, d: 0.9 };
var SKIRTING = { h: 8 * CM, d: 1.2 * CM };
// (in front of the desk, where the chair would be)
var RUG = { x0: -2700, x1: 3300, z0: DESK_Z1 + 250, z1: DESK_Z1 + 250 + 150 * CM, h: 16 };
// Window in the right wall, behind a venetian blind. SUN is the way its light comes in:
// what gets through the blind lands on the back wall and on the floor before it
var WINDOW = { z0: ROOM_Z0 + 22 * CM, z1: ROOM_Z0 + 162 * CM, y0: FLOOR_Y + 90 * CM, y1: FLOOR_Y + 225 * CM, frame: 70 }; // frame: width of its members
// slats: how far apart, how wide, how tilted when open and when shut, how thick one is
// in the bundle that the blind pulled up makes of them; off the wall. gap = how much of
// the way from one open slat to the next lets the sun through. Where it is and how its
// slats are turned comes from Blind in index.js: see buildBlind()
var BLIND = { pitch: 150, slat: 170, tilt: 0.45, shut: 1.38, stack: 8, off: 120, gap: 0.48 };
var SUN = [-0.5, -0.9, -0.6];
// The lamp that hangs from the middle of the ceiling (cm: how far its cord lets it down,
// how wide and how high its shade is), switched by Lamp in index.js
var LAMP = { x: (ROOM_X0 + ROOM_X1) / 2, z: ROOM_Z0 + 180 * CM, cord: 38, r: 17, h: 15 };
// The door in the front wall (the one opposite the desk), right of the room's middle,
// where nothing stands between it and the back wall: its middle, and the leaf's size
// (cm). The lamp's switch is on the wall beside its handle: how far from the door's
// middle, and how high (cm)
var DOOR = { x: 2500, w: 82, h: 203, casing: 6 };
var SWITCH = { x: 66, y: 108, w: 8, h: 12 };
// The two football pennants on the door (which swing: Pennants in index.js has them in
// the same order). Their prints are one picture, PENNANT_SHEET px. Of each: how high over
// the floor it hangs from its hook, how far under that the top of its cloth is, how deep
// the door's face is where the hook is fixed (cm: on a rail, or on a panel) and the
// colour of its cord and fringe; in the picture, `at` = the middle of the cloth's top
// edge, `scale` = px to the centimetre, and the outline of the cloth's right half from
// that point, in px, y down: `edge` from the top corner down to the tip, `crown` its top
// edge from the middle out
var PENNANT_PRINTS = "pennants.jpg";
var PENNANT_SHEET = { w: 2180, h: 1556 };
var PENNANTS = [
    {
        name: "guarani", y: 193.8, drop: 14.8, wall: 1.9, color: 0x1436d8, at: [560, 94], scale: 35.9,
        edge: [[548, 0], [548, 942], [542, 997], [511, 1052], [461, 1097], [0, 1447]],
        crown: [[0, -80], [30, -79], [58, -76], [87, -69], [116, -58], [146, -42], [176, -24], [206, -8], [236, 0], [548, 0]]
    },
    {
        name: "flamengo", y: 126.2, drop: 13.5, wall: 1.1, color: 0xe01f1c, at: [1650, 8], scale: 34.6,
        edge: [[520, 0], [520, 888], [507, 948], [475, 1028], [425, 1098], [357, 1153], [0, 1443]],
        crown: [[0, 0], [520, 0]]
    }
];
// How far from the door's back they hang (cm): clear of its rails, behind the lever of
// its handle; and where their shadow is painted, just over the rails
var PENNANT_Z = { plane: 3, shade: 1.93 };
// Only what light the room throws back gets to that wall, and the pennants' colours would
// be dull in it: they take this much more of it than a thing of their colour does
var PENNANT_BRIGHT = 1.75;
/**
 * How light the room is. As the page starts (lamp on, blind down with its slats
 * open) the lights are at `key`, `fill` and `around` (the reflections of a bright
 * room in whatever shines). `day` is the share of that which the window gives with
 * the blind out of the way; the ceiling lamp gives what the blind as it starts leaves
 * to be given (see Monitor3D.light). So pulling the blind up makes the room brighter
 * than it starts, and with the lamp off and the blind shut none of the three is left:
 * only the small lamps, and `dark`, a faint light from nowhere by which shapes can
 * still be made out (no reflections: those of a bright room would glint in the dark).
 */
var LIGHT = { key: 1.7, fill: 0.5, around: 0.5, day: 0.7, dark: 0.16 };
var TAP_SLACK = 5;                      // how many px the pointer may go between a press and its release for that to be a click
var WAND_DRAG = 160;                    // how many px the pointer goes, with the blind's wand in the hand, to turn its slats all the way
// The lamp's switch is seen in the dark: its plastic glows (as bright as this in a room
// without any light, the paler the lighter the room), and a small light in its rocker
// is on while the lamp is off
var SWITCH_GLOW = { color: 0x8dffb2, dark: 0.5, pilot: 0xff8a3c };
// Against the back wall, from left to right: the shelves, the poster over the desk, the
// medal and the guitar; the plant stands in the corner under the window
var SHELF_X = -3750;
var SHELF_W = 104 * CM;
var SHELF_D = 32 * CM;
var SHELF_H = 172 * CM;
var SHELF_BOARDS = [10 * CM, 55.5 * CM, 96 * CM, 137 * CM]; // top of each board, above the floor
// The books on them: every spine and cover is a piece of one picture, SHELF_BOOKS
// (SHELF_ATLAS px); SHELF_PRINTS = where each piece is in it: x, y, width, height
var SHELF_BOOKS = "books.jpg";
var SHELF_ATLAS = { w: 1166, h: 1099 };
var SHELF_PRINTS = {
    c: [6, 6, 50, 645], cpp: [62, 6, 95, 636], dylan: [163, 6, 68, 640], java: [237, 6, 66, 642], mler: [309, 6, 35, 633],
    ml: [350, 6, 44, 644], miranda: [400, 6, 68, 644], perl: [474, 6, 122, 640], python: [602, 6, 59, 637],
    modula: [667, 6, 33, 636], scheme: [706, 6, 48, 636], squeak: [760, 6, 54, 632], pi: [820, 6, 83, 627], headfirst: [909, 6, 96, 645],
    thrones: [6, 657, 57, 436], kings: [69, 657, 48, 436], swords1: [123, 657, 48, 436], swords2: [177, 657, 49, 436],
    crows: [232, 657, 46, 436], box: [284, 657, 240, 436], headcover: [530, 657, 294, 340], cback: [830, 657, 330, 436]
};
// Second board from the floor, from the left: the programming books, spines to the
// front (piece of the picture, height in cm, colour of the covers). The two at the ends
// of the row, each with a side in sight, have a cover there as well: that piece of
// the picture and the side it is on (-1 = the left one, which is a book's back cover,
// 1 = the right one, its front); such a book is as deep as that cover is wide
var SHELF_ROW = [
    ["c", 23, 0xd3d2ca, "cback", -1], ["cpp", 24.2, 0x23384a], ["dylan", 23.4, 0xd7d6cf], ["java", 23.8, 0xd6d4ca], ["mler", 20.6, 0xa5c4d6],
    ["ml", 23, 0xe0ded9], ["miranda", 24, 0x1b1b1c], ["perl", 23.2, 0x299ebc], ["python", 23.4, 0xb03f9c],
    ["modula", 21.6, 0x44a6a2], ["scheme", 22.8, 0xd8d8d5], ["squeak", 24.6, 0x2f7fb5], ["pi", 22.4, 0x26678d], ["headfirst", 23.5, 0xefece2, "headcover", 1]
];
// Top board: a boxed set. The slipcase (its middle at `x`, a share of SHELF_W; `name` =
// the picture on its two sides) and the paperbacks in it, each h × d cm: piece of the
// picture, thickness in cm, colour of the covers
var SHELF_SET = {
    name: "box", x: 0.27, h: 17.8, d: 10.4, color: 0x0e0e10,
    books: [["thrones", 3.7, 0xaf8f4a], ["kings", 3.1, 0x8e938c], ["swords1", 3.1, 0x8c9fa7], ["swords2", 3.2, 0x968797], ["crows", 3, 0x783727]]
};
// Left of it on that board, a souvenir: the Sky Tower of Auckland in metal on its plaque,
// `h` cm high from the board to the tip of its mast, its middle at `x` (a share of SHELF_W)
// and `z` cm from the back of the shelves
var SKY_TOWER = { x: 0.105, z: 24, h: 29, text: "Sky Tower - Auckland - New Zealand" };
// And left of the tower another one: a Barcelos rooster, the painted one of Portugal, on a
// base with the country's name; placed and sized likewise (`x` and `z`: the middle of its
// base), and turned a little, by `turn`, towards the desk
var ROOSTER = { x: -0.034, z: 23, h: 24, turn: 0.16, text: "Portugal" };
var SHELF_LAMP = { light: 1.3, near: 22, reach: 240 }; // the cage lamp on them: how bright it makes what is `near` cm from it (further away, less), and how far its light gets at all (cm)
var POSTER_X = 300;
var POSTER_Y = GROUND_Y + 2460;         // its centre: the tower must not cover it seen from the front
var POSTER_W = 90 * CM;                 // the print, a map of the world; the moulding goes around it
var POSTER_H = POSTER_W * 450 / 650;    // (as wide for its height as WORLD.map)
// The map of the world in the frame over the desk. Every country of it is golden, as if
// still locked, but for the ones visited, which have their colours: **to unlock one, add
// its code to `visited`**. The codes are the ids of the paths in WORLD.map, an SVG of
// WORLD.w × WORLD.h whose every path has the country's name in its <title>: ISO 3166
// ones, with the United Kingdom in its four parts (gb-eng, gb-wls, gb-sct, gb-nir)
var POSTER_BORDER = 2 * CM;             // the moulding, to each side: the medal hits it (see buildMedal)
var WORLD = {
    map: "world.svg", w: 650, h: 450,
    bright: 0.5,                        // of the colours as drawn: the lamp over the frame would bleach them
    visited: [
        "br",     // Brazil
        "nz",     // New Zealand
        "py",     // Paraguay
        "pt",     // Portugal
        "de",     // Germany
        "ma",     // Morocco
        "es",     // Spain
        "ch",     // Switzerland
        "ie",     // Ireland
        "fr",     // France
        "gb-eng", // England
        "gb-wls", // Wales
        "be",     // Belgium
        "nl",     // Netherlands
        "uy",     // Uruguay
        "ar",     // Argentina
        "cl"      // Chile
    ]
};
var GUITAR_X = 3550;
var GUITAR_Y = FLOOR_Y + 90 * CM;       // bottom of its body
var GUITAR_SWING = 0.3;                 // how far the middle of a string that was just plucked swings, to each side (cm)
var STRUM_GAP = 12;                     // ms between two strings that one move of the pointer went over
var MEDAL_X = 2050;                     // between the poster and the guitar
var MEDAL_Y = FLOOR_Y + 170 * CM;       // the peg it hangs from
// The panel in the middle of the medal, waisted like a gi, in shares of the medal's
// radius: half its width at the top (y1) and at the bottom (y0), and how far in its
// sides are drawn between them
var MEDAL_PANEL = { top: 0.6, y1: 0.7, pinch: 0.34, bottom: 0.62, y0: -0.74 };
var PLANT_X = 4850;
var PLANT_Z = ROOM_Z0 + 34 * CM;
// Record player on its own table against the left wall, far enough from the back wall
// to stand clear of the shelves, with the records kept under it. In centimetres, as
// seen from in front of it (x to the right, z away from the wall)
var TT_Z = ROOM_Z0 + 120 * CM;          // the table's middle, along the wall
// the table: width, depth, height of its sides, thickness of its boards, and the tops
// of the board the player stands on (deck) and of the one the records stand on (floor)
var TT_TABLE = { w: 52, d: 43, h: 80, board: 2.2, deck: 57, floor: 18.5 };
var TT_PLINTH = { w: 43, d: 32, h: 9, feet: 1 }; // the player's case
var TT_RECORD_R = 15.1;                 // a 12" record
var TT_LABEL = "record.jpg";            // the picture in the middle of it,
var TT_LABEL_R = 5.2;                   // and how far that goes
var TT_COVER = "cover.jpg";             // the cover of the one record under it whose front is in sight
var TT_GROOVES = { first: 14.6, last: 6 }; // the needle plays between these radii
var TT_SPINDLE = { x: -5.5, z: 0.3 };   // middle of the platter, from the middle of the case
var TT_PIVOT = { x: 15.5, z: -11 };     // where the arm turns
var TT_LID_OPEN = 1.43;                 // the dust cover stands open (rad); Lid in index.js says whether it does
var TT_HOLD = 1.5;                      // a hand nearer to the record's middle than this has no hold of it (cm)
var TT_KNOB = { off: 0.9, on: -0.6 };   // where the knob's mark points (rad, from straight up)
var COLOR_WALL = 0x3a3a41;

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
var MAX_DISTANCE = 12000; // farthest: enough to stand back from the whole room (outside it, its walls are seen through)
var ZOOM_CLEAR = 240;    // closest the wheel brings it to what is under the pointer
// The orbit centre (dragged with the right button, moved by zooming at the pointer)
// stays in this ball, which takes in the room from wall to wall (the window in one, the
// door and the lamp's switch in another): the scene cannot get lost
var ROAM_CENTRE = [(ROOM_X0 + ROOM_X1) / 2, FLOOR_Y + 105 * CM, ROOM_Z0 + 180 * CM];
var ROAM_RADIUS = 8000;
/** Double-click on a model → the view that zooms in on it (on a wall or the floor: the whole room). */
var PART_VIEW = {
    monitor: "front", keyboard: "keyboard", mouse: "mouse", tower: "tower", frame: "frame", mug: "mug",
    shelf: "shelf", poster: "poster", medal: "medal", guitar: "guitar", plant: "plant", turntable: "turntable",
    blind: "blind", door: "door", outlet: "outlet", video: "front", pennants: "door", lamp: "room", room: "room"
};
/** The scenery's views: from which side (theta, phi) each item is looked at, and how much air around it. */
var SCENERY_VIEW = {
    shelf: { theta: 0.3, phi: 1.46, margin: 1.12 },
    poster: { theta: 0, phi: Math.PI / 2, margin: 1.2 },
    medal: { theta: 0.2, phi: 1.5, margin: 1.25 },
    guitar: { theta: 0.28, phi: 1.5, margin: 1.15 },
    plant: { theta: -0.45, phi: 1.42, margin: 1.15 }
};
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

/** A soft round spot of light, for LEDs and lamps. */
function haloMap() {
    haloTexture = haloTexture || canvasTexture(64, 64, 1, function (ctx) {
        var g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, "rgba(255, 255, 255, 0.9)");
        g.addColorStop(0.25, "rgba(255, 255, 255, 0.35)");
        g.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 64, 64);
    });
    return haloTexture;
}

/**
 * A LED on a front-facing surface at depth z, added to `parent`. Drawn unlit (no
 * tone mapping) so it stays saturated, with a soft halo (mesh.userData.halo) when lit;
 * Monitor3D.setLed() switches it.
 */
function buildLed(parent, x, y, z, radius) {
    var mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, 3, 20),
        new THREE.MeshBasicMaterial({ color: LED_OFF, toneMapped: false })
    );
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, y, z + 0.5);
    var halo = new THREE.Mesh(
        new THREE.PlaneGeometry(radius * 9, radius * 9),
        new THREE.MeshBasicMaterial({ map: haloMap(), transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })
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
            uUseMap: { value: 0 },    // …drawn instead of letting the DOM show through
            uRoom: { value: 1 }       // how light the room is (0 to 1): what there is to shine in the glass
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
            "uniform float uRoom;",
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
            "    float glare = (lights * step(0.0, R.z) + 0.55 * fresnel) * uRoom + 0.01;",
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

        // CD-ROM drive: the slot its tray comes out of (the tray's door covers it, see
        // buildDrive), and under it the headphone socket, the volume wheel and the
        // hole for a paper clip; its button and its light are real
        var at = function (y) { // (from a height above the desk to the picture's own)
            return TOWER_PANEL.y + h - y;
        };
        frame(12, 14, w - 24, 100, 3);
        ctx.fillStyle = "#141413";
        ctx.fillRect(w / 2 - CD_DOOR.w / 2 + 3, at(CD_DOOR.y) - CD_DOOR.h / 2 + 3, CD_DOOR.w - 6, CD_DOOR.h - 6);
        blob(48, at(CD_BUTTON.y), 4.2, 4.2, "#2b2b29");
        ctx.fillStyle = "#bdbdb8";
        ctx.fillRect(70, at(CD_BUTTON.y) - 5, 34, 10);
        ctx.fillStyle = LINE;
        for (var notch = 72; notch < 104; notch += 4) ctx.fillRect(notch, at(CD_BUTTON.y) - 5, 1, 10);
        blob(w / 2 + CD_BUTTON.x - CD_BUTTON.w / 2 - 14, at(CD_BUTTON.y), 1.6, 1.6, "#2b2b29");
        frame(w / 2 + CD_BUTTON.x - CD_BUTTON.w / 2 - 1.5, at(CD_BUTTON.y) - CD_BUTTON.h / 2 - 1.5, CD_BUTTON.w + 3, CD_BUTTON.h + 3, 2);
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
    var PANEL_W = TOWER_PANEL.w, PANEL_H = TOWER_PANEL.h; // the raised centre of the front
    var PANEL_Y = TOWER_PANEL.y;       // its bottom edge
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

    buildDrive(group, leds, plastic);

    group.position.set(TOWER_X, GROUND_Y, TOWER_Z);
    return group;
}

/**
 * What is written on the disc in the drive: a recordable CD with a matt top, the
 * maker's small print, and a name on it in felt pen. `S` px across.
 */
function cdLabel() {
    var S = 512, c = S / 2, k = c / CD_R; // (k: pixels to the model unit)
    var rand = seeded(7);
    return canvasTexture(S, S, 1, function (ctx) {
        var disc = function (r, style) {
            ctx.fillStyle = style;
            ctx.beginPath();
            ctx.arc(c, c, r * k, 0, Math.PI * 2);
            ctx.fill();
        };
        var circle = function (r, width, style) {
            ctx.strokeStyle = style;
            ctx.lineWidth = width * k;
            ctx.beginPath();
            ctx.arc(c, c, r * k, 0, Math.PI * 2);
            ctx.stroke();
        };
        ctx.fillStyle = "#dfe3e6";
        ctx.fillRect(0, 0, S, S);              // the clear rim
        var top = ctx.createLinearGradient(0, 0, S, S);
        top.addColorStop(0, "#b9c8d9");
        top.addColorStop(0.5, "#a6b8cc");
        top.addColorStop(1, "#b3c3d5");
        disc(CD_R - 3, top);                   // the printed top
        disc(64, "#eef0ee");                   // the white band around the hub,
        circle(64, 1.2, "rgba(196, 150, 84, 0.75)");
        disc(53, "#c5c9cb");                   // and the hub: clear plastic, with its stacking ring
        circle(47, 1.6, "rgba(120, 126, 130, 0.55)");
        circle(36, 0.8, "rgba(255, 255, 255, 0.6)");
        circle(CD_HOLE + 1, 2, "rgba(110, 116, 120, 0.5)");

        // small print, under the hub
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "rgba(70, 86, 106, 0.8)";
        ctx.font = "bold " + (17 * k).toFixed(1) + "px Helvetica, Arial, sans-serif";
        ctx.fillText("CD-R", c, c + 92 * k);
        ctx.font = (9.5 * k).toFixed(1) + "px Helvetica, Arial, sans-serif";
        ctx.fillText("700 MB  \u00b7  80 min  \u00b7  52x", c, c + 110 * k);
        ctx.strokeStyle = "rgba(70, 86, 106, 0.45)";
        ctx.lineWidth = 0.6 * k;
        [124, 136, 148].forEach(function (y) { // lines to write on
            var half = Math.sqrt(Math.pow(CD_R - 16, 2) - y * y);
            ctx.beginPath();
            ctx.moveTo(c - half * k, c + y * k);
            ctx.lineTo(c + half * k, c + y * k);
            ctx.stroke();
        });

        // and what somebody wrote on it, over the hub: letter by letter, none quite
        // like the one before, whatever the font
        var text = "emerson.txt", size = 30 * k;
        ctx.font = "italic bold " + size.toFixed(1) + "px 'Segoe Print', 'Bradley Hand', 'Comic Sans MS', 'Comic Neue', cursive";
        ctx.fillStyle = "#1c2230";
        ctx.save();
        ctx.translate(c, c - 104 * k);
        ctx.rotate(-0.07);
        var widths = text.split("").map(function (ch) {
            return ctx.measureText(ch).width * 0.97;
        });
        var x = -widths.reduce(function (a, b) { return a + b; }, 0) / 2;
        text.split("").forEach(function (ch, i) {
            ctx.save();
            ctx.translate(x + widths[i] / 2, (rand() - 0.5) * size * 0.1);
            ctx.rotate((rand() - 0.5) * 0.14);
            ctx.fillText(ch, 0, 0);
            ctx.restore();
            x += widths[i];
        });
        // (underlined in one stroke, not quite straight)
        ctx.strokeStyle = "#1c2230";
        ctx.lineWidth = 2.2 * k;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-x, size * 0.62);
        ctx.quadraticCurveTo(0, size * 0.74, x * 0.94, size * 0.58);
        ctx.stroke();
        ctx.restore();
    });
}

/**
 * The tower's CD-ROM drive (see Drive in index.js), added to the tower's group: the
 * tray with its door, which is all of the drive that moves (`userData.tray`: a group
 * whose origin is the middle of the door, on the tower's front while it is shut), the
 * disc lying in it, the button and the light. The slot in the tower's front is only
 * painted (towerFascia): shut, the door covers it. `userData.slide(share)` puts the
 * tray at a share of its way out. Every mesh a press on which works the drive has
 * `userData.drive`.
 */
function buildDrive(tower, leds, plastic) {
    var D = CD_DOOR, T = CD_TRAY;
    var front = TOWER_PANEL_Z;
    var cast = function (mesh) {
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.userData.drive = true;
        return mesh;
    };
    var tray = new THREE.Group();
    tray.position.set(0, D.y, front);

    // the door: a plate with rounded edges, standing a little proud of the front
    var BEVEL = 2;
    var door = cast(new THREE.Mesh(new THREE.ExtrudeGeometry(
        roundedRect(new THREE.Shape(), -D.w / 2 + BEVEL, -D.h / 2 + BEVEL, D.w / 2 - BEVEL, D.h / 2 - BEVEL, 3),
        { depth: D.d - 2 * BEVEL, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 2, curveSegments: 6 }
    ).translate(0, 0, D.proud - D.d + BEVEL), plastic));

    // the tray, flat behind it: a slab with a round well for the disc. Drawn from above
    // (x to the right, y = how far behind the door) and laid down. (Its floor is whole:
    // the edges of an opening under the disc showed through the disc, seen from afar)
    var outline = function () {
        return roundedRect(new THREE.Shape(), -T.w / 2, 0, T.w / 2, T.l, 12);
    };
    var middle = T.lip + CD_R + 4;   // of the well, behind the door
    var floor = outline(), rim = outline();
    rim.holes.push(new THREE.Path().absarc(0, middle, CD_R + 4, 0, Math.PI * 2, false));
    var lay = function (shape, thick, y) {
        return new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 24 })
            .rotateX(-Math.PI / 2).translate(0, y, D.proud - D.d);
    };
    var bottom = T.top - T.h;
    var beige = new THREE.MeshStandardMaterial({ color: 0xcdccc5, roughness: 0.55 });
    var slab = new THREE.Group();
    slab.add(
        cast(new THREE.Mesh(lay(floor, T.h - T.well, bottom), beige)),
        cast(new THREE.Mesh(lay(rim, T.well, T.top - T.well), beige))
    );

    // the disc in the well: label up (a picture on a ring of its own, just over it)
    var disc = new THREE.Group();
    disc.position.set(0, T.top - T.well, D.proud - D.d - middle);
    disc.rotation.y = CD_TURN;
    var round = new THREE.Shape().absarc(0, 0, CD_R, 0, Math.PI * 2, false);
    round.holes.push(new THREE.Path().absarc(0, 0, CD_HOLE, 0, Math.PI * 2, true));
    var body = cast(new THREE.Mesh(
        new THREE.ExtrudeGeometry(round, { depth: CD_THICK, bevelEnabled: false, curveSegments: 32 }).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0xdfe6e4, roughness: 0.2, metalness: 0.6 })
    ));
    var label = cast(new THREE.Mesh(
        new THREE.RingGeometry(CD_HOLE, CD_R, 64).rotateX(-Math.PI / 2).translate(0, CD_THICK + 0.15, 0),
        new THREE.MeshStandardMaterial({ map: cdLabel(), roughness: 0.42, metalness: 0.2 })
    ));
    label.castShadow = false;
    disc.add(body, label);
    tray.add(door, slab, disc);

    // on the drive's front, under the tray: the button and the light
    var button = cast(new THREE.Mesh(
        new THREE.BoxGeometry(CD_BUTTON.w, CD_BUTTON.h, 6),
        new THREE.MeshStandardMaterial({ color: 0xc9c8c0, roughness: 0.4 })
    ));
    button.position.set(CD_BUTTON.x, CD_BUTTON.y, front + 1);
    leds.drive = buildLed(tower, CD_LED.x, CD_LED.y, front + 0.4, 3.6);
    tower.add(tray, button);

    var u = tower.userData;
    u.tray = tray;
    u.door = door;
    u.slab = slab;
    u.disc = disc;
    u.label = label;
    u.eject = button;
    /** Puts the tray at a share of its way out (0 = shut); returns whether that moved it. */
    u.slide = function (share) {
        var z = front + share * CD_TRAVEL;
        var moved = tray.position.z !== z;
        tray.position.z = z;
        // (shut, there is nothing of it to see but the door)
        slab.visible = disc.visible = share > 0;
        return moved;
    };
    u.slide(0);
}

// ---------------------------------------------------------------------- desk

/**
 * One of the things in the desk's drawers (`i` = its number in Stuff.THINGS, index.js),
 * around the middle of its underside, as Stuff has it: its front end towards +z.
 * Every mesh of it has `userData.thing` = i. group.userData.write(marks) draws what is
 * written on it: on a clear sheet of its own over its paper, made for the first line.
 */
function buildThing(i, matt) {
    var T = window.Stuff.THINGS[i], P = T.paper;
    var group = new THREE.Group();
    group.name = T.kind;
    var pieces = [];
    var METAL = 0xb9bcc0, PAPER = 0xf1efe8, INK = 0x1c1d20;
    /** A box standing `y` over the thing's underside, its middle at (x, z). */
    var lay = function (w, h, d, x, y, z, color) {
        pieces.push(boxAt(w, h, d, x, y + h / 2, z, color));
    };
    /** A long thing from its tip back: stretches [radius at the start, at the end, length, colour], one after the other. */
    var stick = function (sides, stretches) {
        var from = new THREE.Vector3(0, T.h / 2, T.d / 2), back = new THREE.Vector3(0, 0, -1), along = 0;
        stretches.forEach(function (s) {
            pieces.push(tint(aim(new THREE.CylinderGeometry(s[1], s[0], s[2], sides).translate(0, along + s[2] / 2, 0), from, back), s[3]));
            along += s[2];
        });
    };
    if (T.kind === "disk") {
        // a 3.5" disk: its case, the metal shutter at the far end, the label at the near one
        lay(T.w, T.h - 0.7, T.d, 0, 0, 0, T.color);
        lay(128, 0.6, 70, -14, T.h - 0.7, 39 - T.d / 2, METAL);
        lay(26, 0.2, 50, 16, T.h - 0.1, 39 - T.d / 2, INK);
        lay(P.w, 0.5, P.d, P.x, T.h - 0.7, P.z, PAPER);
        lay(P.w, 0.1, 16, P.x, T.h - 0.2, P.z - P.d / 2 + 8, 0x9db4cf);
    } else if (T.kind === "sheet") {
        lay(T.w, T.h, T.d, 0, 0, 0, 0xf4f3ee);
        for (var z = 80 - T.d / 2; T.lined && z < T.d / 2 - 20; z += 22) lay(T.w, 0.1, 0.9, 0, T.h, z, 0xb4c6de);
        if (T.lined) lay(0.9, 0.12, T.d, 52 - T.w / 2, T.h, 0, 0xe0a0a0);
    } else if (T.kind === "notes") {
        lay(T.w, T.h, T.d, 0, 0, 0, 0xf1d54a);
    } else if (T.kind === "rubber") {
        lay(T.w * 0.4, T.h, T.d, -T.w * 0.3, 0, 0, 0xf1efe8);
        lay(T.w * 0.6, T.h, T.d + 0.6, T.w * 0.2, 0, 0, 0x4a78b4);
    } else if (T.kind === "pencil") {
        stick(6, [[0.8, 3, 9, 0x33333a], [3, 10, 28, 0xd8b98c], [10, 10, 417, 0xe3b23c], [10.4, 10.4, 24, METAL], [10, 10, 22, 0xd9788a]]);
    } else if (T.kind === "pen") {
        stick(12, [[1, 2.6, 7, METAL], [3, 10, 26, INK], [10.5, 10.5, 297, T.color], [11.4, 11.4, 90, T.cap]]);
        lay(4, 3, 74, 0, T.h - 2, 45 - T.d / 2, METAL); // (the clip)
    } else if (T.kind === "folder") {
        lay(570, 4, T.d, -15, 0, 0, T.color);
        lay(552, 16, T.d - 20, -15, 4, 0, PAPER);
        lay(570, 5, T.d, -15, 20, 0, T.color);
        lay(30, 5, 170, 285, 20, 345 - T.tab * 185, T.color); // (its tab, each at another place)
        lay(230, 0.8, 76, -80, 25, 340, PAPER);
    } else if (T.kind === "cable") {
        [0, 1, 2].forEach(function (turn) {
            pieces.push(tint(new THREE.TorusGeometry(60, 8, 8, 28).rotateX(Math.PI / 2).translate([0, -3, 2][turn] * 0.9, 8 + turn * 15, [2, -2, 1][turn] * 0.9), INK));
        });
    } else if (T.kind === "box") {
        lay(T.w, T.h - 1, T.d, 0, 0, 0, 0x3a5fa8);
        lay(P.w, 0.9, P.d, P.x, T.h - 1, P.z, PAPER);
    }
    var body = fuse(pieces, matt);
    group.add(body);
    if (T.ink) {
        // (too thin to be taken easily: what a ray meets is wider than what is drawn)
        var zone = new THREE.Mesh(new THREE.BoxGeometry(T.w * 2.2, T.h, T.d + 10).translate(0, T.h / 2, 0));
        zone.visible = false;
        zone.castShadow = true;
        group.add(zone);
    }
    group.traverse(function (o) {
        if (!o.isMesh) return;
        o.userData.thing = i;
        o.userData.drawer = T.drawer;
    });
    group.userData.body = body;

    var ctx = null, drawn = { lines: 0, points: 0 };
    group.userData.write = function (marks) {
        if (!P || (!marks.length && !ctx)) return;
        if (!ctx) {
            var SCALE = Math.min(2.4, 1300 / Math.max(P.w, P.d)); // (px to the unit)
            var picture = canvasTexture(P.w, P.d, SCALE, function (c) {
                c.lineCap = c.lineJoin = "round";
                c.translate(P.w / 2 - P.x, P.d / 2 - P.z);
                ctx = c;
            });
            var sheet = new THREE.Mesh(new THREE.PlaneGeometry(P.w, P.d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({
                map: picture, transparent: true, depthWrite: false, roughness: 0.6,
                polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
            }));
            sheet.position.set(P.x, T.h + 0.4, P.z);
            sheet.receiveShadow = true;
            sheet.raycast = function () {};
            sheet.userData.drawer = T.drawer;
            sheet.userData.thing = i;
            group.add(sheet);
            group.userData.sheet = sheet;
        }
        var last = marks[marks.length - 1];
        if (marks.length === drawn.lines && (!last || last.points.length === drawn.points)) return;
        if (marks.length < drawn.lines) { // (wiped)
            ctx.clearRect(P.x - P.w / 2, P.z - P.d / 2, P.w, P.d);
            drawn = { lines: 0, points: 0 };
        }
        // only what is new since the last time: the rest of the line that was the last one, and the lines after it
        for (var n = Math.max(drawn.lines - 1, 0); n < marks.length; n++) {
            var line = marks[n], p = line.points;
            var k = n === drawn.lines - 1 ? drawn.points : 0;
            if (k === p.length) continue;
            ctx.strokeStyle = line.color;
            ctx.lineWidth = line.width;
            ctx.beginPath();
            ctx.moveTo(p[Math.max(k - 2, 0)], p[Math.max(k - 2, 0) + 1]);
            for (var m = k; m < p.length; m += 2) ctx.lineTo(p[m] + (p.length === 2 ? 0.01 : 0), p[m + 1]);
            ctx.stroke();
        }
        drawn = { lines: marks.length, points: last ? last.points.length : 0 };
        group.userData.sheet.material.map.needsUpdate = true;
    };
    return group;
}

/**
 * Office desk: laminate top on two metal legs, a modesty panel and a two-drawer unit,
 * whose drawers open: group.userData.drawers are the two (upper, lower), each a group
 * that slides out along z, with `userData.front` (its front panel), `.inside` (the
 * tray, one fused mesh), `.room` (the space in the tray) and `.tray`, a group whose
 * origin is the middle of the front end of the tray's floor: what lies in it (see
 * Stuff in index.js), group.userData.things by their numbers, is placed in that.
 * Every mesh of a drawer has `userData.drawer`, its number.
 */
function buildDesk() {
    var group = new THREE.Group();
    group.name = "desk";
    var laminate = new THREE.MeshStandardMaterial({ color: 0xc3c7cd, roughness: 0.5 });
    var steel = new THREE.MeshStandardMaterial({ color: 0x8d9197, roughness: 0.45, metalness: 0.35 });
    var pale = new THREE.MeshStandardMaterial({ color: 0xdfe2e6, roughness: 0.45 });
    var chrome = new THREE.MeshStandardMaterial({ color: 0xd0d2d4, roughness: 0.2, metalness: 0.9 });
    var add = function (mesh, x, y, z, to) {
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        (to || group).add(mesh);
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

    // drawer unit hanging under the right side: a steel carcass, open at the front,
    // and in it two drawers that slide out (see Drawers in index.js). Each is a group
    // of its own, which is what moves: its front with the handle, and behind it the
    // tray with what lies in it
    var DW = 880, DH = 520, DD = 1250, WALL = 16;
    var dx = legXs[1] - 75 - DW / 2;
    var dFront = cz + 120 + DD / 2;
    var dMid = dFront - DD / 2;
    [under - WALL / 2, under - DH + WALL / 2].forEach(function (y) { // top and bottom
        add(new THREE.Mesh(box(DW, WALL, DD), steel), dx, y, dMid);
    });
    [-1, 1].forEach(function (side) {
        add(new THREE.Mesh(box(WALL, DH - 2 * WALL, DD), steel), dx + side * (DW - WALL) / 2, under - DH / 2, dMid);
    });
    add(new THREE.Mesh(box(DW - 2 * WALL, DH - 2 * WALL, WALL), steel), dx, under - DH / 2, dFront - DD + WALL / 2);

    var matt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
    var TRAY = { w: DW - 2 * WALL - 28, h: 150, d: DD - WALL - 30, sheet: 10, color: 0xb4b8be };
    group.userData.things = [];
    group.userData.drawers = [0, 1].map(function (i) {
        var drawer = new THREE.Group();
        drawer.name = "drawer";
        var put = function (mesh, x, y, z) {
            mesh.userData.drawer = i; // (whatever of it is under the pointer, it is this drawer)
            return add(mesh, x, y, z, drawer);
        };
        var y = under - 10 - 120 - i * 250;
        var front = put(new THREE.Mesh(box(DW - 24, 240, 24), pale), dx, y, dFront + 12);
        // handle: a bar with a bow hanging under it
        var bar = put(new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 300, 12), pale), dx + 60, y + 30, dFront + 52);
        bar.rotation.z = Math.PI / 2;
        var bow = put(new THREE.Mesh(new THREE.TorusGeometry(150, 13, 10, 32, Math.PI), pale), dx + 60, y + 30, dFront + 52);
        bow.rotation.z = Math.PI;
        bow.scale.y = 0.42;
        [-1, 1].forEach(function (side) {
            put(new THREE.Mesh(box(26, 26, 30), pale), dx + 60 + side * 150, y + 30, dFront + 38);
        });
        if (i === 0) { // the lock is in the upper one
            var lock = put(new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 12, 20), chrome), dx - 250, under - 110, dFront + 28);
            lock.rotation.x = Math.PI / 2;
        }
        // the tray behind the front: a bottom, two sides with their runners, a back
        var bottom = y - 108, tz = dFront - TRAY.d / 2;
        var pieces = [
            boxAt(TRAY.w, TRAY.sheet, TRAY.d, dx, bottom + TRAY.sheet / 2, tz, TRAY.color),
            boxAt(TRAY.w, TRAY.h, TRAY.sheet, dx, bottom + TRAY.h / 2, dFront - TRAY.d + TRAY.sheet / 2, TRAY.color)
        ];
        [-1, 1].forEach(function (side) {
            pieces.push(boxAt(TRAY.sheet, TRAY.h, TRAY.d, dx + side * (TRAY.w - TRAY.sheet) / 2, bottom + TRAY.h / 2, tz, TRAY.color));
            pieces.push(boxAt(6, 36, TRAY.d - 40, dx + side * (TRAY.w / 2 + 3), bottom + 70, tz, 0x8d9197));
        });
        var inside = put(fuse(pieces, matt), 0, 0, 0);
        var tray = new THREE.Group();
        tray.position.set(dx, bottom + TRAY.sheet, dFront);
        window.Stuff.THINGS.forEach(function (thing, n) {
            if (thing.drawer === i) tray.add(group.userData.things[n] = buildThing(n, matt));
        });
        drawer.add(tray);
        drawer.userData.tray = tray;
        drawer.userData.index = i;
        drawer.userData.front = front;
        drawer.userData.inside = inside;
        // (how much room there is for things in it: across, and from its front to its back)
        drawer.userData.room = { w: TRAY.w - 2 * TRAY.sheet, d: TRAY.d - TRAY.sheet, floor: bottom + TRAY.sheet };
        group.add(drawer);
        return drawer;
    });

    return group;
}

// ---------------------------------------------------------------------- cords

/** A cord through some points of the scene, given as [x, y, z]. */
function cordThrough(points, r, material, segments) {
    var path = new THREE.CatmullRomCurve3(points.map(function (p) {
        return new THREE.Vector3(p[0], p[1], p[2]);
    }), false, "centripetal");
    var mesh = new THREE.Mesh(new THREE.TubeGeometry(path, segments || 160, r, 10), material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
}

/**
 * The monitor's own cord to the computer: out of its back, down to the desk, over the
 * keyboard's cable at the tower's corner and up into the video socket of its back
 * plate, over the keyboard's and the mouse's. group.userData.cord is the cord,
 * `.plug` its plug at the tower.
 */
function buildVideoCord() {
    var group = new THREE.Group();
    group.name = "video";
    var material = new THREE.MeshStandardMaterial({ color: CORD_COLOR, roughness: 0.65 });
    var hood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
    var G = GROUND_Y, back = TOWER_Z - TOWER_D, x = TOWER_X + 130, y = G + 641;
    var out = { x: -130, y: -275 };    // where it leaves the monitor
    var cord = cordThrough([
        [out.x, out.y, BACK_Z + 4], [out.x, out.y - 2, BACK_Z - 50], [out.x - 25, out.y - 110, BACK_Z - 120], [-250, G + 22, BACK_Z - 200],
        [-340, G + VIDEO_R + 1, -860], [-430, G + VIDEO_R + 6, -925], [-520, G + 70, -1000], [-600, G + 230, back - 45],
        [-665, G + 440, back - 88], [-725, G + 600, back - 100], [x, y, back - 82], [x, y, back - 48]
    ], VIDEO_R, material, 220);
    // its plug: a hood with a screw on either side, on a metal collar
    var plug = fuse([
        boxAt(80, 27, 8, x, y, back - 5, 0x9da0a3),
        boxAt(74, 25, 40, x, y, back - 28, 0xc9c7be),
        tint(new THREE.CylinderGeometry(12, 9, 26, 16).rotateX(-Math.PI / 2).translate(x, y, back - 58), 0xc9c7be),
        tint(new THREE.CylinderGeometry(6, 6, 16, 12).rotateX(Math.PI / 2).translate(x - 29, y, back - 52), 0x8f9290),
        tint(new THREE.CylinderGeometry(6, 6, 16, 12).rotateX(Math.PI / 2).translate(x + 29, y, back - 52), 0x8f9290)
    ], hood);
    var boot = fuse([tint(new THREE.CylinderGeometry(17, 11, 36, 18).rotateX(-Math.PI / 2).translate(out.x, out.y, BACK_Z - 17), 0x6d6c66)], hood);
    group.add(cord, plug, boot);
    group.userData.cord = cord;
    group.userData.plug = plug;
    return group;
}

/** The outline of the sockets of the outlet: a flat hexagon, `grow` cm larger all round. */
function socketPath(path, x, y, grow) {
    var w = 1.72 + grow, h = 0.86 + grow, tip = 0.8;
    [[-w, 0], [-w + tip, -h], [w - tip, -h], [w, 0], [w - tip, h], [-w + tip, h]].forEach(function (p, i) {
        if (i) path.lineTo(x + p[0], y + p[1]);
        else path.moveTo(x + p[0], y + p[1]);
    });
    path.closePath();
    return path;
}

/**
 * The outlet on the wall under the desk and the power cords of the computer and of the
 * monitor, from the socket in the back of each, over the back edge of the desk and
 * down: as far as there they lie still, and below it they and their plugs are where
 * Plugs (index.js) says. userData.plate, `.cords` (what moves of each), `.leads` (what
 * does not), `.plugs`: a group each, whose meshes have `userData.plug`, its number;
 * and `.follow(i)` puts one where Plugs has it. `.hang` = the group they are in, in
 * centimetres from the middle of the outlet.
 */
function buildOutlet() {
    var P = window.Plugs;
    var group = new THREE.Group();
    group.name = "outlet";
    var hang = new THREE.Group();
    hang.position.set(OUTLET_X, FLOOR_Y + P.HEIGHT * CM, ROOM_Z0);
    hang.scale.setScalar(CM);
    group.add(hang);
    var u = group.userData;
    var white = new THREE.MeshStandardMaterial({ color: 0xe9e7e1, roughness: 0.45 });
    var material = new THREE.MeshStandardMaterial({ color: CORD_COLOR, roughness: 0.6 });
    var moulded = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
    var shadowed = function (mesh) {
        mesh.castShadow = mesh.receiveShadow = true;
        return mesh;
    };

    // the plate, with a well for each plug, three holes in the bottom of it
    var O = OUTLET_PLATE, BEVEL = 0.12;
    var shape = roundedRect(new THREE.Shape(), -O.w / 2 + BEVEL, -O.h / 2 + BEVEL, O.w / 2 - BEVEL, O.h / 2 - BEVEL, 0.7);
    var wells = [];
    P.SOCKETS.forEach(function (s) {
        shape.holes.push(socketPath(new THREE.Path(), s[0], s[1], BEVEL));
        wells.push(boxAt(3.9, 2.4, 0.06, s[0], s[1], 0.2, 0xcfcdc6));
        [-0.95, 0, 0.95].forEach(function (dx) {
            wells.push(tint(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 16).rotateX(Math.PI / 2).translate(s[0] + dx, s[1] - (dx ? 0 : 0.3), 0.25), 0x17171a));
        });
    });
    u.plate = shadowed(new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {
        depth: O.d - 2 * BEVEL, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 3, curveSegments: 8
    }).translate(0, 0, BEVEL), white));
    var bottoms = fuse(wells, moulded);
    bottoms.castShadow = false;
    hang.add(u.plate, bottoms);

    // the plugs: a round body with its cord coming out of it downwards, a nose that goes
    // into the well, three pins
    var BODY = 0xe2e0d9, half = P.IN - O.d; // (from the middle of a plug to the plate, when it is in)
    u.plugs = P.CORDS.map(function (cord, i) {
        var plug = new THREE.Group();
        var profile = [[0, -half], [1.72, -half], [1.88, -half + 0.16], [1.88, 0.35], [1.7, 0.95], [1.25, 1.3], [0, 1.42]].map(function (p) {
            return new THREE.Vector2(p[0], p[1]);
        });
        var pieces = [
            tint(new THREE.LatheGeometry(profile, 36).rotateX(Math.PI / 2), BODY),
            tint(new THREE.CylinderGeometry(1.02, 0.62, 2.2, 20).translate(0, -2.3, 0), BODY)
        ];
        for (var n = 0; n < 4; n++) pieces.push(tint(new THREE.TorusGeometry(0.62 - n * 0.045, 0.1, 8, 20).rotateX(Math.PI / 2).translate(0, -3.5 - n * 0.32, 0), BODY));
        var body = shadowed(fuse(pieces, moulded));
        var metal = [-0.95, 0, 0.95].map(function (dx) {
            return tint(new THREE.CylinderGeometry(0.2, 0.2, 1.9, 12).rotateX(Math.PI / 2).translate(dx, dx ? 0 : -0.3, -half - 0.95), 0xc9ccd0);
        });
        metal.push(tint(new THREE.ExtrudeGeometry(socketPath(new THREE.Shape(), 0, 0, -0.08), { depth: 0.6, bevelEnabled: false }).translate(0, 0, -half - 0.6), BODY));
        var pins = shadowed(fuse(metal, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.3 })));
        // (what a ray meets: the body, and a little around it)
        var zone = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 3.2, 16).rotateX(Math.PI / 2).translate(0, 0, 0.1));
        zone.visible = false;
        [body, pins, zone].forEach(function (mesh) {
            mesh.userData.plug = i;
            plug.add(mesh);
        });
        plug.userData.body = body;
        plug.userData.pins = pins;
        hang.add(plug);
        return plug;
    });
    u.cords = P.CORDS.map(function () {
        var mesh = shadowed(new THREE.Mesh(new THREE.BufferGeometry(), material));
        hang.add(mesh);
        return mesh;
    });
    u.follow = function (i) {
        var at = P.at[i], points = P.cord[i], path = [];
        for (var n = 0; n < points.length; n += 3) path.push(new THREE.Vector3(points[n], points[n + 1], points[n + 2]));
        u.cords[i].geometry.dispose();
        u.cords[i].geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 110, POWER_R / CM, 8);
        u.plugs[i].position.set(at[0], at[1], at[2]);
        // (on the floor it lies a little askew)
        u.plugs[i].rotation.set(0, 0.35 * Math.sin(P.roll[i]), P.roll[i], "YZX");
        // (in the wall there is nothing of its pins to see: they must not come out behind it)
        u.plugs[i].userData.pins.visible = P.socket[i] < 0;
        u.plugs[i].userData.pins.position.z = P.socket[i] < 0 ? 0 : 2;
    };

    // the parts that lie still, from the back of the tower and of the monitor to where Plugs has the cords begin
    var G = GROUND_Y, back = TOWER_Z - TOWER_D;
    var end = function (i) {
        var from = P.CORDS[i].from;
        return hang.position.clone().add(new THREE.Vector3(from[0], from[1], from[2]).multiplyScalar(CM));
    };
    var a = end(0), b = end(1);
    var pc = { x: TOWER_X - 135, y: G + 997 }, crt = { x: 150, y: -280 };
    u.leads = [
        cordThrough([
            [pc.x, pc.y, back - 50], [pc.x, pc.y - 8, back - 92], [pc.x + 6, pc.y - 70, back - 120], [pc.x + 60, G + 620, a.z + 4], [pc.x + 190, G + 250, a.z + 4],
            [a.x - 14, G + 10, a.z], [a.x, a.y + 40, a.z], [a.x, a.y, a.z]
        ], POWER_R, material),
        // (over the mouse's cable, and over the edge of the desk)
        cordThrough([
            [crt.x, crt.y, BACK_Z - 50], [crt.x + 2, crt.y - 12, BACK_Z - 100], [crt.x + 14, crt.y - 160, BACK_Z - 150], [crt.x + 40, G + 34, BACK_Z - 215],
            [crt.x + 95, G + 27, -878], [crt.x + 160, G + POWER_R + 1, -960], [b.x - 30, G + POWER_R + 1, -1070], [b.x - 4, G + POWER_R + 1, DESK_Z0 + 22],
            [b.x, G + 4, DESK_Z0 - 9], [b.x, G - 34, b.z], [b.x, b.y, b.z]
        ], POWER_R, material, 200)
    ];
    // their plugs at that end
    var DARK = 0xc9c7be;
    var inlets = fuse([[pc.x, pc.y, back], [crt.x, crt.y, BACK_Z]].reduce(function (all, at) {
        return all.concat([
            boxAt(70, 50, 6, at[0], at[1], at[2] - 3, 0x2c2d2c),
            boxAt(56, 38, 44, at[0], at[1], at[2] - 24, DARK),
            tint(new THREE.CylinderGeometry(17, 12, 30, 16).rotateX(-Math.PI / 2).translate(at[0], at[1], at[2] - 58), DARK)
        ]);
    }, []), moulded);
    group.add(u.leads[0], u.leads[1], inlets);
    u.hang = hang;
    u.follow(0);
    u.follow(1);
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
        Monitor3D.requestRender(true);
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

    // cable: out of the back of the case, along the desk between tower and monitor,
    // round the tower's corner and up to a socket of its back plate
    var backWall = -(KB_FRONT_H + (y1 - y0) * Math.tan(KB_TILT)) / 2;
    var onDesk = function (x, y, z) {
        return new THREE.Vector3(x - KB_X, y, z - KB_Z);
    };
    var gap = (TOWER_X + TOWER_W / 2 - BEZEL_HW) / 2;
    var towerBackZ = TOWER_Z - TOWER_D;
    var socket = onDesk(TOWER_X + 130, 521, towerBackZ - 2);
    var backZ = KB_Z - y1;
    var route = new THREE.CatmullRomCurve3([
        new THREE.Vector3(KB_CABLE_X, y1 - 6, backWall).applyMatrix4(deck.matrix),
        new THREE.Vector3(KB_CABLE_X, y1 + 30, backWall).applyMatrix4(deck.matrix),
        onDesk(KB_CABLE_X - 60, 7, backZ - 90),
        onDesk(gap, 7, -90),
        onDesk(gap - 4, 7, TOWER_Z - TOWER_D * 0.6),
        onDesk(gap - 24, 7, towerBackZ - 30),
        onDesk(TOWER_X + 200, 7, towerBackZ - 62),
        onDesk(TOWER_X + 130, 70, towerBackZ - 58),
        onDesk(TOWER_X + 130, 440, towerBackZ - 34),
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

// --------------------------------------------------------------------- mouse

/** The back of the mouse, drawn flat as seen from above (far end at the top): the gaps around its two buttons. */
function mouseBack(w, l) {
    return canvasTexture(w, l, 4, function (ctx) {
        ctx.fillStyle = "#" + COLOR_BEZEL.toString(16);
        ctx.fillRect(0, 0, w, l);
        var split = l * 0.42; // the buttons take the far end
        // a gap between two parts: a dark line with a lit edge beside it
        var gap = function (trace, dx, dy) {
            ctx.lineCap = "round";
            ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
            ctx.lineWidth = 1.4;
            ctx.save();
            ctx.translate(dx, dy);
            ctx.beginPath();
            trace();
            ctx.stroke();
            ctx.restore();
            ctx.strokeStyle = "rgba(62, 60, 54, 0.8)";
            ctx.lineWidth = 2;
            ctx.beginPath();
            trace();
            ctx.stroke();
        };
        gap(function () {
            ctx.moveTo(-10, split - 4);
            ctx.quadraticCurveTo(w / 2, split + 12, w + 10, split - 4);
        }, 0, 1.6);
        gap(function () {
            ctx.moveTo(w / 2, -10);
            ctx.lineTo(w / 2, split + 3);
        }, 1.6, 0);
        ctx.fillStyle = "rgba(125, 122, 114, 0.75)";
        ctx.font = "bold 8" + KEY_FONT;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("emersonmendes", w / 2, l * 0.83);
    });
}

/**
 * The mouse's shell, lying in its own xy plane like the keyboard (x across, y towards
 * its far end, where the buttons and the cable are, z up from z0): a rounded outline,
 * a little narrower at the far end, with walls that turn over into a back which is
 * highest under the palm. Its UVs are its picture from above (see mouseBack).
 * `outline(grow, z)` gives the ring of its foot, for the bottom shell.
 */
function mouseShell(w, l, h, z0) {
    var hw = w / 2, hl = l / 2;
    var AROUND = 64;
    var SQUARE = 3.2;  // how square the outline is (2 = an ellipse)
    var BOXY = 3.4;    // and the section through the shell
    var HUMP = -0.25;  // where the back is highest, from -1 (near end) to 1 (far end)
    var point = function (i, r, lift) {
        var a = i / AROUND * Math.PI * 2;
        var c = Math.cos(a), sn = Math.sin(a), e = 2 / SQUARE;
        var y = hl * Math.sign(sn) * Math.pow(Math.abs(sn), e) * r;
        var x = hw * Math.sign(c) * Math.pow(Math.abs(c), e) * r * (1 - 0.05 * y / hl);
        var v = y / hl;
        var high = v > HUMP ? 1 - 0.36 * Math.pow((v - HUMP) / (1 - HUMP), 2) : 1 - 0.5 * Math.pow((HUMP - v) / (1 + HUMP), 2);
        return new THREE.Vector3(x, y, z0 + lift * (h - z0) * high);
    };
    var circle = function (r, lift) {
        var pts = [];
        for (var i = 0; i < AROUND; i++) pts.push(point(i, r, lift));
        return pts;
    };
    // from the top down: how far out each ring is, and how high
    var rings = [circle(0.03, 1), circle(0.12, 1), circle(0.22, 1)];
    for (var k = 11; k >= 0; k--) {
        var phi = k / 12 * Math.PI / 2;
        rings.push(circle(Math.pow(Math.cos(phi), 2 / BOXY), Math.pow(Math.sin(phi), 2 / BOXY)));
    }
    var geo = loft(rings, false, true);
    var p = geo.attributes.position;
    var uv = [];
    for (var i = 0; i < p.count; i++) uv.push((p.getX(i) + hw) / w, (p.getY(i) + hl) / l);
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.userData.outline = function (grow, z) {
        return circle(grow, 0).map(function (pt) {
            return pt.setZ(z);
        });
    };
    return geo;
}

/**
 * Mouse in the monitor's beige, on a black pad, with a cable to the tower. Where it
 * is on the pad comes from Mouse in index.js (0..1 across and along the pad):
 * group.userData.lay(x, y) puts it there, and its cable follows. userData.set is
 * the pad with the mouse on it (without the cable), userData.pad and userData.body
 * the two of them; the meshes of the mouse itself carry userData.mouse, which is how
 * Monitor3D.mouseAt tells it from its pad.
 */
function buildMouse() {
    var group = new THREE.Group();
    group.name = "mouse";
    var set = new THREE.Group();
    var body = new THREE.Group();
    var rubber = new THREE.MeshStandardMaterial({ color: 0x141417, roughness: 0.93 });
    var baseMat = new THREE.MeshStandardMaterial({ color: COLOR_BODY, roughness: 0.68 });
    var cableMat = new THREE.MeshStandardMaterial({ color: 0x8e8c85, roughness: 0.7 });
    var shadowed = function (mesh) {
        mesh.castShadow = mesh.receiveShadow = true;
        return mesh;
    };

    var bevel = 1.5;
    var pad = shadowed(new THREE.Mesh(new THREE.ExtrudeGeometry(
        roundedRect(new THREE.Shape(), -PAD_W / 2 + bevel, -PAD_D / 2 + bevel, PAD_W / 2 - bevel, PAD_D / 2 - bevel, 30),
        { depth: PAD_H - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 8 }
    ), rubber));
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = bevel;

    var shell = mouseShell(MOUSE_W, MOUSE_L, MOUSE_H, MOUSE_BASE);
    var parts = [
        new THREE.Mesh(shell, new THREE.MeshStandardMaterial({ map: mouseBack(MOUSE_W, MOUSE_L), roughness: 0.55 })),
        new THREE.Mesh(loft([shell.userData.outline(0.985, MOUSE_BASE), shell.userData.outline(0.95, 0)]), baseMat),
        // where the cable comes out of the far end
        new THREE.Mesh(new THREE.CylinderGeometry(MOUSE_CABLE_R + 1, MOUSE_CABLE_R + 4, 20, 16), cableMat)
    ];
    parts[2].position.set(0, MOUSE_L / 2 + 2, 20); // (it sticks out less than PAD_MARGIN)
    parts.forEach(function (mesh) {
        mesh.userData.mouse = true;
        body.add(shadowed(mesh));
    });
    body.rotation.x = -Math.PI / 2;
    set.add(pad, body);
    group.add(set);
    group.position.set(PAD_X, GROUND_Y, PAD_Z);

    // cable: from the mouse's far end off the pad, round the mug (on its right) and
    // along the desk behind the monitor to the tower, and up to a socket of its back
    // plate, over the keyboard's
    var R = MOUSE_CABLE_R;
    var here = function (x, y, z) {
        return new THREE.Vector3(x - PAD_X, y, z - PAD_Z);
    };
    var padBack = PAD_Z - PAD_D / 2;
    var towerBackZ = TOWER_Z - TOWER_D;
    var socket = here(TOWER_X + 130, 581, towerBackZ - 2);
    var fixed = [
        here(PAD_X + 20, R, padBack - 150),
        here(PAD_X + 10, R, padBack - 300),
        here(PAD_X - 230, R, -540),
        here(430, R, -800),
        here(-60, R, -1010),
        here(TOWER_X + TOWER_W / 2 + 190, R, towerBackZ - 62),
        here(TOWER_X + TOWER_W / 2 + 30, R, towerBackZ - 86),
        here(TOWER_X + 180, R, towerBackZ - 88),
        here(TOWER_X + 130, 80, towerBackZ - 82),
        here(TOWER_X + 130, 520, towerBackZ - 62),
        socket.clone().setZ(socket.z - 24),
        socket
    ];
    var MOVING = 3; // the points before those: they go with the mouse
    /** The stretch between two points of the route, lying on the desk (or the pad) and not in it. */
    var stretch = function (route, from, to, steps) {
        var last = route.points.length - 1, pts = [];
        for (var i = 0; i <= steps; i++) {
            var pt = route.getPoint((from + (to - from) * i / steps) / last);
            var onPad = Math.abs(pt.x) < PAD_W / 2 && Math.abs(pt.z) < PAD_D / 2;
            pts.push(pt.setY(Math.max(pt.y, R + 0.5 + (onPad ? PAD_H : 0))));
        }
        return new THREE.CatmullRomCurve3(pts);
    };
    var lead = shadowed(new THREE.Mesh(new THREE.BufferGeometry(), cableMat)); // from the mouse to where the cable lies still
    var rest = shadowed(new THREE.Mesh(new THREE.BufferGeometry(), cableMat));
    var plug = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 28, 20), cableMat));
    plug.rotation.x = Math.PI / 2;
    plug.position.copy(socket).setZ(socket.z - 14);
    group.add(lead, rest, plug);

    group.userData.set = set;
    group.userData.pad = pad;
    group.userData.body = body;
    group.userData.lay = function (x, y) {
        var mx = (x - 0.5) * MOUSE_TRAVEL.x, mz = (y - 0.5) * MOUSE_TRAVEL.z;
        body.position.set(mx, PAD_H, mz);
        // the cable is as long as the near end of the pad takes: nearer the far end,
        // what is left over of it bows out sideways
        var nose = mz - MOUSE_L / 2;
        var spare = (1 - y) * MOUSE_TRAVEL.z;
        var route = new THREE.CatmullRomCurve3([
            new THREE.Vector3(mx, PAD_H + 20, nose + 8),
            new THREE.Vector3(mx, PAD_H + 17, nose - 40),
            new THREE.Vector3((mx + fixed[0].x) / 2 + spare * 0.12, R, (nose - 40 + fixed[0].z) / 2 - 10)
        ].concat(fixed));
        lead.geometry.dispose();
        lead.geometry = new THREE.TubeGeometry(stretch(route, 0, MOVING + 1, 40), 56, R, 8);
        if (!rest.geometry.attributes.position) {
            rest.geometry = new THREE.TubeGeometry(stretch(route, MOVING + 1, route.points.length - 1, 150), 220, R, 8);
        }
    };
    group.userData.lay(0.5, 0.5);
    return group;
}

// ------------------------------------------------------------------- scenery

var UP = new THREE.Vector3(0, 1, 0);

/** A repeatable source of numbers from 0 to 1: the scenery is the same on every load. */
function seeded(seed) {
    return function () {
        seed = (seed + 0x6D2B79F5) | 0;
        var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Paints a whole geometry in one colour: the pieces of a fuse()d mesh each keep their own. */
function tint(geo, color) {
    var c = new THREE.Color(color);
    var n = geo.attributes.position.count;
    var data = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
        data[i * 3] = c.r;
        data[i * 3 + 1] = c.g;
        data[i * 3 + 2] = c.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(data, 3));
    return geo;
}

/**
 * One mesh out of many tint()ed geometries, each already in its place: books, leaves
 * and slats by the hundred then cost a single draw call. The material has to be one
 * with vertexColors.
 */
function fuse(geos, material) {
    var flat = geos.map(function (g) {
        return g.index ? g.toNonIndexed() : g;
    });
    var count = flat.reduce(function (n, g) {
        return n + g.attributes.position.count;
    }, 0);
    var data = { position: new Float32Array(count * 3), normal: new Float32Array(count * 3), color: new Float32Array(count * 3) };
    var at = 0;
    flat.forEach(function (g) {
        for (var name in data) data[name].set(g.attributes[name].array, at * 3);
        at += g.attributes.position.count;
    });
    var geo = new THREE.BufferGeometry();
    for (var name in data) geo.setAttribute(name, new THREE.BufferAttribute(data[name], 3));
    var mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
}

/**
 * How leaves give way to a touch: LEAF_KICK = how far the hardest stroke bends one
 * (a share of its length, at its tip), LEAF_MOST = the furthest any bends, LEAF_STROKE
 * = how many px the pointer has to go between two events for the hardest stroke (a
 * slower one pushes less, down to LEAF_LEAST of it), LEAF_SHARE = how much of a push
 * on a leaf goes to what it grows on, LEAF_STILL = what counts as at rest, and
 * LEAF_STEP = the longest step their swinging is worked out in (ms).
 */
var LEAF_KICK = 0.22, LEAF_MOST = 0.34, LEAF_STROKE = 18, LEAF_LEAST = 0.3, LEAF_SHARE = 0.45, LEAF_STILL = 0.002, LEAF_STEP = 8;

/**
 * A thing of a plant that bends when it is pushed, and swings back: a leaf on its
 * stalk, or a whole hanging strand. It is held at `pivot`, grows along `dir` for
 * `length`, and bends the more the further along (by the share of its length to the
 * power `power`); `hz` = how often it swings to and fro, `damp` = how soon that dies
 * (a share of what would stop it without a swing back).
 */
function bendy(pivot, dir, length, power, hz, damp) {
    return {
        pivot: pivot.clone(), dir: dir.clone().normalize(), length: length, power: power, hz: hz, damp: damp,
        off: new THREE.Vector3(), speed: new THREE.Vector3(), verts: null, weights: null
    };
}

/**
 * fuse() for the green of a plant that moves when it is touched. `pieces` = one
 * { geo, units } per geometry: `units` = which of `units` (bendy()s, by index) it
 * bends with: for a leaf, itself first and then what it grows on. The mesh's
 * userData.sway knows the rest:
 * - `units`, and for each vertex of the mesh the piece it is of (`piece`: index, by
 *   which `unitsOf(vertex)` gives the piece's units);
 * - `push(vertex, dir, strength)`: a stroke over that vertex, along `dir` (in the
 *   mesh's own space), from 0 to 1 hard;
 * - `step(ms)`: time goes by. Every unit swings as a damped spring and the vertices
 *   are put where that leaves them: each is moved by its units' offsets, times how
 *   far along the unit it is. Returns whether anything still moves (`moving()`);
 * - `calm()`: everything back where it grew, at once.
 * Only positions change: normals and the shadow stay as they were, which does not
 * show at these angles.
 */
function foliage(pieces, units, material) {
    var geos = pieces.map(function (p) {
        return p.geo.index ? p.geo.toNonIndexed() : p.geo;
    });
    var mesh = fuse(geos, material);
    var pos = mesh.geometry.attributes.position;
    var base = new Float32Array(pos.array);
    var piece = new Int32Array(pos.count);
    var lists = units.map(function () {
        return { verts: [], weights: [] };
    });
    var at = 0;
    geos.forEach(function (g, i) {
        var n = g.attributes.position.count;
        for (var j = at; j < at + n; j++) piece[j] = i;
        (pieces[i].units || []).forEach(function (k) {
            var u = units[k];
            for (var j = at; j < at + n; j++) {
                var along = (base[j * 3] - u.pivot.x) * u.dir.x + (base[j * 3 + 1] - u.pivot.y) * u.dir.y + (base[j * 3 + 2] - u.pivot.z) * u.dir.z;
                var share = Math.min(along / u.length, 1.25);
                if (share <= 0) continue;
                lists[k].verts.push(j);
                lists[k].weights.push(u.length * Math.pow(share, u.power));
            }
        });
        at += n;
    });
    units.forEach(function (u, k) {
        u.verts = new Uint32Array(lists[k].verts);
        u.weights = new Float32Array(lists[k].weights);
    });
    var moved = false; // whether the vertices are anywhere but where they grew
    var sway = {
        units: units, piece: piece, base: base,
        unitsOf: function (vertex) {
            return pieces[piece[vertex]].units || [];
        },
        moving: function () {
            return units.some(function (u) {
                return u.off.lengthSq() > 0 || u.speed.lengthSq() > 0;
            });
        },
        push: function (vertex, dir, strength) {
            var pushed = false;
            sway.unitsOf(vertex).forEach(function (k, order) {
                var u = units[k], turn = 2 * Math.PI * u.hz;
                // (nothing gets longer: only what of the push is across it counts)
                var across = dir.clone().addScaledVector(u.dir, -dir.dot(u.dir));
                if (across.lengthSq() < 1e-6) return;
                u.speed.addScaledVector(across, strength * (order ? LEAF_SHARE : 1) * LEAF_KICK * turn);
                var most = LEAF_KICK * turn;
                if (u.speed.length() > most) u.speed.setLength(most);
                pushed = true;
            });
            return pushed;
        },
        step: function (ms) {
            if (!sway.moving()) {
                if (moved) sway.put();
                return false;
            }
            var steps = Math.max(1, Math.ceil(ms / LEAF_STEP)), dt = ms / steps / 1000;
            units.forEach(function (u) {
                if (!u.off.lengthSq() && !u.speed.lengthSq()) return;
                var turn = 2 * Math.PI * u.hz;
                for (var i = 0; i < steps; i++) {
                    u.speed.addScaledVector(u.off, -turn * turn * dt).multiplyScalar(Math.max(0, 1 - 2 * u.damp * turn * dt));
                    u.off.addScaledVector(u.speed, dt);
                }
                if (u.off.length() > LEAF_MOST) u.off.setLength(LEAF_MOST);
                if (u.off.length() < LEAF_STILL && u.speed.length() < LEAF_STILL * turn) {
                    u.off.set(0, 0, 0);
                    u.speed.set(0, 0, 0);
                }
            });
            sway.put();
            return sway.moving();
        },
        /** The vertices go where the units' offsets leave them. */
        put: function () {
            var a = pos.array;
            a.set(base);
            moved = false;
            units.forEach(function (u) {
                var x = u.off.x, y = u.off.y, z = u.off.z;
                if (!x && !y && !z) return;
                moved = true;
                for (var i = 0; i < u.verts.length; i++) {
                    var v = u.verts[i] * 3, w = u.weights[i];
                    a[v] += x * w;
                    a[v + 1] += y * w;
                    a[v + 2] += z * w;
                }
            });
            pos.needsUpdate = true;
        },
        calm: function () {
            units.forEach(function (u) {
                u.off.set(0, 0, 0);
                u.speed.set(0, 0, 0);
            });
            if (moved) sway.put();
        }
    };
    mesh.userData.sway = sway;
    return mesh;
}

/** How often a leaf (or a stalk with its leaf) of a length swings to and fro, in Hz: the longer, the slower. */
function leafHz(length) {
    return 1.1 / Math.sqrt(length / CM / 100);
}

/** Pieces for fuse(): a box around (x, y, z)... */
function boxAt(w, h, d, x, y, z, color) {
    return tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
}

/** ...an upright cylinder or cone (r0 at the bottom, r1 at the top) standing on (x, y, z)... */
function tubAt(r0, r1, h, x, y, z, color, segments) {
    return tint(new THREE.CylinderGeometry(r1, r0, h, segments || 24).translate(x, y + h / 2, z), color);
}

/** ...a ball, or with three different radii an egg, around (x, y, z)... */
function ballAt(rx, ry, rz, x, y, z, color) {
    return tint(new THREE.SphereGeometry(1, 20, 14).scale(rx, ry, rz).translate(x, y, z), color);
}

/** ...and a thin rod from one point to another. */
function rodAt(from, to, r, color) {
    var dir = to.clone().sub(from);
    var len = dir.length();
    return tint(aim(new THREE.CylinderGeometry(r, r, len, 6).translate(0, len / 2, 0), from, dir), color);
}

/**
 * Moves a geometry that was built along +y so that it starts at `from` and points
 * along `dir`, with its +z side turned up as far as that goes; `roll` turns it around
 * itself first.
 */
function aim(geo, from, dir, roll) {
    var y = dir.clone().normalize();
    var x = new THREE.Vector3().crossVectors(y, UP);
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
    x.normalize();
    var z = new THREE.Vector3().crossVectors(x, y);
    if (roll) geo.rotateY(roll);
    return geo.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(from));
}

/** Turns pieces built in centimetres around their own origin into model units, standing at (x, y, z). */
function stand(geos, x, y, z) {
    geos.forEach(function (g) {
        g.scale(CM, CM, CM).translate(x, y, z);
    });
    return geos;
}

/**
 * A leaf: stalk at the origin, tip at +y, lying in the xy plane with its upper side
 * to +z; folded along the midrib and drooping towards the tip (both as a share of
 * its length).
 */
function leafGeometry(length, width, droop, fold) {
    var N = 6;
    var pos = [], idx = [];
    for (var i = 0; i <= N; i++) {
        var t = i / N;
        var half = width / 2 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.85);
        var y = length * t, z = -droop * length * t * t;
        pos.push(-half, y, z + fold * half, 0, y, z, half, y, z + fold * half);
    }
    for (i = 0; i < N; i++) {
        var a = i * 3;
        idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
}

/** The glow around a lamp: a spot of light that always faces the camera. Light, not a thing: rays go through. */
function glow(color, size) {
    var sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: haloMap(), color: color, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending
    }));
    sprite.scale.set(size, size, 1);
    sprite.raycast = function () {};
    return sprite;
}

/** Light that is painted on a surface rather than worked out: a see-through plane that only adds to what is behind it. */
function lightDecal(w, h, map) {
    var mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({
        map: map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    mesh.raycast = function () {};
    return mesh;
}

function rectPath(path, hw, hh) {
    path.moveTo(-hw, -hh);
    path.lineTo(hw, -hh);
    path.lineTo(hw, hh);
    path.lineTo(-hw, hh);
    path.closePath();
    return path;
}

// ---------------------------------------------------------------------- room

/** Floorboards running along x: a patch of them, which repeats without a seam. */
function floorboards() {
    var rand = seeded(7);
    var S = 1024, ROWS = 8;
    var rowH = S / ROWS;
    var tex = canvasTexture(S, S, 1, function (ctx) {
        for (var r = 0; r < ROWS; r++) {
            var y = r * rowH;
            // two boards to the row, butted at different places; the second one wraps around
            var joints = [rand() * S * 0.5, S * 0.5 + rand() * S * 0.5];
            joints.forEach(function (x0, i) {
                var len = (i ? joints[0] + S : joints[1]) - x0;
                var light = 0.9 + rand() * 0.2;
                ctx.fillStyle = "rgb(" + Math.round(112 * light) + "," + Math.round(68 * light) + "," + Math.round(40 * light) + ")";
                ctx.fillRect(x0, y, len, rowH);
                ctx.fillRect(x0 - S, y, len, rowH);
            });
            // grain: long, slightly wavy streaks
            for (var g = 0; g < 46; g++) {
                var gy = y + 3 + rand() * (rowH - 6);
                var gx = rand() * S, glen = 150 + rand() * 600, wave = (rand() - 0.5) * 8;
                ctx.strokeStyle = rand() < 0.7 ? "rgba(52, 26, 10, " + (0.06 + rand() * 0.14) + ")" : "rgba(255, 214, 170, " + (0.04 + rand() * 0.07) + ")";
                ctx.lineWidth = 0.6 + rand() * 1.6;
                [0, -S].forEach(function (shift) {
                    ctx.beginPath();
                    ctx.moveTo(gx + shift, gy);
                    ctx.quadraticCurveTo(gx + shift + glen / 2, gy + wave, gx + shift + glen, gy);
                    ctx.stroke();
                });
            }
            // the gaps between boards
            ctx.fillStyle = "rgba(30, 14, 6, 0.7)";
            ctx.fillRect(0, y, S, 1.5);
            joints.forEach(function (x0) {
                ctx.fillRect(x0, y, 1.5, rowH);
            });
        }
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
}

/** Short pile of the rug: a speckle of lighter and darker tufts. */
function rugPile() {
    var rand = seeded(3);
    var tex = canvasTexture(256, 256, 1, function (ctx) {
        ctx.fillStyle = "#756d63";
        ctx.fillRect(0, 0, 256, 256);
        for (var i = 0; i < 9000; i++) {
            ctx.fillStyle = rand() < 0.5 ? "rgba(255, 250, 240, " + rand() * 0.16 + ")" : "rgba(30, 24, 20, " + rand() * 0.2 + ")";
            ctx.fillRect(rand() * 256, rand() * 256, 1 + rand() * 2, 1 + rand() * 3);
        }
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
}

/** What is seen between the slats of the blind: trees in the sun, out of focus. */
function gardenView() {
    var rand = seeded(21);
    return canvasTexture(256, 256, 1, function (ctx) {
        var sky = ctx.createLinearGradient(0, 0, 0, 256);
        sky.addColorStop(0, "#f4f6ec");
        sky.addColorStop(0.45, "#dbe8bd");
        sky.addColorStop(1, "#8fb04f");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, 256, 256);
        if ("filter" in ctx) ctx.filter = "blur(5px)";
        var greens = ["#3f6f22", "#5d8f2f", "#7fae3e", "#a9c95a", "#2f5a1c", "#c9da7a"];
        for (var i = 0; i < 90; i++) {
            ctx.fillStyle = greens[Math.floor(rand() * greens.length)];
            ctx.globalAlpha = 0.5 + rand() * 0.4;
            ctx.beginPath();
            ctx.arc(rand() * 256, 50 + rand() * 220, 10 + rand() * 34, 0, Math.PI * 2);
            ctx.fill();
        }
    });
}

/** The blind's measures, which follow from the window's: where it hangs, its slats (how long, the top one's height, how many) and its bottom rail (how high, and its middle with the blind down: on the window's frame). */
function blindSize() {
    var T = WINDOW.frame;
    var top = WINDOW.y1 - T - 110, bottom = WINDOW.y0 + T + 60;
    return {
        x: ROOM_X1 - BLIND.off, z: (WINDOW.z0 + WINDOW.z1) / 2, len: WINDOW.z1 - WINDOW.z0 - 2 * T + 60, // (a little wider than the panes)
        top: top, count: Math.ceil((top - bottom) / BLIND.pitch),
        rail: { h: 34, down: WINDOW.y0 + T + 17 }
    };
}

/**
 * The sunlight that gets into the room past the blind, as it lands on the back wall
 * and on the floor before it: a material for lightDecal()-like planes that works out,
 * for every point of them, where the light that falls there (along SUN) came through
 * the blind's plane, and whether anything was in its way: only a pane of the window
 * lets it in, the part of it under the blind all of it, the slats that hang a strip
 * between every two (`uGap` of the way from one to the next), the bundle of slats
 * on the bottom rail none. `uRail` = the bottom of the blind, `uStack` = the top of
 * that bundle. So the stripes follow the blind as it is pulled up and as its slats
 * are turned, with nothing redrawn.
 */
function sunlight(patch) {
    var T = WINDOW.frame, B = blindSize();
    var mat = new THREE.ShaderMaterial({
        uniforms: {
            uSun: { value: new THREE.Vector3().fromArray(SUN).normalize() },
            uBlind: { value: B.x },
            uSashes: { value: new THREE.Vector4(WINDOW.z0 + T, B.z - T / 2, B.z + T / 2, WINDOW.z1 - T) },
            uGlass: { value: WINDOW.y0 + T },
            uSlats: { value: new THREE.Vector2(B.top, BLIND.pitch) },
            uRail: { value: WINDOW.y0 + T },
            uStack: { value: WINDOW.y0 + T },
            uGap: { value: BLIND.gap },
            uFade: { value: new THREE.Vector2(ROOM_X1 - patch, patch) }, // weaker the further it lands from the window
            uColor: { value: new THREE.Color(0xffba70) },
            uAlpha: { value: 0.24 }
        },
        vertexShader: [
            "varying vec3 vWorld;",
            "void main() {",
            "    vec4 world = modelMatrix * vec4(position, 1.0);",
            "    vWorld = world.xyz;",
            "    gl_Position = projectionMatrix * viewMatrix * world;",
            "}"
        ].join("\n"),
        fragmentShader: [
            "uniform vec3 uSun;",
            "uniform float uBlind;",
            "uniform vec4 uSashes;",
            "uniform float uGlass;",
            "uniform vec2 uSlats;",
            "uniform float uRail;",
            "uniform float uStack;",
            "uniform float uGap;",
            "uniform vec2 uFade;",
            "uniform vec3 uColor;",
            "uniform float uAlpha;",
            "varying vec3 vWorld;",
            "float within(float v, float lo, float hi, float soft) {",
            "    return smoothstep(lo - soft, lo + soft, v) * (1.0 - smoothstep(hi - soft, hi + soft, v)) * clamp((hi - lo) / (2.0 * soft), 0.0, 1.0);",
            "}",
            "void main() {",
            "    float t = (vWorld.x - uBlind) / uSun.x;", // how far the light has come from the blind,
            "    vec3 from = vWorld - uSun * t;",          // and where it went through its plane
            "    float soft = 9.0 + 0.004 * t;",           // (the further, the softer its edges)
            "    float pane = within(from.z, uSashes.x, uSashes.y, soft) + within(from.z, uSashes.z, uSashes.w, soft);",
            "    float under = within(from.y, uGlass, uRail, soft);",
            "    float edge = soft / uSlats.y;",
            "    float strip = within(fract((uSlats.x - from.y) / uSlats.y), 0.5 - 0.5 * uGap, 0.5 + 0.5 * uGap, edge);",
            "    float hung = within(from.y, uStack, uSlats.x, soft);",
            "    float far = clamp((vWorld.x - uFade.x) / uFade.y, 0.0, 1.0);",
            "    gl_FragColor = vec4(uColor, uAlpha * mix(0.25, 1.0, far) * pane * max(under, strip * hung) * step(0.0, t));",
            "    #include <tonemapping_fragment>",
            "    #include <colorspace_fragment>",
            "}"
        ].join("\n"),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });
    return mat;
}

/**
 * The room: floor, rug, four walls (dark, like the reference picture), ceiling and the
 * window (its blind is a part of its own: buildBlind). Every surface faces inwards
 * only, so a camera that backs out through a wall sees the room through it. Nothing
 * here casts a shadow; the sunlight that falls through the blind is painted on (see
 * sunlight(); `userData.sun` is its material, which the two patches share).
 */
function buildRoom() {
    var group = new THREE.Group();
    group.name = "room";
    var w = ROOM_X1 - ROOM_X0, d = ROOM_Z1 - ROOM_Z0, h = CEILING_Y - FLOOR_Y;
    var cx = (ROOM_X0 + ROOM_X1) / 2, cy = (FLOOR_Y + CEILING_Y) / 2, cz = (ROOM_Z0 + ROOM_Z1) / 2;
    // (dithered: the lamp's light fades across the wall too slowly for 8 bits a colour)
    var paint = new THREE.MeshStandardMaterial({ color: COLOR_WALL, roughness: 0.92, dithering: true });
    var add = function (mesh, x, y, z) {
        mesh.position.set(x, y, z);
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
    };

    var TILE = 100 * CM; // what the floorboards' picture covers: eight boards across, and twice that along them
    var boards = floorboards();
    boards.repeat.set(w / (2 * TILE), d / TILE);
    var floor = add(new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: boards, roughness: 0.55 })), cx, FLOOR_Y, cz);
    floor.rotation.x = -Math.PI / 2;

    var pile = rugPile();
    pile.repeat.set((RUG.x1 - RUG.x0) / 500, (RUG.z1 - RUG.z0) / 500);
    var rugMaterial = new THREE.MeshStandardMaterial({ map: pile, roughness: 0.95 });
    add(new THREE.Mesh(new THREE.BoxGeometry(RUG.x1 - RUG.x0, RUG.h, RUG.z1 - RUG.z0), rugMaterial),
        (RUG.x0 + RUG.x1) / 2, FLOOR_Y + RUG.h / 2, (RUG.z0 + RUG.z1) / 2);

    // walls: the right one has the window's opening (drawn in z and y: the plane is turned to face the room)
    add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), paint), cx, cy, ROOM_Z0);
    add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), paint), cx, cy, ROOM_Z1).rotation.y = Math.PI;
    add(new THREE.Mesh(new THREE.PlaneGeometry(d, h), paint), ROOM_X0, cy, cz).rotation.y = Math.PI / 2;
    var right = new THREE.Shape();
    right.moveTo(ROOM_Z0, FLOOR_Y);
    right.lineTo(ROOM_Z1, FLOOR_Y);
    right.lineTo(ROOM_Z1, CEILING_Y);
    right.lineTo(ROOM_Z0, CEILING_Y);
    right.closePath();
    var opening = new THREE.Path();
    opening.moveTo(WINDOW.z0, WINDOW.y0);
    opening.lineTo(WINDOW.z0, WINDOW.y1);
    opening.lineTo(WINDOW.z1, WINDOW.y1);
    opening.lineTo(WINDOW.z1, WINDOW.y0);
    opening.closePath();
    right.holes.push(opening);
    add(new THREE.Mesh(new THREE.ShapeGeometry(right), paint), ROOM_X1, 0, 0).rotation.y = -Math.PI / 2;
    var ceiling = add(new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: 0x55555c, roughness: 0.95 })), cx, CEILING_Y, cz);
    ceiling.rotation.x = Math.PI / 2;

    var dark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
    var SKIRT = 0x1b1b1f, FRAME = 0x141416;
    var doorX0 = DOOR.x - (DOOR.w / 2 + DOOR.casing) * CM, doorX1 = DOOR.x + (DOOR.w / 2 + DOOR.casing) * CM;
    var trim = [
        boxAt(w, SKIRTING.h, SKIRTING.d, cx, FLOOR_Y + SKIRTING.h / 2, ROOM_Z0 + SKIRTING.d / 2, SKIRT),
        // (the front wall's stops at either side of the door)
        boxAt(doorX0 - ROOM_X0, SKIRTING.h, SKIRTING.d, (ROOM_X0 + doorX0) / 2, FLOOR_Y + SKIRTING.h / 2, ROOM_Z1 - SKIRTING.d / 2, SKIRT),
        boxAt(ROOM_X1 - doorX1, SKIRTING.h, SKIRTING.d, (doorX1 + ROOM_X1) / 2, FLOOR_Y + SKIRTING.h / 2, ROOM_Z1 - SKIRTING.d / 2, SKIRT),
        boxAt(SKIRTING.d, SKIRTING.h, d, ROOM_X0 + SKIRTING.d / 2, FLOOR_Y + SKIRTING.h / 2, cz, SKIRT),
        boxAt(SKIRTING.d, SKIRTING.h, d, ROOM_X1 - SKIRTING.d / 2, FLOOR_Y + SKIRTING.h / 2, cz, SKIRT)
    ];

    // window: a frame with two sashes in the opening, a sill, and the garden beyond
    var T = WINDOW.frame;
    var wz = (WINDOW.z0 + WINDOW.z1) / 2, wy = (WINDOW.y0 + WINDOW.y1) / 2;
    var wl = WINDOW.z1 - WINDOW.z0, wh = WINDOW.y1 - WINDOW.y0;
    var fx = ROOM_X1 + 40;             // the frame sits in the wall, mostly outside
    trim.push(
        boxAt(160, T, wl, fx, WINDOW.y1 - T / 2, wz, FRAME),
        boxAt(160, T, wl, fx, WINDOW.y0 + T / 2, wz, FRAME),
        boxAt(160, wh, T, fx, wy, WINDOW.z0 + T / 2, FRAME),
        boxAt(160, wh, T, fx, wy, WINDOW.z1 - T / 2, FRAME),
        boxAt(160, wh, T, fx, wy, wz, FRAME),
        boxAt(240, 40, wl + 160, ROOM_X1 - 110, WINDOW.y0 - 20, wz, FRAME)
    );
    var garden = add(new THREE.Mesh(
        new THREE.PlaneGeometry(wl + 1600, wh + 1500),
        new THREE.MeshBasicMaterial({ map: gardenView(), toneMapped: false })
    ), ROOM_X1 + 300, wy - 150, wz + 200);
    garden.rotation.y = -Math.PI / 2;
    garden.receiveShadow = false;

    var trimMesh = fuse(trim, dark);
    trimMesh.castShadow = false;
    group.add(trimMesh);

    // sunlight: what gets past the blind lands on the back wall or, lower down, on the
    // floor first (just above the rug, which it crosses)
    var PATCH_W = 150 * CM, PATCH_H = 215 * CM, PATCH_D = 110 * CM; // how far the light reaches: along the wall, up it, across the floor
    var sun = sunlight(PATCH_W);
    var patch = function (h) {
        var mesh = new THREE.Mesh(new THREE.PlaneGeometry(PATCH_W, h), sun);
        mesh.raycast = function () {};
        return mesh;
    };
    add(patch(PATCH_H), ROOM_X1 - PATCH_W / 2, FLOOR_Y + PATCH_H / 2, ROOM_Z0 + 2);
    add(patch(PATCH_D), ROOM_X1 - PATCH_W / 2, FLOOR_Y + RUG.h + 1, ROOM_Z0 + PATCH_D / 2).rotation.x = -Math.PI / 2;
    group.userData.sun = sun;

    return group;
}

// --------------------------------------------------------------------- blind

/**
 * The venetian blind in the window: a head rail, the slats hanging under it (tilted,
 * the outer edge up), the bottom rail, the cords they hang by, and at the end of it
 * that is nearer to the room its two controls: the wand that turns the slats and the
 * cord, with a wooden tassel, that pulls the blind up. Blind (index.js) keeps how far
 * down it is and how its slats are turned, and `userData.set(lowered, turned)` puts
 * it so: pulled up, the bottom rail gathers the slats into a bundle, where they lie
 * flat. Every slat is a mesh of its own (`userData.slats`, from the top). What a click
 * works is said by `userData.blind` of the mesh: "turn" (a slat that hangs, the wand)
 * or "pull" (the cord, the bottom rail, a slat in the bundle); the wand and the cord,
 * too thin to be hit, each have a box around them that is not drawn (`userData.zones`).
 * Those two can also be taken in the hand (`userData.grip` of their meshes and boxes:
 * "wand" / "cord"): the cord's tassel then goes up and down with the pointer
 * (`userData.cordAt(ray)` = the height at which a ray passes the cord,
 * `userData.loweredAt(y)` = how far down the blind is with the tassel hanging there).
 * `userData.cover` = { rail, stack }: the bottom of the blind and the top of the bundle,
 * which is what the sunlight goes by. It casts no shadow, like the room.
 */
function buildBlind() {
    var group = new THREE.Group();
    group.name = "blind";
    var S = blindSize(), n = S.count;
    var FRAME = 0x141416, SLAT = 0x1d1d20, CORD = 0x2a2a2e, PALE = 0xcfccc2, WOOD = 0xb9824a;
    var dark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
    var add = function (mesh, x, y, z, does, grip) {
        mesh.position.set(x, y, z);
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        if (does) mesh.userData.blind = does;
        if (grip) mesh.userData.grip = grip;
        group.add(mesh);
        return mesh;
    };
    var HEAD = { w: 90, h: 80 };
    var headY = WINDOW.y1 - WINDOW.frame - HEAD.h / 2, under = headY - HEAD.h / 2;
    var HANG = 100;                    // how far in front of the blind's middle its controls hang
    var WAND_Z = WINDOW.z1 - WINDOW.frame - 110, CORD_Z = WAND_Z - 230;
    var WAND = { len: 68 * CM, r: 10, grip: 15 };
    var PULL = { down: 52 * CM, up: 108 * CM, tassel: 90 }; // how far the cord hangs with the blind down, and pulled up
    // the head rail, and the two arms its controls hang from
    add(fuse([
        boxAt(HEAD.w, HEAD.h, S.len + 30, S.x, headY, S.z, FRAME),
        boxAt(HANG - HEAD.w / 2 + 14, 12, 16, S.x - (HANG + HEAD.w / 2 + 14) / 2, under + 12, WAND_Z, FRAME),
        boxAt(HANG - HEAD.w / 2 + 14, 12, 16, S.x - (HANG + HEAD.w / 2 + 14) / 2, under + 12, CORD_Z, FRAME)
    ], dark), 0, 0, 0);

    var slatGeo = tint(new THREE.BoxGeometry(BLIND.slat, 6, S.len), SLAT);
    var slats = [];
    for (var i = 0; i < n; i++) slats.push(add(new THREE.Mesh(slatGeo, dark), S.x, S.top - i * BLIND.pitch, S.z, "turn"));
    var rail = add(new THREE.Mesh(tint(new THREE.BoxGeometry(56, S.rail.h, S.len), FRAME), dark), S.x, S.rail.down, S.z, "pull");
    // the cords the slats hang by: built one unit long, from the head rail down
    var ladders = add(fuse([-0.36, 0, 0.36].map(function (k) {
        return tint(new THREE.BoxGeometry(5, 1, 5).translate(30, -0.5, k * S.len), CORD);
    }), dark), S.x, S.top + 30, S.z);

    // the wand: a clear rod with a six-sided grip, which turns around itself
    var wand = add(fuse([
        tint(new THREE.CylinderGeometry(WAND.r, WAND.r, WAND.len, 6).translate(0, -WAND.len / 2, 0), PALE),
        tint(new THREE.CylinderGeometry(WAND.grip, WAND.grip, 0.28 * WAND.len, 6).translate(0, -0.86 * WAND.len, 0), PALE),
        tint(new THREE.SphereGeometry(WAND.grip, 10, 8).translate(0, -WAND.len, 0), PALE)
    ], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25 })), S.x - HANG, under + 6, WAND_Z, "turn", "wand");
    // the cord: built one unit long, with its tassel at the end
    var line = add(new THREE.Mesh(tint(new THREE.BoxGeometry(7, 1, 7).translate(0, -0.5, 0), PALE), dark), S.x - HANG, under + 6, CORD_Z, "pull", "cord");
    var tassel = add(fuse([
        tubAt(20, 9, PULL.tassel * 0.7, 0, -PULL.tassel, 0, WOOD, 16),
        tubAt(9, 6, PULL.tassel * 0.3, 0, -PULL.tassel * 0.3, 0, WOOD, 16)
    ], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 })), S.x - HANG, 0, CORD_Z, "pull", "cord");
    // and around each, room for the pointer: boxes that are there for it alone
    var zone = function (z, does, grip) {
        var box = add(new THREE.Mesh(new THREE.BoxGeometry(70, 1, 190).translate(0, -0.5, 0), dark), S.x - HANG, under + 6, z, does, grip);
        box.visible = false;
        return box;
    };
    var zones = { turn: zone(WAND_Z, "turn", "wand"), pull: zone(CORD_Z, "pull", "cord") };
    zones.turn.scale.y = WAND.len + 2 * WAND.grip;

    var FREE = 30;                     // how far over the bundle a slat hangs before that takes it up
    var up = S.top - S.rail.h / 2 - 3 - (n - 1) * BLIND.stack; // the rail's middle with the blind all the way up
    group.userData.slats = slats;
    group.userData.rail = rail;
    group.userData.wand = wand;
    group.userData.tassel = tassel;
    group.userData.zones = zones;
    group.userData.cover = { rail: 0, stack: 0 };
    /** Puts the blind as far down (0 = all the way up, 1 = down) and its slats as far shut (0 = open, 1 = shut) as said. */
    group.userData.set = function (lowered, turned) {
        var y = up + (S.rail.down - up) * lowered;
        var tilt = BLIND.tilt + (BLIND.shut - BLIND.tilt) * turned;
        var stack = y + S.rail.h / 2;
        rail.position.y = y;
        slats.forEach(function (slat, i) {
            var hangs = S.top - i * BLIND.pitch, lies = y + S.rail.h / 2 + 3 + (n - 1 - i) * BLIND.stack;
            var free = Math.min(Math.max((hangs - lies) / FREE, 0), 1);
            slat.position.y = Math.max(hangs, lies);
            slat.rotation.z = tilt * free;
            slat.userData.blind = free > 0 ? "turn" : "pull";
            if (free < 1) stack = Math.max(stack, slat.position.y + 3);
        });
        ladders.scale.y = S.top + 30 - y;
        wand.rotation.y = turned * 3 * Math.PI;
        var hang = PULL.up + (PULL.down - PULL.up) * lowered;
        line.scale.y = hang;
        tassel.position.y = under + 6 - hang;
        zones.pull.scale.y = hang + PULL.tassel + 20;
        group.userData.cover.rail = y - S.rail.h / 2;
        group.userData.cover.stack = stack;
    };
    /** The height at which a ray passes the cord (the point of the cord's line that is nearest to it), or null if it runs along it. */
    group.userData.cordAt = function (ray) {
        var to = new THREE.Vector3(S.x - HANG - ray.origin.x, -ray.origin.y, CORD_Z - ray.origin.z);
        var slope = ray.direction.y, flat = 1 - slope * slope;
        if (flat < 1e-6) return null;
        // (the nearest points of the two lines: s up the cord's from y = 0, t along the ray)
        return (slope * to.dot(ray.direction) - to.y) / flat;
    };
    /** How far down the blind is (as `set` takes it, not kept within 0 and 1) with the top of the cord's tassel at a height. */
    group.userData.loweredAt = function (y) {
        return (under + 6 - y - PULL.up) / (PULL.down - PULL.up);
    };
    group.userData.set(1, 0);
    return group;
}

// ---------------------------------------------------------------------- lamp

/**
 * The lamp that hangs from the middle of the ceiling: a rose, a cord, and a black
 * shade over the bulb. Built in centimetres from the ceiling down, the group scaled
 * by CM. What it lights is the room's own lights (see Monitor3D.syncLight); here are
 * only the signs of it, which `userData.lit(on)` switches: the bulb and the inside
 * of the shade shine, a glow stands around them, and a pool of light lies on the
 * floor under it (`userData.bulb`, `.shade`, `.inside`, `.halo`, `.pool`). It casts no
 * shadow: the light that does comes from where it hangs.
 */
function buildLamp() {
    var group = new THREE.Group();
    group.name = "lamp";
    var L = LAMP, BLACK = 0x121214;
    var V2 = THREE.Vector2;
    var add = function (mesh) {
        mesh.castShadow = mesh.receiveShadow = false;
        group.add(mesh);
        return mesh;
    };
    var neck = -L.cord;                // where the shade begins
    add(fuse([
        tubAt(5.5, 5.5, 2.2, 0, -2.2, 0, BLACK, 28),
        tubAt(0.28, 0.28, L.cord - 2, 0, neck, 0, 0x1c1c1f, 8),
        tubAt(2.3, 2.3, 7.5, 0, neck - 5.5, 0, BLACK, 20)
    ], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.3 })));
    var outline = function (grow) {
        return [[2.2, 0], [3.4, -1.3], [8.2, -5], [13.6, -10.4], [L.r, -L.h]].map(function (p) {
            return new V2(p[0] * grow, neck + p[1]);
        });
    };
    var shade = add(new THREE.Mesh(
        new THREE.LatheGeometry(outline(1), 48),
        new THREE.MeshStandardMaterial({ color: BLACK, roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide })
    ));
    var inside = add(new THREE.Mesh(
        new THREE.LatheGeometry(outline(0.985), 48),
        new THREE.MeshStandardMaterial({ color: 0xd9d4c6, roughness: 0.8, side: THREE.DoubleSide, emissive: 0xffc98a })
    ));
    var bulb = add(new THREE.Mesh(
        new THREE.SphereGeometry(3.2, 24, 16),
        new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.3, emissive: 0xffdfae })
    ));
    bulb.position.y = neck - 8.6;
    var halo = glow(0xffd9a0, 30);
    halo.position.y = neck - 11;
    var pool = lightDecal(330, 330, canvasTexture(128, 128, 1, function (ctx) {
        var g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, "rgba(255, 214, 160, 0.16)");
        g.addColorStop(0.45, "rgba(255, 206, 150, 0.08)");
        g.addColorStop(1, "rgba(255, 200, 140, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
    }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = (FLOOR_Y + RUG.h + 2 - CEILING_Y) / CM; // (just above the rug)
    group.add(halo, pool);

    group.userData.shade = shade;
    group.userData.inside = inside;
    group.userData.bulb = bulb;
    group.userData.halo = halo;
    group.userData.pool = pool;
    group.userData.lit = function (on) {
        bulb.material.emissiveIntensity = on ? 3 : 0;
        inside.material.emissiveIntensity = on ? 0.9 : 0;
        halo.visible = pool.visible = on;
    };
    group.userData.lit(true);
    group.scale.setScalar(CM);
    group.position.set(L.x, CEILING_Y - 1, L.z);
    return group;
}

// ---------------------------------------------------------------------- door

/**
 * The door in the front wall, shut, and beside it the lamp's switch. Built in
 * centimetres as seen from inside the room (x to the right, y up from the floor, z
 * into the room), the group scaled by CM and turned to face the room. A black casing
 * like the window's frame (`userData.casing`), a wooden leaf with two panels (`.leaf`),
 * hinges on the left (`.hinges`), a lever handle and a keyhole on the right
 * (`.handle`); right of it, at the height of a hand, the switch:
 * a plate (`userData.plate`) and its rocker (`userData.rocker`, tipped by
 * `userData.flip(on)`: in at the top when the lamp is on), both with
 * `userData.switch`. It is found in the dark: its plastic glows the more the darker
 * the room is (`userData.glow(dark)`, 0 to 1), and the small light in its rocker
 * (`userData.pilot`) is on while the lamp is off. Unlike the walls it has sides, which would show from behind the
 * wall: Monitor3D.hide() takes the whole part away while the camera is out there. It
 * casts no shadow, like the room.
 */
function buildDoor() {
    var group = new THREE.Group();
    group.name = "door";
    var D = DOOR, hw = D.w / 2, C = D.casing;
    var rand = seeded(29);
    var WOOD = 0xa87242, FRAME = 0x141416, STEEL = 0xb4b6b9;
    var CASE = 2.4, LEAF = 1.1, RAISE = 0.8, GAP = 0.35, STILE = 11.5;
    var board = function () {
        return new THREE.Color(WOOD).multiplyScalar(0.9 + rand() * 0.2);
    };
    var add = function (mesh) {
        mesh.castShadow = mesh.receiveShadow = false;
        group.add(mesh);
        return mesh;
    };
    var casing = add(fuse([
        boxAt(C, D.h + C, CASE, -hw - C / 2, (D.h + C) / 2, CASE / 2, FRAME),
        boxAt(C, D.h + C, CASE, hw + C / 2, (D.h + C) / 2, CASE / 2, FRAME),
        boxAt(D.w, C, CASE, 0, D.h + C / 2, CASE / 2, FRAME)
    ], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 })));
    // the leaf: a slab, and on it the stiles and rails that frame its two panels
    var lw = D.w - 2 * GAP, lh = D.h - GAP - 0.6;
    var front = LEAF + RAISE;
    var onLeaf = function (w, h, x, y) {
        return boxAt(w, h, RAISE, x, y, LEAF + RAISE / 2, board());
    };
    var RAILS = [[0.6, 22], [86, 15], [0.6 + lh - STILE, STILE]]; // each rail: its bottom, its height
    var wood = [
        boxAt(lw, lh, LEAF, 0, 0.6 + lh / 2, LEAF / 2, new THREE.Color(WOOD).multiplyScalar(0.82)),
        onLeaf(STILE, lh, -(lw - STILE) / 2, 0.6 + lh / 2),
        onLeaf(STILE, lh, (lw - STILE) / 2, 0.6 + lh / 2)
    ];
    RAILS.forEach(function (r) {
        wood.push(onLeaf(lw - 2 * STILE, r[1], 0, r[0] + r[1] / 2));
    });
    var leaf = add(fuse(wood, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })));
    // handle and keyhole on the stile away from the hinges, hinges on the casing's edge
    var hx = (lw - STILE) / 2, HANDLE_Y = 101;
    var along = function (geo) {       // (built upright, laid along z)
        return geo.rotateX(Math.PI / 2);
    };
    var metal = [
        tint(along(new THREE.CylinderGeometry(2.7, 2.7, 0.7, 28)).translate(hx, HANDLE_Y, front + 0.35), STEEL),
        tint(along(new THREE.CylinderGeometry(0.9, 0.9, 3.6, 14)).translate(hx, HANDLE_Y, front + 1.8), STEEL),
        tint(new THREE.CylinderGeometry(0.85, 0.85, 12.5, 14).rotateZ(Math.PI / 2).translate(hx - 5.4, HANDLE_Y, front + 3.6), STEEL),
        tint(along(new THREE.CylinderGeometry(1.7, 1.7, 0.5, 24)).translate(hx, HANDLE_Y - 11, front + 0.25), STEEL),
        boxAt(0.45, 1.5, 0.2, hx, HANDLE_Y - 11.2, front + 0.5, 0x101012),
        tint(along(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 10)).translate(hx, HANDLE_Y - 10.5, front + 0.5), 0x101012)
    ];
    var steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.7 });
    var handle = add(fuse(metal, steel));
    var hinges = add(fuse([24, 104, 184].map(function (y) {
        return tubAt(0.75, 0.75, 9, -hw - 0.1, y, CASE + 0.2, 0x77797c, 12);
    }), steel));

    // the switch
    var W = SWITCH, PLATE = 0.7;
    var plastic = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: SWITCH_GLOW.color, emissiveIntensity: 0 });
    var plate = add(new THREE.Mesh(tint(new THREE.BoxGeometry(W.w, W.h, PLATE), 0xdcd9d0), plastic));
    plate.position.set(W.x, W.y, PLATE / 2);
    var rocker = add(new THREE.Mesh(tint(new THREE.BoxGeometry(W.w * 0.46, W.h * 0.52, 1).translate(0, 0, 0.3), 0xf1efe8), plastic));
    rocker.position.set(W.x, W.y, PLATE);
    // (the light in the rocker: a small window near its lower end, which tips with it)
    var pilot = new THREE.Mesh(new THREE.BoxGeometry(W.w * 0.2, W.h * 0.05, 0.12), new THREE.MeshBasicMaterial({ color: 0x3a2a22, toneMapped: false }));
    pilot.position.set(0, -W.h * 0.17, 0.82);
    pilot.castShadow = pilot.receiveShadow = false;
    var pilotGlow = glow(SWITCH_GLOW.pilot, 3.4);
    pilotGlow.position.set(0, 0, 0.3);
    pilot.add(pilotGlow);
    rocker.add(pilot);
    plate.userData.switch = rocker.userData.switch = pilot.userData.switch = true;

    group.userData.casing = casing;
    group.userData.leaf = leaf;
    group.userData.handle = handle;
    group.userData.hinges = hinges;
    group.userData.plate = plate;
    group.userData.rocker = rocker;
    group.userData.pilot = pilot;
    /** Tips the rocker: in at the top with the lamp on, in at the bottom with it off, and then its light is on. */
    group.userData.flip = function (on) {
        rocker.rotation.x = on ? -0.16 : 0.16;
        pilot.material.color.setHex(on ? 0x3a2a22 : SWITCH_GLOW.pilot);
        pilotGlow.visible = !on;
    };
    /** The switch's plastic glows as for a room that dark (0 = light, 1 = no light at all). */
    group.userData.glow = function (dark) {
        plastic.emissiveIntensity = SWITCH_GLOW.dark * dark;
    };
    group.userData.flip(true);
    group.scale.setScalar(CM);
    group.rotation.y = Math.PI;
    group.position.set(D.x, FLOOR_Y, ROOM_Z1 - 1);
    return group;
}

// ------------------------------------------------------------------ pennants

/**
 * A twisted cord along a line of points (centimetres; it may bend along the door but
 * must not run straight out of it), `r` thick: three strands that go round once every
 * `pitch`, lit on their backs (`light`) and dark between them (`dark`). `sides` and
 * `turns` = how finely it is cut: around, and along each pitch.
 */
function cordAlong(points, r, pitch, light, dark, sides, turns) {
    var line = new THREE.CurvePath();
    for (var i = 1; i < points.length; i++) line.add(new THREE.LineCurve3(points[i - 1], points[i]));
    var length = line.getLength(), rings = Math.max(2, Math.ceil(length / pitch * turns));
    var a = new THREE.Color(dark), b = new THREE.Color(light), mix = new THREE.Color();
    var out = new THREE.Vector3(0, 0, 1);
    var pos = [], col = [], idx = [];
    for (i = 0; i <= rings; i++) {
        var p = line.getPointAt(i / rings);
        var t = line.getPointAt(Math.min(1, (i + 0.5) / rings)).sub(line.getPointAt(Math.max(0, (i - 0.5) / rings)));
        var n = new THREE.Vector3().crossVectors(t, out).normalize();
        var o = new THREE.Vector3().crossVectors(n, t).normalize();
        for (var j = 0; j < sides; j++) {
            var angle = j / sides * Math.PI * 2;
            var back = Math.abs(Math.cos(1.5 * angle - Math.PI * 3 * (i / rings * length) / pitch));
            var rr = r * (0.8 + 0.25 * back);
            pos.push(p.x + (n.x * Math.cos(angle) + o.x * Math.sin(angle)) * rr, p.y + (n.y * Math.cos(angle) + o.y * Math.sin(angle)) * rr, p.z + (n.z * Math.cos(angle) + o.z * Math.sin(angle)) * rr);
            mix.lerpColors(a, b, back);
            col.push(mix.r, mix.g, mix.b);
            if (i === rings) continue;
            var k = i * sides + j, next = i * sides + (j + 1) % sides;
            idx.push(k, next, k + sides, next, next + sides, k + sides);
        }
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
}

/** The height of a line of points [x, y] (x going up) at an x. */
function heightAt(line, x) {
    for (var i = 1; i < line.length - 1 && line[i][0] < x; i++);
    var a = line[i - 1], b = line[i];
    return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0] || 1)));
}

/**
 * One of the pennants on the door (`P` = its entry of PENNANTS, `index` = its number),
 * from the hook down: origin where its cord lies over the hook, centimetres, z out of
 * the door. All that hangs is the group `hang`, which turns around the origin.
 */
function buildPennant(P, index, picture) {
    var V = THREE.Vector3;
    var group = new THREE.Group(), hang = new THREE.Group();
    var rand = seeded(41 + index);
    var thread = new THREE.Color(P.color).multiplyScalar(PENNANT_BRIGHT);
    var px = 1 / P.scale;              // (the outlines are in the picture's pixels, from the middle of the cloth's top edge)
    var hw = P.edge[0][0] * px, top = -P.drop;

    // its outline, right half, from the top corner down the side and to the tip: the
    // corner where the side turns in is cut round
    var edge = P.edge.map(function (p) {
        return [p[0] * px, top - p[1] * px];
    });
    for (var pass = 0; pass < 2; pass++) {
        var round = [edge[0]];
        for (var i = 1; i < edge.length - 1; i++) {
            [[edge[i - 1], 0.25], [edge[i + 1], 0.25]].forEach(function (side) {
                var far = Math.hypot(side[0][0] - edge[i][0], side[0][1] - edge[i][1]);
                var share = Math.min(side[1], 2 / far);
                round.push([edge[i][0] + (side[0][0] - edge[i][0]) * share, edge[i][1] + (side[0][1] - edge[i][1]) * share]);
            });
        }
        edge = round.concat([edge[edge.length - 1]]);
    }
    var crown = P.crown.map(function (p) {
        return [p[0] * px, top - p[1] * px];
    });
    var below = edge.slice(1).reverse(); // (from the tip out to the side)

    // the cloth: a sheet of COLS × ROWS pieces between its top and its bottom edge, with a few soft folds
    var COLS = 44, ROWS = 36;
    var pos = [], uv = [], idx = [];
    for (i = 0; i <= COLS; i++) {
        var x = hw * Math.sin((i / COLS - 0.5) * Math.PI);
        var y1 = heightAt(crown, Math.abs(x)), y0 = heightAt(below, Math.abs(x));
        for (var j = 0; j <= ROWS; j++) {
            var y = y1 + (y0 - y1) * j / ROWS;
            var free = 1 - Math.pow(Math.abs(x) / hw, 4); // (held flat at the sides by the braid)
            var fold = Math.sin(x * 0.42 + y * 0.16 + index) * 0.1 + Math.sin(x * 0.2 - y * 0.27 + 2 * index) * 0.12;
            pos.push(x, y, 0.05 + fold * free);
            uv.push((P.at[0] + x * P.scale) / PENNANT_SHEET.w, 1 - (P.at[1] + (top - y) * P.scale) / PENNANT_SHEET.h);
            if (i === COLS || j === ROWS) continue;
            var k = i * (ROWS + 1) + j;
            idx.push(k, k + 1, k + ROWS + 1, k + 1, k + ROWS + 2, k + ROWS + 1);
        }
    }
    var sheet = new THREE.BufferGeometry();
    sheet.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    sheet.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    sheet.setIndex(idx);
    sheet.computeVertexNormals();
    var cloth = new THREE.Mesh(sheet, picture);

    // around it, from one top corner over the tip to the other: the braid (two cords
    // side by side) and the fringe. `rim(off)` = that line, so far outside the cloth
    var whole = edge.map(function (p) { return [-p[0], p[1]]; }).concat(edge.slice(0, -1).reverse());
    var rim = function (off) {
        return whole.map(function (p, i) {
            var a = whole[Math.max(i - 1, 0)], b = whole[Math.min(i + 1, whole.length - 1)];
            var d = new THREE.Vector2(b[0] - a[0], b[1] - a[1]).normalize();
            var out = i === edge.length - 1 ? off / Math.sin(Math.atan2(p[0] - a[0], a[1] - p[1])) : off; // (further at the tip, where two sides meet)
            return new V(p[0] + d.y * out, p[1] - d.x * out, 0);
        });
    };
    var raise = function (line, z) {
        return line.map(function (p) { return new V(p.x, p.y, z); });
    };
    var trim = [];
    var cord = function (points, r, pitch, sides, turns, shade) {
        var light = thread.clone().multiplyScalar(shade || 1);
        trim.push(cordAlong(points, r, pitch, light, light.clone().multiplyScalar(0.36), sides, turns));
    };
    cord(raise(rim(0.22), 0.16), 0.3, 1, 7, 5);
    cord(raise(rim(0.74), 0.14), 0.3, 1, 7, 5);
    var root = new THREE.CurvePath(), line = rim(0.95);
    for (i = 1; i < line.length; i++) root.add(new THREE.LineCurve3(line[i - 1], line[i]));
    var ends = [];                     // (where the fringe reaches to)
    var COUNT = Math.round(root.getLength() / 0.4);
    for (i = 0; i <= COUNT; i++) {
        var from = root.getPointAt(i / COUNT);
        var dir = root.getTangentAt(i / COUNT);
        // out from a side it hangs askew, from the slanting bottom straight down
        var aside = 0.85 * Math.sign(from.x) * Math.pow(Math.abs(dir.y), 5);
        var len = 3 + 1.2 * Math.abs(dir.x) + rand() * 0.35;
        var z = -0.12 + (i % 2) * 0.16 + rand() * 0.06;
        var lean = (rand() - 0.5) * 0.1;
        var mid = new V(from.x + (aside + lean) * len * 0.42, from.y - len * 0.42, z);
        var end = new V(mid.x + (aside * 0.6 + lean) * len * 0.5, mid.y - len * 0.5, z);
        ends.push(end);
        cord([new V(from.x, from.y, z), mid, end], 0.17, 0.8, 5, 1.5, (i % 2 ? 1 : 0.72) * (0.9 + rand() * 0.2));
    }

    // the cord it hangs by, a knot at either corner, and from each a tassel
    [-1, 1].forEach(function (side) {
        var knot = new V(side * (hw + 1), top - 0.5, 0.5);
        cord([new V(side * 0.1, 0.05, 0.1), new V(side * (hw + 0.3), top + 0.15, 0.4)], 0.34, 1.3, 9, 7);
        [[0, 0, 0.8], [side * 1.05, 0.2, 0.66], [side * 0.45, -0.95, 0.66]].forEach(function (n, i) {
            var loop = [];
            for (var k = 0; k <= 14; k++) {
                var a = k / 14 * Math.PI * 2 + i;
                loop.push(new V(knot.x + n[0] + Math.cos(a) * n[2], knot.y + n[1] + Math.sin(a) * n[2] * 0.8, knot.z + Math.sin(2 * a + i) * 0.28));
            }
            cord(loop, 0.42, 1.3, 7, 5);
            trim.push(ballAt(0.5, 0.45, 0.4, knot.x + n[0], knot.y + n[1], knot.z, thread.clone().multiplyScalar(0.5)));
        });
        var hx = knot.x + side * 1.15, hy = knot.y - 2.4, hz = 0.75;
        trim.push(ballAt(0.72, 0.7, 0.62, hx, hy, hz, thread));
        cord([new V(hx - 0.55, hy - 0.62, hz + 0.42), new V(hx + 0.55, hy - 0.62, hz + 0.42)], 0.2, 0.7, 6, 4);
        for (var s = 0; s < 40; s++) {
            var a = s * 2.4, r = Math.sqrt((s + 0.5) / 40); // (evenly over a round skirt)
            var sx = Math.cos(a) * r, sz = Math.sin(a) * r;
            cord([new V(hx + sx * 0.5, hy - 0.4, hz + sz * 0.35), new V(hx + sx * 1.1, hy - 2.1, hz + sz * 0.55), new V(hx + sx * 1.6, hy - 4.6 - rand() * 0.4, hz + sz * 0.6)],
                0.17, 0.9, 5, 1.5, 0.75 + 0.35 * (sz + 1) / 2 + rand() * 0.1);
        }
    });
    var trimming = fuse(trim, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
    trimming.raycast = function () {}; // (threads with gaps between them: it is held by the `zone`)

    // what the pointer meets: all of its outline, fringe and tassels included, and a
    // strip along either cord. Not drawn (a ray still meets it)
    var outline = new THREE.Shape();
    var wide = hw + 3.7;
    outline.moveTo(-wide, top + 0.6);
    outline.lineTo(-wide, top - 8);
    ends.forEach(function (p) {
        if (p.y < top - 8) outline.lineTo(p.x, p.y);
    });
    outline.lineTo(wide, top - 8);
    outline.lineTo(wide, top + 0.6);
    for (i = 24; i >= -24; i--) outline.lineTo(hw * i / 24, heightAt(crown, hw * Math.abs(i) / 24));
    outline.closePath();
    var strips = [-1, 1].map(function (side) {
        var s = new THREE.Shape();
        s.moveTo(0, -1);
        s.lineTo(side * (hw + 1), top - 0.5);
        s.lineTo(side * (hw + 1), top + 1.2);
        s.lineTo(0, 1);
        return s;
    });
    var zone = new THREE.Mesh(new THREE.ShapeGeometry([outline].concat(strips)).translate(0, 0, 1.4), new THREE.MeshBasicMaterial());
    zone.visible = false;
    zone.userData.pennant = cloth.userData.pennant = index;

    // its shadow on the door, painted (the light that casts shadows does not shine on
    // this wall): the same outline, blurred, a little lower
    var SW = 2 * wide + 8, reach = -ends.reduce(function (y, p) { return Math.min(y, p.y); }, 0), SH = reach + 8;
    var shade = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({
        transparent: true, depthWrite: false, opacity: 0.6,
        map: canvasTexture(SW, SH, 8, function (ctx) {
            // (drawn out of the canvas: only its shadow falls on it)
            ctx.shadowColor = "#000000";
            ctx.shadowBlur = 8 * 1.6;
            ctx.shadowOffsetX = SW * 8;
            ctx.translate(SW / 2 - SW, 4);
            ctx.scale(1, -1);
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            outline.getPoints().forEach(function (p) { ctx.lineTo(p.x, p.y); });
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(-hw, top);
            ctx.lineTo(0, 0);
            ctx.lineTo(hw, top);
            ctx.stroke();
        })
    }));
    shade.position.set(0.3, 4 - SH / 2 - 1, PENNANT_Z.shade - PENNANT_Z.plane);
    shade.raycast = function () {};
    hang.add(shade, cloth, trimming, zone);

    // the hook: a round plate of brushed steel on the door, and from it a bent bar that
    // the cord lies in
    var wall = P.wall - PENNANT_Z.plane, HOOK = 3.4, PLATE = 2.65;
    var STEEL = 0xc9cbce;
    var steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.7 });
    var hook = fuse([
        tint(new THREE.CylinderGeometry(PLATE - 0.12, PLATE, 0.6, 48).rotateX(Math.PI / 2).translate(0, HOOK, wall + 0.3), 0x8e9093),
        boxAt(0.8, 0.8, 0.6 - wall, 0, HOOK - 1.2, wall / 2 + 0.3, STEEL),
        tint(new THREE.CapsuleGeometry(0.5, 2.9, 6, 16).scale(1.05, 1, 0.5).translate(0, 0.85, 0.75), STEEL),
        tint(new THREE.CapsuleGeometry(0.36, 0.9, 6, 14).rotateX(Math.PI / 2).translate(0, -0.72, 0.2), STEEL)
    ], steel);
    var face = new THREE.Mesh(new THREE.CircleGeometry(PLATE - 0.14, 48), new THREE.MeshStandardMaterial({
        roughness: 0.4, metalness: 0.45,
        map: canvasTexture(64, 64, 4, function (ctx) {
            // (turned metal: the light stands on it in wedges)
            for (var i = 0; i < 180; i++) {
                var a = i / 180 * Math.PI * 2;
                var v = Math.round(188 + 46 * Math.cos(4 * a + 0.6) + 14 * Math.cos(6 * a));
                ctx.fillStyle = "rgb(" + v + "," + v + "," + (v + 2) + ")";
                ctx.beginPath();
                ctx.moveTo(32, 32);
                ctx.arc(32, 32, 46, a, a + 0.05);
                ctx.fill();
            }
            ctx.strokeStyle = "rgba(60, 62, 66, 0.18)";
            ctx.lineWidth = 0.3;
            for (var r = 3; r < 32; r += 1.7) {
                ctx.beginPath();
                ctx.arc(32, 32, r, 0, Math.PI * 2);
                ctx.stroke();
            }
        })
    }));
    face.position.set(0, HOOK, wall + 0.61);

    group.add(hang, hook, face);
    group.traverse(function (o) {
        if (o.isMesh) o.castShadow = o.receiveShadow = false;
    });
    group.position.set(0, P.y, PENNANT_Z.plane);
    group.userData = {
        name: P.name, hang: hang, cloth: cloth, trim: trimming, zone: zone, shade: shade, hook: hook,
        size: { w: 2 * wide, top: HOOK + PLATE, bottom: -reach } // (what its view is framed to)
    };
    return group;
}

/**
 * The two football pennants on the door: Guarani above, Flamengo below (PENNANTS), each
 * hanging by a cord from a hook: printed cloth (both prints are PENNANT_PRINTS) with a
 * braid, a fringe, and a knot and a tassel at either corner. Built like the door, in
 * centimetres as seen from inside the room, and like it taken away for a camera behind
 * the wall (Monitor3D.hide). `userData.each` = the two groups, whose `userData.hang` is
 * what swings (see Pennants in index.js); the meshes a pointer can take one by have
 * userData.pennant = its number. `userData.loaded` is set once the prints arrived.
 */
function buildPennants() {
    var group = new THREE.Group();
    group.name = "pennants";
    var satin = new THREE.MeshStandardMaterial({ color: 0x77736b, roughness: 0.55 });
    group.userData.each = PENNANTS.map(function (P, i) {
        return buildPennant(P, i, satin);
    });
    group.add.apply(group, group.userData.each);
    new THREE.TextureLoader().load(PENNANT_PRINTS, function (tex) {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        satin.map = tex;
        satin.color.setScalar(PENNANT_BRIGHT);
        satin.needsUpdate = true;
        group.userData.loaded = true;
        Monitor3D.requestRender();
    });
    group.scale.setScalar(CM);
    group.rotation.y = Math.PI;
    group.position.set(DOOR.x, FLOOR_Y, ROOM_Z1 - 1);
    return group;
}

// -------------------------------------------------------------------- poster

/** The sea of the map of the world, all over a WORLD.w × WORLD.h box. */
function worldSea(ctx) {
    var sea = ctx.createRadialGradient(WORLD.w * 0.5, WORLD.h * 0.42, 40, WORLD.w * 0.5, WORLD.h * 0.42, WORLD.w * 0.62);
    sea.addColorStop(0, "#e6f6fd");
    sea.addColorStop(1, "#bfe2e4");
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, WORLD.w, WORLD.h);
}

/**
 * Draws the map of the world (`map`: the document of WORLD.map) in a WORLD.w × WORLD.h
 * box: the countries whose codes are in `visited` in the colours they have in the file,
 * all others golden. The gold hides nothing: names and borders show on it. Returns the
 * codes of both: { visited, locked }.
 */
function drawWorld(ctx, map, visited) {
    var drawn = { visited: [], locked: [] };
    var golden = new Path2D();
    var coloured = [];
    map.querySelectorAll("#countries path").forEach(function (country) {
        var shape = new Path2D(country.getAttribute("d"));
        if (visited.indexOf(country.id) >= 0) {
            drawn.visited.push(country.id);
            coloured.push({ shape: shape, color: country.getAttribute("fill") });
        } else {
            drawn.locked.push(country.id);
            golden.addPath(shape);
        }
    });

    worldSea(ctx);
    ctx.lineJoin = "round";
    // the gold, with a sheen that runs across the whole map, as on one sheet of it
    var gold = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
    ["#c08a1e", "#e9c14d", "#cf9a26", "#f2d36b", "#c9921f", "#ecc653", "#bd861b"].forEach(function (color, i, all) {
        gold.addColorStop(i / (all.length - 1), color);
    });
    ctx.fillStyle = gold;
    ctx.fill(golden);
    ctx.strokeStyle = "#7d560f";
    ctx.lineWidth = 0.35;
    ctx.stroke(golden);
    ctx.strokeStyle = "#ffffff";
    coloured.forEach(function (country) {
        ctx.fillStyle = country.color;
        ctx.fill(country.shape);
        ctx.stroke(country.shape);
    });

    // what is written on it: white on the colours, and dark on the gold and the sea
    var names = new Path2D(map.getElementById("names").getAttribute("d"));
    var notes = new Path2D(map.getElementById("notes").getAttribute("d"));
    ctx.fillStyle = "#4a3208";
    ctx.fill(names);
    ctx.fillStyle = map.getElementById("notes").getAttribute("fill");
    ctx.fill(notes);
    var open = new Path2D();
    coloured.forEach(function (country) {
        open.addPath(country.shape);
    });
    ctx.save();
    ctx.clip(open);
    ctx.fillStyle = "#ffffff";
    ctx.fill(names);
    ctx.fill(notes);
    ctx.restore();
    return drawn;
}

/**
 * Framed poster on the back wall, over the desk, and the lamp that lights it from
 * above (a real spotlight, without shadows, close to the wall). Built around the
 * print's centre; group.userData.print is the print and .lamp the light. The print is
 * the map of the world: the sea alone until WORLD.map has arrived (userData.loaded);
 * from then on userData.paint(codes) draws it with those countries visited (done once,
 * with WORLD.visited) and userData.world = the codes on it, { visited, locked }.
 */
function buildPoster() {
    var group = new THREE.Group();
    group.name = "poster";
    var BORDER = POSTER_BORDER, DEPTH = 1.6 * CM, FILLET = 0.45 * CM;
    var hw = POSTER_W / 2, hh = POSTER_H / 2;
    var black = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.45 });
    var gold = new THREE.MeshStandardMaterial({ color: 0xb8935a, roughness: 0.35, metalness: 0.7 });
    var add = function (mesh, x, y, z) {
        mesh.position.set(x, y, z);
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
    };
    /** A flat frame between two rectangles, standing out from the wall. */
    var frame = function (outerHW, outerHH, innerHW, innerHH, depth) {
        var shape = rectPath(new THREE.Shape(), outerHW, outerHH);
        shape.holes.push(rectPath(new THREE.Path(), innerHW, innerHH));
        return new THREE.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: false });
    };
    add(new THREE.Mesh(frame(hw + BORDER, hh + BORDER, hw, hh, DEPTH), black), 0, 0, 0);
    add(new THREE.Mesh(frame(hw, hh, hw - FILLET, hh - FILLET, DEPTH * 0.55), gold), 0, 0, 0);
    var picture = canvasTexture(WORLD.w, WORLD.h, 5, worldSea);
    var print = add(new THREE.Mesh(
        new THREE.PlaneGeometry((hw - FILLET) * 2, (hh - FILLET) * 2),
        new THREE.MeshStandardMaterial({ map: picture, color: new THREE.Color().setScalar(WORLD.bright), roughness: 0.8 })
    ), 0, 0, DEPTH * 0.3);
    print.castShadow = false;
    new THREE.FileLoader().load(WORLD.map, function (text) {
        var map = new DOMParser().parseFromString(text, "image/svg+xml");
        group.userData.paint = function (visited) {
            group.userData.world = drawWorld(picture.image.getContext("2d"), map, visited);
            picture.needsUpdate = true;
            Monitor3D.requestRender();
        };
        group.userData.paint(WORLD.visited);
        WORLD.visited.forEach(function (code) {
            if (group.userData.world.visited.indexOf(code) < 0) console.warn(WORLD.map + " has no country \"" + code + "\"");
        });
        group.userData.loaded = true;
    });
    // (the board behind it, for whoever looks at the room from behind this wall)
    add(new THREE.Mesh(new THREE.BoxGeometry(hw * 2, hh * 2, 4), new THREE.MeshStandardMaterial({ color: 0x6f5a41, roughness: 0.9 })), 0, 0, 4);

    // lamp: a small can on an arm, pointing down the wall
    var LAMP_Y = hh + BORDER + 11 * CM, LAMP_Z = 8 * CM, LAMP_R = 3 * CM, LAMP_H = 7 * CM;
    var metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.4 });
    var BLACK = 0x111113;
    add(fuse([
        tint(new THREE.CylinderGeometry(1.8 * CM, 1.8 * CM, 0.6 * CM, 20).rotateX(Math.PI / 2).translate(0, LAMP_Y + LAMP_H * 0.75, 0.3 * CM), BLACK),
        tint(new THREE.CylinderGeometry(0.5 * CM, 0.5 * CM, LAMP_Z, 10).rotateX(Math.PI / 2).translate(0, LAMP_Y + LAMP_H * 0.75, LAMP_Z / 2), BLACK),
        tubAt(LAMP_R, LAMP_R, LAMP_H, 0, LAMP_Y, LAMP_Z, BLACK, 28)
    ], metal), 0, 0, 0);
    var bulb = add(new THREE.Mesh(
        new THREE.CircleGeometry(LAMP_R - 6, 28),
        new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false })
    ), 0, LAMP_Y - 0.5, LAMP_Z);
    bulb.rotation.x = Math.PI / 2;
    bulb.castShadow = bulb.receiveShadow = false;
    var halo = glow(0xffb866, 9 * CM);
    halo.position.set(0, LAMP_Y - 20, LAMP_Z);
    group.add(halo);

    var lamp = new THREE.SpotLight(0xffc88a, 9, 125 * CM, 1.1, 0.85, 0);
    lamp.position.set(0, LAMP_Y - 10, LAMP_Z);
    lamp.target.position.set(0, -hh * 0.5, 0.5 * CM);
    group.add(lamp, lamp.target);

    group.userData.print = print;
    group.userData.lamp = lamp;
    group.position.set(POSTER_X, POSTER_Y, ROOM_Z0 + 2);
    return group;
}

// -------------------------------------------------------------------- guitar

/**
 * Classical guitar hanging by its head from a hook on the back wall. Built in
 * centimetres (the group is scaled): origin at the bottom of the body, on its back,
 * y up the neck, z away from the wall.
 */
function buildGuitar() {
    var group = new THREE.Group();
    group.name = "guitar";
    var V = THREE.Vector3;
    var BODY = 49, DEPTH = 9.5;        // length and thickness of the body
    var SCALE = 65;                    // sounding length of the strings, nut to saddle
    var NUT = BODY + SCALE / 2;        // the neck meets the body at the 12th fret, half way
    var SADDLE = NUT - SCALE;
    var HEAD = 18.5;
    var OFF_WALL = 1.5;
    var SPRUCE = 0xd9a253, MAHOGANY = 0x7a4222, EBONY = 0x1a1512, BONE = 0xece6d6, ROSEWOOD = 0x3b2313, STEEL = 0x111113;
    /** Distance from the nut of the nth fret. */
    var fret = function (n) {
        return SCALE * (1 - Math.pow(2, -n / 12));
    };
    var BOARD_END = NUT - fret(19) - 0.7; // the fingerboard runs on to the soundhole
    /** Half the width of the fingerboard at a height: it widens from the nut down. */
    var boardHW = function (y) {
        return 2.6 + 0.5 * (NUT - y) / (SCALE / 2);
    };

    // body: half of its outline from the bottom up, mirrored, with a spline through it
    var half = [[0, 0], [7.5, 0.35], [13.5, 2.6], [17.2, 7], [18.5, 12.5], [17.2, 18.5], [13.8, 23.8], [12.2, 27.6],
        [12.7, 31.5], [13.9, 36], [13.4, 41], [10.6, 45.4], [5.6, 48.3], [0, 49]];
    var loop = half.concat(half.slice(1, -1).reverse().map(function (p) {
        return [-p[0], p[1]];
    }));
    var outline = new THREE.CatmullRomCurve3(loop.map(function (p) {
        return new V(p[0], p[1], 0);
    }), true).getPoints(140).map(function (p) {
        return new THREE.Vector2(p.x, p.y);
    });
    var body = new THREE.Mesh(
        new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth: DEPTH - 0.6, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelSegments: 3 }),
        // (the soundboard and the back; the sides, with the edge as the binding)
        [new THREE.MeshStandardMaterial({ color: SPRUCE, roughness: 0.3 }), new THREE.MeshStandardMaterial({ color: 0x5f3018, roughness: 0.3 })]
    );
    body.position.z = 0.3;
    body.castShadow = body.receiveShadow = true;
    // (the back is of the sides' wood: a sheet of it over the other end of the body)
    var back = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(outline)), body.material[1]);
    back.rotation.y = Math.PI;
    back.position.z = -0.02;
    group.add(body, back);

    var parts = [];
    var top = DEPTH + 0.02;            // just above the soundboard
    /** A flat piece between two heights, as wide as `hw` says at each: neck, fingerboard. */
    var taper = function (y0, y1, hw, z, depth, color) {
        var shape = new THREE.Shape();
        shape.moveTo(-hw(y0), y0);
        shape.lineTo(hw(y0), y0);
        shape.lineTo(hw(y1), y1);
        shape.lineTo(-hw(y1), y1);
        shape.closePath();
        return tint(new THREE.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: false }).translate(0, 0, z), color);
    };
    // soundhole and the rosette around it
    var HOLE_Y = BOARD_END - 4.6, HOLE_R = 4.25;
    parts.push(
        tint(new THREE.CircleGeometry(HOLE_R, 40).translate(0, HOLE_Y, top + 0.02), 0x050403),
        tint(new THREE.RingGeometry(HOLE_R + 0.25, HOLE_R + 0.5, 48).translate(0, HOLE_Y, top), ROSEWOOD),
        tint(new THREE.RingGeometry(HOLE_R + 0.5, HOLE_R + 1.6, 48).translate(0, HOLE_Y, top), 0x9a5a2b),
        tint(new THREE.RingGeometry(HOLE_R + 0.9, HOLE_R + 1.2, 48).translate(0, HOLE_Y, top + 0.01), 0xe2c48a),
        tint(new THREE.RingGeometry(HOLE_R + 1.6, HOLE_R + 1.85, 48).translate(0, HOLE_Y, top), ROSEWOOD)
    );
    // bridge: the strings are tied to its block and go over the saddle
    parts.push(
        boxAt(18.5, 2.8, 0.8, 0, SADDLE - 0.7, DEPTH + 0.4, ROSEWOOD),
        boxAt(8.6, 1.1, 0.4, 0, SADDLE - 1.3, DEPTH + 0.95, 0x2a180d),
        boxAt(8.2, 0.28, 0.5, 0, SADDLE, DEPTH + 0.95, BONE)
    );
    // neck, heel and fingerboard with its frets
    parts.push(
        taper(BODY - 0.4, NUT, boardHW, DEPTH - 2.2, 2.2, MAHOGANY),
        boxAt(5.6, 3.4, DEPTH - 3.2, 0, BODY + 1.4, (DEPTH - 1.2) / 2, MAHOGANY),
        taper(BOARD_END, NUT, boardHW, DEPTH, 0.6, EBONY),
        boxAt(5.2, 0.5, 0.5, 0, NUT + 0.25, DEPTH + 0.55, BONE)
    );
    for (var n = 1; n <= 19; n++) {
        var fy = NUT - fret(n);
        parts.push(boxAt(boardHW(fy) * 2, 0.2, 0.14, 0, fy, DEPTH + 0.65, 0xcfcdc4));
    }
    // head: slotted, with three rollers in each slot and their pegs out the sides
    var headShape = new THREE.Shape();
    [[-2.7, 0.5], [2.7, 0.5], [3.6, 3.4], [3.6, HEAD - 2.4], [2.7, HEAD - 0.6], [1.2, HEAD - 1], [0, HEAD],
        [-1.2, HEAD - 1], [-2.7, HEAD - 0.6], [-3.6, HEAD - 2.4], [-3.6, 3.4]].forEach(function (p, i) {
        if (i) headShape.lineTo(p[0], NUT + p[1]);
        else headShape.moveTo(p[0], NUT + p[1]);
    });
    headShape.closePath();
    var HEAD_Z = DEPTH - 2.2, HEAD_T = 1.7;
    var ROLLERS = [5.4, 9.2, 13];
    [-1, 1].forEach(function (side) {
        headShape.holes.push(roundedRect(new THREE.Path(), side * 1.45 - 0.7, NUT + 4, side * 1.45 + 0.7, NUT + 14.6, 0.65));
        parts.push(boxAt(0.16, 11.6, 1.3, side * 3.68, NUT + 9.2, HEAD_Z + HEAD_T / 2, 0xb89a57));
        ROLLERS.forEach(function (ry) {
            var y = NUT + ry;
            parts.push(
                tint(new THREE.CylinderGeometry(0.42, 0.42, 1.4, 10).rotateZ(Math.PI / 2).translate(side * 1.45, y, HEAD_Z + HEAD_T / 2), BONE),
                tint(new THREE.CylinderGeometry(0.17, 0.17, 1.7, 6).rotateZ(Math.PI / 2).translate(side * 4.5, y, HEAD_Z + 0.5), 0xb9b5a8),
                ballAt(0.5, 1, 0.7, side * 5.6, y, HEAD_Z + 0.5, BONE)
            );
        });
    });
    parts.push(tint(new THREE.ExtrudeGeometry(headShape, { depth: HEAD_T, bevelEnabled: false }).translate(0, 0, HEAD_Z), 0x4b2a17));
    // strings: from the bridge's block over the saddle to the nut, then into the head to their
    // rollers (the outer ones nearest the nut); the 6th, the lowest, is the first, on the left.
    // The stretch that sounds, saddle to nut, is a mesh of its own for each: it swings when
    // the string is plucked
    var SADDLE_Z = DEPTH + 1.22, NUT_Y = NUT + 0.25, NUT_Z = DEPTH + 0.85;
    var GAP = { saddle: 1.16, nut: 0.86 }; // from a string to the next
    /** A string's sounding stretch; `bend(by)` bows it sideways, its middle by so many cm (true if that moved it). */
    var stretch = function (from, to, r, material) {
        var along = to.clone().sub(from), length = along.length();
        var geo = new THREE.CylinderGeometry(r, r, length, 6, 16, true).translate(0, length / 2, 0);
        var mesh = new THREE.Mesh(geo, material);
        // (its own y runs along it, its x across the strings)
        var y = along.normalize(), x = new V().crossVectors(y, new V(0, 0, 1)).normalize();
        mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new V().crossVectors(x, y)));
        mesh.position.copy(from);
        mesh.receiveShadow = true; // (it casts none: too thin for one worth working out again at every swing)
        var spots = geo.attributes.position, rest = spots.array.slice();
        // (wherever it is in its swing, it is in this box: a ray looks no further for it)
        geo.computeBoundingBox();
        geo.boundingBox.expandByVector(new V(GUITAR_SWING, 0, 0));
        mesh.userData.length = length;
        mesh.userData.bent = 0;
        mesh.userData.bend = function (by) {
            if (by === mesh.userData.bent) return false;
            for (var v = 0; v < spots.count; v++) spots.array[v * 3] = rest[v * 3] + by * Math.sin(Math.PI * rest[v * 3 + 1] / length);
            spots.needsUpdate = true;
            mesh.userData.bent = by;
            return true;
        };
        return mesh;
    };
    var WOUND = 0xc9c3ae, NYLON = 0xf2f0e6; // the three low ones are wound with wire
    var wound = new THREE.MeshStandardMaterial({ color: WOUND, roughness: 0.35 });
    var nylon = new THREE.MeshStandardMaterial({ color: NYLON, roughness: 0.35 });
    var strings = [];
    for (var i = 0; i < 6; i++) {
        var k = i - 2.5;
        var bass = i < 3;
        var color = bass ? WOUND : NYLON;
        var r = [0.06, 0.052, 0.045, 0.05, 0.043, 0.036][i];
        var atSaddle = new V(k * GAP.saddle, SADDLE, SADDLE_Z);
        var atNut = new V(k * GAP.nut, NUT_Y, NUT_Z);
        var roller = new V((bass ? -1 : 1) * 1.45, NUT + ROLLERS[bass ? i : 5 - i], HEAD_Z + HEAD_T / 2 + 0.42);
        parts.push(rodAt(atNut, roller, r, color), rodAt(new V(k * GAP.saddle, SADDLE - 1.3, DEPTH + 1.15), atSaddle, r, color));
        strings.push(stretch(atSaddle, atNut, r, bass ? wound : nylon));
        group.add(strings[i]);
    }
    group.userData.strings = strings;
    // (the strings lie in one plane, from the saddle's line to the nut's)
    var onSaddle = new V(0, SADDLE, SADDLE_Z), run = new V(0, NUT_Y, NUT_Z).sub(onSaddle);
    var facing = new V(1, 0, 0).cross(run).normalize();
    /**
     * Where a ray of the scene goes through the strings: { across, along }. `across`
     * counts in strings: 0 on the 6th, 5 on the 1st, 2.5 half way between the 3rd and
     * the 4th, under 0 or over 5 beside them all; `along` is 0 at the saddle and 1 at
     * the nut (outside that, it is not their sounding length). Null for a ray that
     * comes from behind the guitar, or goes away from it.
     */
    group.userData.cross = function (ray) {
        var local = ray.clone().applyMatrix4(new THREE.Matrix4().copy(group.matrixWorld).invert());
        var closing = local.direction.dot(facing);
        if (closing > -1e-6) return null;
        var t = onSaddle.clone().sub(local.origin).dot(facing) / closing;
        if (t < 0) return null;
        var at = local.at(t, new V());
        var along = at.clone().sub(onSaddle).dot(run) / run.lengthSq();
        return { across: at.x / (GAP.saddle + (GAP.nut - GAP.saddle) * along) + 2.5, along: along };
    };
    // the hook: a plate on the wall, an arm, and a fork under the head, where it widens
    var HOOK_Y = NUT - 0.4, FORK_Z = DEPTH - 3.1;
    parts.push(
        boxAt(3, 9, 0.8, 0, HOOK_Y, 0.4 - OFF_WALL, STEEL),
        rodAt(new V(0, HOOK_Y, -OFF_WALL), new V(0, HOOK_Y, FORK_Z), 0.6, STEEL),
        boxAt(7.6, 0.9, 0.9, 0, HOOK_Y, FORK_Z, STEEL)
    );
    [-1, 1].forEach(function (side) {
        parts.push(rodAt(new V(side * 3.35, HOOK_Y, FORK_Z), new V(side * 3.35, HOOK_Y + 0.5, DEPTH + 0.5), 0.5, STEEL));
    });
    group.add(fuse(parts, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 })));

    group.scale.setScalar(CM);
    group.position.set(GUITAR_X, GUITAR_Y, ROOM_Z0 + OFF_WALL * CM);
    return group;
}

// --------------------------------------------------------------------- medal

/** Outline of the medal's panel on a path (a canvas one or a THREE one), around the medal's centre: sx, sy = its radius. */
function medalPanel(path, sx, sy) {
    var P = MEDAL_PANEL;
    path.moveTo(-P.top * sx, P.y1 * sy);
    path.lineTo(P.top * sx, P.y1 * sy);
    path.quadraticCurveTo(P.pinch * sx, 0, P.bottom * sx, P.y0 * sy);
    path.lineTo(-P.bottom * sx, P.y0 * sy);
    path.quadraticCurveTo(-P.pinch * sx, 0, -P.top * sx, P.y1 * sy);
    path.closePath();
    return path;
}

/**
 * What is struck on the medal's panel: two fighters on the ground, the one on his back
 * throwing the other over him, and "JIU JITSU" under them, gold on a dark ground.
 * Drawn from the medal's centre with its radius as 100, y down. With `relief`, how
 * high each thing stands (white = highest) instead of its colour: the same picture
 * as a bump map.
 */
function medalFace(relief) {
    var P = MEDAL_PANEL;
    var hw = Math.max(P.top, P.bottom) * 100, top = P.y1 * 100, h = (P.y1 - P.y0) * 100;
    var C = relief ? { ground: "#202020", groove: "#000000", metal: "#a4a4a4", shine: "#ffffff", grit: "rgba(255, 255, 255, 0.1)" }
        : { ground: "#2c1d0c", groove: "#1c1105", metal: "#d8a23b", shine: "#e9c067", grit: "rgba(216, 162, 59, 0.12)" };
    var SCALE = 6;
    var tex = canvasTexture(hw * 2, h, SCALE, function (ctx) {
        ctx.translate(hw, top);
        ctx.lineCap = ctx.lineJoin = "round";
        ctx.fillStyle = C.ground;
        ctx.fillRect(-hw, -top, hw * 2, h);
        // the ground is stippled, not smooth
        var rand = seeded(11);
        for (var i = 0; i < 3000; i++) {
            ctx.fillStyle = rand() < 0.5 ? C.grit : "rgba(0, 0, 0, 0.25)";
            ctx.fillRect((rand() * 2 - 1) * hw, rand() * h - top, 0.8, 0.8);
        }
        // (heights run into each other: nothing struck has a sharp edge)
        if (relief && "filter" in ctx) ctx.filter = "blur(" + SCALE * 0.4 + "px)";
        // raised edge: the inner half of a line drawn along the outline
        var edge = medalPanel(new Path2D(), 100, -100);
        ctx.save();
        ctx.clip(edge);
        ctx.strokeStyle = C.groove;
        ctx.lineWidth = 12;
        ctx.stroke(edge);
        ctx.strokeStyle = C.metal;
        ctx.lineWidth = 8.5;
        ctx.stroke(edge);
        ctx.restore();

        /**
         * Limbs that lie at one height: each is its thickness and then its joints (a
         * single joint is a ball). Drawn as a dark outline around them all, the metal,
         * and a ridge of light along each (in the picture, towards the light).
         */
        var body = function (limbs) {
            [[C.groove, 1, 2.6, 0], [C.metal, 1, 0, 0], [C.shine, 0.4, 0, relief ? 0 : -0.14]].forEach(function (pass) {
                ctx.strokeStyle = pass[0];
                limbs.forEach(function (limb) {
                    var shift = pass[3] * limb[0];
                    ctx.lineWidth = limb[0] * pass[1] + pass[2];
                    ctx.beginPath();
                    ctx.moveTo(limb[1][0] + shift, limb[1][1] + shift);
                    limb.slice(limb.length > 2 ? 2 : 1).forEach(function (p) {
                        ctx.lineTo(p[0] + shift + (limb.length > 2 ? 0 : 0.01), p[1] + shift);
                    });
                    ctx.stroke();
                });
            });
        };
        /** A belt: a dark band across a trunk. */
        var belt = function (x0, y0, x1, y1) {
            ctx.strokeStyle = C.groove;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();
        };
        // the one on his back has a foot in the other man's hip, lifting him...
        body([[9.5, [5, 18], [10, -2]], [8.5, [10, -2], [19, -15]], [7, [19, -15], [15, -19]]]);
        // ...who goes over head first, legs in the air, an arm flung out
        body([[10, [2, -36], [14, -52]], [8.5, [14, -52], [29, -58]], [7, [29, -58], [33, -63]]]);
        body([[18, [-24, -14], [-14, -28], [2, -36]], [15, [-33, -5]], [7, [-24, -16], [-33, -25], [-37, -35]], [8, [-37, -36]]]);
        belt(-7.8, -40.6, -0.2, -25.4);
        body([[11, [2, -36], [22, -45]], [9, [22, -45], [36, -33]], [7.5, [36, -33], [40, -39]]]);
        // and the one on his back: trunk and head, the other knee up, a hand on the collar
        body([[18, [-21, 15], [4, 19]], [15, [-31, 12]]]);
        belt(-0.2, 10.5, 1.6, 27.5);
        body([[11, [6, 19], [24, 4]], [9, [24, 4], [35, 21]], [7.5, [35, 21], [40, 19]]]);
        body([[7, [-19, 12], [-9, 0], [-13, -13]], [8, [-13, -14]]]);

        var word = function (text, size, x, y, width) {
            ctx.font = "italic 900 " + size + "px 'Arial Black', Impact, 'Helvetica Neue', Arial, sans-serif";
            ctx.textAlign = "center";
            ctx.strokeStyle = C.groove;
            ctx.lineWidth = size * 0.12;
            ctx.strokeText(text, x, y, width);
            ctx.fillStyle = C.metal;
            ctx.fillText(text, x, y, width);
        };
        word("JIU", 13, -27, 42, 30);
        word("JITSU", 30, 1, 66, 88);
    });
    if (relief) tex.colorSpace = THREE.NoColorSpace;
    return tex;
}

/** Grosgrain of the medal's ribbon: fine ribs across it. One tile (it repeats) is four of them. */
function ribbonWeave() {
    var tex = canvasTexture(16, 16, 2, function (ctx) {
        ctx.fillStyle = "#17171a";
        ctx.fillRect(0, 0, 16, 16);
        for (var y = 0; y < 16; y += 4) {
            ctx.fillStyle = "#2b2b30";
            ctx.fillRect(0, y, 16, 1.5);
            ctx.fillStyle = "#0b0b0d";
            ctx.fillRect(0, y + 2.5, 16, 1);
        }
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
}

/**
 * Jiu-jitsu medal on the back wall, hanging by a black ribbon from a peg. Built in
 * centimetres (the group is scaled) from the peg down: origin where the peg leaves
 * the wall, y up, z away from the wall. The medal is openwork: a rim with a squared
 * lug for the ribbon's slot, two rings inside it and, across them, the panel with
 * the fighters (`medalFace`). group.userData: plate (all the metal), face (the
 * panel's picture), ribbon and peg; and `hang`, the group of all that hangs from the
 * peg (medal and ribbon: their meshes have userData.hangs), which turns around it,
 * along the wall, as the medal is pulled aside or swings (see Medal in index.js).
 */
function buildMedal() {
    var group = new THREE.Group();
    group.name = "medal";
    var V = THREE.Vector3, V2 = THREE.Vector2;
    var R = 5, T = 0.45;               // radius and thickness of the medal
    var DROP = 21.5;                   // its centre hangs this far under the peg
    var OFF_WALL = 0.2;                // its back: one half of the ribbon passes behind it
    var RIBBON_W = 2.7, RIBBON_T = 0.06;
    // in shares of the radius: where the rim ends, the rings, the lug and the slot cut
    // in it, and how low the solid part under the slot comes (below it the medal is open)
    var RIM = 0.925;
    var RINGS = [[0.755, 0.83], [0.6, 0.67]];
    var LUG = { hw: 0.585, top: 1.07, corner: 0.07 };
    var SLOT = { hw: 0.46, y0: 0.86, y1: 0.95, corner: 0.04 };
    var BAR = 0.66;
    var GOLD = 0xd9a441, BRONZE = 0x3a2710, BLACK = 0x0e0e10;
    /** Points of an arc, in centimetres (centre and radius in shares of the medal's). */
    var arc = function (cx, cy, r, a0, a1, n) {
        var pts = [];
        for (var i = 0; i <= n; i++) {
            var a = a0 + (a1 - a0) * i / n;
            pts.push(new V2((cx + r * Math.cos(a)) * R, (cy + r * Math.sin(a)) * R));
        }
        return pts;
    };
    var HALF = Math.PI / 2;

    // the plate: the circle with the lug on top; cut in it, the slot and the open middle
    var shoulder = Math.acos(LUG.hw);  // where the lug's sides meet the circle
    var c = LUG.corner;
    var plate = new THREE.Shape(arc(0, 0, 1, Math.PI - shoulder, 2 * Math.PI + shoulder, 80).concat(
        arc(LUG.hw - c, LUG.top - c, c, 0, HALF, 5),
        arc(-LUG.hw + c, LUG.top - c, c, HALF, Math.PI, 5)
    ));
    c = SLOT.corner;
    plate.holes.push(new THREE.Path(arc(SLOT.hw - c, SLOT.y0 + c, c, -HALF, 0, 4).concat(
        arc(SLOT.hw - c, SLOT.y1 - c, c, 0, HALF, 4),
        arc(-SLOT.hw + c, SLOT.y1 - c, c, HALF, Math.PI, 4),
        arc(-SLOT.hw + c, SLOT.y0 + c, c, Math.PI, 3 * HALF, 4)
    )));
    var open = Math.asin(BAR / RIM);   // (the circle inside the rim, up to the bar's height)
    plate.holes.push(new THREE.Path(arc(0, 0, RIM, open, -Math.PI - open, 72)));
    /** A flat piece of the medal, its faces `sunk` below the plate's, with rounded edges. */
    var struck = function (shape, sunk, bevel, color) {
        var geo = new THREE.ExtrudeGeometry(shape, {
            depth: T - 2 * sunk - 2 * bevel, curveSegments: 16,
            bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2
        });
        return tint(geo.translate(0, 0, OFF_WALL + sunk + bevel), color);
    };
    var metal = [struck(plate, 0, 0.05, GOLD)];
    RINGS.forEach(function (ring) {
        var shape = new THREE.Shape(arc(0, 0, ring[1], 0, 2 * Math.PI, 72).slice(1));
        shape.holes.push(new THREE.Path(arc(0, 0, ring[0], 0, 2 * Math.PI, 72).slice(1)));
        metal.push(struck(shape, 0.1, 0.03, GOLD));
    });
    // the panel: a slab, and just above it (still below the plate's face) its picture
    var panel = medalPanel(new THREE.Shape(), R, R);
    metal.push(struck(panel, 0.12, 0, BRONZE));
    var medal = fuse(metal, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.85 }));
    medal.position.y = -DROP;
    var picture = new THREE.ShapeGeometry(panel, 16);
    var uv = picture.attributes.uv, P = MEDAL_PANEL, hw = Math.max(P.top, P.bottom);
    for (var i = 0; i < uv.count; i++) {
        uv.setXY(i, (uv.getX(i) / R + hw) / (2 * hw), (uv.getY(i) / R - P.y0) / (P.y1 - P.y0));
    }
    var face = new THREE.Mesh(picture, new THREE.MeshStandardMaterial({
        map: medalFace(false), bumpMap: medalFace(true), bumpScale: 3, roughness: 0.4, metalness: 0.85
    }));
    face.position.set(0, -DROP, OFF_WALL + T - 0.04);
    face.receiveShadow = true;

    // the ribbon: a loop through the slot, its two halves crossing on their way up to
    // the peg, where they end in the fold that lies over it
    var cloth = new THREE.MeshStandardMaterial({ map: ribbonWeave(), roughness: 0.9 });
    cloth.map.repeat.set(1, 2);        // (a tile to the half centimetre, along the ribbon)
    var ribbon = new THREE.Group();
    var half = RIBBON_W / 2;
    var strand = function (from, to) {
        var along = to.clone().sub(from);
        var len = along.length();
        var outline = [new V2(-half, 0), new V2(half, 0)];
        for (var n = 0; n <= 12; n++) {
            outline.push(new V2(half * Math.cos(Math.PI * n / 12), len - 0.2 + 0.8 * half * Math.sin(Math.PI * n / 12)));
        }
        var geo = new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth: RIBBON_T, bevelEnabled: false }).translate(0, 0, -RIBBON_T / 2);
        // (its width stays along the wall, whichever way it leans)
        var y = along.normalize();
        var x = new V(y.y, -y.x, 0).normalize();
        geo.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, new V().crossVectors(x, y)).setPosition(from));
        var mesh = new THREE.Mesh(geo, cloth);
        mesh.castShadow = mesh.receiveShadow = true;
        ribbon.add(mesh);
    };
    var barY = -DROP + SLOT.y1 * R - 0.05; // just under the bar over the slot, which the loop goes around
    var front = OFF_WALL + T + RIBBON_T / 2 + 0.01, behind = OFF_WALL - RIBBON_T / 2 - 0.02;
    var LEAN = 0.36;                   // how far each half is off the middle, at either end
    strand(new V(-LEAN, barY, behind), new V(LEAN, 0, behind + 0.05));
    strand(new V(LEAN, barY, front), new V(-LEAN, 0, front - 0.04));
    var fold = new THREE.Mesh(new THREE.BoxGeometry(RIBBON_W + 2 * LEAN, RIBBON_T, front - behind), cloth);
    fold.position.set(0, barY - RIBBON_T / 2, (front + behind) / 2);
    fold.castShadow = true;
    ribbon.add(fold);

    // the peg: a rose on the wall, a shaft and a round knob
    var peg = fuse([
        tint(new THREE.CylinderGeometry(0.55, 0.55, 0.16, 24).rotateX(HALF).translate(0, 0, 0.08), BLACK),
        tint(new THREE.CylinderGeometry(0.3, 0.3, 1.5, 16).rotateX(HALF).translate(0, 0, 0.75), BLACK),
        ballAt(0.78, 0.78, 0.42, 0, 0, 1.5, BLACK)
    ], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }));

    var hang = new THREE.Group();
    hang.add(medal, face, ribbon);
    hang.traverse(function (o) {
        if (o.isMesh) o.userData.hangs = true;
    });
    group.add(hang, peg);
    group.userData.hang = hang;
    group.userData.plate = medal;
    group.userData.face = face;
    group.userData.ribbon = ribbon;
    group.userData.peg = peg;
    group.scale.setScalar(CM);
    group.position.set(MEDAL_X, MEDAL_Y, ROOM_Z0);
    // how far to the left it swings before its rim meets the side of the map's frame
    window.Medal.FRAME = -Math.asin(((MEDAL_X - (POSTER_X + POSTER_W / 2 + POSTER_BORDER)) / CM - R) / DROP);
    return group;
}

// ------------------------------------------------------------------------ mug

/**
 * The print that goes all the way round the mug (w × h in centimetres): a steaming
 * cup and "Java" on white, in the middle of the picture, which is the mug's front.
 * Drawn in the pixels of the picture it was copied from (36 to the centimetre).
 */
function mugPrint(w, h) {
    return canvasTexture(w, h, 40, function (ctx) {
        var RED = "#e12a26", BLUE = "#1d70b7";
        ctx.fillStyle = new THREE.Color(MUG_WHITE).getStyle();
        ctx.fillRect(0, 0, w, h);
        ctx.translate(w / 2, h / 2);
        ctx.scale(1 / 36, 1 / 36);
        ctx.translate(-269, -227);

        var fill = function (color, d) {
            ctx.fillStyle = color;
            ctx.fill(new Path2D(d));
        };
        /** A line of the cup: thick in the middle, sagging, with a point at each end. */
        var swoosh = function (x0, y0, x1, y1, sag, thick) {
            var mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + sag;
            ctx.fillStyle = BLUE;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.bezierCurveTo(x0 + (mx - x0) * 0.3, my + thick, x1 - (x1 - mx) * 0.3, my + thick, x1, y1);
            ctx.bezierCurveTo(x1 - (x1 - mx) * 0.4, my - thick, x0 + (mx - x0) * 0.4, my - thick, x0, y0);
            ctx.fill();
        };
        // steam: a big flame and a smaller one to its right
        fill(RED, "M289,96 C301,124 247,140 250,168 C251,180 258,189 266,197 C257,181 260,168 272,154 C287,137 298,121 289,96 Z");
        fill(RED, "M303,131 C285,138 270,151 281,166 C290,178 286,187 277,195 C297,186 302,173 293,161 C286,151 287,142 303,131 Z");
        // cup: rim, two lines down its side, and its handle
        swoosh(222, 204, 300, 205, 9, 5.5);
        swoosh(228, 223, 296, 225, 8, 5);
        swoosh(233, 242, 290, 244, 7, 4.5);
        ctx.strokeStyle = BLUE;
        ctx.lineWidth = 5.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(307, 201);
        ctx.bezierCurveTo(338, 196, 336, 228, 304, 236);
        ctx.stroke();
        // saucer
        swoosh(213, 259, 306, 263, 11, 5.5);
        swoosh(222, 277, 329, 272, 19, 5);
        // the name
        ctx.fillStyle = RED;
        ctx.font = "60px 'Liberation Sans', Helvetica, Arial, sans-serif";
        ctx.textBaseline = "alphabetic";
        var name = ctx.measureText("Java").width || 122;
        ctx.translate(208, 352);
        ctx.scale(122 / name, 1);
        ctx.fillText("Java", 0, 0);
    });
}

/**
 * A white coffee mug with that print, as in the picture it was copied from (in
 * centimetres, standing on the origin), with coffee in it. Front to +z and handle to
 * the left of it, the whole turned by `turn` around itself. Returns { pieces, wall,
 * print }: the plain parts, for fuse(), the wall that carries the print, a geometry
 * with UVs, and the print.
 */
function mug(turn) {
    var R = MUG_R, H = MUG_H;
    var Y0 = 0.3, Y1 = H - 0.2;         // the wall, between the rounded foot and the rim
    var COFFEE = MUG_COFFEE;
    var profile = function (points) {
        return new THREE.LatheGeometry(points.map(function (p) {
            return new THREE.Vector2(p[0], p[1]);
        }), 40);
    };
    var ear = new THREE.CatmullRomCurve3([[-R + 0.3, 7.5], [-R - 1.7, 7.7], [-R - 2.9, 6.3], [-R - 2.8, 4], [-R - 1.6, 2.5], [-R + 0.3, 2.1]].map(function (p) {
        return new THREE.Vector3(p[0], p[1], 0);
    }));
    var pieces = [
        tint(profile([[0, 0], [R - 0.3, 0], [R, Y0]]), MUG_WHITE),
        tint(profile([[R, Y1], [R - 0.08, H], [R - 0.3, H], [R - 0.38, Y1], [R - 0.38, COFFEE]]), MUG_WHITE),
        tint(new THREE.CircleGeometry(R - 0.38, 40).rotateX(-Math.PI / 2).translate(0, COFFEE, 0), 0x2a1a10),
        tint(new THREE.TubeGeometry(ear, 24, 0.55, 10).scale(1, 1, 1.35), MUG_WHITE)
    ];
    // (its picture starts and ends at the back, so that the middle of it is at +z)
    var wall = new THREE.CylinderGeometry(R, R, Y1 - Y0, 40, 1, true, Math.PI).translate(0, (Y0 + Y1) / 2, 0);
    pieces.concat(wall).forEach(function (g) {
        g.rotateY(turn || 0);
    });
    return { pieces: pieces, wall: wall, print: mugPrint(2 * Math.PI * R, Y1 - Y0) };
}

/**
 * The steam over the coffee, `t` seconds on: one [x, y, z, size, alpha] per puff, in
 * centimetres from the middle of the coffee's surface. Nothing is kept from one moment
 * to the next: a puff's age is its share of STEAM.life, so each one comes off the
 * coffee unseen, goes up as it grows, thins out and is gone at the top, where it starts
 * again. The puffs of a wisp follow each other closely enough to look like one thread,
 * which sways, the wider the higher, at a pace of its own.
 */
function steamAt(t) {
    var S = STEAM, TURN = 2 * Math.PI;
    var puffs = [];
    for (var w = 0; w < S.wisps; w++) {
        var from = w * 2.4 + 0.5;      // where on the coffee it starts (rad, around its middle)
        var pace = 0.1 + 0.035 * w;    // how often it sways (to and fro per second)
        for (var i = 0; i < S.puffs; i++) {
            var age = (((t / S.life + i / S.puffs + w * 0.37) % 1) + 1) % 1;
            var sway = S.sway * Math.pow(age, 1.3);
            var wave = TURN * (1.1 * age - pace * t) + from;
            var near = S.spread * (1 - 0.6 * age); // the wisps close in on each other as they go up
            var fade = Math.min(age / 0.1, 1);
            puffs.push([
                Math.cos(from) * near + sway * Math.sin(wave),
                S.rise * Math.pow(age, 0.85),
                Math.sin(from) * near + sway * Math.cos(0.8 * wave + w),
                S.size[0] + (S.size[1] - S.size[0]) * age,
                // (thicker and thinner stretches, which go up with their puffs)
                S.alpha * fade * fade * (3 - 2 * fade) * Math.pow(1 - age, 1.4) * (0.65 + 0.35 * Math.sin(TURN * 3 * i / S.puffs + w * 1.7))
            ]);
        }
    }
    return puffs;
}

/**
 * The steam as something to draw: every puff of steamAt() is a soft round spot that
 * faces the camera wherever that is (the vertex shader turns it), all in one mesh.
 * mesh.userData.at(t) puts them where they are at a moment (.time keeps which). Like
 * light, it is not a thing: rays go through it, and it casts no shadow.
 */
function buildSteam() {
    var S = STEAM, n = S.wisps * S.puffs;
    var centre = new Float32Array(n * 12), corner = new Float32Array(n * 8), puff = new Float32Array(n * 8);
    var index = [];
    for (var i = 0; i < n; i++) {
        corner.set([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5], i * 8);
        index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(centre, 3)); // (of the puff: the same for its four corners)
    geo.setAttribute("corner", new THREE.BufferAttribute(corner, 2));
    geo.setAttribute("puff", new THREE.BufferAttribute(puff, 2));       // size, alpha
    geo.setIndex(index);
    // the column the puffs go up in, whatever the moment (their middles: where they
    // are widest, they are all but gone). The camera's views and limits go by the box;
    // the ball, which takes all of every puff, tells whether the steam is in sight
    var side = S.spread + S.sway;
    geo.boundingBox = new THREE.Box3(new THREE.Vector3(-side, 0, -side), new THREE.Vector3(side, S.rise, side));
    geo.boundingSphere = geo.boundingBox.getBoundingSphere(new THREE.Sphere());
    geo.boundingSphere.radius += S.size[1] / 2;

    var mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(STEAM_COLOR) } },
        vertexShader: [
            "attribute vec2 corner;",
            "attribute vec2 puff;",
            "varying vec2 vCorner;",
            "varying float vAlpha;",
            "void main() {",
            "    vCorner = corner * 2.0;",
            "    vAlpha = puff.y;",
            "    vec4 seen = modelViewMatrix * vec4(position, 1.0);",
            "    seen.xy += corner * puff.x * length(modelMatrix[0].xyz);", // (the model's own scale)
            "    gl_Position = projectionMatrix * seen;",
            "}"
        ].join("\n"),
        fragmentShader: [
            "uniform vec3 uColor;",
            "varying vec2 vCorner;",
            "varying float vAlpha;",
            "void main() {",
            "    float soft = max(1.0 - dot(vCorner, vCorner), 0.0);",
            "    gl_FragColor = vec4(uColor, vAlpha * soft * soft);",
            "}"
        ].join("\n"),
        transparent: true,
        depthWrite: false
    }));
    mesh.raycast = function () {};
    mesh.userData.at = function (t) {
        steamAt(t).forEach(function (p, at) {
            for (var c = 0; c < 4; c++) {
                centre.set([p[0], p[1], p[2]], (at * 4 + c) * 3);
                puff.set([p[3], p[4]], (at * 4 + c) * 2);
            }
        });
        geo.attributes.position.needsUpdate = geo.attributes.puff.needsUpdate = true;
        mesh.userData.time = t;
    };
    mesh.userData.at(STEAM_STILL);
    return mesh;
}

/**
 * The mug of hot coffee on the desk: built in centimetres, the group scaled by CM.
 * group.userData.cup is the mug itself, .print its printed wall and .steam the steam
 * over the coffee (see buildSteam).
 */
function buildMug() {
    var group = new THREE.Group();
    group.name = "mug";
    var made = mug(MUG_TURN);
    var cup = new THREE.Group();
    var print = new THREE.Mesh(made.wall, new THREE.MeshStandardMaterial({ map: made.print, roughness: 0.3 }));
    print.castShadow = print.receiveShadow = true;
    cup.add(fuse(made.pieces, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 })), print);
    var steam = buildSteam();
    steam.position.y = MUG_COFFEE;
    group.add(cup, steam);
    group.userData.cup = cup;
    group.userData.print = print;
    group.userData.steam = steam;
    group.scale.setScalar(CM);
    group.position.set(MUG_X, GROUND_Y, MUG_Z);
    return group;
}

// -------------------------------------------------------------------- shelves

/** A penguin figurine, about 18 cm tall (pieces in centimetres, standing on the origin and facing +z). */
function penguinFigure() {
    var BLACK = 0x111113, WHITE = 0xf2efe6, YELLOW = 0xf0ad1c;
    var pieces = [
        ballAt(5.6, 7, 5.2, 0, 7, 0, BLACK),
        ballAt(4.4, 5.7, 3.6, 0, 6.4, 2.2, WHITE),
        ballAt(4, 3.8, 3.8, 0, 14.2, 0.2, BLACK),
        ballAt(1.9, 0.75, 1.7, 0, 13.5, 3.3, YELLOW)
    ];
    [-1, 1].forEach(function (side) {
        pieces.push(
            ballAt(1.05, 1.35, 0.5, side * 1.15, 15.1, 3.4, WHITE),
            ballAt(0.42, 0.55, 0.25, side * 1, 15, 3.82, BLACK),
            ballAt(2.6, 0.75, 3.4, side * 2.9, 0.7, 2.6, YELLOW),
            tint(new THREE.SphereGeometry(1, 16, 12).scale(1.1, 4.6, 2.6).rotateZ(side * 0.3).translate(side * 5.5, 7.4, 0), BLACK)
        );
    });
    return pieces;
}

/**
 * The Sky Tower's outline, from the plaque's top up to the tip of the mast: radius and
 * height of every corner, in pixels of the picture it was taken from, where the whole
 * souvenir is SKY_TOWER_H high. What is turned around the axis is all here; what
 * stands around it (legs, struts, fins, railings) is added in buildSkyTower().
 */
var SKY_TOWER_H = 1478;
var SKY_TOWER_LINE = [
    [0, 102], [108, 102], [108, 122], [105, 125], [41, 125], [41, 250],                 // the round foot, and the shaft between the legs
    [64, 250], [64, 256], [61, 256], [59, 301], [60, 301], [60, 305], [54, 305], [54, 299], [36, 299], // the collar the legs carry
    [36, 412], [33.5, 697], [33.5, 773], [49, 773], [49, 778], [46.5, 778], [50, 884],  // the shaft, and the pod on it
    [58, 884], [58, 888], [47, 888], [47, 901], [61, 901], [61, 906], [68, 916], [72, 924], // the decks, wider and wider
    [81, 924], [81, 928], [74, 928], [81, 954], [95, 956], [95, 960], [51, 960],
    [51, 976], [48, 976], [48, 981], [51, 981], [51, 992], [37, 992], [37, 1006],
    [50, 1006], [50, 1010], [36, 1055], [37, 1055], [37, 1062], [49, 1063], [49, 1067], // the cone over them
    [40, 1067], [50, 1086], [66, 1087], [66, 1091], [34, 1091], [22, 1140], [33, 1141], [33, 1145], // and the upper one
    [10.5, 1145], [10.5, 1163], [9, 1163], [9, 1189], [8, 1189], [7, 1291], [11.5, 1291], [11.5, 1295], // the mast
    [6.5, 1295], [6, 1365], [8, 1365], [8, 1368], [4.6, 1368], [4.2, 1470], [2.6, 1478], [0, 1478]
];

/**
 * What the tower's metal is like all the way round (across) and up (its height, as in
 * SKY_TOWER_LINE): the seams between its plates, the dark bands of windows of the decks
 * and the column of windows up the shaft.
 */
function skyTowerSkin() {
    var ROUND = 720;
    var tex = canvasTexture(ROUND, SKY_TOWER_H, 1.4, function (ctx) {
        ctx.translate(0, SKY_TOWER_H);
        ctx.scale(1, -1);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, ROUND, SKY_TOWER_H);
        var band = function (y0, y1, color) {
            ctx.fillStyle = color;
            ctx.fillRect(0, y0, ROUND, y1 - y0);
        };
        /** Plates from y0 to y1: so many around, so many rows (no seam at either end: what lies flat there would be all seam). */
        var plates = function (y0, y1, around, rows, color) {
            ctx.fillStyle = color || "#57534d";
            for (var i = 0; i < around; i++) ctx.fillRect(i * ROUND / around - 1, y0 + 2, 2, y1 - y0 - 4);
            for (var j = 1; j < rows; j++) ctx.fillRect(0, y0 + (y1 - y0) * j / rows - 0.8, ROUND, 1.6);
        };
        var GLASS = "#22211f";
        plates(125, 250, 16, 5);
        plates(256, 301, 56, 1, "#8a857d");
        plates(305, 773, 16, 15);
        plates(778, 884, 16, 6);
        band(888, 901, GLASS);
        band(916, 924, GLASS);
        band(928, 933, GLASS);
        plates(906, 924, 32, 1);
        plates(928, 954, 32, 1);
        band(976, 981, GLASS);
        plates(960, 992, 24, 2);
        band(992, 1006, "#4a4742");
        plates(1010, 1055, 40, 1, "#8a857d");
        band(1067, 1076, GLASS);
        plates(1067, 1086, 24, 1);
        plates(1091, 1140, 24, 1, "#8a857d");
        // the windows up the shaft, right of its middle seen from the front
        // (the skin's edge is at the front: across = 0 there, more to the right)
        for (var y = 432; y < 770; y += 31.5) {
            ctx.fillStyle = "#e8e4dc";
            ctx.fillRect(21, y - 2, 34, 25);
            ctx.fillStyle = GLASS;
            ctx.fillRect(25, y, 26, 21);
        }
    });
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
}

/**
 * The souvenir on the top board: the Sky Tower of Auckland, all of brushed metal, on a
 * plaque with its name. Built in the units of SKY_TOWER_LINE from the board up, x and z
 * centred, its front to +z, and scaled to SKY_TOWER.h. `userData.body` is what is turned,
 * `.frame` what stands around it, `.plaque` what it stands on and `.text` the name on
 * the front of that.
 */
function buildSkyTower() {
    var group = new THREE.Group();
    var V = THREE.Vector3;
    var METAL = 0xcfcac2;

    // (every corner twice: the two sides of it then keep their own normals, and it is sharp)
    var line = [];
    SKY_TOWER_LINE.forEach(function (p, i, all) {
        line.push(new THREE.Vector2(p[0], p[1]));
        if (i && i < all.length - 1) line.push(new THREE.Vector2(p[0], p[1]));
    });
    var turned = new THREE.LatheGeometry(line, 64);
    var uv = turned.attributes.uv, at = turned.attributes.position;
    for (var i = 0; i < uv.count; i++) uv.setY(i, at.getY(i) / SKY_TOWER_H);
    var body = new THREE.Mesh(turned, new THREE.MeshStandardMaterial({ color: METAL, map: skyTowerSkin(), roughness: 0.3, metalness: 0.85 }));
    body.castShadow = body.receiveShadow = true;

    var metal = [];
    /** `n` pieces around the axis, the first at the front: make(dir) gets the way out from it. */
    var around = function (n, make) {
        for (var k = 0; k < n; k++) {
            var a = k / n * Math.PI * 2;
            make(new V(Math.sin(a), 0, Math.cos(a)), a);
        }
    };
    /** Rods around the axis, each from radius r0 at height y0 to r1 at y1. */
    var rods = function (n, r0, y0, r1, y1, thick) {
        around(n, function (dir) {
            metal.push(rodAt(dir.clone().multiplyScalar(r0).setY(y0), dir.clone().multiplyScalar(r1).setY(y1), thick, METAL));
        });
    };
    var hoop = function (r, y, thick) {
        metal.push(tint(new THREE.TorusGeometry(r, thick, 6, 48).rotateX(Math.PI / 2).translate(0, y, 0), METAL));
    };
    rods(8, 68, 123, 58, 252, 4.6);    // the legs, the hoops that tie them...
    hoop(64.5, 182, 2);
    hoop(63, 200, 2);
    rods(8, 47, 300, 37, 394, 3.8);    // ...and the struts over the collar
    around(8, function (dir, a) {      // fins under the pod
        var fin = new THREE.Shape([new THREE.Vector2(32, 704), new THREE.Vector2(35, 704), new THREE.Vector2(48, 773), new THREE.Vector2(32, 773)]);
        metal.push(tint(new THREE.ExtrudeGeometry(fin, { depth: 3, bevelEnabled: false }).translate(0, 0, -1.5).rotateY(a - Math.PI / 2), METAL));
    });
    rods(16, 55, 887, 58, 902, 1.4);   // posts of the open decks
    rods(12, 44, 991, 44, 1007, 1.6);
    rods(12, 77, 959, 77, 973, 1.1);   // the railing
    hoop(77, 973, 1.3);
    rods(6, 52, 1090, 52, 1097, 1.3);
    rods(4, 20, 1144, 20, 1151, 1.3);

    // the plaque: its sides lean in towards the top, with the edges taken off
    var LAYERS = [[288, 160, 0], [288, 160, 11], [285, 157, 14], [272, 143, 98], [268, 139, 102]]; // half width, half depth, height
    var corners = LAYERS.map(function (l) {
        return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(function (c) {
            return [c[0] * l[0], l[2], c[1] * l[1]];
        });
    });
    var faces = [];
    var quad = function (a, b, c, d) {
        faces.push.apply(faces, [].concat(a, b, c, a, c, d));
    };
    for (var j = 1; j < corners.length; j++) {
        for (var k = 0; k < 4; k++) quad(corners[j - 1][k], corners[j - 1][(k + 1) % 4], corners[j][(k + 1) % 4], corners[j][k]);
    }
    var lid = corners[corners.length - 1];
    quad(lid[0], lid[1], lid[2], lid[3]);
    var plaque = new THREE.BufferGeometry();
    plaque.setAttribute("position", new THREE.Float32BufferAttribute(faces, 3));
    plaque.computeVertexNormals();
    // (brushed from side to side: streaks that run along x, on the top as on the sides)
    var streaks = [];
    for (var f = 0; f < faces.length; f += 3) streaks.push(faces[f] / 600 + 0.5, (faces[f + 1] - faces[f + 2]) / 256);
    plaque.setAttribute("uv", new THREE.Float32BufferAttribute(streaks, 2));
    var brushed = canvasTexture(256, 256, 1, function (ctx) {
        var rand = seeded(7);
        ctx.fillStyle = "#b0aeab";
        ctx.fillRect(0, 0, 256, 256);
        for (var n = 0; n < 1500; n++) {
            ctx.fillStyle = rand() < 0.5 ? "rgba(255, 255, 255, 0.06)" : "rgba(28, 28, 30, 0.055)";
            ctx.fillRect(rand() * 320 - 64, Math.floor(rand() * 256), 30 + rand() * 160, 1);
        }
    });
    brushed.wrapS = brushed.wrapT = THREE.RepeatWrapping;
    var plate = new THREE.Mesh(plaque, new THREE.MeshStandardMaterial({ color: METAL, map: brushed, roughness: 0.4, metalness: 0.85 }));
    plate.castShadow = plate.receiveShadow = true;
    var frame = fuse(metal, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.8 }));

    // its name, in a thin line that goes along the edges of the front
    var low = LAYERS[2], high = LAYERS[3];
    var W = 2 * low[0], H = Math.hypot(high[2] - low[2], low[1] - high[1]);
    var text = decal(W, H, function (ctx) {
        var IN = 9, lean = low[0] - high[0];
        ctx.strokeStyle = ctx.fillStyle = "#12110f";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(lean + IN, IN - 2);
        ctx.lineTo(W - lean - IN, IN - 2);
        ctx.lineTo(W - IN - 2, H - IN + 2);
        ctx.lineTo(IN + 2, H - IN + 2);
        ctx.closePath();
        ctx.stroke();
        ctx.font = "600 33px 'Open Sans', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(SKY_TOWER.text, W / 2, H / 2 + 1, W - 2 * lean - 60);
    });
    text.position.set(0, (low[2] + high[2]) / 2, (low[1] + high[1]) / 2 + 0.4);
    text.rotation.x = -Math.atan2(low[1] - high[1], high[2] - low[2]);
    text.receiveShadow = true;

    group.add(body, frame, plate, text);
    group.userData = { body: body, frame: frame, plaque: plate, text: text };
    group.scale.setScalar(SKY_TOWER.h * CM / SKY_TOWER_H);
    return group;
}

/**
 * The Barcelos rooster, in pixels of the picture it was modelled after (x to the right, y
 * down), where it is ROOSTER_H high, stands on y = ROOSTER_AT.y and its base is turned
 * around x = ROOSTER_AT.x. Outlines of the two flat pieces, the comb and the tail, each
 * from its tip round its outer edge (as far as `outer`) and back along the inner one;
 * `nicks` = where small notches are cut in that edge.
 */
var ROOSTER_H = 505;
var ROOSTER_AT = { x: 223.5, y: 552 };
var ROOSTER_COMB = {
    line: [
        [208, 205], [200, 201], [192, 190], [183, 177], [175, 165], [171, 155], [168, 140], [168.5, 125], [172, 108], [179, 93], [190, 78],
        [202, 67], [215, 58], [229, 51.5], [243, 48], [257, 47], [271, 48], [285, 52], [297, 60], [308, 70], [317, 82], [323, 95], [325, 108],
        [324.5, 124], [321, 140], [314, 156], [302, 169], [288, 180], [272, 184], [252, 178], [236, 168], [226, 159], [215, 155], [207, 159],
        [204, 168], [206, 182], [209, 196]
    ],
    outer: [288, 180], nicks: [[175, 165], [172, 108], [229, 51.5], [297, 61], [324.5, 124]]
};
var ROOSTER_TAIL = {
    line: [
        [128, 405], [112, 401], [98, 394.5], [84, 386], [69, 374], [57, 361], [46, 346], [38, 329], [34, 312], [33, 294], [35, 277], [40, 258],
        [48, 241], [59, 226], [74, 212], [91, 203.5], [108, 199.5], [124, 199.5], [141, 203.5], [157, 210], [171, 221], [182, 234], [189, 248],
        [192, 264], [193, 281], [196, 300], [208, 312], [212, 340], [195, 372], [172, 384], [159, 381], [154, 362], [148, 347], [138, 339.5], [126, 340.5],
        [116, 347], [112.5, 358], [114, 370], [120, 381], [127, 392], [131, 402]
    ],
    outer: [196, 300], nicks: [[102, 396], [56, 360], [36, 273], [73, 212.5], [143, 204]]
};
/**
 * Its rounded parts: cross-sections from one end to the other, each an ellipse that goes
 * from one edge of the picture to the other: x, y on one side, x, y on the other, and how
 * far it comes out towards the viewer (and as far away from them) in the middle.
 */
var ROOSTER_BODY = [
    [248, 149.5, 248, 149.5, 0], [240, 151, 256, 151, 6], [235, 154, 261, 154, 10], [229, 160, 266, 160, 13.5], [222, 170, 267, 170, 16],
    [218, 182, 265, 182, 17], [216, 196, 259, 196, 17], [216, 212, 256, 212, 17.5], [216, 232, 257, 232, 18.5], [215, 256, 259, 256, 20.5],
    [213, 280, 261, 280, 24], [210, 295, 264, 295, 27], [206, 305, 268, 305, 30], [199, 314, 276, 314, 34], [186, 323, 287, 322, 39],
    [172, 333, 295, 332, 43.5], [165, 345, 300, 344, 46.5], [162.5, 358, 302, 356, 47.5], [161, 378, 298, 371, 46.5], [160, 400, 287, 387, 42],
    [158.5, 420, 271, 402, 35], [157, 436, 257, 413, 27], [158, 443, 250, 418, 19], [166, 444, 243, 421, 9], [190, 438, 226, 428, 0]
];
var ROOSTER_BEAK = [[262, 172, 254, 206, 12], [274, 178, 264, 211, 11], [286, 187, 277, 212.5, 8], [295, 200, 290, 213.5, 4.5], [300, 209, 298.5, 214, 2], [300, 213, 300, 213, 0]];
var ROOSTER_WATTLE = [[255, 194, 255, 194, 0], [251, 197, 263, 196, 4], [247, 206, 271, 204, 7], [246, 220, 274, 216, 8.5], [247, 234, 272, 231, 8], [251, 246, 266, 244, 5], [257, 254, 257, 254, 0]];
// Its base, from the floor up: radius and height (over ROOSTER_AT.y) of every corner
var ROOSTER_BASE = [[0, 0], [47, 0], [50.5, 2], [54, 12], [56.5, 25], [57.5, 40], [57, 53], [55.5, 63], [52, 73], [46, 83], [39.5, 92], [34, 101], [30.5, 109], [28, 112], [0, 112]];
var ROOSTER_PAINT = { black: "#151313", white: "#e3e7ee", clay: "#cb4a2c", yellow: "#efb400", blue: "#3d96d8", pink: "#efa3c3", red: "#dc1c1e", green: "#7c9a22" };

/**
 * A closed outline through `points`, sampled every couple of pixels: x, y, the way in
 * from there (nx, ny) and how far one can go that way before the other side is as near
 * (`room`).
 */
function roosterOutline(points) {
    var curve = new THREE.CatmullRomCurve3(points.map(function (p) {
        return new THREE.Vector3(p[0], p[1], 0);
    }), true);
    var pts = curve.getSpacedPoints(Math.round(curve.getLength() / 1.8)).slice(1);
    var way = THREE.ShapeUtils.area(pts) > 0 ? 1 : -1;
    var line = pts.map(function (p, i) {
        var a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
        var len = Math.hypot(b.x - a.x, b.y - a.y);
        return { x: p.x, y: p.y, nx: -way * (b.y - a.y) / len, ny: way * (b.x - a.x) / len, room: Infinity };
    });
    line.forEach(function (p) { // (the biggest circle that touches the outline at p from inside)
        line.forEach(function (q) {
            var dx = q.x - p.x, dy = q.y - p.y, deep = dx * p.nx + dy * p.ny;
            if (deep > 0) p.room = Math.min(p.room, (dx * dx + dy * dy) / (2 * deep));
        });
    });
    return line;
}

/** Index of the point of an outline that is nearest to [x, y]. */
function roosterNearest(line, at) {
    var best = 0;
    line.forEach(function (p, i) {
        if (Math.hypot(p.x - at[0], p.y - at[1]) < Math.hypot(line[best].x - at[0], line[best].y - at[1])) best = i;
    });
    return best;
}

/** A flat piece of the rooster (ROOSTER_COMB, ROOSTER_TAIL), `thick` px thick, its edges rounded off, as geometries in px with y up. */
function roosterSlab(piece, thick) {
    var R = thick * 0.42, STEPS = 5;
    var line = roosterOutline(piece.line);
    piece.nicks.forEach(function (at) {
        var c = line[roosterNearest(line, at)], cx = c.x, cy = c.y;
        line.forEach(function (p) {
            var deep = 4.5 * (1 - Math.hypot(p.x - cx, p.y - cy) / 3);
            if (deep > 0) {
                p.x += p.nx * deep;
                p.y += p.ny * deep;
            }
        });
    });
    var rings = [];
    var edge = function (a, side) {    // the outline on its way over the rounded edge: a = 0 the face, 1 the side
        var inset = R * (1 - Math.sin(a * Math.PI / 2)), z = side * (thick / 2 - R + R * Math.cos(a * Math.PI / 2));
        return line.map(function (p) {
            var by = Math.min(inset, p.room * 0.8);
            return new THREE.Vector3(p.x + p.nx * by, -p.y - p.ny * by, z);
        });
    };
    for (var i = 0; i <= STEPS; i++) rings.push(edge(i / STEPS, 1));
    for (i = STEPS; i >= 0; i--) rings.push(edge(i / STEPS, -1));
    var turned = THREE.ShapeUtils.area(rings[0]) < 0;
    var geos = [loft(rings, turned)];
    [rings[0], rings[rings.length - 1]].forEach(function (pts, back) {
        var pos = [], normal = [];
        THREE.ShapeUtils.triangulateShape(pts, []).forEach(function (t) {
            var flip = THREE.ShapeUtils.area([pts[t[0]], pts[t[1]], pts[t[2]]]) < 0;
            (flip !== !!back ? [t[0], t[2], t[1]] : t).forEach(function (k) {
                pos.push(pts[k].x, pts[k].y, pts[k].z);
                normal.push(0, 0, back ? -1 : 1);
            });
        });
        var face = new THREE.BufferGeometry();
        face.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        face.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
        geos.push(face);
    });
    return geos;
}

/** A rounded part of the rooster: the skin over its cross-sections (ROOSTER_BODY...), in px with y up, `z` px off the middle. */
function roosterSkin(sections, z) {
    var ROUND = 48, STEPS = 4;
    var side = function (i) {
        return new THREE.CatmullRomCurve3(sections.map(function (s) {
            return new THREE.Vector3(s[i], s[i + 1], s[4]);
        }), false, "catmullrom");
    };
    var one = side(0), other = side(2), n = (sections.length - 1) * STEPS;
    var rings = [];
    for (var i = 0; i <= n; i++) {
        var a = one.getPoint(i / n), b = other.getPoint(i / n), out = Math.max(0, (a.z + b.z) / 2);
        var pts = [];
        for (var k = 0; k < ROUND; k++) {
            var turn = k / ROUND * Math.PI * 2, c = (1 + Math.cos(turn)) / 2;
            pts.push(new THREE.Vector3(a.x + (b.x - a.x) * c, -a.y - (b.y - a.y) * c, (z || 0) + out * Math.sin(turn)));
        }
        rings.push(pts);
    }
    return loft(rings, true);
}

/** The rooster's paint on its body and tail, seen from the side: `view` = the piece of the picture it covers (x, y, w, h). */
function roosterPaint(view) {
    var SCALE = 5, C = ROOSTER_PAINT;
    return canvasTexture(view.w, view.h, SCALE, function (ctx) {
        ctx.translate(-view.x, -view.y);
        var rand = seeded(5);
        ctx.lineCap = ctx.lineJoin = "round";
        ctx.fillStyle = C.black;
        ctx.fillRect(view.x, view.y, view.w, view.h);
        /** A dab of the brush: never quite round, nor twice the same. */
        var dot = function (x, y, r, color) {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.ellipse(x + (rand() - 0.5) * 0.6, y + (rand() - 0.5) * 0.6, r * (0.92 + rand() * 0.2), r * (0.84 + rand() * 0.2), rand() * 3, 0, Math.PI * 2);
            ctx.fill();
        };
        /** A heart with its notch at (x, y), in a white line and a string of white dots. */
        var heart = function (x, y, sx, sy) {
            var path = new THREE.Path();
            path.moveTo(0, 0);
            [[1, -10, 8, -15, 15, -15], [26, -15, 32, -7, 31.5, 2], [31, 12, 22, 20, 27.5, 29], [30, 33, 35, 36, 39, 37], [28, 40, 16, 41, 6, 38],
                [-12, 33, -27, 24, -27, 10], [-27, 0, -18, -5, -9, -4], [-4, -3.5, -1, -2, 0, 0]].forEach(function (c) {
                path.bezierCurveTo.apply(path, c);
            });
            var pts = path.getSpacedPoints(160).map(function (p) {
                return new THREE.Vector2(x + p.x * sx, y + p.y * sy);
            });
            var line = new Path2D();
            pts.forEach(function (p, i) {
                line[i ? "lineTo" : "moveTo"](p.x, p.y);
            });
            line.closePath();
            /** Whether a point is in it or nearer to it than `by`. */
            var near = function (px, py, by) {
                ctx.lineWidth = by * 2;
                var cx = (px - view.x) * SCALE, cy = (py - view.y) * SCALE;
                return ctx.isPointInPath(line, cx, cy) || ctx.isPointInStroke(line, cx, cy);
            };
            return {
                near: near,
                draw: function () {
                    ctx.strokeStyle = C.white;
                    ctx.lineWidth = 2;
                    ctx.stroke(line);
                    ctx.fillStyle = C.red;
                    ctx.fill(line);
                    var last = null;
                    pts.forEach(function (p, i) {
                        var q = pts[(i + 1) % 160], len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
                        var dx = p.x + (q.y - p.y) / len * 4.4, dy = p.y - (q.x - p.x) / len * 4.4;
                        if (near(dx, dy, 3.8) || (last && Math.hypot(dx - last[0], dy - last[1]) < 4.1)) return; // (no room in the notch)
                        last = [dx, dy];
                        dot(dx, dy, 1.35, C.white);
                    });
                }
            };
        };
        /** A leaf: one stroke from a to b that swells on its way past c. */
        var leaf = function (ax, ay, bx, by, cx, cy, wide) {
            var dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy), w = wide || 4.6;
            [[w, "#4d6a17"], [w * 0.5, C.green]].forEach(function (pass) {
                var ox = -dy / len * pass[0], oy = dx / len * pass[0];
                ctx.fillStyle = pass[1];
                ctx.beginPath();
                ctx.moveTo(ax, ay);
                ctx.quadraticCurveTo(cx + ox, cy + oy, bx, by);
                ctx.quadraticCurveTo(cx - ox, cy - oy, ax, ay);
                ctx.fill();
            });
        };
        var flower = function (x, y, r, petals, color, middle) {
            for (var i = 0; i < petals; i++) {
                var a = i / petals * Math.PI * 2 + 0.4;
                dot(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.42, color);
            }
            dot(x, y, r * 0.32, middle);
        };

        // the tail: rows of dots along its outer edge, one inside the other...
        var line = roosterOutline(ROOSTER_TAIL.line), end = roosterNearest(line, ROOSTER_TAIL.outer);
        [["white", 6, 2.7], ["clay", 13, 2.5], ["yellow", 19.5, 2.4], ["blue", 26, 2.4], ["pink", 32, 2.2]].forEach(function (row) {
            var last = null;
            line.slice(4, end).forEach(function (p) {
                var x = p.x + p.nx * row[1], y = p.y + p.ny * row[1];
                if (p.room < row[1] + 2 || (last && Math.hypot(x - last[0], y - last[1]) < row[2] * 2.35)) return;
                last = [x, y];
                dot(x, y, row[2], C[row[0]]);
            });
        });
        // ...and in the middle of them a heart among flowers
        [[83, 244, 128, 239, 106, 224], [126, 240, 136, 277, 152, 252], [150, 265, 151, 299, 164, 280], [160, 298, 162, 320, 171, 306], [72, 300, 88, 327, 70, 320],
            [106, 308, 136, 317, 122, 303], [136, 317, 100, 331, 112, 314], [148, 300, 160, 291, 156, 298, 1.6], [164, 325, 178, 320, 172, 326, 2], [152, 337, 167, 331, 160, 338, 2],
            [74, 326, 97, 333, 84, 334, 2], [137, 274, 143, 264, 142, 270, 1.6]].forEach(function (l) {
            leaf.apply(null, l);
        });
        heart(91.5, 262, 0.97, 0.97).draw();
        flower(138.5, 288.5, 8.6, 7, C.pink, C.yellow);
        flower(150.5, 316, 9.4, 6, C.white, C.black);
        flower(95.5, 316.5, 9.2, 8, C.yellow, C.clay);
        flower(120.5, 328, 8.6, 7, C.clay, C.white);
        flower(101.5, 341, 7.6, 6, C.blue, C.yellow);
        flower(142, 333, 4.6, 4, C.pink, C.pink);

        // the body: fields of dots around the heart on it, each of its colour, between white
        // lines that go out from the heart (in the order of their bearings: from the right down and round)
        var MIDDLE = [218, 366];
        var LINES = [[244, 364, 272, 357, 304, 357], [236, 388, 247, 398, 257, 417], [206, 384, 176, 408, 156, 441], [182, 366, 172, 366, 158, 371], [214, 341, 206, 326, 200, 303], [238, 338, 250, 322, 290, 308]];
        var FIELDS = ["yellow", "pink", "blue", "yellow", "white", "clay"]; // (before the first line, after it...)
        var bearing = function (x, y) {
            return (Math.atan2(y - MIDDLE[1], x - MIDDLE[0]) + Math.PI * 2 + 0.4) % (Math.PI * 2);
        };
        var strokes = LINES.map(function (l) {
            var path = new Path2D();
            path.moveTo(l[0], l[1]);
            path.quadraticCurveTo(l[2], l[3], l[4], l[5]);
            return path;
        });
        var bounds = LINES.map(function (l) {
            return bearing(l[2], l[3]);
        });
        var big = heart(214.5, 352.5, 0.92, 0.95);
        for (var r = 20; r < 100; r += 6.3) {
            var count = Math.round(Math.PI * 2 * r / 6.6);
            for (var i = 0; i < count; i++) {
                var a = (i + (Math.round(r / 6.3) % 2) / 2) / count * Math.PI * 2;
                var x = MIDDLE[0] + Math.cos(a) * r, y = MIDDLE[1] + Math.sin(a) * r;
                // (the tail's root is on the left, the bare neck over y = 288)
                if (y < 289 || big.near(x, y, 8.4)) continue;
                ctx.lineWidth = 7.6;
                if (strokes.some(function (path) {
                    return ctx.isPointInStroke(path, (x - view.x) * SCALE, (y - view.y) * SCALE);
                })) continue;
                var at = bearing(x, y), field = 0;
                while (field < bounds.length && at > bounds[field]) field++;
                // (on the tail's root only what is on the body: its left edge)
                if (x < 160 - Math.max(0, y - 400) * 0.1 || (y < 345 && x < 166 + (345 - y) * 0.9)) continue;
                dot(x, y, 2.25, C[FIELDS[field % FIELDS.length]]);
            }
        }
        ctx.strokeStyle = C.white;
        ctx.lineWidth = 1.7;
        strokes.forEach(function (path) {
            ctx.stroke(path);
        });
        big.draw();

        // the head: the eye, and the yellow patch under it
        ctx.lineWidth = 4;
        ctx.strokeStyle = C.clay;
        ctx.beginPath();
        ctx.arc(242, 176, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = C.yellow;
        ctx.beginPath();
        ctx.ellipse(240, 201, 5, 13.5, 0.2, 0, Math.PI * 2);
        ctx.fill();
    });
}

/**
 * The other souvenir on the top board: a Barcelos rooster, the painted one of Portugal, on
 * a blue base with the country's name on its front. Built in px of its picture from the
 * board up, the middle of its base at the origin, its side to +z and its beak to +x, and
 * scaled to ROOSTER.h. `userData.body` and `.tail` are what has the paint on it (the same
 * on both sides), `.plain` what is of one colour (comb, beak, wattles, the stem it stands
 * on) and `.base` the base, whose picture (`.base.material.map`) has the name.
 */
function buildRooster() {
    var group = new THREE.Group();
    var C = ROOSTER_PAINT, view = { x: 28, y: 143, w: 280, h: 309 };
    var place = function (geo) {
        return geo.translate(-ROOSTER_AT.x, ROOSTER_AT.y, 0);
    };
    /** Plain pieces for fuse(). */
    var colored = function (geos, color) {
        return geos.map(function (geo) {
            return tint(place(geo), color);
        });
    };
    var LACQUER = 0.24;
    var paint = new THREE.MeshStandardMaterial({ map: roosterPaint(view), roughness: LACQUER });
    /** A mesh with the paint on it, put on from the side. */
    var painted = function (geos) {
        var mesh = fuse(geos.map(function (geo) {
            return tint(geo, 0xffffff);
        }), paint);
        var at = mesh.geometry.attributes.position, uv = new Float32Array(at.count * 2);
        for (var i = 0; i < at.count; i++) {
            uv[i * 2] = (at.getX(i) - view.x) / view.w;
            uv[i * 2 + 1] = 1 - (-at.getY(i) - view.y) / view.h;
        }
        mesh.geometry.deleteAttribute("color");
        mesh.geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
        place(mesh.geometry);
        return mesh;
    };
    var body = painted([roosterSkin(ROOSTER_BODY)]);
    var tail = painted(roosterSlab(ROOSTER_TAIL, 17));
    var plain = fuse([].concat(
        colored(roosterSlab(ROOSTER_COMB, 17), C.red),
        colored([roosterSkin(ROOSTER_BEAK)], C.yellow),
        colored([roosterSkin(ROOSTER_WATTLE, 10), roosterSkin(ROOSTER_WATTLE, -10)], C.red),
        tubAt(28, 26.5, 30, 0, 108, 0, C.black, 40)
    ), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: LACQUER }));

    // the base, with the name on its front: a strip of the picture as long as the base is round
    var R = 57.5, ROUND = 2 * Math.PI * R, TALL = 112;
    var line = new THREE.CatmullRomCurve3(ROOSTER_BASE.slice(1, -1).map(function (p) {
        return new THREE.Vector3(p[0], p[1], 0);
    })).getPoints(48).map(function (p) {
        return new THREE.Vector2(p.x, p.y);
    });
    var turned = new THREE.LatheGeometry([new THREE.Vector2(0, 0)].concat(line, new THREE.Vector2(0, TALL)), 64);
    var uv = turned.attributes.uv, at = turned.attributes.position;
    for (var i = 0; i < uv.count; i++) uv.setY(i, at.getY(i) / TALL);
    turned.rotateY(Math.PI);           // (the skin's seam goes to the back, its middle to the front)
    var base = new THREE.Mesh(turned, new THREE.MeshStandardMaterial({
        roughness: LACQUER,
        map: canvasTexture(ROUND, TALL, 5, function (ctx) {
            ctx.fillStyle = "#2f93d3";
            ctx.fillRect(0, 0, ROUND, TALL);
            ctx.lineCap = "round";
            ctx.textAlign = "center";
            ctx.textBaseline = "alphabetic";
            ctx.font = "italic 700 30px Georgia, 'Times New Roman', 'DejaVu Serif', serif";
            ctx.fillStyle = "#ffffff";
            ctx.fillText(ROOSTER.text, ROUND / 2, 76, 112);
            ctx.strokeStyle = C.yellow;
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(ROUND / 2 - 42, 91);
            ctx.quadraticCurveTo(ROUND / 2, 84, ROUND / 2 + 42, 90);
            ctx.stroke();
        })
    }));
    base.castShadow = base.receiveShadow = true;

    group.add(body, tail, plain, base);
    group.userData = { body: body, tail: tail, plain: plain, base: base };
    group.scale.setScalar(ROOSTER.h * CM / ROOSTER_H);
    return group;
}

/**
 * The shelves: black steel posts, wooden boards with a strip of warm light under the
 * upper ones, and on them books (a boxed set on the top board, a row of programming
 * books lower down: SHELF_BOOKS), a souvenir of Auckland (`userData.skyTower`: see
 * buildSkyTower) and one of Portugal (`userData.rooster`: buildRooster), a trailing plant, a penguin, a cage lamp (which gives a little light:
 * `userData.lamp`), a small plant and two storage boxes. Built from the floor up, x
 * centred, z = 0 at the back.
 */
function buildShelf() {
    var group = new THREE.Group();
    group.name = "shelf";
    var V = THREE.Vector3;
    var rand = seeded(11);
    var W = SHELF_W, D = SHELF_D, H = SHELF_H;
    var POST = 2.2 * CM, BOARD = 2.6 * CM, RAIL = 1.4 * CM;
    var OFF_WALL = SKIRTING.d;         // it stands against the skirting board
    var STEEL = 0x18181a, WOOD = 0x93603a;
    var matte = [], gloss = [], leaves = [], lit = [];
    var bends = [];                    // what of the two plants gives way to a touch (see foliage())

    // frame: four posts, joined at the top and under every board
    [-1, 1].forEach(function (side) {
        [POST / 2, D - POST / 2].forEach(function (z) {
            matte.push(boxAt(POST, H, POST, side * (W - POST) / 2, H / 2, z, STEEL));
        });
        matte.push(boxAt(RAIL, RAIL, D - POST, side * (W - POST) / 2, H - RAIL / 2, D / 2, STEEL));
    });
    var rails = function (y) {
        [POST / 2, D - POST / 2].forEach(function (z) {
            matte.push(boxAt(W - POST, RAIL, RAIL, 0, y, z, STEEL));
        });
    };
    rails(H - RAIL / 2);
    var strip = canvasTexture(8, 64, 1, function (ctx) { // light fading away from the strip
        var g = ctx.createLinearGradient(0, 0, 0, 64);
        g.addColorStop(0, "rgba(255, 168, 82, 0.62)");
        g.addColorStop(0.3, "rgba(255, 150, 66, 0.26)");
        g.addColorStop(1, "rgba(255, 140, 60, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 8, 64);
    });
    SHELF_BOARDS.forEach(function (top, i) {
        matte.push(boxAt(W - 10, BOARD, D - 10, 0, top - BOARD / 2, D / 2, WOOD));
        rails(top - BOARD - RAIL / 2);
        if (!i) return;
        // the strip under this board, and its light on the wall and on the board below
        var under = top - BOARD, bay = under - SHELF_BOARDS[i - 1];
        lit.push(boxAt(W - 2 * POST - 40, 9, 26, 0, under - 5, 3.2 * CM, 0xffd29a));
        var onWall = lightDecal(W - 2 * POST, bay, strip);
        onWall.position.set(0, under - bay / 2, 3 - OFF_WALL);
        var onBoard = lightDecal(W - 2 * POST, D * 0.8, strip);
        onBoard.position.set(0, SHELF_BOARDS[i - 1] + 1.5, D * 0.4);
        onBoard.rotation.x = -Math.PI / 2;
        group.add(onWall, onBoard);
    });

    // The books. All their spines and covers are one picture, SHELF_BOOKS, cut up by
    // the places below; every piece of it is a plane just over the book's own side,
    // and the planes are one mesh (`userData.books`), as a fused mesh has no texture.
    var board = function (i) {
        return SHELF_BOARDS[i];
    };
    var PAPER = 0xe6dfcc, BOARDS = 7, OVER = 0.6; // the pages; how thick a book's covers are; a print over its side
    var FRONT = D - 4 * CM;                        // how far out the books stand
    var prints = [], printed = [];
    /** A piece of the picture on a w × h plane around (x, y, z), turned by `turn` around y (0 = facing the front). */
    var print = function (name, w, h, x, y, z, turn) {
        var cut = SHELF_PRINTS[name], INSET = 0.75;
        var geo = new THREE.PlaneGeometry(w, h).toNonIndexed();
        var uv = geo.attributes.uv;
        for (var i = 0; i < uv.count; i++) {
            uv.setXY(i,
                (cut[0] + INSET + uv.getX(i) * (cut[2] - 2 * INSET)) / SHELF_ATLAS.w,
                1 - (cut[1] + INSET + (1 - uv.getY(i)) * (cut[3] - 2 * INSET)) / SHELF_ATLAS.h);
        }
        prints.push(geo.rotateY(turn || 0).translate(x, y, z));
        printed.push({ name: name, w: w, h: h, at: new V(x, y, z), facing: new V(0, 0, 1).applyAxisAngle(UP, turn || 0) });
    };
    /** A book standing on `y` with its spine to the front, from x on: covers, pages, and the print on its spine. */
    var book = function (name, x, y, t, h, d, front, color) {
        matte.push(
            boxAt(BOARDS, h, d, x + BOARDS / 2, y + h / 2, front - d / 2, color),
            boxAt(BOARDS, h, d, x + t - BOARDS / 2, y + h / 2, front - d / 2, color),
            boxAt(t, h, BOARDS, x + t / 2, y + h / 2, front - BOARDS / 2, color),
            boxAt(t - 2 * BOARDS, h - 16, d - 14, x + t / 2, y + h / 2, front - BOARDS - (d - 14) / 2, PAPER)
        );
        print(name, t, h, x + t / 2, y + h / 2, front + OVER);
    };

    // second board from the floor: the programming books, as thick as their spines are
    // wide in the picture; the two at the ends show a cover too, on the side that is in sight
    var x = -0.39 * W;
    SHELF_ROW.forEach(function (b) {
        var cut = SHELF_PRINTS[b[0]];
        var h = b[1] * CM, t = h * cut[2] / cut[3];
        var d = (15 + rand() * 4) * CM, front = FRONT - rand() * 1.2 * CM;
        var cover = SHELF_PRINTS[b[3]];
        if (cover) {
            d = h * cover[2] / cover[3];
            print(b[3], d, h, b[4] > 0 ? x + t + OVER : x - OVER, board(1) + h / 2, front - d / 2, b[4] * Math.PI / 2);
        }
        book(b[0], x, board(1), t, h, d, front, b[2]);
        x += t + 3;
    });

    // top board: the boxed set, five paperbacks in their slipcase, which is open to the
    // front (the spines) and has the set's cover on both its sides
    var S = SHELF_SET, WALL = 0.25 * CM;
    var sh = S.h * CM, sd = S.d * CM;
    var inner = S.books.reduce(function (sum, b) {
        return sum + b[1] * CM;
    }, 0);
    var sw = inner + 2 * WALL, sx = S.x * W, sy = board(3);
    var caseH = sh + 2 * WALL, caseD = sd + WALL + 0.3 * CM;        // the books stand a little inside it
    var caseZ = FRONT - caseD / 2;
    [-1, 1].forEach(function (side) {
        matte.push(boxAt(WALL, caseH, caseD, sx + side * (sw - WALL) / 2, sy + caseH / 2, caseZ, S.color));
        print(S.name, caseD, caseH, sx + side * (sw / 2 + OVER), sy + caseH / 2, caseZ, side * Math.PI / 2);
    });
    matte.push(
        boxAt(sw, WALL, caseD, sx, sy + WALL / 2, caseZ, S.color),
        boxAt(sw, WALL, caseD, sx, sy + caseH - WALL / 2, caseZ, S.color),
        boxAt(sw, caseH, WALL, sx, sy + caseH / 2, FRONT - caseD + WALL / 2, S.color)
    );
    x = sx - inner / 2;
    S.books.forEach(function (b) {
        var t = b[1] * CM;
        book(b[0], x, sy + WALL, t - 1, sh, sd, FRONT - 0.3 * CM, b[2]);
        x += t;
    });

    // left of the set, the Sky Tower
    var skyTower = buildSkyTower();
    skyTower.position.set(SKY_TOWER.x * W, board(3), SKY_TOWER.z * CM);
    group.add(skyTower);
    group.userData.skyTower = skyTower;

    // and left of that, the rooster
    var rooster = buildRooster();
    rooster.position.set(ROOSTER.x * W, board(3), ROOSTER.z * CM);
    rooster.rotation.y = ROOSTER.turn;
    group.add(rooster);
    group.userData.rooster = rooster;

    var bookMaterial = new THREE.MeshStandardMaterial({ color: 0x77736b, roughness: 0.62 });
    var uvs = new Float32Array(prints.length * 12), places = new Float32Array(prints.length * 18), normals = new Float32Array(prints.length * 18);
    prints.forEach(function (g, i) {
        places.set(g.attributes.position.array, i * 18);
        normals.set(g.attributes.normal.array, i * 18);
        uvs.set(g.attributes.uv.array, i * 12);
    });
    var printGeo = new THREE.BufferGeometry();
    printGeo.setAttribute("position", new THREE.BufferAttribute(places, 3));
    printGeo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    printGeo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    var bookPrints = new THREE.Mesh(printGeo, bookMaterial);
    bookPrints.receiveShadow = true;
    group.add(bookPrints);
    group.userData.books = bookPrints;
    group.userData.prints = printed;
    new THREE.TextureLoader().load(SHELF_BOOKS, function (tex) {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        bookMaterial.map = tex;
        bookMaterial.color.setHex(0xffffff);
        bookMaterial.needsUpdate = true;
        group.userData.loaded = true;
        Monitor3D.requestRender();
    });

    // two storage boxes with their lids on the bottom board
    [[-0.22 * W, 40 * CM], [0.24 * W, 36 * CM]].forEach(function (b) {
        var bw = b[1], bh = 19 * CM, bd = 27 * CM;
        var y = board(0), z = D / 2 + 10;
        matte.push(
            boxAt(bw, bh, bd, b[0], y + bh / 2, z, 0x2d2d31),
            boxAt(bw + 26, bh * 0.24, bd + 26, b[0], y + bh * 0.9, z, 0x252528),
            boxAt(6 * CM, 2.4 * CM, 6, b[0], y + bh * 0.42, z + bd / 2 + 2, 0x6f6f73)
        );
    });

    // penguin and cage lamp
    gloss.push.apply(gloss, stand(penguinFigure(), -0.14 * W, board(2), D * 0.55));
    var LAMP_X = 0.17 * W, LAMP_Z = D * 0.52;
    var cage = [tubAt(4.6, 4.6, 1.2, 0, 0, 0, STEEL, 28), tubAt(1.3, 1.3, 2.4, 0, 1.2, 0, 0xa8884a, 14), tubAt(1.1, 1.1, 0.7, 0, 13, 0, STEEL, 12)];
    for (var b = 0; b < 8; b++) {
        var a = b / 8 * Math.PI * 2;
        var px = Math.cos(a) * 4.3, pz = Math.sin(a) * 4.3;
        cage.push(rodAt(new V(px, 1.2, pz), new V(px, 12.4, pz), 0.17, STEEL), rodAt(new V(px, 12.4, pz), new V(0, 13.3, 0), 0.17, STEEL));
    }
    [1.3, 6.8, 12.4].forEach(function (y) {
        cage.push(tint(new THREE.TorusGeometry(4.3, 0.19, 6, 32).rotateX(Math.PI / 2).translate(0, y, 0), STEEL));
    });
    matte.push.apply(matte, stand(cage, LAMP_X, board(2), LAMP_Z));
    lit.push(tint(new THREE.SphereGeometry(2.5 * CM, 20, 14).scale(1, 1.3, 1).translate(LAMP_X, board(2) + 7.2 * CM, LAMP_Z), 0xffc066));
    var bulbGlow = glow(0xff9d3c, 22 * CM);
    bulbGlow.position.set(LAMP_X, board(2) + 7.2 * CM, LAMP_Z);
    // (and it does light what stands near it: little in a bright room, but it is on
    // whatever the ceiling lamp and the window do)
    var lamp = new THREE.PointLight(0xffa04a, SHELF_LAMP.light * SHELF_LAMP.near * CM, SHELF_LAMP.reach * CM, 1);
    lamp.position.copy(bulbGlow.position);
    group.add(bulbGlow, lamp);
    group.userData.lamp = lamp;

    // a small plant in a concrete pot
    var POT_X = 0.3 * W, POT_Z = D * 0.5;
    matte.push.apply(matte, stand([
        tubAt(4.6, 5.8, 8.5, 0, 0, 0, 0xa9a69f, 24),
        tint(new THREE.CircleGeometry(5.2, 24).rotateX(-Math.PI / 2).translate(0, 8.52, 0), 0x2b1f16)
    ], POT_X, board(1), POT_Z));
    var GREENS = [0x3f7d3a, 0x4a8c41, 0x356d33, 0x58993f];
    for (var l = 0; l < 34; l++) {
        var la = l * 2.4, spread = 0.25 + rand() * 1.1;
        var len = (6 + rand() * 6) * CM;
        var stalk = new V(POT_X + Math.cos(la) * 1.5 * CM, board(1) + 8.4 * CM, POT_Z + Math.sin(la) * 1.5 * CM);
        var up = new V(Math.cos(la) * spread, 1, Math.sin(la) * spread);
        leaves.push({ geo: tint(aim(leafGeometry(len, len * 0.36, 0.25, 0.25), stalk, up, rand() * 0.6), GREENS[l % GREENS.length]), units: [bends.length] });
        bends.push(bendy(stalk, up, len, 1.6, leafHz(len), 0.1));
    }

    // trailing plant on the top board: a bush over its pot, and strands hanging down the front of the shelves
    var VINE_X = -0.33 * W, VINE_Z = D * 0.55, VINE_Y = board(3) + 11 * CM;
    var LIMES = [0x6fa832, 0x86bb3f, 0x5c962c, 0x9bc94e];
    matte.push.apply(matte, stand([
        tubAt(6, 7.4, 11, 0, 0, 0, 0x2a2a2d, 24),
        tint(new THREE.CircleGeometry(6.8, 24).rotateX(-Math.PI / 2).translate(0, 11.02, 0), 0x2b1f16)
    ], VINE_X, board(3), VINE_Z));
    /** A leaf of it, which bends by itself and, on a strand (`on`: that strand's bendy()), goes with it. */
    var vineLeaf = function (at, dir, size, on) {
        leaves.push({
            geo: tint(aim(leafGeometry(size, size * 0.72, 0.2, 0.18), at, dir, (rand() - 0.5) * 0.9), LIMES[Math.floor(rand() * LIMES.length)]),
            units: on === undefined ? [bends.length] : [bends.length, on]
        });
        bends.push(bendy(at, dir, size, 1.6, leafHz(size), 0.1));
    };
    for (l = 0; l < 46; l++) {
        var ba = l * 2.4, lean = 0.2 + rand() * 1.5;
        vineLeaf(
            new V(VINE_X + Math.cos(ba) * 3 * CM, VINE_Y + rand() * 5 * CM, VINE_Z + Math.sin(ba) * 3 * CM),
            new V(Math.cos(ba) * lean, 1.1 - lean * 0.45, Math.sin(ba) * lean), (4.5 + rand() * 3) * CM
        );
    }
    for (var s = 0; s < 8; s++) {
        var sx = VINE_X + (s - 4.6) * 3.4 * CM + rand() * 2 * CM;
        var drop = (22 + rand() * 30 + (7 - s) * 6.5) * CM; // the longest at the left end
        var out = D + (1.5 + rand() * 3) * CM;
        var strand = new THREE.CatmullRomCurve3([
            new V(VINE_X + (sx - VINE_X) * 0.3, VINE_Y, VINE_Z + 4 * CM),
            new V(VINE_X + (sx - VINE_X) * 0.8, VINE_Y + 2 * CM, D - 3 * CM),
            new V(sx, board(3) - 3 * CM, out),
            new V(sx + (rand() - 0.5) * 3 * CM, board(3) - drop * 0.5, out + (rand() - 0.5) * 2 * CM),
            new V(sx + (rand() - 0.5) * 4 * CM, board(3) - drop, out)
        ]);
        // (what hangs under the board's edge swings from there, slowly, like the pendulum it is)
        var hanging = bends.length, hangs = drop - 3 * CM;
        bends.push(bendy(new V(sx, board(3) - 3 * CM, out), new V(0, -1, 0), hangs, 1.5, 0.5 * leafHz(hangs), 0.07));
        leaves.push({ geo: tint(new THREE.TubeGeometry(strand, 28, 0.22 * CM, 4), 0x5a8a2e), units: [hanging] });
        var count = Math.round(strand.getLength() / (3.6 * CM));
        for (var j = 1; j <= count; j++) {
            var t = j / count;
            vineLeaf(strand.getPointAt(t), new V((rand() - 0.5) * 1.6, -0.9 + rand() * 0.5, 0.35 + rand() * 0.6), (4 + rand() * 3) * CM, hanging);
        }
    }

    group.add(
        fuse(matte, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })),
        fuse(gloss, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 })),
        group.userData.leaves = foliage(leaves, bends, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }))
    );
    // (what shines is drawn unlit: strips and bulb)
    var shining = fuse(lit, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    shining.castShadow = shining.receiveShadow = false;
    group.add(shining);

    group.position.set(SHELF_X, FLOOR_Y, ROOM_Z0 + OFF_WALL);
    return group;
}

// --------------------------------------------------------------------- plant

/**
 * Floor plant in the corner: a black pot and big pointed leaves, each on its own stalk.
 * A stalk and its leaf bend together from the pot when touched (group.userData.leaves:
 * see foliage()).
 */
function buildPlant() {
    var group = new THREE.Group();
    group.name = "plant";
    var V = THREE.Vector3;
    var rand = seeded(5);
    var POT_H = 32 * CM, R0 = 11.5 * CM, R1 = 14.5 * CM;
    var LEAVES = 16;
    var GREENS = [0x2f6f37, 0x347a3c, 0x27602f, 0x3d8442];
    var CLEAR = 3 * CM;                // between a leaf and a wall
    var solid = [
        tubAt(R0, R1, POT_H, 0, 0, 0, 0x161618, 36),
        tint(new THREE.CircleGeometry(R1 - 1 * CM, 36).rotateX(-Math.PI / 2).translate(0, POT_H + 0.6, 0), 0x2b1f16)
    ];
    var leaves = [], bends = [];
    for (var i = 0; i < LEAVES; i++) {
        var a = i * 2.4 + rand() * 0.5;
        var outward = new V(Math.cos(a), 0, Math.sin(a));
        var stalk = (20 + rand() * 20) * CM * (1.15 - 0.4 * i / LEAVES);
        var length = (25 + rand() * 12) * CM;
        var from = outward.clone().multiplyScalar(2.5 * CM).setY(POT_H);
        var lean = 0.2 + 0.55 * i / LEAVES + rand() * 0.15; // the later leaves, which are the outer ones, lean out more
        var end, dir;
        // (a leaf that would go through a wall stands up straighter instead)
        for (var attempt = 0; attempt < 6; attempt++) {
            end = from.clone().addScaledVector(outward, stalk * Math.sin(lean)).add(new V(0, stalk * Math.cos(lean), 0));
            dir = outward.clone().multiplyScalar(Math.sin(lean * 1.5)).add(new V(0, Math.cos(lean * 1.5), 0));
            // (its tip, and half way there, where it is widest)
            var reach = [0.5, 1].map(function (share) {
                return end.clone().addScaledVector(dir, length * share);
            });
            var wide = length * 0.22 + CLEAR;
            if (reach.every(function (p) {
                return PLANT_X + p.x + wide < ROOM_X1 && PLANT_Z + p.z - wide > ROOM_Z0;
            })) break;
            lean *= 0.6;
        }
        var bend = from.clone().add(new V(0, stalk * 0.65, 0)).addScaledVector(outward, stalk * Math.sin(lean) * 0.15);
        var tip = end.clone().addScaledVector(dir.clone().normalize(), length);
        leaves.push(
            { geo: tint(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, bend, end), 8, 0.42 * CM, 5), 0x2c5f2f), units: [bends.length] },
            { geo: tint(aim(leafGeometry(length, length * 0.4, 0.2 + rand() * 0.14, 0.22), end, dir, (rand() - 0.5) * 0.5), GREENS[i % GREENS.length]), units: [bends.length] }
        );
        bends.push(bendy(from, tip.clone().sub(from), tip.distanceTo(from), 2, leafHz(tip.distanceTo(from)), 0.09));
    }
    group.add(
        fuse(solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 })),
        group.userData.leaves = foliage(leaves, bends, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide }))
    );
    group.position.set(PLANT_X, FLOOR_Y, PLANT_Z);
    return group;
}

// ----------------------------------------------------------------- turntable

/** The playing side of a record: fine grooves from TT_GROOVES.first in to .last, and the smooth gaps between the tracks. */
function recordGrooves() {
    var S = 1024, c = S / 2, k = c / TT_RECORD_R; // (k: pixels to the centimetre)
    var rand = seeded(33);
    return canvasTexture(S, S, 1, function (ctx) {
        var circle = function (r, width, style) {
            ctx.strokeStyle = style;
            ctx.lineWidth = width * k;
            ctx.beginPath();
            ctx.arc(c, c, r * k, 0, Math.PI * 2);
            ctx.stroke();
        };
        ctx.fillStyle = "#0b0b0c";
        ctx.fillRect(0, 0, S, S);
        for (var r = TT_GROOVES.last; r < TT_GROOVES.first; r += 0.06) {
            circle(r, 0.03, "rgba(255, 255, 255, " + (0.03 + rand() * 0.09).toFixed(3) + ")");
        }
        [13.1, 11.5, 10, 8.6, 7.3].forEach(function (gap) {
            circle(gap, 0.16, "#070708");
        });
        circle(TT_GROOVES.last - 0.35, 0.04, "rgba(255, 255, 255, 0.14)"); // the run-out groove
    });
}

/**
 * The shine of a record under a lamp: two wedges of light across its grooves, which
 * stay where they are while it turns. Null where the browser cannot paint them.
 */
function recordShine() {
    var S = 256, c = S / 2;
    if (!document.createElement("canvas").getContext("2d").createConicGradient) return null;
    return canvasTexture(S, S, 1, function (ctx) {
        var wedges = ctx.createConicGradient(0.35, c, c);
        [0, 0.5].forEach(function (at) {
            wedges.addColorStop(at, "rgba(255, 240, 220, 0)");
            wedges.addColorStop(at + 0.07, "rgba(255, 240, 220, 0.3)");
            wedges.addColorStop(at + 0.14, "rgba(255, 240, 220, 0)");
        });
        wedges.addColorStop(1, "rgba(255, 240, 220, 0)");
        ctx.fillStyle = wedges;
        ctx.fillRect(0, 0, S, S);
        // on the grooves only: not on the label, and fading out at the rim
        var grooves = ctx.createRadialGradient(c, c, 0, c, c, c);
        grooves.addColorStop(0, "rgba(0, 0, 0, 0)");
        grooves.addColorStop((TT_LABEL_R + 0.2) / TT_RECORD_R, "rgba(0, 0, 0, 0)");
        grooves.addColorStop((TT_LABEL_R + 1) / TT_RECORD_R, "rgba(0, 0, 0, 1)");
        grooves.addColorStop(0.96, "rgba(0, 0, 0, 1)");
        grooves.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.globalCompositeOperation = "destination-in";
        ctx.fillStyle = grooves;
        ctx.fillRect(0, 0, S, S);
    });
}

/** The cloth over the player's loudspeaker: a grey weave. */
function speakerCloth(w, h) {
    return canvasTexture(w, h, 24, function (ctx) {
        var PITCH = 0.2;
        ctx.fillStyle = "#96958f";
        ctx.fillRect(0, 0, w, h);
        for (var x = 0; x < w; x += PITCH) {
            for (var y = 0; y < h; y += PITCH) {
                ctx.fillStyle = "rgba(38, 38, 36, 0.6)";
                ctx.fillRect(x, y, PITCH * 0.45, PITCH * 0.45);
                ctx.fillStyle = "rgba(255, 255, 250, 0.16)";
                ctx.fillRect(x + PITCH * 0.5, y + PITCH * 0.5, PITCH * 0.4, PITCH * 0.4);
            }
        }
    });
}

/**
 * Record player on its table, with the records under it. The table: oak, on four
 * legs, its sides rising past the player. The player: a wooden case with the
 * loudspeaker's cloth and the knob that switches it on in its front, a black plate
 * with the platter and the arm on top, and a clear dust cover standing open behind.
 * On the platter a record with TT_LABEL in the middle; under the player, the last
 * record of the row leans on the others and shows its cover, TT_COVER. The knob and the arm
 * work, and the record can be turned by hand (meshes with userData.control = "knob" /
 * "arm" / "record"; Turntable in index.js keeps the state, `userData.pose` puts the arm
 * where it says, and `userData.around` says where around the spindle a point is), and the dust cover
 * shuts (`userData.lid`, a mesh with userData.lid, which is taken with the pointer:
 * Lid in index.js keeps how far up it is, and `userData.lift` puts it there;
 * `userData.hinged` and `.hingeAt` say where around its hinges a point or the
 * pointer's ray is). `userData.shine` is the light painted on
 * the record, which goes with the room's.
 *
 * Built in centimetres (the group is scaled) as seen from in front of it: origin on
 * the floor under the middle of its back, x to the right, y up, z away from the
 * wall. The group is then turned to stand against the left wall.
 */
function buildTurntable(leds) {
    var group = new THREE.Group();
    group.name = "turntable";
    var V = THREE.Vector3;
    var rand = seeded(17);
    var T = TT_TABLE, P = TT_PLINTH;
    var OAK = 0xc0823c, VENEER = 0xd6b181, BLACK = 0x141416, DARK = 0x1c1c1f, STEEL = 0xb9bbbd;
    var shadowed = function (mesh) {
        mesh.castShadow = mesh.receiveShadow = true;
        return mesh;
    };
    /** Oak, each board a little lighter or darker than the next. */
    var oak = function () {
        return new THREE.Color(OAK).multiplyScalar(0.93 + rand() * 0.14);
    };

    // table: legs, the two sides (their top front corner rounded), the boards between
    // them and a back behind the player
    var LEG = 16, CORNER = 5;
    var inner = T.w - 2 * T.board;
    var wood = [];
    [-1, 1].forEach(function (side) {
        [4.2, T.d - 4.2].forEach(function (z) {
            wood.push(boxAt(4, LEG, 4, side * (T.w / 2 - 4.4), LEG / 2, z, oak()));
        });
        var panel = new THREE.Shape(); // drawn in z and y, then stood up along the side
        panel.moveTo(0, LEG);
        panel.lineTo(T.d, LEG);
        panel.lineTo(T.d, T.h - CORNER);
        panel.absarc(T.d - CORNER, T.h - CORNER, CORNER, 0, Math.PI / 2, false);
        panel.lineTo(0, T.h);
        panel.closePath();
        wood.push(tint(new THREE.ExtrudeGeometry(panel, { depth: T.board, bevelEnabled: false, curveSegments: 10 })
            .rotateY(-Math.PI / 2).translate(side * (T.w - T.board) / 2 + T.board / 2, 0, 0), oak()));
    });
    wood.push(
        boxAt(inner, T.board, T.d - 0.6, 0, T.floor - T.board / 2, T.d / 2 - 0.3, oak()),
        boxAt(inner, T.board, T.d - 0.6, 0, T.deck - T.board / 2, T.d / 2 - 0.3, oak()),
        boxAt(inner, T.h - T.deck - 1.5, T.board, 0, (T.h - 1.5 + T.deck) / 2, T.board / 2, oak())
    );

    // records: sleeves standing on the lower board, in a row that starts at the table's
    // right side (seen from in front of it: the side of the back wall); the last few
    // lean on the rest, each one on the corner of the one before. So the very last one
    // shows a whole side to the room, and that one has a cover (TT_COVER): a picture on
    // a mesh of its own, as a fused mesh has no texture. `x` here = how far along the
    // row, from the middle of the board; ROW = which way that is on the table
    var SLEEVE = 31.5, ROW = -1;
    var COVERS = [0xe7dfca, 0xd6ccb2, 0x1d1c1c, 0xefe9dc, 0x2b2826, 0xc7bb9c, 0xb2432b, 0xe3dccb, 0x38342f, 0xd8a31f,
        0x2a5c8c, 0x8b8f6b, 0x6a3a29, 0xf1ede2];
    var paper = [];
    /** Stands a sleeve in the row; returns what puts a piece made at its foot (y up, z to the table's front) where it is. */
    var sleeve = function (x, thick, lean, color) {
        var front = T.d - 2.2 - rand() * 1.3;
        var put = function (geo) {
            return geo.rotateZ(ROW * lean).translate(ROW * x, T.floor, front - SLEEVE / 2);
        };
        paper.push(tint(put(new THREE.BoxGeometry(thick, SLEEVE, SLEEVE).translate(ROW * thick / 2, SLEEVE / 2, 0)), color));
        return put;
    };
    var x = -inner / 2 + 0.25;
    while (x < -inner / 2 + 21) {
        var thick = 0.32 + rand() * 0.3;
        sleeve(x, thick, 0, COVERS[Math.floor(rand() * COVERS.length)]);
        x += thick + 0.04;
    }
    var corner = { x: x, y: SLEEVE }; // what the next one leans on
    var LAST = { lean: 0.28, thick: 0.4, color: 0xa6234b }; // the one with the cover: its edges in the cover's red
    var last;
    [[0.05, 0xe3dccb], [0.1, 0xb2432b], [0.16, 0xd8a31f], [0.22, 0xefe9dc], [LAST.lean, LAST.color]].forEach(function (s) {
        var lean = s[0], thick = LAST.thick;
        var foot = corner.x + corner.y * Math.tan(lean) + 0.03;
        last = sleeve(foot, thick, lean, s[1]);
        corner = { x: foot + thick * Math.cos(lean) - SLEEVE * Math.sin(lean), y: thick * Math.sin(lean) + SLEEVE * Math.cos(lean) };
    });
    // its cover: on the side that faces away from the row
    var coverMaterial = new THREE.MeshStandardMaterial({ color: LAST.color, roughness: 0.6 }); // until the picture arrives
    var cover = new THREE.Mesh(
        last(new THREE.PlaneGeometry(SLEEVE, SLEEVE).rotateY(ROW * Math.PI / 2).translate(ROW * (LAST.thick + 0.015), SLEEVE / 2, 0)),
        coverMaterial
    );
    cover.receiveShadow = true;

    // player: everything of it is in `deck`, whose origin is on the board, under the middle of the case
    var deck = new THREE.Group();
    deck.position.set(0, T.deck, T.d - 2.5 - P.d / 2);
    var top = P.feet + P.h;            // the top of the case
    var PLATE = 0.3;                   // the black plate on it
    var y0 = top + PLATE;              // and what stands on that
    var solid = [];
    [-1, 1].forEach(function (sx) {
        [-1, 1].forEach(function (sz) {
            solid.push(tubAt(1.5, 1.5, P.feet, sx * (P.w / 2 - 3.5), 0, sz * (P.d / 2 - 3.5), BLACK, 16));
        });
        // the dust cover's hinges
        solid.push(boxAt(2.6, 1.1, 1.2, sx * 13, top + 0.55, -P.d / 2 + 0.6, BLACK));
    });
    var BEVEL = 0.3;
    var box = shadowed(new THREE.Mesh(new THREE.ExtrudeGeometry(
        roundedRect(new THREE.Shape(), -P.w / 2 + BEVEL, -P.d / 2 + BEVEL, P.w / 2 - BEVEL, P.d / 2 - BEVEL, 2.6),
        { depth: P.h - 2 * BEVEL, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 3, curveSegments: 8 }
    ), new THREE.MeshStandardMaterial({ color: VENEER, roughness: 0.5 })));
    box.rotation.x = -Math.PI / 2;
    box.position.y = P.feet + BEVEL;
    solid.push(tint(new THREE.ExtrudeGeometry(
        roundedRect(new THREE.Shape(), -P.w / 2 + 1.3, -P.d / 2 + 1.3, P.w / 2 - 1.3, P.d / 2 - 1.3, 1.6),
        { depth: PLATE, bevelEnabled: false, curveSegments: 6 }
    ).rotateX(-Math.PI / 2).translate(0, top, 0), BLACK));

    // front: the loudspeaker's cloth, and right of it the knob over its light
    var CLOTH = { w: 29, h: 5.6 };
    var cloth = shadowed(new THREE.Mesh(
        new THREE.BoxGeometry(CLOTH.w, CLOTH.h, 0.3),
        new THREE.MeshStandardMaterial({ map: speakerCloth(CLOTH.w, CLOTH.h), roughness: 0.95 })
    ));
    cloth.position.set(-P.w / 2 + 2.2 + CLOTH.w / 2, P.feet + P.h / 2, P.d / 2 + 0.05);
    var knob = shadowed(fuse([
        tint(new THREE.CylinderGeometry(2, 2, 0.3, 32).rotateX(Math.PI / 2).translate(0, 0, 0.15), STEEL),
        tint(new THREE.CylinderGeometry(1.6, 1.75, 1.5, 32).rotateX(Math.PI / 2).translate(0, 0, 0.9), DARK),
        boxAt(0.24, 0.95, 0.08, 0, 0.95, 1.67, 0xf2f2ee) // its mark
    ], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.2 })));
    knob.position.set(P.w / 2 - 5, P.feet + P.h * 0.56, P.d / 2);
    knob.rotation.z = TT_KNOB.off;
    knob.userData.control = "knob";
    // (a LED like buildLed()'s, in this group's centimetres)
    var led = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.12, 16).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: LED_OFF, toneMapped: false })
    );
    led.position.set(knob.position.x, knob.position.y - 3.1, P.d / 2 + 0.06);
    var halo = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 2.2),
        new THREE.MeshBasicMaterial({ map: haloMap(), transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })
    );
    halo.position.copy(led.position).setZ(led.position.z + 0.1);
    halo.raycast = function () {};
    led.userData.halo = halo;
    leds.turntable = led;

    // platter, record and label: what turns
    var PLATTER_H = 1.3, VINYL = 0.18;
    var platter = new THREE.Group();
    platter.position.set(TT_SPINDLE.x, y0, TT_SPINDLE.z);
    var disc = shadowed(new THREE.Mesh(
        new THREE.CylinderGeometry(TT_RECORD_R - 0.4, TT_RECORD_R - 0.4, PLATTER_H, 64),
        new THREE.MeshStandardMaterial({ color: 0x2a2a2d, roughness: 0.4, metalness: 0.6 })
    ));
    disc.position.y = PLATTER_H / 2;
    var vinyl = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.3 });
    var record = shadowed(new THREE.Mesh(
        new THREE.CylinderGeometry(TT_RECORD_R, TT_RECORD_R, VINYL, 96),
        // (its edge, the side that plays, the other side)
        [vinyl, new THREE.MeshStandardMaterial({ map: recordGrooves(), roughness: 0.3 }), vinyl]
    ));
    record.position.y = PLATTER_H + VINYL / 2;
    var labelMaterial = new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.6 }); // until the picture arrives
    var label = new THREE.Mesh(new THREE.CircleGeometry(TT_LABEL_R, 64), labelMaterial);
    label.rotation.x = -Math.PI / 2;
    label.position.y = PLATTER_H + VINYL + 0.012;
    label.receiveShadow = true;
    var spindle = shadowed(new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.36, 1.1, 16),
        new THREE.MeshStandardMaterial({ color: STEEL, roughness: 0.25, metalness: 0.9 })
    ));
    spindle.position.y = PLATTER_H + VINYL + 0.5;
    platter.add(disc, record, label, spindle);
    platter.children.forEach(function (piece) {
        piece.userData.control = "record"; // (taken by any of them, it is turned by hand)
    });
    var shine = recordShine(), light = null;
    if (shine) {
        light = lightDecal(TT_RECORD_R * 2, TT_RECORD_R * 2, shine);
        light.rotation.x = -Math.PI / 2;
        light.position.set(TT_SPINDLE.x, y0 + PLATTER_H + VINYL + 0.03, TT_SPINDLE.z);
        deck.add(light);
    }
    // the two pictures: the record's label and the cover of the record under the player
    var due = 2;
    [[TT_LABEL, labelMaterial], [TT_COVER, coverMaterial]].forEach(function (picture) {
        new THREE.TextureLoader().load(picture[0], function (tex) {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = 8;
            picture[1].map = tex;
            picture[1].color.setHex(0xffffff);
            picture[1].needsUpdate = true;
            if (--due === 0) group.userData.loaded = true;
            Monitor3D.requestRender();
        });
    });

    // arm: it turns around its pivot (`swing`) and tips there (`tip`): up in the hand
    // and on its rest, down with the needle on the record. Built pointing to the
    // front, which is where it rests
    var PIVOT_H = 3;                   // the pivot's height over the plate
    var HEAD = { z: 17.3, turn: 0.22 }; // where the headshell begins, and how far it is angled towards the spindle
    var REST_Z = 12;                   // how far from the pivot the rest holds the arm
    // the tip of the needle, from the pivot
    var NEEDLE = new V(0, -1.5, 2.6).applyAxisAngle(UP, -HEAD.turn).add(new V(0, -0.05, HEAD.z));
    // its height over the plate: on the record, on the rest, in the hand
    var LEVEL = { play: PLATTER_H + VINYL, rest: PLATTER_H + VINYL + 0.9, held: PLATTER_H + VINYL + 1.6 };
    /** How far the arm tips to have the needle at a height. */
    var pitchFor = function (h) {
        return Math.acos((h - PIVOT_H) / Math.hypot(NEEDLE.y, NEEDLE.z)) - Math.atan2(NEEDLE.z, NEEDLE.y);
    };
    /** How far the needle is from the spindle with the arm swung in by an angle. */
    var reachAt = function (a) {
        return Math.hypot(
            TT_PIVOT.x + NEEDLE.x * Math.cos(a) - NEEDLE.z * Math.sin(a) - TT_SPINDLE.x,
            TT_PIVOT.z + NEEDLE.x * Math.sin(a) + NEEDLE.z * Math.cos(a) - TT_SPINDLE.z
        );
    };
    /** The angle that brings the needle to a radius of the record (the further in, the nearer). */
    var angleFor = function (r) {
        var lo = 0, hi = 1;
        for (var i = 0; i < 40; i++) {
            var mid = (lo + hi) / 2;
            if (reachAt(mid) > r) lo = mid;
            else hi = mid;
        }
        return lo;
    };
    // Turntable's shares of the arm's travel as angles: from the rest (0) to the first
    // groove (EDGE), and from there to the last one (1)
    var EDGE = window.Turntable.EDGE;
    var first = angleFor(TT_GROOVES.first), last = angleFor(TT_GROOVES.last);
    var angleOf = function (share) {
        return share < EDGE ? share / EDGE * first : first + (share - EDGE) / (1 - EDGE) * (last - first);
    };
    var shareOf = function (angle) {
        return angle < first ? angle / first * EDGE : EDGE + (angle - first) / (last - first) * (1 - EDGE);
    };

    var swing = new THREE.Group();
    swing.position.set(TT_PIVOT.x, y0, TT_PIVOT.z);
    var tip = new THREE.Group();
    tip.position.y = PIVOT_H;
    /** A piece of the arm's tube, between two distances from the pivot. */
    var along = function (r, z0, z1, color, segments) {
        return tint(new THREE.CylinderGeometry(r, r, z1 - z0, segments || 14).rotateX(Math.PI / 2).translate(0, 0, (z0 + z1) / 2), color);
    };
    /** A piece of the headshell, built at the end of a straight arm. */
    var onHead = function (geo, color) {
        return tint(geo.rotateY(-HEAD.turn).translate(0, -0.05, HEAD.z), color);
    };
    var arm = shadowed(fuse([
        along(0.3, -4.4, HEAD.z + 0.3, STEEL),
        along(1.3, -4.6, -2.2, DARK, 24), // counterweight
        along(1.36, -3.5, -3.3, STEEL, 24),
        tint(new THREE.CylinderGeometry(1.15, 1.15, 1.5, 24), DARK), // the bearing
        onHead(new THREE.BoxGeometry(1.8, 0.22, 3.5).translate(0, 0, 1.65), 0x18181a),
        onHead(new THREE.BoxGeometry(1.25, 0.95, 1.7).translate(0, -0.58, 2.2), 0xb3332a), // cartridge
        onHead(new THREE.CylinderGeometry(0.1, 0.02, 0.45, 8).translate(0, -1.28, 2.6), 0xe8e8e8), // needle
        onHead(rodAt(new V(0.9, 0, 2.7), new V(2.5, 0.55, 3), 0.12, STEEL), STEEL) // finger lift
    ], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.25 })));
    arm.userData.control = "arm";
    var needle = new THREE.Object3D();
    needle.position.copy(NEEDLE);
    tip.add(arm, needle);
    swing.add(tip);
    // what the arm stands on: its base, the post it rests on (a fork holds the tube),
    // the lever that would lower it, and an adapter for singles
    var restY = y0 + PIVOT_H - REST_Z * Math.sin(pitchFor(LEVEL.rest)) - 0.32;
    solid.push(
        tubAt(2.3, 2.3, 0.4, TT_PIVOT.x, y0, TT_PIVOT.z, BLACK, 28),
        tubAt(0.9, 0.9, PIVOT_H - 0.6, TT_PIVOT.x, y0, TT_PIVOT.z, 0x232326, 16),
        tubAt(0.45, 0.45, restY - 0.3 - y0, TT_PIVOT.x, y0, TT_PIVOT.z + REST_Z, BLACK, 12),
        boxAt(1.6, 0.3, 0.8, TT_PIVOT.x, restY - 0.15, TT_PIVOT.z + REST_Z, BLACK),
        boxAt(0.26, 0.9, 0.8, TT_PIVOT.x - 0.67, restY + 0.45, TT_PIVOT.z + REST_Z, BLACK),
        boxAt(0.26, 0.9, 0.8, TT_PIVOT.x + 0.67, restY + 0.45, TT_PIVOT.z + REST_Z, BLACK),
        tubAt(0.7, 0.7, 0.5, TT_PIVOT.x + 3.4, y0, TT_PIVOT.z + 1, BLACK, 16),
        rodAt(new V(TT_PIVOT.x + 3.4, y0 + 0.4, TT_PIVOT.z + 1), new V(TT_PIVOT.x + 3.4, y0 + 1.5, TT_PIVOT.z + 3.2), 0.2, STEEL),
        tubAt(1.5, 1.5, 0.45, 17.3, y0, 12.5, 0x8d8f92, 28)
    );

    // dust cover: clear acrylic, on its hinges at the back of the case: it stands open,
    // or lies shut over the record and the arm (see Lid in index.js). Built shut, from
    // the hinges
    var COVER = { w: P.w - 0.6, d: P.d - 0.45, h: 5.2, wall: 0.3 };
    var CLEAR = 0xe9f1f5;
    var lid = fuse([
        boxAt(COVER.w, COVER.wall, COVER.d, 0, COVER.h - COVER.wall / 2, COVER.d / 2, CLEAR),
        boxAt(COVER.w, COVER.h, COVER.wall, 0, COVER.h / 2, COVER.d - COVER.wall / 2, CLEAR),
        boxAt(COVER.w, COVER.h, COVER.wall, 0, COVER.h / 2, COVER.wall / 2, CLEAR),
        boxAt(COVER.wall, COVER.h, COVER.d, -(COVER.w - COVER.wall) / 2, COVER.h / 2, COVER.d / 2, CLEAR),
        boxAt(COVER.wall, COVER.h, COVER.d, (COVER.w - COVER.wall) / 2, COVER.h / 2, COVER.d / 2, CLEAR)
    ], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, transparent: true, opacity: 0.2, depthWrite: false }));
    lid.castShadow = lid.receiveShadow = false;
    lid.position.set(0, top + 0.5, -P.d / 2 + 0.15);
    lid.rotation.x = -TT_LID_OPEN;
    lid.userData.lid = true;

    deck.add(
        box, cloth, knob, led, halo, platter, swing, lid,
        fuse(solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.2 }))
    );
    var table = fuse(wood, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
    var sleeves = fuse(paper, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
    group.add(table, sleeves, cover, deck);

    group.userData.table = table;
    group.userData.sleeves = sleeves;
    group.userData.cover = cover;
    group.userData.deck = deck;
    group.userData.platter = platter;
    group.userData.record = record;
    group.userData.label = label;
    group.userData.arm = arm;
    group.userData.needle = needle;
    group.userData.knob = knob;
    group.userData.lid = lid;
    group.userData.shine = light || null;
    /** Where a point of the scene is from the dust cover's hinges: { r, angle } = how far from their line (cm), and how high around it (rad: 0 = level, towards the front of the player; up = more). */
    group.userData.hinged = function (point) {
        var p = deck.worldToLocal(point.clone());
        return { r: Math.hypot(p.y - lid.position.y, p.z - lid.position.z), angle: Math.atan2(p.y - lid.position.y, p.z - lid.position.z) };
    };
    /**
     * Where around the hinges a ray passes, `r` cm from their line: the angle (as
     * above) of the nearer of its two points that far from the line, or, if it does
     * not come that near, of its point nearest to the line. Null for a ray along
     * the hinges.
     */
    group.userData.hingeAt = function (ray, r) {
        var inv = new THREE.Matrix4().copy(deck.matrixWorld).invert();
        var o = ray.origin.clone().applyMatrix4(inv), d = ray.direction.clone().transformDirection(inv);
        var oy = o.y - lid.position.y, oz = o.z - lid.position.z;
        var a = d.y * d.y + d.z * d.z;
        if (a < 1e-9) return null;
        var b = oy * d.y + oz * d.z, c = oy * oy + oz * oz - r * r;
        var root = b * b - a * c;
        var t = root > 0 ? (-b - Math.sqrt(root)) / a : -b / a;
        if (root > 0 && t < 0) t = (-b + Math.sqrt(root)) / a; // (from within that distance: the point ahead)
        return Math.atan2(oy + d.y * t, oz + d.z * t);
    };
    /** Puts the dust cover at a share of its way up (0 = shut, 1 = open); tells whether that moved it. */
    group.userData.lift = function (share) {
        var turn = -TT_LID_OPEN * share;
        var moved = lid.rotation.x !== turn;
        lid.rotation.x = turn;
        return moved;
    };
    /** Puts the arm at a share of its travel (see Turntable), lifted or lying; tells whether that moved it. */
    group.userData.pose = function (share, held) {
        var yaw = -angleOf(share);
        var pitch = pitchFor(held || (share > 0 && share < EDGE) ? LEVEL.held : share >= EDGE ? LEVEL.play : LEVEL.rest);
        var moved = swing.rotation.y !== yaw || tip.rotation.x !== pitch;
        swing.rotation.y = yaw;
        tip.rotation.x = pitch;
        return moved;
    };
    /** The share of the arm's travel that an angle is (not kept within 0 and 1). */
    group.userData.share = shareOf;
    group.userData.angle = angleOf;
    /** Which way a point of the scene lies from the arm's pivot: an angle like the arm's own. */
    group.userData.bearing = function (point) {
        var p = deck.worldToLocal(point.clone());
        return Math.atan2(TT_PIVOT.x - p.x, p.z - TT_PIVOT.z);
    };
    /** Where a point of the scene is from the record's middle: { r, angle } = how far (cm), and which way (rad, growing clockwise seen from above, as Turntable's angle does). */
    group.userData.around = function (point) {
        var p = deck.worldToLocal(point.clone());
        return { r: Math.hypot(p.x - TT_SPINDLE.x, p.z - TT_SPINDLE.z), angle: Math.atan2(p.z - TT_SPINDLE.z, p.x - TT_SPINDLE.x) };
    };
    group.userData.pose(0, false);

    group.scale.setScalar(CM);
    group.rotation.y = Math.PI / 2;
    group.position.set(ROOM_X0 + SKIRTING.d, FLOOR_Y, TT_Z);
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
     * three-quarter view of the whole desk), "room" (the room, from its far end), one of
     * the other items up close ("keyboard", "mouse", "tower", "frame", "mug", and of the
     * scenery "outlet" (the one under the desk), "shelf", "poster", "medal", "guitar", "plant", "turntable", "blind", "door",
     * and the pennants on that, "guarani" and "flamengo"),
     * or "custom" once the user moved the camera.
     */
    view: "front",
    MOVE_MS: 800,
    ZOOM_CLEAR: ZOOM_CLEAR,
    ROAM_RADIUS: ROAM_RADIUS,
    /** How far a drawer of the desk comes out, and how many px a press on one may go before it is a pull. */
    DRAWER_TRAVEL: DRAWER_TRAVEL,
    DRAWER_SLACK: DRAWER_SLACK,
    /** How many px the pointer may go between a press and its release for that to be a click (on the blind). */
    TAP_SLACK: TAP_SLACK,
    /** How many px the pointer goes with the blind's wand in the hand to turn its slats all the way. */
    WAND_DRAG: WAND_DRAG,
    /** The room's lights as the page starts, and what of them the window gives (see light()). */
    LIGHT: LIGHT,
    roamCentre: new THREE.Vector3().fromArray(ROAM_CENTRE),
    THREE: THREE,
    camera: null,
    controls: null,
    leds: {},
    buttons: {},
    /** Keycaps of the keyboard, by the key's code ("KeyA", "Enter"...). */
    keys: {},
    /**
     * The models, by name: monitor, tower, desk, frame (the picture frame), keyboard,
     * mouse (with its pad), mug (and its steam), and the scenery around them: room
     * (floor, walls, window), shelf, poster, medal, guitar, plant, turntable (the record
     * player, its table and the records under it), blind (the one in the window), lamp
     * (the one that hangs from the ceiling), door (with the lamp's switch beside it), video
     * (the cord from the monitor to the tower), outlet (with the power cords of both) and
     * pennants (the two that hang on the door).
     */
    parts: {},
    /**
     * Whether the steam over the mug moves. Not with prefers-reduced-motion, where
     * nothing should move by itself, and not without a GPU (isSoftwareRenderer): it
     * takes a frame of the whole scene some 30 times a second.
     */
    steams: !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches),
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
        if (view === "mouse") {
            // the whole pad, from the side of the hand and above
            var set = parts.mouse.userData.set; // (the pad and the mouse, without the cable)
            target = parts.mouse.userData.pad.getWorldPosition(new THREE.Vector3());
            target.y = GROUND_Y + PAD_H;
            return {
                target: target,
                theta: -0.25,
                phi: 0.85,
                radius: Monitor3D.fitDistance(PAD_W * 1.5, PAD_D * 1.35),
                min: Monitor3D.reach(set, target) + CLEAR
            };
        }
        if (view === "tower") {
            // its front, from the monitor's side and from above: high enough to look
            // into the tray of its CD-ROM drive when that is out
            target = new THREE.Vector3(TOWER_X, GROUND_Y + TOWER_H / 2, TOWER_Z - TOWER_D / 2);
            return {
                target: target,
                theta: 0.35,
                phi: 1.15,
                radius: Monitor3D.fitDistance(TOWER_W * 1.6, TOWER_H * 1.3) + TOWER_D / 2,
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
        if (view === "mug") {
            // its mouth, from the side of its print and a little from above: the mug
            // below, the steam going up over it
            target = parts.mug.localToWorld(new THREE.Vector3(0, MUG_H - 0.6, 0));
            return {
                target: target,
                theta: MUG_VIEW.theta,
                phi: MUG_VIEW.phi,
                radius: Monitor3D.fitDistance(MUG_VIEW.w * CM, MUG_VIEW.h * CM),
                min: Monitor3D.reach(parts.mug, target) + CLEAR
            };
        }
        if (view === "room") {
            // from the far end, at eye level: the back wall from the shelves to the window,
            // as in the reference picture. In a narrow window that is outside the room,
            // looking in through the front wall
            target = new THREE.Vector3((ROOM_X0 + ROOM_X1) / 2, FLOOR_Y + 108 * CM, ROOM_Z0 + 70 * CM);
            return {
                target: target,
                theta: 0,
                phi: 1.47,
                radius: Math.min(Monitor3D.fitDistance((ROOM_X1 - ROOM_X0) * 1.08, 250 * CM) - (target.z - ROOM_Z0), MAX_DISTANCE),
                min: MIN_DISTANCE
            };
        }
        if (view === "turntable") {
            // the player, from the room and from above: the record, the arm and, on its
            // front, the knob; the open dust cover behind them
            var player = parts.turntable.userData.deck;
            target = player.localToWorld(new THREE.Vector3(0, TT_PLINTH.feet + TT_PLINTH.h + 8, 0));
            return {
                target: target,
                theta: Math.PI / 2 - 0.22,
                phi: 0.98,
                radius: Monitor3D.fitDistance(72 * CM, 66 * CM),
                min: Monitor3D.reach(player, target) + CLEAR
            };
        }
        if (view === "blind") {
            // the window, from inside the room and from the side its wand and its cord
            // hang at (framed to the window: the blind itself may be pulled up)
            var wl = WINDOW.z1 - WINDOW.z0, wh = WINDOW.y1 - WINDOW.y0;
            target = new THREE.Vector3(ROOM_X1 - BLIND.off, (WINDOW.y0 + WINDOW.y1) / 2, (WINDOW.z0 + WINDOW.z1) / 2);
            return {
                target: target,
                theta: -Math.PI / 2 + 0.3,
                phi: 1.5,
                radius: Monitor3D.fitDistance(wl * 1.2, wh * 1.2) + wl * 0.15,
                min: Monitor3D.reach(parts.blind, target) + CLEAR
            };
        }
        if (view === "door") {
            // the door and the switch beside it, straight on from across the room: from
            // as far as shows them whole, but no further than the back wall, where the
            // camera stands between the medal and the guitar (the room is just deep
            // enough for all of the door's height)
            Monitor3D.scene.updateMatrixWorld();
            var doorBox = new THREE.Box3().setFromObject(parts.door);
            var doorSize = doorBox.getSize(new THREE.Vector3());
            target = doorBox.getCenter(new THREE.Vector3());
            target.z = doorBox.max.z;
            return {
                target: target,
                theta: Math.PI,
                phi: Math.PI / 2,
                radius: Math.min(Monitor3D.fitDistance(doorSize.x * 1.1, doorSize.y * 1.04), target.z - ROOM_Z0 - 22 * CM),
                min: Monitor3D.reach(parts.door, target) + CLEAR
            };
        }
        if (view === "outlet") {
            // under the desk: the outlet, the cords as they come down behind the panel,
            // and the floor before the wall, where a plug may lie
            target = parts.outlet.userData.hang.localToWorld(new THREE.Vector3(-1, -3, 0));
            return {
                target: target,
                theta: 0.1,
                phi: 1.46,
                radius: Monitor3D.fitDistance(76 * CM, 66 * CM),
                min: 14 * CM
            };
        }
        var pennant = parts.pennants.userData.each.filter(function (p) {
            return p.userData.name === view;
        })[0];
        if (pennant) {
            // one of the pennants on the door, from its hook to the end of its fringe
            // (hanging straight, wherever it is swinging), a little from one side
            var span = pennant.userData.size;
            target = pennant.localToWorld(new THREE.Vector3(0, (span.top + span.bottom) / 2, 0));
            return {
                target: target,
                theta: Math.PI - 0.16,
                phi: 1.52,
                radius: Monitor3D.fitDistance(span.w * 1.15 * CM, (span.top - span.bottom) * 1.1 * CM),
                min: Math.hypot(span.w, span.top - span.bottom) / 2 * CM + CLEAR
            };
        }
        if (SCENERY_VIEW[view]) {
            // an item of the scenery: all of it, from its better side
            var from = SCENERY_VIEW[view];
            Monitor3D.scene.updateMatrixWorld();
            var box = new THREE.Box3().setFromObject(parts[view]);
            var extent = box.getSize(new THREE.Vector3());
            target = box.getCenter(new THREE.Vector3());
            // (how wide and how deep the box is, seen from that side)
            var across = Math.abs(Math.cos(from.theta)) * extent.x + Math.abs(Math.sin(from.theta)) * extent.z;
            var deep = Math.abs(Math.sin(from.theta)) * extent.x + Math.abs(Math.cos(from.theta)) * extent.z;
            return {
                target: target,
                theta: from.theta,
                phi: from.phi,
                radius: Monitor3D.fitDistance(across * from.margin, extent.y * from.margin) + deep / 2,
                min: Monitor3D.reach(parts[view], target) + CLEAR
            };
        }
        // three-quarter view, a little from above and from the tower's side, of the
        // monitor between the tower and the picture frame, with the keyboard and the
        // mouse in front of it; as close as still shows them all (the top of the tower
        // may run off the window; the photo, the keyboard and the mouse pad may not)
        return {
            target: new THREE.Vector3(105, -350, BODY_Z + 50),
            theta: -0.4,
            phi: 1.28,
            radius: Monitor3D.fitDistance(2950, 1800),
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
        var hit = Monitor3D.cast(clientX, clientY);
        var ray = Monitor3D.raycaster.ray;
        var depth = hit && hit.point.clone().sub(cam.position).dot(forward);
        // over the background (outside the room, looking past it) or something too far
        // away: the spot of the ray that is as deep as the orbit centre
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

    /** The ray from the camera through a point of the page (Monitor3D.raycaster is left aimed along it). */
    rayAt: function (clientX, clientY) {
        var r = Monitor3D.stage().getBoundingClientRect();
        var point = new THREE.Vector2((clientX - r.left) / r.width * 2 - 1, 1 - (clientY - r.top) / r.height * 2);
        Monitor3D.scene.updateMatrixWorld();
        Monitor3D.camera.updateMatrixWorld();
        Monitor3D.raycaster.setFromCamera(point, Monitor3D.camera);
        return Monitor3D.raycaster.ray;
    },

    /**
     * Casts a ray from the camera through a point of the page: the first of the models
     * it meets (three.js' intersection: object, point, distance), the room's walls and
     * floor included, or undefined. Monitor3D.raycaster.ray is left holding the ray.
     */
    cast: function (clientX, clientY) {
        Monitor3D.rayAt(clientX, clientY);
        Monitor3D.hide();
        var solids = [Monitor3D.screenMesh];
        for (var name in Monitor3D.parts) if (Monitor3D.parts[name].visible) solids.push(Monitor3D.parts[name]);
        return Monitor3D.raycaster.intersectObjects(solids, true)[0];
    },

    /**
     * The door is not there for a camera behind the wall it is in: unlike the wall it
     * has sides, which would stand in the air before the room seen from out there.
     * Nor is what hangs on it.
     */
    hide: function () {
        Monitor3D.parts.door.visible = Monitor3D.parts.pennants.visible = Monitor3D.camera.position.z < ROOM_Z1;
    },

    /**
     * What the scene draws at a point of the page: { part, code } with the name of the
     * model in front there ("monitor", "keyboard", "guitar"... or "room" for its walls
     * and floor) and, on a key of the keyboard, the key's code. Null where there is
     * none: the page's background, seen from outside the room.
     */
    hitAt: function (clientX, clientY) {
        if (!Monitor3D.enabled) return null;
        var hit = Monitor3D.cast(clientX, clientY);
        if (!hit) return null;
        var top = Monitor3D.partOf(hit.object);
        return { part: top === Monitor3D.screenMesh ? "monitor" : top.name, code: hit.object.userData.code || null };
    },

    /** The model that a mesh of the scene belongs to: one of Monitor3D.parts, or the screen. */
    partOf: function (object) {
        while (object.parent && object.parent !== Monitor3D.scene) object = object.parent;
        return object;
    },

    /**
     * Code of the key of the keyboard that is drawn at a point of the page, or null:
     * also where something else of the scene stands in front of it.
     */
    keyAt: function (clientX, clientY) {
        var hit = Monitor3D.hitAt(clientX, clientY);
        return hit ? hit.code : null;
    },

    /**
     * The point of the mouse (the thing itself, not its pad or its cable) that is drawn
     * at a point of the page, or null: also where something else stands in front of it.
     */
    mouseAt: function (clientX, clientY) {
        var hit = Monitor3D.enabled && Monitor3D.cast(clientX, clientY);
        return hit && hit.object.userData.mouse ? hit.point : null;
    },

    /**
     * What of the record player's controls is drawn at a point of the page: { control,
     * point } with "knob" (it switches the player on and off), "arm" (it is dragged to
     * the record and back) or "record" (it is turned by hand) and the point of it there,
     * or null: also where something else stands in front of it.
     */
    turntableAt: function (clientX, clientY) {
        var hit = Monitor3D.enabled && Monitor3D.cast(clientX, clientY);
        return hit && hit.object.userData.control ? { control: hit.object.userData.control, point: hit.point } : null;
    },

    /**
     * Whether what is drawn at a point of the page is the tower's CD-ROM drive: its
     * button, or its tray with what is in it (a press there sends the tray out or in).
     * Not where something else stands in front of it.
     */
    driveAt: function (clientX, clientY) {
        var hit = Monitor3D.enabled && Monitor3D.cast(clientX, clientY);
        return !!hit && hit.object.userData.drive === true;
    },

    /**
     * Which of the pennants on the door is drawn at a point of the page (0 = the upper
     * one, 1 = the lower one; its cord, its fringe and its tassels included), or null:
     * also where something else stands in front of it.
     */
    pennantAt: function (clientX, clientY) {
        var hit = Monitor3D.enabled && Monitor3D.cast(clientX, clientY);
        return hit && hit.object.userData.pennant !== undefined ? hit.object.userData.pennant : null;
    },

    /** Whether what is drawn at a point of the page is the switch of the ceiling lamp (not where something stands in front of it). */
    switchAt: function (clientX, clientY) {
        var hit = Monitor3D.enabled && Monitor3D.cast(clientX, clientY);
        return !!hit && hit.object.userData.switch === true;
    },

    /**
     * What a click on what cast() has just met works, if that is something of the
     * blind: "pull" (its cord, its bottom rail, the slats gathered on that) or "turn"
     * (its wand, a slat that hangs). Null for anything else.
     */
    tapOf: function (hit) {
        return hit.object.userData.blind || null;
    },

    /** The same, of what is drawn at a point of the page (null also where something stands in front). */
    tapAt: function (clientX, clientY) {
        var hit = Monitor3D.enabled && Monitor3D.cast(clientX, clientY);
        return hit ? Monitor3D.tapOf(hit) : null;
    },

    /** A click on one of those: the blind goes up or down, or its slats turn. */
    tap: function (what) {
        if (what === "pull") window.Blind.pull();
        else if (what === "turn") window.Blind.turn();
    },

    /** The view in which they are at hand: from as near as that, a double click on one is two clicks and no more. */
    TAP_VIEW: { pull: "blind", turn: "blind" },

    /** The point of the record player's dust cover that is drawn at a point of the page, or null: also where something stands in front of it. */
    lidAt: function (clientX, clientY) {
        var hit = Monitor3D.enabled && Monitor3D.cast(clientX, clientY);
        return hit && hit.object.userData.lid ? hit.point : null;
    },

    /** The dust cover of the model follows Lid (index.js): as far up as that says. It casts no shadow. */
    syncLid: function () {
        Monitor3D.parts.turntable.userData.lift(window.Lid.place());
        Monitor3D.requestRender();
    },

    /** The dust cover swings on for as long as the last frame took (Lid keeps where it is). */
    hinge: function (now) {
        var ms = Monitor3D.hingedAt ? Math.min(now - Monitor3D.hingedAt, 100) : 0;
        Monitor3D.hingedAt = now;
        window.Lid.pass(ms);
    },

    /**
     * The blind of the model follows Blind (index.js): how far down it is and how its
     * slats are turned; and so do the sunlight on the wall and on the floor, and how
     * light the room is. It casts no shadow.
     */
    syncBlind: function () {
        var B = window.Blind, blind = Monitor3D.parts.blind.userData;
        blind.set(B.lowered(), B.turned());
        var sun = Monitor3D.parts.room.userData.sun.uniforms;
        sun.uRail.value = blind.cover.rail;
        sun.uStack.value = blind.cover.stack;
        sun.uGap.value = BLIND.gap * (1 - B.turned());
        Monitor3D.syncLight();
    },

    /** The blind gets on for as long as the last frame took (Blind keeps where it is). */
    haul: function (now) {
        var ms = Monitor3D.hauledAt ? Math.min(now - Monitor3D.hauledAt, 100) : 0;
        Monitor3D.hauledAt = now;
        window.Blind.pass(ms);
    },

    /** The ceiling lamp and its switch follow Lamp (index.js); and so does how light the room is. */
    syncLamp: function () {
        Monitor3D.parts.lamp.userData.lit(window.Lamp.isOn);
        Monitor3D.parts.door.userData.flip(window.Lamp.isOn);
        Monitor3D.syncLight();
    },

    /**
     * How light the room is: 1 as the page starts, with the ceiling lamp on and the
     * blind down, its slats open. What the window gives goes by how much daylight the
     * blind lets in (Blind.light()), up to LIGHT.day with the blind out of the way;
     * the lamp gives the rest of that 1. So 0 = the lamp off and the blind shut.
     */
    light: function () {
        var B = window.Blind;
        return (window.Lamp.isOn ? 1 - LIGHT.day * B.GAPS : 0) + LIGHT.day * B.light();
    },

    /**
     * The room is as light as light() says: its two lights, the reflections in
     * whatever shines (in their place a faint light comes up as it gets dark, by
     * which shapes can still be made out), and what is drawn
     * without them but would not be seen without light either: the glare on the
     * screen's glass, the steam over the mug and the shine on the record. The poster's
     * lamp, the lamp and the strips on the shelves and every LED stay as they are, and
     * the lamp's switch begins to glow.
     * The shadows stay too: the light comes from where it came.
     */
    syncLight: function () {
        var level = Monitor3D.light(), shine = Math.min(level, 1), parts = Monitor3D.parts;
        Monitor3D.level = level;
        Monitor3D.lights.key.intensity = LIGHT.key * level;
        Monitor3D.lights.fill.intensity = LIGHT.fill * level;
        Monitor3D.scene.environmentIntensity = LIGHT.around * level;
        Monitor3D.lights.dusk.intensity = LIGHT.dark * (1 - shine);
        Monitor3D.screenMesh.material.uniforms.uRoom.value = shine;
        parts.mug.userData.steam.material.uniforms.uColor.value.setHex(STEAM_COLOR).multiplyScalar(0.08 + 0.92 * shine);
        if (parts.turntable.userData.shine) parts.turntable.userData.shine.material.opacity = shine;
        parts.door.userData.glow(Math.pow(1 - shine, 3)); // (and the lamp's switch glows in the dark: hardly at all before it is nearly dark)
        Monitor3D.requestRender();
    },

    /** The drive of the model follows Drive (index.js): how far out its tray is, and its light. */
    syncDrive: function () {
        var D = window.Drive;
        var moved = Monitor3D.parts.tower.userData.slide(D.place()); // (the tray casts a shadow; the light does not)
        Monitor3D.setLed(Monitor3D.leds.drive, D.lit() ? LED_AMBER : null);
        Monitor3D.requestRender(moved);
    },

    /** The drive's tray gets on for as long as the last frame took (Drive keeps where it is). */
    glide: function (now) {
        var ms = Monitor3D.glidAt ? now - Monitor3D.glidAt : 0;
        Monitor3D.glidAt = now;
        window.Drive.pass(ms);
    },

    /**
     * The string of the guitar that a click at a point of the page plucks: 0 (the 6th,
     * the lowest) to 5 (the 1st). It is the one nearest to what is drawn there, between
     * the saddle and the nut and no further from the string than half way to the next
     * (a string is too thin to ask for more). Null elsewhere, also where something
     * stands in front of the guitar.
     */
    stringAt: function (clientX, clientY) {
        var hit = Monitor3D.enabled && Monitor3D.cast(clientX, clientY);
        return hit ? Monitor3D.stringOf(hit) : null;
    },

    /** The same, of what cast() has just met (the raycaster still holds that ray). */
    stringOf: function (hit) {
        var guitar = Monitor3D.parts.guitar;
        if (Monitor3D.partOf(hit.object) !== guitar) return null;
        var at = guitar.userData.cross(Monitor3D.raycaster.ray);
        var string = at && at.along >= 0 && at.along <= 1 ? Math.floor(at.across + 0.5) : -1;
        return string >= 0 && string < guitar.userData.strings.length ? string : null;
    },

    /** The guitar's strings follow Guitar (index.js): each is bowed as far as it has swung. */
    syncStrings: function () {
        var strings = Monitor3D.parts.guitar.userData.strings;
        for (var i = 0; i < strings.length; i++) strings[i].userData.bend(GUITAR_SWING * window.Guitar.sway(i));
        Monitor3D.requestRender(); // (they cast no shadow)
    },

    /** The strings that were plucked swing for as long as the last frame took (Guitar keeps how wide, and stops them). */
    ring: function (now) {
        var ms = Monitor3D.rangAt ? now - Monitor3D.rangAt : 0;
        Monitor3D.rangAt = now;
        window.Guitar.pass(ms);
    },

    /** The drawer of the desk (0 = the upper one, 1 = the lower one) that what cast() has just met is of, or null. */
    drawerOf: function (hit) {
        var drawer = hit.object.userData.drawer;
        return typeof drawer === "number" ? drawer : null;
    },

    /**
     * The drawer of the desk that is drawn at a point of the page (its front, its
     * handle, its tray or anything in it): 0 = the upper one, 1 = the lower one.
     * Null elsewhere, also where something stands in front of it.
     */
    drawerAt: function (clientX, clientY) {
        var hit = Monitor3D.enabled && Monitor3D.cast(clientX, clientY);
        return hit ? Monitor3D.drawerOf(hit) : null;
    },

    /** The desk's drawers follow Drawers (index.js): each is as far out as that says. */
    syncDrawers: function () {
        var drawers = Monitor3D.parts.desk.userData.drawers, moved = false;
        for (var i = 0; i < drawers.length; i++) {
            var z = DRAWER_TRAVEL * window.Drawers.open[i];
            if (drawers[i].position.z === z) continue;
            drawers[i].position.z = z;
            moved = true;
        }
        Monitor3D.requestRender(moved);
    },

    /** The drawers that slide by themselves roll on for as long as the last frame took (Drawers keeps where they are). */
    roll: function (now) {
        var ms = Monitor3D.rolledAt ? Math.min(now - Monitor3D.rolledAt, 100) : 0;
        Monitor3D.rolledAt = now;
        window.Drawers.pass(ms);
    },

    /** What lies in the drawers follows Stuff (index.js): where each thing is, how it lies, what is written on it; and the pen in the hand. */
    syncStuff: function () {
        var S = window.Stuff, things = Monitor3D.parts.desk.userData.things;
        var tilt = new THREE.Quaternion(), up = new THREE.Vector3();
        things.forEach(function (thing, i) {
            var at = S.at[i], T = S.THINGS[i], inHand = S.pen === i;
            thing.traverse(function (o) { // (a pen that writes is not in the way of what it writes on)
                if (!o.isMesh || o === thing.userData.sheet) return;
                if (inHand) o.raycast = Monitor3D.noRay;
                else if (o.raycast === Monitor3D.noRay) delete o.raycast;
            });
            thing.userData.write(S.marks[i]);
            if (inHand) {
                // as a right hand holds it: its tip where the pointer is, leaning back to the right
                var lean = new THREE.Vector3(-0.42, -0.78, -0.46).normalize();
                thing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), lean);
                thing.position.set(0, -T.h / 2, -T.d / 2).applyQuaternion(thing.quaternion);
                thing.position.x += S.tip.x;
                thing.position.y += S.tip.y + (S.pressed ? 1 : 14);
                thing.position.z += S.tip.z;
                return;
            }
            thing.position.set(at.x, at.y, at.z);
            thing.quaternion.setFromAxisAngle(UP, at.yaw);
            thing.quaternion.multiply(tilt.setFromUnitVectors(UP, up.set(-at.gx, 1, -at.gz).normalize()));
        });
        Monitor3D.requestRender(true);
    },

    noRay: function () {},

    /** What was let go in a drawer comes down for as long as the last frame took (Stuff keeps where it all is). */
    drift: function (now) {
        var ms = Monitor3D.driftedAt ? Math.min(now - Monitor3D.driftedAt, 100) : 0;
        Monitor3D.driftedAt = now;
        window.Stuff.pass(ms);
    },

    /**
     * Where the tip of the pen in the hand is with the pointer at a point of the page:
     * { thing, x, z, spot }: the thing in its drawer that is drawn there (-1: none) and
     * the place on that (its own x and z), and `spot`, the place in the tray. `inside` says
     * whether the pointer is over the tray at all; if it is not, `spot` is as near as it gets.
     */
    penAt: function (clientX, clientY) {
        var S = window.Stuff, drawer = S.THINGS[S.pen].drawer;
        var tray = Monitor3D.parts.desk.userData.drawers[drawer].userData.tray;
        var hit = Monitor3D.cast(clientX, clientY);
        var data = hit ? hit.object.userData : {};
        var mine = data.drawer === drawer && (data.thing !== undefined || hit.object === tray.parent.userData.inside);
        var own = { thing: -1, x: 0, z: 0, spot: null, inside: false };
        if (mine) {
            own.spot = tray.worldToLocal(hit.point.clone());
            own.inside = data.thing !== undefined || own.spot.y < 1;
            if (data.thing !== undefined) {
                var place = Monitor3D.parts.desk.userData.things[data.thing].worldToLocal(hit.point.clone());
                // (on its upper side: ink does not go on its edges)
                if (place.y > S.THINGS[data.thing].h - 2) {
                    own.thing = data.thing;
                    own.x = place.x;
                    own.z = place.z;
                }
            }
            return own;
        }
        var ray = Monitor3D.raycaster.ray, level = tray.getWorldPosition(new THREE.Vector3()).y;
        var t = Math.abs(ray.direction.y) > 1e-4 ? (level - ray.origin.y) / ray.direction.y : -1;
        if (t > 0) own.spot = tray.worldToLocal(ray.at(t, new THREE.Vector3()));
        return own;
    },

    /** The power cords and their plugs follow Plugs (index.js). */
    syncPlugs: function () {
        var outlet = Monitor3D.parts.outlet.userData;
        for (var i = 0; i < 2; i++) outlet.follow(i);
        Monitor3D.requestRender(true);
    },

    /** A plug that was let go falls, or goes in, for as long as the last frame took (Plugs keeps where they are). */
    tug: function (now) {
        var ms = Monitor3D.tuggedAt ? Math.min(now - Monitor3D.tuggedAt, 50) : 0;
        Monitor3D.tuggedAt = now;
        window.Plugs.pass(ms);
    },

    /** Which plug is drawn at a point of the page: 0 = the computer's, 1 = the monitor's. Null elsewhere, also where something stands in front of it. */
    plugAt: function (clientX, clientY) {
        var hit = Monitor3D.enabled && Monitor3D.cast(clientX, clientY);
        return hit && hit.object.userData.plug !== undefined ? hit.object.userData.plug : null;
    },

    /** The medal of the model follows Medal (index.js): it hangs as far aside as that says. */
    syncMedal: function () {
        Monitor3D.parts.medal.userData.hang.rotation.z = window.Medal.angle;
        Monitor3D.requestRender(true);
    },

    /** The pennants of the model follow Pennants (index.js). They cast no shadow: the one behind each is painted. */
    syncPennants: function () {
        Monitor3D.parts.pennants.userData.each.forEach(function (pennant, i) {
            pennant.userData.hang.rotation.z = window.Pennants.angle[i];
        });
        Monitor3D.requestRender();
    },

    /**
     * Which way a thing that hangs from a peg would hang if the spot it is held by were
     * where a ray meets the plane it swings in (rad: 0 = straight down, more = to the
     * right, seen from in front of it), or null if the ray does not get there. `part` =
     * its group, whose origin is the peg and whose z points away from the wall; `z` =
     * how far out, in the group's own units, that plane is.
     */
    hangAt: function (part, ray, z) {
        part.updateWorldMatrix(true, false);
        var own = ray.clone().applyMatrix4(part.matrixWorld.clone().invert());
        var t = Math.abs(own.direction.z) > 1e-4 ? (z - own.origin.z) / own.direction.z : -1;
        if (!(t > 0)) return null;
        return Math.atan2(own.origin.x + own.direction.x * t, -(own.origin.y + own.direction.y * t));
    },

    /** The pennants swing for as long as the last frame took (Pennants keeps where they are). */
    sway: function (now) {
        var ms = Monitor3D.swayedAt ? Math.min(now - Monitor3D.swayedAt, 100) : 0;
        Monitor3D.swayedAt = now;
        window.Pennants.pass(ms);
    },

    /** The medal swings for as long as the last frame took (Medal keeps where it is, and knocks). */
    dangle: function (now) {
        var ms = Monitor3D.dangledAt ? Math.min(now - Monitor3D.dangledAt, 100) : 0;
        Monitor3D.dangledAt = now;
        window.Medal.pass(ms);
    },

    /**
     * The pointer went over what cast() met there, by (dx, dy) px of the page since
     * its last move: if that is a leaf, it is pushed the way the pointer went (as the
     * camera sees it), the harder the faster. Returns whether it was.
     */
    brush: function (hit, dx, dy) {
        var sway = hit && hit.face && hit.object.userData.sway;
        var far = Math.sqrt(dx * dx + dy * dy);
        if (!sway || !far) return false;
        var m = Monitor3D.camera.matrixWorld.elements;
        var dir = new THREE.Vector3(m[0] * dx - m[4] * dy, m[1] * dx - m[5] * dy, m[2] * dx - m[6] * dy);
        dir.transformDirection(new THREE.Matrix4().copy(hit.object.matrixWorld).invert());
        if (!sway.push(hit.face.a, dir, Math.min(1, Math.max(LEAF_LEAST, far / LEAF_STROKE)))) return false;
        Monitor3D.requestRender();
        return true;
    },

    /** The leaves that were touched swing for as long as the last frame took, until they are still again. */
    rustle: function (now) {
        var ms = Monitor3D.rustledAt ? Math.min(now - Monitor3D.rustledAt, 100) : 0;
        Monitor3D.rustledAt = now;
        Monitor3D.foliage.forEach(function (mesh) {
            var sway = mesh.userData.sway;
            if (!sway.moving()) return;
            sway.step(ms);
            Monitor3D.requestRender(); // (their shadow stays as it is)
        });
    },

    /** Every leaf back where it grew, at once. */
    calm: function () {
        Monitor3D.foliage.forEach(function (mesh) {
            mesh.userData.sway.calm();
        });
        Monitor3D.requestRender();
    },

    /** The record player of the model follows Turntable (index.js): arm, record, knob and light. */
    syncTurntable: function () {
        var T = window.Turntable, u = Monitor3D.parts.turntable.userData;
        var moved = u.pose(T.arm, T.held); // (the arm casts a shadow; the turning record's stays as it is)
        u.platter.rotation.y = -T.angle;
        u.knob.rotation.z = T.isOn ? TT_KNOB.on : TT_KNOB.off;
        Monitor3D.setLed(Monitor3D.leds.turntable, T.isOn ? LED_GREEN : null);
        Monitor3D.requestRender(moved);
    },

    /** Whether something of the scene is in the camera's field of view (it may still be behind something else). */
    sees: function (object) {
        var camera = Monitor3D.camera;
        camera.updateMatrixWorld();
        object.updateWorldMatrix(true, false);
        Monitor3D.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        return Monitor3D.frustum.intersectsObject(object);
    },

    /**
     * The steam over the mug goes on to where it is at `now` (ms), and asks for a
     * frame: some 30 times a second at most, only while it is in the window, and not
     * at all where nothing should move by itself (steams).
     */
    waft: function (now) {
        var steam = Monitor3D.parts.mug.userData.steam;
        if (!Monitor3D.steams || Math.abs(now - Monitor3D.waftedAt) < STEAM_MS || !Monitor3D.sees(steam)) return;
        Monitor3D.waftedAt = now;
        steam.userData.at(now / 1000);
        Monitor3D.requestRender();
    },

    /** The record turns for as long as the last frame took (Turntable keeps how far, and how fast). */
    spin: function (now) {
        var ms = Monitor3D.spunAt ? now - Monitor3D.spunAt : 0;
        Monitor3D.spunAt = now;
        window.Turntable.turn(ms);
    },

    /**
     * Takes the mouse to a place of the desk (x, z of its centre), as far as its pad
     * lets it go: Mouse (index.js) keeps where it is, and moves the arrow on the screen.
     */
    moveMouse: function (x, z) {
        window.Mouse.moveTo((x - PAD_X) / MOUSE_TRAVEL.x + 0.5, (z - PAD_Z) / MOUSE_TRAVEL.z + 0.5);
    },

    /** The mouse of the model follows Mouse (index.js). */
    syncMouse: function () {
        Monitor3D.parts.mouse.userData.lay(window.Mouse.x, window.Mouse.y);
        Monitor3D.requestRender(true);
    },

    /** The keys and lock LEDs of the keyboard follow Keyboard (index.js). */
    syncKeys: function () {
        var K = window.Keyboard;
        var moved = false; // (a LED alone changes no shadow)
        for (var code in Monitor3D.keys) {
            var key = Monitor3D.keys[code];
            var z = K.isDown(code) ? -KB_TRAVEL : 0;
            if (key.position.z !== z) moved = true;
            key.position.z = z;
        }
        for (var lock in K.locks) {
            Monitor3D.setLed(Monitor3D.leds[lock], K.led(lock) ? LED_GREEN : null);
        }
        Monitor3D.requestRender(moved);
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
        webgl.shadowMap.autoUpdate = false; // see requestRender
        webgl.shadowMap.needsUpdate = true;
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
        key.target.position.set(300, -900, BODY_Z - 100);
        key.position.copy(key.target.position).add(new THREE.Vector3(700, 1900, 1200).setLength(9000));
        key.castShadow = true;
        key.shadow.mapSize.set(4096, 4096);
        // Its shadows have to reach whatever stands on the desk, against the back wall
        // or on the floor before it, from one side wall to the other, and the record
        // player by the left wall: the shadow camera's box is fitted around that part
        // of the room, as the light sees it
        var lit = new THREE.Box3(
            new THREE.Vector3(ROOM_X0, FLOOR_Y, ROOM_Z0),
            new THREE.Vector3(ROOM_X1, FLOOR_Y + 200 * CM, Math.max(DESK_Z1 + 20 * CM, TT_Z + (TT_TABLE.w / 2 + 12) * CM))
        );
        var back = key.position.clone().sub(key.target.position).normalize();
        var side = new THREE.Vector3().crossVectors(UP, back).normalize();
        var up = new THREE.Vector3().crossVectors(back, side);
        var seen = new THREE.Box3();
        [lit.min.x, lit.max.x].forEach(function (x) {
            [lit.min.y, lit.max.y].forEach(function (y) {
                [lit.min.z, lit.max.z].forEach(function (z) {
                    var p = new THREE.Vector3(x, y, z).sub(key.position);
                    seen.expandByPoint(new THREE.Vector3(p.dot(side), p.dot(up), -p.dot(back)));
                });
            });
        });
        key.shadow.camera.left = seen.min.x;
        key.shadow.camera.right = seen.max.x;
        key.shadow.camera.bottom = seen.min.y;
        key.shadow.camera.top = seen.max.y;
        key.shadow.camera.near = Math.max(seen.min.z - 200, 100);
        key.shadow.camera.far = seen.max.z + 200;
        key.shadow.bias = -0.0006;
        key.shadow.normalBias = 4;
        key.shadow.radius = 9;
        key.shadow.blurSamples = 16;
        var fill = new THREE.DirectionalLight(0xc8d8ff, 0.5);
        fill.position.set(-900, 300, 700);
        var dusk = new THREE.HemisphereLight(0x8a96bd, 0x1d1a19, 0); // what is left in the dark
        scene.add(key, key.target, fill, dusk);
        Monitor3D.lights = { key: key, fill: fill, dusk: dusk }; // (how bright they are: see syncLight)

        var parts = Monitor3D.parts;
        parts.monitor = buildMonitor(Monitor3D.leds, Monitor3D.buttons);
        parts.monitor.name = "monitor";
        parts.tower = buildTower(Monitor3D.leds, Monitor3D.buttons);
        parts.desk = buildDesk();
        parts.frame = buildFrame();
        parts.keyboard = buildKeyboard(Monitor3D.leds, Monitor3D.keys);
        parts.mouse = buildMouse();
        parts.mug = buildMug();
        parts.video = buildVideoCord();
        parts.outlet = buildOutlet();
        Monitor3D.raycaster = new THREE.Raycaster();
        Monitor3D.frustum = new THREE.Frustum();
        window.Keyboard.onChange = Monitor3D.syncKeys;
        window.Mouse.onChange = Monitor3D.syncMouse;
        ScreenTexture.init();
        Monitor3D.screenMesh = buildScreen();
        Monitor3D.screenMesh.material.uniforms.uMap.value = ScreenTexture.texture;
        parts.room = buildRoom();
        parts.shelf = buildShelf();
        parts.poster = buildPoster();
        parts.medal = buildMedal();
        parts.guitar = buildGuitar();
        parts.plant = buildPlant();
        parts.turntable = buildTurntable(Monitor3D.leds);
        parts.blind = buildBlind();
        parts.lamp = buildLamp();
        parts.door = buildDoor();
        parts.pennants = buildPennants();
        window.Lid.onChange = Monitor3D.syncLid;
        window.Blind.onChange = Monitor3D.syncBlind;
        window.Lamp.onChange = Monitor3D.syncLamp;
        window.Turntable.onChange = Monitor3D.syncTurntable;
        window.Guitar.onChange = Monitor3D.syncStrings;
        window.Medal.onChange = Monitor3D.syncMedal;
        window.Pennants.onChange = Monitor3D.syncPennants;
        window.Drive.onChange = Monitor3D.syncDrive;
        window.Drawers.onChange = Monitor3D.syncDrawers;
        window.Stuff.onChange = Monitor3D.syncStuff;
        window.Plugs.onChange = Monitor3D.syncPlugs;
        Monitor3D.foliage = [parts.shelf.userData.leaves, parts.plant.userData.leaves];
        scene.add(Monitor3D.screenMesh);
        for (var name in parts) scene.add(parts[name]);

        var gl = webgl.getContext();
        var info = gl.getExtension("WEBGL_debug_renderer_info");
        Monitor3D.gpu = info ? gl.getParameter(info.UNMASKED_VENDOR_WEBGL) + " " + gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "";
        Monitor3D.brokenPerspective = Monitor3D.hasBrokenPerspective(Monitor3D.gpu);
        if (Monitor3D.isSoftwareRenderer(Monitor3D.gpu)) Monitor3D.steams = false;

        var camera = new THREE.PerspectiveCamera(FOV, 1, 20, 40000);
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
        controls.maxDistance = MAX_DISTANCE;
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
        // The mouse has no DOM either. It is held where WebGL draws it and goes with the
        // pointer, over the desk: the spot it was taken by stays under the pointer, as
        // far as the pad lets the mouse go
        var grip = null; // pointer id, the height of that spot and where the mouse's centre is from it
        // The record player's arm is held the same way, and swings around its pivot by
        // as much as the pointer goes around it, at the height it was taken at
        var swing = null; // pointer id, that height, and the arm's angle less the pointer's bearing from the pivot
        var player = function () {
            return Monitor3D.parts.turntable.userData;
        };
        // The record is held too, by the spot it was taken by, and goes round with the
        // pointer, either way
        var scratch = null; // pointer id, the height of that spot, and which way from the record's middle the pointer was (null: too near to it to have a hold)
        /** Which way from the record's middle a point is, or null where a hand has no hold of it. */
        var hold = function (point) {
            var around = player().around(point);
            return around.r < TT_HOLD ? null : around.angle;
        };
        /** Where the pointer's ray meets the level at a height, or null: over the horizon no place of it is pointed at. */
        var onLevel = function (e, y) {
            var ray = Monitor3D.rayAt(e.clientX, e.clientY);
            var t = Math.abs(ray.direction.y) > 1e-4 ? (y - ray.origin.y) / ray.direction.y : -1;
            return t > 0 ? ray.at(t, new THREE.Vector3()) : null;
        };
        // The guitar's strings: a press on one plucks it, and so does the pointer going over
        // one with its button down, wherever on the guitar it was pressed (a strum). Where
        // the pointer is across the strings is kept from one move to the next: every string
        // between the two places was gone over
        // The medal on the wall is held the same way as the arm: it turns around its peg
        // by as much as the pointer goes around it, along the wall. So are the pennants
        // on the door, around their hooks
        // pointer id, what it is (its `part`, whose origin is the peg, and its state in
        // index.js: `toy`), how far off the wall it was taken, and its angle less the
        // pointer's bearing from the peg
        var hung = null;
        /** A press on something that hangs: it is in the hand, by the spot that was hit. */
        var grab = function (e, hit, part, angle, toy) {
            var z = part.worldToLocal(hit.point.clone()).z;
            hung = { id: e.pointerId, part: part, toy: toy, z: z, lead: angle - Monitor3D.hangAt(part, Monitor3D.raycaster.ray, z) };
            take(e, toy === window.Medal ? "is-holding-medal" : "is-holding-pennant");
        };
        var strum = null; // pointer id, and how far across the strings the pointer is (see cross() of the guitar), null off their length
        // A drawer of the desk: a click on it opens or shuts it. With the button held
        // down and the pointer moved, it is pulled instead: it then goes with the
        // pointer, in and out, at the height it was taken at
        // pointer id, which drawer, that height, where the button went down, whether the
        // pointer has `moved` since (no click then) and, once the drawer is being pulled
        // (`taken`), how far out it is less how near the pointer's spot is
        var pull = null;
        var plugPress = null; // where the last press of a button was, if that was on a plug
        var drawerPress = null; // where the last press of a button was, if that was on a drawer
        // The record player's dust cover is held like its arm: it turns on its hinges by
        // as much as the pointer goes around them, at the distance from them it was
        // taken at, and is let go wherever (it then falls shut, or back open)
        var flap = null; // pointer id, that distance, and how far up the lid is (rad) less how high around the hinges the pointer is
        // The window's blind (its slats and its bottom rail: the cord and the wand are
        // held, see `hand`) takes a click, and leaves a drag that starts on it to the
        // camera: the press is only kept, and its release, if the pointer has not gone
        // anywhere, is the click
        var tap = null; // pointer id, where the button went down, and what a click there works (see tapOf)
        // The blind's cord and its wand are the camera's no more than a drawer is: a
        // press and a release in place is the click (the blind goes all the way), and with
        // the pointer moved they are in the hand. The cord's tassel then goes up and down
        // with the pointer, and the blind the other way; the wand turns the slats by as
        // much as the pointer goes sideways (to the right: open, more light)
        // pointer id, which ("cord" / "wand"), where the button went down, whether the
        // pointer has `moved` since and, once it is in the hand (`taken`), for the cord
        // how far over the pointer its tassel is, for the wand where the pointer was then
        // and how far shut the slats were
        var hand = null;
        // What lies in a drawer is taken and pushed about the way the mouse is: the spot it
        // was taken by goes with the pointer, at the height it was taken at. A pen on which
        // the button is only pressed and let go is taken up to write with (Stuff.pen): it then
        // follows the pointer with no button down, writes with it down, and is laid down by
        // a click on anything that is no paper
        var carry = null; // pointer id, the thing's number, the drawer's tray, that height, where the button went down, whether it is `taken` since
        var writing = null; // pointer id, where the button went down, whether the pointer `moved` and whether any `ink` came out
        // A plug of the power cords: a click pulls it out or puts it in, and with the pointer
        // moved it is in the hand, in front of the wall
        var cord = null; // pointer id, which plug, how far from the wall the spot is, where the button went down, whether it is `taken`, and where the plug was from the pointer's spot
        /** Where the pointer's ray meets a plane along the back wall, in centimetres from the middle of the outlet, or null. */
        var onWall = function (e, z) {
            var ray = Monitor3D.rayAt(e.clientX, e.clientY);
            var t = Math.abs(ray.direction.z) > 1e-4 ? (z - ray.origin.z) / ray.direction.z : -1;
            return t > 0 ? Monitor3D.parts.outlet.userData.hang.worldToLocal(ray.at(t, new THREE.Vector3())) : null;
        };
        /** The pen in the hand goes to where the pointer is, and writes there if it is pressed down. */
        var penTo = function (e) {
            var at = Monitor3D.penAt(e.clientX, e.clientY);
            if (at.spot) window.Stuff.aim(at.spot.x, at.spot.y, at.spot.z);
            if (window.Stuff.draw(at.thing, at.x, at.z) && writing) writing.ink = true;
            return at;
        };
        var inHands = function () {
            return grip || swing || strum || hung || pull || hand || flap || scratch || carry || writing || cord;
        };
        var across = function (ray) {
            var at = Monitor3D.parts.guitar.userData.cross(ray);
            // (a ray that only grazes their plane meets it far away: that is beside them all)
            return at && at.along >= 0 && at.along <= 1 ? Math.min(Math.max(at.across, -1), window.Guitar.STRINGS.length) : null;
        };
        var strumTo = function (e) {
            var from = strum.at, to = across(Monitor3D.rayAt(e.clientX, e.clientY));
            strum.at = to;
            if (from === null || to === null) return;
            var step = to > from ? 1 : -1, crossed = 0;
            for (var i = step > 0 ? Math.floor(from) + 1 : Math.ceil(from) - 1; step > 0 ? i <= to : i >= to; i += step) {
                window.Guitar.pluck(i, STRUM_GAP * crossed++); // (it knows which strings there are)
            }
        };
        var slide = function (e) {
            if (writing && e.pointerId === writing.id) {
                if (!e.buttons) return drop(e);
                if (Math.abs(e.clientX - writing.x) + Math.abs(e.clientY - writing.y) >= TAP_SLACK) writing.moved = true;
                // (also the places it was at since the last event, or a fast hand would write in
                // corners: those some px apart, as each of them takes a ray through the scene)
                (e.getCoalescedEvents ? e.getCoalescedEvents() : []).forEach(function (on) {
                    if (Math.abs(on.clientX - writing.at.x) + Math.abs(on.clientY - writing.at.y) < 4) return;
                    writing.at = { x: on.clientX, y: on.clientY };
                    penTo(on);
                });
                writing.at = { x: e.clientX, y: e.clientY };
                penTo(e);
                return;
            }
            if (window.Stuff.pen >= 0 && !e.buttons) return void penTo(e);
            if (carry && e.pointerId === carry.id) {
                if (!e.buttons) return drop(e);
                if (!carry.taken && Math.abs(e.clientX - carry.x) + Math.abs(e.clientY - carry.y) < DRAWER_SLACK) return;
                var place = onLevel(e, carry.level);
                if (!place) return;
                if (!carry.taken) {
                    carry.taken = true;
                    window.Stuff.take(carry.thing, carry.at.x, carry.at.z);
                }
                carry.tray.worldToLocal(place);
                window.Stuff.moveTo(place.x, place.z);
                return;
            }
            if (cord && e.pointerId === cord.id) {
                if (!e.buttons) return drop(e);
                if (!cord.taken && Math.abs(e.clientX - cord.x) + Math.abs(e.clientY - cord.y) < TAP_SLACK) return;
                var there = onWall(e, cord.z);
                if (!there) return;
                if (!cord.taken) {
                    cord.taken = true;
                    window.Plugs.take(cord.plug);
                }
                window.Plugs.moveTo(there.x + cord.dx, there.y + cord.dy);
                return;
            }
            if (flap && e.pointerId === flap.id) {
                if (!e.buttons) return drop(e);
                var around = player().hingeAt(Monitor3D.rayAt(e.clientX, e.clientY), flap.r);
                if (around !== null) window.Lid.moveTo((flap.lead + around) / TT_LID_OPEN);
                return;
            }
            if (hand && e.pointerId === hand.id) {
                if (!e.buttons) return drop(e);
                if (!hand.moved && Math.abs(e.clientX - hand.x) + Math.abs(e.clientY - hand.y) < TAP_SLACK) return;
                hand.moved = true;
                var blind = Monitor3D.parts.blind.userData;
                var high = hand.what === "cord" ? blind.cordAt(Monitor3D.rayAt(e.clientX, e.clientY)) : 0;
                if (high === null) return;
                if (!hand.taken) { // (taken as it is by now: it may have been on its way)
                    hand.taken = true;
                    hand.lead = hand.what === "cord" ? blind.tassel.position.y - high : window.Blind.turned();
                    hand.from = e.clientX;
                    window.Blind.take(hand.what);
                }
                window.Blind.moveTo(hand.what === "cord" ? blind.loweredAt(high + hand.lead) : hand.lead - (e.clientX - hand.from) / WAND_DRAG);
                return;
            }
            if (pull && e.pointerId === pull.id) {
                if (!e.buttons) return drop(e);
                if (!pull.moved && Math.abs(e.clientX - pull.x) + Math.abs(e.clientY - pull.y) < DRAWER_SLACK) return;
                pull.moved = true;
                var spot = onLevel(e, pull.level);
                if (!spot) return;
                if (!pull.taken) { // (taken where it is by now: it may have been sliding)
                    pull.taken = true;
                    pull.lead = DRAWER_TRAVEL * window.Drawers.open[pull.drawer] - spot.z;
                    window.Drawers.take(pull.drawer);
                }
                window.Drawers.moveTo(pull.drawer, (spot.z + pull.lead) / DRAWER_TRAVEL);
                return;
            }
            if (hung && e.pointerId === hung.id) {
                if (!e.buttons) return drop(e);
                var bearing = Monitor3D.hangAt(hung.part, Monitor3D.rayAt(e.clientX, e.clientY), hung.z);
                if (bearing !== null) hung.toy.moveTo(hung.lead + bearing);
                return;
            }
            if (scratch && e.pointerId === scratch.id) {
                if (!e.buttons) return drop(e);
                var on = onLevel(e, scratch.y);
                if (!on) return;
                var was = scratch.angle, by = hold(on);
                scratch.angle = by;
                // (the shorter way round from where the pointer was)
                if (was !== null && by !== null) window.Turntable.push(Math.atan2(Math.sin(by - was), Math.cos(by - was)));
                return;
            }
            var held = grip && e.pointerId === grip.id ? grip : swing && e.pointerId === swing.id ? swing : null;
            if (!held && !(strum && e.pointerId === strum.id)) return;
            if (!e.buttons) return drop(e); // (let go where the page could not see it)
            if (!held) return strumTo(e);
            var at = onLevel(e, held.y);
            if (!at) return;
            if (held === grip) Monitor3D.moveMouse(at.x + grip.dx, at.z + grip.dz);
            else window.Turntable.moveArm(player().share(swing.lead + player().bearing(at)));
        };
        var drop = function (e) {
            if (writing && e.pointerId === writing.id) {
                var wrote = writing;
                writing = null;
                stage.classList.remove("is-writing");
                window.Stuff.lift();
                if (!wrote.ink && !wrote.moved && e.type === "pointerup") window.Stuff.layDown(); // (a click beside the paper)
            }
            if (carry && e.pointerId === carry.id) {
                var carried = carry;
                carry = null;
                stage.classList.remove("is-holding-thing");
                if (carried.taken) window.Stuff.release();
                else if (e.type === "pointerup" && window.Stuff.THINGS[carried.thing].ink) { // (a click on a pen)
                    window.Stuff.pickUp(carried.thing);
                    penTo(e);
                }
            }
            if (cord && e.pointerId === cord.id) {
                var plug = cord;
                cord = null;
                stage.classList.remove("is-holding-plug");
                if (plug.taken) window.Plugs.release();
                else if (e.type === "pointerup") window.Plugs.toggle(plug.plug);
            }
            if (grip && e.pointerId === grip.id) {
                grip = null;
                stage.classList.remove("is-holding-mouse");
            }
            if (swing && e.pointerId === swing.id) {
                swing = null;
                stage.classList.remove("is-holding-arm");
                window.Turntable.release();
            }
            if (scratch && e.pointerId === scratch.id) {
                scratch = null;
                stage.classList.remove("is-holding-record");
                window.Turntable.letGo();
            }
            if (strum && e.pointerId === strum.id) {
                strum = null;
                stage.classList.remove("is-strumming");
            }
            if (hung && e.pointerId === hung.id) {
                var toy = hung.toy;
                hung = null;
                stage.classList.remove("is-holding-medal", "is-holding-pennant");
                toy.release();
            }
            if (flap && e.pointerId === flap.id) {
                flap = null;
                stage.classList.remove("is-holding-lid");
                window.Lid.release();
            }
            if (hand && e.pointerId === hand.id) {
                var was = hand;
                hand = null;
                stage.classList.remove("is-holding-cord", "is-holding-wand");
                if (was.taken) window.Blind.release();
                else if (!was.moved && e.type === "pointerup") Monitor3D.tap(was.what === "cord" ? "pull" : "turn"); // (it was a click)
            }
            if (tap && e.pointerId === tap.id) {
                var tapped = tap;
                tap = null;
                if (e.type === "pointerup" && Math.abs(e.clientX - tapped.x) + Math.abs(e.clientY - tapped.y) < TAP_SLACK) Monitor3D.tap(tapped.what);
            }
            if (pull && e.pointerId === pull.id) {
                var pulled = pull;
                pull = null;
                stage.classList.remove("is-holding-drawer");
                if (pulled.taken) window.Drawers.release();
                else if (!pulled.moved && e.type === "pointerup") window.Drawers.toggle(pulled.drawer); // (it was a click)
            }
        };
        /** A thing of the scene is taken with the pointer, which it then follows (also out of the window). */
        var take = function (e, cls) {
            e.stopPropagation();
            e.preventDefault();
            stage.classList.add(cls);
            try {
                stage.setPointerCapture(e.pointerId);
            } catch (err) {} // (not a pointer the browser knows: a scripted one)
            var hint = document.getElementById("view-hint");
            if (hint) hint.classList.add("is-hidden");
        };
        stage.addEventListener("pointerdown", function (e) {
            drawerPress = tap = null;
            plugPress = null;
            if (e.button === 0 && Monitor3D.enabled && window.Stuff.pen >= 0 && !inHands()) {
                if (Monitor3D.penAt(e.clientX, e.clientY).inside) {
                    writing = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, ink: false, at: { x: e.clientX, y: e.clientY } };
                    drawerPress = { x: e.clientX, y: e.clientY };
                    take(e, "is-writing");
                    window.Stuff.press();
                    penTo(e);
                    return;
                }
                window.Stuff.layDown(); // (a press on anything else is a press on that)
            }
            var hit = e.button === 0 && Monitor3D.enabled ? Monitor3D.cast(e.clientX, e.clientY) : null;
            if (!hit) return;
            var code = hit.object.userData.code, which;
            if (code) {
                e.stopPropagation();
                e.preventDefault(); // no text selection, and the focus stays where it is
                if (window.Keyboard.press(code)) held[e.pointerId] = code;
            } else if (hit.object.userData.mouse && !grip && !swing) {
                var centre = Monitor3D.parts.mouse.userData.body.getWorldPosition(new THREE.Vector3());
                grip = { id: e.pointerId, y: hit.point.y, dx: centre.x - hit.point.x, dz: centre.z - hit.point.z };
                take(e, "is-holding-mouse");
            } else if (hit.object.userData.control === "knob") {
                e.stopPropagation();
                e.preventDefault();
                window.Turntable.toggle();
            } else if (hit.object.userData.drive) {
                e.stopPropagation();
                e.preventDefault();
                window.Drive.toggle();
            } else if (hit.object.userData.switch) {
                e.stopPropagation();
                e.preventDefault();
                window.Lamp.toggle();
            } else if (hit.object.userData.control === "arm" && !grip && !swing && !scratch) {
                swing = { id: e.pointerId, y: hit.point.y, lead: player().angle(window.Turntable.arm) - player().bearing(hit.point) };
                take(e, "is-holding-arm");
                window.Turntable.take();
            } else if (hit.object.userData.control === "record" && !grip && !swing && !strum && !hung && !pull && !hand && !flap && !scratch) {
                scratch = { id: e.pointerId, y: hit.point.y, angle: hold(hit.point) };
                take(e, "is-holding-record");
                window.Turntable.grab();
            } else if (hit.object.userData.hangs && !grip && !swing && !strum && !hung) {
                grab(e, hit, Monitor3D.parts.medal, window.Medal.angle, window.Medal);
                window.Medal.take();
            } else if (hit.object.userData.pennant !== undefined && !grip && !swing && !strum && !hung) {
                which = hit.object.userData.pennant;
                grab(e, hit, Monitor3D.parts.pennants.userData.each[which], window.Pennants.angle[which], window.Pennants);
                window.Pennants.take(which);
            } else if (Monitor3D.partOf(hit.object) === Monitor3D.parts.guitar && !grip && !swing && !strum && !hung) {
                var string = Monitor3D.stringOf(hit);
                // (on a string the pointer is as far across as that string is: it is not gone over again by leaving it)
                strum = { id: e.pointerId, at: string === null ? across(Monitor3D.raycaster.ray) : string };
                take(e, "is-strumming");
                if (string !== null) window.Guitar.pluck(string);
            } else if (hit.object.userData.thing !== undefined && !inHands()) {
                var thing = hit.object.userData.thing;
                var tray = Monitor3D.parts.desk.userData.drawers[hit.object.userData.drawer].userData.tray;
                carry = {
                    id: e.pointerId, thing: thing, tray: tray, level: hit.point.y, x: e.clientX, y: e.clientY, taken: false,
                    at: tray.worldToLocal(hit.point.clone())
                };
                drawerPress = { x: e.clientX, y: e.clientY };
                take(e, "is-holding-thing");
            } else if (hit.object.userData.plug !== undefined && !inHands()) {
                which = hit.object.userData.plug;
                var from = Monitor3D.parts.outlet.userData.hang.worldToLocal(hit.point.clone());
                cord = {
                    id: e.pointerId, plug: which, z: hit.point.z, x: e.clientX, y: e.clientY, taken: false,
                    dx: window.Plugs.at[which][0] - from.x, dy: window.Plugs.at[which][1] - from.y
                };
                plugPress = { x: e.clientX, y: e.clientY };
                take(e, "is-holding-plug");
            } else if (Monitor3D.drawerOf(hit) !== null && !grip && !swing && !strum && !hung && !pull) {
                pull = { id: e.pointerId, drawer: Monitor3D.drawerOf(hit), level: hit.point.y, x: e.clientX, y: e.clientY, moved: false, taken: false, lead: 0 };
                drawerPress = { x: e.clientX, y: e.clientY };
                take(e, "is-holding-drawer");
            } else if (hit.object.userData.lid && !grip && !swing && !strum && !hung && !pull && !hand && !flap) {
                var hinged = player().hinged(hit.point);
                if (window.Lid.take()) {
                    flap = { id: e.pointerId, r: hinged.r, lead: window.Lid.place() * TT_LID_OPEN - hinged.angle };
                    take(e, "is-holding-lid");
                }
            } else if (hit.object.userData.grip && !grip && !swing && !strum && !hung && !pull && !hand) {
                hand = { id: e.pointerId, what: hit.object.userData.grip, x: e.clientX, y: e.clientY, moved: false, taken: false, lead: 0, from: 0 };
                take(e, hand.what === "cord" ? "is-holding-cord" : "is-holding-wand");
            } else if (Monitor3D.tapOf(hit) && !grip && !swing && !strum && !hung && !pull) {
                tap = { id: e.pointerId, x: e.clientX, y: e.clientY, what: Monitor3D.tapOf(hit) }; // (the camera controls get the press too)
            }
        }, true);
        var last = null; // where the pointer was at its last move over the scene
        stage.addEventListener("pointermove", function (e) {
            var hit = Monitor3D.interacting || inHands() ? null : Monitor3D.cast(e.clientX, e.clientY);
            // (a leaf gives way to the pointer that goes over it, whatever else it is doing there)
            if (last && !e.buttons) Monitor3D.brush(hit, e.clientX - last.x, e.clientY - last.y);
            last = { x: e.clientX, y: e.clientY };
            var code = hit ? hit.object.userData.code || null : null;
            var control = hit ? hit.object.userData.control : null;
            if (held[e.pointerId] && held[e.pointerId] !== code) lift(e); // slid off the key
            stage.classList.toggle("is-over-key", !!code);
            stage.classList.toggle("is-over-mouse", !!hit && hit.object.userData.mouse === true);
            stage.classList.toggle("is-over-knob", control === "knob");
            stage.classList.toggle("is-over-arm", control === "arm");
            stage.classList.toggle("is-over-record", control === "record");
            stage.classList.toggle("is-over-drive", !!hit && hit.object.userData.drive === true);
            stage.classList.toggle("is-over-medal", !!hit && hit.object.userData.hangs === true);
            stage.classList.toggle("is-over-pennant", !!hit && hit.object.userData.pennant !== undefined);
            var penUp = window.Stuff.pen >= 0 && !!hit && Monitor3D.drawerOf(hit) === window.Stuff.THINGS[window.Stuff.pen].drawer;
            stage.classList.toggle("is-over-paper", penUp);
            stage.classList.toggle("is-over-thing", !penUp && !!hit && hit.object.userData.thing !== undefined);
            stage.classList.toggle("is-over-plug", !!hit && hit.object.userData.plug !== undefined);
            stage.classList.toggle("is-over-drawer", !penUp && !!hit && Monitor3D.drawerOf(hit) !== null && hit.object.userData.thing === undefined);
            stage.classList.toggle("is-over-switch", !!hit && hit.object.userData.switch === true);
            stage.classList.toggle("is-over-lid", !!hit && hit.object.userData.lid === true);
            var inHand = hit ? hit.object.userData.grip || null : null; // (of the blind: its cord or its wand)
            stage.classList.toggle("is-over-blind", !!hit && !!hit.object.userData.blind && !inHand);
            stage.classList.toggle("is-over-cord", inHand === "cord");
            stage.classList.toggle("is-over-wand", inHand === "wand");
            stage.classList.toggle("is-over-string", !!hit && Monitor3D.stringOf(hit) !== null);
        });
        window.addEventListener("pointermove", slide, true);
        [lift, drop].forEach(function (letGo) {
            window.addEventListener("pointerup", letGo, true);
            window.addEventListener("pointercancel", letGo, true);
        });

        // A double click on one of the models zooms in on it. Not on the terminal (it
        // selects a word there), on a button, on a key, on the record player's knob, on
        // the tower's CD-ROM drive, on the lamp's switch or on a drawer of the desk: those
        // were two clicks (and the drawer may have slid away from under the pointer by
        // now, so it is the press there that tells). Nor on a string of the guitar seen
        // from as near as its own view: there it is played, and the camera must stay where
        // it is; and the same goes for the blind, which from further away was clicked
        // twice (so it is as it was) and is zoomed in on
        stage.addEventListener("dblclick", function (e) {
            if (e.target.closest(".crt-screen, button")) return;
            if (drawerPress && Math.abs(e.clientX - drawerPress.x) + Math.abs(e.clientY - drawerPress.y) < DRAWER_SLACK) return;
            if (plugPress && Math.abs(e.clientX - plugPress.x) + Math.abs(e.clientY - plugPress.y) < TAP_SLACK) {
                // (two clicks on a plug: out and in again. From afar it was meant for the view)
                var under = Monitor3D.poseOf("outlet");
                if (Monitor3D.camera.position.distanceTo(under.target) > under.radius * 1.1) Monitor3D.setView("outlet");
                return;
            }
            var hit = Monitor3D.hitAt(e.clientX, e.clientY);
            var knob = Monitor3D.turntableAt(e.clientX, e.clientY);
            if (knob && knob.control === "knob") return;
            if (Monitor3D.driveAt(e.clientX, e.clientY) || Monitor3D.switchAt(e.clientX, e.clientY)) return;
            var tapView = Monitor3D.TAP_VIEW[Monitor3D.tapAt(e.clientX, e.clientY)];
            var playView = Monitor3D.stringAt(e.clientX, e.clientY) !== null ? "guitar" : tapView;
            if (playView) {
                var near = Monitor3D.poseOf(playView);
                if (Monitor3D.camera.position.distanceTo(near.target) < near.radius * 1.1) return;
            }
            var pennant = Monitor3D.pennantAt(e.clientX, e.clientY); // (each has a view of its own)
            var view = pennant !== null ? PENNANTS[pennant].name : hit && !hit.code && PART_VIEW[hit.part];
            if (view) Monitor3D.setView(view);
        });

        // Push the 3D button in while its (invisible) DOM button is held down
        var press = function (el, name, travel) {
            var set = function (down) {
                var mesh = Monitor3D.buttons[name];
                if (mesh.userData.restZ === undefined) mesh.userData.restZ = mesh.position.z;
                mesh.position.z = mesh.userData.restZ - (down ? travel || 3 : 0);
                Monitor3D.requestRender(true);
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
        // monitor: green = on, amber = standby, like the CSS monitor's LED; dark without power
        setLed(Monitor3D.leds.power, d.powerBtn.classList.contains("is-unplugged") ? null :
            d.powerBtn.classList.contains("is-on") ? LED_GREEN : LED_AMBER);
        var langBtns = d.langSwitch.querySelectorAll(".lang-btn");
        for (var i = 0; i < langBtns.length; i++) {
            var lit = langBtns[i].classList.contains("is-active") && d.powerBtn.classList.contains("is-on"); // (dark with the monitor off)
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
        Monitor3D.syncMouse();
        Monitor3D.syncTurntable();
        Monitor3D.syncStrings();
        Monitor3D.syncDrive();
        Monitor3D.syncDrawers();
        Monitor3D.syncStuff();
        Monitor3D.syncPlugs();
        Monitor3D.syncLid();
        Monitor3D.syncBlind();
        Monitor3D.syncLamp();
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
        // the CSS monitor has no outlet: a plug pulled out could not be put back in, nor a pen be laid down
        window.Plugs.reset();
        window.Stuff.layDown();
        window.Stuff.release();
        // it has no tower to switch the computer back on with, and no mouse
        if (!window.Computer.isOn) window.Computer.turnOn();
        window.Mouse.hide();
        // nor a record player: one left playing could not be stopped
        window.Turntable.reset();
        // nor a guitar: no frame there brings a swinging string to rest
        window.Guitar.reset();
        // nor a medal, pennants or plants, left swinging
        window.Medal.reset();
        window.Pennants.reset();
        Monitor3D.calm();
        // nor a tower: a tray left out could not be sent back in
        window.Drive.reset();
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

    /**
     * Asks for a frame. The shadows are kept from one frame to the next (the light
     * stands still, and so does nearly everything): `moved` says that something that
     * casts one has moved, a key, a button or the mouse, so they are worked out again.
     */
    requestRender: function (moved) {
        if (moved && Monitor3D.webgl) Monitor3D.webgl.shadowMap.needsUpdate = true;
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

    /**
     * Whether a "GPU" (as above) is a program that draws in the place of one
     * (SwiftShader, llvmpipe, Windows' basic render driver): there every frame is
     * costly, so nothing is drawn that was not asked for.
     */
    isSoftwareRenderer: function (gpu) {
        return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu);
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
        Monitor3D.hide();
        Monitor3D.webgl.render(Monitor3D.scene, Monitor3D.camera);
        Monitor3D.css.render(Monitor3D.scene, Monitor3D.camera);
    },

    loop: function () {
        cancelAnimationFrame(Monitor3D.raf);
        Monitor3D.spunAt = Monitor3D.rangAt = Monitor3D.dangledAt = Monitor3D.rustledAt = Monitor3D.glidAt = Monitor3D.rolledAt = 0;
        Monitor3D.hingedAt = Monitor3D.hauledAt = Monitor3D.swayedAt = Monitor3D.driftedAt = Monitor3D.tuggedAt = 0;
        Monitor3D.waftedAt = -Infinity;
        var frame = function (now) {
            if (!Monitor3D.enabled) return;
            Monitor3D.raf = requestAnimationFrame(frame);
            if (Monitor3D.tween) Monitor3D.stepTween(now);
            else Monitor3D.controls.update(); // drag inertia; fires "change" while it moves
            Monitor3D.spin(now); // (asks for a frame while the record turns)
            Monitor3D.ring(now); // (and while a string of the guitar swings,
            Monitor3D.dangle(now); // the medal on the wall,
            Monitor3D.sway(now); // a pennant on the door,
            Monitor3D.rustle(now); // or a leaf that was touched,
            Monitor3D.glide(now); // or the tray of the tower's drive goes out or in,
            Monitor3D.roll(now); // or a drawer of the desk slides,
            Monitor3D.drift(now); // or something in one comes down,
            Monitor3D.tug(now); // or a power cord moves,
            Monitor3D.hinge(now); // the record player's dust cover swings,
            Monitor3D.haul(now); // or the blind goes up or down, or turns its slats)
            Monitor3D.waft(now); // (and so does the steam over the mug, while it is in sight)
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
