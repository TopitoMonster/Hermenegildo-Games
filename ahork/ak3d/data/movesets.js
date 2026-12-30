// Movesets: qué botón/dirección lanza qué movimiento. Primer comando que encaja = el que sale.
// '$slot' se resuelve con los slots del luchador (slots: { special, super, antiair, rush }).
// En el móvil: ESP solo = $special · delante+ESP = $rush · abajo+ESP = $antiair · ESP con barra llena = $super.
import { Movesets } from '../core/content.js';

Movesets.register({
  id: 'base',
  commands: [
    { input: 'S', meter: 1000, stance: 'ground', move: '$super' },
    { input: '623P', stance: 'ground', move: '$antiair' },
    { input: '236P', stance: 'ground', move: '$special' },
    { input: '214P', stance: 'ground', move: '$rush' },
    { input: '2S', stance: 'ground', move: '$antiair' },
    { input: '3S', stance: 'ground', move: '$antiair' },
    { input: '6S', stance: 'ground', move: '$rush' },
    { input: 'S', stance: 'ground', move: '$special' },
    { input: 'P', stance: 'air', move: 'jpunch' },
    { input: 'K', stance: 'air', move: 'jkick' },
    { input: 'P', stance: 'crouch', move: 'cjab' },
    { input: 'K', stance: 'crouch', move: 'sweep' },
    { input: 'P', stance: 'stand', move: 'jab' },
    { input: 'K', stance: 'stand', move: 'kick' },
    { input: '66', stance: 'ground', move: '@dash' },
    { input: '44', stance: 'ground', move: '@backdash' },
  ],
});
