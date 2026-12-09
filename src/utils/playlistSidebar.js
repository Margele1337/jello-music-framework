export const isDraggablePlaylistItem = (item) => Boolean(
  item && item.type === 'playlist' && item.id && !item.temporary
);

// 计算指针在可拖动歌单矩形列表中的插入槽位（0..rects.length，落在两个身位之间的缝隙）
export const computeDropSlot = (itemRects, pointerY) => {
  if (!Array.isArray(itemRects) || !itemRects.length) return 0;
  for (let i = 0; i < itemRects.length; i += 1) {
    const rect = itemRects[i];
    const mid = rect.top + rect.height / 2;
    if (pointerY < mid) return i;
  }
  return itemRects.length;
};

// 按插入槽位（0..keys.length，移除拖起项之前的下标空间）重排歌单 key；无位移时返回 changed: false
export const reorderPlaylistKeys = (keys, dragKey, dropSlot) => {
  const list = Array.isArray(keys) ? keys.map(String) : [];
  const fromIdx = list.indexOf(dragKey);
  if (fromIdx < 0 || !Number.isInteger(dropSlot)) {
    return { keys: list, changed: false };
  }
  const boundedSlot = Math.max(0, Math.min(list.length, dropSlot));
  // 紧邻自身上方或下方缝隙都等于原位不动
  if (boundedSlot === fromIdx || boundedSlot === fromIdx + 1) {
    return { keys: list, changed: false };
  }
  const nextKeys = [...list];
  nextKeys.splice(fromIdx, 1);
  const insertAt = boundedSlot > fromIdx ? boundedSlot - 1 : boundedSlot;
  nextKeys.splice(insertAt, 0, dragKey);
  return { keys: nextKeys, changed: true };
};

// 长按拖动的本地排序：按保存的 key 顺序排列歌单条目（未记录的保持原相对顺序）
export const applyPlaylistOrder = (entries, savedOrder = []) => {
  const order = Array.isArray(savedOrder) ? savedOrder.map(String) : [];
  const rank = new Map(order.map((key, index) => [key, index]));
  const fallback = order.length;
  return entries
    .map((entry, index) => ({
      entry,
      index,
      rank: rank.has(entry.key) ? rank.get(entry.key) : fallback
    }))
    .sort((a, b) => (a.rank - b.rank) || (a.index - b.index))
    .map(({ entry }) => entry);
};

export const buildPlaylistSidebarItems = (playlists, { savedOrder = [] } = {}) => {
  const items = [
    { key: 'guess', type: 'guess', name: '猜你喜欢' },
    { key: 'daily', type: 'daily', name: '每日推荐' }
  ];

  const entries = (Array.isArray(playlists) ? playlists : [])
    .filter((playlist) => playlist?.id)
    .map((playlist) => ({
      key: `pl-${playlist.id}`,
      type: 'playlist',
      id: playlist.id,
      idType: playlist.idType,
      name: String(playlist.name || '').trim() || '歌单'
    }));

  items.push(...applyPlaylistOrder(entries, savedOrder));
  items.push({ key: 'import', type: 'import', name: '导入音乐…' });
  return items;
};
