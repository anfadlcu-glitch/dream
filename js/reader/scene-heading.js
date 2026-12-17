/**
 * A separately published chapter can retain its series number in its title,
 * even though it is the first (and only) scene in the document.
 */
export function sceneHeading(title, episodeIndex, episodeCount) {
  if (episodeIndex < 0) return title;
  const number = `${episodeIndex + 1}화`;
  const explicitNumber = /^(?:제\s*)?([1-9]\d*)\s*화(?=$|[\s:：·|.\-—–])/u.exec(title);
  if (explicitNumber && (episodeCount === 1 || Number(explicitNumber[1]) === episodeIndex + 1)) {
    return title;
  }
  return [number, title].filter(Boolean).join(' · ');
}
