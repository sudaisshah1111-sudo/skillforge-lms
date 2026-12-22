require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { buildCertificatePdf } = require('../utils/certificatePdf');
const { generateCertificateId } = require('../utils/certificateLogic');


(async () => {
  const pdf = await buildCertificatePdf({
    certificateId: generateCertificateId(),
    studentName: 'Sample Student',
    courseTitle: 'Web Development Basics',
    instructorName: 'Sara Instructor',
    completedAt: new Date(),
  });
  const dir = path.join(__dirname, '..', '..', '..', 'docs');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'sample-certificate.pdf');
  fs.writeFileSync(file, pdf);
  console.log('Created:', file);
})();