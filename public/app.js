const form = document.getElementById('search-form');
const input = document.getElementById('q');
const statusLine = document.getElementById('status');
const output = document.getElementById('output');
const list = document.getElementById('results');
const downloadJson = document.getElementById('download-json');
const downloadCsv = document.getElementById('download-csv');
const button = form.querySelector('button');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const query = input.value.trim();
  if (!query) return;

  button.disabled = true;
  output.hidden = true;
  statusLine.textContent = 'Hledám…';

  try {
    const params = new URLSearchParams({ q: query });
    const response = await fetch(`/api/search?${params}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Chyba ${response.status}`);

    render(data);
    downloadJson.href = `/api/search?${params}&format=json&download=1`;
    downloadCsv.href = `/api/search?${params}&format=csv&download=1`;
    statusLine.textContent = data.results.length
      ? `Nalezeno ${data.results.length} přirozených výsledků pro „${data.query}“.`
      : `Pro „${data.query}“ Google nevrátil žádné přirozené výsledky.`;
    output.hidden = false;
  } catch (err) {
    statusLine.textContent = err.message;
  } finally {
    button.disabled = false;
  }
});

// textContent only: titles and snippets come from the web and must not be parsed as HTML.
function render(data) {
  list.replaceChildren(
    ...data.results.map((result) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = result.url;
      link.textContent = result.title;
      link.rel = 'noopener noreferrer';
      link.target = '_blank';
      const url = document.createElement('div');
      url.className = 'url';
      url.textContent = result.displayedUrl;
      const snippet = document.createElement('p');
      snippet.textContent = result.snippet;
      item.append(link, url, snippet);
      return item;
    }),
  );
}
