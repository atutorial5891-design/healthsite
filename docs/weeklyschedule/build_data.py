#!/usr/bin/env python3
"""Rebuilds plan-data.js (the landing-page day planner) from the training guides.

Run from anywhere:  python3 docs/weeklyschedule/build_data.py
Source of truth:    docs/weeklyschedule/training-guide.md (days, order, minutes)
                    docs/*workout/training-guide.md       (exercises)
"""
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.dirname(HERE)
SITE = os.path.dirname(DOCS)


def read(p):
    return open(p, encoding='utf8').read()


MD = {k: read(f'{DOCS}/{d}/training-guide.md') for k, d in {
    'back': 'backworkout', 'chest': 'chestworkout', 'forearm': 'forearmworkout',
    'neck': 'neckworkout', 'shoulder': 'shoulderworkout', 'week': 'weeklyschedule'}.items()}
GUIDE = {
    'back': ('Back training guide', 'docs/backworkout/training-guide.html'),
    'chest': ('Chest and triceps training guide', 'docs/chestworkout/training-guide.html'),
    'forearm': ('Forearm and finger training guide', 'docs/forearmworkout/training-guide.html'),
    'neck': ('Neck training guide', 'docs/neckworkout/training-guide.html'),
    'shoulder': ('Shoulder training guide', 'docs/shoulderworkout/training-guide.html'),
    'week': ('Weekly training schedule', 'docs/weeklyschedule/training-guide.html')}


def section(md, heading):
    m = re.search(r'^(#{2,3}) ' + re.escape(heading) + r'[^\n]*\n(.*?)(?=^#{2,3} |\Z)', md, re.S | re.M)
    assert m, heading
    return m.group(2)


def rows(text):
    t = [[c.strip() for c in l.strip().strip('|').split('|')] for l in text.splitlines() if l.startswith('|')]
    assert len(t) > 2
    return t[0], t[2:]


def steps(text):
    out = []
    for l in text.splitlines():
        m = re.match(r'\d+\. (.*)', l)
        if m:
            b = re.match(r'\*\*(.+?):\*\* (.*)', m.group(1))
            out.append([b.group(1), b.group(2)] if b else ['', m.group(1)])
    return out


def split(cell):
    m = re.match(r'(.+?) \((.*)\)$', cell, re.S)
    return (m.group(1), m.group(2)) if m else (cell, '')


# ---- demo videos: taken from the exercise library, only where it is the same exercise ----
VIDEO = {}
cur = None
for l in read(f'{SITE}/library/index.html').splitlines():
    m = re.match(r"\s+\{ name: (['\"])(.+?)\1, group: '(\w+)'", l)
    if m:
        cur = m.group(2)
    v = re.search(r"\bvideo: '([^']+)'", l)
    if v and cur:
        VIDEO.setdefault(cur, v.group(1)); cur = None
    v = re.search(r"\{ url: '([^']+)', title: '([^']+)'", l)
    if v:
        VIDEO.setdefault('title:' + v.group(2), v.group(1))
SAME = {
    'Lat pulldown': 'Lat Pulldown', 'Seated cable row': 'Seated Cable Row', 'Romanian deadlift': 'Romanian Deadlift (DB)',
    'Face pull': 'Face Pull', 'Band or cable external rotation': 'title:Band external rotations',
    'Single-arm dumbbell row': 'Single-Arm DB Row', 'Hammer curl': 'Hammer Curl', 'Side plank': 'Side Plank',
    'Bench press': 'Flat Bench Press', 'Incline dumbbell press': 'Incline DB Press', 'Pec-deck fly': 'title:Pec deck chest fly',
    'Triceps pushdown': 'Triceps Pushdown', 'Overhead cable triceps extension': 'title:Overhead cable triceps extension',
    'Dumbbell wrist curl': 'Wrist Curl', 'Dumbbell reverse wrist curl': 'Reverse Wrist Curl',
    'Band finger extension': 'title:Finger / wrist extensor work (rubber bands)',
    'Dumbbell shoulder press': 'DB Shoulder Press', 'Dumbbell lateral raise': 'DB Lateral Raise',
    'Leg press': 'Leg Press', 'Seated hamstring curl': 'Seated Hamstring Curl', 'Leg extension': 'Leg Extension',
    'Hip abduction': 'Hip Abduction Machine', 'Hip adduction': 'Hip Adduction Machine',
    'Standing calf raise': 'Standing Calf Raise', 'Seated calf raise': 'Seated Calf Raise', 'Tibialis raise': 'Tibialis Raise',
    'Hip thrust': 'Hip Thrust', 'Low step-up': 'Low Step-up', 'Dead bug': 'Dead Bug', 'Pallof press': 'Pallof Press',
    'Hip flexor march': 'Hip Flexor March & Lunge Stretch', 'Single-leg balance': 'Single-Leg Balance',
    'Short-foot exercise': 'title:Short-foot exercise (arch strength)',
    'Toe yoga': 'title:Toe strength: arch lift, toe spread, toe yoga',
    'Banded ankle eversion and inversion': 'title:4-way ankle band strengthening',
    'Half-kneeling hip flexor stretch': 'title:Half-kneeling hip flexor stretch', 'Seated chin tuck': 'Chin Tuck'}


def item(name, how='', muscles='', dose='', rest='', alt=''):
    d = dict(name=name, how=how, muscles=muscles, dose=dose, rest=rest)
    if alt:
        d['alt'] = list(split(alt))
    if name in SAME:
        d['video'] = VIDEO[SAME[name]]          # KeyError here = the library entry was renamed
    return d


def table(md, heading):
    head, body = rows(section(md, heading))
    i = {h: n for n, h in enumerate(head)}
    ex = 'Exercise' if 'Exercise' in i else 'Stretch'
    dose = 'Sets × reps' if 'Sets × reps' in i else 'Sets × hold'
    out = []
    for r in body:
        n, how = split(r[i[ex]])
        out.append(item(n, how, r[i['Muscles']], r[i[dose]], r[i['Rest']] if 'Rest' in i else '',
                        r[i['Alternative']] if 'Alternative' in i else ''))
    return out


W = MD['week']
small = {(r[0].split(' (')[0], r[1]): r[2] for r in rows(section(W, 'Core, hip flexors, foot and ankle'))[1]}


def take(cell, start, dose, name=None, muscles=''):
    """One exercise out of a 'What to do' cell; fails if the wording there has changed."""
    m = re.search(re.escape(start) + r', ' + re.escape(dose) + r'(?: \((.*?)\))?(?=\.|$|, then)', cell)
    assert m, (start, dose, cell)
    return item(name or start, (m.group(1) or ''), muscles, dose)


foot = small[('Foot and ankle', 'Wednesday')]
sun = small[('Foot and ankle', 'Sunday, at home')]
short_foot = take(foot, 'Short-foot exercise', '2 × 10, 5 s hold', muscles='Arch of the foot')
balance = take(foot, 'Single-leg balance', '2 × 30 s per leg', muscles='Ankle and foot stabilisers')
assert sun.startswith('Short-foot exercise and single-leg balance as above, then toe yoga')
toe = item('Toe yoga', re.search(r'toe yoga, 10 per foot \((.*)\)', sun).group(1), 'Toe muscles', '10 per foot')
ank = re.search(r'Banded ankle eversion \(outwards\) and inversion \(inwards\), (1 × 15 each per foot) \((.*)\)', foot)
ankle = item('Banded ankle eversion and inversion', ank.group(2), 'Outer and inner ankle', ank.group(1))

BLOCKS = {
    'back and biceps, session a': dict(kind='main', g='back', items=table(MD['back'], 'Session A'), warm=steps(section(MD['back'], 'How to run each session'))[:3]),
    'back and biceps, session b': dict(kind='main', g='back', items=table(MD['back'], 'Session B'), warm=steps(section(MD['back'], 'How to run each session'))[:3]),
    'chest and triceps, session a': dict(kind='main', g='chest', items=table(MD['chest'], 'Session A'), warm=steps(section(MD['chest'], 'How to run each session'))[:3]),
    'chest and triceps, session b': dict(kind='main', g='chest', items=table(MD['chest'], 'Session B'), warm=steps(section(MD['chest'], 'How to run each session'))[:3]),
    'legs a with knee work': dict(kind='main', g='week', a='#legs-a-wednesday', items=table(W, 'Legs A'), warm=steps(section(W, 'Leg days'))),
    'legs b with knee work': dict(kind='main', g='week', a='#legs-b-saturday', items=table(W, 'Legs B'), warm=steps(section(W, 'Leg days'))),
    'neck strength': dict(kind='small', g='neck', items=table(MD['neck'], 'Strength routine'), warm=steps(section(MD['neck'], 'How to run it'))[1:3], order=[s[1] for s in steps(section(MD['neck'], 'Strength routine'))]),
    'forearm and finger strength': dict(kind='small', g='forearm', items=table(MD['forearm'], 'Strength routine'), warm=steps(section(MD['forearm'], 'How to run it'))[1:3], order=[s[1] for s in steps(section(MD['forearm'], 'Strength routine'))]),
    'shoulder strength': dict(kind='small', g='shoulder', items=table(MD['shoulder'], 'Strength routine'), warm=steps(section(MD['shoulder'], 'How to run it'))[1:3]),
    'core|Monday': dict(kind='small', g='week', a='#small-routines', items=[take(small[('Core', 'Monday')], 'Dead bug', '2 × 8–10 per side', muscles='Deep abs')]),
    'core|Thursday': dict(kind='small', g='week', a='#small-routines', items=[take(small[('Core', 'Thursday')], 'Pallof press', '2 × 10 per side', muscles='Abs, obliques')]),
    'hip flexors': dict(kind='small', g='week', a='#small-routines', items=[take(small[('Hip flexors', 'Wednesday')], 'Hip flexor march', '2 × 10 per leg', muscles='Hip flexors')]),
    'foot and ankle|Wednesday': dict(kind='small', g='week', a='#small-routines', items=[short_foot, balance, ankle]),
    'foot and ankle|Sunday': dict(kind='small', g='week', a='#small-routines', items=[short_foot, balance, toe]),
    'face': dict(kind='small', g='week', a='#face', items=[item(r[0], r[1]) for r in rows(section(W, 'Face'))[1]]),
    'neck stretches': dict(kind='stretch', g='neck', a='#stretch-routine', items=table(MD['neck'], 'Stretch routine')),
    'forearm stretches': dict(kind='stretch', g='forearm', a='#stretch-routine', items=table(MD['forearm'], 'Stretch routine')),
    'shoulder stretches': dict(kind='stretch', g='shoulder', a='#stretch-routine', items=table(MD['shoulder'], 'Stretch routine')),
    'leg and hip stretches': dict(kind='stretch', g='week', a='#leg-and-hip-stretches-10-min-wednesday-and-saturday', items=table(W, 'Leg and hip stretches')),
    'back and arm stretches': dict(kind='stretch', g='week', a='#back-and-arm-stretches-5-min-monday-and-thursday', items=table(W, 'Back and arm stretches')),
}
TITLE = {'Monday': 'Back and biceps', 'Tuesday': 'Chest and triceps', 'Wednesday': 'Legs and knees', 'Thursday': 'Back and biceps',
         'Friday': 'Chest and triceps', 'Saturday': 'Legs and shoulders', 'Sunday': 'Rest and light home routines'}

# Easier start: the note is shown only while the guide still says so
def tip(md, words, note):
    assert words in md, words
    return note


BLOCKS['legs a with knee work']['tip'] = BLOCKS['legs b with knee work']['tip'] = tip(
    W, 'do two sets of every leg exercise with 3–4 reps in reserve', 'Do two sets of every exercise, with 3–4 reps in reserve.')
BLOCKS['neck strength']['tip'] = tip(MD['neck'], 'For the first two weeks, do each pair only once', 'Do each pair only once.')
BLOCKS['shoulder strength']['tip'] = tip(MD['shoulder'], 'For the first two weeks, do two sets of each instead of three', 'Do two sets of each instead of three.')

for k in BLOCKS:
    if k.split('|')[0] in ('core', 'hip flexors', 'foot and ankle', 'forearm and finger strength'):
        BLOCKS[k]['tip'] = tip(W, 'Do one set of any core, hip flexor, foot or forearm exercise that is new to you.', 'Do one set of anything that is new to you.')

assert 'If you bench press alone with no safety bars, use the chest press machine instead of the barbell.' in MD['chest']
bench = BLOCKS['chest and triceps, session a']['items'][0]
assert bench['name'] == 'Bench press'
bench['alt'] = ['Chest press machine', 'use this if you bench press alone with no safety bars']

used, days, blocks = set(), [], {}


def parts(day, cell):
    out = []
    for name, mins in re.findall(r'(.+?) \((\d+)\)(?:, |$)', cell):
        k = name.lower()
        if k not in BLOCKS:
            k = f'{k}|{day}'
        assert k in BLOCKS, k
        used.add(k)
        if k not in blocks:
            b = BLOCKS[k]
            title = 'Core' if name.lower() == 'core' else name[0].upper() + name[1:]
            gname, gurl = GUIDE[b['g']]
            blocks[k] = dict(title=title, kind=b['kind'], guide=gname, url=gurl + b.get('a', ''),
                             warm=b.get('warm', []), order=b.get('order', []), tip=b.get('tip', ''), items=b['items'])
        out.append([k, int(mins)])
    return out


for d, gym, gt, home, ht in rows(section(W, 'Week at a glance'))[1]:
    g, h = parts(d, gym), parts(d, home)
    assert sum(m for _, m in g) == int(gt.split()[0]) and sum(m for _, m in h) == int(ht.split()[0]), d
    days.append(dict(day=d, title=TITLE[d], gym=g, home=h))
assert len(days) == 7 and used == set(BLOCKS), set(BLOCKS) - used

# Questions people type that are not an exercise: answered in the words of the schedule
M = {t: x for t, x in steps(section(W, 'Making it work'))}
URL = GUIDE['week'][1]
walk = re.search(r'walk briskly for 150 minutes a week.*?the day before them\.', section(W, 'Week at a glance')).group(0)
answers = [
    dict(words=['cardio', 'walk', 'walking', 'run', 'runs', 'running', 'jog', 'jogging', 'cycling', 'cycle', 'treadmill', 'steps'], title='Walking and running', text=walk[0].upper() + walk[1:], url=URL + '#week-at-a-glance'),
    dict(words=['deload', 'easy', 'lighter'], title='Easy week', text=M['Easy week'], url=URL + '#making-it-work'),
    dict(words=['missed', 'miss', 'skip', 'skipped'], title='Missed a day or a routine', text=M['Missed day'] + ' ' + M['Missed small routine'][0].upper() + M['Missed small routine'][1:], url=URL + '#making-it-work'),
    dict(words=['short', 'busy', 'quick'], title='Short of time', text=M['Short of time'], url=URL + '#making-it-work'),
    dict(words=['pain', 'sore', 'soreness', 'hurt', 'hurts', 'injury'], title='Pain or soreness', text='Check the signs under When to cut back in the weekly schedule, and under When to stop in each guide.', url=URL + '#when-to-cut-back')]
assert re.search(r'^## When to cut back', W, re.M)

date = re.search(r'^(\w+ \d+, \d+) ·', W, re.M).group(1)
with open(f'{HERE}/plan-data.js', 'w', encoding='utf8') as f:
    f.write('// Generated by build_data.py from the training guides. Edit the guides, not this file.\n')
    f.write('window.WEEKLY_PLAN = ' + json.dumps(dict(updated=date, days=days, blocks=blocks, answers=answers), ensure_ascii=False, indent=1) + ';\n')
n = sum(len(blocks[k]['items']) for d in days for k, _ in d['gym'] + d['home'])
print(len(blocks), 'routines,', n, 'entries across the week,', sum('video' in i for b in blocks.values() for i in b['items']), 'linked videos')
