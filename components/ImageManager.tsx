'use client';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { api, toast } from '@/lib/client';
import { compressImage } from '@/lib/img';

type Item = { id?: number; label: string; name: string; thumb: string; data?: string };
export type ImageManagerHandle = { flush: (ownerId: string) => Promise<void>; pending: () => number };

const ImageManager = forwardRef<ImageManagerHandle, { type: 'product' | 'contract'; id?: string | null; labels?: string[]; title?: string; canDelete?: boolean }>(
  function ImageManager({ type, id, labels, title = 'រូបភាព', canDelete = true }, ref) {
    const [items, setItems] = useState<Item[]>([]);
    const [queue, setQueue] = useState<Item[]>([]);
    const [label, setLabel] = useState(labels?.[0] || '');
    const [busy, setBusy] = useState(false);
    const [view, setView] = useState<{ src: string; name: string } | null>(null);
    const file = useRef<HTMLInputElement>(null);

    const load = useCallback(async () => {
      if (!id) return;
      try { setItems(await api('images.list', { type, id })); } catch { /* */ }
    }, [id, type]);
    useEffect(() => { load(); }, [load]);

    useImperativeHandle(ref, () => ({
      pending: () => queue.length,
      flush: async (ownerId: string) => {
        for (const it of queue) await api('images.add', { type, id: ownerId, label: it.label, name: it.name, thumb: it.thumb, data: it.data });
        setQueue([]);
      },
    }), [queue, type]);

    const pick = async (files: FileList | null) => {
      if (!files || !files.length) return;
      setBusy(true);
      try {
        for (const f of Array.from(files)) {
          const c = await compressImage(f);
          if (id) { await api('images.add', { type, id, label, name: c.name, thumb: c.thumb, data: c.data }); }
          else setQueue((q) => [...q, { label, name: c.name, thumb: c.thumb, data: c.data }]);
        }
        if (id) await load();
      } catch (e: any) { toast(e.message || 'បញ្ចូលរូបភាពមិនបាន', 'err'); }
      setBusy(false);
      if (file.current) file.current.value = '';
    };
    const open = async (it: Item) => {
      if (it.data) return setView({ src: it.data, name: it.name });
      try { const r: any = await api('images.get', { id: it.id }); setView({ src: r.data, name: it.name || it.label }); } catch (e: any) { toast(e.message, 'err'); }
    };
    const remove = async (it: Item, qi?: number) => {
      if (qi !== undefined) return setQueue((q) => q.filter((_, i) => i !== qi));
      if (!confirm('លុបរូបភាពនេះ?')) return;
      try { await api('images.delete', { id: it.id }); await load(); } catch (e: any) { toast(e.message, 'err'); }
    };
    const all: { it: Item; qi?: number }[] = [...items.map((it) => ({ it })), ...queue.map((it, qi) => ({ it, qi }))];
    return (
      <div className="rounded-xl border border-slate-200 p-3">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <div className="font-head text-sm text-brand-dark">📷 {title} <span className="text-sm font-normal text-slate-500">({all.length})</span></div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {labels?.length ? <select className="inp !w-auto !py-1" value={label} onChange={(e) => setLabel(e.target.value)}>{labels.map((l) => <option key={l}>{l}</option>)}</select> : null}
            <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => pick(e.target.files)} />
            <button type="button" className="btn btn-blue !py-1" disabled={busy} onClick={() => file.current?.click()}>{busy ? 'កំពុងផ្ទុក...' : '＋ ជ្រើសរូបភាព (ច្រើនបាន)'}</button>
          </div>
        </div>
        {!id && queue.length ? <div className="mb-2 text-sm text-amber-700">រូបភាពនឹងត្រូវរក្សាទុកពេលចុច «រក្សាទុក»</div> : null}
        {all.length ? (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
            {all.map(({ it, qi }, k) => (
              <div key={(it.id ?? 'q') + '-' + k} className="group relative overflow-hidden rounded-lg border bg-slate-50">
                <button type="button" onClick={() => open(it)} className="block aspect-square w-full"><img src={it.thumb} alt={it.name} className="h-full w-full object-cover" /></button>
                {it.label ? <div className="truncate bg-black/55 px-1 text-center text-[0.7rem] text-white">{it.label}</div> : null}
                {canDelete ? <button type="button" onClick={() => remove(it, qi)} className="absolute right-1 top-1 hidden h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-sm text-white group-hover:flex" title="លុប">✕</button> : null}
              </div>
            ))}
          </div>
        ) : <div className="py-3 text-center text-slate-400">មិនទាន់មានរូបភាព</div>}
        {view ? (
          <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-black/80 p-4" onClick={() => setView(null)}>
            <img src={view.src} alt={view.name} className="max-h-[85vh] max-w-full rounded-lg object-contain" />
            <div className="mt-2 flex gap-2">
              <a className="btn btn-green" href={view.src} download={view.name || 'image.jpg'} onClick={(e) => e.stopPropagation()}>⬇ ទាញយក</a>
              <button className="btn btn-light">បិទ</button>
            </div>
          </div>
        ) : null}
      </div>
    );
  });
export default ImageManager;
