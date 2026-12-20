// Keep older bookmarks valid without displaying a second authoring UI.
const writer = new URL('write.html', location.href);
writer.search = location.search;
writer.hash = location.hash;
if (!writer.searchParams.has('id') && !writer.searchParams.has('mode')) writer.searchParams.set('entry','1');
location.replace(writer.href);
