import { q } from '../db';

export const images = {
  'images.list': async (a: { type: string; id: string }) =>
    q(`SELECT id,label,name,thumb,created_at::text FROM images WHERE owner_type=$1 AND owner_id=$2 ORDER BY id`, [a.type, String(a.id)]),
  'images.get': async (a: { id: number }) => (await q(`SELECT id,label,name,data FROM images WHERE id=$1`, [a.id]))[0] || null,
  'images.add': async (a: { type: string; id: string; label?: string; name?: string; thumb: string; data: string }) => {
    if (!['product', 'contract'].includes(a.type) || !a.id) throw new Error('ប្រភេទរូបភាពមិនត្រឹមត្រូវ');
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(a.data || '')) throw new Error('ឯកសារមិនមែនរូបភាព');
    if (a.data.length > 2_500_000) throw new Error('រូបភាពធំពេក (អតិបរមា ~1.8MB)');
    const n = (await q(`SELECT count(*)::int n FROM images WHERE owner_type=$1 AND owner_id=$2`, [a.type, String(a.id)]))[0].n;
    if (n >= 20) throw new Error('រូបភាពច្រើនពេក (អតិបរមា ២០)');
    const r = await q(`INSERT INTO images(owner_type,owner_id,label,name,thumb,data) VALUES($1,$2,$3,$4,$5,$6) RETURNING id`, [a.type, String(a.id), a.label || '', (a.name || '').slice(0, 120), a.thumb || '', a.data]);
    return { id: r[0].id };
  },
  'images.delete': async (a: { id: number }) => { await q(`DELETE FROM images WHERE id=$1`, [a.id]); return true; },
};
