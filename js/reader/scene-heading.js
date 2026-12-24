/**
 * A separately published chapter can retain its series number in its title,
 * even though it is the first (and only) scene in the document.
 */
export function sceneHeading(title, episodeIndex, episodeCount, publishedEpisodeNo = null) {
  if (episodeIndex < 0) return title;
  // A separately published installment already has its authoritative number.
  // Internal scenes are not separate installments in that published series.
  if (Number.isInteger(publishedEpisodeNo) && publishedEpisodeNo > 0) {
    if (episodeIndex > 0) return title;
    const label = `${publishedEpisodeNo}화`;
    const explicit = /^(?:제\s*)?([1-9]\d*)\s*화(?=$|[\s:：·|.\-—–])/u.exec(title);
    if (explicit && Number(explicit[1]) === publishedEpisodeNo) return title;
    const suffix = new RegExp(`\\s+${publishedEpisodeNo}(?:\\s*화)?$`, 'u');
    const own = title.replace(suffix, '').trim();
    return [label, own].filter(Boolean).join(' · ');
  }
  const number = `${episodeIndex + 1}화`;
  const explicitNumber = /^(?:제\s*)?([1-9]\d*)\s*화(?=$|[\s:：·|.\-—–])/u.exec(title);
  if (explicitNumber && (episodeCount === 1 || Number(explicitNumber[1]) === episodeIndex + 1)) {
    return title;
  }
  return [number, title].filter(Boolean).join(' · ');
}
