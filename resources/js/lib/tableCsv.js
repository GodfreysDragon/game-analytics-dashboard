/** Serialize the chart table's rendered strings, in its existing row and column order. */
export function tableToCsv(table) {
    if (!table || !Array.from(table.tBodies).some((body) => body.rows.length)) return null;

    const rows = Array.from(table.rows, (row) =>
        Array.from(row.cells, (cell) => {
            const text = cell.textContent.trim();
            return /[,"\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
        }).join(','),
    );
    return rows.join('\r\n') + '\r\n';
}

export function downloadTableCsv(table, title) {
    const csv = tableToCsv(table);
    if (csv === null) return;

    const name = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
    // A UTF-8 BOM lets spreadsheet apps recognise the export's encoding.
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = (name || 'report') + '-table.csv';
    link.hidden = true;
    document.body.append(link);
    try {
        link.click();
    } finally {
        link.remove();
        // The browser may resolve the object URL after handling the click.
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
}
