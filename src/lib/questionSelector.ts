export function selectQuestionsFromAi(aiQuestions: string[], fallbackQuestions: string[], requestedCount: number, seen: string[] = []) {
  const normalized = Array.isArray(aiQuestions) ? aiQuestions.map(s => s.trim()).filter(Boolean) : [];
  const unique = Array.from(new Set(normalized));

  const unseen = unique.filter(q => !seen.includes(q));
  const selected: string[] = [];

  for (let i = 0; i < unseen.length && selected.length < requestedCount; i++) selected.push(unseen[i]);
  for (let i = 0; i < unique.length && selected.length < requestedCount; i++) if (!selected.includes(unique[i])) selected.push(unique[i]);

  let fqIdx = 0;
  while (selected.length < requestedCount && fqIdx < fallbackQuestions.length) {
    const candidate = fallbackQuestions[fqIdx++];
    if (!selected.includes(candidate)) selected.push(candidate);
  }

  return selected.slice(0, requestedCount);
}
