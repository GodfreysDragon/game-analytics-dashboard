import assert from 'node:assert/strict';
import test from 'node:test';
import { downloadTableCsv, tableToCsv } from '../../resources/js/lib/tableCsv.js';

function table(headings, body, footer = []) {
    const row = (...values) => ({ cells: values.map((textContent) => ({ textContent })) });
    const data = body.map((values) => row(...values));
    return {
        tBodies: [{ rows: data }],
        rows: [row(...headings), ...data, ...footer.map((values) => row(...values))],
    };
}

test('exports rendered columns, formatted values and the total in their displayed order', () => {
    const displayed = table(['Date', 'Revenue', 'Change'], [
        ['Jun 14', '$1,234.50', '+12 pts'],
        ['Jun 15', '$0.00', '–'],
    ], [['Total', '$1,234.50', '']]);

    assert.equal(tableToCsv(displayed),
        'Date,Revenue,Change\r\nJun 14,"$1,234.50",+12 pts\r\nJun 15,$0.00,–\r\nTotal,"$1,234.50",\r\n');
});

test('escapes delimiters, quote characters and CR/LF inside a cell', () => {
    assert.equal(tableToCsv(table(['Event, name', 'Count', 'Note'], [
        ['First "open"\r\nnext line', '0', ''],
        ['Žluťoučký\nnext', '1', 'comma, inside'],
    ])), '"Event, name",Count,Note\r\n"First ""open""\r\nnext line",0,\r\n"Žluťoučký\nnext",1,"comma, inside"\r\n');
});

test('does not produce a file for a missing or header-only table', () => {
    assert.equal(tableToCsv(null), null);
    assert.equal(tableToCsv(table(['Date', 'Count'], [])), null);
});


test('creates one UTF-8 download from the current rows and revokes its URL afterward', async (t) => {
    const actions = [];
    const link = {
        click() { actions.push('click'); },
        remove() { actions.push('remove'); },
    };
    globalThis.document = {
        createElement(name) {
            assert.equal(name, 'a');
            return link;
        },
        body: {
            append(node) {
                assert.equal(node, link);
                actions.push('append');
            },
        },
    };
    t.after(() => delete globalThis.document);
    let blob;
    t.mock.method(URL, 'createObjectURL', (file) => {
        blob = file;
        return 'blob:report';
    });
    const revoked = t.mock.method(URL, 'revokeObjectURL', () => {});
    let cleanup;
    t.mock.method(globalThis, 'setTimeout', (callback) => { cleanup = callback; });

    downloadTableCsv(table(['Count'], []), 'No rows');
    assert.deepEqual(actions, []);
    assert.equal(blob, undefined);

    downloadTableCsv(table(['Count'], [['0']]), 'Daily volume / Événements');
    assert.equal(link.download, 'daily-volume-événements-table.csv');
    assert.equal(link.href, 'blob:report');
    assert.equal(link.hidden, true);
    assert.deepEqual(actions, ['append', 'click', 'remove']);
    assert.equal(blob.type, 'text/csv;charset=utf-8');
    assert.deepEqual(Buffer.from(await blob.arrayBuffer()), Buffer.from('\uFEFFCount\r\n0\r\n'));
    assert.equal(revoked.mock.callCount(), 0);
    cleanup();
    assert.equal(revoked.mock.callCount(), 1);
    assert.deepEqual(revoked.mock.calls[0].arguments, ['blob:report']);
});
