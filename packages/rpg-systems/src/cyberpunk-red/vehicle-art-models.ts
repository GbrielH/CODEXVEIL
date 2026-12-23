/** O que cada desenho de veículo informa: cenário, pintura de fábrica e onde vai o emblema. */
import type { Ink, SceneKind } from './vehicle-art-kit';

export interface VehicleModel {
  scene: SceneKind;
  /** Pintura mostrada na loja. */
  color: string;
  accent: string;
  /** Centro e raio do emblema na lataria. */
  emblem: readonly [x: number, y: number, radius: number];
  draw: (ink: Ink) => string;
}
