/* The "Pick a game!" menu. With more than a few games on, the ones of a kind are in a folder, like a phone's: its tile shows
   small pictures of the games inside, and a tap opens it over the menu. */
'use strict';

const FLAT_MENU = 6;      // this many games or fewer are all shown, with no folders
const gameTile = (g, locked) => `
    <button class="ep lgame ${locked ? 'locked' : ''}" data-game-id="${g.id}">
      <div class="thumb" style="background-image:url(img/games/${g.img}.jpg)"></div>
      <div class="name">${g.icon} ${esc(g.name)}</div>
    </button>`;
const folderTile = (f, games) => `
    <button class="ep gameFolder" data-folder-id="${f.id}">
      <div class="thumb ${games.length > 4 ? 'many' : ''}">${games.slice(0, 6).map(g => `<i style="background-image:url(img/games/${g.img}.jpg)"></i>`).join('')}</div>
      <div class="name">${f.icon} ${esc(f.name)}</div>
    </button>`;
const gamesInFolder = id => gamesOn().map(gameOfId).filter(g => g.folder === id);
function gameMenu() {
  const on = gamesOn(); if (choice && !on.includes(choice)) setChoice(null);
  const games = on.map(gameOfId), fun = menuFunGames().map(g => funTile(g, !!choice)).join('');
  if (games.length <= FLAT_MENU) return games.map(g => gameTile(g, choice && choice !== g.id)).join('') + fun;
  if (choice) return gameTile(gameOfId(choice));      // the one to finish first
  // a folder with one game in it is just that game
  return GAME_FOLDERS.map(f => [f, games.filter(g => g.folder === f.id)]).filter(([, inside]) => inside.length)
    .map(([f, inside]) => inside.length > 1 ? folderTile(f, inside) : gameTile(inside[0])).join('') + fun;
}
function openGameFolder(id) {
  const f = GAME_FOLDERS.find(x => x.id === id), games = gamesInFolder(id); if (!games.length) return;
  $('#folderOpen').innerHTML = `<div class="folderBox"><h2>${f.icon} ${esc(f.name)}</h2><div class="folderGames">${games.map(g => gameTile(g)).join('')}</div></div><button class="folderShut" aria-label="Close">✕</button>`;
  $('#folderOpen').classList.remove('hidden'); $('#folderOpen').scrollTop = 0;
  bugSfx('pop'); clipSay(f.name + '!');
}
function closeGameFolder() { $('#folderOpen').classList.add('hidden'); $('#folderOpen').innerHTML = ''; }
// a tap on a game plays it; anywhere outside the box closes the folder
onTap($('#folderOpen'), target => {
  const game = target.closest('.lgame');
  if (game) startChoice(game.dataset.gameId); else if (!target.closest('.folderBox')) { stopSpeech(); closeGameFolder(); }
});
