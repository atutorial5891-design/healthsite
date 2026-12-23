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
    'back': 'backworkout', 'chest': 'chestworkout', 'forearm': 'forearmworkout', 'leg': 'legworkout',
    'neck': 'neckworkout', 'shoulder': 'shoulderworkout', 'week': 'weeklyschedule'}.items()}
GUIDE = {
    'back': ('Back training guide', 'docs/backworkout/training-guide.html'),
    'chest': ('Chest and triceps training guide', 'docs/chestworkout/training-guide.html'),
    'forearm': ('Forearm and finger training guide', 'docs/forearmworkout/training-guide.html'),
    'leg': ('Leg training guide', 'docs/legworkout/training-guide.html'),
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
# Not linked: overhead cable triceps extension (the library's video uses a high pulley; the plan uses a low one)
SAME = {
    'Lat pulldown': 'Lat Pulldown', 'Seated cable row': 'Seated Cable Row', 'Romanian deadlift': 'Romanian Deadlift (DB)',
    'Face pull': 'Face Pull', 'Band or cable external rotation': 'title:Band external rotations',
    'Single-arm dumbbell row': 'Single-Arm DB Row', 'Hammer curl': 'Hammer Curl', 'Side plank': 'Side Plank',
    'Bench press': 'Flat Bench Press', 'Incline dumbbell press': 'Incline DB Press', 'Pec-deck fly': 'title:Pec deck chest fly',
    'Triceps pushdown': 'Triceps Pushdown',
    'Dumbbell wrist curl': 'Wrist Curl', 'Dumbbell reverse wrist curl': 'Reverse Wrist Curl',
    'Band finger extension': 'title:Finger / wrist extensor work (rubber bands)',
    'Dumbbell shoulder press': 'DB Shoulder Press', 'Dumbbell lateral raise': 'DB Lateral Raise',
    'Leg press': 'Leg Press', 'Seated hamstring curl': 'Seated Hamstring Curl', 'Leg extension': 'Leg Extension',
    'Hip abduction': 'Hip Abduction Machine', 'Hip adduction': 'Hip Adduction Machine',
    'Standing calf raise': 'Standing Calf Raise', 'Seated calf raise': 'Seated Calf Raise', 'Tibialis raise': 'Tibialis Raise',
    'Hip thrust': 'Hip Thrust', 'Low step-up': 'Low Step-up', 'Dead bug': 'Dead Bug', 'Pallof press': 'Pallof Press', 'Cable crunch': 'Cable Crunch', 'Reverse crunch': 'Reverse Crunch',
    'Hip flexor march': 'Hip Flexor March & Lunge Stretch', 'Single-leg balance': 'Single-Leg Balance',
    'Short-foot exercise': 'title:Short-foot exercise (arch strength)',
    'Toe yoga': 'title:Toe strength: arch lift, toe spread, toe yoga',
    'Toe spread': 'title:Toe strength: arch lift, toe spread, toe yoga', 'Towel toe curl': 'title:Towel toe curls',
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
core_day = [r[0] for r in rows(section(W, 'Core and abs'))[1]]
CORE = {d: [i for i, x in zip(table(W, 'Core and abs'), core_day) if x == d] for d in ('Monday', 'Thursday')}
assert sum(map(len, CORE.values())) == len(core_day)


# ---- legs: everything comes from the leg guide ----
L = MD['leg']


def bullets(text):
    return dict(re.match(r'- \*\*(.+?):\*\* (.*)', l).groups() for l in text.splitlines() if l.startswith('- '))


SWAP = {re.sub(r' \([AB]\)$', '', r[0]): [['At the gym', r[1]], ['At home', r[2]]] for r in rows(section(L, 'Alternatives for Legs A and Legs B'))[1]}
FORM = bullets(section(L, 'Form points that protect your joints'))
FORM_FOR = {'Leg press': 'Leg press', 'Seated hamstring curl': 'Leg extension and hamstring curl', 'Leg extension': 'Leg extension and hamstring curl',
            'Hip abduction': 'Hip abduction and adduction', 'Hip adduction': 'Hip abduction and adduction', 'Hip thrust': 'Hip thrust',
            'Low step-up': 'Step-ups', 'Standing calf raise': 'Calf raises', 'Seated calf raise': 'Calf raises'}
EVERY = ['Knees', 'Bands', 'Speed and breathing']      # apply to the whole session, not one exercise
assert set(FORM) == set(FORM_FOR.values()) | set(EVERY), 'the form points in the leg guide have changed'


def legs(heading):
    items = table(L, heading)
    for i in items:
        i['alts'] = SWAP[i['name']]
        if i['name'] in FORM_FOR:
            i['tip'] = FORM[FORM_FOR[i['name']]]
    return items


LEG_A, LEG_B = legs('Legs A'), legs('Legs B')
assert {i['name'] for i in LEG_A + LEG_B} == set(SWAP)
LEG_WARM = steps(section(L, 'How to run each session'))[:4]
assert LEG_WARM[-1][0] == 'Warm-up set'
LEG_FORM = [[k, FORM[k]] for k in EVERY]
FOOT_T = 'Hip, foot, ankle and toe routine'
foot_head, foot_rows = rows(section(L, FOOT_T))
FOOT = {d: [i for i, r in zip(table(L, FOOT_T), foot_rows) if d in r[foot_head.index('Days')]] for d in ('Wednesday', 'Sunday')}
assert FOOT['Wednesday'][0]['name'] == 'Hip flexor march'
# The schedule lists the same exercises in the same order as the leg guide
for r, items in zip(rows(section(W, 'Leg days'))[1], [LEG_A, FOOT['Wednesday'], LEG_B, FOOT['Sunday']]):
    assert r[2].lower() == ', '.join(i['name'] for i in items).lower(), r

WALK = {r[0]: r for r in rows(section(W, 'Walking and stairs'))[1]}


def walk(name):
    _, _, setting, how = WALK[name]
    return dict(kind='walk', g='week', a='#walking-and-stairs', items=[item(name, how, '', setting)])


# Pranayama and meditation: not gym time. The videos come from the schedule; every one must also be on its library card.
LIB = read(f'{SITE}/library/index.html')
MIND = {}
for r in rows(section(W, 'How to do each practice'))[1]:
    n, sub = split(r[0])
    slug = re.sub(r'[^a-z0-9]+', '-', n.lower()).strip('-')
    links = re.findall(r'\[([^\]]+)\]\(([^)]+)\)', r[3])
    card = re.search(r"name: '" + re.escape(n) + r"', group: 'mind'.*?\n    \},?\n", LIB, re.S)
    assert links and card and all(u in card.group(0) for _, u in links), n
    MIND[n] = dict(item(n, r[2], sub[:1].upper() + sub[1:], r[1] + ' min'), videos=[list(x) for x in links], lib='library/#ex-' + slug)


def mind(*names):
    return dict(kind='mind', g='week', a='#pranayama-and-meditation', items=[MIND[n] for n in names])


BLOCKS = {
    'back and biceps, session a': dict(kind='main', g='back', items=table(MD['back'], 'Session A'), warm=steps(section(MD['back'], 'How to run each session'))[:3]),
    'back and biceps, session b': dict(kind='main', g='back', items=table(MD['back'], 'Session B'), warm=steps(section(MD['back'], 'How to run each session'))[:3]),
    'chest and triceps, session a': dict(kind='main', g='chest', items=table(MD['chest'], 'Session A'), warm=steps(section(MD['chest'], 'How to run each session'))[:3]),
    'chest and triceps, session b': dict(kind='main', g='chest', items=table(MD['chest'], 'Session B'), warm=steps(section(MD['chest'], 'How to run each session'))[:3]),
    'legs a with knee work': dict(kind='main', g='leg', a='#legs-a-wednesday', items=LEG_A, warm=LEG_WARM, form=LEG_FORM),
    'legs b with knee work': dict(kind='main', g='leg', a='#legs-b-saturday', items=LEG_B, warm=LEG_WARM, form=LEG_FORM),
    'neck strength': dict(kind='small', g='neck', items=table(MD['neck'], 'Strength routine'), warm=steps(section(MD['neck'], 'How to run it'))[1:3], order=[s[1] for s in steps(section(MD['neck'], 'Strength routine'))]),
    'forearm and finger strength': dict(kind='small', g='forearm', items=table(MD['forearm'], 'Strength routine'), warm=steps(section(MD['forearm'], 'How to run it'))[1:3], order=[s[1] for s in steps(section(MD['forearm'], 'Strength routine'))]),
    'lateral raise': dict(kind='small', g='shoulder', a='#weekly-plan', items=[i for i in table(MD['shoulder'], 'Strength routine') if i['name'] == 'Dumbbell lateral raise'],
                          warm=[['Warm-up set', '10 reps at about half your working weight']]),
    'shoulder strength': dict(kind='small', g='shoulder', items=table(MD['shoulder'], 'Strength routine'), warm=steps(section(MD['shoulder'], 'How to run it'))[1:3]),
    'core and abs|Monday': dict(kind='small', g='week', a='#core-and-abs', items=CORE['Monday']),
    'core and abs|Thursday': dict(kind='small', g='week', a='#core-and-abs', items=CORE['Thursday']),
    'hip flexors': dict(kind='small', g='leg', a='#hip-foot-ankle-and-toe-routine', items=FOOT['Wednesday'][:1]),
    'foot and ankle|Wednesday': dict(kind='small', g='leg', a='#hip-foot-ankle-and-toe-routine', items=FOOT['Wednesday'][1:]),
    'foot and ankle|Sunday': dict(kind='small', g='leg', a='#hip-foot-ankle-and-toe-routine', items=FOOT['Sunday']),
    'face': dict(kind='small', g='week', a='#face', items=[item(r[0], r[1]) for r in rows(section(W, 'Face'))[1]]),
    'stairs': walk('Stairs'), 'incline walk': walk('Incline walk'), 'easy walk': walk('Easy walk'), 'long walk': walk('Long walk'),
    'pranayama': mind('Belly breathing', 'Anulom Vilom', 'Bhramari'), 'breath meditation': mind('Breath meditation'), 'yoga nidra': mind('Yoga nidra'),
    'neck stretches': dict(kind='stretch', g='neck', a='#stretch-routine', items=table(MD['neck'], 'Stretch routine')),
    'forearm stretches': dict(kind='stretch', g='forearm', a='#stretch-routine', items=table(MD['forearm'], 'Stretch routine')),
    'shoulder stretches': dict(kind='stretch', g='shoulder', a='#stretch-routine', items=table(MD['shoulder'], 'Stretch routine')),
    'leg and hip stretches': dict(kind='stretch', g='leg', a='#main-stretches-10-min-wednesday-and-saturday', items=table(L, 'Main stretches')),
    'foot and hip stretches': dict(kind='stretch', g='leg', a='#home-stretches-8-min-sunday', items=table(L, 'Home stretches')),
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

BLOCKS['lateral raise']['tip'] = tip(MD['shoulder'], 'and two sets of Tuesday’s raise', 'Do two sets instead of three.')
assert len(BLOCKS['lateral raise']['items']) == 1 and 'then 3 × 12–15 with the dumbbells you use on Saturday' in MD['shoulder']
assert 'Before the raises, 10 reps at about half your working weight' in MD['shoulder']

for k in BLOCKS:
    if k.split('|')[0] in ('core and abs', 'hip flexors', 'foot and ankle', 'forearm and finger strength'):
        BLOCKS[k]['tip'] = tip(W, 'Do one set of any core, hip flexor, foot or forearm exercise that is new to you.', 'Do one set of anything that is new to you.')

first = {t: x for t, x in steps(section(W, 'Walking and stairs'))}['First four weeks']
BLOCKS['stairs']['tip'] = tip(first, 'in weeks 1 and 2, do 2 climbs', 'Do 2 climbs. In weeks 3 and 4, do 3.')
BLOCKS['incline walk']['tip'] = tip(first, 'keep the Tuesday and Friday walks to 25 minutes', 'Keep the Tuesday and Friday walks to 25 minutes.')

soft = {t: x for t, x in steps(section(W, 'How to do each practice'))}
BLOCKS['pranayama']['tip'] = tip(soft['First two weeks'], 'breathe out for 4 s instead of 6 s. In Bhramari, hum only for as long as is comfortable', 'In belly breathing and Anulom Vilom, breathe out for 4 s instead of 6 s. In Bhramari, hum only for as long as is comfortable.')
BLOCKS['breath meditation']['tip'] = tip(soft['First two weeks'], 'Meditate for 5 minutes and stop the video there', 'Meditate for 5 minutes and stop the video there.')

assert 'If you bench press alone with no safety bars, use the chest press machine instead of the barbell.' in MD['chest']
bench = BLOCKS['chest and triceps, session a']['items'][0]
assert bench['name'] == 'Bench press'
bench['alt'] = ['Chest press machine', 'use this if you bench press alone with no safety bars']

# Tips and heart-rate targets: shown inside each routine and in the tips section
TIPS = {}
for l in section(W, 'Tips for each workout').splitlines():
    m = re.match(r'- \*\*(.+?):\*\* (.*)', l)
    if m:
        TIPS[m.group(1)] = re.split(r'(?<=\.) (?=[A-Z])', m.group(2))
GENERAL = ['Every strength session', 'Rest and recovery', 'Desk days']


def tips_for(k):
    if BLOCKS[k]['kind'] == 'stretch':
        return 'Stretches'
    if BLOCKS[k]['kind'] == 'mind':
        return 'Pranayama and meditation'
    for start, t in [('back', 'Back and biceps'), ('chest', 'Chest and triceps'), ('legs', 'Legs and knees'), ('shoulder', 'Shoulders'), ('lateral', 'Shoulders'), ('neck', 'Neck'),
                     ('forearm', 'Forearms and fingers'), ('core', 'Core and hip flexors'), ('hip', 'Core and hip flexors'), ('foot', 'Foot and ankle'), ('stairs', 'Stairs')]:
        if k.startswith(start):
            return t
    return 'Walking' if BLOCKS[k]['kind'] == 'walk' else ''


for k in BLOCKS:
    BLOCKS[k]['tips'] = tips_for(k)
assert {b['tips'] for b in BLOCKS.values()} - {''} | set(GENERAL) == set(TIPS), 'a tips group and a routine no longer match'

for names, _, bpm, feel in rows(section(W, 'Heart health'))[1]:
    for name in names.lower().split(' and '):
        BLOCKS[name]['heart'] = [bpm, feel]
assert all('heart' in b for b in BLOCKS.values() if b['kind'] == 'walk')

# Suggestions for leg days: shown openly on the routine they belong to, and as a card in the tips section
SUG = bullets(section(W, 'Suggestions for leg days'))
SUG_FOR = {
    'legs a with knee work': ['Machine missing or busy', 'Very sore legs', 'Sore knee'],
    'legs b with knee work': ['Machine missing or busy', 'More calf size', 'Very sore legs', 'Sore knee'],
    'foot and ankle|Sunday': ['Short of time on Sunday'], 'stairs': ['Very sore legs'], 'foot and hip stretches': ['Short of time on Sunday', 'One tight area'],
    'leg and hip stretches': ['One tight area']}
DAY_NOTE = {'Sunday': 'Order on Sunday'}      # shown at the top of the day
assert set(SUG) == {s for l in SUG_FOR.values() for s in l} | set(DAY_NOTE.values()), 'the suggestions in the schedule have changed'
for k, l in SUG_FOR.items():
    BLOCKS[k]['suggest'] = [[s, SUG[s]] for s in l]
TIPS = {t: x for g, l in TIPS.items() for t, x in [(g, l)] + ([('Suggestions for leg days', [f'{s}: {y}' for s, y in SUG.items()])] if g == 'Legs and knees' else [])}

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
            title = name[0].upper() + name[1:]
            gname, gurl = GUIDE[b['g']]
            blocks[k] = dict(title=title, kind=b['kind'], guide=gname, url=gurl + b.get('a', ''),
                             warm=b.get('warm', []), form=b.get('form', []), suggest=b.get('suggest', []), order=b.get('order', []), tip=b.get('tip', ''), tips=b['tips'], heart=b.get('heart', []), items=b['items'])
        out.append([k, int(mins)])
    return out


calm, starts = {}, {}
for ds, time, practice, tot in rows(section(W, 'Pranayama and meditation'))[1]:
    a, b = [int(h) * 60 + int(m) for h, m in re.findall(r'(\d+):(\d+)', time)]
    for d in ds.split(', '):
        p = parts(d, practice)
        assert b - a == int(tot.split()[0]) == sum(m for _, m in p), (d, time, tot)
        t = a
        for k, m in p:
            assert m == sum(int(i['dose'].split()[0]) for i in blocks[k]['items']), (d, k)
            starts.setdefault(k, {}).setdefault(f'{t // 60}:{t % 60:02d} {time[-2:]}', []).append(d[:3])
            t += m
        calm[d] = dict(time=time, items=p)

for d, gym, gt, home, ht, walks in rows(section(W, 'Week at a glance'))[1]:
    g, h, w = parts(d, gym), parts(d, home), parts(d, walks)
    for k, m in w:      # the minutes must agree with the Walking and stairs table
        assert re.search(re.escape(d) + r'[^.:]*: ' + str(m) + r'\b', WALK[blocks[k]['title']][1]), (d, k, m)
    assert sum(m for _, m in g) == int(gt.split()[0]) and sum(m for _, m in h) == int(ht.split()[0]), d
    days.append(dict(day=d, title=TITLE[d], gym=g, home=h, walk=w, mind=calm.get(d)))
    if d in DAY_NOTE:
        days[-1]['note'] = [DAY_NOTE[d], SUG[DAY_NOTE[d]]]
# The leg guide gives the same minutes as the schedule
LEG_MIN = {r[0].split(',')[0]: [int(x) for x in re.findall(r'\((\d+)\)', r[1])] for r in rows(section(L, 'Weekly plan'))[1]}
for d in days:
    if d['day'] in LEG_MIN:
        got = [m for k, m in d['gym'] + d['home'] if d['gym'] and [k, m] in d['gym'] or blocks[k]['guide'] == GUIDE['leg'][0]]
        assert got == LEG_MIN[d['day']], (d['day'], got, LEG_MIN[d['day']])
# The library cards show the same times and minutes
for k, at in starts.items():
    when = ' · '.join(', '.join(ds) + ' ' + t for t, ds in at.items())
    for i in blocks[k]['items']:
        card = re.search(r"name: '" + re.escape(i['name']) + r"', group: 'mind'.*", LIB).group(0)
        assert f"dose: '{i['dose']}', when: '{when}'" in card, (i['name'], when, 'differs in library/index.html')
assert set(calm) <= {d['day'] for d in days}
assert len(days) == 7 and used == set(BLOCKS), set(BLOCKS) - used

# Questions people type that are not an exercise: answered in the words of the schedule
M = {t: x for t, x in steps(section(W, 'Making it work'))}
URL = GUIDE['week'][1]
T = {t: x for t, x in steps(section(W, 'Walking and stairs'))}
heart = [l for l in section(W, 'Heart health').splitlines() if l and not l.startswith('|')]
SORE = [x for x in TIPS['Rest and recovery'] if x.startswith('Muscle soreness')]
assert len(SORE) == 1
SIGNS = section(W, 'When to cut back')
signs = [list(x) for x in bullets('\n'.join(l for l in SIGNS.splitlines() if l.startswith('- **'))).items()]
stop = re.search(r'^Stop training and get help[^\n]*$', SIGNS, re.M).group(0)
assert len(signs) == 4
SORE_WORDS = ['sore', 'soreness', 'pain', 'painful', 'hurt', 'hurts', 'hurting', 'ache', 'aching', 'aches']
ABS = [x for x in TIPS['Core and hip flexors'] if x.startswith('Your abs show')]
assert len(ABS) == 1
CRUNCH = re.search(r'^If a crunch hurts[^\n]*$', section(W, 'Core and abs'), re.M).group(0)
# all: every group of words must be matched; these come first
answers = [
    dict(all=[['knee', 'knees', 'kneecap'], SORE_WORDS], title='Sore knee', text=SUG['Sore knee'], url=URL + '#when-to-cut-back'),
    dict(all=[['crunch', 'crunches'], SORE_WORDS], title='Crunches that hurt', text=CRUNCH, url=URL + '#core-and-abs'),
    dict(all=[['abs', 'ab', 'belly', 'stomach'], ['visible', 'show', 'showing', 'see', 'fat', 'flat']], title='Making your abs show', text=ABS[0], url=URL + '#tips-for-each-workout'),
    dict(all=[['calf', 'calves'], ['size', 'bigger', 'big', 'grow', 'growth', 'larger']], title='More calf size', text=SUG['More calf size'], url=URL + '#suggestions-for-leg-days'),
    dict(all=[['machine', 'machines', 'equipment'], ['busy', 'missing', 'taken', 'broken', 'without', 'no']], title='Machine missing or busy', text=SUG['Machine missing or busy'] + ' Open an exercise in the plan to see its swap.', url=URL + '#suggestions-for-leg-days'),
    dict(words=['sore', 'soreness', 'doms', 'aching', 'ache'], title='Muscle soreness', text=SORE[0] + ' If your legs are very sore: ' + SUG['Very sore legs'], url=URL + '#suggestions-for-leg-days'),
    dict(words=['swap', 'swaps', 'alternative', 'alternatives', 'substitute', 'substitutes', 'suggestion', 'suggestions'], title='Swaps and suggestions', text='Open an exercise in the plan to see its swap. ' + 'If a leg machine is missing or busy: ' + SUG['Machine missing or busy'] + ' If a knee is sore: ' + SUG['Sore knee'] + ' For more calf size: ' + SUG['More calf size'], url=URL + '#suggestions-for-leg-days'),
    dict(words=['heart', 'pulse', 'bpm', 'zone', 'cholesterol', 'resting'], title='Heart health', text=heart[0] + ' ' + heart[2], url=URL + '#heart-health'),
    dict(words=['run', 'runs', 'running', 'jog', 'jogging', 'cycling', 'cycle', 'bike'], title='Running or cycling', text=T['Running or cycling'], url=URL + '#walking-and-stairs'),
    dict(words=['speed', 'effort', 'pace', 'faster'], title='How hard to walk', text=T['Effort'] + ' ' + T['Moving up'][0].upper() + T['Moving up'][1:], url=URL + '#walking-and-stairs'),
    dict(words=['kapalbhati', 'kapalabhati', 'bhastrika', 'kumbhaka', 'dizzy', 'dizziness'], title='Keep the breathing gentle', text=soft['Keep it gentle'] + ' ' + soft['Fast breathing'], url=URL + '#pranayama-and-meditation'),
    dict(words=['mood', 'sad', 'depressed', 'depression', 'worry', 'worried', 'panic', 'counsellor'], title='When to get help', text=soft['When to get help'], url=URL + '#pranayama-and-meditation'),
    dict(words=['deload', 'easy', 'lighter'], title='Easy week', text=M['Easy week'], url=URL + '#making-it-work'),
    dict(words=['missed', 'miss', 'skip', 'skipped'], title='Missed a day or a routine', text=M['Missed day'] + ' ' + M['Missed small routine'][0].upper() + M['Missed small routine'][1:], url=URL + '#making-it-work'),
    dict(words=['short', 'busy', 'quick'], title='Short of time', text=M['Short of time'], url=URL + '#making-it-work'),
    dict(words=['pain', 'painful', 'hurt', 'hurts', 'hurting', 'injury', 'injured', 'sprain', 'sprained', 'swollen', 'swelling', 'clot', 'throbbing', 'numb', 'numbness', 'urine', 'emergency', 'ambulance',
                'doctor', 'physio', 'physiotherapist', 'breathless', 'breathlessness', 'faint', 'fainting', 'locks', 'stop', 'warning', 'signs'], title='Pain and warning signs', text=stop, list=signs, url=URL + '#when-to-cut-back')]

# Library cards: which exercises are in the weekly plan, on which days and with which sets
CARDS = {}


def card(name, day, dose):
    assert re.search(r"\{ name: (['\"])" + re.escape(name) + r"\1, group: '", LIB), name
    at = CARDS.setdefault(name, [])
    same = [x for x in at if x[1] == dose]
    if not same:
        at.append([[day], dose])
    elif day not in same[0][0]:
        same[0][0].append(day)


IN_WARM = {'terminal knee extension': 'Terminal Knee Extension (band)', '90/90 hip rotations': '90/90 Hip Rotations', 'bird-dogs': 'Bird Dog'}
for d in days:
    for k, _ in d['gym'] + d['home']:
        for i in blocks[k]['items']:
            if i['name'] in SAME and not SAME[i['name']].startswith('title:'):
                card(SAME[i['name']], d['day'], i['dose'])
        for _, x in blocks[k]['warm']:
            for words, name in IN_WARM.items():
                if words in x:
                    card(name, d['day'], 'in the warm-up')
        if blocks[k]['title'] == 'Foot and ankle':      # its exercises are videos on this one card
            card('Ankle & foot stabilisers', d['day'], 'foot and ankle routine')
assert set(IN_WARM.values()) <= set(CARDS)

date = re.search(r'^(\w+ \d+, \d+)\b', W, re.M).group(1)
with open(f'{HERE}/plan-data.js', 'w', encoding='utf8') as f:
    f.write('// Generated by build_data.py from the training guides. Edit the guides, not this file.\n')
    f.write('window.WEEKLY_PLAN = ' + json.dumps(dict(updated=date, days=days, blocks=blocks, answers=answers, tips=TIPS, cards=CARDS), ensure_ascii=False, indent=1) + ';\n')
n = sum(len(blocks[k]['items']) for d in days for k, _ in d['gym'] + d['home'] + d['walk'] + (d['mind'] or {'items': []})['items'])
print(len(blocks), 'routines,', n, 'entries across the week,', sum('video' in i for b in blocks.values() for i in b['items']), 'linked videos')
