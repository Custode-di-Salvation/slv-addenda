"""Prova: genera elenco.json (Demoni + alcuni oggetti del negozio) da specie.json."""
import json, pathlib
qui = pathlib.Path(__file__).parent
specie = json.loads((qui.parent / 'src/_data/specie.json').read_text('utf8'))
sito = 'https://slv-addenda.netlify.app'
voci = []
for sp in specie:
    if sp['slug'] != 'demoni':
        continue
    for campo, tipo in (('poteri', 'Potere'), ('caratteristiche', 'Caratteristica'), ('avversioni', 'Avversione')):
        for v in sp.get(campo) or []:
            st = {k: x for k, x in (v.get('stats') or {}).items() if x}
            if v.get('requisito'):
                st = {'requisito': v['requisito'], **st}
            corpo = v.get('body') or ''.join((v.get('lore') or []) + (v.get('mech') or []))
            voci.append({'n': v['nome'], 'c': f"{sp['nome']} · {tipo}", 's': st, 'd': corpo,
                         'u': f"{sito}/specie/{sp['slug']}/#{v['id']}"})
for o in json.loads((qui / 'oggetti-prova.json').read_text('utf8')):
    voci.append({**o, 'c': 'Negozio · ' + o['c'], 'u': 'https://salvation.forumcommunity.net/?pag=shop'})
(qui / 'elenco.json').write_text(json.dumps(voci, ensure_ascii=False, separators=(',', ':')), 'utf8')
print(len(voci), 'voci;', [v['n'] for v in voci]); print([v['s'] for v in voci][:3])
