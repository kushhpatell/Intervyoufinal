(async () => {
  try {
    const res = await fetch('http://localhost:4000/api/ai/generate-questions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'behavioral', role: 'frontend', level: 'entry', count: 6 })
    });
    const j = await res.json();
    console.log(JSON.stringify(j, null, 2));
  } catch (e) {
    console.error('Request failed:', e && e.message ? e.message : e);
    process.exit(1);
  }
})();
