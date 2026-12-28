import type { Plugin } from 'vite';
export const KITS: Record<'gunner' | 'mage', string[]>;
export function kitOf(id: string): 'gunner' | 'mage' | undefined;
export function exportsOf(code: string, name?: string): Record<string, boolean>;
export function slotCode(names: Record<string, boolean>): string;
export const kits: Plugin;
