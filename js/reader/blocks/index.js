import { drawStoryVn } from './story-vn.js?v=2';
import { drawDocumentSheet } from './document-sheet.js?v=reservation1';
// 블록 종류 → 그리는 함수. 여기 없는 종류(미래 버전 블록)는 renderer가 조용히 건너뜁니다.
import { drawNarration } from './narration.js?v=fxs2';
import { drawEcho } from './echo.js';
import { drawLink } from './link.js?v=fxs2';
import { drawDesktop } from './desktop.js?v=fxs2';
import { drawDeposit } from './deposit.js?v=fxs2';
import { drawCompare } from './compare.js?v=fxs2';
import { drawCut } from './cut.js?v=fxs2';
import { drawTactile } from './tactile.js?v=fxs2';
import { drawReceiptWait } from './receipt-wait.js';
import { drawImageScene } from './photo-scene.js';
import { drawRedact, drawTune, drawFlashlight, drawJigsaw, drawBreath } from './horror.js?v=fxs2';
import { drawDialogue } from './dialogue.js?v=fxs2';
import { drawChoice } from './choice.js?v=fxs2';
import { drawMessenger } from './messenger.js?v=fxs2';
import { drawSystem } from './system.js?v=fxs2';
import { drawEnding } from './ending.js?v=fxs2';
import { drawSns } from './sns.js';
import { drawCall, drawCallEnd } from './call.js?v=fxs2';
import { drawLetter } from './letter.js?v=fxs2';
import { drawEffect } from './effect.js?v=fxs2';
import { drawMood } from './mood.js?v=fxs2';
import { drawPause } from './pause.js';
import { drawNote, drawCrumple, drawInk } from './paper.js?v=fxs2';
import { drawNotify } from './notify.js?v=fate1';
import { drawNotice } from './notice.js?v=fxs2';
import { drawBreak } from './break.js?v=fxs2';
import { drawInput } from './input.js?v=fxs2';
import { drawItem } from './item.js?v=fxs2';
import { drawDeduce } from './deduce.js?v=fxs2';
import { drawRewrite, drawRename } from './trick.js';
import { drawInvestigate } from './investigate.js';
import { drawDocument } from './document.js?v=fxs2';
import { drawCctv } from './cctv.js';
import { drawCountdown } from './countdown.js?v=fxs2';
import { drawProfile } from './profile.js';
import { drawGauge } from './gauge.js?v=fxs2';
import { drawCalendar } from './calendar.js?v=fxs2';
import { drawLocation } from './location.js';
import { drawSearch } from './search.js';
import { drawDice } from './dice.js?v=fxs2';
import { drawQte } from './qte.js?v=place1';
import { drawRandomBlock } from './random.js?v=fxs2';
import { drawEmail } from './email.js';
import { drawVoice } from './voice.js?v=fxs2';
import { drawMusic } from './music.js?v=fxs2';
import { drawPhoto } from './photo.js?v=fxs2';
import { drawReceipt } from './receipt.js?v=fxs2';
import { drawTimeline } from './timeline.js';
import { drawPoll } from './poll.js';
import { drawQuote } from './quote.js';
import { drawPhone } from './phone.js?v=fxs2';
import { drawFlipPhone } from './flip-phone.js?v=fxs2';
import { drawBoard, drawPostit, drawMarket, drawDm, drawDelivery, drawPoster } from './screens.js?v=fxs2';
import { drawPaperboard } from './paperboard.js?v=cv2';
import { drawPassport } from './passport.js?v=pp3';
import { drawTwitterX } from './twitter-x.js?v=tx2';
import { drawLive } from './live.js?v=live3';
import { drawDiscordVoice } from './discord-voice.js?v=cv2';
import { drawGuild } from './guild.js?v=guild1';
import { drawStory } from './story.js?v=scroll2';
import { drawManagerNote, drawScoreboard, drawCourtCall, drawCourtTaping } from './court.js?v=fxs2';
import { drawJournal } from './journal.js?v=fxs2';
import { drawTeary } from './teary.js?v=fxs2';
import { drawAlbum } from './album.js?v=fxs2';
import { drawClock } from './clock.js';

import { drawEyecontact, drawWindowdraw } from './sports-touch.js';
import { drawBench, drawCatchball } from './sports-games.js?v=fxs2';
import { drawMvpnote } from './sports-note.js?v=fxs2';

import { drawReceive, drawCheer } from './sports-rally.js?v=fxs2';
import { drawHighfive } from './sports-highfive.js?v=inkhand1';

import { drawVaultPuzzle } from './vault.js';

export const DRAWERS = {
  receive: drawReceive,
  highfive: drawHighfive,
  cheer: drawCheer,
  eyecontact: drawEyecontact,
  windowdraw: drawWindowdraw,
  bench: drawBench,
  catchball: drawCatchball,
  mvpnote: drawMvpnote,
  narration: drawNarration,
  echo: drawEcho,
  link: drawLink,
  desktop: drawDesktop,
  deposit: drawDeposit,
  compare: drawCompare,
  cut: drawCut,
  tactile: drawTactile,
  receiptWait: drawReceiptWait,
  imageScene: drawImageScene,
  sound: (_, ctx) => ctx.playOnce(),
  clock: drawClock,
  managerNote: drawManagerNote,
  journal: drawJournal,
  courtCall: drawCourtCall,
  courtTaping: drawCourtTaping,
  scoreboard: drawScoreboard,
  dialogue: drawDialogue,
  vaultPuzzle: drawVaultPuzzle,
  choice: drawChoice,
  messenger: drawMessenger,
  system: drawSystem,
  ending: drawEnding,
  sns: drawSns,
  call: drawCall,
  callend: drawCallEnd,
  letter: drawLetter,
  effect: drawEffect,
  mood: drawMood,
  pause: drawPause,
  note: drawNote,
  crumple: drawCrumple,
  ink: drawInk,
  redact: drawRedact,
  tune: drawTune,
  flashlight: drawFlashlight,
  jigsaw: drawJigsaw,
  breath: drawBreath,
  teary: drawTeary,
  album: drawAlbum,
  notify: drawNotify,
  notice: drawNotice,
  break: drawBreak,
  input: drawInput,
  item: drawItem,
  deduce: drawDeduce,
  rewrite: drawRewrite,
  rename: drawRename,
  investigate: drawInvestigate,
  document: drawDocument,
  cctv: drawCctv,
  countdown: drawCountdown,
  profile: drawProfile,
  gauge: drawGauge,
  calendar: drawCalendar,
  location: drawLocation,
  search: drawSearch,
  dice: drawDice,
  qte: drawQte,
  random: drawRandomBlock,
  email: drawEmail,
  voice: drawVoice,
  music: drawMusic,
  photo: drawPhoto,
  receipt: drawReceipt,
  timeline: drawTimeline,
  poll: drawPoll,
  quote: drawQuote,
  // 10버전: 게시판·포스트잇·앱 화면
  board: drawBoard,
  postit: drawPostit,
  market: drawMarket,
  dm: drawDm,
  story: drawStory,
  story_vn: drawStoryVn,
  delivery: drawDelivery,
  live: drawLive,
  guild: drawGuild,
  discord_voice: drawDiscordVoice,
  poster: drawPoster,
  paperboard: drawPaperboard,
  document_sheet: drawDocumentSheet,
  passport: drawPassport,
  twitter_x: drawTwitterX,
  phone: (block, ctx) => (block.model === 'flip' ? drawFlipPhone(block, ctx) : drawPhone(block, ctx)),
};
