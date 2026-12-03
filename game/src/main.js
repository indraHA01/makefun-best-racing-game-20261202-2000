// main.js — boots Monsoon Drift: builds the game, starts the frame loop, and
// poses a staged scene when the page is opened with ?shot=start|race|drift|finish
// so the entry's screenshots are real renders of this code.

import { makeGame } from './game.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const game = makeGame(canvas);
window.__game = game; // play-testing hook: state, cars, track
game.start();

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  // Give the title screen one frame to settle, then pose the scene.
  requestAnimationFrame(() => {
    if (!applyShot(game, shot)) {
      console.warn(`unknown shot: ${shot}`);
      window.__shotReady = true;
    }
  });
} else {
  window.__shotReady = true;
}
