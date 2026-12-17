import { encodeWriterImage, newImageId, putImageAsset } from './image-assets.js?v=album1';
import { STUDIO_BG, STORY_VN_LIMITS } from '../../engine/story-vn.js?v=1';

export function storyVnImageOptions(getAssets, setAssets) {
  return {
    maxScenes: STORY_VN_LIMITS.scenes,
    maxChoices: STORY_VN_LIMITS.choices,
    imageSource(id) {
      if (id === STUDIO_BG) return STUDIO_BG;
      const assets = getAssets() ?? {};
      return Object.hasOwn(assets,id) ? assets[id]?.data || '' : '';
    },
    async addImage(file) {
      const { data } = await encodeWriterImage(file);
      const assets = getAssets() ?? {};
      const identical = Object.entries(assets).find(([, a]) => a?.data === data);
      if (identical) return identical[0];
      const id = newImageId(assets);
      setAssets(putImageAsset(assets,id,{data,alt:'스토리 씬 배경 · '+(file.name || '배경 이미지')}));
      return id;
    },
  };
}
