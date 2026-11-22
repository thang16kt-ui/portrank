import type { AisVessel } from '../src/lib/ais';
export function rememberPosition(vessel: AisVessel): AisVessel | null;
export function acceptAisMessage(data: Record<string, unknown>, receivedAt?: string): AisVessel | null | undefined;
export function handleAis(url: URL, env?: Record<string, string | undefined>): Promise<{status: number; headers: Record<string, string>; body: string}>;
