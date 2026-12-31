"""Put the topic links of the lecturer's hadith on the full original texts.

Owner decision (2026-12-22, replaces the display part of the 2026-10-28 rule): a hadith Anas Sheikh Akrim cites is
shown in full from our books, with its grade and its explanation, not in the wording of the lecture. Each lecture row
was matched by hand to a published row of the same hadith (ORIGINALS), or has none (NO_ORIGINAL).

The lecture rows themselves are hidden by backend/prisma/taxonomy/hidden-quotes.yaml (reasons lecture-wording and
lecture-no-original), which takes effect with the API deploy. This tool only moves what points at the matched ones:
  - a topic link moves to the original; when the original is already linked to that topic the lecture's link is
    removed, and a link that nobody had reviewed yet is accepted (the lecture's link was);
  - a saved text («المحفوظات») moves the same way.
«وجه التذكير» (reminderAngle) is never written: a moved link carries its own line unchanged, and an original that was
linked already keeps the line it has.
The links of a row with no original stay as they are: the row is hidden, and they return with it.

Every touched row is journalled in "ImportChange" (batch below), so --revert puts it all back. One transaction.

Usage: DB_URL=... python3 -I link-to-originals.py            prints the plan, writes nothing
       DB_URL=... python3 -I link-to-originals.py --apply
       DB_URL=... python3 -I link-to-originals.py --revert
A Neon address goes over its HTTPS endpoint; any other address goes through psql. The address is read from the
environment and never printed.
"""
import json, os, subprocess, sys, urllib.request

BATCH = '2026-12-anas-originals'
PROVIDER = 'lecture:anas-sheikh-akrim'
VIDEO = '4EkrbmmIlno'
PUBLISHABLE = ('SAHIHAYN', 'AUTO_SAHIHAYN', 'SUNAN_TAHQIQ', 'AHMAD_TAHQIQ', 'HADEETHENC')

# Lecture key -> the published row of the same hadith.
ORIGINALS = {
    'abdullah-ibn-amr': '45b1e31c-d127-4d73-9470-e98d11ab5ad9',
    'ad-din-yusr': 'e3795bf0-20bf-4219-b66f-e7dda8052161',
    'adwamuha-wa-in-qall': '5996265e-4ec4-4a82-8785-2cec52227933',
    'ahabb-al-bilad': '48f4b522-7885-4035-9449-822d9ae503f6',
    'ahl-ad-duthur': 'c13f91c6-41bd-45e7-8cdc-d9e1e06ee073',
    'ajz-kasal': '93284592-5190-405a-9c38-02a5cb4a5b73',
    'al-jalis': 'd5191849-7fbc-43c4-927f-2ae0e3814c22',
    'amarahum-bima-yutiqun': '20c2c7a3-bc04-4d2b-8faf-e39e450e5941',
    'awsani-khalili': '93f7d1ab-b6f7-4521-bae8-f37cc1ff06a2',
    'baghi-kalb': 'e5fa25f5-57b7-4cd4-91fd-fa174893101d',
    'dhat-ad-din': '298d4307-e8fa-41b7-9acb-3cbd7a3444b5',
    'fard-as-salat-khamsin': '089243bb-90e6-4ecf-8f09-9138dd29c9ef',
    'hirra': 'de403bdc-3847-4ef3-8379-c36e05f1450c',
    'husn-al-khuluq': '289231ee-b7c3-41e0-9d9c-edd05402e265',
    'ibn-abbas-rabbani': 'a04264ca-1fd3-43c6-8f7f-c08b5167788e',
    'ikhlas-thuluth': '98c611a0-cafb-40c0-9372-68184af94098',
    'ilm-la-yanfa': '90ba4574-9fb4-45c3-acb1-f928be6fec66',
    'iman-yakhlaq': 'fb7df701-6f29-4808-8b92-a26b174cd030',
    'imatat-al-adha': '6c0f4d3d-f525-4863-929b-ee2fec71b45c',
    'la-tahqiranna': 'd41a254a-e3ef-4e72-9b14-c3e59e75519b',
    'ma-amartukum': '1e3a5443-bd14-4601-8d32-5457c67e6b10',
    'ma-tutiqun': 'a9420ace-5dd9-46f8-a1c7-f0f2c59310a8',
    'man-nama-an-salat': 'c26d3591-d64b-4c90-88be-f35fe1597904',
    'mithqal-khardal': 'f52178a3-4b4f-49aa-ab86-1aa479c1deb9',
    'mumin-qawi': '0a9e289f-b43c-4a09-bf1b-3d83ded510c1',
    'qatil-al-mia': '54a25248-fe71-4117-8127-cf518d3c8c04',
    'salman-abu-darda': '7fc062e0-eeba-45c9-bbfb-65a6d29b1988',
    'shiqq-tamra': '8110f27f-fb97-4cfd-a11b-c25d133bd53d',
    'umar-wasiyya': '4e40ffbe-3968-48c4-877e-1db9b7a68830',
    'ushr-salatihi': 'b09c4857-eb96-43e9-bc9b-421060d267c3',
    'warathat-al-anbiya': 'dc2b3af0-1d8c-4f80-a5e0-397a9efd0d03',
    'yatakhawwaluna': '22225325-73e1-46b2-8e5d-7c08d5320b2f',
}

# One story told in two hadith: the topic's own part of it. (key, link table, topic slug) -> row.
BY_TOPIC = {
    ('abdullah-ibn-amr', 'GoodDeedQuote', 'quran'): '3a3c7b6c-3e4b-40d0-9a93-872d4e64a094',
}

# No published row of the same text: the lecture row is hidden and nothing replaces it.
NO_ORIGINAL = {
    'awwidu-abna-akum': 'not found as a saying of Ibn Masud; the near ones are Abu Hurayra and an ungraded hadith of Muawiya',
    'hanifiyya-samha': 'graded only by al-Albani, or ungraded; al-Bukhari has another wording without a chain',
    'harith-hammam': 'ungraded; the first half alone is in Muslim 2132',
    'jiran-imra-atan': 'graded only by al-Albani, or ungraded',
    'matin-awghil': 'all six rows are ungraded',
    'tabassum-sadaqa': 'graded hasan by HadeethEnc, but our only copy is an unverified OCR text',
}

LINK_TABLES = {'GoodDeedQuote': ('goodDeedId', 'GoodDeed'), 'SinQuote': ('sinId', 'Sin')}


def lit(value):
    return "'" + str(value).replace("'", "''") + "'"


def neon(url, statements):
    host = 'api.' + url.split('@', 1)[1].split('/', 1)[0].split(':', 1)[0].split('.', 1)[1]
    body = json.dumps({'queries': [{'query': s, 'params': []} for s in statements]}).encode()
    req = urllib.request.Request(f'https://{host}/sql', data=body, headers={
        'Neon-Connection-String': url, 'Content-Type': 'application/json',
        'Neon-Batch-Isolation-Level': 'Serializable'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return [x['rows'] for x in json.load(r)['results']]


def psql(url, statements):
    script = 'begin isolation level serializable;\n' + ';\n'.join(statements) + ';\ncommit;\n'
    r = subprocess.run(['psql', '-X', '-qtA', '-v', 'ON_ERROR_STOP=1', '-d', url], input=script,
                       capture_output=True, text=True)
    if r.returncode:
        sys.exit('psql: ' + r.stderr.replace(url, '<DB_URL>').strip())
    return r.stdout


def select(url, sql):
    wrapped = f"select coalesce(json_agg(x), '[]') as rows from ({sql}) x"
    if is_neon(url):
        rows = neon(url, [wrapped])[0][0]['rows']
        return json.loads(rows) if isinstance(rows, str) else rows
    return json.loads(psql(url, [wrapped]))


def write(url, statements):
    neon(url, statements) if is_neon(url) else psql(url, statements)


def is_neon(url):
    return '.neon.tech' in url


def journal(url):
    return select(url, f'select "quoteId", before, after from "ImportChange" where batch = {lit(BATCH)}')


def load(url):
    keys = ', '.join(lit(f'{VIDEO}:{k}') for k in [*ORIGINALS, *NO_ORIGINAL])
    lecture = {r['key']: r['id'] for r in select(url, f"""
        select id, split_part("externalId", ':', 2) as key from "Quote"
        where "apiProvider" = {lit(PROVIDER)} and "externalId" in ({keys})""")}
    missing = [k for k in [*ORIGINALS, *NO_ORIGINAL] if k not in lecture]
    if missing:
        sys.exit(f'lecture rows not in this database: {", ".join(missing)}')
    wanted = {*ORIGINALS.values(), *BY_TOPIC.values()}
    found = {r['id'] for r in select(url, f"""
        select id from "Quote" where id in ({', '.join(map(lit, wanted))})
          and grade in ('SAHIH', 'HASAN') and "gradeSource"::text in ({', '.join(map(lit, PUBLISHABLE))})
          and ("textSource" <> 'OCR' or "textVerifiedAt" is not null)
          and not exists (select 1 from "QuoteFlag" f where f."quoteId" = "Quote".id and f.status = 'OPEN' and f.severity = 'HIGH')""")}
    if wanted - found:
        sys.exit(f'originals missing or not publishable here: {", ".join(sorted(wanted - found))}')
    return lecture


def plan(url, lecture):
    """One entry per matched lecture row: the rows to move, to remove and to accept."""
    key_of = {lecture[k]: k for k in ORIGINALS}
    ids = ', '.join(map(lit, key_of))
    changes = {k: {'move': [], 'remove': [], 'accept': []} for k in ORIGINALS}
    for table, (col, topic) in LINK_TABLES.items():
        for link in select(url, f'select t.slug, to_jsonb(l) as row from "{table}" l join "{topic}" t on t.id = l."{col}" '
                                f'where l."quoteId" in ({ids}) order by l.id'):
            row, slug = link['row'], link['slug']
            key = key_of[row['quoteId']]
            target = BY_TOPIC.get((key, table, slug), ORIGINALS[key])
            there = select(url, f'select id, "reviewStatus" from "{table}" where "{col}" = {lit(row[col])} and "quoteId" = {lit(target)}')
            entry = {'table': table, 'topic': slug, 'to': target, 'row': row}
            if not there:
                changes[key]['move'].append(entry)
                continue
            if there[0]['reviewStatus'] == 'REJECTED':
                sys.exit(f'{key}: {target} was rejected for {slug}; decide this one by hand')
            changes[key]['remove'].append(entry)
            if there[0]['reviewStatus'] != 'ACCEPTED':
                changes[key]['accept'].append({'table': table, 'topic': slug, 'id': there[0]['id'], 'was': there[0]['reviewStatus']})
    for saved in select(url, f'select to_jsonb(f) as row from "Favorite" f where f."quoteId" in ({ids}) order by f.id'):
        row = saved['row']
        key = key_of[row['quoteId']]
        target = ORIGINALS[key]
        there = select(url, f'select id from "Favorite" where "userId" = {lit(row["userId"])} and "quoteId" = {lit(target)}')
        changes[key]['remove' if there else 'move'].append({'table': 'Favorite', 'topic': None, 'to': target, 'row': row})
    return changes


def apply_statements(lecture, changes):
    out = []
    for key, change in changes.items():
        for m in change['move']:
            out.append(f'update "{m["table"]}" set "quoteId" = {lit(m["to"])}{touched(m["table"])} where id = {lit(m["row"]["id"])}')
        for m in change['remove']:
            out.append(f'delete from "{m["table"]}" where id = {lit(m["row"]["id"])}')
        for a in change['accept']:
            out.append(f'update "{a["table"]}" set "reviewStatus" = \'ACCEPTED\', "updatedAt" = now() where id = {lit(a["id"])}')
        # Unique on (batch, quoteId): a second --apply at the same moment fails here and rolls back.
        out.append('insert into "ImportChange"(id, batch, "quoteId", before, after) values '
                   f'(gen_random_uuid()::text, {lit(BATCH)}, {lit(lecture[key])}, {lit(json.dumps(change, ensure_ascii=False))}::jsonb, '
                   f'{lit(json.dumps({"key": key, "original": ORIGINALS[key]}))}::jsonb)')
    return out


def revert_statements(rows):
    out = []
    for change in (r['before'] for r in rows):
        for m in change['move']:
            out.append(f'update "{m["table"]}" set "quoteId" = {lit(m["row"]["quoteId"])}{touched(m["table"])} where id = {lit(m["row"]["id"])}')
        for m in change['remove']:
            row = lit(json.dumps(m['row'], ensure_ascii=False))
            out.append(f'insert into "{m["table"]}" select * from jsonb_populate_record(null::"{m["table"]}", {row}::jsonb) on conflict do nothing')
        for a in change['accept']:
            out.append(f'update "{a["table"]}" set "reviewStatus" = {lit(a["was"])}::"LinkReviewStatus", "updatedAt" = now() where id = {lit(a["id"])}')
    out.append(f'delete from "ImportChange" where batch = {lit(BATCH)}')
    return out


def touched(table):
    return '' if table == 'Favorite' else ', "updatedAt" = now()'


def show(changes):
    totals = {'move': 0, 'remove': 0, 'accept': 0, 'saved': 0}
    for key, change in changes.items():
        parts = []
        for verb, word in (('move', 'move'), ('remove', 'already there'), ('accept', 'accept')):
            links = [m for m in change[verb] if m['table'] != 'Favorite']
            totals[verb] += len(links)
            if links:
                parts.append(f'{word}: {", ".join(m["topic"] for m in links)}')
        totals['saved'] += sum(m['table'] == 'Favorite' for m in change['move'] + change['remove'])
        print(f'- {key} -> {ORIGINALS[key]} | {"; ".join(parts) or "no links"}')
    for key, reason in NO_ORIGINAL.items():
        print(f'- {key} -> none, stays hidden: {reason}')
    print(f'{len(ORIGINALS)} matched, {len(NO_ORIGINAL)} without an original. Links: {totals["move"]} moved, '
          f'{totals["remove"]} removed (the original was linked already), {totals["accept"]} accepted. Saved texts: {totals["saved"]}.')


def main():
    modes = [a for a in sys.argv[1:] if a.startswith('--')]
    if len(modes) > 1 or any(m not in ('--apply', '--revert') for m in modes):
        sys.exit('use no option for the plan, or one of --apply and --revert')
    url = os.environ.get('DB_URL') or sys.exit('DB_URL is not set')
    done = journal(url)
    if modes == ['--revert']:
        if not done:
            sys.exit('nothing to revert: this batch was not applied here')
        write(url, revert_statements(done))
        print(f'reverted {len(done)} rows')
        return
    if done:
        sys.exit('already applied here; --revert puts it back')
    lecture = load(url)
    changes = plan(url, lecture)
    show(changes)
    if modes == ['--apply']:
        write(url, apply_statements(lecture, changes))
        print('applied')
    else:
        print('plan only: nothing was written')


if __name__ == '__main__':
    main()
