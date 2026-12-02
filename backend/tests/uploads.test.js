const { describe, it, before, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { app, request, createAdminUser, clearFirestore, clearAuth, authHeader } = require('./helpers');
const { uploadsDir } = require('../src/controllers/lawSourceController');

// Builds a minimal valid one-page PDF containing the given text.
const buildPdf = (text) => {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    null,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  const stream = `BT /F1 12 Tf 72 720 Td (${text}) Tj ET`;
  objects[3] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;

  let pdf = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((o) => { pdf += `${String(o).padStart(10, '0')} 00000 n \n`; });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
};

const listUploads = () => (fs.existsSync(uploadsDir) ? fs.readdirSync(uploadsDir) : []);

describe('law source uploads', () => {
  let adminUser;

  before(async () => {
    await clearAuth();
    adminUser = await createAdminUser();
  });

  beforeEach(async () => {
    await clearFirestore();
  });

  it('rejects a non-PDF file disguised as application/pdf and leaves no file behind', async () => {
    const before = listUploads();
    const res = await request(app)
      .post('/api/law-sources/upload')
      .set(authHeader(adminUser))
      .attach('file', Buffer.from('<html><script>alert(1)</script></html>'), {
        filename: 'evil.html',
        contentType: 'application/pdf',
      });
    assert.equal(res.status, 400);
    assert.deepEqual(listUploads(), before);
  });

  it('rejects a file with a non-PDF MIME type', async () => {
    const res = await request(app)
      .post('/api/law-sources/upload')
      .set(authHeader(adminUser))
      .attach('file', Buffer.from('hello'), { filename: 'notes.txt', contentType: 'text/plain' });
    assert.equal(res.status, 400);
  });

  it('accepts a real PDF, stores it as .pdf, serves it safely and deletes it', async () => {
    const res = await request(app)
      .post('/api/law-sources/upload')
      .set(authHeader(adminUser))
      .field('category', 'Testi')
      .attach('file', buildPdf('Testiasiakirja'), { filename: 'testi.pdf', contentType: 'application/pdf' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.match(res.body.fileUrl, /^\/uploads\/\d+-testi\.pdf$/);

    const served = await request(app).get(res.body.fileUrl);
    assert.equal(served.status, 200);
    assert.equal(served.headers['content-type'], 'application/pdf');
    assert.equal(served.headers['x-content-type-options'], 'nosniff');

    const deleted = await request(app)
      .delete('/api/law-sources/upload')
      .set(authHeader(adminUser))
      .send({ fileUrl: res.body.fileUrl });
    assert.equal(deleted.status, 200);
    assert.ok(!listUploads().includes(path.basename(res.body.fileUrl)));
  });

  it('serves only .pdf files from /uploads', async () => {
    const res = await request(app).get('/uploads/evil.html');
    assert.equal(res.status, 404);
  });
});
