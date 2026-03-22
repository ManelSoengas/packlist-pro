import React, { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import { CheckCircle2, Circle, Copy, Download, FileJson, FileText, KeyRound, Mountain, Plus, RefreshCw, Trash2 } from 'lucide-react';

const DEFAULT_ITEMS = [
  { id: '1', text: "Botes d'alpinisme", checked: false, category: 'Calçat' },
  { id: '2', text: 'Casc de seguretat', checked: false, category: 'Seguretat' },
  { id: '3', text: 'Friends i tascons', checked: false, category: 'Escalada' },
  { id: '4', text: 'Corda dinàmica (60m)', checked: false, category: 'Escalada' },
  { id: '5', text: 'Piolet tècnic', checked: false, category: 'Eines' },
  { id: '6', text: 'Grampons', checked: false, category: 'Calçat' },
  { id: '7', text: 'Arnés', checked: false, category: 'Seguretat' },
  { id: '8', text: 'Sac de dormir (confort -10ºC)', checked: false, category: 'Acampada' },
  { id: '9', text: 'Roba tèrmica i capes', checked: false, category: 'Roba' },
  { id: '10', text: 'Farmaciola de primers auxilis', checked: false, category: 'Seguretat' },
];

const CATEGORY_OPTIONS = [
  'Personalitzat',
  'Calçat',
  'Seguretat',
  'Escalada',
  'Eines',
  'Acampada',
  'Roba',
  'Electrònica',
  'Menjar',
];

const STORAGE_KEY = 'packlist-pro-github';
const SESSION_KEY = 'packlist-pro-session-id';

function createSessionId() {
  return `alp-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36).slice(-4)}`;
}

function saveBlob(blob, filename) {
  if (typeof window === 'undefined') return;

  if (window.navigator && typeof window.navigator.msSaveOrOpenBlob === 'function') {
    window.navigator.msSaveOrOpenBlob(blob, filename);
    return;
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.position = 'fixed';
  anchor.style.left = '-9999px';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  saveBlob(blob, filename);
}

function buildPdfDocument(items, sessionId) {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 40;
  let y = margin;

  const grouped = items.reduce((acc, item) => {
    const key = item.category || 'Sense categoria';
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  function ensureSpace(required = 24) {
    if (y + required > pageHeight - margin) {
      pdf.addPage();
      y = margin;
    }
  }

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(22);
  pdf.text('PackList Pro', margin, y);
  y += 24;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(11);
  pdf.setTextColor(90, 102, 120);
  pdf.text(`Llista de material d'alpinisme · Sessió ${sessionId}`, margin, y);
  y += 26;

  Object.entries(grouped).forEach(([category, categoryItems]) => {
    ensureSpace(28);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12);
    pdf.setTextColor(29, 78, 216);
    pdf.text(category.toUpperCase(), margin, y);
    y += 18;

    categoryItems.forEach((item) => {
      const label = `${item.checked ? '[X]' : '[ ]'} ${item.text}`;
      const lines = pdf.splitTextToSize(label, pageWidth - margin * 2 - 8);
      ensureSpace(lines.length * 14 + 8);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(11);
      pdf.setTextColor(15, 23, 42);
      pdf.text(lines, margin, y);
      y += lines.length * 14;
    });

    y += 10;
  });

  ensureSpace(20);
  pdf.setFontSize(10);
  pdf.setTextColor(100, 116, 139);
  pdf.text(`Exportat el ${new Date().toLocaleString('ca-ES')}`, margin, y);

  return pdf;
}

export default function App() {
  const [items, setItems] = useState([]);
  const [newItemText, setNewItemText] = useState('');
  const [newCategory, setNewCategory] = useState('Personalitzat');
  const [copied, setCopied] = useState(false);
  const [filter, setFilter] = useState('Totes');
  const [search, setSearch] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedSession = localStorage.getItem(SESSION_KEY) || createSessionId();
    localStorage.setItem(SESSION_KEY, storedSession);
    setSessionId(storedSession);

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : null;
      setItems(Array.isArray(parsed?.items) && parsed.items.length ? parsed.items : DEFAULT_ITEMS);
    } catch {
      setItems(DEFAULT_ITEMS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!loading) {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          sessionId,
          items,
          updatedAt: new Date().toISOString(),
        })
      );
    }
  }, [items, sessionId, loading]);

  const categories = useMemo(() => {
    const set = new Set(items.map((item) => item.category).filter(Boolean));
    return ['Totes', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'ca'))];
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesFilter = filter === 'Totes' || item.category === filter;
      const matchesSearch = item.text.toLowerCase().includes(search.toLowerCase());
      return matchesFilter && matchesSearch;
    });
  }, [items, filter, search]);

  const progress = items.length ? Math.round((items.filter((item) => item.checked).length / items.length) * 100) : 0;

  const groupedItems = useMemo(() => {
    return filteredItems.reduce((acc, item) => {
      const key = item.category || 'Sense categoria';
      if (!acc[key]) acc[key] = [];
      acc[key].push(item);
      return acc;
    }, {});
  }, [filteredItems]);

  function addItem(e) {
    e.preventDefault();
    const text = newItemText.trim();
    if (!text) return;

    setItems((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        text,
        checked: false,
        category: newCategory,
      },
    ]);
    setNewItemText('');
    setNewCategory('Personalitzat');
  }

  function toggleItem(id) {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item)));
  }

  function deleteItem(id) {
    setItems((current) => current.filter((item) => item.id !== id));
  }

  function resetList() {
    setItems(DEFAULT_ITEMS);
    setFilter('Totes');
    setSearch('');
  }

  async function copySessionId() {
    try {
      await navigator.clipboard.writeText(sessionId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      alert('No s’ha pogut copiar l’ID de sessió.');
    }
  }

  function exportJson() {
    try {
      const payload = JSON.stringify(
        {
          sessionId,
          items,
          exportedAt: new Date().toISOString(),
        },
        null,
        2
      );

      downloadFile(`packlist-pro-${sessionId}.json`, payload, 'application/json');
    } catch (error) {
      console.error('JSON export error:', error);
      alert(`No s’ha pogut descarregar el JSON: ${error instanceof Error ? error.message : 'error desconegut'}`);
    }
  }

  function exportPdf() {
    try {
      const pdf = buildPdfDocument(items, sessionId);
      const blob = pdf.output('blob');
      saveBlob(blob, `packlist-pro-${sessionId}.pdf`);
    } catch (error) {
      console.error('PDF export error:', error);
      alert(`No s’ha pogut generar el PDF: ${error instanceof Error ? error.message : 'error desconegut'}`);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <RefreshCw className="h-12 w-12 animate-spin text-blue-600 mb-4" />
        <p className="text-slate-500 font-medium">Carregant PackList Pro...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-[28px] shadow-2xl overflow-hidden border border-slate-100">
          <header className="bg-slate-900 text-white p-8">
            <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
              <div>
                <div className="flex items-center gap-3 mb-3">
                  <Mountain className="text-blue-400 h-8 w-8" />
                  <h1 className="text-3xl font-extrabold tracking-tight">PackList Pro</h1>
                </div>
                <p className="text-slate-300 max-w-2xl">
                  Una alternativa preparada per publicar a GitHub: sense Firebase, amb persistència local, exportació i el mateix to visual net i alpí.
                </p>
                <p className="text-slate-400 text-xs mt-2 max-w-2xl">
                  Nota: en alguns entorns incrustats o previews dins d’iframes, el navegador pot bloquejar la descàrrega encara que el codi sigui correcte. En una build normal a GitHub Pages o Vercel ha de funcionar.
                </p>
              </div>

              <div className="flex gap-2 self-start">
                <button
                  type="button"
                  onClick={exportJson}
                  className="bg-slate-800 hover:bg-slate-700 border border-slate-700 p-2.5 rounded-xl transition-colors"
                  title="Exporta JSON"
                >
                  <FileJson className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={exportPdf}
                  className="bg-blue-600 hover:bg-blue-500 p-2.5 rounded-xl transition-colors"
                  title="Descarrega PDF"
                >
                  <FileText className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="grid md:grid-cols-[1.2fr_0.8fr] gap-4 mt-6">
              <div className="bg-slate-800/60 p-4 rounded-2xl border border-slate-700">
                <p className="text-[10px] uppercase font-bold tracking-[0.18em] text-slate-500 mb-2">ID de sessió</p>
                <div className="flex items-center justify-between gap-3">
                  <code className="text-blue-300 text-xs sm:text-sm font-mono truncate">{sessionId}</code>
                  <button onClick={copySessionId} className="text-slate-400 hover:text-white transition-colors" title="Copia ID">
                    {copied ? <CheckCircle2 className="h-5 w-5 text-emerald-400" /> : <Copy className="h-5 w-5" />}
                  </button>
                </div>
                <p className="text-slate-400 text-xs mt-3">
                  Aquesta versió desa les dades al navegador. Pots compartir l’ID com a referència, però no és un sistema de sincronització remota.
                </p>
              </div>

              <div className="bg-slate-800/60 p-4 rounded-2xl border border-slate-700">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[10px] uppercase font-bold tracking-[0.18em] text-slate-500">Progrés</p>
                  <span className="text-blue-300 text-sm font-semibold">{progress}%</span>
                </div>
                <div className="w-full h-3 rounded-full bg-slate-700 overflow-hidden">
                  <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${progress}%` }} />
                </div>
                <p className="text-slate-400 text-xs mt-3">
                  {items.filter((item) => item.checked).length} de {items.length} elements completats.
                </p>
              </div>
            </div>
          </header>

          <main className="p-6 md:p-8">
            <form onSubmit={addItem} className="grid md:grid-cols-[1fr_180px_auto] gap-3 mb-6">
              <input
                value={newItemText}
                onChange={(e) => setNewItemText(e.target.value)}
                placeholder="Afegeix material..."
                className="w-full border border-slate-200 rounded-2xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500"
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="border border-slate-200 rounded-2xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                {CATEGORY_OPTIONS.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              <button className="bg-blue-600 text-white px-4 py-3 rounded-2xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 flex items-center justify-center gap-2 font-semibold">
                <Plus className="h-5 w-5" />
                Afegir
              </button>
            </form>

            <div className="grid md:grid-cols-[1fr_220px_auto] gap-3 mb-8">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cerca material..."
                className="border border-slate-200 rounded-2xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500"
              />
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="border border-slate-200 rounded-2xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={resetList}
                className="border border-slate-200 bg-white hover:bg-slate-50 rounded-2xl px-4 py-3 font-semibold text-slate-700 transition-colors"
              >
                Reinicia
              </button>
            </div>

            <div className="space-y-6">
              {Object.keys(groupedItems).length === 0 ? (
                <div className="border border-dashed border-slate-300 rounded-3xl p-10 text-center bg-slate-50">
                  <KeyRound className="h-10 w-10 mx-auto text-slate-300 mb-3" />
                  <p className="font-semibold text-slate-700">No hi ha resultats</p>
                  <p className="text-sm text-slate-500 mt-1">Prova una altra cerca o canvia el filtre de categoria.</p>
                </div>
              ) : (
                Object.entries(groupedItems).map(([category, categoryItems]) => (
                  <section key={category}>
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="text-sm font-extrabold uppercase tracking-[0.18em] text-slate-400">{category}</h2>
                      <span className="text-xs font-semibold text-slate-400">{categoryItems.length} elements</span>
                    </div>

                    <div className="space-y-3">
                      {categoryItems.map((item) => (
                        <div
                          key={item.id}
                          className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${
                            item.checked
                              ? 'bg-slate-50 border-slate-100 opacity-70'
                              : 'bg-white border-slate-200 shadow-sm'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleItem(item.id)}
                            className="flex items-center gap-4 flex-1 text-left"
                          >
                            {item.checked ? (
                              <CheckCircle2 className="text-emerald-500 h-5 w-5 shrink-0" />
                            ) : (
                              <Circle className="text-slate-300 h-5 w-5 shrink-0" />
                            )}
                            <div>
                              <div className={`font-semibold text-slate-700 ${item.checked ? 'line-through' : ''}`}>{item.text}</div>
                              <div className="text-xs text-slate-400 mt-0.5">{item.category}</div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => deleteItem(item.id)}
                            className="text-slate-300 hover:text-red-500 p-2 transition-colors"
                            title="Elimina element"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>
                ))
              )}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

