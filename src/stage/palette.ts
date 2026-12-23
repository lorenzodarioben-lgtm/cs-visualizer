import type { VisualizerKey } from '../features/order';
import type { Theme } from '../lib/theme/useTheme';

/** Semantic colours shared by the 3D stage, the timeline and the interface. */
export type Tone =
  'idle' | 'compare' | 'swap' | 'pivot' | 'active' | 'visit' | 'done' | 'wall' | 'weight';

export type RoomKey = 'home' | VisualizerKey;

export type RoomPalette = {
  /** The colour the whole room is painted in. */
  bg: string;
  /** Pool of light behind the subject. */
  glow: string;
  /** Text that sits directly on the room. */
  ink: string;
  /** Solid surface for controls, and the text on it. */
  plate: string;
  plateInk: string;
  /** Primary action. */
  accent: string;
  accentInk: string;
  /** Low and high end of the resting colour ramp. */
  idle: [string, string];
  tones: Record<Tone, string>;
};

type Room = Record<Theme, RoomPalette>;

export const ROOMS: Record<RoomKey, Room> = {
  home: {
    light: {
      bg: '#2433ff',
      glow: '#5a70ff',
      ink: '#ffffff',
      plate: '#0b0f45',
      plateInk: '#ffffff',
      accent: '#ffe01a',
      accentInk: '#1a1600',
      idle: ['#dfe4ff', '#a9b8ff'],
      tones: {
        idle: '#dfe4ff',
        compare: '#ffe01a',
        swap: '#ff4a26',
        pivot: '#ff8fe3',
        active: '#8cc4ff',
        visit: '#8cc4ff',
        done: '#38ffae',
        wall: '#0b0f45',
        weight: '#ffb31a',
      },
    },
    dark: {
      bg: '#04051a',
      glow: '#12187a',
      ink: '#f2f3ff',
      plate: '#151a4d',
      plateInk: '#f2f3ff',
      accent: '#ffe01a',
      accentInk: '#1a1600',
      idle: ['#5b6cff', '#a9b6ff'],
      tones: {
        idle: '#7a89ff',
        compare: '#ffe01a',
        swap: '#ff4a26',
        pivot: '#ff6fdc',
        active: '#3fa9ff',
        visit: '#3fa9ff',
        done: '#2bffa6',
        wall: '#1c2168',
        weight: '#ffa61a',
      },
    },
  },
  sorting: {
    light: {
      bg: '#2433ff',
      glow: '#5a70ff',
      ink: '#ffffff',
      plate: '#0b0f45',
      plateInk: '#ffffff',
      accent: '#ffe01a',
      accentInk: '#1a1600',
      idle: ['#7f94ff', '#e3e8ff'],
      tones: {
        idle: '#dfe5ff',
        compare: '#ffe01a',
        swap: '#ff4a26',
        pivot: '#ff8fe3',
        active: '#8cc4ff',
        visit: '#8cc4ff',
        done: '#38ffae',
        wall: '#0b0f45',
        weight: '#ffb31a',
      },
    },
    dark: {
      bg: '#04051a',
      glow: '#141b8a',
      ink: '#f2f3ff',
      plate: '#151a4d',
      plateInk: '#f2f3ff',
      accent: '#ffe01a',
      accentInk: '#1a1600',
      idle: ['#2b3bff', '#93a4ff'],
      tones: {
        idle: '#6d7dff',
        compare: '#ffe01a',
        swap: '#ff4a26',
        pivot: '#ff6fdc',
        active: '#3fa9ff',
        visit: '#3fa9ff',
        done: '#2bffa6',
        wall: '#1c2168',
        weight: '#ffa61a',
      },
    },
  },
  graph: {
    light: {
      bg: '#ff5530',
      glow: '#ff8458',
      ink: '#240602',
      plate: '#2b0a05',
      plateInk: '#fff3ee',
      accent: '#ffffff',
      accentInk: '#240602',
      idle: ['#3a0d06', '#3a0d06'],
      tones: {
        idle: '#3a0d06',
        compare: '#ffd91f',
        swap: '#ffe9d2',
        pivot: '#ffe9d2',
        active: '#ffd91f',
        visit: '#ffb3f0',
        done: '#2d46ff',
        wall: '#3a0d06',
        weight: '#ffb31a',
      },
    },
    dark: {
      bg: '#170402',
      glow: '#6b1707',
      ink: '#ffeee9',
      plate: '#421208',
      plateInk: '#ffeee9',
      accent: '#ff5530',
      accentInk: '#1d0401',
      idle: ['#c9472a', '#c9472a'],
      tones: {
        idle: '#c9472a',
        compare: '#ffd91f',
        swap: '#ffe9d2',
        pivot: '#ffe9d2',
        active: '#ffc21f',
        visit: '#ff8be9',
        done: '#5b72ff',
        wall: '#3a0d06',
        weight: '#ffb31a',
      },
    },
  },
  pathfinding: {
    light: {
      bg: '#c4f135',
      glow: '#e2ff7e',
      ink: '#122008',
      plate: '#17290b',
      plateInk: '#f6ffe0',
      accent: '#ff3d7f',
      accentInk: '#24000d',
      idle: ['#aede1f', '#b9e92a'],
      tones: {
        idle: '#b4e426',
        compare: '#ff3d7f',
        swap: '#ff3d1f',
        pivot: '#fbf6da',
        active: '#fbf6da',
        visit: '#3b5bff',
        done: '#7a3dff',
        wall: '#1c3a12',
        weight: '#e08a00',
      },
    },
    dark: {
      bg: '#060c02',
      glow: '#28420a',
      ink: '#f3ffdc',
      plate: '#23360f',
      plateInk: '#f3ffdc',
      accent: '#c4f135',
      accentInk: '#101c04',
      idle: ['#16240a', '#1b2c0d'],
      tones: {
        idle: '#1c2e0d',
        compare: '#ff3d7f',
        swap: '#ff4a26',
        pivot: '#fbf6da',
        active: '#c4f135',
        visit: '#3f6bff',
        done: '#9a5cff',
        wall: '#5f7f2c',
        weight: '#c97400',
      },
    },
  },
  heap: {
    light: {
      bg: '#ffb01f',
      glow: '#ffd268',
      ink: '#2b1300',
      plate: '#361900',
      plateInk: '#fff6e4',
      accent: '#c4177a',
      accentInk: '#ffffff',
      idle: ['#d0207f', '#ff6db4'],
      tones: {
        idle: '#d0207f',
        compare: '#fff0c9',
        swap: '#2f45ff',
        pivot: '#fff0c9',
        active: '#fff0c9',
        visit: '#d0207f',
        done: '#00a878',
        wall: '#361900',
        weight: '#361900',
      },
    },
    dark: {
      bg: '#120700',
      glow: '#5c3000',
      ink: '#fff3dd',
      plate: '#432202',
      plateInk: '#fff3dd',
      accent: '#ffb01f',
      accentInk: '#201000',
      idle: ['#e02a8b', '#ff7fbe'],
      tones: {
        idle: '#e02a8b',
        compare: '#ffd84a',
        swap: '#5a70ff',
        pivot: '#fff0c9',
        active: '#fff0c9',
        visit: '#e02a8b',
        done: '#1fe0a5',
        wall: '#361900',
        weight: '#361900',
      },
    },
  },
  'linked-list': {
    light: {
      bg: '#ff93cc',
      glow: '#ffc1e3',
      ink: '#3a0425',
      plate: '#44062c',
      plateInk: '#fff0f8',
      accent: '#e3200f',
      accentInk: '#ffffff',
      idle: ['#e3200f', '#ff5a3c'],
      tones: {
        idle: '#e8301c',
        compare: '#ffe6f1',
        swap: '#3a0425',
        pivot: '#ffe6f1',
        active: '#ffe45c',
        visit: '#ffe6f1',
        done: '#2f45ff',
        wall: '#44062c',
        weight: '#44062c',
      },
    },
    dark: {
      bg: '#16020e',
      glow: '#6a0f45',
      ink: '#ffeaf6',
      plate: '#4a0b30',
      plateInk: '#ffeaf6',
      accent: '#ff93cc',
      accentInk: '#2c031b',
      idle: ['#ff3a22', '#ff7258'],
      tones: {
        idle: '#ff3a22',
        compare: '#ffe6f1',
        swap: '#ff93cc',
        pivot: '#ffe6f1',
        active: '#ffe45c',
        visit: '#ffe6f1',
        done: '#5a70ff',
        wall: '#44062c',
        weight: '#44062c',
      },
    },
  },
  'state-machine': {
    light: {
      bg: '#00c0ad',
      glow: '#5ce6d6',
      ink: '#00211d',
      plate: '#022b27',
      plateInk: '#e6fffb',
      accent: '#ffd21f',
      accentInk: '#241c00',
      idle: ['#022b27', '#0a5a51'],
      tones: {
        idle: '#022b27',
        compare: '#ff4a26',
        swap: '#ff4a26',
        pivot: '#e4fbf4',
        active: '#ffd21f',
        visit: '#e4fbf4',
        done: '#d8ff3e',
        wall: '#022b27',
        weight: '#022b27',
      },
    },
    dark: {
      bg: '#000f0d',
      glow: '#04544c',
      ink: '#e2fffa',
      plate: '#063b36',
      plateInk: '#e2fffa',
      accent: '#ffd21f',
      accentInk: '#241c00',
      idle: ['#0a5a51', '#0a5a51'],
      tones: {
        idle: '#0a5a51',
        compare: '#ff4a26',
        swap: '#ff4a26',
        pivot: '#e4fbf4',
        active: '#ffd21f',
        visit: '#e4fbf4',
        done: '#c8ff2e',
        wall: '#022b27',
        weight: '#022b27',
      },
    },
  },
};

/** Publishes a room to CSS so the interface is always lit by the same palette as the stage. */
export function applyRoom(key: RoomKey, theme: Theme): void {
  const root = document.documentElement;
  const mark = `${key}/${theme}`;
  if (root.dataset.palette === mark) return;
  root.dataset.palette = mark;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', ROOMS[key][theme].bg);
  const { idle, tones, plateInk, accentInk, ...rest } = ROOMS[key][theme];
  const set = (name: string, value: string) => root.style.setProperty(`--${name}`, value);
  for (const [name, value] of Object.entries(rest)) set(name, value);
  set('plate-ink', plateInk);
  set('accent-ink', accentInk);
  set('idle-low', idle[0]);
  set('idle-high', idle[1]);
  for (const [name, value] of Object.entries(tones)) set(`tone-${name}`, value);
}
