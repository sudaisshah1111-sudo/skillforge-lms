const QRCode = require('qrcode');

const NAVY = '#1e3a5f';
const GOLD = '#c9a227';
const GRAY = '#555555';


const verifyUrl = (certificateId) =>
  `${(process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '')}/verify/${certificateId}`;


const fitFontSize = (doc, text, font, startSize, maxWidth, minSize = 14) => {
  let size = startSize;
  doc.font(font);
  while (size > minSize) {
    doc.fontSize(size);
    if (doc.widthOfString(text) <= maxWidth) break;
    size -= 1;
  }
  return size;
};

const shorten = (text, max) => (text.length > max ? `${text.slice(0, max - 3)}...` : text);

const formatDate = (date) =>
  new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });


exports.buildCertificatePdf = async (cert) => {
    // Loaded only when a PDF is really created, so the rest of the app never depends on it
  const PDFDocument = require('pdfkit');
  const url = verifyUrl(cert.certificateId);
  const qr = await QRCode.toBuffer(url, { width: 300, margin: 1, errorCorrectionLevel: 'M' });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 0,
      info: { Title: 'Certificate of Completion', Author: 'SkillForge LMS' },
    });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const W = doc.page.width;
    const H = doc.page.height;
    const studentName = shorten(String(cert.studentName), 60);
    const courseTitle = shorten(String(cert.courseTitle), 90);
    const instructorName = shorten(String(cert.instructorName), 40);

    
    doc.rect(0, 0, W, H).fill('#fdfbf5');
    doc.lineWidth(4).strokeColor(NAVY).rect(24, 24, W - 48, H - 48).stroke();
    doc.lineWidth(1.2).strokeColor(GOLD).rect(36, 36, W - 72, H - 72).stroke();

    
    doc.fillColor(GOLD).font('Helvetica-Bold').fontSize(13)
      .text('SKILLFORGE LMS', 0, 70, { width: W, align: 'center', characterSpacing: 4 });
    doc.fillColor(NAVY).font('Times-Bold').fontSize(46)
      .text('Certificate of Completion', 0, 95, { width: W, align: 'center' });

    
    doc.fillColor(GRAY).font('Times-Italic').fontSize(16)
      .text('This is to certify that', 0, 170, { width: W, align: 'center' });
    const nameSize = fitFontSize(doc, studentName, 'Times-BoldItalic', 44, W - 200);
    doc.fillColor(NAVY).font('Times-BoldItalic').fontSize(nameSize)
      .text(studentName, 0, 200, { width: W, align: 'center' });
    doc.lineWidth(1).strokeColor(GOLD).moveTo(W / 2 - 200, 262).lineTo(W / 2 + 200, 262).stroke();

   
    doc.fillColor(GRAY).font('Times-Italic').fontSize(16)
      .text('has successfully completed the course', 0, 282, { width: W, align: 'center' });
    const titleSize = fitFontSize(doc, courseTitle, 'Helvetica-Bold', 26, W - 200);
    doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(titleSize)
      .text(courseTitle, 0, 312, { width: W, align: 'center' });
    doc.fillColor(GRAY).font('Helvetica').fontSize(13)
      .text(`Completed on ${formatDate(cert.completedAt)}`, 0, 362, { width: W, align: 'center' });

   
    doc.lineWidth(1).strokeColor(GRAY).moveTo(90, 470).lineTo(290, 470).stroke();
    const instructorSize = fitFontSize(doc, instructorName, 'Helvetica-Bold', 13, 200, 8);
    doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(instructorSize)
      .text(instructorName, 90, 477, { width: 200, align: 'center' });
    doc.fillColor(GRAY).font('Helvetica').fontSize(10)
      .text('Instructor', 90, 495, { width: 200, align: 'center' });

    
    doc.lineWidth(2).strokeColor(GOLD).circle(W / 2, 465, 36).stroke();
    doc.lineWidth(0.8).circle(W / 2, 465, 30).stroke();
    doc.fillColor(GOLD).font('Helvetica-Bold').fontSize(11)
      .text('VERIFIED', W / 2 - 36, 459, { width: 72, align: 'center' });

 
    const qrSize = 96;
    const qrX = W - 90 - qrSize;
    doc.image(qr, qrX, 405, { width: qrSize });
    doc.fillColor(GRAY).font('Helvetica').fontSize(9)
      .text('Scan to verify', qrX, 505, { width: qrSize, align: 'center' });

   
    doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(11)
      .text(`Certificate ID: ${cert.certificateId}`, 0, 525, { width: W, align: 'center' });
    doc.fillColor(GRAY).font('Helvetica').fontSize(8.5)
      .text(`Verify at: ${url}`, 0, 541, { width: W, align: 'center' });

    doc.end();
  });
};