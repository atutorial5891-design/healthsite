#!/usr/bin/env python3
"""Turn guide.md (the communication training guide) into plan-data.js for this page.

Run from this folder after changing guide.md:  python3 build_data.py
"""
import html
import json
import re
from pathlib import Path

HERE = Path(__file__).parent
# Wording that differs on the page, because the page shows some things in another place
ON_PAGE = [
    ('at the end of the Daily topics tab', 'in the Today tab'),
    ('either here or on the Communication Lab page of your health site', 'either on this page or in the document'),
    ('Friday, and the four questions below', 'Friday, and the four questions in the Plan tab'),
]
DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']


# ── Markdown to HTML (only what the guide uses) ──────────────────────────────
def inline(s):
    s = html.escape(s, quote=False)
    s = re.sub(r'\[([^\]]+)\]\((https?://[^)\s]+)\)',
               r'<a href="\2" target="_blank" rel="noopener">\1</a>', s)
    return re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)


def cells(line):
    return [c.strip() for c in line.strip().strip('|').split('|')]


def to_html(md):
    out, lines, i = [], md.strip('\n').split('\n'), 0
    while i < len(lines):
        ln = lines[i]
        if not ln.strip():
            i += 1
        elif ln.startswith('```'):
            j = i + 1
            while not lines[j].startswith('```'):
                j += 1
            out.append('<pre class="prompt">' + html.escape('\n'.join(lines[i + 1:j]), quote=False) + '</pre>')
            i = j + 1
        elif ln.startswith('|'):
            j = i
            while j < len(lines) and lines[j].startswith('|'):
                j += 1
            head, rows = cells(lines[i]), [cells(r) for r in lines[i + 2:j]]
            out.append('<div class="tw"><table><thead><tr>' + ''.join(f'<th scope="col">{inline(h)}</th>' for h in head)
                       + '</tr></thead><tbody>' + ''.join('<tr>' + ''.join(
                           f'<td data-label="{html.escape(head[k])}">{inline(c)}</td>' for k, c in enumerate(r)) + '</tr>' for r in rows)
                       + '</tbody></table></div>')
            i = j
        elif ln.startswith('#'):
            n = len(ln) - len(ln.lstrip('#'))
            out.append(f'<h{n}>{inline(ln[n:].strip())}</h{n}>')
            i += 1
        elif re.match(r'(- \[ \] |- |\d+\. )', ln):
            kind = 'check' if ln.startswith('- [ ] ') else 'ul' if ln.startswith('- ') else 'ol'
            pat = {'check': r'- \[ \] ', 'ul': r'- ', 'ol': r'\d+\. '}[kind]
            items = []
            while i < len(lines) and re.match(pat, lines[i]):
                items.append(re.sub('^' + pat, '', lines[i]))
                i += 1
            if kind == 'check':
                out.append('<ul class="checks">' + ''.join(
                    f'<li><label><input type="checkbox" data-check="setup-{k}"> <span>{inline(t)}</span></label></li>' for k, t in enumerate(items)) + '</ul>')
            else:
                out.append(f'<{kind}>' + ''.join(f'<li>{inline(t)}</li>' for t in items) + f'</{kind}>')
        else:
            out.append(f'<p>{inline(ln)}</p>')
            i += 1
    return '\n'.join(out)


# ── Reading the guide ────────────────────────────────────────────────────────
def split(md, level):
    """{heading: body} for every heading of this level."""
    mark, out, name = '#' * level + ' ', {}, None
    for ln in md.split('\n'):
        if ln.startswith(mark):
            name = ln[len(mark):].strip()
            out[name] = []
        elif name is not None:
            out[name].append(ln)
    return {k: '\n'.join(v).strip() for k, v in out.items()}


def table(md, n=0):
    """Rows of the n-th table as lists of raw cell text."""
    found, cur = [], []
    for ln in md.split('\n') + ['']:
        if ln.startswith('|'):
            cur.append(ln)
        elif cur:
            found.append([cells(r) for r in cur[2:]])
            cur = []
    return found[n]


def steps(md):
    return [inline(re.sub(r'^\d+\. ', '', ln)) for ln in md.split('\n') if re.match(r'\d+\. ', ln)]


def grows(md):
    m = re.search(r'\*\*How it grows:\*\* (.+)', md)
    return inline(m.group(1)) if m else ''


def weeks_in(text):
    m = re.search(r'Weeks? (\d+)(?:–(\d+))?', text)
    a = int(m.group(1))
    return [a, int(m.group(2) or a)]


def quoted(s):
    return re.findall(r'“[^”]*”', s)


def main():
    guide = (HERE / 'guide.md').read_text(encoding='utf-8')
    for old, new in ON_PAGE:
        assert old in guide, old
        guide = guide.replace(old, new)
    tabs = split(guide, 1)
    plan = split(tabs['Communication training guide'], 2)
    topics = split(tabs['Daily topics'], 3)
    grammar = split(tabs['Grammar and phrases'], 2)
    media = split(tabs['Videos and AI tools'], 2)
    six = split(plan['The six days'], 3)

    pat = {int(r[0]): r for r in table(grammar['Weekly grammar patterns'])}
    phr = {int(r[0]): r for r in table(grammar['Weekly ready phrases'])}
    past = {r[0]: r[1] for r in table(grammar['Past forms for Week 3'])}
    road = {int(r[0]): r for r in table(plan['12-week plan'])}
    clear = {int(r[0]): r for r in table(next(v for k, v in six.items() if k.startswith('Tuesday')))}
    surprise = {int(a): b.strip() for a, b in re.findall(r'^- Week (\d+) question\n+ +(.+)$', tabs['Daily topics'], flags=re.M)}

    phases = [[weeks_in(k), k] for k in split(tabs['Daily topics'], 2) if k.startswith('Weeks ')]
    assert len(phases) == 3
    weeks = []
    for n in range(1, 13):
        head = next(k for k in topics if k.startswith(f'Week {n}:'))
        rows = {r[0]: {'topic': r[1], 'start': r[2]} for r in table(topics[head])}
        assert list(rows) == DAYS, head
        weeks.append({
            'n': n, 'heading': head, 'title': re.sub(r'\s*\(.*\)$', '', head.split(':', 1)[1].strip()),
            'length': road[n][1], 'takes': int(road[n][2]), 'grammar': road[n][3],
            'pattern': pat[n][1], 'say': pat[n][2], 'not': pat[n][3], 'units': pat[n][4],
            'phrasesFor': phr[n][1], 'phrases': phr[n][2].split(' · '),
            'clear': {'focus': clear[n][1], 'with': clear[n][2]},
            'topics': rows, 'surprise': surprise.get(n, ''),
        })
        assert len(weeks[-1]['phrases']) == 5, n

    days = {}
    glance = {r[0]: r for r in table(plan['Week at a glance'])}
    for d in DAYS:
        body = next(v for k, v in six.items() if k.startswith(d))
        days[d] = {'skill': glance[d][1], 'drill': glance[d][2], 'fixes': glance[d][3], 'steps': steps(body), 'grows': grows(body)}

    videos = []
    for when, link, who, why in table(media['Videos']):
        m = re.match(r'\[(.+)\]\((.+)\)', link)
        videos.append({'weeks': weeks_in(when), 'day': when.split(', ')[1], 'title': m.group(1), 'url': m.group(2), 'from': who, 'why': why})

    prompts = re.findall(r'```text\n(.+?)\n```', plan['Practice partners'], flags=re.S)
    assert len(prompts) == 3
    fri = next(v for k, v in six.items() if k.startswith('Friday'))
    mon = next(v for k, v in six.items() if k.startswith('Monday'))
    start = split(plan['Before Week 1'], 3)['Starting test']

    data = {
        'weeks': weeks, 'days': days, 'videos': videos, 'prompts': prompts,
        'session': {r[0]: inline(r[2]) for r in table(plan['Daily session'])},
        'four': table(plan['How to speak on any topic']),
        'change': table(mon), 'frames': table(fri), 'past': past,
        'startingTest': [re.sub(r'^\d+\. ', '', ln) for ln in start.split('\n') if re.match(r'\d+\. ', ln)],
        'before': to_html(plan['Before Week 1']),
        'plan': [[k, to_html(v)] for k, v in plan.items() if k != 'Before Week 1'],
        'examples': to_html(tabs['Examples']),
        'planIntro': to_html(tabs['Communication training guide'].split('\n## ')[0]),
        'grammarIntro': to_html(tabs['Grammar and phrases'].split('\n## ')[0]),
        'phases': phases,
        'topicsIntro': to_html(tabs['Daily topics'].split('\n## ')[0]),
        'grammarTab': [[k, to_html(v)] for k, v in grammar.items()],
        'media': to_html(tabs['Videos and AI tools']),
    }
    text = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    (HERE / 'plan-data.js').write_text('/* Made by build_data.py from guide.md. Do not edit by hand. */\nwindow.SPEAKING_PLAN = ' + text + ';\n', encoding='utf-8')
    print('weeks', len(weeks), '· topics', sum(len(w['topics']) for w in weeks), '· phrases', sum(len(w['phrases']) for w in weeks),
          '· videos', len(videos), '· surprise questions', len(surprise))


if __name__ == '__main__':
    main()
