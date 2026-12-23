import { createContext, useContext } from 'react';
import type { Theme } from '../../lib/theme/useTheme';

export type View = 'depth' | 'flat';

export type Settings = {
  theme: Theme;
  toggleTheme: () => void;
  view: View;
  setView: (view: View) => void;
  sound: boolean;
  setSound: (sound: boolean) => void;
};

export const SettingsContext = createContext<Settings>({
  theme: 'light',
  toggleTheme: () => {},
  view: 'depth',
  setView: () => {},
  sound: false,
  setSound: () => {},
});

export const useSettings = () => useContext(SettingsContext);

export const isView = (value: unknown): value is View => value === 'depth' || value === 'flat';
export const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';
