// 블록 종류 → 그리는 함수. 여기 없는 종류(미래 버전 블록)는 renderer가 조용히 건너뜁니다.
import { drawNarration } from './narration.js';
import { drawDialogue } from './dialogue.js';
import { drawChoice } from './choice.js';
import { drawMessenger } from './messenger.js';
import { drawSystem } from './system.js';
import { drawEnding } from './ending.js';
import { drawSns } from './sns.js';
import { drawCall } from './call.js';
import { drawLetter } from './letter.js';
import { drawEffect } from './effect.js';

export const DRAWERS = {
  narration: drawNarration,
  dialogue: drawDialogue,
  choice: drawChoice,
  messenger: drawMessenger,
  system: drawSystem,
  ending: drawEnding,
  sns: drawSns,
  call: drawCall,
  letter: drawLetter,
  effect: drawEffect,
};
