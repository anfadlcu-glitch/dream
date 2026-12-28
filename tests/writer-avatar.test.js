import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStory} from '../js/editor/write/doc.js';
import {avatarForSpeaker, replaceWriterAvatar, speakerAtCursor, messengerAvatarNames} from '../js/editor/write/avatar-settings.js';
const photo = { data:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP2cAAAAASUVORK5CYII=', alt:'프사' };
const source='# 우산\n[카톡: 단톡]\n@최종수: 야\n[카톡: 개인톡, 프로필 숨김]\n@최종수: 우산.';
test('photo follows the writer name across rooms and survives reload without changing prose', ()=>{
 const doc={text:source,meta:{},assets:{}};
 replaceWriterAvatar(doc,'최종수',photo);
 const disk=JSON.parse(JSON.stringify(doc));
 assert.equal(disk.text,source);
 const {story}=buildStory(disk,'umbrella');
 const who=Object.values(story.characters).find(c=>c.name==='최종수');
 assert.deepEqual(story.assets[who.avatarAsset],photo);
 assert.equal(avatarForSpeaker(disk,'최종수').data,photo.data);
 assert.equal(story.scenes[story.start].blocks[1].look.avatar,false);
 replaceWriterAvatar(doc,'최종수',null);
 assert.deepEqual(doc.assets,{});
 assert.equal(avatarForSpeaker(doc,'최종수'),null);
});
test('removing a profile does not erase a referenced scene photo or change syntax',()=>{
 const doc={text:source+'\n[사진: 기본] img-shared',avatarRefs:{최종수:'img-shared'},assets:{'img-shared':photo}};
 replaceWriterAvatar(doc,'최종수',null);
 assert.ok(doc.assets['img-shared']);
 assert.equal(speakerAtCursor(source,source.indexOf('야'),['나','최종수'],'나'),'최종수');
});

test('chat avatar chooser lists only current counterpart speakers, once, in order', () => {
 const {story}=buildStory({text:'# 채팅\n[카톡: 단톡]\n@은우: 안녕\n@나: 응\n@서연: 나도\n@은우: 잘 자\n\n[카톡: 다른 방]\n@민재: 반가워',meta:{},assets:{}},'chat');
 const [group, other]=story.scenes[story.start].blocks;
 assert.deepEqual(messengerAvatarNames(group,story.characters),['은우','서연']);
 assert.deepEqual(messengerAvatarNames(other,story.characters),['민재']);
 assert.deepEqual(messengerAvatarNames({messages:[{divider:'오늘'},{from:'me',text:'혼잣말'},{from:'unknown'}]},story.characters),[]);
});
