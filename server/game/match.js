// Partida autoritativa del servidor: usa el motor compartido con azar criptográfico.
import { randomUUID, randomInt } from 'node:crypto';
import { Match, setRandomSource } from '../../shared/match-core.js';
setRandomSource(randomInt, randomUUID);
export { Match };
