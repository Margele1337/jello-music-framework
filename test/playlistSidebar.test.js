import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  applyPlaylistOrder,
  buildPlaylistSidebarItems,
  computeDropSlot,
  isDraggablePlaylistItem,
  reorderPlaylistKeys
} from '../src/utils/playlistSidebar.js';

const names = (items) => items.map((item) => item.name);

const localPlaylists = [
  { id: 'local-all', name: '本地音乐', idType: 'local' },
  { id: 'local-liked', name: '我喜欢', idType: 'local' },
  { id: 'local-recent', name: '最近添加', idType: 'local' }
];

test('builds fixed entries, local playlists and the import action', () => {
  const items = buildPlaylistSidebarItems(localPlaylists);
  assert.deepEqual(names(items), [
    '猜你喜欢', '每日推荐', '本地音乐', '我喜欢', '最近添加', '导入音乐…'
  ]);
  assert.deepEqual(items[2], {
    key: 'pl-local-all',
    type: 'playlist',
    id: 'local-all',
    idType: 'local',
    name: '本地音乐'
  });
  assert.equal(items[5].type, 'import');
});

test('applyPlaylistOrder reorders playlist entries by saved keys and ignores unknown keys', () => {
  const entries = [
    { key: 'pl-liked', name: '我喜欢' },
    { key: 'pl-a', name: '歌单A' },
    { key: 'pl-b', name: '歌单B' }
  ];
  const ordered = applyPlaylistOrder(entries, ['pl-a', 'pl-liked', 'pl-b']);
  assert.deepEqual(ordered.map((item) => item.name), ['歌单A', '我喜欢', '歌单B']);
  // 未记录的 key 排在已记录之后、彼此保持原相对顺序
  const partial = applyPlaylistOrder(entries, ['pl-b']);
  assert.deepEqual(partial.map((item) => item.name), ['歌单B', '我喜欢', '歌单A']);
  // 空顺序 = 原顺序
  assert.deepEqual(applyPlaylistOrder(entries, []).map((item) => item.name), ['我喜欢', '歌单A', '歌单B']);
});

test('buildPlaylistSidebarItems applies the saved drag order to playlists only', () => {
  const items = buildPlaylistSidebarItems(localPlaylists, {
    savedOrder: ['pl-local-recent', 'pl-local-all', 'pl-local-liked']
  });
  assert.deepEqual(names(items), [
    '猜你喜欢', '每日推荐', '最近添加', '本地音乐', '我喜欢', '导入音乐…'
  ]);
});

test('ignores playlists without an id', () => {
  const items = buildPlaylistSidebarItems([
    { name: '没有 id 的歌单' },
    { id: 'local-all', name: '本地音乐' }
  ]);
  assert.deepEqual(names(items), ['猜你喜欢', '每日推荐', '本地音乐', '导入音乐…']);
});

test('isDraggablePlaylistItem allows only saved user playlists', () => {
  assert.equal(isDraggablePlaylistItem({ key: 'pl-1', type: 'playlist', id: '1' }), true);
  assert.equal(isDraggablePlaylistItem({ key: 'temp-playlist', type: 'playlist', id: '1', temporary: true }), false);
  assert.equal(isDraggablePlaylistItem({ key: 'guess', type: 'guess' }), false);
  assert.equal(isDraggablePlaylistItem({ key: 'daily', type: 'daily' }), false);
  assert.equal(isDraggablePlaylistItem({ key: 'import', type: 'import' }), false);
});

test('computeDropSlot selects insertion gaps between item midpoints', () => {
  const rects = [
    { top: 100, height: 30 }, // midpoint 115
    { top: 132, height: 30 }, // midpoint 147
    { top: 164, height: 30 }  // midpoint 179
  ];
  assert.equal(computeDropSlot(rects, 95), 0);
  assert.equal(computeDropSlot(rects, 114), 0);
  assert.equal(computeDropSlot(rects, 115), 1);
  assert.equal(computeDropSlot(rects, 146), 1);
  assert.equal(computeDropSlot(rects, 147), 2);
  assert.equal(computeDropSlot(rects, 179), 3);
  assert.equal(computeDropSlot([], 100), 0);
});

test('reorderPlaylistKeys reorders cleanly across gaps and treats adjacent slots as no-op', () => {
  const keys = ['pl-a', 'pl-b', 'pl-c'];
  // 紧邻自身上/下缝隙不移动
  assert.deepEqual(reorderPlaylistKeys(keys, 'pl-b', 1), { keys, changed: false });
  assert.deepEqual(reorderPlaylistKeys(keys, 'pl-b', 2), { keys, changed: false });
  // 向下跨过 C
  assert.deepEqual(reorderPlaylistKeys(keys, 'pl-a', 2), { keys: ['pl-b', 'pl-a', 'pl-c'], changed: true });
  assert.deepEqual(reorderPlaylistKeys(keys, 'pl-a', 3), { keys: ['pl-b', 'pl-c', 'pl-a'], changed: true });
  // 向上移至首位
  assert.deepEqual(reorderPlaylistKeys(keys, 'pl-c', 0), { keys: ['pl-c', 'pl-a', 'pl-b'], changed: true });
});

test('SigmaPlaylistPanel uses 5px threshold drag with white drop indicator and blur/capture guards', () => {
  const source = readFileSync(
    fileURLToPath(new URL('../src/components/sigma/SigmaPlaylistPanel.vue', import.meta.url)),
    'utf8'
  );
  assert.match(source, /DRAG_THRESHOLD_PX\s*=\s*5/);
  assert.match(source, /class="sigma-drop-indicator"/);
  assert.match(source, /<TransitionGroup name="sigma-playlist-list">/);
  assert.match(source, /setPointerCapture/);
  assert.match(source, /addEventListener\('blur'/);
});
